/**
 * hampi-geometry.ts — pure, DOM-free geometry for every Boulders of Hampi
 * level.
 *
 * The body helpers are the Stapu Champion ones (the same front view, the same
 * MediaPipe points, the same leg-length unit), re-exported so a fix to them
 * reaches both activities. What is Hampi's own is the sideways axis the
 * boulders sit on.
 *
 * Landmarks arrive raw and unmirrored, `x` a share of frame width and `y` a
 * share of frame height. A sideways position `u` is in leg lengths (LL),
 * POSITIVE TOWARD THE PLAYER'S OWN LEFT: `u = x * aspect * leftDir / LL`. On
 * the mirrored screen the player's left shows on the screen's left, so the
 * boulder at the larger `u` is the one drawn on the left.
 */
export {
  FULL_FRAME, IDX, LandmarkSmoother, MIN_BODY_SPAN, SIDE_IDX, TOE_MIN_VIS, ankleSwapSuspect, bodySizes, bodySpan, dist,
  hipMidX, hipMidY, insideFrame, leftDirOf, median, otherSide, shoulderMidX, visibleFrame, vis,
  type BodySizes, type LegSide, type Lm, type SideIdx, type VisibleFrame,
} from '@/lib/stapu/stapu-geometry';
import { IDX, vis, type LegSide, type Lm, type VisibleFrame } from '@/lib/stapu/stapu-geometry';

/** A boulder by its place: the one on the player's own left (`A`) and the one on their right (`B`). */
export type BoulderId = 'A' | 'B';

export function otherBoulder(b: BoulderId): BoulderId {
  return b === 'A' ? 'B' : 'A';
}

/** The foot a player lands on when stepping onto a boulder: the left foot onto the left boulder. */
export function legFor(b: BoulderId): LegSide {
  return b === 'A' ? 'left' : 'right';
}

/** A raw x as `u`, LL toward the player's left. */
export function toU(x: number, aspect: number, leftDir: 1 | -1, LL: number): number {
  return (x * aspect * leftDir) / Math.max(1e-6, LL);
}

/** The inverse of `toU`: a sideways position back to raw x. */
export function fromU(u: number, aspect: number, leftDir: 1 | -1, LL: number): number {
  return (u * LL) / (Math.max(1e-6, aspect) * leftDir);
}

// ---------------------------------------------------------------------------
// The boulders
// ---------------------------------------------------------------------------

/**
 * Half the drawn width of a boulder's flat top, LL. The two Level 1 rocks are
 * "close together at the water's edge": with a 0.55 LL gap their tops almost
 * touch.
 */
export const BOULDER_HALF_LL = 0.26;
/** The landing zone round a boulder's centre, LL: anywhere on its flat top counts. */
export const LAND_ZONE_LL = 0.24;
/** The first boulder accepts the player's foot within this of its centre, LL, before it settles under them. */
export const PLACE_ZONE_LL = 0.36;
/** Sideways margin inside the visible frame for a boulder's outer edge, normalised. */
export const ROOM_X_MARGIN = 0.03;

/** Do both boulders' outer edges fit the visible frame, around these centres (u)? */
export function bouldersFit(uA: number, uB: number, aspect: number, leftDir: 1 | -1, LL: number, vf: VisibleFrame): boolean {
  for (const u of [uA + BOULDER_HALF_LL, uA - BOULDER_HALF_LL, uB + BOULDER_HALF_LL, uB - BOULDER_HALF_LL]) {
    const x = (u * LL) / (aspect * leftDir);
    if (x < vf.x0 + ROOM_X_MARGIN || x > vf.x1 - ROOM_X_MARGIN) return false;
  }
  return true;
}

/**
 * The first boulder's centre, moved the least it can be from `want` so that
 * both rocks (the second `gap` to the player's right of it) fit the frame.
 * Null when no position fits (the frame is narrower than the two rocks).
 */
export function fitFirstBoulder(
  want: number, gap: number, aspect: number, leftDir: 1 | -1, LL: number, vf: VisibleFrame,
): number | null {
  if (bouldersFit(want, want - gap, aspect, leftDir, LL, vf)) return want;
  // The visible frame as u: the edges, in whichever order leftDir puts them.
  const e0 = (vf.x0 + ROOM_X_MARGIN) * aspect * leftDir / LL;
  const e1 = (vf.x1 - ROOM_X_MARGIN) * aspect * leftDir / LL;
  const hi = Math.max(e0, e1) - BOULDER_HALF_LL;
  const lo = Math.min(e0, e1) + BOULDER_HALF_LL + gap;
  if (lo > hi) return null;
  return Math.min(hi, Math.max(lo, want));
}

// ---------------------------------------------------------------------------
// Feet
// ---------------------------------------------------------------------------

/** A foot this far above the other ankle is up, LL. About 6 cm on an adult: a real lift, never ankle noise. */
export const FOOT_UP_LL = 0.06;
/** ...and back within this of the other ankle, it is down again, LL (the gap between the two is hysteresis). */
export const FOOT_DOWN_LL = 0.03;
/** An ankle seen less than this counts as tucked up behind the standing leg: in a front view a foot on the ground is always seen. */
export const FOOT_UNSEEN_VIS = 0.4;

/**
 * How far one ankle is above the other, LL (positive when `foot` is the
 * higher). Both ankles stand at the same depth, so a player drifting toward
 * or away from the phone cannot fake a lift.
 */
export function liftAboveOther(lm: readonly Lm[], foot: LegSide, LL: number): number {
  const a = lm[foot === 'left' ? IDX.L_ANKLE : IDX.R_ANKLE];
  const o = lm[foot === 'left' ? IDX.R_ANKLE : IDX.L_ANKLE];
  return (o.y - a.y) / Math.max(1e-6, LL);
}

export function ankleSeen(lm: readonly Lm[], foot: LegSide): boolean {
  return vis(lm[foot === 'left' ? IDX.L_ANKLE : IDX.R_ANKLE]) >= FOOT_UNSEEN_VIS;
}

// ---------------------------------------------------------------------------
// Landing control
// ---------------------------------------------------------------------------

/**
 * How far the knee sits INSIDE the straight line from hip to ankle, LL
 * (positive = toward the body's mid-line, the knee-in warning sign). Points in
 * frame-height units. `inward` is +1 when the mid-line lies toward larger x
 * from this leg.
 */
export function kneeInward(
  hip: { x: number; y: number }, knee: { x: number; y: number }, ankle: { x: number; y: number },
  inward: 1 | -1, LL: number,
): number {
  const dy = ankle.y - hip.y;
  if (Math.abs(dy) < 1e-6) return 0;
  const lineX = hip.x + ((ankle.x - hip.x) * (knee.y - hip.y)) / dy;
  return ((knee.x - lineX) * inward) / Math.max(1e-6, LL);
}

/** The trunk's lean from upright, degrees (shoulder mid-point over hip mid-point), always positive. */
export function trunkLeanDeg(lm: readonly Lm[], aspect: number): number {
  const sx = ((lm[IDX.L_SHOULDER].x + lm[IDX.R_SHOULDER].x) / 2 - (lm[IDX.L_HIP].x + lm[IDX.R_HIP].x) / 2) * aspect;
  const sy = (lm[IDX.L_HIP].y + lm[IDX.R_HIP].y) / 2 - (lm[IDX.L_SHOULDER].y + lm[IDX.R_SHOULDER].y) / 2;
  if (sy <= 1e-6) return 90;
  return Math.abs((Math.atan2(sx, sy) * 180) / Math.PI);
}
