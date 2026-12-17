'use client';

/**
 * GameLayer — Four-Stage Balance · Level 1 (Lesson on the Sand): feet side by
 * side for ten beats of the drum, then one foot half forward for ten more.
 * The camera, the camera check, the painted Pushkar fair and the finish are
 * the shared Four-Stage game layer; this hands it Level 1's script and engine.
 */

import React from 'react';
import { createActivityEngine, SCRIPT } from '@/games/four-stage-balance-l1/activity';
import type { RawGameData } from '@/games/four-stage-balance-l1/types';
import { FourStageGameLayer, type FsbLevelSpec, type GameLayerProps } from '@/components/games/shared/four-stage-game-layer';

export type { GameLayerProps };

const SPEC: FsbLevelSpec<RawGameData> = {
  gameId: 'four-stage-balance-l1',
  gameName: 'Four-Stage Balance · Level 1',
  levelNumber: 1,
  levelName: 'Lesson on the Sand',
  story: {
    title: 'The Rope Walkers of Pushkar',
    line: 'Two stances on the sand: feet side by side, then one foot half forward, ten drum beats each.',
  },
  script: SCRIPT,
  createActivityEngine,
  rawScore: raw => raw.baseScore,
  next: {
    done: 'You held both stances for 10 s. Next, try the heel-to-toe stance up on the low rope in Level 2.',
    notDone: 'The sand will be here tomorrow. Stand close to the wall, and try again when you are ready.',
  },
};

export function GameLayer(props: GameLayerProps) {
  return <FourStageGameLayer spec={SPEC} {...props} />;
}
