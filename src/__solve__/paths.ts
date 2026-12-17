// Throwaway: build a whole L2 path (drop, shift, standing leg, free leg per row) from targets, and check it densely.
import * as THREE from 'three';
import { Model, legIK, legPose, stapuHandsOnHips, other, DEG, type Pose } from './rig';
import { measure, yawDir, STAND_KNEE_YAW } from './body';
import { Clear } from './clear';
import {
  STAPU_FLOOR_CLEAR, STAPU_FREE_PATHS, STAPU_STANDING_DIP, STAPU_SHIFT, stapuCurve, type StapuSide,
} from '../components/games/shared/instruction-scene/clips/stapu-shared';
import type { JointId } from '../components/games/shared/instruction-scene/rig-map';

export const HOME_FREE = STAPU_FREE_PATHS.settle.rows[STAPU_FREE_PATHS.settle.rows.length - 1];
export const HOME_DROP = 0.006565;
export const homeStand = (): number[] => stapuCurve(STAPU_STANDING_DIP.rows, (HOME_DROP - STAPU_STANDING_DIP.lo) / (STAPU_STANDING_DIP.hi - STAPU_STANDING_DIP.lo));

export interface Channels {
  /** Free ankle, relative to the standing ankle's start spot, her frame. */
  ankle(u: number): THREE.Vector3;
  kneeDir(u: number): THREE.Vector3;
  flex(u: number): number;
  drop(u: number): number;
  shift(u: number): number;
  standYaw?: number | ((u: number) => number);
}

/** Rows: [drop, shift, stand x6, free x7]. */
export type Rows = number[][];

export function solvePath(m: Model, ch: Channels, n = 13, pinHome = true): Rows {
  const r = m.s.rest; const st: StapuSide = 'R'; const fr = other(st);
  const rows: Rows = [];
  for (let i = 0; i < n; i += 1) {
    const u = i / (n - 1);
    if (i === 0 && pinHome) { rows.push([HOME_DROP, STAPU_SHIFT, ...homeStand(), ...HOME_FREE]); continue; }
    const drop = ch.drop(u); const shift = ch.shift(u);
    const off = new THREE.Vector3(-shift * 1.7, -(drop - STAPU_FLOOR_CLEAR) * 1.7, 0);
    const sy = typeof ch.standYaw === 'function' ? ch.standYaw(u) : (ch.standYaw ?? STAND_KNEE_YAW);
    const stand = legIK(r, st, r.H[st].clone().add(off), m.start.ankleR, yawDir(-sy));
    const A = m.start.ankleR.clone().add(ch.ankle(u));
    const free = legIK(r, fr, r.H[fr].clone().add(off), A, ch.kneeDir(u));
    rows.push([drop, shift, ...stand.row, ...free.row, ch.flex(u)]);
  }
  return rows;
}

/** As the kit will play it: Catmull-Rom over every column. */
export function poseRows(rows: Rows, p: number, st: StapuSide = 'R'): { joints: Pose; drop: number; shift: number } {
  const v = stapuCurve(rows, p);
  const fr = other(st);
  const joints: Pose = { ...legPose(st, v.slice(2, 8)), ...legPose(fr, v.slice(8, 14), v[14]), ...stapuHandsOnHips() };
  return { joints, drop: v[0] - STAPU_FLOOR_CLEAR, shift: (st === 'L' ? 1 : -1) * v[1] };
}

export interface PathReport {
  ok: boolean; lines: string[];
  worst: { plant: number; com: number; comAlong: [number, number]; legLow: number; legUp: number; body: number; lowest: number; hipTow: number; kneeSide: number; minSk: number };
  end: ReturnType<typeof measure>;
}

/**
 * Check a path densely. `soleFloorUntilG`: sole must stay >= `clearSole` until |g| passes this
 * (the near edge); `endToe`: lowest toe vertex at the end.
 */
export function checkPath(m: Model, c: Clear | null, rows: Rows, opts: { samples?: number; edgeG: number; clearSole?: number; box: 'side' | 'cross'; verbose?: boolean; meshEvery?: number }): PathReport {
  const N = opts.samples ?? 36;
  const lines: string[] = [];
  const w = { plant: 0, com: 0, comAlong: [1, 0] as [number, number], legLow: 1, legUp: 1, body: 1, lowest: 1, hipTow: -1, kneeSide: 0, minSk: 180 };
  let ok = true;
  let end: ReturnType<typeof measure> | null = null;
  for (let i = 0; i <= N; i += 1) {
    const p = i / N;
    const b = poseRows(rows, p);
    m.s.setPose(b.joints, b.drop, b.shift);
    const mm = measure(m, 'R');
    const cl = c ? c.measure('R', opts.meshEvery ?? 3) : null;
    w.plant = Math.max(w.plant, mm.plant);
    w.com = Math.max(w.com, mm.com.side);
    w.comAlong = [Math.min(w.comAlong[0], mm.com.along), Math.max(w.comAlong[1], mm.com.along)];
    w.hipTow = Math.max(w.hipTow, mm.hipTowLL);
    w.kneeSide = Math.max(w.kneeSide, Math.abs(mm.kneeSide));
    w.minSk = Math.min(w.minSk, mm.standKnee);
    if (cl) { w.legLow = Math.min(w.legLow, cl.legLow); w.legUp = Math.min(w.legUp, cl.legUp); w.body = Math.min(w.body, cl.body); w.lowest = Math.min(w.lowest, cl.lowest); }
    const gAbs = opts.box === 'side' ? mm.g : -mm.g;
    const clearSole = opts.clearSole ?? 0.02;
    let bad = '';
    if (i > 0 && i < N && gAbs < opts.edgeG && mm.soleLow < clearSole && p > 0.15) bad += ' LOWSOLE';
    if (mm.plant > 0.005) bad += ' PLANT';
    if (mm.com.side > 0.04 || mm.com.along < 0 || mm.com.along > 1) bad += ' COM';
    if (cl && (cl.legLow < 0.03 || cl.body < 0.03 || cl.lowest < -0.0005)) bad += ' CLEAR';
    if (cl && cl.legUp < 0.008) bad += ' UPPER';
    if (mm.hipTowLL > 0.08) bad += ' HIP';
    if (Math.abs(mm.kneeSide) > 0.02) bad += ' KNEESIDE';
    if (bad) ok = false;
    if (opts.verbose || bad) lines.push(`  p ${p.toFixed(3)} drop ${(b.drop * 170).toFixed(1)}cm g ${mm.g.toFixed(3)} sole ${(mm.soleLow * 100).toFixed(1)} toe ${(mm.toeLow * 100).toFixed(1)} sk ${mm.standKnee.toFixed(1)} fk ${mm.freeKnee.toFixed(1)} com ${(mm.com.side * 100).toFixed(1)}@${mm.com.along.toFixed(2)} plant ${(mm.plant * 100).toFixed(2)} hip ${mm.hipTowLL.toFixed(3)} kneeSide ${(mm.kneeSide * 100).toFixed(1)}${cl ? ` legLow ${(cl.legLow * 100).toFixed(1)} legUp ${(cl.legUp * 100).toFixed(1)} body ${(cl.body * 100).toFixed(1)} low ${(cl.lowest * 100).toFixed(2)}` : ''}${bad}`);
    if (i === N) end = mm;
  }
  return { ok, lines, worst: w, end: end! };
}

export const smooth = (u: number): number => { const x = Math.max(0, Math.min(1, u)); return x * x * (3 - 2 * x); };
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const fmtRows = (rows: Rows): string => rows.map((r) => `      [${r.map((v, i) => (i < 2 ? v.toFixed(6) : v.toFixed(3))).join(', ')}],`).join('\n');
export { DEG };
export type { JointId };
