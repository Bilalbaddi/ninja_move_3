/**
 * TypeScript types for Four-Stage Balance · Level 2 (Up on the Low Rope).
 *
 * A measure the run did not produce is an optional field left out, never 0
 * (Build Spec A1, A9).
 */
import type { BreakReason, StanceResult } from '@/lib/four-stage/fsb-round';

export type { FsbCalibration as CalibrationData, CheckItem, FsbFrameCallback as FrameCallback } from '@/lib/four-stage/fsb-calibration';
export type { FsbHud as HUDState, FsbView as ViewState } from '@/lib/four-stage/fsb-round';

/** How a stance ended. */
export type StanceEnd = 'held' | BreakReason;

export interface RawGameData {
  gameId: 'four-stage-balance-l2';
  level: 2;
  /** Seconds on the play clock (pauses excluded), one decimal. */
  elapsedSec: number;
  /** Stances the player got set in (a stance never placed is not attempted). */
  stancesAttempted: number;
  /** Stances held the full 10 s. */
  stancesHeld: number;
  /** Stage reached: the last position held 10 s (Code X p.12), 0–4. */
  stageReached: number;
  /** Stage 1, feet side by side: seconds held, one decimal, most 10. */
  sideBySideSec?: number;
  sideBySideEnd?: StanceEnd;
  /** Stage 2, one foot half forward. Absent when not reached. */
  halfForwardSec?: number;
  halfForwardEnd?: StanceEnd;
  /** Stage 3, heel to toe. Absent when not reached. */
  heelToToeSec?: number;
  heelToToeEnd?: StanceEnd;
  /** Stage 4, one leg. Absent when not reached. */
  oneLegSec?: number;
  oneLegEnd?: StanceEnd;
  /** How much: seconds held across all four stages, most 40. */
  totalHeldSec: number;
  /** Sway excursions across every hold. */
  swayExcursions: number;
  /** How steady: excursions per 10 s of holding, one decimal. Absent when less than a second was held. */
  swayPer10s?: number;
  secondsBand?: number;
  swayBand?: number;
  preConditionedScore?: number;
  /** SPPB balance points from the first three positions (0–4, reported, not scored). */
  sppbPoints: number;
  ageAtPlay: number;
  cohort: string;
  ageFactor: number;
  /** 1 when all four stances were held 10 s. */
  completed: 0 | 1;
  /** Holds started again because a foot or hand moved in the first moment. */
  settleResets: number;
  /** Holds started again because the camera lost the player. */
  lostResets: number;
  pauseCount: number;
  /** The pre-conditioned score when a stance was read; 0 when nothing was held long enough to read. */
  baseScore: number;
  bonusScore: number;
  results: StanceResult[];
}
