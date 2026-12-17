/**
 * TypeScript types for Shikara on Dal Lake · Level 2 (Open Lake).
 *
 * The level's raw data is the shared Shikara summary plus the level's own
 * header, as at Level 1, with the feet readings filled in (feet put down,
 * time with the feet held up, how high they were held). A measure the run did
 * not produce is an optional field left out, never 0.
 */
import type { RawGameData as Level1Raw } from '@/games/shikara-dal-lake-l1/types';

export type { NormalizedLandmark, CalibrationData, FrameCallback, CheckItem, HUDState } from '@/games/shikara-dal-lake-l1/types';

export interface RawGameData extends Omit<Level1Raw, 'gameId' | 'level' | 'support'> {
  gameId: 'shikara-dal-lake-l2';
  level: 2;
  /** What held the player up: the chair's seat only, both feet lifted. */
  support: 'seat';
}
