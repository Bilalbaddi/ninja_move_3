/**
 * TypeScript types for Monsoon Lane · Level 2 (Flooded Lane): two minutes of
 * marching on the spot, each knee lifted over a water line halfway from the
 * kneecap to the hip (the clinic step-test height).
 *
 * The level's raw data is the march summary plus the level's own header,
 * exactly as at Level 1 (only the water line's height differs). A measure
 * the run did not produce is an optional field left out, never 0.
 */
import type { RawGameData as Level1Raw } from '@/games/monsoon-lane-l1/types';

export type { NormalizedLandmark, CalibrationData, FrameCallback, CheckItem, HUDState } from '@/games/monsoon-lane-l1/types';

export interface RawGameData extends Omit<Level1Raw, 'gameId' | 'level'> {
  gameId: 'monsoon-lane-l2';
  level: 2;
}
