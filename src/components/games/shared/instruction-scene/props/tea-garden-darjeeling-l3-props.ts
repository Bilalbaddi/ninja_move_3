/**
 * Tea Garden of Darjeeling Level 3's props: Level 1's (`tea-garden-darjeeling-l1-props.ts`)
 * on Level 3's timeline. The sprigs where her fingertips close, the sprig in
 * her fingers and the toss, the doko basket on her back (riding with her hips
 * over the standing foot, now through the turn too), its straps, the ring
 * round her feet (pulsing gold on the "lift the far foot" card) and the basket
 * tally.
 *
 * As on the terrace, "Two leaves and a bud" glow brighter while she is steady
 * on one leg (`TeaPluckBeat.oneLeg`); on the ridge that window runs on until
 * the leaves are in the basket and the foot starts down.
 */

import type { StagePropsFactory } from '../stage-props';
import { TEA_L3_MOMENTS, TEA_L3_PLUCKS, teaL3BasketAt } from '../clips/tea-garden-darjeeling-l3';
import { teaGardenDarjeelingL1StageProps } from './tea-garden-darjeeling-l1-props';

export function teaGardenDarjeelingL3StageProps(): StagePropsFactory {
  return teaGardenDarjeelingL1StageProps({
    plucks: TEA_L3_PLUCKS, intro: TEA_L3_MOMENTS.intro, basketAt: teaL3BasketAt, feetCard: 1,
  });
}
