/**
 * tea-geometry.ts — pure, DOM-free geometry shared by every Tea Garden of
 * Darjeeling level.
 *
 * Landmarks arrive raw and unmirrored, `x` a share of frame width and `y` a
 * share of frame height. Every distance is taken in frame-height units
 * (`X = x * w / h`, `Y = y`) and then expressed as a share of a calibrated
 * size: the reach in ARM LENGTHS (the source: "how far the wrist point
 * travels from the body's mid-line, as a share of arm length"), the sway and
 * the feet in HIP WIDTHS, the lift of a foot in LEG LENGTHS, heights in TRUNK
 * HEIGHTS. So the leaves sit fairly for every body, whatever the camera.
 *
 * The hands are read against the body's mid-line, the live hip mid-point:
 *
 *   r  sideways from the mid-line toward a side, in arm lengths (positive
 *      toward that side);
 *   v  down from the shoulder line (0) to the hip line (1), anchored on the
 *      live hips with the calibrated trunk height.
 *
 * The turn is read from the shoulders: a body turning to look over one
 * shoulder shows a narrower shoulder line on screen, while the trunk's own
 * length does not change, so the ratio of the two (against the same ratio
 * standing square at the camera check) times the turn whatever the distance.
 */
import { emaAlpha } from '@/lib/game/smoothing';

export interface Lm {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

/** MediaPipe pose indices the Tea Garden rules read. Anatomical left is 11/13/15/23/25/27. */
export const IDX = {
  NOSE: 0,
  L_SHOULDER: 11,
  R_SHOULDER: 12,
  L_ELBOW: 13,
  R_ELBOW: 14,
  L_WRIST: 15,
  R_WRIST: 16,
  L_HIP: 23,
  R_HIP: 24,
  L_KNEE: 25,
  R_KNEE: 26,
  L_ANKLE: 27,
  R_ANKLE: 28,
} as const;

export type Side = 'left' | 'right';

export function otherSide(s: Side): Side {
  return s === 'left' ? 'right' : 'left';
}

/** +1 for the player's left, -1 for the right. */
export function sideSign(s: Side): 1 | -1 {
  return s === 'left' ? 1 : -1;
}

// ---------------------------------------------------------------------------
// Visible frame (the part of an object-cover video the player can see)
// ---------------------------------------------------------------------------

export interface VisibleFrame { x0: number; x1: number; y0: number; y1: number } // normalised 0..1

export const FULL_FRAME: VisibleFrame = Object.freeze({ x0: 0, x1: 1, y0: 0, y1: 1 });

export function visibleFrame(frameW: number, frameH: number, boxW: number, boxH: number): VisibleFrame {
  const s = Math.max(boxW / frameW, boxH / frameH);
  const fx = Math.min(1, boxW / (frameW * s));
  const fy = Math.min(1, boxH / (frameH * s));
  return { x0: (1 - fx) / 2, x1: (1 + fx) / 2, y0: (1 - fy) / 2, y1: (1 + fy) / 2 };
}

/** Is a landmark inside the visible frame with a margin? */
export function insideFrame(l: Lm, vf: VisibleFrame, margin: number): boolean {
  return l.x >= vf.x0 + margin && l.x <= vf.x1 - margin && l.y >= vf.y0 + margin && l.y <= vf.y1 - margin;
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

export function dist(a: Lm, b: Lm, aspect: number): number {
  const dx = (a.x - b.x) * aspect;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function vis(l: Lm | undefined): number {
  return l ? (l.visibility ?? 1) : 0;
}

export function finiteLm(l: Lm | undefined): boolean {
  return !!l && Number.isFinite(l.x) && Number.isFinite(l.y);
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function hipMidX(lm: readonly Lm[]): number {
  return (lm[IDX.L_HIP].x + lm[IDX.R_HIP].x) / 2;
}

export function hipMidY(lm: readonly Lm[]): number {
  return (lm[IDX.L_HIP].y + lm[IDX.R_HIP].y) / 2;
}

export function shoulderMidX(lm: readonly Lm[]): number {
  return (lm[IDX.L_SHOULDER].x + lm[IDX.R_SHOULDER].x) / 2;
}

export function shoulderMidY(lm: readonly Lm[]): number {
  return (lm[IDX.L_SHOULDER].y + lm[IDX.R_SHOULDER].y) / 2;
}

export function ankleMidX(lm: readonly Lm[]): number {
  return (lm[IDX.L_ANKLE].x + lm[IDX.R_ANKLE].x) / 2;
}

export function ankleMidY(lm: readonly Lm[]): number {
  return (lm[IDX.L_ANKLE].y + lm[IDX.R_ANKLE].y) / 2;
}

export function kneeMidY(lm: readonly Lm[]): number {
  return (lm[IDX.L_KNEE].y + lm[IDX.R_KNEE].y) / 2;
}

/**
 * `+1` or `-1`: which way anatomical left lies along raw x. Shoulders and hips
 * vote together, so one swapped pair cannot flip it.
 */
export function leftDirOf(lm: readonly Lm[]): 1 | -1 {
  const d = (lm[IDX.L_SHOULDER].x - lm[IDX.R_SHOULDER].x) + (lm[IDX.L_HIP].x - lm[IDX.R_HIP].x);
  return d >= 0 ? 1 : -1;
}

/**
 * Trunk lean: the angle of the hip-to-shoulder mid-line from upright,
 * degrees, positive toward the player's own LEFT.
 */
export function trunkLeanDeg(lm: readonly Lm[], aspect: number, leftDir: 1 | -1): number {
  const dx = (shoulderMidX(lm) - hipMidX(lm)) * aspect * leftDir;
  const dy = hipMidY(lm) - shoulderMidY(lm);
  if (dy <= 1e-6) return 0;
  return (Math.atan2(dx, dy) * 180) / Math.PI;
}

// ---------------------------------------------------------------------------
// Body sizes
// ---------------------------------------------------------------------------

export interface StandingSizes {
  /** Shoulder width. */
  SW: number;
  /** Hip width. */
  HW: number;
  /** Trunk: shoulder mid-point to hip mid-point (unchanged by a turn about the spine). */
  TR: number;
  /** Trunk height: hip mid-point y minus shoulder mid-point y. */
  TRv: number;
  /** Each arm, shoulder to elbow to wrist, and the mean of the two. */
  armL: number;
  armR: number;
  arm: number;
  /** Each leg, hip to knee to ankle, and the mean of the two. */
  leg: number;
}

export function armLength(lm: readonly Lm[], aspect: number, side: Side): number {
  const s = side === 'left' ? IDX.L_SHOULDER : IDX.R_SHOULDER;
  const e = side === 'left' ? IDX.L_ELBOW : IDX.R_ELBOW;
  const w = side === 'left' ? IDX.L_WRIST : IDX.R_WRIST;
  return dist(lm[s], lm[e], aspect) + dist(lm[e], lm[w], aspect);
}

/** How straight an arm hangs: the shoulder-to-wrist line against the arm's two segments (1 = straight). */
export function armStraightness(lm: readonly Lm[], aspect: number, side: Side): number {
  const s = side === 'left' ? IDX.L_SHOULDER : IDX.R_SHOULDER;
  const w = side === 'left' ? IDX.L_WRIST : IDX.R_WRIST;
  const len = armLength(lm, aspect, side);
  return len > 1e-6 ? dist(lm[s], lm[w], aspect) / len : 0;
}

function legLength(lm: readonly Lm[], aspect: number): number {
  const l = dist(lm[IDX.L_HIP], lm[IDX.L_KNEE], aspect) + dist(lm[IDX.L_KNEE], lm[IDX.L_ANKLE], aspect);
  const r = dist(lm[IDX.R_HIP], lm[IDX.R_KNEE], aspect) + dist(lm[IDX.R_KNEE], lm[IDX.R_ANKLE], aspect);
  return (l + r) / 2;
}

export function standingSizes(lm: readonly Lm[], aspect: number): StandingSizes {
  const SW = dist(lm[IDX.L_SHOULDER], lm[IDX.R_SHOULDER], aspect);
  const HW = dist(lm[IDX.L_HIP], lm[IDX.R_HIP], aspect);
  const sx = (shoulderMidX(lm) - hipMidX(lm)) * aspect;
  const sy = shoulderMidY(lm) - hipMidY(lm);
  const armL = armLength(lm, aspect, 'left');
  const armR = armLength(lm, aspect, 'right');
  return {
    SW,
    HW,
    TR: Math.sqrt(sx * sx + sy * sy),
    TRv: hipMidY(lm) - shoulderMidY(lm),
    armL,
    armR,
    arm: (armL + armR) / 2,
    leg: legLength(lm, aspect),
  };
}

// ---------------------------------------------------------------------------
// The hands, against the body's mid-line
// ---------------------------------------------------------------------------

/** What the hands reading needs from calibration. */
export interface BodyFrame {
  /** Arm length and trunk height, frame-height units. */
  arm: number;
  TRv: number;
  leftDir: 1 | -1;
}

export interface WristReading {
  /** Sideways from the live hip mid-point, arm lengths, positive toward the player's own LEFT. */
  u: number;
  /** Down from the shoulder line (0) to the hip line (1). */
  v: number;
}

export interface HandsReading {
  left: WristReading;
  right: WristReading;
}

export function handsReading(lm: readonly Lm[], f: BodyFrame, aspect: number): HandsReading {
  const hx = hipMidX(lm);
  const shY = hipMidY(lm) - f.TRv;
  const arm = Math.max(1e-6, f.arm);
  const TRv = Math.max(1e-6, f.TRv);
  const read = (l: Lm): WristReading => ({ u: ((l.x - hx) * aspect * f.leftDir) / arm, v: (l.y - shY) / TRv });
  return { left: read(lm[IDX.L_WRIST]), right: read(lm[IDX.R_WRIST]) };
}

/**
 * The reach toward one side: the farther of the two wrists along that side,
 * arm lengths from the mid-line, and its height. Either wrist counts, so a
 * swapped left-right label from the pose model never loses a pluck (the near
 * hand is what reaches; a far hand would have to cross the whole body).
 */
export function reachToward(h: HandsReading, side: Side): { r: number; v: number; hand: Side } {
  const k = sideSign(side);
  const l = h.left.u * k;
  const r = h.right.u * k;
  return l >= r ? { r: l, v: h.left.v, hand: 'left' } : { r, v: h.right.v, hand: 'right' };
}

/** The raw frame point at `r` arm lengths toward `side` and height `v`, anchored on the hip mid-point (hx, hy). */
export function bodyPoint(side: Side, r: number, v: number, hx: number, hy: number, f: BodyFrame, aspect: number): { x: number; y: number } {
  return { x: hx + (r * sideSign(side) * f.arm * f.leftDir) / Math.max(1e-6, aspect), y: hy - f.TRv + v * f.TRv };
}

// ---------------------------------------------------------------------------
// The turn
// ---------------------------------------------------------------------------

/**
 * How square the shoulders are to the camera, 1 standing square as at the
 * camera check, smaller as the upper body turns: the shoulder line against
 * the trunk's length, over the same ratio at calibration. The trunk's length
 * does not change when the body turns about the spine, nor with the distance
 * to the phone.
 */
export function squareness(lm: readonly Lm[], aspect: number, swOverTr0: number): number {
  const SW = dist(lm[IDX.L_SHOULDER], lm[IDX.R_SHOULDER], aspect);
  const sx = (shoulderMidX(lm) - hipMidX(lm)) * aspect;
  const sy = shoulderMidY(lm) - hipMidY(lm);
  const TR = Math.sqrt(sx * sx + sy * sy);
  if (TR <= 1e-6 || swOverTr0 <= 1e-6) return 1;
  return SW / TR / swOverTr0;
}

/**
 * The head turned toward a side: the nose's sideways offset from the shoulder
 * mid-point, shoulder widths (calibrated), positive toward the player's own
 * LEFT. About 0 facing the camera; looking over a shoulder carries it well
 * out toward that shoulder.
 */
export function headTurn(lm: readonly Lm[], aspect: number, SW: number, leftDir: 1 | -1): number {
  return ((lm[IDX.NOSE].x - shoulderMidX(lm)) * aspect * leftDir) / Math.max(1e-6, SW);
}

// ---------------------------------------------------------------------------
// Tracking confidence
// ---------------------------------------------------------------------------

export const CORE_MIN_VIS = 0.4;

const CORE_POINTS = [IDX.L_SHOULDER, IDX.R_SHOULDER, IDX.L_HIP, IDX.R_HIP] as const;

/**
 * True when the round must not count because the trunk cannot be trusted. The
 * wrists and ankles never hold the round on visibility alone: a hand out at
 * the side is often half-confident and still placed well (the Stapu lesson).
 */
export function trackingUnsure(lm: readonly Lm[] | null | undefined): boolean {
  if (!lm || lm.length < 33) return true;
  for (const i of CORE_POINTS) {
    const p = lm[i];
    if (vis(p) < CORE_MIN_VIS || !finiteLm(p)) return true;
  }
  return !finiteLm(lm[IDX.L_WRIST]) || !finiteLm(lm[IDX.R_WRIST]) || !finiteLm(lm[IDX.L_ANKLE]) || !finiteLm(lm[IDX.R_ANKLE]);
}

// ---------------------------------------------------------------------------
// Smoothing
// ---------------------------------------------------------------------------

/** Base EMA weight at the 30 fps reference: light, so a reach is not flattened. */
export const TEA_EMA_BASE = 0.5;

/** Exponential smoothing on all 33 landmarks, with no per-frame allocation. */
export class LandmarkSmoother {
  private readonly out: Lm[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
  private primed = false;

  reset(): void {
    this.primed = false;
  }

  smooth(lm: readonly Lm[], dtMs: number): readonly Lm[] {
    const a = emaAlpha(TEA_EMA_BASE, dtMs);
    const n = Math.min(33, lm.length);
    for (let i = 0; i < n; i++) {
      const s = lm[i];
      const o = this.out[i];
      if (!this.primed) {
        o.x = s.x;
        o.y = s.y;
        o.z = s.z ?? 0;
      } else {
        o.x = a * s.x + (1 - a) * o.x;
        o.y = a * s.y + (1 - a) * o.y;
        o.z = a * (s.z ?? 0) + (1 - a) * (o.z ?? 0);
      }
      o.visibility = s.visibility ?? 1;
    }
    this.primed = true;
    return this.out;
  }
}
