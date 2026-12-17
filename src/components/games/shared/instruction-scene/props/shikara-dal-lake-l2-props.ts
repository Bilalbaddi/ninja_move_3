/**
 * shikara-dal-lake-l2-props — Level 2 (Open Lake)'s game elements: Level 1's
 * layer (`shikara-dal-lake-l1-props.ts`: the paddle, the arrow, the things
 * that float up, the kingfisher, the plate) on Level 2's own beats
 * (`clips/shikara-dal-lake-l2.ts`), plus the story's new part: the wind slops
 * water over the gunwale into the foot well, so she lifts both feet a hand's
 * width off the floor to keep them dry. The feet card marks that hand's width,
 * and the ring at the chest fills only once the paddle is held and both feet
 * are up, as the game's ready stage waits for both.
 */

import {
  SHIKARA_L2_CHAPTERS, SHIKARA_L2_CUES, SHIKARA_L2_MOMENTS, SHIKARA_L2_STRETCHES, feetUpAt,
} from '../clips/shikara-dal-lake-l2';
import type { StagePropsFactory } from '../stage-props';
import { shikaraStageProps, type ShikaraPropsSpec } from './shikara-dal-lake-l1-props';

const M = SHIKARA_L2_MOMENTS;
const [S1, S2, S3] = SHIKARA_L2_STRETCHES;

/** The card (chapter) that shows the feet lifting. */
const CARD_FEET = 1;

export const SHIKARA_L2_PROPS_SPEC: ShikaraPropsSpec = {
  cues: SHIKARA_L2_CUES,
  stretches: SHIKARA_L2_STRETCHES,
  chapters: SHIKARA_L2_CHAPTERS,
  rings: [
    { from: M.intro.liftTo, fillFrom: M.intro.ringFrom, to: M.intro.go },
    { from: M.ready2.liftTo, fillFrom: M.ready2.ringFrom, to: S2.start },
  ],
  rises: [[M.intro.riseFrom, M.intro.gripFrom], [M.ready2.riseFrom, M.ready2.gripFrom]],
  lowers: [[M.rest1.lowerFrom, M.rest1.lapAt], [M.end3.lowerFrom, M.end3.lapAt]],
  kingfisherAt: M.kingfisherAt,
  kingfisherUntil: [S2.start, Number.POSITIVE_INFINITY],
  ready2From: M.ready2.riseFrom,
  cut3: M.cut3,
  cardTall: null,
  plateText: { ending: 'Open Lake', ready: 'Paddle at chest, feet up', stretch: 'Feet up, follow the arrow', rest: 'Feet down, hands in lap', endingSub: 'Rainbow over the spray' },
  feet: {
    upAt: feetUpAt,
    cardFeet: CARD_FEET,
    // The first wave just before she lifts her feet; then one now and then while she paddles, her feet clear of it.
    splashes: [
      M.intro.splash, S1.cues[1].home + 300, S1.cues[3].home + 300, M.ready2.liftFrom - 600,
      S2.cues[0].home + 300, S3.cues[0].home + 300,
    ],
    wellFrom: M.intro.splash + 350,
  },
};

export function shikaraDalLakeL2StageProps(): StagePropsFactory {
  return shikaraStageProps(SHIKARA_L2_PROPS_SPEC);
}
