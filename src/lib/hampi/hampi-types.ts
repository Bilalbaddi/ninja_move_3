/**
 * hampi-types.ts — the shapes every Boulders of Hampi module shares.
 */
import type { Lm } from './hampi-geometry';

export type HampiFrameCallback = (lm: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/**
 * What the camera check hands the engine and the painted river bank.
 * Sizes in frame-height units; positions raw (unmirrored) frame shares.
 */
export interface HampiCalibration {
  /** Leg length (hip-knee plus knee-ankle, both legs averaged), shoulder width, hip width, trunk. */
  LL: number;
  SW: number;
  HW: number;
  TR: number;
  /** The floor lines: the ankles', and the toes' when they were seen. */
  ankleFloorY: number;
  toeFloorY: number | null;
  /** `+1` or `-1`: which way the player's own left lies along raw x. */
  leftDir: 1 | -1;
  /** Each wrist's distance from its own hip, SW (hands on hips). */
  wristBaseL: number;
  wristBaseR: number;
  /** Where the player stood: the hip mid-point, and the lines the scenery is fitted to. */
  hipX: number;
  hipY: number;
  shoulderY: number;
  noseY: number;
  kneeY: number;
  /** The ankles' mid-point, raw x. */
  ankleMidX: number;
  timestamp: number;
}
