/**
 * mango-types.ts — the shapes shared by the Mango Season calibration, round,
 * engines and report. Types only.
 */
import type { Lm } from './mango-geometry';

export type MangoFrameCallback = (lm: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/** What the calibration gate hands to the engine. Sizes in frame-height units, positions raw. */
export interface MangoCalibration {
  LL: number;
  SW: number;
  HW: number;
  TR: number;
  /** Each ankle's resting y, and their mean. */
  floorL: number;
  floorR: number;
  ankleFloorY: number;
  /** Standing hip mid-point and knee mid-point. */
  hipStandY: number;
  kneeStandY: number;
  /** The hip mid-point's x when standing: the middle of the player's spot. */
  centerX: number;
  noseY: number;
  /** Standing height, frame-height units (nose-to-ankle span / 0.89). */
  stature: number;
  /** Which way anatomical left lies along raw x. */
  leftDir: 1 | -1;
  /** Each knee's inward offset from its hip-to-ankle line while standing, LL. */
  kneeBaseL: number;
  kneeBaseR: number;
  /** The wrists' y with both arms raised as high as they go, feet flat (raw). */
  reachY: number;
  /** True when the arms-up reach could not be read and was estimated from the body. */
  reachEstimated: boolean;
  timestamp: number;
}

export type MangoStumbleType = 'stepOnLanding' | 'oneFootFirst' | 'thighPush' | 'squatNotFinished';

export interface MangoStumbleEntry {
  /** Seconds on the play clock, one decimal. */
  t: number;
  type: MangoStumbleType;
  /** 1-based mango number. */
  mango: number;
}

export type MangoLandingKind = 'steady' | 'late' | 'notSteady' | 'stumble' | 'none' | 'void';
export type MangoSquatKind = 'clean' | 'thighPush' | 'notFinished' | 'notStarted';

/** One mango, from the branch to the basket. */
export interface MangoRecord {
  mango: number;
  /** A jump was made (`made`), never came (`none`), or kept being lost by the camera (`void`). */
  jump: 'made' | 'none' | 'void';
  /** Both hands reached the mango; null when the wrists could not be seen. */
  plucked: boolean | null;
  landing: MangoLandingKind;
  settleSec?: number;
  oneFootFirst: boolean;
  steppedOnLanding: boolean;
  /** Peak inward knee drift on landing, % of leg length. */
  kneeInLeftPct?: number;
  kneeInRightPct?: number;
  /** Peak hip rise, % of standing height. */
  jumpHeightPct?: number;
  squat: MangoSquatKind;
  /** Deepest squat, % of the way from standing to hips at knee level. */
  squatDepthPct?: number;
  /** Hip shift at the bottom, % of hip width, positive toward the player's left. */
  squatShiftPct?: number;
  golden: boolean;
  inBasket: boolean;
  snatched: boolean;
  points: number;
}
