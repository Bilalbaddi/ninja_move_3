/**
 * monsoon-geometry.ts — pure, DOM-free geometry shared by every Monsoon Lane
 * level.
 *
 * Landmarks arrive raw and unmirrored, `x` a share of frame width and `y` a
 * share of frame height. Every distance is taken in frame-height units
 * (`X = x * w / h`, `Y = y`) and then expressed as a share of the calibrated
 * leg length `LL`, so the puddle, the bar and the step scale with the body
 * and not with the camera.
 *
 * The lane runs side to side, the direction the camera measures best. A
 * position along it is `u`: the sideways distance from the middle of the
 * lane (the calibrated hip mid-point), in LL, positive in the direction of
 * the crossing under way.
 */
import { emaAlpha } from '@/lib/game/smoothing';

export interface Lm {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

/** MediaPipe pose indices the Monsoon Lane rules read. Anatomical left is 11/15/23/25/27. */
export const IDX = {
  NOSE: 0,
  L_SHOULDER: 11,
  R_SHOULDER: 12,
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

export const LEG_IDX: Record<Side, { hip: number; knee: number; ankle: number }> = {
  left: { hip: IDX.L_HIP, knee: IDX.L_KNEE, ankle: IDX.L_ANKLE },
  right: { hip: IDX.R_HIP, knee: IDX.R_KNEE, ankle: IDX.R_ANKLE },
};

export function otherSide(s: Side): Side {
  return s === 'left' ? 'right' : 'left';
}

// ---------------------------------------------------------------------------
// The lane's layout, in LL from the middle of the lane
// ---------------------------------------------------------------------------

export const LANE = {
  /** The dry steps either side of the puddle: where the hips stand between crossings. */
  SPOT_U: 0.42,
  /**
   * The puddle's water, half its width (drawn). Wide enough to read clearly
   * from two metres, yet the inner foot on a dry step (0.30) stays clear of it.
   */
  PUDDLE_HALF: 0.19,
  /** The wet ground round it, half its width (drawn). */
  WET_HALF: 0.28,
  /**
   * The bar across the puddle, half its length: its posts stand in the water's
   * edge, clear of the inner foot on each dry step (0.30). At Level 3 a foot's
   * height counts only over this span, never while it waits beside it.
   */
  BAR_HALF: 0.215,
  /** A foot put down with its ankle this close to the middle is in the puddle. */
  PUDDLE_ZONE: 0.08,
  /** A foot whose ankle is this far past the middle has crossed (the foot itself then covers the water's edge). */
  CROSSED_U: 0.15,
  /** Standing on the start side: hips at least this far from the middle ... */
  START_HIP_U: 0.22,
  /** ... and both ankles at least this far. */
  START_ANKLE_U: 0.16,
  /**
   * Sideways room the lane needs either side of the middle, for the calibration
   * check: the outer foot on a dry step (0.54) and a little to spare. Kept tight
   * so a player two metres from an upright phone still fits.
   */
  ROOM_U: 0.62,
} as const;

/** Sideways position of a raw x along the lane, LL, positive along `sign` (+1/-1 in raw x). */
export function laneU(x: number, centerX: number, sign: 1 | -1, aspect: number, LL: number): number {
  if (LL <= 0) return 0;
  return ((x - centerX) * aspect * sign) / LL;
}

/** The raw x of a lane position `u` (LL) along `sign`. */
export function laneX(u: number, centerX: number, sign: 1 | -1, aspect: number, LL: number): number {
  return centerX + (u * LL * sign) / aspect;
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

/** `+1` or `-1`: which way anatomical left lies along raw x. */
export function leftDirOf(lm: readonly Lm[]): 1 | -1 {
  return lm[IDX.L_HIP].x - lm[IDX.R_HIP].x >= 0 ? 1 : -1;
}

/**
 * Trunk lean: the angle of the shoulder-to-hip line from upright, degrees,
 * positive toward the player's left.
 */
export function trunkLeanDeg(lm: readonly Lm[], aspect: number, leftDir: 1 | -1): number {
  const dx = (shoulderMidX(lm) - hipMidX(lm)) * aspect * leftDir;
  const dy = hipMidY(lm) - shoulderMidY(lm);
  if (dy <= 1e-6) return 0;
  return (Math.atan2(dx, dy) * 180) / Math.PI;
}

/** Tilt of the line between the hips, degrees, positive when the LEFT hip is higher. */
export function hipTiltDeg(lm: readonly Lm[], aspect: number): number {
  const l = lm[IDX.L_HIP];
  const r = lm[IDX.R_HIP];
  const run = Math.abs(l.x - r.x) * aspect;
  if (run <= 1e-6) return 0;
  return (Math.atan2(r.y - l.y, run) * 180) / Math.PI;
}

// ---------------------------------------------------------------------------
// Body sizes
// ---------------------------------------------------------------------------

export interface BodySizes {
  /** Leg length: hip-knee plus knee-ankle, averaged over both legs. */
  LL: number;
  /** Shoulder width. */
  SW: number;
  /** Hip width. */
  HW: number;
  /** Trunk: shoulder mid-point to hip mid-point. */
  TR: number;
}

export function bodySizes(lm: readonly Lm[], aspect: number): BodySizes {
  const leg = (s: Side) => dist(lm[LEG_IDX[s].hip], lm[LEG_IDX[s].knee], aspect) + dist(lm[LEG_IDX[s].knee], lm[LEG_IDX[s].ankle], aspect);
  const LL = (leg('left') + leg('right')) / 2;
  const SW = dist(lm[IDX.L_SHOULDER], lm[IDX.R_SHOULDER], aspect);
  const HW = dist(lm[IDX.L_HIP], lm[IDX.R_HIP], aspect);
  const sx = (shoulderMidX(lm) - hipMidX(lm)) * aspect;
  const sy = shoulderMidY(lm) - hipMidY(lm);
  return { LL, SW, HW, TR: Math.sqrt(sx * sx + sy * sy) };
}

/** Body span: ankle mid-point height minus nose height, as a share of frame height. */
export function bodySpan(lm: readonly Lm[]): number {
  return ankleMidY(lm) - lm[IDX.NOSE].y;
}

/** Nose-to-ankle span is about this share of standing height. */
export const SPAN_OF_STATURE = 0.89;

// ---------------------------------------------------------------------------
// Tracking confidence
// ---------------------------------------------------------------------------

export const CORE_MIN_VIS = 0.4;

const CORE_POINTS = [
  IDX.L_SHOULDER, IDX.R_SHOULDER, IDX.L_HIP, IDX.R_HIP,
  IDX.L_KNEE, IDX.R_KNEE, IDX.L_ANKLE, IDX.R_ANKLE,
] as const;

/** True when the round must not count because the trunk or the legs cannot be trusted. */
export function trackingUnsure(lm: readonly Lm[] | null | undefined): boolean {
  if (!lm || lm.length < 33) return true;
  for (const i of CORE_POINTS) {
    const p = lm[i];
    if (vis(p) < CORE_MIN_VIS || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Smoothing
// ---------------------------------------------------------------------------

/** Base EMA weight at the 30 fps reference: light, so a lifted foot is not flattened. */
export const MONSOON_EMA_BASE = 0.55;

/** Exponential smoothing on all 33 landmarks, with no per-frame allocation. */
export class LandmarkSmoother {
  private readonly out: Lm[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
  private primed = false;

  reset(): void {
    this.primed = false;
  }

  smooth(lm: readonly Lm[], dtMs: number): readonly Lm[] {
    const a = emaAlpha(MONSOON_EMA_BASE, dtMs);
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
