/**
 * Monsoon Lane Level 3's game elements, High Tide: Level 1's layer
 * (`monsoon-lane-l1-props.ts`: the steps, the path for each foot, the ankle
 * lights, the ring of stillness, the dry wash, the paper boats, the street
 * lights and home) in the game's tide look, on Level 3's timeline
 * (`clips/monsoon-lane-l3.ts`): the seawater round her feet, the stepping
 * stones awash, the open manhole welling up, the bamboo pole on its two blue
 * drums at the knee-high bar the game draws, and the wait: the lift cue, the
 * ring round the lifted ankle that fills over the three seconds, the surge
 * under it, and the room's scooter and wave. An ankle is over the bar (gold)
 * at CLEAR_FRAC x `LEVEL3_SCRIPT.barLL`.
 */

import type { StagePropsFactory } from '../stage-props';
import { MONSOON_L3_BAR, MONSOON_L3_TIMELINE } from '../clips/monsoon-lane-l3';
import { monsoonLaneStageProps } from './monsoon-lane-l1-props';
import { CROSS } from '@/lib/monsoon-lane/monsoon-cross';
import { LEVEL3_SCRIPT } from '@/lib/monsoon-lane/monsoon-round';

/** The tide's drums: the game's are 0.11 LL across (`drawDrum`), a little slimmer here so the solved step clears them. */
export const MONSOON_L3_DRUM_R = 0.036;

export function monsoonLaneL3StageProps(): StagePropsFactory {
  return monsoonLaneStageProps({
    timeline: MONSOON_L3_TIMELINE,
    look: 'tide',
    barrier: { ...MONSOON_L3_BAR, drumR: MONSOON_L3_DRUM_R },
    clearLL: CROSS.CLEAR_FRAC * LEVEL3_SCRIPT.barLL,
  });
}
