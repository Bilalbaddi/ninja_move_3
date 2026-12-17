/**
 * TypeScript types for Mango Season · Level 3 (Before the Rain).
 *
 * The level's raw data is the shared Mango Season summary plus the level's
 * own header, exactly as at Levels 1 and 2 (only the number of mangoes
 * differs). A measure the run did not produce is an optional field left out,
 * never 0.
 */
import type { RawGameData as Level1Raw } from '@/games/mango-season-l1/types';

export type { NormalizedLandmark, CalibrationData, FrameCallback, CheckItem, HUDState } from '@/games/mango-season-l1/types';

export interface RawGameData extends Omit<Level1Raw, 'gameId' | 'level'> {
  gameId: 'mango-season-l3';
  level: 3;
}
