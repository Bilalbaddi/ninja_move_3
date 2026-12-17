/**
 * hampi-summary.ts — what every Boulders of Hampi level reports when it ends:
 * the shared part of each level's raw data. A measure the run did not
 * produce is an optional field left out, never 0. Every leg is named by the
 * leg the player LANDED on.
 */
import type { LegSide } from './hampi-geometry';
import type { LandOutcome, SlideType } from './hampi-landing';

export interface HampiCrossingLog {
  /** 1-based crossing number. */
  n: number;
  /** The leg landed on (or meant to be). */
  leg: LegSide;
  outcome: LandOutcome;
  /** Time to steady, seconds (one decimal); only when it became still. */
  settleSec?: number;
  /** Peak knee drift inside the hip-to-ankle line in the first moments of the landing, % of leg length. */
  kneeInPct?: number;
  /** Peak trunk lean from upright in the first moments of the landing, degrees. */
  trunkLeanDeg?: number;
  slides: SlideType[];
  points: number;
  /** A leap level only: the landing came from a leap (both feet in the air) or from a clear step. */
  leapt?: boolean;
}

export interface HampiSlideLog {
  /** Seconds on the play clock, one decimal. */
  t: number;
  type: SlideType;
  leg: LegSide;
  /** 1-based crossing number. */
  crossing: number;
}

export interface HampiSummary {
  /** Crossings the level plans, and crossings filed. */
  crossingsPlanned: number;
  crossings: number;
  /** Landings made (the foot reached the rock, weight on it alone). */
  landings: number;
  /** Landings that became still in time with no slide: the gold rocks. */
  stillLandings: number;
  unsettledLandings: number;
  /** Crossings with no landing at all. */
  missed: number;
  /** Crossings that ended in a slide. */
  slides: number;
  leftCrossings: number;
  rightCrossings: number;
  leftStill: number;
  rightStill: number;
  leftSlides: number;
  rightSlides: number;
  /** Median time to steady over each leg's still landings, seconds. */
  leftSettleSec?: number;
  rightSettleSec?: number;
  /** Median over all still landings, and over the first and second half of the round (tiring). */
  settleSec?: number;
  firstHalfSettleSec?: number;
  secondHalfSettleSec?: number;
  /** Median of each leg's peak knee drift inward on landing, % of leg length. */
  leftKneeInPct?: number;
  rightKneeInPct?: number;
  /** Median of each leg's peak trunk lean on landing, degrees. */
  leftTrunkLeanDeg?: number;
  rightTrunkLeanDeg?: number;
  slideFootDown: number;
  slideHop: number;
  slideStumble: number;
  slideHandsOff: number;
  /** A hand went out to the support (counted, not punished). */
  supportTouches: number;
  /** The gap between the rocks' centres, % of leg length. */
  gapPct: number;
  /** The first slide: its crossing (1-based) and the gap it came at; left out with no slide. */
  firstSlideCrossing?: number;
  firstSlideGapPct?: number;
  restBreaks: number;
  /**
   * A leap level only (left out on a step level): landings made from a leap,
   * on each leg (named by the leg landed on), and landings made from a clear
   * step instead.
   */
  leaps?: number;
  leftLeaps?: number;
  rightLeaps?: number;
  steppedLandings?: number;
  /** Every crossing landed still, no slide, no support (and, on a leap level, every one a leap). */
  cleanRun: 0 | 1;
  baseScore: number;
  crossingLog: HampiCrossingLog[];
  slideLog: HampiSlideLog[];
}

/** The raw-data key for each slide type's count. */
export const SLIDE_RAW_KEY: Readonly<Record<SlideType, 'slideFootDown' | 'slideHop' | 'slideStumble' | 'slideHandsOff'>> = Object.freeze({
  footDown: 'slideFootDown',
  hop: 'slideHop',
  stumble: 'slideStumble',
  handsOff: 'slideHandsOff',
});
