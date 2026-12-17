/**
 * stapu-geometry.ts — pure, DOM-free geometry shared by every Stapu level.
 *
 * Landmarks arrive raw and unmirrored, `x` a share of frame width and `y` a
 * share of frame height. Every distance here is taken in frame-height units
 * (`X = x * w / h`, `Y = y`) and then expressed as a share of the calibrated
 * leg length `LL`, so the court scales with the body and not with the camera.
 */
import { emaAlpha } from '@/lib/game/smoothing';

export interface Lm {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

/** MediaPipe pose indices the Stapu rules read. Anatomical left is 11/15/23/25/27/31. */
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
  L_TOE: 31,
  R_TOE: 32,
} as const;

/** A leg, named anatomically. */
export type LegSide = 'left' | 'right';

/** The landmark indices belonging to one leg/side. */
export interface SideIdx {
  shoulder: number;
  wrist: number;
  hip: number;
  knee: number;
  ankle: number;
  toe: number;
}

export const SIDE_IDX: Record<LegSide, SideIdx> = {
  left: { shoulder: IDX.L_SHOULDER, wrist: IDX.L_WRIST, hip: IDX.L_HIP, knee: IDX.L_KNEE, ankle: IDX.L_ANKLE, toe: IDX.L_TOE },
  right: { shoulder: IDX.R_SHOULDER, wrist: IDX.R_WRIST, hip: IDX.R_HIP, knee: IDX.R_KNEE, ankle: IDX.R_ANKLE, toe: IDX.R_TOE },
};

export function otherSide(s: LegSide): LegSide {
  return s === 'left' ? 'right' : 'left';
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

// ---------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------

/** Frame-height-unit X of a landmark. `aspect` is `w / h` of the frame. */
export function fx(l: Lm, aspect: number): number {
  return l.x * aspect;
}

/** Distance between two landmarks in frame-height units. */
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

/** One frame's body sizes, frame-height units. */
export function bodySizes(lm: readonly Lm[], aspect: number): BodySizes {
  const leg = (s: SideIdx) => dist(lm[s.hip], lm[s.knee], aspect) + dist(lm[s.knee], lm[s.ankle], aspect);
  const LL = (leg(SIDE_IDX.left) + leg(SIDE_IDX.right)) / 2;
  const SW = dist(lm[IDX.L_SHOULDER], lm[IDX.R_SHOULDER], aspect);
  const HW = dist(lm[IDX.L_HIP], lm[IDX.R_HIP], aspect);
  const sx = ((lm[IDX.L_SHOULDER].x + lm[IDX.R_SHOULDER].x) / 2 - (lm[IDX.L_HIP].x + lm[IDX.R_HIP].x) / 2) * aspect;
  const sy = (lm[IDX.L_SHOULDER].y + lm[IDX.R_SHOULDER].y) / 2 - (lm[IDX.L_HIP].y + lm[IDX.R_HIP].y) / 2;
  const TR = Math.sqrt(sx * sx + sy * sy);
  return { LL, SW, HW, TR };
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

/** `+1` or `-1`: which way anatomical left lies along raw x. */
export function leftDirOf(lm: readonly Lm[]): 1 | -1 {
  return lm[IDX.L_HIP].x - lm[IDX.R_HIP].x >= 0 ? 1 : -1;
}

/** The free leg's own side along raw x. */
export function ownSideOf(freeLeg: LegSide, leftDir: 1 | -1): 1 | -1 {
  return freeLeg === 'left' ? leftDir : (-leftDir as 1 | -1);
}

/**
 * Signed gap `g` in LL: positive when the free ankle is on its own side of the
 * stand reference, negative once it has crossed to the far side.
 * `freeX` and `standX` are raw normalised x.
 */
export function signedGap(freeX: number, standX: number, ownSide: 1 | -1, aspect: number, LL: number): number {
  return ((freeX - standX) * aspect * ownSide) / LL;
}

// ---------------------------------------------------------------------------
// Floor
// ---------------------------------------------------------------------------

/** A toe point counts as at floor level within this height above the toe floor line. */
export const TOE_FLOOR_TOL_LL = 0.08; // toe points sit low and steady; a lifted foot clears this fast
/** The ankle fallback, used when the toe point is unreliable. */
export const ANKLE_FLOOR_TOL_LL = 0.15; // the ankle rides higher and noisier than the toe
/** Below this toe visibility the ankle rule is used instead. */
export const TOE_MIN_VIS = 0.4; // MediaPipe toe points flicker when the foot turns

export interface FloorLines {
  ankleFloorY: number;
  toeFloorY: number | null;
}

/** Height of a point above a floor line, in LL. */
export function heightAboveLL(floorY: number, y: number, LL: number): number {
  return (floorY - y) / LL;
}

/** Is this foot at floor level? Toe first, ankle fallback. */
export interface FloorTolerance {
  toe: number;
  ankle: number;
}

/**
 * A lighter floor test for a toe tap: a toes-only touch lifts the heel (and
 * the ankle point with it), and a webcam reads foot points noisily.
 */
export const TAP_FLOOR_TOL: FloorTolerance = { toe: 0.12, ankle: 0.22 };

export function footAtFloor(
  toe: Lm | undefined, ankle: Lm, floor: FloorLines, LL: number,
  tol: FloorTolerance = { toe: TOE_FLOOR_TOL_LL, ankle: ANKLE_FLOOR_TOL_LL },
): boolean {
  if (floor.toeFloorY !== null && toe && vis(toe) >= TOE_MIN_VIS) {
    return heightAboveLL(floor.toeFloorY, toe.y, LL) <= tol.toe;
  }
  return heightAboveLL(floor.ankleFloorY, ankle.y, LL) <= tol.ankle;
}

// ---------------------------------------------------------------------------
// Framing
// ---------------------------------------------------------------------------

/** Minimum body span (ankle mid-point y minus nose y), as a share of frame height. */
export const MIN_BODY_SPAN = 0.3; // under this the feet are too few pixels to read a tap

export function bodySpan(lm: readonly Lm[]): number {
  return (lm[IDX.L_ANKLE].y + lm[IDX.R_ANKLE].y) / 2 - lm[IDX.NOSE].y;
}

/** Half the court's width from the hip mid-point, in LL. */
export const COURT_HALF_LL = 0.75; // the far edge of a 0.5 LL box plus room to reach past it
/** Sideways margin inside the visible frame, normalised. */
export const COURT_X_MARGIN = 0.03;
/** Vertical margin for the ankles inside the visible frame, normalised. */
export const COURT_Y_MARGIN = 0.02;

export interface CourtRoom {
  ok: boolean;
  /** The visible frame is narrower than the whole court: the player must step back. */
  narrow: boolean;
}

export function courtRoom(lm: readonly Lm[], aspect: number, LL: number, vf: VisibleFrame): CourtRoom {
  const half = (COURT_HALF_LL * LL) / aspect; // LL is frame-height units; convert to normalised x
  const narrow = vf.x1 - vf.x0 < 2 * half;
  const hx = hipMidX(lm);
  const fitsX = hx - half >= vf.x0 + COURT_X_MARGIN && hx + half <= vf.x1 - COURT_X_MARGIN;
  const ankleIn = (l: Lm) => l.y >= vf.y0 + COURT_Y_MARGIN && l.y <= vf.y1 - COURT_Y_MARGIN;
  const fitsY = ankleIn(lm[IDX.L_ANKLE]) && ankleIn(lm[IDX.R_ANKLE]);
  return { ok: fitsX && fitsY && !narrow, narrow };
}

/** Is a landmark inside the visible frame with a margin? */
export function insideFrame(l: Lm, vf: VisibleFrame, margin: number): boolean {
  return l.x >= vf.x0 + margin && l.x <= vf.x1 - margin && l.y >= vf.y0 + margin && l.y <= vf.y1 - margin;
}

// ---------------------------------------------------------------------------
// Tracking confidence
// ---------------------------------------------------------------------------

export const CORE_MIN_VIS = 0.4; // shoulders, hips, knees, ankles
export const WRIST_MIN_VIS = 0.3; // wrists blur first when they move

const CORE_POINTS = [
  IDX.L_SHOULDER, IDX.R_SHOULDER, IDX.L_HIP, IDX.R_HIP,
  IDX.L_KNEE, IDX.R_KNEE, IDX.L_ANKLE, IDX.R_ANKLE,
] as const;

/** True when the round must hold because tracking cannot be trusted. */
export function trackingUnsure(lm: readonly Lm[] | null | undefined): boolean {
  if (!lm || lm.length < 33) return true;
  for (const i of CORE_POINTS) if (vis(lm[i]) < CORE_MIN_VIS) return true;
  return vis(lm[IDX.L_WRIST]) < WRIST_MIN_VIS || vis(lm[IDX.R_WRIST]) < WRIST_MIN_VIS;
}

/** The moving leg may blur mid-reach; hold only when it is really gone. */
export const FREE_LEG_MIN_VIS = 0.2;

/**
 * The play-time tracking test for a one-leg activity. Holds when the trunk or
 * the standing leg is unsure, or the moving leg is all but lost. The wrists
 * never hold the round (hands on hips hide them); a caller skips the hand
 * rule while a wrist is unsure instead.
 */
export function trackingUnsureOneLeg(lm: readonly Lm[] | null | undefined, standing: LegSide): boolean {
  if (!lm || lm.length < 33) return true;
  for (const i of [IDX.L_SHOULDER, IDX.R_SHOULDER, IDX.L_HIP, IDX.R_HIP]) if (vis(lm[i]) < CORE_MIN_VIS) return true;
  const st = SIDE_IDX[standing];
  const fr = SIDE_IDX[otherSide(standing)];
  if (vis(lm[st.knee]) < CORE_MIN_VIS || vis(lm[st.ankle]) < CORE_MIN_VIS) return true;
  return vis(lm[fr.knee]) < FREE_LEG_MIN_VIS || vis(lm[fr.ankle]) < FREE_LEG_MIN_VIS;
}

/** Both ankles must have moved more than this for a swap to be suspected, in LL. */
export const SWAP_MIN_MOVE_LL = 0.2; // real feet do not both jump this far in one frame

/**
 * True when the tracker looks to have swapped the ankles this frame: each
 * ankle is nearer the other's last position than its own, and both moved far.
 */
export function ankleSwapSuspect(
  prevL: Lm, prevR: Lm, curL: Lm, curR: Lm, aspect: number, LL: number,
): boolean {
  const lOwn = dist(curL, prevL, aspect);
  const rOwn = dist(curR, prevR, aspect);
  const lCross = dist(curL, prevR, aspect);
  const rCross = dist(curR, prevL, aspect);
  const far = SWAP_MIN_MOVE_LL * LL;
  return lCross < lOwn && rCross < rOwn && lOwn > far && rOwn > far;
}

// ---------------------------------------------------------------------------
// Smoothing
// ---------------------------------------------------------------------------

/** Base EMA weight at the 30 fps reference. */
export const STAPU_EMA_BASE = 0.4;

/** Exponential smoothing on all 33 landmarks, with no per-frame allocation. */
export class LandmarkSmoother {
  private readonly out: Lm[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
  private primed = false;

  reset(): void {
    this.primed = false;
  }

  smooth(lm: readonly Lm[], dtMs: number): readonly Lm[] {
    const a = emaAlpha(STAPU_EMA_BASE, dtMs);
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
