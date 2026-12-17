/**
 * TypeScript types for Four-Stage Balance · Level 3 (The Night Show, the
 * long tandem stand).
 *
 * A measure the run did not produce is an optional field left out, never 0
 * (Build Spec A1, A9).
 */
import type { BreakReason, StanceResult } from '@/lib/four-stage/fsb-round';

export type { FsbCalibration as CalibrationData, CheckItem, FsbFrameCallback as FrameCallback } from '@/lib/four-stage/fsb-calibration';
export type { FsbHud as HUDState, FsbView as ViewState } from '@/lib/four-stage/fsb-round';

/** How a hold ended. */
export type HoldEnd = 'held' | BreakReason;

export interface RawGameData {
  gameId: 'four-stage-balance-l3';
  level: 3;
  /** Seconds on the play clock (pauses excluded), one decimal. */
  elapsedSec: number;
  /** Holds played, both feet and both tries (2 to 4). */
  holdsPlayed: number;
  /** Holds held the full 30 s. */
  holdsHeld: number;
  /** Left foot in front: the better of its tries, seconds (one decimal, most 30), and how it ended. Absent when never tried. */
  leftFrontSec?: number;
  leftFrontEnd?: HoldEnd;
  /** Right foot in front: the better of its tries. */
  rightFrontSec?: number;
  rightFrontEnd?: HoldEnd;
  /** Each try. A second try is played only for a foot not held the full 30 s. */
  leftFrontTry1Sec?: number;
  leftFrontTry1End?: HoldEnd;
  leftFrontTry2Sec?: number;
  leftFrontTry2End?: HoldEnd;
  rightFrontTry1Sec?: number;
  rightFrontTry1End?: HoldEnd;
  rightFrontTry2Sec?: number;
  rightFrontTry2End?: HoldEnd;
  /** How much: the heel-to-toe hold, the mean of both feet in front, one decimal, most 30. */
  meanHoldSec?: number;
  /** How even: limb symmetry index, shorter hold ÷ longer hold × 100, whole percent. */
  symmetryPct?: number;
  /** The foot in front that held less (absent when even, or not measured). */
  shorterFront?: 'left' | 'right';
  /** Every second held, both feet and both tries (the time sway is read over). */
  totalHeldSec: number;
  /** Sway excursions across every hold. */
  swayExcursions: number;
  /** How steady: excursions per 10 s of holding, one decimal. Absent when less than a second was held. */
  swayPer10s?: number;
  holdBand?: number;
  swayBand?: number;
  symmetryBand?: number;
  preConditionedScore?: number;
  ageAtPlay: number;
  cohort: string;
  ageFactor: number;
  /** 1 when both feet in front were held the full 30 s. */
  completed: 0 | 1;
  /** Holds started again because a foot, an arm or a hand moved in the first moment. */
  settleResets: number;
  /** Holds started again because the camera lost the player. */
  lostResets: number;
  pauseCount: number;
  /** The pre-conditioned score when a hold was read; 0 when nothing was held long enough to read. */
  baseScore: number;
  bonusScore: number;
  /** Every hold, in the order played. */
  results: StanceResult[];
}
