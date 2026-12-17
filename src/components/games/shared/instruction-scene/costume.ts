/**
 * costume — the kacha: a red cloth belt tied at the waist, with two ends that
 * hang from the knot and move like cloth.
 *
 * ── WHY IT IS GEOMETRY AND NOT TEXTURE ──
 *
 * The realistic body's top is a training top (see
 * `scripts/prep-rocketbox-body/`), and the one garment that says "Indian
 * athletic wear" at a glance — the kacha/sash — has no island on that body's
 * texture to be painted onto: the top covers the waist. So it is made here,
 * measured off the body's own waist so it sits ON the cloth rather than
 * through it.
 *
 * ── WHY THE ENDS HAVE PHYSICS ──
 *
 * Two loose ends are the one part of a demonstrator that nothing in a clip can
 * pose: they move because the body moved. So each is a damped pendulum driven
 * by the knot's own acceleration. It is drawing only: nothing here is read by,
 * or can reach, anything that scores.
 *
 * ── COST ──
 *
 * Five meshes, a few hundred triangles, no textures, no shadow. Built per
 * mounted body (the pendulum state is per instance), disposed by the scene
 * graph walk like everything else attached to it.
 */

import * as THREE from 'three';

import type { BodyRig } from './rig-map';

/** A kacha, as a rig asks for one. Lengths are fractions of standing height. */
export interface KachaSpec {
  /** The bone the belt rides on — the pelvis, so it tilts with the hips. */
  readonly bone: string;
  /** Band centre height above the floor. */
  readonly height: number;
  /** Band depth (top to bottom). */
  readonly depth: number;
  /** How far the belt stands off the cloth under it. */
  readonly standOff: number;
  /** Length of each hanging end. */
  readonly tail: number;
  readonly color: number;
  readonly border: number;
}

/**
 * What the cloth hangs in. Air is the default; water is near-buoyant and
 * heavily damped, moved by the current rather than by the body.
 */
export interface ClothMedium {
  /** Effective gravity, m/s². */
  readonly gravity: number;
  /** Damping, 1/s. */
  readonly damping: number;
  /** A slow lateral current, m/s² of drive, and its period in seconds. */
  readonly current: number;
  readonly currentPeriodS: number;
}

/** Cloth in air. */
export const AIR: ClothMedium = Object.freeze({ gravity: 9.81, damping: 3.2, current: 0, currentPeriodS: 1 });
/** Cloth under water: near-buoyant, slow, drifting in the current. */
export const WATER_CLOTH: ClothMedium = Object.freeze({ gravity: 1.6, damping: 5.5, current: 0.9, currentPeriodS: 5.5 });

/** A dressed body's per-frame cloth. */
export interface Costume {
  /** Advance the cloth. `bodyHeight` is the body's standing height in world units. */
  update(dtMs: number, bodyHeight: number): void;
}

/** Standing height in metres the pendulum is scaled to. */
const METRES_TALL = 1.7;
/** No swing past this, radians — cloth tied at one end does not wrap. */
const MAX_SWING = 1.05;
/** Bones whose vertices are the waist: the trunk and the tops of the thighs. */
const TRUNK = /pelvis|spine|thigh|torso|hip/i;

/**
 * The body's rest-pose waist at `y`: the extent of the skinned vertices of the
 * mesh whose material is named `body`, within `band` of that height.
 */
function measureWaist(
  holder: THREE.Object3D,
  y: number,
  band: number,
): { cx: number; cz: number; rx: number; rz: number } | null {
  return measureSection(holder, 'body', y, band, TRUNK, 0);
}

/**
 * The extent, in world space, of the skinned vertices of the mesh whose
 * material is `material`, within `band` of height `y` — optionally only those
 * whose strongest bone matches `bones`. `trim` drops that fraction of the
 * outermost points on each side; 0 keeps the true extent. `points`, when
 * given, collects every vertex in the slice (x, z).
 */
function measureSection(
  holder: THREE.Object3D,
  material: string,
  y: number,
  band: number,
  bones: RegExp | null,
  trim: number,
  points?: { x: number; z: number }[],
): { cx: number; cz: number; rx: number; rz: number } | null {
  const xs: number[] = [];
  const base = new THREE.Vector3();
  const v = new THREE.Vector3();
  const acc = new THREE.Vector3();
  const m = new THREE.Matrix4();
  let minX = Infinity; let maxX = -Infinity; let minZ = Infinity; let maxZ = -Infinity;
  let hits = 0;
  holder.updateWorldMatrix(true, true);
  holder.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (mat?.name !== material) return;
    const geo = mesh.geometry;
    const pos = geo.attributes.position;
    const si = geo.attributes.skinIndex;
    const sw = geo.attributes.skinWeight;
    const { bones: skeletonBones, boneInverses } = mesh.skeleton;
    const index = geo.index;
    const seen = new Set<number>();
    const count = index ? index.count : pos.count;
    for (let k = 0; k < count; k += 1) {
      const i = index ? index.getX(k) : k;
      if (seen.has(i)) continue;
      seen.add(i);
      let top = 0; let topW = -1;
      for (let j = 0; j < 4; j += 1) {
        const w = sw.getComponent(i, j);
        if (w > topW) { topW = w; top = si.getComponent(i, j); }
      }
      if (bones && !bones.test(skeletonBones[top].name)) continue;
      base.fromBufferAttribute(pos, i).applyMatrix4(mesh.bindMatrix);
      acc.set(0, 0, 0);
      for (let j = 0; j < 4; j += 1) {
        const w = sw.getComponent(i, j);
        if (w === 0) continue;
        const b = si.getComponent(i, j);
        m.multiplyMatrices(skeletonBones[b].matrixWorld, boneInverses[b]);
        acc.addScaledVector(v.copy(base).applyMatrix4(m), w);
      }
      if (Math.abs(acc.y - y) > band) continue;
      hits += 1;
      xs.push(acc.x);
      points?.push({ x: acc.x, z: acc.z });
      if (acc.x < minX) minX = acc.x;
      if (acc.x > maxX) maxX = acc.x;
      if (acc.z < minZ) minZ = acc.z;
      if (acc.z > maxZ) maxZ = acc.z;
    }
  });
  if (hits < 8) return null;
  if (trim > 0) {
    const cut = (v: number[]): [number, number] => {
      v.sort((a, b) => a - b);
      const k = Math.floor(v.length * trim);
      return [v[k], v[v.length - 1 - k]];
    };
    [minX, maxX] = cut(xs);
  }
  return {
    cx: (minX + maxX) / 2,
    cz: (minZ + maxZ) / 2,
    rx: (maxX - minX) / 2,
    rz: (maxZ - minZ) / 2,
  };
}

/** Parent `child` to `bone` without moving it in the world. */
function attachKeepingWorld(child: THREE.Object3D, bone: THREE.Object3D): void {
  bone.updateWorldMatrix(true, false);
  child.updateWorldMatrix(true, false);
  const m = new THREE.Matrix4().copy(bone.matrixWorld).invert().multiply(child.matrixWorld);
  m.decompose(child.position, child.quaternion, child.scale);
  bone.add(child);
}

/**
 * Tie a kacha on a placed body.
 *
 * @param holder From `instantiateBody`, at its REST pose, feet at y = 0,
 *               standing height 1 — which is how the world builds it.
 * @param rig    The body. A rig with no `kacha` gets nothing and a no-op.
 */
export function tieKacha(holder: THREE.Object3D, rig: BodyRig, medium: ClothMedium = AIR): Costume {
  const spec = rig.kacha;
  const none: Costume = { update: () => undefined };
  if (!spec) return none;
  const bone = holder.getObjectByName(spec.bone);
  if (!bone) return none;

  const waist = measureWaist(holder, spec.height, spec.depth * 0.6);
  if (!waist) return none;
  const rx = waist.rx + spec.standOff;
  const rz = waist.rz + spec.standOff;

  const cloth = new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.92, metalness: 0 });
  const trim = new THREE.MeshStandardMaterial({ color: spec.border, roughness: 0.5, metalness: 0.35 });
  const tailCloth = cloth.clone();
  tailCloth.side = THREE.DoubleSide;

  const belt = new THREE.Group();
  belt.name = 'kacha';
  belt.position.set(waist.cx, spec.height, waist.cz);

  // The band: an open cylinder squashed to the waist's ellipse, a touch wider
  // at the bottom the way cloth wrapped over hips sits.
  const bandGeo = new THREE.CylinderGeometry(0.985, 1.015, spec.depth, 40, 1, true);
  const band = new THREE.Mesh(bandGeo, cloth);
  band.scale.set(rx, 1, rz);
  belt.add(band);
  // Two thin borders — the woven edge a kacha carries.
  for (const dy of [spec.depth / 2, -spec.depth / 2]) {
    const edge = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, spec.depth * 0.14, 40, 1, true), trim);
    edge.position.y = dy;
    edge.scale.set(rx, 1, rz);
    belt.add(edge);
  }

  // The knot, front and to the subject's left (+x, facing +z), where the ends
  // are tucked and left to hang.
  const a = THREE.MathUtils.degToRad(38);
  const knotPos = new THREE.Vector3(Math.sin(a) * rx * 1.02, -spec.depth * 0.1, Math.cos(a) * rz * 1.02);
  const knot = new THREE.Mesh(new THREE.SphereGeometry(spec.depth * 0.34, 12, 8), cloth);
  knot.position.copy(knotPos);
  // A flattened lump of folded cloth, not a bead.
  knot.scale.set(1.25, 0.85, 0.5);
  knot.rotation.y = a;
  belt.add(knot);

  holder.add(belt);
  holder.updateWorldMatrix(true, true);
  attachKeepingWorld(belt, bone);

  // ── The two hanging ends, each a pendulum on its own pivot. ──
  interface Tail {
    pivot: THREE.Object3D;
    /** Swing toward +x and toward +z, radians, and their rates. */
    sx: number; sz: number; vx: number; vz: number;
    length: number;
  }
  const tails: Tail[] = [];
  for (const [offset, length, width] of [[-0.35, spec.tail, spec.depth * 0.9], [0.35, spec.tail * 0.8, spec.depth * 0.75]] as const) {
    const pivot = new THREE.Group();
    pivot.name = 'kacha-tail';
    const geo = new THREE.PlaneGeometry(width, length, 1, 6);
    geo.translate(0, -length / 2, 0);
    const strip = new THREE.Mesh(geo, tailCloth);
    // Face out from the waist, so the ribbon is seen flat, not edge-on.
    strip.rotation.y = a;
    pivot.add(strip);
    pivot.position.copy(knotPos).add(new THREE.Vector3(offset * spec.depth * Math.cos(a), 0, -offset * spec.depth * Math.sin(a)));
    belt.add(pivot);
    tails.push({ pivot, sx: 0, sz: 0, vx: 0, vz: 0, length });
  }

  // The current's own clock, so the drift keeps moving between frames.
  let currentS = 0;
  // Per-frame state, in world space.
  const prev: THREE.Vector3[] = tails.map(() => new THREE.Vector3());
  const prevV: THREE.Vector3[] = tails.map(() => new THREE.Vector3());
  let primed = 0;
  const w = new THREE.Vector3();
  const vel = new THREE.Vector3();
  const acc = new THREE.Vector3();
  const parentQ = new THREE.Quaternion();
  const worldQ = new THREE.Quaternion();
  const swingQ = new THREE.Quaternion();
  const bodyQ = new THREE.Quaternion();
  const bodyQInv = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'XZY');

  /** The holder carries only a heading (view yaw + clip yaw), never a tilt. */
  const readHeading = (): void => {
    holder.getWorldQuaternion(bodyQ);
    bodyQInv.copy(bodyQ).invert();
  };

  const hangStraight = (): void => {
    readHeading();
    for (const t of tails) {
      t.pivot.parent?.getWorldQuaternion(parentQ);
      t.pivot.quaternion.copy(parentQ.invert().multiply(bodyQ));
    }
  };
  hangStraight();

  return {
    update(dtMs: number, bodyHeight: number): void {
      if (dtMs <= 0 || bodyHeight <= 0) {
        // A still (reduced motion, or the first frame): the ends hang plumb.
        hangStraight();
        return;
      }
      const dt = Math.min(dtMs, 50) / 1000;
      currentS += dt;
      const drift = medium.current * Math.sin((currentS / medium.currentPeriodS) * Math.PI * 2);
      const toMetres = METRES_TALL / bodyHeight;
      readHeading();
      tails.forEach((t, i) => {
        t.pivot.getWorldPosition(w);
        if (primed < 2) {
          prevV[i].set(0, 0, 0);
          prev[i].copy(w);
          return;
        }
        vel.copy(w).sub(prev[i]).multiplyScalar(toMetres / dt);
        acc.copy(vel).sub(prevV[i]).divideScalar(dt);
        prev[i].copy(w);
        prevV[i].copy(vel);
        // A pendulum hung from an accelerating point swings AGAINST the
        // acceleration.
        const L = t.length * METRES_TALL;
        acc.applyQuaternion(bodyQInv);
        const ax = THREE.MathUtils.clamp(acc.x - drift, -60, 60);
        const az = THREE.MathUtils.clamp(acc.z + drift * 0.4, -60, 60);
        const ay = THREE.MathUtils.clamp(acc.y, -60, 60);
        const geff = Math.max(medium === AIR ? 1 : 0.5, medium.gravity + ay);
        t.vx += (-(geff / L) * Math.sin(t.sx) - (ax / L) * Math.cos(t.sx) - medium.damping * t.vx) * dt;
        t.vz += (-(geff / L) * Math.sin(t.sz) - (az / L) * Math.cos(t.sz) - medium.damping * t.vz) * dt;
        t.sx = THREE.MathUtils.clamp(t.sx + t.vx * dt, -MAX_SWING, MAX_SWING);
        t.sz = THREE.MathUtils.clamp(t.sz + t.vz * dt, -MAX_SWING, MAX_SWING);
        e.set(t.sz, 0, -t.sx);
        worldQ.copy(bodyQ).multiply(swingQ.setFromEuler(e));
        t.pivot.parent?.getWorldQuaternion(parentQ);
        t.pivot.quaternion.copy(parentQ.invert().multiply(worldQ));
      });
      primed = Math.min(2, primed + 1);
    },
  };
}
