/**
 * TypeScript types for Boulders of Hampi · Level 2 (The Boulder Field).
 *
 * The level's raw data is the shared Boulders of Hampi summary plus the
 * level's own header. Every leg is named by the leg the player LANDED on. A
 * measure the run did not produce is an optional field left out, never 0.
 */
import type { HampiRoundResult } from '@/lib/hampi/hampi-round';

export type { Lm as NormalizedLandmark } from '@/lib/hampi/hampi-geometry';
export type { HampiCalibration as CalibrationData, HampiFrameCallback as FrameCallback } from '@/lib/hampi/hampi-types';
export type { CheckItem } from '@/lib/hampi/hampi-calibration';
export type { HampiHudState as HUDState } from '@/lib/hampi/hampi-hud';

export interface RawGameData extends HampiRoundResult {
  gameId: 'boulders-hampi-l2';
  level: 2;
  /** How each crossing is made: the same distance as Level 1, as a small leap with both feet briefly in the air. */
  mode: 'leap';
}
