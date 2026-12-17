/**
 * tea-types.ts — the shapes shared by the Tea Garden of Darjeeling
 * calibration, round, engines and report. Types only.
 */
import type { Lm, Side } from './tea-geometry';

export type TeaFrameCallback = (lm: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/** What the calibration gate hands to the engine. Sizes in frame-height units, positions raw. */
export interface TeaCalibration {
  /** Shoulder width, hip width, trunk length and trunk height (hip line minus shoulder line). */
  SW: number;
  HW: number;
  TR: number;
  TRv: number;
  /** Arm length (shoulder to elbow to wrist, the mean of both arms) and leg length (hip to knee to ankle). */
  arm: number;
  leg: number;
  /** Shoulder width over trunk length standing square to the camera: the turn is read against it. */
  swOverTr: number;
  /** The standing body: hip mid-point, shoulder line, knee line, nose. */
  hipX: number;
  hipY: number;
  shoulderY: number;
  kneeY: number;
  noseY: number;
  /** Where each ankle stood, feet together, at the camera check. */
  ankleLX: number;
  ankleLY: number;
  ankleRX: number;
  ankleRY: number;
  /** Trunk lean at rest, degrees. */
  lean0: number;
  /** Which way anatomical left lies along raw x. */
  leftDir: 1 | -1;
  timestamp: number;
}

/**
 * How the player stands, by level: both feet down, feet together (Level 1);
 * one foot lifted for the pluck only (Level 2); on one leg throughout (Level
 * 3).
 */
export type TeaStance = 'twoFeet' | 'pluckOnOneLeg' | 'oneLeg';

/**
 * A slip, from the source: "the lifted foot touches down early, the standing
 * foot shifts or hops, or I touch the support". Level 1 has both feet down,
 * so its slips are a foot that shifts (slides, steps or lifts off the slope)
 * and a hop (both feet off at once). `touchDown` is for the levels on one
 * leg. A touch of the support is not something the camera can see.
 */
export type SlipType = 'footShift' | 'hop' | 'touchDown';

/** Where in a pluck something happened: reaching for the leaves, turning to the basket, or coming back to the front. */
export type PluckPhase = 'reach' | 'turn' | 'back';

export interface SlipEntry {
  /** Seconds on the play clock, one decimal. */
  t: number;
  type: SlipType;
  /** 1-based pluck number. */
  pluck: number;
  /** The side the leaves were on. */
  side: Side;
  phase: PluckPhase;
  /** The foot that moved (the player's own left or right), or both. */
  foot: Side | 'both';
}

/** How steady the hips stayed over the feet through one pluck. */
export type Steadiness = 'steady' | 'sway' | 'wobble' | 'none';

/** One pluck, from the leaves glowing to the player facing the front again. */
export interface PluckRecord {
  /** 1-based, of all the level's plucks. */
  n: number;
  side: Side;
  /** The leaves were reached and plucked, or were out of reach. */
  outcome: 'plucked' | 'missed';
  /** The turn to the basket was seen. */
  turned: boolean;
  /** A slip happened inside this pluck (the first one is its type). */
  slipped: boolean;
  slipType?: SlipType;
  /** The leaves landed in the basket (plucked, turned, and no slip before the drop). */
  inBasket: boolean;
  /** Farthest reach toward the leaves, % of arm length from the body's mid-line (absent if nothing was read). */
  reachPct?: number;
  /** Hip mid-point travel over the feet, side to side, % of hip width: the whole pluck, the reach, the turn. */
  swayPct?: number;
  swayReachPct?: number;
  swayTurnPct?: number;
  steadiness: Steadiness;
  /** Peak trunk lean toward the leaves during the reach, degrees, against the rest position. */
  leanDeg?: number;
  /** From the leaves glowing to the pluck, and from the pluck to the turn being seen, ms. */
  reachMs?: number;
  turnMs?: number;
  /**
   * The levels on one leg. The standing leg is the one nearest the leaves
   * (`side`). Whether the foot farther from the bush was lifted before the
   * reach; from the leaves glowing to the lift being seen, ms; time on one
   * leg (from the lift to the pluck) and how much of it the hips were quiet,
   * ms; and the highest the foot was held, % of leg length. Absent at Level 1.
   */
  oneLeg?: boolean;
  liftMs?: number;
  oneLegMs?: number;
  oneLegSteadyMs?: number;
  liftPct?: number;
  /**
   * The Ridge only: the foot stayed up from the lift until the leaves were in
   * the basket (lifted, never touched down early, and the turn seen). A pause
   * mid-turn files it false, never as a slip.
   */
  turnOnOneLeg?: boolean;
  points: number;
}
