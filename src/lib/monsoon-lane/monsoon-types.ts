/**
 * monsoon-types.ts — the shapes shared by the Monsoon Lane calibration,
 * round, engines and report. Types only.
 */
import type { Lm, Side } from './monsoon-geometry';

export type MonsoonFrameCallback = (lm: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/** What the calibration gate hands to the engine. Sizes in frame-height units, positions raw. */
export interface MonsoonCalibration {
  LL: number;
  SW: number;
  HW: number;
  TR: number;
  /** Each ankle's resting y, and their mean. */
  floorL: number;
  floorR: number;
  ankleFloorY: number;
  /** Standing hip mid-point height. */
  hipStandY: number;
  /** The hip mid-point's x when standing: the middle of the lane, where the puddle lies. */
  centerX: number;
  noseY: number;
  /** Standing height, frame-height units (nose-to-ankle span / 0.89). */
  stature: number;
  /** Which way anatomical left lies along raw x. */
  leftDir: 1 | -1;
  timestamp: number;
}

/** Which way a crossing goes: toward the player's own left or right. */
export type CrossDir = Side;

/**
 * A splash, from the source: the foot clips the bar (the leading or the
 * following foot), a foot is put down in the puddle, or a stumble on landing.
 * At Level 3 (High Tide) also `footDown`: the lifted foot came down before the
 * scooter's wave had passed (at most once a crossing). Level 1's march on the
 * spot (monsoon-march-round.ts) adds `lowKnee` (a step whose knee stayed under
 * the water line) and `offSpot` (the feet wandered off the spot); its
 * `stumble` is a sideways lurch of the hips while marching.
 */
export type SplashType = 'clipLead' | 'clipTrail' | 'puddle' | 'stumble' | 'footDown' | 'lowKnee' | 'offSpot';

export interface SplashEntry {
  /** Seconds on the play clock, one decimal. */
  t: number;
  type: SplashType;
  /** 1-based crossing number. */
  crossing: number;
  dir: CrossDir;
}

export type SettleKind = 'steady' | 'late' | 'notSteady' | 'stumble' | 'none';

/** One crossing, from the dry step on one side to the dry step on the other. */
export interface CrossingRecord {
  crossing: number;
  dir: CrossDir;
  /** Crossed (both feet over), or not: no crossing came, or the camera kept losing it (`void`). */
  outcome: 'crossed' | 'notCrossed' | 'void';
  /** The foot that went over first; null when none did. */
  leadFoot: Side | null;
  /** Peak lift of each foot over the puddle, % of leg length. */
  leadLiftPct?: number;
  trailLiftPct?: number;
  /** Clearance over the bar (peak lift minus bar height), % of leg length; negative when under it. */
  leadClearPct?: number;
  trailClearPct?: number;
  leadClipped: boolean;
  trailClipped: boolean;
  /** A foot was put down in the puddle. */
  inPuddle: boolean;
  /** Seconds standing on each leg alone during this crossing (one ankle clearly above the other). */
  oneLegLeftSec?: number;
  oneLegRightSec?: number;
  /** Borrowed movement: peak trunk lean and peak hip hitch while a foot was up, degrees. */
  trunkLeanDeg?: number;
  hipHitchDeg?: number;
  settle: SettleKind;
  /** Seconds from the second foot landing to stillness. */
  settleSec?: number;
  /*
   * Level 3 only (the wait on one leg while the wave passes); absent at the
   * other levels.
   */
  /** The foot was held up until the wave had passed. */
  holdOk?: boolean;
  /** The longest unbroken time the foot was held up before stepping, seconds (at most the hold asked for). */
  holdSec?: number;
  /** The leg stood on while waiting (the one NOT lifted). */
  holdLeg?: Side;
  /** Sideways sway of the hips while waiting it out, % of leg length (10th to 90th percentile). */
  holdSwayPct?: number;
  /** No splash at all on this crossing. */
  dry: boolean;
  points: number;
}
