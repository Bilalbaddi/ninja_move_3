'use client';

/**
 * GameLayer — Monsoon Lane · Level 2 (Flooded Lane): two minutes of marching
 * on the spot through a flooded Mumbai lane at night, each knee lifted over a
 * water line halfway from the kneecap to the hip (the clinic step-test
 * height). The camera, calibration, countdown and finish are the shared
 * Monsoon Lane game layer; this hands it Level 2's script, engine and scene.
 */

import React from 'react';
import { createActivityEngine } from '@/games/monsoon-lane-l2/activity';
import MonsoonFloodedLane from '@/components/games/shared/monsoon-flooded-lane';
import {
  MARCH_CALIBRATION, MonsoonGameLayer, marchRawScore, type GameLayerProps, type MonsoonLevelSpec,
} from '@/components/games/shared/monsoon-game-layer';
import { MARCH_LEVEL2_SCRIPT } from '@/lib/monsoon-lane/monsoon-march-round';
import { createMarchPerformer } from '@/lib/monsoon-lane/monsoon-march-body';

export type { GameLayerProps };

/** The development performer's knees: well over the halfway line. */
const DEMO_KNEE_FRAC = 0.7;

const SPEC: MonsoonLevelSpec = {
  gameId: 'monsoon-lane-l2',
  gameName: 'Monsoon Lane · Level 2',
  script: MARCH_LEVEL2_SCRIPT,
  total: Math.round(MARCH_LEVEL2_SCRIPT.marchMs / MARCH_LEVEL2_SCRIPT.stretchMs),
  createActivityEngine,
  Scene: MonsoonFloodedLane,
  scene: 'flooded-lane',
  createDemoPerformer: () => createMarchPerformer({ kneeFrac: DEMO_KNEE_FRAC }),
  rawScore: marchRawScore,
  calibration: MARCH_CALIBRATION,
};

export function GameLayer(props: GameLayerProps) {
  return <MonsoonGameLayer spec={SPEC} {...props} />;
}
