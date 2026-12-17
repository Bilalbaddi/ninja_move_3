/**
 * TypeScript types for Shikara on Dal Lake · Level 1 (Quiet Canals).
 *
 * The level's raw data is the shared Shikara summary plus the level's own
 * header. A measure the run did not produce is an optional field left out,
 * never 0.
 */
import type { ShikaraSummary } from '@/lib/shikara/shikara-summary';

export type { Lm as NormalizedLandmark } from '@/lib/shikara/shikara-geometry';
export type { ShikaraCalibration as CalibrationData, ShikaraFrameCallback as FrameCallback } from '@/lib/shikara/shikara-types';
export type { CheckItem } from '@/lib/shikara/shikara-calibration';
export type { ShikaraHudState as HUDState } from '@/lib/shikara/shikara-hud';

export interface RawGameData extends ShikaraSummary {
  gameId: 'shikara-dal-lake-l1';
  level: 1;
  /** What held the player up: the chair, both feet flat on the floor. */
  support: 'seatFeet';
  /** Seconds on the play clock (pauses and tracking holds excluded), one decimal, never above the cap. */
  elapsedSec: number;
  heldMs: number;
  pauseCount: number;
  pausedTotalMs: number;
  bonusScore: number;
}
