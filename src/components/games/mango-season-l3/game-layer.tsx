'use client';

/**
 * GameLayer — Mango Season · Level 3 (Before the Rain): eight mangoes, the
 * last of the season, with the monsoon rolling in from the sea. The camera,
 * calibration, countdown and finish are the shared Mango Season game layer;
 * this hands it Level 3's script, engine and scene.
 */

import React from 'react';
import { createActivityEngine } from '@/games/mango-season-l3/activity';
import MangoBeforeRain from '@/components/games/shared/mango-before-rain';
import { MangoGameLayer, type GameLayerProps, type MangoLevelSpec } from '@/components/games/shared/mango-game-layer';
import { LEVEL3_SCRIPT } from '@/lib/mango-season/mango-round';

export type { GameLayerProps };

const SPEC: MangoLevelSpec = {
  gameId: 'mango-season-l3',
  gameName: 'Mango Season · Level 3',
  script: LEVEL3_SCRIPT,
  createActivityEngine,
  Scene: MangoBeforeRain,
  scene: 'before-rain',
};

export function GameLayer(props: GameLayerProps) {
  return <MangoGameLayer spec={SPEC} {...props} />;
}
