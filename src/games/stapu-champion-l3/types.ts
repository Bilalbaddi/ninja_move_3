/**
 * TypeScript types for Stapu Champion · Level 3 (The Final).
 *
 * A leg is always named by the leg the player was STANDING on, which here is
 * the hopping leg: leg one hops on the right leg (`standRight…`), leg two on
 * the left (`standLeft…`). A measure the run did not produce is an optional
 * field left out, never 0.
 */
import type { Lm } from '@/lib/stapu/stapu-geometry';
import type { StapuHudState } from '@/lib/stapu/stapu-hud';
import type { SlipLogEntry } from '@/games/stapu-champion-l1/types';

export type NormalizedLandmark = Lm;
export type { StapuCalibration as CalibrationData, CheckItem, StapuFrameCallback as FrameCallback } from '@/lib/stapu/stapu-calibration';
export type { SlipLogEntry };

/** The shared HUD state plus the landing tally, the whole-lane cheer and the rest card. */
export interface HUDState extends StapuHudState {
  cleanLandings: number;
  bigCheerKey: number;
  /** The rest card is up (the HUD stage reads 'switch' meanwhile). */
  resting: boolean;
  /** Seconds left on the rest card. */
  restSecs: number;
  /** Bumps at the start of each leg: the story card plays. */
  storyKey: number;
  /** A landing is being held: the lane holds its breath. */
  holding: boolean;
}

export interface RawGameData {
  gameId: 'stapu-champion-l3';
  level: 3;
  /** Seconds on the play clock (holds and pauses excluded), one decimal, never above 270. */
  elapsedSec: number;
  attempts: number;
  missed: number;
  /** Landings in a box, clean or not. */
  landings: number;
  /** 0-20. */
  cleanLandings: number;
  /** 0-10 each, by the hopping leg. */
  standRightClean: number;
  standLeftClean: number;
  /** Landed, no slip, but never steady inside the hold. */
  unsettledLandings: number;
  /** Median time to steady over that leg's clean landings, seconds, one decimal; absent with none. */
  standRightSettleSec?: number;
  standLeftSettleSec?: number;
  slips: number;
  standRightSlips: number;
  standLeftSlips: number;
  slipFootDown: number;
  slipHop: number;
  slipHandsOff: number;
  supportTouches: number;
  /** Measured during the hold. */
  standRightKneeWobblePct?: number;
  standLeftKneeWobblePct?: number;
  standRightHipDropPct?: number;
  standLeftHipDropPct?: number;
  standRightTrunkLeanPct?: number;
  standLeftTrunkLeanPct?: number;
  legsCompleted: 0 | 1 | 2;
  restBreaks: number;
  /** 1 when both legs finished with no slips and no support touches. */
  cleanRun: 0 | 1;
  heldMs: number;
  pauseCount: number;
  pausedTotalMs: number;
  baseScore: number;
  bonusScore: number;
  slipLog: SlipLogEntry[];
}
