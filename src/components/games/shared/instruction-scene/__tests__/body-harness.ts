/**
 * The shared body harness the instruction-scene clip anatomy tests measure on.
 *
 * ── WHERE THIS COMES FROM ──
 *
 * Ported from kriya-v3's `tests/instruction-scene/body-harness.ts` (same
 * engine, same file names, same architecture — see that repo's ADR-213).
 * This build has one clip (`NAGADA_DUEL_CLIP`) and one realistic body
 * (`ADULT_FEMALE`), so this harness is trimmed to what that clip's test
 * actually needs; it is not a verbatim copy.
 *
 * ── WHY A TEST NEEDS THIS AT ALL, RATHER THAN A SCREENSHOT ──
 *
 * A demonstration that teaches the wrong movement is a safety problem, not a
 * cosmetic one (`clip-types.ts`'s header). This loads the real `.glb`, places
 * it exactly as `instantiateBody`/`instruction-world.ts` do, runs the real
 * pose solver over the real clip, and measures the resulting skeleton — so a
 * change that quietly reintroduces a two-arm-at-once lockstep, or a joint
 * value that lifts a support limb off the floor, fails a number, not an
 * eyeball.
 *
 * ── THE 2D PROJECTION IS THE POINT, NOT A SHORTCUT ──
 *
 * `src/games/nagada-duel/activity.ts`'s `_classifyPosition` scores MediaPipe's
 * normalized landmarks off a camera frame: x across, y DOWNWARD. `angle2D`
 * below measures that same projection, not a 3D angle, because a 3D angle
 * over the same three points is a different number from the one the engine
 * actually thresholds.
 *
 * What this does NOT claim: that MediaPipe would recover these exact
 * landmarks from a rendering of this body. That is a different question and
 * not one a unit test can answer.
 */

import fs from 'node:fs';
import path from 'node:path';

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { poseAt } from '../clip-player';
import type { InstructionClip } from '../clip-types';
import {
  applyPose,
  deriveBodyFrame,
  preparePoseRig,
  type PoseRig,
} from '../pose-solver';
import { ADULT_FEMALE, type BodyRig, type JointId } from '../rig-map';

/** The nominal standing height the body is scaled to, in world units. */
export const STANDING_HEIGHT = 1.7;

/** A body loaded, placed and ready to pose. */
export interface BodyHarness {
  readonly root: THREE.Object3D;
  readonly rig: PoseRig;
  /** World position of a mapped joint, at the current pose. */
  at(joint: JointId): THREE.Vector3;
  /**
   * Pose the skeleton at `tMs` of `clip` and refresh world matrices —
   * including the whole-body `rootDrop`/`yaw`/`rootShift`/`bodyPitch` the
   * WORLD applies (`instruction-world.ts`'s `standAt`), not just the bone
   * quaternions `applyPose` writes. A harness that skipped this would measure
   * a plank that never left vertical, on the one clip whose entire point is
   * that it does.
   */
  poseTo(clip: InstructionClip, tMs: number): void;
}

/**
 * Load `adult-female.glb` and place it the way `instantiateBody` does.
 *
 * The placement is not incidental: `preparePoseRig` caches each bone's WORLD
 * rest quaternion, so a rig prepared before the model is rotated and scaled
 * poses a body that leans.
 */
export async function loadBody(body: BodyRig = ADULT_FEMALE): Promise<BodyHarness> {
  const file = path.join(process.cwd(), 'public', ...body.url.split('/').filter(Boolean));
  const buf = fs.readFileSync(file);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;

  const gltf = await new Promise<{ scene: THREE.Object3D }>((resolve, reject) => {
    new GLTFLoader().parse(
      ab, '', (g) => resolve(g as unknown as { scene: THREE.Object3D }), reject,
    );
  });

  const model = gltf.scene;
  model.updateWorldMatrix(true, true);
  const frame = deriveBodyFrame(model, body);
  if (!frame) throw new Error('the body\'s orientation hints did not resolve');

  const holder = new THREE.Group();
  model.quaternion.premultiply(frame.placement);
  model.scale.setScalar(STANDING_HEIGHT / frame.heightUnits);
  holder.add(model);
  holder.updateWorldMatrix(true, true);
  // Feet on the floor, so a lift is measured from y = 0 — matches
  // `instantiateBody`'s own foot-grounding step.
  const box = new THREE.Box3().setFromObject(model);
  model.position.y -= box.min.y;
  holder.updateWorldMatrix(true, true);

  const rig = preparePoseRig(holder, body);
  if (!rig) throw new Error('the skeleton was not found');

  const at = (joint: JointId): THREE.Vector3 => {
    const name = body.bones[joint];
    const obj = name ? holder.getObjectByName(name) : null;
    if (!obj) throw new Error(`bone missing for ${joint}: ${String(name)}`);
    return obj.getWorldPosition(new THREE.Vector3());
  };

  // Scratch for the bodyPitch/yaw composition — same order as
  // `instruction-world.ts`'s `standAt`: pitch about world X, then heading
  // about world Y, composed as one quaternion rather than `holder.rotation`'s
  // Euler triple (see that file's comment on why).
  const qYaw = new THREE.Quaternion();
  const qPitch = new THREE.Quaternion();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const xAxis = new THREE.Vector3(1, 0, 0);

  return {
    root: holder,
    rig,
    at,
    poseTo(clip, tMs) {
      const sampled = poseAt(clip, tMs);
      applyPose(rig, sampled.joints, sampled.pelvisRoll ?? undefined, sampled.bridgeLift ?? undefined);
      const heading = sampled.yaw;
      holder.position.y = -sampled.rootDrop * STANDING_HEIGHT;
      holder.position.x = sampled.rootShift * STANDING_HEIGHT * Math.cos(heading)
        + sampled.rootForward * STANDING_HEIGHT * Math.sin(heading);
      holder.position.z = -sampled.rootShift * STANDING_HEIGHT * Math.sin(heading)
        + sampled.rootForward * STANDING_HEIGHT * Math.cos(heading);
      // The pivot is the holder's own local origin, which sits at her feet
      // (grounded above) — exactly `standAt`'s "hinged at the floor" pivot.
      qPitch.setFromAxisAngle(xAxis, sampled.bodyPitch);
      qYaw.setFromAxisAngle(yAxis, heading);
      holder.quaternion.copy(qYaw).multiply(qPitch);
      holder.updateWorldMatrix(true, true);
    },
  };
}

/**
 * A world point as the camera frame sees it: x across, y DOWN.
 *
 * `_angleDeg`/`_elbowsAtWristHeight` in `activity.ts` compute on MediaPipe's
 * normalized landmarks, which grow downward; a test comparing raw world Y
 * with the same sense of "above"/"below" asserts the opposite of the engine.
 */
export function frameXY(p: THREE.Vector3): THREE.Vector2 {
  return new THREE.Vector2(p.x, -p.y);
}

/**
 * The interior angle at `b`, in degrees, in the camera's 2D (x, −y) projection
 * — `_angleDeg` from `activity.ts`, over world points instead of landmarks.
 */
export function angle2D(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): number {
  const pa = frameXY(a);
  const pb = frameXY(b);
  const pc = frameXY(c);
  const v1 = new THREE.Vector2(pa.x - pb.x, pa.y - pb.y);
  const v2 = new THREE.Vector2(pc.x - pb.x, pc.y - pb.y);
  const m = v1.length() * v2.length();
  if (m < 1e-9) return 180;
  return THREE.MathUtils.radToDeg(Math.acos(Math.max(-1, Math.min(1, v1.dot(v2) / m))));
}

/** The interior angle at `b`, in degrees, in true 3D — no projection. */
export function angle3D(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): number {
  const ba = a.clone().sub(b).normalize();
  const bc = c.clone().sub(b).normalize();
  return THREE.MathUtils.radToDeg(Math.acos(Math.max(-1, Math.min(1, ba.dot(bc)))));
}

/**
 * `_elbowsAtWristHeight`'s ratio for one arm, in the camera's (x, −y) frame:
 * positive means the elbow sits ABOVE (higher than) the wrist, normalized by
 * forearm length.
 */
export function elbowAboveWristRatio(elbow: THREE.Vector3, wrist: THREE.Vector3): number {
  const e = frameXY(elbow);
  const w = frameXY(wrist);
  const len = Math.hypot(e.x - w.x, e.y - w.y) || 1e-6;
  return (w.y - e.y) / len;
}
