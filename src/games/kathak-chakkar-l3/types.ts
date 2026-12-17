/**
 * Types for Kathak Chakkar · Level 3 (Stage Night): six stage turns, each a
 * full turn one way and then straight back the other way, finished facing the
 * camera in a held stillness. Every stage turn has two segments, one to each
 * side, and each segment is timed and counted under its own direction.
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

/**
 * Where the first stumble of the level came: quarters 1 to 4 are the first
 * full turn, `change` the turning point, quarters 5 to 8 the turn back.
 */
export type FirstStumbleAt =
  | 'start'
  | 'quarter-1' | 'quarter-2' | 'quarter-3' | 'quarter-4'
  | 'change'
  | 'quarter-5' | 'quarter-6' | 'quarter-7' | 'quarter-8'
  | 'after-stop';

export interface RawGameData {
  gameId: 'kathak-chakkar-l3';
  level: 3;
  /** This level's turn size: a full turn each way. */
  turnSize: 'double';
  /** Seconds on the round clock, not counting dizziness and safety pauses; never above 600. */
  elapsedSec: number;
  turnsPlanned: number;
  turnsStarted: number;
  turnsFinished: number;
  steadyFinishes: number;
  /** Steady finishes by the stage turn's starting direction. */
  leftSteady: number;
  rightSteady: number;
  settledLate: number;
  notSteady: number;
  /** Median turn time of the segments to each side, over the finished stage turns, seconds. */
  leftTurnSec?: number;
  rightTurnSec?: number;
  /** Median steps of the segments to each side. */
  leftSteps?: number;
  rightSteps?: number;
  /** Median settling time, grouped by the direction of the last segment, seconds. */
  leftSettleSec?: number;
  rightSettleSec?: number;
  /** Stage turns with at least one stumble. */
  stumbles: number;
  stumbleExtraSteps: number;
  stumbleSideStep: number;
  stumbleStoppedMidTurn: number;
  stumbleSupport: number;
  firstStumbleAt?: FirstStumbleAt;
  /** Finishes whose hands were checked and joined at the chest. Recorded, never scored. */
  handsJoined: number;
  handsNotJoined: number;
  handsNotChecked: number;
  /** Stage turns that reached the turning point. */
  turningPoints: number;
  /** Stage turns whose second segment went the other way. */
  changedTurns: number;
  /** Stage turns whose second segment went the same way ("did not change direction"). */
  noChangeTurns: number;
  wrongWayTurns: number;
  voidTurns: number;
  dizzinessPauses: number;
  safetyPauses: number;
  cleanRun: 0 | 1;
  pauseCount: number;
  pausedTotalMs: number;
  baseScore: number;
  bonusScore: number;
  /** Each stage turn, with both segments' direction, turn time and steps, and the change pause. */
  turnLog: TurnLogEntry[];
  stumbleLog: StumbleEntry[];
}
