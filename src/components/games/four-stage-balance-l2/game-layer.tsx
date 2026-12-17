'use client';

/**
 * GameLayer — Four-Stage Balance · Level 2 (Up on the Low Rope): all four
 * stances of the 4-Stage Balance Test, ten beats of the drum each, each
 * opening only when the last was held. The first two on the sand, as in
 * Level 1; then up to the low rope, which appears under the feet, for heel to
 * toe and one leg. A crowd gathers to watch, one group more with every stance
 * held, and an apprentice who holds all four is garlanded. The camera, the
 * camera check, the painted Pushkar fair and the finish are the shared
 * Four-Stage game layer; this hands it Level 2's script, engine and scene.
 */

import React from 'react';
import { createActivityEngine, SCRIPT } from '@/games/four-stage-balance-l2/activity';
import type { RawGameData } from '@/games/four-stage-balance-l2/types';
import { FourStageGameLayer, type FsbLevelSpec, type GameLayerProps } from '@/components/games/shared/four-stage-game-layer';

export type { GameLayerProps };

export const LEVEL2_SPEC: FsbLevelSpec<RawGameData> = {
  gameId: 'four-stage-balance-l2',
  gameName: 'Four-Stage Balance · Level 2',
  levelNumber: 2,
  levelName: 'Up on the Low Rope',
  story: {
    title: 'The Rope Walkers of Pushkar',
    line: 'Four stances, each harder than the last: side by side, half forward, heel to toe, then one leg.',
  },
  script: SCRIPT,
  createActivityEngine,
  rawScore: raw => raw.baseScore,
  next: {
    done: 'All four stances held for 10 s. Next, the night show on the high rope in Level 3: heel to toe, arms crossed, for thirty beats.',
    notDone: 'The rope will be here tomorrow. Keep the wall close, and try again when you are ready.',
  },
  scene: {
    crowd: true,
    lowRopeFrom: 'heelToToe',
    chapters: {
      heelToToe: { script: 'नीची रस्सी', title: 'Up on the low rope', line: 'Heel to toe, as if standing on a line.' },
      oneLeg: { script: 'एक पैर', title: 'One leg, like the master', line: 'Lift one foot, and hold ten beats on the other.' },
    },
    reward: 'garland',
  },
};

export function GameLayer(props: GameLayerProps) {
  return <FourStageGameLayer spec={LEVEL2_SPEC} {...props} />;
}
