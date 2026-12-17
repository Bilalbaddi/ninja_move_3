/**
 * Mango Season Level 2's game elements, The Heavy Bough: Level 1's layer
 * (`mango-season-l1-props.ts`: the glowing mango, the ring of stillness, the
 * golden mango, the bamboo gauge, the basket, Grandfather, the captions) on
 * Level 2's five-mango timeline (`clips/mango-season-l2.ts`) with Level 2's
 * own story and ending cards (`LEVEL2_SCRIPT`), plus the heavy bough's
 * monkeys: the macaque creeping along the bough a little closer with every
 * mango, jumping back from each golden landing, and the troop gathering on
 * the wall.
 */

import type { StagePropsFactory } from '../stage-props';
import { MANGO_L2_TIMELINE } from '../clips/mango-season-l2';
import { mangoSeasonStageProps } from './mango-season-l1-props';
import { LEVEL2_SCRIPT } from '@/lib/mango-season/mango-round';

export function mangoSeasonL2StageProps(): StagePropsFactory {
  return mangoSeasonStageProps({ timeline: MANGO_L2_TIMELINE, script: LEVEL2_SCRIPT, bough: true });
}
