/**
 * Types for Kathak Chakkar · Level 2 (Dress Rehearsal): six full turns, each
 * finished facing the camera in a held stillness. No return half turn.
 *
 * A measure the run did not produce is an optional field that is left out,
 * never written as zero.
 */
import type { Lm } from '@/lib/kathak/kathak-geometry';
import type { KathakHudState } from '@/lib/kathak/kathak-hud';
import type { TurnLogEntry } from '@/lib/kathak/kathak-round';
import type { StumbleEntry } from '@/lib/kathak/kathak-stumbles';

export type { KathakCalibration as CalibrationData } from '@/lib/kathak/kathak-calibration';
export type HUDState = KathakHudState;
export type NormalizedLandmark = Lm;
export type FrameCallback = (lm: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/** Where the first stumble of the level came; `quarter-2` is the back to the camera, halfway round. */
export type FirstStumbleAt = 'start' | 'quarter-1' | 'quarter-2' | 'quarter-3' | 'quarter-4' | 'after-stop';

export interface RawGameData {
  gameId: 'kathak-chakkar-l2';
  level: 2;
  /** This level's turn size, so the report can say at what size stumbles appear. */
  turnSize: 'full';
  /** Seconds on the round clock, not counting dizziness and safety pauses; never above 480. */
  elapsedSec: number;
  turnsPlanned: number;
  turnsStarted: number;
  turnsFinished: number;
  steadyFinishes: number;
  leftSteady: number;
  rightSteady: number;
  settledLate: number;
  notSteady: number;
  /** Median turn time of the finished turns to each side, seconds. */
  leftTurnSec?: number;
  rightTurnSec?: number;
  /** Median steps used, to each side. */
  leftSteps?: number;
  rightSteps?: number;
  /** Median settling time of the finishes that settled, to each side, seconds. */
  leftSettleSec?: number;
  rightSettleSec?: number;
  /** Turns with at least one stumble. */
  stumbles: number;
  stumbleExtraSteps: number;
  stumbleSideStep: number;
  stumbleStoppedMidTurn: number;
  stumbleSupport: number;
  firstStumbleAt?: FirstStumbleAt;
  /** Finishes whose hands were checked and joined at the chest. Recorded, never scored. */
  handsJoined: number;
  /** Finishes whose hands were checked and not joined. */
  handsNotJoined: number;
  /** Finishes where both wrists could not be seen. */
  handsNotChecked: number;
  wrongWayTurns: number;
  voidTurns: number;
  dizzinessPauses: number;
  safetyPauses: number;
  cleanRun: 0 | 1;
  pauseCount: number;
  pausedTotalMs: number;
  baseScore: number;
  bonusScore: number;
  turnLog: TurnLogEntry[];
  stumbleLog: StumbleEntry[];
}
