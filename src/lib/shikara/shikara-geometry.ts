/**
 * shikara-geometry.ts — pure, DOM-free geometry shared by every Shikara on
 * Dal Lake level.
 *
 * Landmarks arrive raw and unmirrored, `x` a share of frame width and `y` a
 * share of frame height. Every distance is taken in frame-height units
 * (`X = x * w / h`, `Y = y`) and then expressed as a share of the calibrated
 * shoulder width `SW` (sideways) or of the calibrated trunk height `TRv`
 * (up and down), so the paddle's reach scales with the body and not with the
 * camera.
 *
 * The hands are read in the body's own frame, anchored on the live hip
 * mid-point (the pelvis barely moves on a chair):
 *
 *   u  sideways from the hip mid-point, in SW, positive toward the player's
 *      own LEFT;
 *   v  down from the calibrated shoulder line (0) to the hip line (1).
 *
 * The paddle at the chest sits near (u 0, v 0.35); a stroke sweeps both
 * hands down past the hip on one side, to about (u ±0.7, v 0.9).
 */
import { emaAlpha } from '@/lib/game/smoothing';

export interface Lm {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

/** MediaPipe pose indices the Shikara rules read. Anatomical left is 11/13/15/23/25/27. */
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

/** +1 for the player's left, -1 for the right: the sign of `u` on that side. */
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
 * Tilt of the line from the right point to the left point, degrees, positive
 * when the LEFT point is higher.
 */
function lineTiltDeg(left: Lm, right: Lm, aspect: number, leftDir: 1 | -1): number {
  const run = (left.x - right.x) * aspect * leftDir;
  const rise = right.y - left.y;
  if (Math.abs(run) <= 1e-6 && Math.abs(rise) <= 1e-6) return 0;
  return (Math.atan2(rise, Math.max(1e-6, run)) * 180) / Math.PI;
}

export function shoulderTiltDeg(lm: readonly Lm[], aspect: number, leftDir: 1 | -1): number {
  return lineTiltDeg(lm[IDX.L_SHOULDER], lm[IDX.R_SHOULDER], aspect, leftDir);
}

export function hipTiltDeg(lm: readonly Lm[], aspect: number, leftDir: 1 | -1): number {
  return lineTiltDeg(lm[IDX.L_HIP], lm[IDX.R_HIP], aspect, leftDir);
}

/**
 * Trunk tip, the source's reading: the tilt of the shoulder line against the
 * hip line, degrees, positive when the shoulders dip toward the player's own
 * LEFT (the left shoulder lower than the hips' line says it should be).
 */
export function trunkTipDeg(lm: readonly Lm[], aspect: number, leftDir: 1 | -1): number {
  return hipTiltDeg(lm, aspect, leftDir) - shoulderTiltDeg(lm, aspect, leftDir);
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

export interface SeatedSizes {
  /** Shoulder width. */
  SW: number;
  /** Hip width. */
  HW: number;
  /** Trunk: shoulder mid-point to hip mid-point. */
  TR: number;
  /** Trunk height: hip mid-point y minus shoulder mid-point y. */
  TRv: number;
}

export function seatedSizes(lm: readonly Lm[], aspect: number): SeatedSizes {
  const SW = dist(lm[IDX.L_SHOULDER], lm[IDX.R_SHOULDER], aspect);
  const HW = dist(lm[IDX.L_HIP], lm[IDX.R_HIP], aspect);
  const sx = (shoulderMidX(lm) - hipMidX(lm)) * aspect;
  const sy = shoulderMidY(lm) - hipMidY(lm);
  return { SW, HW, TR: Math.sqrt(sx * sx + sy * sy), TRv: hipMidY(lm) - shoulderMidY(lm) };
}

// ---------------------------------------------------------------------------
// The hands, in the body's own frame
// ---------------------------------------------------------------------------

/** What the hands reading needs from calibration. */
export interface HandsFrame {
  SW: number;
  TRv: number;
  leftDir: 1 | -1;
}

export interface HandsReading {
  /** The wrists' mid-point: sideways (SW, + toward the player's left) and down (0 shoulders, 1 hips). */
  mu: number;
  mv: number;
  /** Each wrist on its own. */
  lu: number;
  lv: number;
  ru: number;
  rv: number;
  /** The gap between the wrists, SW. */
  gap: number;
}

/** The hands in the body's frame, anchored on the live hip mid-point. */
export function handsReading(lm: readonly Lm[], f: HandsFrame, aspect: number): HandsReading {
  const hx = hipMidX(lm);
  const shY = hipMidY(lm) - f.TRv;
  const SW = Math.max(1e-6, f.SW);
  const TRv = Math.max(1e-6, f.TRv);
  const u = (l: Lm) => ((l.x - hx) * aspect * f.leftDir) / SW;
  const v = (l: Lm) => (l.y - shY) / TRv;
  const L = lm[IDX.L_WRIST];
  const R = lm[IDX.R_WRIST];
  const lu = u(L);
  const ru = u(R);
  const lv = v(L);
  const rv = v(R);
  return { mu: (lu + ru) / 2, mv: (lv + rv) / 2, lu, lv, ru, rv, gap: dist(L, R, aspect) / SW };
}

/** The raw frame point of a body-frame position (u, v), anchored on hip mid-point (hx, hy). */
export function bodyPoint(u: number, v: number, hx: number, hy: number, f: HandsFrame, aspect: number): { x: number; y: number } {
  return { x: hx + (u * f.SW * f.leftDir) / Math.max(1e-6, aspect), y: hy - f.TRv + v * f.TRv };
}

// ---------------------------------------------------------------------------
// Tracking confidence
// ---------------------------------------------------------------------------

export const CORE_MIN_VIS = 0.4;

const CORE_POINTS = [IDX.L_SHOULDER, IDX.R_SHOULDER, IDX.L_HIP, IDX.R_HIP] as const;

/**
 * True when the round must not count because the trunk cannot be trusted. The
 * wrists never hold the round: a hand sweeping down beside the thigh is often
 * half hidden, and MediaPipe still places it well (the Stapu lesson).
 */
export function trackingUnsure(lm: readonly Lm[] | null | undefined): boolean {
  if (!lm || lm.length < 33) return true;
  for (const i of CORE_POINTS) {
    const p = lm[i];
    if (vis(p) < CORE_MIN_VIS || !finiteLm(p)) return true;
  }
  return !finiteLm(lm[IDX.L_WRIST]) || !finiteLm(lm[IDX.R_WRIST]);
}

// ---------------------------------------------------------------------------
// Smoothing
// ---------------------------------------------------------------------------

/** Base EMA weight at the 30 fps reference: light, so a quick sweep is not flattened. */
export const SHIKARA_EMA_BASE = 0.55;

/** Exponential smoothing on all 33 landmarks, with no per-frame allocation. */
export class LandmarkSmoother {
  private readonly out: Lm[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
  private primed = false;

  reset(): void {
    this.primed = false;
  }

  smooth(lm: readonly Lm[], dtMs: number): readonly Lm[] {
    const a = emaAlpha(SHIKARA_EMA_BASE, dtMs);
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
