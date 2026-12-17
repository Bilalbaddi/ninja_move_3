/**
 * tea-rig.ts — where the tea bushes and their leaves stand around the player.
 * Pure.
 *
 * The garden is fitted to the body measured at the camera check, once, so it
 * never jumps about with the player's movement. The player stands in the
 * narrow path between two rows of tea, as pluckers do: the bushes' flat
 * plucking tables at waist height either side, their inner edges well clear
 * of the hands hanging by the sides, and the glowing leaves on top of each,
 * a little beyond arm's length from the body's mid-line (the source: "at waist
 * height, a little beyond my arm's length"). The leaves are drawn where the
 * fingertips reach; the wrist need only come to PLUCK.REACH_NEED to pluck
 * them.
 *
 * Everything here is in raw frame coordinates (x a share of frame width, y a
 * share of frame height, unmirrored), and sideways sizes in arm lengths. The
 * canvas draws straight from these; the painted scene maps them to the screen
 * through the visible frame and the mirror (`screenRig`).
 */
import { bodyPoint, type BodyFrame, type Side, type VisibleFrame } from './tea-geometry';
import type { TeaCalibration } from './tea-types';

/** The garden's proportions, in arm lengths sideways and trunk heights (TRv) up and down. */
export const RIG = {
  /** The glowing leaves: this far out from the mid-line, and this far down (shoulders 0, hips 1). */
  LEAF_R: 1.06,
  LEAF_V: 0.9,
  /** The bushes' plucking tables: just under the leaves. */
  BUSH_TOP_V: 1.0,
  /** The bushes' inner edges, arm lengths from the mid-line: clear of the hands hanging by the sides. */
  BUSH_INNER_R: 0.66,
} as const;

export interface RigPoints {
  hipX: number;
  hipY: number;
  frame: BodyFrame;
  aspect: number;
  /** Vertical lines, raw y. */
  shoulderY: number;
  noseY: number;
  kneeY: number;
  ankleY: number;
  bushTopY: number;
  /** One arm length sideways (raw x units) and one trunk height (raw y). */
  armX: number;
  trY: number;
  /** The leaves on each side, raw. */
  leafL: { x: number; y: number };
  leafR: { x: number; y: number };
}

/** The garden around a calibrated player, for a frame of the given aspect (w / h). */
export function rigFromCal(cal: TeaCalibration, aspect: number): RigPoints {
  const TRv = Math.max(1e-6, cal.TRv);
  const a = Math.max(1e-6, aspect);
  const frame: BodyFrame = { arm: cal.arm, TRv, leftDir: cal.leftDir };
  return {
    hipX: cal.hipX,
    hipY: cal.hipY,
    frame,
    aspect: a,
    shoulderY: cal.shoulderY,
    noseY: cal.noseY,
    kneeY: cal.kneeY,
    ankleY: (cal.ankleLY + cal.ankleRY) / 2,
    bushTopY: cal.hipY - TRv + RIG.BUSH_TOP_V * TRv,
    armX: cal.arm / a,
    trY: TRv,
    leafL: bodyPoint('left', RIG.LEAF_R, RIG.LEAF_V, cal.hipX, cal.hipY, frame, a),
    leafR: bodyPoint('right', RIG.LEAF_R, RIG.LEAF_V, cal.hipX, cal.hipY, frame, a),
  };
}

export function leafOf(r: RigPoints, side: Side): { x: number; y: number } {
  return side === 'left' ? r.leafL : r.leafR;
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

/** The garden in screen pixels, for the painted scene. */
export interface ScreenRig {
  W: number;
  H: number;
  /** The body's mid-line and the anchor lines, px. */
  cx: number;
  hipY: number;
  shoulderY: number;
  noseY: number;
  kneeY: number;
  ankleY: number;
  bushTopY: number;
  /** One arm length, px; one trunk height, px. */
  arm: number;
  tr: number;
  /** The bushes' inner edges, px from the mid-line. */
  bushInner: number;
  /** The leaves on the player's own left and right (the left shows on the screen's left: the picture is a mirror). */
  leafL: { x: number; y: number };
  leafR: { x: number; y: number };
}

/** The rig mapped to the screen. */
export function screenRig(r: RigPoints, vf: VisibleFrame, W: number, H: number): ScreenRig {
  const c = toScreen(r.hipX, r.hipY, vf, W, H);
  const pxPerX = W / Math.max(1e-6, vf.x1 - vf.x0);
  const pxPerY = H / Math.max(1e-6, vf.y1 - vf.y0);
  const y = (v: number) => toScreen(r.hipX, v, vf, W, H).y;
  const arm = r.armX * pxPerX;
  return {
    W,
    H,
    cx: c.x,
    hipY: c.y,
    shoulderY: y(r.shoulderY),
    noseY: y(r.noseY),
    kneeY: y(r.kneeY),
    ankleY: y(r.ankleY),
    bushTopY: y(r.bushTopY),
    arm,
    tr: r.trY * pxPerY,
    bushInner: RIG.BUSH_INNER_R * arm,
    leafL: toScreen(r.leafL.x, r.leafL.y, vf, W, H),
    leafR: toScreen(r.leafR.x, r.leafR.y, vf, W, H),
  };
}
