/**
 * kathak-geometry.ts — pure, DOM-free geometry shared by every Kathak level.
 *
 * Landmarks arrive raw and unmirrored, `x` a share of frame width and `y` a
 * share of frame height. Every distance here is taken in frame-height units
 * (`X = x * w / h`, `Y = y`) and then compared against the calibrated body
 * sizes (`LL`, `SW0`, `HW0`, `TR`), so the rules scale with the body and not
 * with the camera.
 */
import { emaAlpha } from '@/lib/game/smoothing';

export interface Lm {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

/** MediaPipe pose indices the Kathak rules read. Anatomical left is 11/15/23/25/27. */
export const IDX = {
  NOSE: 0,
  L_EYE: 2,
  R_EYE: 5,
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

/** A turn direction, named from the player's own body. */
export type TurnDir = 'left' | 'right';

export function otherDir(d: TurnDir): TurnDir {
  return d === 'left' ? 'right' : 'left';
}

// ---------------------------------------------------------------------------
// Visible frame (the part of an object-cover video the player can see)
// ---------------------------------------------------------------------------

/** Normalised 0..1 edges of the visible part of the camera frame. */
export interface VisibleFrame { x0: number; x1: number; y0: number; y1: number }

export const FULL_FRAME: VisibleFrame = Object.freeze({ x0: 0, x1: 1, y0: 0, y1: 1 });

/** The share of a `frameW` x `frameH` frame that `object-cover` shows in a `boxW` x `boxH` box. */
export function visibleFrame(frameW: number, frameH: number, boxW: number, boxH: number): VisibleFrame {
  if (!(frameW > 0 && frameH > 0 && boxW > 0 && boxH > 0)) return FULL_FRAME;
  const s = Math.max(boxW / frameW, boxH / frameH);
  const fw = Math.min(1, boxW / (frameW * s));
  const fh = Math.min(1, boxH / (frameH * s));
  return { x0: (1 - fw) / 2, x1: (1 + fw) / 2, y0: (1 - fh) / 2, y1: (1 + fh) / 2 };
}

// ---------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------

/** Frame-height-unit X of a raw x. `aspect` is `w / h` of the frame. */
export function hx(x: number, aspect: number): number {
  return x * aspect;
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

export function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

// ---------------------------------------------------------------------------
// Mid-points (raw normalised coordinates)
// ---------------------------------------------------------------------------

export function shoulderMidX(lm: readonly Lm[]): number {
  return (lm[IDX.L_SHOULDER].x + lm[IDX.R_SHOULDER].x) / 2;
}

export function shoulderMidY(lm: readonly Lm[]): number {
  return (lm[IDX.L_SHOULDER].y + lm[IDX.R_SHOULDER].y) / 2;
}

export function hipMidX(lm: readonly Lm[]): number {
  return (lm[IDX.L_HIP].x + lm[IDX.R_HIP].x) / 2;
}

export function hipMidY(lm: readonly Lm[]): number {
  return (lm[IDX.L_HIP].y + lm[IDX.R_HIP].y) / 2;
}

export function ankleMidX(lm: readonly Lm[]): number {
  return (lm[IDX.L_ANKLE].x + lm[IDX.R_ANKLE].x) / 2;
}

export function ankleMidY(lm: readonly Lm[]): number {
  return (lm[IDX.L_ANKLE].y + lm[IDX.R_ANKLE].y) / 2;
}

// ---------------------------------------------------------------------------
// Body sizes
// ---------------------------------------------------------------------------

export interface BodySizes {
  /** Leg length: hip to knee plus knee to ankle, averaged over both legs. */
  LL: number;
  /** Shoulder width, facing the camera. */
  SW0: number;
  /** Hip width. */
  HW0: number;
  /** Trunk: shoulder mid-point to hip mid-point. */
  TR: number;
}

/** One frame's body sizes, frame-height units. */
export function bodySizes(lm: readonly Lm[], aspect: number): BodySizes {
  const legL = dist(lm[IDX.L_HIP], lm[IDX.L_KNEE], aspect) + dist(lm[IDX.L_KNEE], lm[IDX.L_ANKLE], aspect);
  const legR = dist(lm[IDX.R_HIP], lm[IDX.R_KNEE], aspect) + dist(lm[IDX.R_KNEE], lm[IDX.R_ANKLE], aspect);
  const sx = (shoulderMidX(lm) - hipMidX(lm)) * aspect;
  const sy = shoulderMidY(lm) - hipMidY(lm);
  return {
    LL: (legL + legR) / 2,
    SW0: dist(lm[IDX.L_SHOULDER], lm[IDX.R_SHOULDER], aspect),
    HW0: dist(lm[IDX.L_HIP], lm[IDX.R_HIP], aspect),
    TR: Math.sqrt(sx * sx + sy * sy),
  };
}

/** `+1` when anatomical left lies at larger raw x, otherwise `-1`. */
export function leftDirOf(lm: readonly Lm[]): 1 | -1 {
  return lm[IDX.L_HIP].x > lm[IDX.R_HIP].x ? 1 : -1;
}

/** Current shoulder width over the calibrated `SW0`: near 1 square on, near 0 side-on. */
export function shoulderRatio(lm: readonly Lm[], aspect: number, SW0: number): number {
  if (!(SW0 > 0)) return 0;
  return dist(lm[IDX.L_SHOULDER], lm[IDX.R_SHOULDER], aspect) / SW0;
}

// ---------------------------------------------------------------------------
// Feet: lifted, down, together
// ---------------------------------------------------------------------------

/** A foot is lifted when its ankle is more than this above the other ankle, in LL. */
export const LIFT_ON_LL = 0.06; // a small turning step clears about a tenth of a leg; noise stays under this
/** A foot is down again when the two ankles are within this of each other, in LL. */
export const LIFT_OFF_LL = 0.03; // hysteresis so one noisy frame neither lifts nor lands a foot
/** The feet are together when the sideways gap between the ankles is at most this, in LL. */
export const FEET_TOGETHER_LL = 0.2; // feet side by side, touching or nearly so

/** Height of the higher ankle above the lower one, in LL (always >= 0). */
export function ankleGapLL(lm: readonly Lm[], LL: number): number {
  return Math.abs(lm[IDX.L_ANKLE].y - lm[IDX.R_ANKLE].y) / LL;
}

/** The landmark index of the ankle that sits higher on screen this frame. */
export function higherAnkle(lm: readonly Lm[]): number {
  return lm[IDX.L_ANKLE].y <= lm[IDX.R_ANKLE].y ? IDX.L_ANKLE : IDX.R_ANKLE;
}

/** Is one ankle clearly lifted (no hysteresis; for the settle and calibration tests)? */
export function anyAnkleLifted(lm: readonly Lm[], LL: number): boolean {
  return ankleGapLL(lm, LL) > LIFT_ON_LL;
}

/** Sideways gap between the ankles, in LL. */
export function feetGapLL(lm: readonly Lm[], aspect: number, LL: number): number {
  return Math.abs(lm[IDX.L_ANKLE].x - lm[IDX.R_ANKLE].x) * aspect / LL;
}

export function feetTogether(lm: readonly Lm[], aspect: number, LL: number): boolean {
  return feetGapLL(lm, aspect, LL) <= FEET_TOGETHER_LL;
}

/** The floor line: the lower ankle's height on screen, normalised y. */
export function floorLineY(lm: readonly Lm[]): number {
  return Math.max(lm[IDX.L_ANKLE].y, lm[IDX.R_ANKLE].y);
}

// ---------------------------------------------------------------------------
// The face
// ---------------------------------------------------------------------------

export type FaceState = 'seen' | 'hidden' | 'unknown';

/** Face seen: the nose at least this visible ... */
export const FACE_SEEN_NOSE = 0.6; // MediaPipe keeps the nose high only when the face is towards the camera
/** ... and at least one eye at least this visible. */
export const FACE_SEEN_EYE = 0.5;
/** Face hidden: the nose and both eyes under this. */
export const FACE_HIDDEN_MAX = 0.35; // from behind, the face points drop low
/** A very confident face, strong enough to overrule the expected side. */
export const FACE_SURE_NOSE = 0.8;
export const FACE_SURE_EYES = 0.7;

export function faceState(lm: readonly Lm[]): FaceState {
  const n = vis(lm[IDX.NOSE]);
  const el = vis(lm[IDX.L_EYE]);
  const er = vis(lm[IDX.R_EYE]);
  if (n >= FACE_SEEN_NOSE && Math.max(el, er) >= FACE_SEEN_EYE) return 'seen';
  if (n < FACE_HIDDEN_MAX && el < FACE_HIDDEN_MAX && er < FACE_HIDDEN_MAX) return 'hidden';
  return 'unknown';
}

/** The face is seen beyond doubt (nose and both eyes strongly visible). */
export function faceSurelySeen(lm: readonly Lm[]): boolean {
  return vis(lm[IDX.NOSE]) >= FACE_SURE_NOSE && vis(lm[IDX.L_EYE]) >= FACE_SURE_EYES && vis(lm[IDX.R_EYE]) >= FACE_SURE_EYES;
}

/** The nose lies between the two shoulders along x. */
export function noseBetweenShoulders(lm: readonly Lm[]): boolean {
  const a = lm[IDX.L_SHOULDER].x;
  const b = lm[IDX.R_SHOULDER].x;
  const n = lm[IDX.NOSE].x;
  return n >= Math.min(a, b) && n <= Math.max(a, b);
}

// ---------------------------------------------------------------------------
// Smoothing
// ---------------------------------------------------------------------------

/** Base EMA weight at the 30 fps reference. */
export const KATHAK_EMA_BASE = 0.4;

/** Exponential smoothing on all 33 landmarks, with no per-frame allocation. */
export class LandmarkSmoother {
  private readonly out: Lm[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
  private primed = false;

  reset(): void {
    this.primed = false;
  }

  /** The returned array is reused on the next call; copy what must outlive the frame. */
  smooth(lm: readonly Lm[], dtMs: number): readonly Lm[] {
    const a = emaAlpha(KATHAK_EMA_BASE, dtMs);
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

// ---------------------------------------------------------------------------
// Tracking confidence
// ---------------------------------------------------------------------------

/** Before a turn, a frame is unsure when a shoulder, hip or ankle is under this. */
export const CORE_MIN_VIS = 0.4;

const CORE_POINTS = [
  IDX.L_SHOULDER, IDX.R_SHOULDER, IDX.L_HIP, IDX.R_HIP, IDX.L_ANKLE, IDX.R_ANKLE,
] as const;

/** Calibration and ready: unsure when there are no landmarks or a core point is faint. */
export function trackingUnsure(lm: readonly Lm[] | null | undefined): boolean {
  if (!lm || lm.length < 33) return true;
  for (const i of CORE_POINTS) if (vis(lm[i]) < CORE_MIN_VIS) return true;
  return false;
}

/** During a turn, its hold and the return: unsure only when there are no landmarks. */
export function trackingUnsureTurning(lm: readonly Lm[] | null | undefined): boolean {
  return !lm || lm.length < 33;
}

// ---------------------------------------------------------------------------
// Framing
// ---------------------------------------------------------------------------

/** Minimum body span (ankle mid-point y minus nose y), as a share of frame height. */
export const MIN_BODY_SPAN = 0.3; // under this the steps are too few pixels to read

export function bodySpan(lm: readonly Lm[]): number {
  return ankleMidY(lm) - lm[IDX.NOSE].y;
}

/** Is a landmark inside the visible frame, with a vertical margin? */
export function insideFrame(l: Lm, vf: VisibleFrame, marginY: number): boolean {
  const my = marginY * (vf.y1 - vf.y0);
  return l.x >= vf.x0 && l.x <= vf.x1 && l.y >= vf.y0 + my && l.y <= vf.y1 - my;
}

/** Room to turn on each side of the hip mid-point, in LL. */
export const ROOM_HALF_LL = 0.75; // the 1 metre circle plus a little room for the arms
/** Sideways margin inside the visible frame, a share of its width. */
export const ROOM_X_MARGIN = 0.03;
/** The ankles must sit no lower than this share of the way down the visible frame. */
export const FEET_MAX_DOWN = 0.86; // keeps the feet above the lamp strip at the bottom of the screen

export interface TurnRoom {
  ok: boolean;
  /** The visible frame is too narrow, or the feet too low: the player must step back. */
  stepBack: boolean;
}

export function turnRoom(lm: readonly Lm[], aspect: number, LL: number, vf: VisibleFrame): TurnRoom {
  const half = (ROOM_HALF_LL * LL) / aspect; // LL is frame-height units; convert to normalised x
  const w = vf.x1 - vf.x0;
  const margin = ROOM_X_MARGIN * w;
  const narrow = w < 2 * half;
  const mid = hipMidX(lm);
  const fitsX = mid - half >= vf.x0 + margin && mid + half <= vf.x1 - margin;
  const lowest = vf.y0 + FEET_MAX_DOWN * (vf.y1 - vf.y0);
  const feetLow = lm[IDX.L_ANKLE].y > lowest || lm[IDX.R_ANKLE].y > lowest;
  return { ok: fitsX && !feetLow && !narrow, stepBack: narrow || feetLow };
}

// ---------------------------------------------------------------------------
// Arms
// ---------------------------------------------------------------------------

/** Dizziness: a wrist at least this visible ... */
export const RAISE_MIN_VIS = 0.6;
/** ... at least this share of `TR` above the shoulder line. */
export const RAISE_ABOVE_TR = 0.5; // clearly overhead, never a hand brushing the face

/** Is one hand raised high above the head? */
export function handRaised(lm: readonly Lm[], TR: number): boolean {
  const line = shoulderMidY(lm) - RAISE_ABOVE_TR * TR;
  for (const i of [IDX.L_WRIST, IDX.R_WRIST]) {
    const w = lm[i];
    if (vis(w) >= RAISE_MIN_VIS && w.y < line) return true;
  }
  return false;
}

/** Both wrists below the shoulder line (a wrist that cannot be seen counts as down). */
export function handsDown(lm: readonly Lm[]): boolean {
  const line = shoulderMidY(lm);
  for (const i of [IDX.L_WRIST, IDX.R_WRIST]) {
    const w = lm[i];
    if (vis(w) >= RAISE_MIN_VIS && w.y < line) return false;
  }
  return true;
}
