'use client';

/**
 * GameLayer — Shikara on Dal Lake · Level 1 (Quiet Canals): three stretches
 * of calm backwater at first light, paddled from a chair with both feet flat
 * on the floor. The camera, calibration, countdown, painted lake and finish
 * are the shared Shikara game layer; this hands it Level 1's script and
 * engine.
 */

import React from 'react';
import { createActivityEngine } from '@/games/shikara-dal-lake-l1/activity';
import { ShikaraGameLayer, type GameLayerProps, type ShikaraLevelSpec } from '@/components/games/shared/shikara-game-layer';
import { LEVEL1_SCRIPT } from '@/lib/shikara/shikara-round';

export type { GameLayerProps };

const SPEC: ShikaraLevelSpec = {
  gameId: 'shikara-dal-lake-l1',
  gameName: 'Shikara on Dal Lake · Level 1',
  script: LEVEL1_SCRIPT,
  createActivityEngine,
};

export function GameLayer(props: GameLayerProps) {
  return <ShikaraGameLayer spec={SPEC} {...props} />;
}
