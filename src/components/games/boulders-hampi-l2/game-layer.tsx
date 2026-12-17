'use client';

/**
 * GameLayer — Boulders of Hampi · Level 2 (The Boulder Field): ten crossings
 * between two boulders with a gap of air between them, the same distance as
 * the River Bank, each now a small leap with both feet briefly in the air,
 * landing on one foot and holding still for three seconds. The camera, the
 * camera check, the countdown, the painted boulder field and the finish are
 * the shared Boulders of Hampi game layer; this hands it Level 2's script and
 * engine.
 */

import React from 'react';
import { createActivityEngine, SCRIPT } from '@/games/boulders-hampi-l2/activity';
import { HampiGameLayer, type GameLayerProps, type HampiLevelSpec } from '@/components/games/shared/hampi-game-layer';

export type { GameLayerProps };

const SPEC: HampiLevelSpec = {
  gameId: 'boulders-hampi-l2',
  gameName: 'Boulders of Hampi · Level 2',
  script: SCRIPT,
  createActivityEngine,
};

export function GameLayer(props: GameLayerProps) {
  return <HampiGameLayer spec={SPEC} {...props} />;
}
