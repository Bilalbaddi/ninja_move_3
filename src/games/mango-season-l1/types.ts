/**
 * TypeScript types for Mango Season · Level 1 (Low Branches).
 *
 * The level's raw data is the shared Mango Season summary plus the level's
 * own header. A measure the run did not produce is an optional field left
 * out, never 0.
 */
import type { MangoSummary } from '@/lib/mango-season/mango-summary';

export type { Lm as NormalizedLandmark } from '@/lib/mango-season/mango-geometry';
export type { MangoCalibration as CalibrationData, MangoFrameCallback as FrameCallback } from '@/lib/mango-season/mango-types';
export type { CheckItem } from '@/lib/mango-season/mango-calibration';
export type { MangoHudState as HUDState } from '@/lib/mango-season/mango-hud';

export interface RawGameData extends MangoSummary {
  gameId: 'mango-season-l1';
  level: 1;
  /** Seconds on the play clock (pauses and tracking holds excluded), one decimal, never above the cap. */
  elapsedSec: number;
  /** 1 when the arms-up reach could not be read and was estimated from the body. */
  reachEstimated: 0 | 1;
  heldMs: number;
  pauseCount: number;
  pausedTotalMs: number;
  bonusScore: number;
}
