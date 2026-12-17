/**
 * pose-solver — anatomical degrees in, bone-local quaternions out.
 *
 * ── THE PROBLEM THIS SOLVES ──
 *
 * A clip says "flex the left hip 15°". A rigged model's bones do not have a
 * flexion axis: each bone's local frame is whatever its author's software
 * produced. Writing clips in bone-local Euler angles would make every
 * movement a table of magic numbers, unreviewable by anyone, and would tie
 * every clip to one model's internals — which is exactly what `rig-map.ts`
 * exists to prevent.
 *
 * ── HOW ──
 *
 * The whole trick is to apply the rotation in WORLD space and convert once:
 *
 *     Qworld_target = Qanatomical · Qworld_rest(bone)
 *     bone.quaternion = Qworld(parent)⁻¹ · Qworld_target
 *
 * `Qworld_rest` is captured once, at load, from the placed rest pose. The
 * anatomical rotation is then composed in world axes, where "flexion" has a
 * fixed meaning, and the awkward local frame is divided out. Nothing in a clip
 * ever touches it.
 *
 * `Qworld(parent)` must be the parent's CURRENT world orientation, because a
 * flexed hip carries the knee with it. So the solve is a single top-down pass
 * over the bone tree, carrying each bone's world quaternion down to its
 * children.
 *
 * ── THE ANATOMICAL FRAME IS DERIVED, NOT ASSUMED ──
 *
 * `deriveBodyFrame` reads the body's own up, lateral and anterior axes out of
 * its REST bone positions: pelvis→neck is up, left shoulder→right shoulder is
 * lateral, ankle→toe resolves which way it faces. A replacement body that is
 * Z-up, or mirrored, or a different height needs no code change here.
 *
 * ── SIGN CONVENTIONS, ONCE ──
 *
 * With the body placed facing the reader (+Z) and upright (+Y), the SUBJECT's
 * right is world −X. Then:
 *
 *   flexion  — about the medio-lateral axis, world X. A limb hanging down is
 *              (0,−1,0); flexing carries it anteriorly, to +Z, which is a
 *              NEGATIVE rotation about +X. The sign is the same on both sides,
 *              because flexion is flexion.
 *   abduction— about the antero-posterior axis, world Z. Positive Z-rotation
 *              carries a hanging limb toward +X, which is the subject's LEFT.
 *              So a left limb abducts positive and a right limb negative,
 *              which is what `lateralSign` is.
 *   twist    — about the long axis, world Y, mirrored the same way.
 */

import * as THREE from 'three';

import type { JointPose } from './clip-types';
import { JOINT_FLEXION_SIGN, JOINT_SIDE, type BodyRig, type JointId } from './rig-map';

const DEG = Math.PI / 180;

/** The body's own axes, in the world space it has been placed into. */
export interface BodyFrame {
  /** Standing height in world units, pelvis-to-neck scaled to the whole body. */
  readonly heightUnits: number;
  /** Quaternion that rotates the model's rest orientation to face the reader. */
  readonly placement: THREE.Quaternion;
}

/**
 * Resolve the model's own anatomical axes and the rotation that stands it up
 * facing the reader.
 *
 * @param root  The loaded glTF scene, with world matrices already updated.
 * @param rig   The body's bone map; only `orientationHints` is read.
 * @returns The placement rotation and the body's height, or null when a hint
 *          bone is missing — in which case the caller must not pose this body.
 */
export function deriveBodyFrame(root: THREE.Object3D, rig: BodyRig): BodyFrame | null {
  const h = rig.orientationHints;
  const get = (name: string): THREE.Object3D | null => root.getObjectByName(name) ?? null;
  const pelvis = get(h.pelvis);
  const neck = get(h.neck);
  const shL = get(h.shoulderL);
  const shR = get(h.shoulderR);
  const ankle = get(h.ankle);
  const toe = get(h.toe);
  if (!pelvis || !neck || !shL || !shR || !ankle || !toe) return null;

  const wp = (o: THREE.Object3D): THREE.Vector3 => o.getWorldPosition(new THREE.Vector3());

  const up = wp(neck).sub(wp(pelvis));
  if (up.lengthSq() < 1e-12) return null;
  up.normalize();

  // Shoulder L to shoulder R is the subject's own left-to-right, which is the
  // direction the subject's RIGHT lies in.
  const right = wp(shR).sub(wp(shL));
  if (right.lengthSq() < 1e-12) return null;
  // Orthogonalise against up, so a model whose shoulders are not perfectly level
  // in its rest pose does not tilt the whole anatomical frame.
  right.addScaledVector(up, -right.dot(up)).normalize();

  // right × up is one of anterior/posterior; the toe settles which.
  const forward = new THREE.Vector3().crossVectors(right, up).normalize();
  const toeDir = wp(toe).sub(wp(ankle));
  if (forward.dot(toeDir) < 0) forward.negate();

  // Target frame: subject's right at world −X, up at +Y, anterior at +Z.
  const from = new THREE.Matrix4().makeBasis(right, up, forward);
  const to = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(-1, 0, 0),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, 0, 1),
  );
  const placement = new THREE.Quaternion().setFromRotationMatrix(
    to.multiply(from.invert()),
  );

  // Standing height is the mesh's extent along the body's OWN up axis.
  const box = new THREE.Box3().setFromObject(root);
  let lo = Infinity;
  let hi = -Infinity;
  const corner = new THREE.Vector3();
  for (let i = 0; i < 8; i += 1) {
    corner.set(
      i & 1 ? box.max.x : box.min.x,
      i & 2 ? box.max.y : box.min.y,
      i & 4 ? box.max.z : box.min.z,
    );
    const along = corner.dot(up);
    if (along < lo) lo = along;
    if (along > hi) hi = along;
  }
  const heightUnits = hi - lo;
  if (!Number.isFinite(heightUnits) || heightUnits < 1e-6) return null;
  return { heightUnits, placement };
}

/** A bone the solver drives, with everything it needs cached. */
interface SolvedBone {
  readonly bone: THREE.Bone;
  /** World orientation in the placed rest pose. Constant. */
  readonly restWorld: THREE.Quaternion;
  /** Local orientation in the rest pose, restored when a clip omits the joint. */
  readonly restLocal: THREE.Quaternion;
  readonly joint: JointId;
  /** +1 for a left or midline joint, −1 for a right one. */
  readonly lateralSign: number;
  /** `JOINT_FLEXION_SIGN` — +1 anterior, −1 for the knee. */
  readonly flexSign: number;
}

/** A body prepared for posing. Build once per mount. */
export interface PoseRig {
  /** Every bone in the skeleton, root-first. */
  readonly order: readonly THREE.Bone[];
  /** Bone → its solver entry, for the mapped ones. */
  readonly solved: ReadonlyMap<THREE.Bone, SolvedBone>;
  /** World orientation of the skeleton root's parent. Constant. */
  readonly rootParentWorld: THREE.Quaternion;
  /** Which anatomical joints this body actually carries. */
  readonly joints: readonly JointId[];
  /**
   * Scratch world orientation per bone, allocated once.
   */
  readonly worldQ: Map<THREE.Bone, THREE.Quaternion>;
  /** The pelvis-roll pivot (`BodyRig.lumbarPivot`), or null when the body has none. */
  readonly lumbar: LumbarPivot | null;
  /** The bridge-lift pivot (`BodyRig.bridgePivot`), or null when the body has none. */
  readonly bridge: LumbarPivot | null;
}

/**
 * What a pelvis roll needs, cached at rest. See {@link applyPose}'s
 * `pelvisRollDeg`.
 */
interface LumbarPivot {
  /** The skeleton's root bone — the pelvis, on a biped. */
  readonly root: THREE.Bone;
  readonly rootRestPos: THREE.Vector3;
  /** The bone whose origin is the pivot and whose world orientation is held. */
  readonly pivot: THREE.Bone;
  readonly pivotRestWorld: THREE.Quaternion;
  /** The pivot's origin in the ROOT'S PARENT's space, at rest. */
  readonly pivotRestPos: THREE.Vector3;
  /** Root-to-pivot chain, root first, for measuring the pivot after a roll. */
  readonly chain: readonly THREE.Bone[];
}

/**
 * Cache the rest pose and the bone order.
 *
 * MUST be called after the model has been placed (rotated, scaled and
 * positioned) and its world matrices updated: `restWorld` is a world quaternion
 * and a body posed against the wrong one leans.
 *
 * @param root Placed glTF scene.
 * @param rig  The bone map.
 * @returns The prepared rig, or null when the skeleton could not be found.
 */
export function preparePoseRig(root: THREE.Object3D, rig: BodyRig): PoseRig | null {
  const order: THREE.Bone[] = [];
  let rootBone: THREE.Bone | null = null;
  root.traverse((o) => {
    if ((o as THREE.Bone).isBone) {
      const b = o as THREE.Bone;
      order.push(b);
      if (!rootBone) rootBone = b;
    }
  });
  if (!rootBone) return null;

  const solved = new Map<THREE.Bone, SolvedBone>();
  const joints: JointId[] = [];
  for (const [joint, boneName] of Object.entries(rig.bones) as [JointId, string][]) {
    const found = root.getObjectByName(boneName);
    if (!found || !(found as THREE.Bone).isBone) continue;
    const bone = found as THREE.Bone;
    solved.set(bone, {
      bone,
      restWorld: bone.getWorldQuaternion(new THREE.Quaternion()),
      restLocal: bone.quaternion.clone(),
      joint,
      lateralSign: JOINT_SIDE[joint] === 'R' ? -1 : 1,
      flexSign: JOINT_FLEXION_SIGN[joint],
    });
    joints.push(joint);
  }

  const parent = (rootBone as THREE.Bone).parent;
  const rootParentWorld = parent
    ? parent.getWorldQuaternion(new THREE.Quaternion())
    : new THREE.Quaternion();

  const worldQ = new Map<THREE.Bone, THREE.Quaternion>();
  for (const b of order) worldQ.set(b, new THREE.Quaternion());

  return {
    order, solved, rootParentWorld, joints, worldQ,
    lumbar: pivotOf(root, rig.lumbarPivot, rootBone),
    bridge: pivotOf(root, rig.bridgePivot, rootBone),
  };
}

/** The chain from the root bone down to `pivot`, root first, or null. */
function chainTo(rootBone: THREE.Bone, pivot: THREE.Bone): THREE.Bone[] | null {
  const chain: THREE.Bone[] = [];
  let o: THREE.Object3D | null = pivot;
  while (o && o !== rootBone) {
    chain.unshift(o as THREE.Bone);
    o = o.parent;
  }
  if (o !== rootBone) return null;
  chain.unshift(rootBone);
  return chain;
}

/** The pivot bone's origin in the root bone's PARENT space, from local matrices. */
function pivotInRootParent(chain: readonly THREE.Bone[], into: THREE.Vector3): THREE.Vector3 {
  into.set(0, 0, 0);
  for (let i = chain.length - 1; i >= 0; i -= 1) {
    chain[i].updateMatrix();
    into.applyMatrix4(chain[i].matrix);
  }
  return into;
}

function pivotOf(root: THREE.Object3D, name: string | undefined, rootBone: THREE.Bone): LumbarPivot | null {
  if (!name) return null;
  const found = root.getObjectByName(name);
  if (!found || !(found as THREE.Bone).isBone) return null;
  const pivot = found as THREE.Bone;
  const chain = chainTo(rootBone, pivot);
  if (!chain || chain.length < 2) return null;
  return {
    root: rootBone,
    rootRestPos: rootBone.position.clone(),
    pivot,
    pivotRestWorld: pivot.getWorldQuaternion(new THREE.Quaternion()),
    pivotRestPos: pivotInRootParent(chain, new THREE.Vector3()),
    chain,
  };
}

// Scratch, reused every frame. A solve allocating seventeen quaternions per
// frame is seventeen allocations per frame on the screen before calibration.
const _anat = new THREE.Quaternion();
const _axis = new THREE.Quaternion();
const _target = new THREE.Quaternion();
const _invParent = new THREE.Quaternion();
const _flexAxis = new THREE.Vector3(1, 0, 0);
const _abductAxis = new THREE.Vector3(0, 0, 1);
const _twistAxis = new THREE.Vector3(0, 1, 0);
const _rollPose: { flex?: number } = {};
const _pivotNow = new THREE.Vector3();
const _pivotShift = new THREE.Vector3();
const _lift = new THREE.Quaternion();

/**
 * Compose one joint's anatomical rotation in world axes.
 *
 * ── THE ORDER IS NOT ARBITRARY AND GETTING IT WRONG IS SILENT ──
 *
 * These are WORLD-axis rotations pre-multiplied onto the bone's rest
 * orientation, so the rightmost factor acts first. The order is abduction, then
 * flexion, then twist:
 *
 *   Qanat = Qtwist · Qflex · Qabduct
 *
 * Abduction first, because a rest pose is not a hanging limb (a T-pose's arms
 * point along the flexion axis, so flexing first is a no-op). Twist last,
 * because "the long axis" is only the long axis once the limb is where it
 * belongs.
 */
function anatomical(
  pose: JointPose,
  lateralSign: number,
  flexSign: number,
  into: THREE.Quaternion,
): THREE.Quaternion {
  into.identity();
  if (pose.twist) {
    _axis.setFromAxisAngle(_twistAxis, pose.twist * DEG * lateralSign);
    into.multiply(_axis);
  }
  if (pose.flex) {
    // Negative: a limb hanging at (0,−1,0) swings anteriorly to +Z under a
    // negative rotation about +X. See the header.
    _axis.setFromAxisAngle(_flexAxis, -pose.flex * DEG * flexSign);
    into.multiply(_axis);
  }
  if (pose.abduct) {
    _axis.setFromAxisAngle(_abductAxis, pose.abduct * DEG * lateralSign);
    into.multiply(_axis);
  }
  return into;
}

/**
 * Pose the whole skeleton.
 *
 * One top-down pass. Every bone gets a local quaternion — a mapped one from the
 * clip, an unmapped one from its rest pose — and hands its resulting world
 * orientation to its children.
 *
 * ── THE PELVIS ROLL ──
 *
 * A posed joint's WORLD POSITION still follows its parent, so rotating the
 * root (the pelvis) on its own swings the whole trunk with it. A reverse
 * crunch needs the opposite: the pelvis curls up off the mat while everything
 * from the lower back up stays exactly where it was. `pelvisRollDeg` does
 * that. It rotates the root by that much posterior tilt (positive curls the
 * tailbone up, the same sense as flexion of the segment below the pivot),
 * holds `BodyRig.lumbarPivot`'s WORLD orientation at rest, and translates the
 * root so the pivot's origin does not move. So the pelvis and lumbar block
 * roll about the point where the back leaves the mat, and nothing above the
 * pivot moves at all.
 *
 * Omitted (every clip but one), nothing about the old path changes.
 *
 * ── THE BRIDGE LIFT ──
 *
 * The same mechanism one pivot higher. `bridgeLiftDeg` rotates the root by
 * that much (positive lifts the hips off the mat, the same sense as the roll),
 * holds `BodyRig.bridgePivot`'s WORLD orientation at rest, and translates the
 * root so that pivot's origin does not move. So the pelvis, lumbar block and
 * lower chest rise as one block about the point where the shoulder blades
 * meet the mat, and the pivot and everything above it (chest, neck, head,
 * clavicles, arms) do not move at all. With a roll as well, the lumbar pivot
 * is held at its rest orientation carried by the lift, so the roll curls the
 * pelvis inside the lifted block.
 *
 * Omitted (every clip but the Zanskar Ice Crossing), nothing changes.
 *
 * @param rig  From `preparePoseRig`.
 * @param pose The joints this instant asks for. Anything absent returns to rest.
 * @param pelvisRollDeg Posterior pelvic tilt about the lumbar pivot, degrees.
 * @param bridgeLiftDeg Bridge lift about the bridge pivot, degrees.
 */
export function applyPose(
  rig: PoseRig,
  pose: Readonly<Partial<Record<JointId, JointPose>>>,
  pelvisRollDeg?: number,
  bridgeLiftDeg?: number,
): void {
  const lumbar = pelvisRollDeg !== undefined ? rig.lumbar : null;
  const bridge = bridgeLiftDeg !== undefined ? rig.bridge : null;
  if (bridge) {
    // The lift as a world rotation, for the bones held relative to it.
    _rollPose.flex = bridgeLiftDeg;
    anatomical(_rollPose, 1, 1, _lift);
  }
  for (const bone of rig.order) {
    const parent = bone.parent;
    const parentWorld =
      parent && (parent as THREE.Bone).isBone
        ? rig.worldQ.get(parent as THREE.Bone) ?? rig.rootParentWorld
        : rig.rootParentWorld;

    const entry = rig.solved.get(bone);
    const wanted = entry ? pose[entry.joint] : undefined;

    if ((lumbar || bridge) && bone === (lumbar ?? bridge)?.root && entry) {
      _rollPose.flex = (lumbar ? pelvisRollDeg ?? 0 : 0) + (bridge ? bridgeLiftDeg ?? 0 : 0);
      anatomical(_rollPose, entry.lateralSign, entry.flexSign, _anat);
      _target.copy(_anat).multiply(entry.restWorld);
      _invParent.copy(parentWorld).invert();
      bone.quaternion.copy(_invParent).multiply(_target);
    } else if (lumbar && bone === lumbar.pivot) {
      _invParent.copy(parentWorld).invert();
      if (bridge) _target.copy(_lift).multiply(lumbar.pivotRestWorld);
      else _target.copy(lumbar.pivotRestWorld);
      bone.quaternion.copy(_invParent).multiply(_target);
    } else if (bridge && bone === bridge.pivot && !wanted) {
      _invParent.copy(parentWorld).invert();
      bone.quaternion.copy(_invParent).multiply(bridge.pivotRestWorld);
    } else if (entry && wanted) {
      anatomical(wanted, entry.lateralSign, entry.flexSign, _anat);
      _target.copy(_anat).multiply(entry.restWorld);
      _invParent.copy(parentWorld).invert();
      bone.quaternion.copy(_invParent).multiply(_target);
    } else if (entry) {
      bone.quaternion.copy(entry.restLocal);
    }

    rig.worldQ.get(bone)?.copy(parentWorld).multiply(bone.quaternion);
  }

  const held = rig.lumbar ?? rig.bridge;
  if (held) {
    // Back to rest first, so a clip that stops rolling leaves no offset behind.
    held.root.position.copy(held.rootRestPos);
    // The bridge pivot is the one that stays put when both are asked for.
    const fixed = bridge ?? lumbar;
    if (fixed) {
      pivotInRootParent(fixed.chain, _pivotNow);
      fixed.root.position.add(_pivotShift.copy(fixed.pivotRestPos).sub(_pivotNow));
    }
  }
}

