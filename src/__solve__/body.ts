// Throwaway: build a one-leg pose from targets, and measure it.
import * as THREE from 'three';
import { Model, legIK, legPose, stapuHandsOnHips, other, DEG, type Pose } from './rig';
import { STAPU_ANKLE_FLAT, STAPU_FLOOR_CLEAR, type StapuSide } from '../components/games/shared/instruction-scene/clips/stapu-shared';
import type { JointId } from '../components/games/shared/instruction-scene/rig-map';

export const yawDir = (deg: number): THREE.Vector3 => new THREE.Vector3(Math.sin(deg / DEG), 0, Math.cos(deg / DEG));
/** The standing knee points where the foot points (L1: about 6.3 degrees out). */
export const STAND_KNEE_YAW = 6.31;

export interface Target {
  st: StapuSide;
  drop: number;      // pelvis drop (fraction of height), as solved (before FLOOR_CLEAR)
  shift: number;     // magnitude toward the standing foot (fraction of height)
  ankle: THREE.Vector3; // free ankle joint target, her frame
  flex: number;      // free ankle flex (absolute)
  kneeDir: THREE.Vector3; // where the free knee points
  standYaw?: number;
}

export interface Built { joints: Pose; drop: number; shift: number; standRow: number[]; freeRow: number[]; freeReach: number; standReach: number }

export function build(m: Model, t: Target): Built {
  const r = m.s.rest;
  const fr = other(t.st);
  const sgn = t.st === 'L' ? 1 : -1;
  const off = new THREE.Vector3(sgn * t.shift * 1.7, -(t.drop - STAPU_FLOOR_CLEAR) * 1.7, 0);
  const Hs = r.H[t.st].clone().add(off);
  const Hf = r.H[fr].clone().add(off);
  const yaw = (t.standYaw ?? STAND_KNEE_YAW) * (t.st === 'L' ? 1 : -1);
  const stand = legIK(r, t.st, Hs, m.start[`ankle${t.st}`], yawDir(yaw));
  const free = legIK(r, fr, Hf, t.ankle, t.kneeDir);
  const joints: Pose = { ...legPose(t.st, stand.row), ...legPose(fr, free.row, t.flex), ...stapuHandsOnHips() };
  return { joints, drop: t.drop - STAPU_FLOOR_CLEAR, shift: sgn * t.shift, standRow: stand.row, freeRow: [...free.row, t.flex], freeReach: free.reach, standReach: stand.reach };
}

export function apply(m: Model, b: Built): void {
  m.s.setPose(b.joints, b.drop, b.shift);
}

/** Move the free ankle target up/down so the lowest toe vertex sits at `toeY`. */
export function seatToe(m: Model, t: Target, toeY: number, what: 'toe' | 'sole' = 'toe'): Target {
  let cur = { ...t, ankle: t.ankle.clone() };
  for (let i = 0; i < 3; i += 1) {
    apply(m, build(m, cur));
    const fr = other(t.st);
    const low = what === 'toe' ? m.toeLow(fr) : m.soleLow(fr);
    const ank = m.s.b.at(`ankle${fr}` as JointId);
    // Errors from the IK clamp show here: the ankle may not reach.
    const dy = toeY - low;
    cur = { ...cur, ankle: new THREE.Vector3(cur.ankle.x, ank.y + dy, cur.ankle.z) };
  }
  return cur;
}

export interface Metrics {
  g: number; standKnee: number; freeKnee: number; com: { side: number; along: number };
  hipTowLL: number; kneeSide: number; plant: number; toeLow: number; soleLow: number; tipZ: number; tipX: number; ankleY: number;
}

export function measure(m: Model, st: StapuSide): Metrics {
  const b = m.s.b;
  const fr = other(st);
  const at = (j: string): THREE.Vector3 => b.at(j as JointId);
  const ang = (s: StapuSide): number => {
    const h = at(`hip${s}`); const k = at(`knee${s}`); const a = at(`ankle${s}`);
    return Math.acos(THREE.MathUtils.clamp(h.clone().sub(k).normalize().dot(a.clone().sub(k).normalize()), -1, 1)) * DEG;
  };
  const h = at(`hip${st}`); const k = at(`knee${st}`); const a = at(`ankle${st}`);
  const ha = a.clone().sub(h); const hk = k.clone().sub(h);
  const perp = hk.clone().sub(ha.clone().multiplyScalar(hk.dot(ha) / ha.lengthSq()));
  const own = st === 'R' ? 1 : -1;
  const hipMid = at('hipL').add(at('hipR')).multiplyScalar(0.5);
  const pv = (p: THREE.Vector3): number => p.x / (0.11939 + 3 - p.z);
  const tip = m.tipOf(fr);
  return {
    g: m.g(at(`ankle${fr}`), st),
    standKnee: ang(st), freeKnee: ang(fr),
    com: m.comOff(m.com(), st),
    hipTowLL: ((pv(hipMid) - pv(at(`ankle${st}`))) * own) / m.LL2,
    kneeSide: perp.x,
    plant: Math.max(a.distanceTo(m.start[`ankle${st}`]), m.tipOf(st).distanceTo(m.tip[st])),
    toeLow: m.toeLow(fr), soleLow: m.soleLow(fr), tipZ: tip.z, tipX: tip.x, ankleY: at(`ankle${fr}`).y,
  };
}

export { STAPU_ANKLE_FLAT };
