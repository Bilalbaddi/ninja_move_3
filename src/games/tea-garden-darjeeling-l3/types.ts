/**
 * TypeScript types for Tea Garden of Darjeeling · Level 3 (The Ridge).
 *
 * The level's raw data is the shared Tea Garden summary plus the level's own
 * header, as at Levels 1 and 2, with the one-leg readings filled in and the
 * Ridge's own: turns made on one leg, and early touch downs during the reach
 * and during the turn. A measure the run did not produce is an optional
 * field left out, never 0.
 */
import type { RawGameData as Level1Raw } from '@/games/tea-garden-darjeeling-l1/types';

export type { NormalizedLandmark, CalibrationData, FrameCallback, CheckItem, HUDState } from '@/games/tea-garden-darjeeling-l1/types';

export interface RawGameData extends Omit<Level1Raw, 'gameId' | 'level' | 'stance'> {
  gameId: 'tea-garden-darjeeling-l3';
  level: 3;
  /** How the player stood: one foot lifted through the pluck, the turn and the basket. */
  stance: 'oneLeg';
}
