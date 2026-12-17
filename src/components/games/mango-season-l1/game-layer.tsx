'use client';

/**
 * GameLayer — Mango Season · Level 1 (Low Branches): three mangoes in the
 * late-afternoon orchard. The camera, calibration, countdown and finish are
 * the shared Mango Season game layer; this hands it Level 1's script, engine
 * and scene.
 */

import React from 'react';
import { createActivityEngine } from '@/games/mango-season-l1/activity';
import MangoOrchard from '@/components/games/shared/mango-orchard';
import { MangoGameLayer, type GameLayerProps, type MangoLevelSpec } from '@/components/games/shared/mango-game-layer';
import { LEVEL1_SCRIPT } from '@/lib/mango-season/mango-round';

export type { GameLayerProps };

const SPEC: MangoLevelSpec = {
  gameId: 'mango-season-l1',
  gameName: 'Mango Season · Level 1',
  script: LEVEL1_SCRIPT,
  createActivityEngine,
  Scene: MangoOrchard,
  scene: 'low-branches',
};

export function GameLayer(props: GameLayerProps) {
  return <MangoGameLayer spec={SPEC} {...props} />;
}
