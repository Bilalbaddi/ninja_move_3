/**
 * shikara-rig.ts — where the shikara sits around the seated player. Pure.
 *
 * The boat is fitted to the body measured at the camera check, once, so it
 * never jumps about with the player's movement: the gunwale runs just under
 * the knees (the hull hides the shins, the feet and the chair's legs), the
 * canopy's front posts stand either side well clear of the paddle's sweep,
 * and its fringed roof hangs above the head.
 *
 * Everything here is in raw frame coordinates (x a share of frame width, y a
 * share of frame height, unmirrored), and sideways sizes in shoulder widths.
 * The canvas draws straight from these; the painted scene maps them to the
 * screen through the visible frame and the mirror (`toScreen`).
 */
import { bodyPoint, type HandsFrame, type VisibleFrame } from './shikara-geometry';
import type { ShikaraCalibration } from './shikara-types';

/** The boat's proportions, in shoulder widths (SW) sideways and trunk heights (TRv) up and down. */
export const RIG = {
  /** Half the beam at the player: the hull sides, SW. */
  BEAM_U: 0.95,
  /** The gunwale: this far under the knee line, TRv. */
  GUNWALE_UNDER_KNEE: 0.06,
  /** ... and never higher than this under the hip line (a camera low enough to put the knees near the hips). */
  GUNWALE_MIN_UNDER_HIP: 0.2,
  /** The hull side above the water at the beam, TRv. */
  FREEBOARD: 0.2,
  /** The bow's tip: this far below the waterline, toward the camera, TRv. */
  BOW_DROP: 0.85,
  /** The canopy's front posts, SW. */
  POST_U: 1.18,
  /** The canopy roof's lower edge, this far above the nose, TRv. */
  ROOF_OVER_NOSE: 0.42,
  /** The paddle at the chest (the body frame), and where a stroke dips (each side). */
  HOME_U: 0,
  HOME_V: 0.38,
  DIP_U: 0.74,
  DIP_V: 0.92,
} as const;

export interface RigPoints {
  /** The body frame's anchor (the calibrated hip mid-point) and its scale. */
  hipX: number;
  hipY: number;
  frame: HandsFrame;
  aspect: number;
  /** Vertical lines, raw y. */
  gunwaleY: number;
  waterY: number;
  bowY: number;
  roofY: number;
  shoulderY: number;
  noseY: number;
  /** Sideways offsets, raw x units (already divided by aspect), toward the player's left when positive. */
  beamDx: number;
  postDx: number;
  /** One shoulder width and one trunk height, raw units (x and y). */
  swX: number;
  trY: number;
}

/** The boat around a calibrated player, for a frame of the given aspect (w / h). */
export function rigFromCal(cal: ShikaraCalibration, aspect: number): RigPoints {
  const TRv = Math.max(1e-6, cal.TRv);
  const a = Math.max(1e-6, aspect);
  const gunwaleY = Math.max(cal.kneeY + RIG.GUNWALE_UNDER_KNEE * TRv, cal.hipY + RIG.GUNWALE_MIN_UNDER_HIP * TRv);
  const waterY = gunwaleY + RIG.FREEBOARD * TRv;
  return {
    hipX: cal.hipX,
    hipY: cal.hipY,
    frame: { SW: cal.SW, TRv, leftDir: cal.leftDir },
    aspect: a,
    gunwaleY,
    waterY,
    bowY: waterY + RIG.BOW_DROP * TRv,
    roofY: cal.noseY - RIG.ROOF_OVER_NOSE * TRv,
    shoulderY: cal.shoulderY,
    noseY: cal.noseY,
    beamDx: (RIG.BEAM_U * cal.SW) / a,
    postDx: (RIG.POST_U * cal.SW) / a,
    swX: cal.SW / a,
    trY: TRv,
  };
}

/** A body-frame point (u SW toward the player's left, v down from shoulders to hips) in raw coordinates, anchored on (hx, hy). */
export function rigPoint(r: RigPoints, u: number, v: number, hx = r.hipX, hy = r.hipY): { x: number; y: number } {
  return bodyPoint(u, v, hx, hy, r.frame, r.aspect);
}

/**
 * Raw frame coordinates to the screen (px in a box `W` x `H`), through the
 * object-cover crop and the CSS mirror the video and canvas carry.
 */
export function toScreen(x: number, y: number, vf: VisibleFrame, W: number, H: number): { x: number; y: number } {
  const fx = (x - vf.x0) / Math.max(1e-6, vf.x1 - vf.x0);
  const fy = (y - vf.y0) / Math.max(1e-6, vf.y1 - vf.y0);
  return { x: (1 - fx) * W, y: fy * H };
}

/** The boat in screen pixels, for the painted scene. Sideways sizes are signed toward the player's left ON SCREEN (screen-left). */
export interface ScreenRig {
  W: number;
  H: number;
  /** The body's mid-line and the anchor lines, px. */
  cx: number;
  hipY: number;
  shoulderY: number;
  noseY: number;
  gunwaleY: number;
  waterY: number;
  bowY: number;
  roofY: number;
  /** One shoulder width, px; the beam and the posts, px from the mid-line. */
  sw: number;
  tr: number;
  beam: number;
  post: number;
}

/** The rig mapped to the screen. The player's left shows on the screen's left (the picture is a mirror). */
export function screenRig(r: RigPoints, vf: VisibleFrame, W: number, H: number): ScreenRig {
  const c = toScreen(r.hipX, r.hipY, vf, W, H);
  const pxPerX = W / Math.max(1e-6, vf.x1 - vf.x0);
  const pxPerY = H / Math.max(1e-6, vf.y1 - vf.y0);
  const y = (v: number) => toScreen(r.hipX, v, vf, W, H).y;
  return {
    W,
    H,
    cx: c.x,
    hipY: c.y,
    shoulderY: y(r.shoulderY),
    noseY: y(r.noseY),
    gunwaleY: y(r.gunwaleY),
    waterY: y(r.waterY),
    bowY: y(r.bowY),
    roofY: y(r.roofY),
    sw: r.swX * pxPerX,
    tr: r.trY * pxPerY,
    beam: r.beamDx * pxPerX,
    post: r.postDx * pxPerX,
  };
}
