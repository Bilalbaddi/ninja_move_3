'use client';

/**
 * GameLayer — Tea Garden of Darjeeling · Level 2 (Steep Terrace): ten plucks
 * high on a steep terrace where the ground falls away on one side, each one
 * made standing on the leg nearest the leaves with the other foot lifted,
 * then both feet down for the turn and the basket. The camera, calibration,
 * countdown, painted garden and finish are the shared Tea Garden game layer;
 * this hands it Level 2's script and engine.
 */

import React from 'react';
import { createActivityEngine } from '@/games/tea-garden-darjeeling-l2/activity';
import { TeaGameLayer, type GameLayerProps, type TeaLevelSpec } from '@/components/games/shared/tea-game-layer';
import { LEVEL2_SCRIPT } from '@/lib/tea-garden/tea-round';

export type { GameLayerProps };

const SPEC: TeaLevelSpec = {
  gameId: 'tea-garden-darjeeling-l2',
  gameName: 'Tea Garden of Darjeeling · Level 2',
  script: LEVEL2_SCRIPT,
  createActivityEngine,
};

export function GameLayer(props: GameLayerProps) {
  return <TeaGameLayer spec={SPEC} {...props} />;
}
