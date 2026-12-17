/**
 * Which activity draws which of its game's elements around the demonstrator.
 * An activity not listed draws none.
 */

import type { StagePropsFactory } from '../stage-props';
import { nagadaDuelStageProps } from './nagada-duel-props';
import { kabaddiRaidersHaryanaStageProps } from './kabaddi-raiders-haryana-props';
import { bihuBoatRaceStageProps } from './bihu-boat-race-props';
import { bhangraKickbackStageProps } from './bhangra-kickback-props';
import { zanskarIceCrossingStageProps } from './zanskar-ice-crossing-props';
import { stapuChampionL1StageProps, stapuChampionL2StageProps, stapuChampionL3StageProps } from './stapu-court-props';
import { kathakChakkarL1StageProps } from './kathak-chakkar-l1-props';
import { kathakChakkarL2StageProps } from './kathak-chakkar-l2-props';
import { kathakChakkarL3StageProps } from './kathak-chakkar-l3-props';
import { mangoSeasonL1StageProps } from './mango-season-l1-props';
import { mangoSeasonL2StageProps } from './mango-season-l2-props';
import { mangoSeasonL3StageProps } from './mango-season-l3-props';
import { monsoonLaneL1StageProps } from './monsoon-lane-l1-props';
import { monsoonLaneL2StageProps } from './monsoon-lane-l2-props';
import { monsoonLaneL3StageProps } from './monsoon-lane-l3-props';
import { shikaraDalLakeL1StageProps } from './shikara-dal-lake-l1-props';
import { shikaraDalLakeL2StageProps } from './shikara-dal-lake-l2-props';
import { shikaraDalLakeL3StageProps } from './shikara-dal-lake-l3-props';
import { teaGardenDarjeelingL1StageProps } from './tea-garden-darjeeling-l1-props';
import { teaGardenDarjeelingL2StageProps } from './tea-garden-darjeeling-l2-props';
import { teaGardenDarjeelingL3StageProps } from './tea-garden-darjeeling-l3-props';
import { bouldersHampiL1StageProps } from './boulders-hampi-l1-props';

const PROPS: Readonly<Record<string, StagePropsFactory>> = Object.freeze({
  'nagada-duel': nagadaDuelStageProps(),
  'kabaddi-raiders-haryana': kabaddiRaidersHaryanaStageProps(),
  'bihu-boat-race': bihuBoatRaceStageProps(),
  'bhangra-kickback': bhangraKickbackStageProps(),
  'zanskar-ice-crossing': zanskarIceCrossingStageProps(),
  'stapu-champion-l1': stapuChampionL1StageProps(),
  'stapu-champion-l2': stapuChampionL2StageProps(),
  'stapu-champion-l3': stapuChampionL3StageProps(),
  'kathak-chakkar-l1': kathakChakkarL1StageProps(),
  'kathak-chakkar-l2': kathakChakkarL2StageProps(),
  'kathak-chakkar-l3': kathakChakkarL3StageProps(),
  'mango-season-l1': mangoSeasonL1StageProps(),
  'mango-season-l2': mangoSeasonL2StageProps(),
  'mango-season-l3': mangoSeasonL3StageProps(),
  'monsoon-lane-l1': monsoonLaneL1StageProps(),
  'monsoon-lane-l2': monsoonLaneL2StageProps(),
  'monsoon-lane-l3': monsoonLaneL3StageProps(),
  'shikara-dal-lake-l1': shikaraDalLakeL1StageProps(),
  'shikara-dal-lake-l2': shikaraDalLakeL2StageProps(),
  'shikara-dal-lake-l3': shikaraDalLakeL3StageProps(),
  'tea-garden-darjeeling-l1': teaGardenDarjeelingL1StageProps(),
  'tea-garden-darjeeling-l2': teaGardenDarjeelingL2StageProps(),
  'tea-garden-darjeeling-l3': teaGardenDarjeelingL3StageProps(),
  'boulders-hampi-l1': bouldersHampiL1StageProps(),
});

/** The prop layer for a clip id, or null. */
export function propsFor(clipId: string): StagePropsFactory | null {
  return PROPS[clipId] ?? null;
}
