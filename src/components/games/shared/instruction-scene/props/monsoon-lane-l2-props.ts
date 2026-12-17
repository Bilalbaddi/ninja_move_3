/**
 * Monsoon Lane Level 2's game elements, the Flooded Lane: Level 1's layer
 * (`monsoon-lane-l1-props.ts`: the steps, the path for each foot, the ankle
 * lights, the ring of stillness, the walk arrow, the dry wash, the paper boats,
 * the street lights and home) in the game's flood look, on Level 2's
 * knee-high timeline (`clips/monsoon-lane-l2.ts`): the floodwater round her
 * feet, stepping stones, the pothole hidden in the flood, and the striped
 * barrier on two traffic cones at the height the game draws it. An ankle is
 * over it (gold) at CLEAR_FRAC x `LEVEL2_SCRIPT.barLL`.
 */

import type { StagePropsFactory } from '../stage-props';
import { MONSOON_L2_BAR, MONSOON_L2_TIMELINE } from '../clips/monsoon-lane-l2';
import { monsoonLaneStageProps } from './monsoon-lane-l1-props';
import { CROSS } from '@/lib/monsoon-lane/monsoon-cross';
import { LEVEL2_SCRIPT } from '@/lib/monsoon-lane/monsoon-round';

export function monsoonLaneL2StageProps(): StagePropsFactory {
  return monsoonLaneStageProps({
    timeline: MONSOON_L2_TIMELINE,
    look: 'flood',
    barrier: MONSOON_L2_BAR,
    clearLL: CROSS.CLEAR_FRAC * LEVEL2_SCRIPT.barLL,
  });
}
