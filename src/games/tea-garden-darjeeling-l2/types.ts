/**
 * TypeScript types for Tea Garden of Darjeeling · Level 2 (Steep Terrace).
 *
 * The level's raw data is the shared Tea Garden summary plus the level's own
 * header, as at Level 1, with the one-leg readings filled in (plucks made on
 * one leg, time on each leg and how much of it was steady, early touch
 * downs). A measure the run did not produce is an optional field left out,
 * never 0.
 */
import type { RawGameData as Level1Raw } from '@/games/tea-garden-darjeeling-l1/types';

export type { NormalizedLandmark, CalibrationData, FrameCallback, CheckItem, HUDState } from '@/games/tea-garden-darjeeling-l1/types';

export interface RawGameData extends Omit<Level1Raw, 'gameId' | 'level' | 'stance'> {
  gameId: 'tea-garden-darjeeling-l2';
  level: 2;
  /** How the player stood: one foot lifted for the pluck only, both feet down for the turn and the basket. */
  stance: 'pluckOnOneLeg';
}
