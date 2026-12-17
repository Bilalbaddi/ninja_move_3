/**
 * TypeScript types for Tea Garden of Darjeeling · Level 1 (Lower Slope).
 *
 * The level's raw data is the shared Tea Garden summary plus the level's own
 * header. A measure the run did not produce is an optional field left out,
 * never 0.
 */
import type { TeaSummary } from '@/lib/tea-garden/tea-summary';

export type { Lm as NormalizedLandmark } from '@/lib/tea-garden/tea-geometry';
export type { TeaCalibration as CalibrationData, TeaFrameCallback as FrameCallback } from '@/lib/tea-garden/tea-types';
export type { CheckItem } from '@/lib/tea-garden/tea-calibration';
export type { TeaHudState as HUDState } from '@/lib/tea-garden/tea-hud';

export interface RawGameData extends TeaSummary {
  gameId: 'tea-garden-darjeeling-l1';
  level: 1;
  /** How the player stood: both feet on the ground, feet together. */
  stance: 'twoFeet';
  /** Seconds on the play clock (pauses and tracking holds excluded), one decimal, never above the cap. */
  elapsedSec: number;
  heldMs: number;
  pauseCount: number;
  pausedTotalMs: number;
  bonusScore: number;
}
