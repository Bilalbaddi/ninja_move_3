/**
 * TypeScript types for Monsoon Lane · Level 1 (First Showers): two minutes of
 * marching on the spot, each knee lifted over a water line a quarter of the
 * way from the kneecap to the hip.
 *
 * The level's raw data is the march summary plus the level's own header. A
 * measure the run did not produce is an optional field left out, never 0.
 */
import type { MarchSummary } from '@/lib/monsoon-lane/monsoon-march-summary';

export type { Lm as NormalizedLandmark } from '@/lib/monsoon-lane/monsoon-geometry';
export type { MonsoonCalibration as CalibrationData, MonsoonFrameCallback as FrameCallback } from '@/lib/monsoon-lane/monsoon-types';
export type { CheckItem } from '@/lib/monsoon-lane/monsoon-calibration';
export type { MonsoonHudState as HUDState } from '@/lib/monsoon-lane/monsoon-hud';

export interface RawGameData extends MarchSummary {
  gameId: 'monsoon-lane-l1';
  level: 1;
  /** Seconds on the play clock (pauses and tracking holds excluded), one decimal, never above the cap. */
  elapsedSec: number;
  heldMs: number;
  pauseCount: number;
  pausedTotalMs: number;
  bonusScore: number;
}
