/**
 * TypeScript types for Stapu Champion · Level 1 (Lane Practice).
 *
 * A leg is always named by the leg the player was STANDING on: leg one stands
 * on the right leg (`standRight…`), leg two on the left (`standLeft…`).
 * A measure the run did not produce is an optional field left out, never 0.
 */
import type { Lm } from '@/lib/stapu/stapu-geometry';
import type { SlipType } from '@/lib/stapu/stapu-slips';

export type NormalizedLandmark = Lm;
export type { StapuCalibration as CalibrationData, CheckItem, StapuFrameCallback as FrameCallback } from '@/lib/stapu/stapu-calibration';
export type { StapuHudState as HUDState } from '@/lib/stapu/stapu-hud';

export interface SlipLogEntry {
  /** Seconds on the play clock, one decimal. */
  t: number;
  type: SlipType;
  /** The standing leg. */
  leg: 'right' | 'left';
  /** 1-based attempt number within that leg. */
  attempt: number;
}

export interface RawGameData {
  gameId: 'stapu-champion-l1';
  level: 1;
  /** Seconds on the play clock (holds and pauses excluded), one decimal, never above 180. */
  elapsedSec: number;
  attempts: number;
  missed: number;
  cleanTaps: number;
  standRightClean: number;
  standLeftClean: number;
  slips: number;
  standRightSlips: number;
  standLeftSlips: number;
  slipFootDown: number;
  slipHop: number;
  slipStandMoved: number;
  slipHandsOff: number;
  supportTouches: number;
  standRightSideReachPct?: number;
  standLeftSideReachPct?: number;
  standRightCrossReachPct?: number;
  standLeftCrossReachPct?: number;
  standRightKneeWobblePct?: number;
  standLeftKneeWobblePct?: number;
  standRightHipDropPct?: number;
  standLeftHipDropPct?: number;
  standRightTrunkLeanPct?: number;
  standLeftTrunkLeanPct?: number;
  legsCompleted: 0 | 1 | 2;
  cleanRun: 0 | 1;
  heldMs: number;
  pauseCount: number;
  pausedTotalMs: number;
  baseScore: number;
  bonusScore: number;
  slipLog: SlipLogEntry[];
}

/** What the layer's onComplete receives. */
export interface StapuCompletion {
  rawScore: number;
  duration: number;
  rawData: RawGameData;
}
