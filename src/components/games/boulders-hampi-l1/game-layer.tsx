'use client';

/**
 * GameLayer — Boulders of Hampi · Level 1 (The River Bank): ten crossings
 * between two flat rocks close together at the water's edge, a wide sideways
 * step onto one leg each time, the landing held still for three seconds. The
 * camera, the camera check, the countdown, the painted river bank and the
 * finish are the shared Boulders of Hampi game layer; this hands it Level 1's
 * script and engine.
 */

import React from 'react';
import { createActivityEngine, SCRIPT } from '@/games/boulders-hampi-l1/activity';
import { HampiGameLayer, type GameLayerProps, type HampiLevelSpec } from '@/components/games/shared/hampi-game-layer';

export type { GameLayerProps };

const SPEC: HampiLevelSpec = {
  gameId: 'boulders-hampi-l1',
  gameName: 'Boulders of Hampi · Level 1',
  script: SCRIPT,
  createActivityEngine,
};

export function GameLayer(props: GameLayerProps) {
  return <HampiGameLayer spec={SPEC} {...props} />;
}
