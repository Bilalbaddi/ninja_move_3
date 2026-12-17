/**
 * Mango Season · Level 1, Low Branches (`mango-season-l1`): leap high, squat
 * low, as the activity plays it (`src/lib/mango-season/mango-round.ts`,
 * `LEVEL1_SCRIPT`; "Seven Camera-Ready Balance Activities", activity 3).
 *
 * She stands facing the phone under the low branch of Grandfather's old
 * Alphonso tree. The camera check: she stands tall, raises both arms once
 * (the camera learns her reach) and lowers them. The story card. Then three
 * mangoes, each the same:
 *
 *   GLOW     a ripe mango glows a hand's length above her reach
 *            (`MANGO_ABOVE_REACH_LL`); she looks up at it.
 *   JUMP     a small dip, arms swinging back; she drives up through her toes,
 *            arms sweeping forward and up, and leaves the floor from both
 *            feet. At the top both hands touch the mango and pluck it.
 *   LAND     toes, then heels, both feet together; the knees soak up the
 *            landing and she settles with them slightly bent, the mango
 *            brought down to her chest.
 *   HOLD     two seconds of stillness (`HOLD_MS`): the ring at her feet fills
 *            and the mango turns golden.
 *   BASKET   "Squat to the basket": hands at the chest, she sits back as onto
 *            a low stool until her hips are level with her standing knees,
 *            and the mango drops into the basket beside her. She stands tall.
 *   BREATH   arms down, a breath, and the next mango ripens.
 *
 * After the third: three golden mangoes in the basket, and Grandfather proud.
 *
 * ── HOW THE BODY IS MOVED ──
 *
 * Everything is sagittal and symmetric: both legs carry the same row, and
 * nothing moves her sideways (so the landing's sideways stillness, which the
 * engine reads, is exact). The tables below were solved offline on the real
 * rig (a throwaway solver, not kept; `__tests__/mango-season-l1-physical-rules`
 * re-measures the result):
 *
 *   SQUAT_PATH  hip flexion 13.5 -> 88, knee 176 -> 62 degrees (knee flex
 *               -9.6 -> 30) and the pelvis tipped forward 0 -> 32 degrees,
 *               together along one parameter `u`. Each row is the drop and the
 *               forward offset of her origin, and the shin's abduction, that
 *               keep both ankles on their spots (the knees go out over the
 *               toes). At u = 1 the hips are at the height her knees stand at
 *               (the engine's depth 1.00), the centre of mass over the
 *               midfoot.
 *   TOE_PATH    the ankle from flat (7.77) to pointed (-35): the offset that
 *               keeps the balls of the feet on their spots, so the heels rise.
 *               Additive to SQUAT_PATH, because the foot's orientation is
 *               absolute (only the ankle moves under it).
 *
 * Arm rows are written relative to the TRUNK and tipped with it
 * (`leanArm`): a posed joint is absolute in this kit, so without the tip the
 * hands would stay where they were while the chest leaned onto them.
 *
 * ── CHAPTERS (deck order) ──
 *
 *   0 pluck   the first mango glows; the jump and the pluck (slow motion).
 *   1 land    the landing and the two-second hold; the mango turns golden.
 *   2 basket  the squat to the basket and standing tall.
 *   3 setup   the start: standing tall, raising both arms once.
 *   4 length  the second mango, whole.
 *   5 reads   the third mango's landing, its squat, and the ending.
 */

import type { ClipChapter, InstructionClip, JointPose, Keyframe } from '../clip-types';
import type { JointId } from '../rig-map';
import { STAPU_FLOOR_CLEAR, STAPU_START_DROP, STAPU_START_LEG } from './stapu-shared';

type Pose = Partial<Record<JointId, JointPose>>;
type Row = readonly number[];

/** The rig, metres, her own frame (her left +X, anterior +Z, floor 0), as solved. */
export const MANGO_RIG = Object.freeze({
  height: 1.7,
  /** Leg length, hip-knee plus knee-ankle: the engine's LL. */
  legLength: 0.7977,
  /** Standing hip joint and knee joint heights (the engine's standing hips and knees). */
  hipY: 0.899,
  kneeY: 0.488,
  /** Ankle joints and balls of the feet in the stance. */
  ankleX: 0.085,
  ankleZ: 0.113,
  toeZ: 0.243,
  /** The wrists at full reach, standing as posed (the camera check's reach line). */
  reachY: 1.8037,
  /**
   * The hands' depth at the top of the jump: rising onto her toes carries her
   * forward over them, so she meets the mango 9 cm in front of where her
   * hands reach standing. The mango hangs here (from the phone, depth does not
   * show; height does).
   */
  pluckZ: 0.205,
});

/** Either leg standing: Stapu's two-foot start (knees soft at 176), sole flat. */
const LEG_STAND: Row = Object.freeze([...STAPU_START_LEG, 7.7711, 0, -8]);
/** The squat path's far end: hip, knee, pelvis tip (forward is negative here). */
const SQUAT_END = Object.freeze({ hip: 88, knee: 30, pelvis: -32 });
const ANKLE_FLAT = 7.7711;
const ANKLE_POINTED = -35;

/**
 * [drop, forward, knee abduction] evenly along u 0..1 (see the header): the
 * drop and forward offset of her origin, fractions of height, and the shin's
 * abduction that keeps each ankle on its spot sideways (the hip's outward
 * twist carries the knee out over the toes as the thigh rises; the shin comes
 * back in under it).
 */
const SQUAT_PATH: readonly (readonly [number, number, number])[] = Object.freeze([
  [0, 0, -2.053],
  [0.0041, -0.01576, -2.554],
  [0.01332, -0.031, -3.039],
  [0.02753, -0.04528, -3.493],
  [0.04654, -0.05817, -3.903],
  [0.07007, -0.06928, -4.257],
  [0.09778, -0.07823, -4.542],
  [0.12927, -0.0847, -4.748],
  [0.16411, -0.0884, -4.866],
  [0.2018, -0.08911, -4.889],
  [0.24182, -0.08666, -4.811],
]);
/** [drop, forward] for the ankle from flat to pointed, evenly (toes kept on their spots). */
const TOE_PATH: readonly (readonly [number, number])[] = Object.freeze([
  [0.00005, -0.00025],
  [-0.00666, 0.00516],
  [-0.01283, 0.01116],
  [-0.01841, 0.01771],
  [-0.02335, 0.02474],
  [-0.0276, 0.0322],
  [-0.03114, 0.04002],
  [-0.03392, 0.04814],
  [-0.03593, 0.05647],
]);

/** Engine depth (hips from standing toward standing knee height) at each SQUAT_PATH row. */
export const MANGO_DEPTH_AT = Object.freeze([0, 0.02, 0.05, 0.11, 0.19, 0.29, 0.4, 0.53, 0.68, 0.83, 1.0]);

/** The left arm, relative to the trunk: [shoulder, elbow, wrist] x [flex, abduct, twist]. The right mirrors it. */
export const MANGO_ARMS = Object.freeze({
  relaxed: Object.freeze([4, -38, 0, 12, -38, 0, 12, -38, 0]),
  /** Swung back for the dip. */
  back: Object.freeze([-42, -38, 0, -34, -38, 0, -28, -38, 0]),
  /** Passing in front on the way up. */
  forward: Object.freeze([85, -46, 0, 90, -46, 0, 90, -46, 0]),
  /** Both arms straight up, hands a mango's width apart (the reach line and the pluck). */
  up: Object.freeze([175, -52, 0, 175, -52, 0, 175, -52, 0]),
  /** The mango at the chest: wrists 6.8 cm either side of the midline at 1.25 m, elbows out, fingers up. */
  chest: Object.freeze([18.494, 0.077, -40.882, 89.353, -27.626, -95.587, 134.149, -32.735, 8.607]),
});

// ── Small quaternion helpers: the solver's world-axis composition, for the lean ──

type Q = [number, number, number, number]; // x, y, z, w
const DEG = Math.PI / 180;
const qAxis = (ax: 0 | 1 | 2, rad: number): Q => {
  const s = Math.sin(rad / 2);
  const q: Q = [0, 0, 0, Math.cos(rad / 2)];
  q[ax] = s;
  return q;
};
const qMul = (a: Q, b: Q): Q => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
/** `pose-solver.ts`'s `anatomical` for a left limb: twist(Y) . flex(-X) . abduct(Z). */
const anat = (flex: number, abduct: number, twist: number): Q =>
  qMul(qMul(qAxis(1, twist * DEG), qAxis(0, -flex * DEG)), qAxis(2, abduct * DEG));
const wrap = (v: number): number => ((((v + 180) % 360) + 360) % 360) - 180;
/** Back to [flex, abduct, twist] (a YXZ Euler decomposition), the solution nearest `near`. */
function unanat(q: Q, near: readonly number[]): number[] {
  const [x, y, z, w] = q;
  const m13 = 2 * (x * z + w * y);
  const m21 = 2 * (x * y + w * z);
  const m22 = 1 - 2 * (x * x + z * z);
  const m23 = 2 * (y * z - w * x);
  const m31 = 2 * (x * z - w * y);
  const m33 = 1 - 2 * (x * x + y * y);
  const m11 = 1 - 2 * (y * y + z * z);
  const ex = Math.asin(-Math.max(-1, Math.min(1, m23)));
  let ey: number;
  let ez: number;
  if (Math.abs(m23) < 0.9999999) {
    ey = Math.atan2(m13, m33);
    ez = Math.atan2(m21, m22);
  } else {
    ey = Math.atan2(-m31, m11);
    ez = 0;
  }
  const a = [-ex / DEG, ez / DEG, ey / DEG];
  const b = [wrap(-(180 - ex / DEG)), wrap(ez / DEG + 180), wrap(ey / DEG + 180)];
  const dist = (u: number[]): number => u.reduce((s, v, i) => s + Math.abs(wrap(v - near[i])), 0);
  const pick = dist(a) <= dist(b) ? a : b;
  // Keep the same turn as `near` (no 360-degree jumps between samples).
  return pick.map((v, i) => near[i] + wrap(v - near[i]));
}

/** One joint's [flex, abduct, twist], relative to the trunk, tipped with a trunk tipped by `pelvisFlex`. */
export function leanJoint(near: readonly number[], pelvisFlex: number): number[] {
  if (pelvisFlex === 0) return [near[0], near[1], near[2]];
  return unanat(qMul(qAxis(0, -pelvisFlex * DEG), anat(near[0], near[1], near[2])), near);
}

/** An arm row, relative to the trunk, tipped with a trunk tipped by `pelvisFlex`. */
export function leanArm(row: Row, pelvisFlex: number): number[] {
  if (pelvisFlex === 0) return [...row];
  const out: number[] = [];
  for (let j = 0; j < row.length / 3; j += 1) out.push(...leanJoint(row.slice(j * 3, j * 3 + 3), pelvisFlex));
  return out;
}

// ── The timeline ───────────────────────────────────────────────────────

/** The landing hold (`mango-landing.ts`'s HOLD_MS). */
export const MANGO_HOLD_MS = 2000;
/** Between the golden verdict and the squat call (`mango-round.ts`'s AFTER_LAND_MS). */
export const MANGO_AFTER_LAND_MS = 900;
/** The breath between mangoes (LEVEL1_SCRIPT.breathMs) and standing still before the next appears (READY_STILL_MS). */
export const MANGO_BREATH_MS = 2500;
export const MANGO_READY_MS = 600;
/** How high the jump carries her, metres, from the push-off on her toes. */
export const MANGO_JUMP_RISE = 0.12;
const G = 9.81;
const V0 = Math.sqrt(2 * G * MANGO_JUMP_RISE);
/** Time in the air, ms. */
export const MANGO_FLIGHT_MS = Math.round(((2 * V0) / G) * 1000);

/** One mango, beat by beat (clip ms). */
export interface MangoRep {
  /** 0-based. */
  readonly index: number;
  /** The mango appears and glows; the "Jump!" call. */
  readonly glow: number;
  readonly dipFrom: number;
  readonly dipTo: number;
  readonly takeoff: number;
  readonly apex: number;
  /** Both hands at the mango: it leaves the branch. */
  readonly pluck: number;
  /** Toes touch. */
  readonly touch: number;
  /** Heels down, both feet: the engine's landing moment. */
  readonly land: number;
  /** The hold ring fills from `land` to `golden`; the mango turns golden. */
  readonly golden: number;
  /** "Squat to the basket." */
  readonly squatCue: number;
  readonly downFrom: number;
  readonly downTo: number;
  /** The mango leaves her hands at the bottom and lands in the basket. */
  readonly release: number;
  readonly inBasket: number;
  readonly upFrom: number;
  readonly upTo: number;
  /** Standing tall again: the breath starts. */
  readonly stood: number;
}

function rep(index: number, glow: number): MangoRep {
  const dipFrom = glow + 1000;
  const dipTo = dipFrom + 450;
  const takeoff = dipTo + 250;
  const apex = takeoff + MANGO_FLIGHT_MS / 2;
  const touch = takeoff + MANGO_FLIGHT_MS;
  const land = touch + 90;
  const golden = land + MANGO_HOLD_MS;
  const squatCue = golden + MANGO_AFTER_LAND_MS;
  const downFrom = squatCue + 250;
  const downTo = downFrom + 1300;
  const upFrom = downTo + 350;
  const upTo = upFrom + 1300;
  return {
    index, glow, dipFrom, dipTo, takeoff, apex, pluck: apex - 40, touch, land, golden, squatCue,
    downFrom, downTo, release: downTo + 120, inBasket: downTo + 640, upFrom, upTo, stood: upTo + 300,
  };
}

/** The camera check: arms up, held, down. */
export const MANGO_CALIBRATION = Object.freeze({ upFrom: 500, upTo: 1300, downFrom: 1900, downTo: 2700 });
/** The story card before the first mango. */
export const MANGO_INTRO = Object.freeze({ from: 2900, to: 5600 });

/**
 * One level's clip, beat by beat: the camera check, the story card, then
 * `count` mangoes a breath apart, then the ending. Every level plays the same
 * jump, the same mango height and the same squat; only the count changes.
 */
export interface MangoTimeline {
  readonly reps: readonly MangoRep[];
  readonly ending: { readonly from: number; readonly to: number };
  readonly durationMs: number;
}

export function mangoTimeline(count: number): MangoTimeline {
  const reps: MangoRep[] = [rep(0, 5800)];
  for (let i = 1; i < count; i += 1) reps.push(rep(i, reps[i - 1].stood + MANGO_BREATH_MS + MANGO_READY_MS + 100));
  const last = reps[reps.length - 1];
  const ending = Object.freeze({ from: last.stood + 300, to: last.stood + 5300 });
  return Object.freeze({ reps: Object.freeze(reps), ending, durationMs: ending.to + 500 });
}

/** Level 1: three mangoes. */
export const MANGO_L1_TIMELINE = mangoTimeline(3);
/** The three mangoes of Level 1. */
export const MANGO_REPS: readonly MangoRep[] = MANGO_L1_TIMELINE.reps;
const [R1, R2, R3] = MANGO_REPS;
/** The ending: three golden mangoes, Grandfather proud. */
export const MANGO_ENDING = MANGO_L1_TIMELINE.ending;

// ── Sampling ───────────────────────────────────────────────────────────

const smooth = (u: number): number => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};
const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;
const lerpRow = (a: Row, b: Row, u: number): number[] => a.map((v, i) => v + (b[i] - v) * u);

/** A table evenly spaced in u, read linearly, every column. */
function table(rows: readonly (readonly number[])[], u: number): number[] {
  const x = Math.max(0, Math.min(1, u)) * (rows.length - 1);
  const i = Math.min(rows.length - 2, Math.floor(x));
  const f = x - i;
  return rows[i].map((v, c) => lerp(v, rows[i + 1][c], f));
}

/** A piecewise track: [t, value] keys, smooth between them, held at the ends. */
function track(keys: readonly (readonly [number, number])[], t: number): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i += 1) {
    const [t1, v1] = keys[i];
    if (t <= t1) {
      const [t0, v0] = keys[i - 1];
      return lerp(v0, v1, smooth((t - t0) / Math.max(1, t1 - t0)));
    }
  }
  return keys[keys.length - 1][1];
}

/** Knees soft for the hold after landing (engine depth ~0.03). */
const U_HOLD = 0.16;
/** The dip before the jump, and the deepest point of the landing (depth ~0.2). */
const U_DIP = 0.45;
const U_ABSORB = 0.42;

function squatKeys(reps: readonly MangoRep[]): [number, number][] {
  const k: [number, number][] = [[0, 0]];
  for (const r of reps) {
    k.push(
      [r.dipFrom, 0], [r.dipTo, U_DIP], [r.takeoff, 0.02],
      [r.apex, 0.07], [r.touch, 0.03], [r.touch + 300, U_ABSORB], [r.touch + 750, U_HOLD],
      [r.downFrom, U_HOLD], [r.downTo, 1], [r.upFrom, 1], [r.upTo, 0],
    );
  }
  return k;
}
function ankleKeys(reps: readonly MangoRep[]): [number, number][] {
  const k: [number, number][] = [[0, ANKLE_FLAT]];
  for (const r of reps) {
    k.push([r.dipTo, ANKLE_FLAT], [r.takeoff, ANKLE_POINTED], [r.apex, -30], [r.touch, -28], [r.land, ANKLE_FLAT]);
  }
  return k;
}
/** Head look: positive tilts up toward the mango. */
function lookKeys(reps: readonly MangoRep[]): [number, number][] {
  const k: [number, number][] = [[0, 0], [MANGO_CALIBRATION.upFrom, 0], [MANGO_CALIBRATION.upTo, 10], [MANGO_CALIBRATION.downFrom, 10], [MANGO_CALIBRATION.downTo, 0]];
  for (const r of reps) {
    k.push([r.glow + 200, 0], [r.glow + 700, 16], [r.dipFrom, 12], [r.dipTo, 8], [r.apex, 18], [r.touch, 10], [r.touch + 450, 0]);
  }
  return k;
}

/** Arm keys: [t, row]. Between keys the rows blend smoothly. */
function armKeys(reps: readonly MangoRep[]): [number, Row][] {
  const A = MANGO_ARMS;
  const C = MANGO_CALIBRATION;
  const k: [number, Row][] = [[0, A.relaxed], [C.upFrom, A.relaxed], [C.upFrom + 400, A.forward], [C.upTo, A.up], [C.downFrom, A.up], [C.downFrom + 400, A.forward], [C.downTo, A.relaxed]];
  for (const r of reps) {
    k.push(
      [r.dipFrom, A.relaxed], [r.dipTo, A.back], [r.dipTo + 150, A.forward], [r.takeoff + 40, A.up],
      [r.touch - 60, A.up], [r.touch + 180, A.forward], [r.touch + 500, A.chest],
      [r.stood, A.chest], [r.stood + 750, A.relaxed],
    );
  }
  return k;
}
/** A timeline's tracks, built once per timeline. */
interface Tracks {
  readonly squat: [number, number][];
  readonly ankle: [number, number][];
  readonly look: [number, number][];
  readonly arm: [number, Row][];
}
const TRACKS = new WeakMap<MangoTimeline, Tracks>();
function tracksOf(tl: MangoTimeline): Tracks {
  let tr = TRACKS.get(tl);
  if (!tr) {
    tr = { squat: squatKeys(tl.reps), ankle: ankleKeys(tl.reps), look: lookKeys(tl.reps), arm: armKeys(tl.reps) };
    TRACKS.set(tl, tr);
  }
  return tr;
}

function armAt(keys: readonly [number, Row][], t: number): number[] {
  if (t <= keys[0][0]) return [...keys[0][1]];
  for (let i = 1; i < keys.length; i += 1) {
    const [t1, r1] = keys[i];
    if (t <= t1) {
      const [t0, r0] = keys[i - 1];
      return lerpRow(r0, r1, smooth((t - t0) / Math.max(1, t1 - t0)));
    }
  }
  return [...keys[keys.length - 1][1]];
}

/** Height of the jump above the toe-anchored pose, metres, at clip time t. */
function riseAt(reps: readonly MangoRep[], t: number): number {
  for (const r of reps) {
    if (t > r.takeoff && t < r.touch) {
      const s = (t - r.takeoff) / 1000;
      return Math.max(0, V0 * s - (G * s * s) / 2);
    }
  }
  return 0;
}

/** The squat parameter at clip time t of a timeline (0 standing, 1 the basket squat). For the props. */
export function mangoSquatAt(tl: MangoTimeline, t: number): number {
  return track(tracksOf(tl).squat, t);
}
/** Level 1's squat parameter at clip time t. */
export function mangoSquatU(t: number): number {
  return mangoSquatAt(MANGO_L1_TIMELINE, t);
}
/** The engine's depth at squat parameter u (interpolated from the solved rows). */
export function mangoDepthOf(u: number): number {
  const x = Math.max(0, Math.min(1, u)) * (MANGO_DEPTH_AT.length - 1);
  const i = Math.min(MANGO_DEPTH_AT.length - 2, Math.floor(x));
  return lerp(MANGO_DEPTH_AT[i], MANGO_DEPTH_AT[i + 1], x - i);
}

const DROP = STAPU_START_DROP - STAPU_FLOOR_CLEAR;

/**
 * Both legs, the pelvis tip and her origin's offsets at squat parameter `u`
 * (0 standing, 1 the basket squat, hips at standing knee height), feet flat
 * on their spots: the solved squat path, for other clips that sit low on this
 * rig (Shikara Level 3's held sit). `leg` is [hip, knee, ankle] x [flex,
 * abduct, twist], mirrored by the solver; `drop` and `forward` are fractions
 * of her height.
 */
export function mangoSquatPoseAt(u: number): { leg: number[]; pelvis: number; drop: number; forward: number } {
  const leg = [...LEG_STAND];
  leg[0] = lerp(LEG_STAND[0], SQUAT_END.hip, u);
  leg[3] = lerp(LEG_STAND[3], SQUAT_END.knee, u);
  const [sDrop, sFwd, kneeAbduct] = table(SQUAT_PATH, u);
  leg[4] = kneeAbduct;
  return { leg, pelvis: SQUAT_END.pelvis * u, drop: DROP + sDrop, forward: sFwd };
}

function legPose(side: 'L' | 'R', r: Row): Pose {
  return {
    [`hip${side}`]: { flex: r[0], abduct: r[1], twist: r[2] },
    [`knee${side}`]: { flex: r[3], abduct: r[4], twist: r[5] },
    [`ankle${side}`]: { flex: r[6], abduct: r[7], twist: r[8] },
  } as Pose;
}
function armPose(side: 'L' | 'R', r: Row): Pose {
  return {
    [`shoulder${side}`]: { flex: r[0], abduct: r[1], twist: r[2] },
    [`elbow${side}`]: { flex: r[3], abduct: r[4], twist: r[5] },
    [`wrist${side}`]: { flex: r[6], abduct: r[7], twist: r[8] },
  } as Pose;
}

/** The pose at clip time `t` of a timeline, as a key. */
function keyAt(tl: MangoTimeline, t: number): Keyframe {
  const tr = tracksOf(tl);
  const u = track(tr.squat, t);
  const ankle = track(tr.ankle, t);
  const look = track(tr.look, t);
  const pelvis = SQUAT_END.pelvis * u;
  const leg = [...LEG_STAND];
  leg[0] = lerp(LEG_STAND[0], SQUAT_END.hip, u);
  leg[3] = lerp(LEG_STAND[3], SQUAT_END.knee, u);
  leg[6] = ankle;
  const arm = leanArm(armAt(tr.arm, t), pelvis);
  const [sDrop, sFwd, kneeAbduct] = table(SQUAT_PATH, u);
  leg[4] = kneeAbduct;
  const [aDrop, aFwd] = table(TOE_PATH, (ANKLE_FLAT - ankle) / (ANKLE_FLAT - ANKLE_POINTED));
  return {
    t,
    joints: {
      ...legPose('L', leg),
      ...legPose('R', leg),
      ...armPose('L', arm),
      ...armPose('R', arm),
      pelvis: { flex: pelvis },
      // The head stays nearly level as the trunk tips, and looks up at the mango.
      neck: { flex: pelvis * 0.5 + look * 0.35 },
      head: { flex: pelvis * 0.2 + look },
    },
    rootDrop: DROP + sDrop + aDrop - riseAt(tl.reps, t) / MANGO_RIG.height,
    rootForward: sFwd + aFwd,
    ease: 'linear',
  };
}

const SAMPLE_MS = 20;

/** A timeline's keys, sampled every 20 ms with the flight's corners exact. */
export function buildMangoKeys(tl: MangoTimeline): Keyframe[] {
  const keys: Keyframe[] = [];
  const times = new Set<number>();
  for (let t = 0; t <= tl.durationMs; t += SAMPLE_MS) times.add(t);
  // The flight is short: sample its corners exactly.
  for (const r of tl.reps) for (const t of [r.takeoff, r.apex, r.touch, r.land]) times.add(Math.round(t));
  for (const t of Array.from(times).sort((a, b) => a - b)) keys.push(keyAt(tl, t));
  return keys;
}

/** One chapter per card, in deck order (see the header). */
export const MANGO_L1_CHAPTERS: readonly ClipChapter[] = Object.freeze([
  { fromMs: R1.glow - 200, toMs: R1.touch + 500, rate: 0.6 },
  { fromMs: R1.touch - 100, toMs: R1.golden + 700 },
  { fromMs: R1.golden + 800, toMs: R1.stood + 300 },
  { fromMs: 0, toMs: MANGO_CALIBRATION.downTo + 200 },
  { fromMs: R2.glow - 800, toMs: R2.stood + 300 },
  { fromMs: R3.touch - 100, toMs: MANGO_ENDING.to },
]);

export const MANGO_SEASON_L1_CLIP: InstructionClip = {
  id: 'mango-season-l1',
  activityName: 'Mango Season · Level 1',
  durationMs: MANGO_L1_TIMELINE.durationMs,
  // Mid the first squat: hips at knee level, the mango at her chest over the basket.
  stillAtMs: R1.downTo + 60,
  chapters: MANGO_L1_CHAPTERS,
  scoredMovement:
    'src/lib/mango-season/mango-round.ts LEVEL1_SCRIPT: three mangoes. mango-jump.ts: take-off is both ankles '
    + '0.06 LL above their resting height and the hips 0.035 LL up for 50 ms; landing is both ankles back within '
    + '0.045 LL, the two within 170 ms of each other; the pluck is both wrists 0.06 LL above the standing reach '
    + 'line. mango-landing.ts: settled when the hip mid-point moves sideways slower than 0.18 LL/s and stays '
    + 'within 0.045 LL for 400 ms, within 1.5 s of landing, then held within 0.08 LL for HOLD_MS 2000: steady, '
    + 'and the mango turns golden; no step. mango-squat.ts: depth is the hip mid-point\'s drop toward the '
    + 'standing knee height; the basket at 0.6; standing again below 0.22 for 300 ms; no wrist within 0.1 LL of '
    + 'the hip-knee line while rising. This clip jumps from both feet (a dip, toes last off the floor), rises '
    + '12 cm, touches the mango with both hands at the top, lands toes then heels on both feet together, '
    + 'settles with soft knees and no sideways movement for the two-second hold, then squats with the mango '
    + 'at the chest to depth 1.00 (hips at standing-knee height) and stands tall.',
  keys: buildMangoKeys(MANGO_L1_TIMELINE),
};
