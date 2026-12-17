'use client';

/**
 * GameLayer — Monsoon Lane · Level 1 (First Showers): two minutes of marching
 * on the spot in the first rain of the Mumbai monsoon, each knee lifted over
 * a water line a quarter of the way from the kneecap to the hip. The camera,
 * calibration, countdown and finish are the shared Monsoon Lane game layer;
 * this hands it Level 1's script, engine and scene.
 */

import React from 'react';
import { createActivityEngine } from '@/games/monsoon-lane-l1/activity';
import MonsoonLane from '@/components/games/shared/monsoon-lane-scene';
import {
  MARCH_CALIBRATION, MonsoonGameLayer, marchRawScore, type GameLayerProps, type MonsoonLevelSpec,
} from '@/components/games/shared/monsoon-game-layer';
import { MARCH_LEVEL1_SCRIPT } from '@/lib/monsoon-lane/monsoon-march-round';
import { createMarchPerformer } from '@/lib/monsoon-lane/monsoon-march-body';

export type { GameLayerProps };

const SPEC: MonsoonLevelSpec = {
  gameId: 'monsoon-lane-l1',
  gameName: 'Monsoon Lane · Level 1',
  script: MARCH_LEVEL1_SCRIPT,
  total: Math.round(MARCH_LEVEL1_SCRIPT.marchMs / MARCH_LEVEL1_SCRIPT.stretchMs),
  createActivityEngine,
  Scene: MonsoonLane,
  scene: 'first-showers',
  createDemoPerformer: () => createMarchPerformer(),
  rawScore: marchRawScore,
  calibration: MARCH_CALIBRATION,
};

export function GameLayer(props: GameLayerProps) {
  return <MonsoonGameLayer spec={SPEC} {...props} />;
}
