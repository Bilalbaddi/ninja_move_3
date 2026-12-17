/**
 * hampi-rig.ts — where the river bank stands around the player, in screen
 * pixels. Pure.
 *
 * The scenery is fitted to the body the camera check measured, once, so it
 * never jumps about with the player's movement. Everything the camera gives
 * is in raw frame shares (x of the frame's width, y of its height,
 * unmirrored); the scene is drawn on the screen through the video's
 * object-cover crop and its CSS mirror (`toScreen`), so a painted rock sits
 * under the player's real foot.
 */
import type { VisibleFrame } from './hampi-geometry';
import type { HampiCalibration } from './hampi-types';

/**
 * Raw frame coordinates to the screen (px in a box `W` x `H`), through the
 * object-cover crop and the CSS mirror the video and canvas carry.
 */
export function toScreen(x: number, y: number, vf: VisibleFrame, W: number, H: number): { x: number; y: number } {
  const fx = (x - vf.x0) / Math.max(1e-6, vf.x1 - vf.x0);
  const fy = (y - vf.y0) / Math.max(1e-6, vf.y1 - vf.y0);
  return { x: (1 - fx) * W, y: fy * H };
}

/** The river bank in screen pixels, for the painted scene. */
export interface HampiScreenRig {
  W: number;
  H: number;
  /** The player's mid-line where they stood at the camera check, px. */
  cx: number;
  noseY: number;
  shoulderY: number;
  hipY: number;
  kneeY: number;
  /** The floor line the rocks' flat tops sit on (the toes), px. */
  floorY: number;
  /** One leg length, px (the unit every distance on the bank is set in); shoulder width, px. */
  LL: number;
  SW: number;
  /** The player's own left shows on the screen's left (the picture is a mirror): +1 when it does. */
  leftOnScreen: 1 | -1;
}

/** The floor line the rocks are drawn on: the toes, or a little below the ankles when the toes were not seen (raw y). */
export function floorLineRaw(cal: HampiCalibration): number {
  return cal.toeFloorY ?? cal.ankleFloorY + 0.07 * cal.LL;
}

/** The rig for a calibrated player on this screen. `fw`/`fh` are the camera frame's size. */
export function hampiScreenRig(cal: HampiCalibration, fw: number, fh: number, vf: VisibleFrame, W: number, H: number): HampiScreenRig {
  const aspect = fw / Math.max(1, fh);
  const c = toScreen(cal.hipX, cal.hipY, vf, W, H);
  const pxPerY = H / Math.max(1e-6, vf.y1 - vf.y0);
  const y = (v: number) => toScreen(cal.hipX, v, vf, W, H).y;
  // A leg length is frame-height units; on screen the frame's height is H / (y1 - y0).
  const LL = cal.LL * pxPerY;
  // The player's left at larger raw x maps to the smaller screen x through the mirror.
  const leftOnScreen: 1 | -1 = cal.leftDir === 1 ? 1 : -1;
  return {
    W,
    H,
    cx: c.x,
    noseY: y(cal.noseY),
    shoulderY: y(cal.shoulderY),
    hipY: c.y,
    kneeY: y(cal.kneeY),
    floorY: y(floorLineRaw(cal)),
    LL,
    SW: cal.SW * pxPerY,
    leftOnScreen: aspect > 0 ? leftOnScreen : 1,
  };
}

/** A rock's centre (raw x) on the screen, px. */
export function rockScreenX(rawX: number, vf: VisibleFrame, W: number): number {
  return toScreen(rawX, 0, vf, W, 1).x;
}
