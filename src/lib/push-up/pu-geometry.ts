/**
 * pu-geometry.ts — pure, DOM-free geometry for every Push-up Test level (EA3,
 * "The Akhada").
 *
 * Level 1 is the wall push-up (Code X p.159): the player stands an arm's
 * length from a wall, hands on it at shoulder height and width, and the phone
 * sees them side-on ("Side view at the wall", Build Spec B5). The push-up
 * moves in the plane the camera looks at, so the elbow angle and the line of
 * the body read well (Code X p.158, "Reads well: elbow angle at the bottom;
 * lock-out; body line").
 *
 * Landmarks arrive raw and unmirrored: `x` a share of frame width, `y` a share
 * of frame height. Every length is in frame-height units (`X = x * w / h`,
 * `Y = y`). Seen from the side one arm is nearer the phone; the game reads
 * that one, chosen at the camera check and kept for the round. The arm
 * helpers are the Arm Curl ones (the same elbow, read the same way).
 */
import {
  ARM_IDX, ARM_VIS, FULL_FRAME, HIP_VIS, IDX as ARM_IDX_ALL, LandmarkSmoother, armSeen, clamp01, elbowAngleDeg, hyp, insideFrame, median,
  nearSide, pt, toScreenLen, toScreenX, toScreenY, trunkLen, vis, visibleFrame,
  type ArmSide, type Lm, type P, type VisibleFrame,
} from '@/lib/arm-curl/curl-geometry';

export {
  ARM_IDX, ARM_VIS, FULL_FRAME, HIP_VIS, LandmarkSmoother, armSeen, clamp01, elbowAngleDeg, hyp, insideFrame, median, nearSide, pt,
  toScreenLen, toScreenX, toScreenY, trunkLen, vis, visibleFrame,
};
export type { ArmSide, Lm, P, VisibleFrame };

/** MediaPipe pose indices this game reads (the Arm Curl set, with the feet). */
export const IDX = {
  ...ARM_IDX_ALL,
  L_ANKLE: 27,
  R_ANKLE: 28,
  L_HEEL: 29,
  R_HEEL: 30,
} as const;

/** The leg landmarks of one side. */
export const LEG_IDX: Readonly<Record<ArmSide, { hip: number; knee: number; ankle: number }>> = Object.freeze({
  left: { hip: IDX.L_HIP, knee: IDX.L_KNEE, ankle: IDX.L_ANKLE },
  right: { hip: IDX.R_HIP, knee: IDX.R_KNEE, ankle: IDX.R_ANKLE },
});

/** Visibility a knee or ankle needs to be used for the body line. */
export const LEG_VIS = 0.45;

/** Which point the line of the body is read to: the ankle when the camera sees it, else the knee. */
export type BodyVia = 'ankle' | 'knee';

const DEG = 180 / Math.PI;

/** The angle at `b` between `a` and `c`, degrees (180 for a straight line). */
export function angleAt(a: P, b: P, c: P): number | null {
  const ux = a.x - b.x;
  const uy = a.y - b.y;
  const vx = c.x - b.x;
  const vy = c.y - b.y;
  const lu = Math.hypot(ux, uy);
  const lv = Math.hypot(vx, vy);
  if (lu < 1e-6 || lv < 1e-6) return null;
  const k = Math.max(-1, Math.min(1, (ux * vx + uy * vy) / (lu * lv)));
  return Math.acos(k) * DEG;
}

/** The point the body line is read to on this side, if the camera sees it well enough. */
export function bodyViaOf(lm: readonly Lm[], side: ArmSide): BodyVia | null {
  const g = LEG_IDX[side];
  if (vis(lm[g.ankle]) >= LEG_VIS) return 'ankle';
  if (vis(lm[g.knee]) >= LEG_VIS) return 'knee';
  return null;
}

/**
 * The line of the body: the angle at the hip between the shoulder and the
 * ankle (or the knee), degrees. 180 is straight as a plank; it falls whether
 * the hips pike back or sag towards the wall. Null when the chosen point, or
 * the hip, is not seen.
 */
export function bodyLineDeg(lm: readonly Lm[], aspect: number, side: ArmSide, via: BodyVia): number | null {
  const a = ARM_IDX[side];
  const g = LEG_IDX[side];
  const end = via === 'ankle' ? g.ankle : g.knee;
  if (vis(lm[a.shoulder]) < ARM_VIS || vis(lm[a.hip]) < HIP_VIS || vis(lm[end]) < LEG_VIS) return null;
  return angleAt(pt(lm[a.shoulder], aspect), pt(lm[a.hip], aspect), pt(lm[end], aspect));
}

/**
 * Which way the player faces in the raw picture: towards the wall, where the
 * hands are. +1 towards larger x. Read from the wrist against the shoulder,
 * with the nose as the tie-break.
 */
export function wallFacingOf(lm: readonly Lm[], aspect: number, side: ArmSide): 1 | -1 {
  const a = ARM_IDX[side];
  const dx = (lm[a.wrist].x - lm[a.shoulder].x) * aspect;
  if (Math.abs(dx) > 0.02) return dx > 0 ? 1 : -1;
  return lm[IDX.NOSE].x >= lm[a.shoulder].x ? 1 : -1;
}

/**
 * How far the hand reaches towards the wall from the shoulder, frame-height
 * units, along `facing` (negative when it is behind the shoulder).
 */
export function reachOf(lm: readonly Lm[], aspect: number, side: ArmSide, facing: 1 | -1): number {
  const a = ARM_IDX[side];
  return (lm[a.wrist].x - lm[a.shoulder].x) * aspect * facing;
}

/**
 * How deep the push-up is, 0 with the arms straight (at `topDeg`) to 1 with
 * the elbow at `depthDeg` (a right angle, as the camera reads it).
 */
export function depthFrac(angle: number | null, topDeg: number, depthDeg: number): number {
  if (angle === null) return 0;
  return clamp01((topDeg - angle) / Math.max(1, topDeg - depthDeg));
}

/** The near side's leg points, or null for one not seen. */
export function legPoints(lm: readonly Lm[], side: ArmSide): { knee: P | null; ankle: P | null } {
  const g = LEG_IDX[side];
  const p = (i: number): P | null => (vis(lm[i]) >= LEG_VIS ? { x: lm[i].x, y: lm[i].y } : null);
  return { knee: p(g.knee), ankle: p(g.ankle) };
}

/** Distance between two raw landmarks in frame-height units. */
export function lmDist(a: Lm, b: Lm, aspect: number): number {
  return hyp(pt(a, aspect), pt(b, aspect));
}

// ── on the mat (Levels 2 and 3) ─────────────────────────────────────────
//
// From Level 2 the push-up is on the floor (Code X p.159: "Mat side-on to the
// phone; phone on the floor 2 m away, landscape"). The body lies along the
// picture: the head at one end, the knees (Level 2) or the feet (Level 3) at
// the other, the hands on the mat under the shoulders.

/** Where the push-up is done: standing at a wall (Level 1) or on the mat. */
export type PuPosture = 'wall' | 'floor';

/**
 * Which way the head points in the raw picture, lying side-on: +1 towards
 * larger x. Read from the shoulder against the hip, with the nose as the
 * tie-break.
 */
export function headFacingOf(lm: readonly Lm[], aspect: number, side: ArmSide): 1 | -1 {
  const a = ARM_IDX[side];
  const dx = (lm[a.shoulder].x - lm[a.hip].x) * aspect;
  if (Math.abs(dx) > 0.02) return dx > 0 ? 1 : -1;
  return lm[IDX.NOSE].x >= lm[a.hip].x ? 1 : -1;
}

/**
 * How steep the line from `low` up to `high` is, degrees from level (0 flat,
 * 90 upright). Raw landmarks, aspect-corrected.
 */
export function inclineDeg(low: Lm, high: Lm, aspect: number): number {
  const dx = Math.abs(high.x - low.x) * aspect;
  const dy = low.y - high.y;
  return Math.atan2(dy, Math.max(1e-6, dx)) * DEG;
}

/**
 * Where the hip sits against the straight line from the shoulder to the
 * knee (or the ankle), frame-height units: positive below the line (the hips
 * sagging towards the floor), negative above it (piked up). Null when a
 * point is not seen.
 */
export function hipOffLine(lm: readonly Lm[], aspect: number, side: ArmSide, via: BodyVia): number | null {
  const a = ARM_IDX[side];
  const g = LEG_IDX[side];
  const end = via === 'ankle' ? g.ankle : g.knee;
  if (vis(lm[a.shoulder]) < ARM_VIS || vis(lm[a.hip]) < HIP_VIS || vis(lm[end]) < LEG_VIS) return null;
  const s = pt(lm[a.shoulder], aspect);
  const k = pt(lm[end], aspect);
  const h = pt(lm[a.hip], aspect);
  const dx = s.x - k.x;
  if (Math.abs(dx) < 1e-6) return null;
  // The line's height at the hip's x; y grows downwards, so below the line is positive.
  const lineY = k.y + ((h.x - k.x) / dx) * (s.y - k.y);
  return h.y - lineY;
}

/**
 * What the body rests on at the far end, on the mat: the knees (Level 2, the
 * CSEP standard for women) or the toes (Level 3, the CSEP standard for men,
 * "body straight from head to heels").
 */
export type PuSupport = 'knees' | 'toes';

/** The angle at the knee between the hip and the ankle, degrees (180 for a straight leg). Null when a point is not seen. */
export function kneeAngleDeg(lm: readonly Lm[], aspect: number, side: ArmSide): number | null {
  const g = LEG_IDX[side];
  if (vis(lm[g.hip]) < HIP_VIS || vis(lm[g.knee]) < LEG_VIS || vis(lm[g.ankle]) < LEG_VIS) return null;
  return angleAt(pt(lm[g.hip], aspect), pt(lm[g.knee], aspect), pt(lm[g.ankle], aspect));
}

/**
 * How high the knee is above the hand on the mat, frame-height units
 * (positive: the knee above the hand). On the knees it is about 0; in a
 * plank on the toes, about 0.4 of the trunk.
 */
export function kneeAboveHand(lm: readonly Lm[], side: ArmSide): number {
  const a = ARM_IDX[side];
  const g = LEG_IDX[side];
  return lm[a.wrist].y - lm[g.knee].y;
}
