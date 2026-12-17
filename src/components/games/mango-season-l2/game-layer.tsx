'use client';

/**
 * GameLayer — Mango Season · Level 2 (The Heavy Bough): five mangoes from
 * the best branch in the orchard, in the morning, with the monkey troop
 * watching. The camera, calibration, countdown and finish are the shared
 * Mango Season game layer; this hands it Level 2's script, engine and scene.
 */

import React from 'react';
import { createActivityEngine } from '@/games/mango-season-l2/activity';
import MangoHeavyBough from '@/components/games/shared/mango-heavy-bough';
import { MangoGameLayer, type GameLayerProps, type MangoLevelSpec } from '@/components/games/shared/mango-game-layer';
import { LEVEL2_SCRIPT } from '@/lib/mango-season/mango-round';

export type { GameLayerProps };

const SPEC: MangoLevelSpec = {
  gameId: 'mango-season-l2',
  gameName: 'Mango Season · Level 2',
  script: LEVEL2_SCRIPT,
  createActivityEngine,
  Scene: MangoHeavyBough,
  scene: 'heavy-bough',
};

export function GameLayer(props: GameLayerProps) {
  return <MangoGameLayer spec={SPEC} {...props} />;
}
