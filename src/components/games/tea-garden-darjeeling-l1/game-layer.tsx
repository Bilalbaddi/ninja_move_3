'use client';

/**
 * GameLayer — Tea Garden of Darjeeling · Level 1 (Lower Slope): ten plucks
 * on the gentle ground near the path, both feet down and together. The
 * camera, calibration, countdown, painted garden and finish are the shared
 * Tea Garden game layer; this hands it Level 1's script and engine.
 */

import React from 'react';
import { createActivityEngine } from '@/games/tea-garden-darjeeling-l1/activity';
import { TeaGameLayer, type GameLayerProps, type TeaLevelSpec } from '@/components/games/shared/tea-game-layer';
import { LEVEL1_SCRIPT } from '@/lib/tea-garden/tea-round';

export type { GameLayerProps };

const SPEC: TeaLevelSpec = {
  gameId: 'tea-garden-darjeeling-l1',
  gameName: 'Tea Garden of Darjeeling · Level 1',
  script: LEVEL1_SCRIPT,
  createActivityEngine,
};

export function GameLayer(props: GameLayerProps) {
  return <TeaGameLayer spec={SPEC} {...props} />;
}
