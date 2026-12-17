'use client';

/**
 * GameLayer — Tea Garden of Darjeeling · Level 3 (The Ridge): ten plucks at
 * the very top of the garden, on a ledge wide enough for one foot, the
 * valleys full of cloud on both sides. For each pluck the foot farther from
 * the leaves lifts and stays up through the pluck, the turn and the basket;
 * it comes down only to face the front. The camera, calibration, countdown,
 * painted garden and finish are the shared Tea Garden game layer; this hands
 * it Level 3's script and engine.
 */

import React from 'react';
import { createActivityEngine } from '@/games/tea-garden-darjeeling-l3/activity';
import { TeaGameLayer, type GameLayerProps, type TeaLevelSpec } from '@/components/games/shared/tea-game-layer';
import { LEVEL3_SCRIPT } from '@/lib/tea-garden/tea-round';

export type { GameLayerProps };

const SPEC: TeaLevelSpec = {
  gameId: 'tea-garden-darjeeling-l3',
  gameName: 'Tea Garden of Darjeeling · Level 3',
  script: LEVEL3_SCRIPT,
  createActivityEngine,
};

export function GameLayer(props: GameLayerProps) {
  return <TeaGameLayer spec={SPEC} {...props} />;
}
