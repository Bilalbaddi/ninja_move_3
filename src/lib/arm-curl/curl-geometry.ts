/**
 * curl-geometry.ts — pure, DOM-free geometry for every Arm Curl level (SA3,
 * "The Chai Stall").
 *
 * The phone stands on its side, 1.5–2 m away at shoulder height, and the
 * player sits side-on to it (Code X p.130, "Space and phone"). The curl moves
 * in the plane the camera looks at, so the elbow angle reads well (Code X
 * p.129, "Reads well: elbow angle; full range; curl count").
 *
 * Landmarks arrive raw and unmirrored: `x` a share of frame width, `y` a share
 * of frame height. Every length is taken in frame-height units (`X = x * w /
 * h`, `Y = y`) so nothing depends on the shape of the picture.
 *
 * Seen from the side, one arm is nearer the phone and the other is hidden
 * behind the body. The game reads the nearer one: it is chosen at the camera
 * check and kept for the round.
 */
import {
  FULL_FRAME, LandmarkSmoother, insideFrame, median, toScreenLen, toScreenX, toScreenY, vis, visibleFrame,
  type Lm, type VisibleFrame,
} from '@/lib/four-stage/fsb-geometry';

export { FULL_FRAME, LandmarkSmoother, insideFrame, median, toScreenLen, toScreenX, toScreenY, vis, visibleFrame };
export type { Lm, VisibleFrame };

/** MediaPipe pose indices this game reads. Anatomical left is the odd index. */
export const IDX = {
  NOSE: 0,
  L_EAR: 7,
  R_EAR: 8,
  L_SHOULDER: 11,
  R_SHOULDER: 12,
  L_ELBOW: 13,
  R_ELBOW: 14,
  L_WRIST: 15,
  R_WRIST: 16,
  L_INDEX: 19,
  R_INDEX: 20,
  L_HIP: 23,
  R_HIP: 24,
  L_KNEE: 25,
  R_KNEE: 26,
} as const;

export type ArmSide = 'left' | 'right';

/** The landmarks of one side of the body. */
export interface ArmIdx {
  shoulder: number;
  elbow: number;
  wrist: number;
  index: number;
  hip: number;
  knee: number;
  ear: number;
}

export const ARM_IDX: Readonly<Record<ArmSide, ArmIdx>> = Object.freeze({
  left: { shoulder: IDX.L_SHOULDER, elbow: IDX.L_ELBOW, wrist: IDX.L_WRIST, index: IDX.L_INDEX, hip: IDX.L_HIP, knee: IDX.L_KNEE, ear: IDX.L_EAR },
  right: { shoulder: IDX.R_SHOULDER, elbow: IDX.R_ELBOW, wrist: IDX.R_WRIST, index: IDX.R_INDEX, hip: IDX.R_HIP, knee: IDX.R_KNEE, ear: IDX.R_EAR },
});

/** Visibility the arm's three points need to be read. */
export const ARM_VIS = 0.5;
/** Visibility the hip needs (it sits low and is often half hidden by the chair). */
export const HIP_VIS = 0.35;

/** A point in frame-height units. */
export interface P {
  x: number;
  y: number;
}

export function pt(l: Lm, aspect: number): P {
  return { x: l.x * aspect, y: l.y };
}

export function hyp(a: P, b: P): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

const DEG = 180 / Math.PI;

/** Is the arm on this side seen well enough to read? */
export function armSeen(lm: readonly Lm[] | null | undefined, side: ArmSide): boolean {
  if (!lm || lm.length < 33) return false;
  const a = ARM_IDX[side];
  return vis(lm[a.shoulder]) >= ARM_VIS && vis(lm[a.elbow]) >= ARM_VIS && vis(lm[a.wrist]) >= ARM_VIS;
}

/**
 * The arm nearer the phone. Seen from the side the far arm is hidden behind
 * the body: the pose model gives it a lower visibility and a larger depth
 * (`z`, smaller is nearer the camera).
 */
export function nearSide(lm: readonly Lm[]): ArmSide {
  const z = (i: number) => lm[i].z ?? 0;
  const dz = (z(IDX.L_SHOULDER) + z(IDX.L_ELBOW)) - (z(IDX.R_SHOULDER) + z(IDX.R_ELBOW));
  if (Math.abs(dz) > 0.1) return dz < 0 ? 'left' : 'right';
  const v = (s: ArmSide) => {
    const a = ARM_IDX[s];
    return vis(lm[a.shoulder]) + vis(lm[a.elbow]) * 1.5 + vis(lm[a.wrist]) * 1.5;
  };
  return v('left') >= v('right') ? 'left' : 'right';
}

/** Shoulder to hip on one side, frame-height units. */
export function trunkLen(lm: readonly Lm[], aspect: number, side: ArmSide): number {
  const a = ARM_IDX[side];
  return hyp(pt(lm[a.shoulder], aspect), pt(lm[a.hip], aspect));
}

/**
 * Which way the player faces in the raw picture: +1 towards larger x, -1
 * towards smaller. Seated side-on, the knees point forward of the hips; with
 * the knees out of the picture, the nose sits forward of the shoulder.
 */
export function facingOf(lm: readonly Lm[], aspect: number, side: ArmSide): 1 | -1 {
  const a = ARM_IDX[side];
  const tr = Math.max(1e-6, trunkLen(lm, aspect, side));
  const knee = lm[a.knee];
  const hip = lm[a.hip];
  if (vis(knee) >= 0.5 && vis(hip) >= HIP_VIS) {
    const dx = (knee.x - hip.x) * aspect;
    if (Math.abs(dx) > 0.3 * tr) return dx > 0 ? 1 : -1;
  }
  const dx = lm[IDX.NOSE].x - lm[a.shoulder].x;
  return dx >= 0 ? 1 : -1;
}

/**
 * The elbow angle in degrees: 180 with the arm straight, smaller as it bends
 * (the angle between the upper arm and the forearm, at the elbow). Null when
 * the forearm is too short to read (pointing at the camera).
 */
export function elbowAngleDeg(lm: readonly Lm[], aspect: number, side: ArmSide, minForearm = 0): number | null {
  const a = ARM_IDX[side];
  const s = pt(lm[a.shoulder], aspect);
  const e = pt(lm[a.elbow], aspect);
  const w = pt(lm[a.wrist], aspect);
  const ux = s.x - e.x;
  const uy = s.y - e.y;
  const vx = w.x - e.x;
  const vy = w.y - e.y;
  const lu = Math.hypot(ux, uy);
  const lv = Math.hypot(vx, vy);
  if (lu < 1e-6 || lv < 1e-6 || lv < minForearm) return null;
  const c = Math.max(-1, Math.min(1, (ux * vx + uy * vy) / (lu * lv)));
  return Math.acos(c) * DEG;
}

/**
 * The upper arm against the trunk, degrees: 0 with the elbow hanging by the
 * side along the line of the trunk, positive with the elbow forward (towards
 * where the player faces), negative behind.
 */
export function upperArmDeg(lm: readonly Lm[], aspect: number, side: ArmSide, facing: 1 | -1): number {
  const a = ARM_IDX[side];
  const s = pt(lm[a.shoulder], aspect);
  const h = pt(lm[a.hip], aspect);
  const e = pt(lm[a.elbow], aspect);
  const dx = h.x - s.x;
  const dy = h.y - s.y;
  const ax = e.x - s.x;
  const ay = e.y - s.y;
  const cross = dx * ay - dy * ax;
  const dot = dx * ax + dy * ay;
  return -Math.atan2(cross, dot) * DEG * facing;
}

/** How far the trunk leans from upright, degrees: positive forward, negative back. */
export function trunkLeanDeg(lm: readonly Lm[], aspect: number, side: ArmSide, facing: 1 | -1): number {
  const a = ARM_IDX[side];
  const s = pt(lm[a.shoulder], aspect);
  const h = pt(lm[a.hip], aspect);
  return Math.atan2((s.x - h.x) * facing, h.y - s.y) * DEG;
}

/** A soft-clamped 0..1. */
export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * How far up the curl is, 0 with the arm straight (at `downDeg`) to 1 fully
 * bent (at `fullDeg`).
 */
export function liftFrac(angle: number | null, downDeg: number, fullDeg: number): number {
  if (angle === null) return 0;
  return clamp01((downDeg - angle) / Math.max(1, downDeg - fullDeg));
}
