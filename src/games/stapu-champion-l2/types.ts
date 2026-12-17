/**
 * TypeScript types for Stapu Champion · Level 2 (The Big Court).
 *
 * A leg is always named by the leg the player was STANDING on: leg one stands
 * on the right leg (`standRight…`), leg two on the left (`standLeft…`).
 * A measure the run did not produce is an optional field left out, never 0.
 */
import type { Lm } from '@/lib/stapu/stapu-geometry';
import type { StapuHudState } from '@/lib/stapu/stapu-hud';
import type { SlipLogEntry } from '@/games/stapu-champion-l1/types';

export type NormalizedLandmark = Lm;
export type { StapuCalibration as CalibrationData, CheckItem, StapuFrameCallback as FrameCallback } from '@/lib/stapu/stapu-calibration';
export type { SlipLogEntry };

/** Level 1's HUD state plus the reach-step tally, the champion's nod and the big-court board. */
export interface HUDState extends StapuHudState {
  reachSteps: number;
  nodKey: number;
  /** Bumps when the champion draws the court for leg one (the story moment). */
  storyKey: number;
  /** This leg's steps cleared per box. */
  sideSteps: number;
  crossSteps: number;
  /** The distances this leg can offer per box (0 until the court is drawn). */
  sideRungs: number;
  crossRungs: number;
  sideClosed: boolean;
  crossClosed: boolean;
  /** The box the next tap is for, or null. */
  nowBox: 'side' | 'cross' | null;
}

export interface RawGameData {
  gameId: 'stapu-champion-l2';
  level: 2;
  /** Seconds on the play clock (holds and pauses excluded), one decimal, never above 270. */
  elapsedSec: number;
  attempts: number;
  missed: number;
  /** Clean taps = distances cleared, all four boxes together, 0-28. */
  reachSteps: number;
  standRightSideSteps: number;
  standRightCrossSteps: number;
  standLeftSideSteps: number;
  standLeftCrossSteps: number;
  /** Peak |g| of the farthest clean tap, whole % of LL; absent when that box had no clean tap. */
  standRightSideReachPct?: number;
  standRightCrossReachPct?: number;
  standLeftSideReachPct?: number;
  standLeftCrossReachPct?: number;
  /** The lowest top offered on either leg, % of LL (120 and 100 unless the frame lowered it). */
  reachCapSidePct: number;
  reachCapCrossPct: number;
  cappedByFrame: 0 | 1;
  clearedFrameCap: 0 | 1;
  slips: number;
  standRightSlips: number;
  standLeftSlips: number;
  slipFootDown: number;
  slipHop: number;
  slipStandMoved: number;
  slipHandsOff: number;
  supportTouches: number;
  standRightKneeWobblePct?: number;
  standLeftKneeWobblePct?: number;
  standRightHipDropPct?: number;
  standLeftHipDropPct?: number;
  standRightTrunkLeanPct?: number;
  standLeftTrunkLeanPct?: number;
  legsCompleted: 0 | 1 | 2;
  /** 1 when both legs finished with no slips and no support touches. */
  cleanRun: 0 | 1;
  heldMs: number;
  pauseCount: number;
  pausedTotalMs: number;
  baseScore: number;
  bonusScore: number;
  slipLog: SlipLogEntry[];
}
