'use client';

/**
 * GameLayer — Shikara on Dal Lake · Level 2 (Open Lake): three stretches of
 * open water in the wind, paddled from a chair with both feet lifted off the
 * floor, so only the seat holds the player up. The camera, calibration,
 * countdown, painted lake and finish are the shared Shikara game layer; this
 * hands it Level 2's script and engine.
 */

import React from 'react';
import { createActivityEngine } from '@/games/shikara-dal-lake-l2/activity';
import { ShikaraGameLayer, type GameLayerProps, type ShikaraLevelSpec } from '@/components/games/shared/shikara-game-layer';
import { LEVEL2_SCRIPT } from '@/lib/shikara/shikara-round';

export type { GameLayerProps };

const SPEC: ShikaraLevelSpec = {
  gameId: 'shikara-dal-lake-l2',
  gameName: 'Shikara on Dal Lake · Level 2',
  script: LEVEL2_SCRIPT,
  createActivityEngine,
};

export function GameLayer(props: GameLayerProps) {
  return <ShikaraGameLayer spec={SPEC} {...props} />;
}
