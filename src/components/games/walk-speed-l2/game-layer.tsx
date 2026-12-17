'use client';

/**
 * GameLayer — Walk Speed · Level 2 (The Lamp Lighter's Walk): the usual-pace
 * walk (the 4-metre walk shortened to 2 m for a room at home), timed between the two lamp posts, twice; the faster walk
 * counts. The camera, the two-line camera check and the evening on the ghats
 * are the shared Walk Speed game layer; this hands it Level 2's script and
 * engine, and dresses the ghat for the aarti: the sun just gone, the priest
 * at the start of the path, and the flame he hands the walker to carry.
 */

import React from 'react';
import { createActivityEngine, SCRIPT } from '@/games/walk-speed-l2/activity';
import type { RawGameData } from '@/games/walk-speed-l2/types';
import { WalkGameLayer, type GameLayerProps, type WalkLevelSpec } from '@/components/games/shared/walk-game-layer';

export type { GameLayerProps };

const SPEC: WalkLevelSpec<RawGameData> = {
  gameId: 'walk-speed-l2',
  gameName: 'Walk Speed · Level 2',
  script: SCRIPT,
  createActivityEngine,
  rawScore: raw => raw.conditionedScore ?? 0,
  scene: {
    mood: 'aarti',
    priest: true,
    taper: true,
    steps: ['Your height', 'Camera check', 'First walk', 'Second walk'],
    badge: 'BEST OF 2',
    story: {
      title: "The Lamp Lighter's Walk",
      line: 'The priest hands you a burning taper. Walk the way you walk every day; the river remembers your better walk.',
    },
  },
};

export function GameLayer(props: GameLayerProps) {
  return <WalkGameLayer spec={SPEC} {...props} />;
}
