/**
 * Tea Garden of Darjeeling Level 2's props: Level 1's (`tea-garden-darjeeling-l1-props.ts`)
 * on Level 2's timeline. The sprigs where her fingertips close, the sprig in
 * her fingers and the toss, the doko basket on her back (riding with her hips
 * as they move over the standing foot), its straps, the ring round her feet
 * (pulsing gold on the "lift the far foot" card) and the basket tally.
 *
 * What is new on the terrace is the brief's marker: "Two leaves and a bud"
 * glow brighter while she is steady on one leg (`TeaPluckBeat.oneLeg`), from
 * the far foot coming up until it starts down after the pluck.
 */

import type { StagePropsFactory } from '../stage-props';
import { TEA_L2_MOMENTS, TEA_L2_PLUCKS, teaL2BasketAt } from '../clips/tea-garden-darjeeling-l2';
import { teaGardenDarjeelingL1StageProps } from './tea-garden-darjeeling-l1-props';

export function teaGardenDarjeelingL2StageProps(): StagePropsFactory {
  return teaGardenDarjeelingL1StageProps({
    plucks: TEA_L2_PLUCKS, intro: TEA_L2_MOMENTS.intro, basketAt: teaL2BasketAt, feetCard: 1,
  });
}
