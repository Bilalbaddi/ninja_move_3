/**
 * Mango Season Level 3's game elements, Before the Rain: Level 1's layer
 * (`mango-season-l1-props.ts`: the glowing mango, the ring of stillness, the
 * golden mango, the bamboo gauge, the basket, Grandfather, the captions) on
 * Level 3's eight-mango timeline (`clips/mango-season-l3.ts`) with Level 3's
 * own story and ending cards (`LEVEL3_SCRIPT`), plus the storm: the monsoon
 * bank rolling in a step with every mango off the tree, the mangoes left on
 * the tree, the wind, and at the end the rain and Grandfather's umbrella.
 */

import type { StagePropsFactory } from '../stage-props';
import { MANGO_L3_TIMELINE } from '../clips/mango-season-l3';
import { mangoSeasonStageProps } from './mango-season-l1-props';
import { LEVEL3_SCRIPT } from '@/lib/mango-season/mango-round';

export function mangoSeasonL3StageProps(): StagePropsFactory {
  return mangoSeasonStageProps({ timeline: MANGO_L3_TIMELINE, script: LEVEL3_SCRIPT, storm: true });
}
