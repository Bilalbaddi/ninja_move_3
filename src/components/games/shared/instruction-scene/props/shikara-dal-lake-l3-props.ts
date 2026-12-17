/**
 * shikara-dal-lake-l3-props — Level 3 (Floating Market)'s game elements:
 * Level 1's layer (`shikara-dal-lake-l1-props.ts`: the paddle, the arrow, the
 * things that float up, the kingfisher, the plate) on Level 3's own beats
 * (`clips/shikara-dal-lake-l3.ts`), plus the story's new part: the market is
 * crowded, so she rises off her seat to see over the other boats. There is no
 * chair; she sinks into a sitting position in the air for each stretch. The
 * sit card marks the hips sinking toward knee height (the engine's own read),
 * and the ring at the chest fills only once the paddle is held and the hips
 * are low, as the game's ready stage waits for both. Standing, she keeps the
 * paddle at her chest, so it never lies in her lap.
 */

import {
  SHIKARA_L3_CHAPTERS, SHIKARA_L3_CUES, SHIKARA_L3_MOMENTS, SHIKARA_L3_STRETCHES, sitLowAt,
} from '../clips/shikara-dal-lake-l3';
import type { StagePropsFactory } from '../stage-props';
import { shikaraStageProps, type ShikaraPropsSpec } from './shikara-dal-lake-l1-props';

const M = SHIKARA_L3_MOMENTS;
const [, S2] = SHIKARA_L3_STRETCHES;

/** The card (chapter) that shows the sink into the sit. */
const CARD_SIT = 1;

export const SHIKARA_L3_PROPS_SPEC: ShikaraPropsSpec = {
  cues: SHIKARA_L3_CUES,
  stretches: SHIKARA_L3_STRETCHES,
  chapters: SHIKARA_L3_CHAPTERS,
  rings: [
    { from: M.intro.sinkTo, fillFrom: M.intro.ringFrom, to: M.intro.go },
    { from: M.ready2.sinkTo, fillFrom: M.ready2.ringFrom, to: S2.start },
  ],
  rises: [],
  lowers: [],
  kingfisherAt: M.kingfisherAt,
  kingfisherUntil: [S2.start, Number.POSITIVE_INFINITY],
  ready2From: M.ready2.sinkFrom,
  cut3: M.cut3,
  cardTall: null,
  plateText: { ending: 'Floating Market', ready: 'Paddle at chest, sit low', stretch: 'Stay low, follow the arrow', rest: 'Stand tall and breathe', endingSub: 'Sunrise over the market' },
  sit: { lowAt: sitLowAt, cardSit: CARD_SIT },
  // Measured on the held sit (the pose check): her shoulders are lower and further forward than on the chair.
  shoulderY: 0.98,
};

export function shikaraDalLakeL3StageProps(): StagePropsFactory {
  return shikaraStageProps(SHIKARA_L3_PROPS_SPEC);
}
