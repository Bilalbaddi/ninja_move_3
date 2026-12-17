/**
 * TypeScript types for Shikara on Dal Lake · Level 3 (Floating Market).
 *
 * The level's raw data is the shared Shikara summary plus the level's own
 * header, as at Levels 1 and 2, with the held sit filled in (stand-ups, hands
 * rested on the thighs, time and depth with the hips held low). A measure the
 * run did not produce is an optional field left out, never 0.
 */
import type { RawGameData as Level1Raw } from '@/games/shikara-dal-lake-l1/types';

export type { NormalizedLandmark, CalibrationData, FrameCallback, CheckItem, HUDState } from '@/games/shikara-dal-lake-l1/types';

export interface RawGameData extends Omit<Level1Raw, 'gameId' | 'level' | 'support'> {
  gameId: 'shikara-dal-lake-l3';
  level: 3;
  /** What held the player up: nothing, a sitting position held in the air. */
  support: 'none';
}
