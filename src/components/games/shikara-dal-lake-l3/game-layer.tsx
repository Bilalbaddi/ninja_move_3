'use client';

/**
 * GameLayer — Shikara on Dal Lake · Level 3 (Floating Market): three stretches
 * through the floating market before sunrise, paddled with no chair, holding a
 * sitting position in the air. The camera, calibration (taken standing),
 * countdown, painted market and finish are the shared Shikara game layer; this
 * hands it Level 3's script and engine.
 */

import React from 'react';
import { createActivityEngine } from '@/games/shikara-dal-lake-l3/activity';
import { ShikaraGameLayer, type GameLayerProps, type ShikaraLevelSpec } from '@/components/games/shared/shikara-game-layer';
import { LEVEL3_SCRIPT } from '@/lib/shikara/shikara-round';

export type { GameLayerProps };

const SPEC: ShikaraLevelSpec = {
  gameId: 'shikara-dal-lake-l3',
  gameName: 'Shikara on Dal Lake · Level 3',
  script: LEVEL3_SCRIPT,
  createActivityEngine,
};

export function GameLayer(props: GameLayerProps) {
  return <ShikaraGameLayer spec={SPEC} {...props} />;
}
