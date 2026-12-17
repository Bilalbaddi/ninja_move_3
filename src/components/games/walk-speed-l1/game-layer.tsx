'use client';

/**
 * GameLayer — Walk Speed · Level 1 (First Look at the Ghat): one practice
 * walk along the river path at the everyday pace. The camera, the two-line
 * camera check, the painted evening on the ghats and the finish are the shared
 * Walk Speed game layer; this hands it Level 1's script and engine.
 */

import React from 'react';
import { createActivityEngine, SCRIPT } from '@/games/walk-speed-l1/activity';
import type { RawGameData } from '@/games/walk-speed-l1/types';
import { WalkGameLayer, type GameLayerProps, type WalkLevelSpec } from '@/components/games/shared/walk-game-layer';

export type { GameLayerProps };

const SPEC: WalkLevelSpec<RawGameData> = {
  gameId: 'walk-speed-l1',
  gameName: 'Walk Speed · Level 1',
  script: SCRIPT,
  createActivityEngine,
  // Practice: recorded, not scored.
  rawScore: () => 0,
};

export function GameLayer(props: GameLayerProps) {
  return <WalkGameLayer spec={SPEC} {...props} />;
}
