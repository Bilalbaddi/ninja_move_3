/**
 * walk-geometry.ts — pure, DOM-free geometry for every Walk Speed level
 * (MA3, "Evening on the Ghats").
 *
 * The path runs across the picture: the camera stands about 4 m from the
 * middle of the walk, landscape. The spec's two tape lines 4 m apart (Build
 * Spec B1, Code X p.100) are virtual here: the camera check measures the
 * player's size in the picture and, from their height, places the two lines
 * 2 m either side of the middle of the picture. Nothing is set up in the room.
 *
 * Landmarks arrive raw and unmirrored: `x` a share of frame width, `y` a share
 * of frame height. `s` is progress along the timed section: 0 at line 1,
 * 1 at line 2, negative on the start side, above 1 past the second line.
 */
export {
  FULL_FRAME, IDX, LandmarkSmoother, insideFrame, median, vis, visibleFrame,
  type Lm, type VisibleFrame,
} from '@/lib/stapu/stapu-geometry';
import { IDX, type Lm, type VisibleFrame } from '@/lib/stapu/stapu-geometry';

// Distances, shortened for a room at home (product decision, 2026-11-10): the
// spec's path is 6 m with 4 m timed (Code X p.100); a living room rarely has
// that in view of one camera, and players walked out of the picture. Here the
// timed section is 2 m and the run-up 0.7 m, so the whole walk, the start mark
// included, stays in the picture about 3 m from the camera.

/** The run-up: the start mark stands this far before line 1, metres. */
export const RUNUP_METRES = 0.7;
/** Room to slow down past line 2, metres. */
export const RUNOUT_METRES = 0.45;
/** Where the two lines sit along the path, metres from the start mark. */
export const LINE1_METRES = RUNUP_METRES;
export const LINE2_METRES = RUNUP_METRES + 2;
/** The timed section between them, metres. */
export const TIMED_METRES = LINE2_METRES - LINE1_METRES;
/** The whole path, metres. */
export const PATH_METRES = LINE2_METRES + RUNOUT_METRES;
/** The start mark in shares of the timed section (negative: before line 1). */
export const START_S = -RUNUP_METRES / TIMED_METRES;

/** A point in raw frame shares. */
export interface Pt {
  x: number;
  y: number;
}

function visOf(l: Lm | undefined): number {
  return l ? (l.visibility ?? 1) : 0;
}

/** The better-seen of a left/right pair (a walker side-on hides one of each). */
export function bestVis(lm: readonly Lm[], a: number, b: number): number {
  return Math.max(visOf(lm[a]), visOf(lm[b]));
}

/** Mid-point of the hips. */
export function hipMid(lm: readonly Lm[]): Pt {
  return { x: (lm[IDX.L_HIP].x + lm[IDX.R_HIP].x) / 2, y: (lm[IDX.L_HIP].y + lm[IDX.R_HIP].y) / 2 };
}

/** Mid-point of the ankles. */
export function ankleMid(lm: readonly Lm[]): Pt {
  return { x: (lm[IDX.L_ANKLE].x + lm[IDX.R_ANKLE].x) / 2, y: (lm[IDX.L_ANKLE].y + lm[IDX.R_ANKLE].y) / 2 };
}

/** Mid-point of the shoulders. */
export function shoulderMid(lm: readonly Lm[]): Pt {
  return { x: (lm[IDX.L_SHOULDER].x + lm[IDX.R_SHOULDER].x) / 2, y: (lm[IDX.L_SHOULDER].y + lm[IDX.R_SHOULDER].y) / 2 };
}

/** Nose to the lower ankle, frame-height units: the body's height in the picture, less the crown. */
export function bodyHeight(lm: readonly Lm[]): number {
  const ankleY = Math.max(lm[IDX.L_ANKLE].y, lm[IDX.R_ANKLE].y);
  return Math.max(0, ankleY - lm[IDX.NOSE].y);
}

/** Visibility a trunk point needs for the walker to count as seen. */
export const TRUNK_MIN_VIS = 0.3;

/** Is there a walker in this frame at all: hips and shoulders seen well enough to follow. */
export function walkerSeen(lm: readonly Lm[] | null | undefined): boolean {
  if (!lm || lm.length < 33) return false;
  return bestVis(lm, IDX.L_HIP, IDX.R_HIP) >= TRUNK_MIN_VIS && bestVis(lm, IDX.L_SHOULDER, IDX.R_SHOULDER) >= TRUNK_MIN_VIS;
}

/** Progress along the timed section for a raw x: 0 on line 1, 1 on line 2. */
export function progressAlong(x: number, line1X: number, line2X: number): number {
  const span = line2X - line1X;
  if (Math.abs(span) < 1e-6) return 0;
  return (x - line1X) / span;
}

/** A body box in raw frame shares, from the trunk and limbs that are seen. */
export interface BodyBox {
  cx: number;
  cy: number;
  /** Half width and half height, raw frame shares. */
  hw: number;
  hh: number;
}

/** The box round the walker: every core point with some visibility, padded a little. */
export function bodyBox(lm: readonly Lm[]): BodyBox | null {
  const idx = [IDX.NOSE, IDX.L_SHOULDER, IDX.R_SHOULDER, IDX.L_WRIST, IDX.R_WRIST, IDX.L_HIP, IDX.R_HIP, IDX.L_KNEE, IDX.R_KNEE, IDX.L_ANKLE, IDX.R_ANKLE, IDX.L_TOE, IDX.R_TOE];
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  let n = 0;
  for (const i of idx) {
    const l = lm[i];
    if (!l || visOf(l) < 0.2) continue;
    x0 = Math.min(x0, l.x);
    x1 = Math.max(x1, l.x);
    y0 = Math.min(y0, l.y);
    y1 = Math.max(y1, l.y);
    n++;
  }
  if (n < 4) return null;
  // The crown sits above the nose by about a fifth of the face-to-shoulder drop.
  const crown = Math.max(0.02, (lm[IDX.L_SHOULDER].y + lm[IDX.R_SHOULDER].y) / 2 - lm[IDX.NOSE].y) * 0.9;
  y0 -= crown;
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, hw: (x1 - x0) / 2, hh: (y1 - y0) / 2 };
}

// ---------------------------------------------------------------------------
// Screen mapping. The video and the canvas are mirrored with CSS scaleX(-1)
// and cropped with object-cover; these turn a raw landmark into the pixel it
// shows at in a box of `bw` × `bh`.
// ---------------------------------------------------------------------------

export function toScreenX(x: number, vf: VisibleFrame, bw: number): number {
  return ((vf.x1 - x) / Math.max(1e-6, vf.x1 - vf.x0)) * bw;
}

export function toScreenY(y: number, vf: VisibleFrame, bh: number): number {
  return ((y - vf.y0) / Math.max(1e-6, vf.y1 - vf.y0)) * bh;
}

/** A raw length in frame-height units to screen pixels (the crop scales both axes alike). */
export function toScreenLen(h: number, vf: VisibleFrame, bh: number): number {
  return (h / Math.max(1e-6, vf.y1 - vf.y0)) * bh;
}

// ---------------------------------------------------------------------------
// Depth. With no line on the floor the walker may pass a little nearer the
// camera, or further away, than where they stood for the camera check. Under a
// pinhole camera a sideways distance and a height at the same depth shrink
// alike, so the walker's height in the picture against their height at the
// check gives the depth ratio, and dividing their offset from the middle of
// the picture by it puts them back at the check's distance.
// ---------------------------------------------------------------------------

/** Within this of 1 the ratio is read as 1: walking shortens nose-to-ankle by a few per cent. */
export const DEPTH_DEADBAND = 0.04;
/** The ratio is trusted inside these bounds; outside, the reading is a glitch. */
export const DEPTH_MIN = 0.75;
export const DEPTH_MAX = 1.35;
/** How fast the ratio follows the walker, ms (time constant). */
export const DEPTH_TAU_MS = 500;

/** Raw x as if the walker were at the check's distance. */
export function depthScaledX(x: number, centreX: number, ratio: number): number {
  return centreX + (x - centreX) / Math.max(1e-6, ratio);
}

/** The ratio with the deadband taken out, continuous at its edges. */
export function effectiveDepthRatio(r: number): number {
  const d = r - 1;
  const a = Math.max(0, Math.abs(d) - DEPTH_DEADBAND);
  return 1 + Math.sign(d) * a;
}

/** The walker's depth ratio, smoothed, read only on frames that see them head to feet. */
export class DepthRatio {
  private r = 1;

  reset(): void {
    this.r = 1;
  }

  /** Feed one frame; returns the effective ratio to divide offsets by. */
  update(lm: readonly Lm[], standHeight: number | undefined, dtMs: number): number {
    if (!standHeight || standHeight <= 0) return 1;
    const v = (l: Lm | undefined) => (l ? (l.visibility ?? 1) : 0);
    const headToFeet = v(lm[IDX.NOSE]) >= 0.5 && Math.max(v(lm[IDX.L_ANKLE]), v(lm[IDX.R_ANKLE])) >= 0.5;
    const ankleY = Math.max(lm[IDX.L_ANKLE].y, lm[IDX.R_ANKLE].y);
    const inFrame = lm[IDX.NOSE].y > 0.01 && ankleY < 0.99;
    if (headToFeet && inFrame) {
      const raw = bodyHeight(lm) / standHeight;
      if (raw >= DEPTH_MIN && raw <= DEPTH_MAX) {
        const a = 1 - Math.exp(-Math.max(0, dtMs) / DEPTH_TAU_MS);
        this.r += (raw - this.r) * a;
      }
    }
    return effectiveDepthRatio(this.r);
  }
}
