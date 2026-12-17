/**
 * TypeScript types for Monsoon Lane · Level 3 (High Tide): two minutes of
 * marching on the spot over Level 2's water line (halfway from the kneecap to
 * the hip), with four waves, two on each leg, each waited out with one knee
 * held up for three seconds.
 *
 * The level's raw data is the march summary plus the level's own header, as
 * at Levels 1 and 2, with the summary's wave fields filled in (`holdsOk`,
 * `footDowns`, time on one leg and settling per standing leg, `waveLog`). A
 * measure the run did not produce is an optional field left out, never 0.
 */
import type { RawGameData as Level1Raw } from '@/games/monsoon-lane-l1/types';

export type { NormalizedLandmark, CalibrationData, FrameCallback, CheckItem, HUDState } from '@/games/monsoon-lane-l1/types';

export interface RawGameData extends Omit<Level1Raw, 'gameId' | 'level'> {
  gameId: 'monsoon-lane-l3';
  level: 3;
}
