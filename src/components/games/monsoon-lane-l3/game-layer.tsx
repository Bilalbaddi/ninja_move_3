'use client';

/**
 * GameLayer — Monsoon Lane · Level 3 (High Tide): two minutes of marching on
 * the spot at high tide on a moonlit night by the sea, each knee lifted over
 * Level 2's water line (halfway from the kneecap to the hip). Four times a
 * scooter's wave rolls down the lane, and one knee is held up for three
 * seconds while it passes. The camera, calibration, countdown and finish are
 * the shared Monsoon Lane game layer; this hands it Level 3's script, engine
 * and scene.
 */

import React from 'react';
import { createActivityEngine } from '@/games/monsoon-lane-l3/activity';
import MonsoonHighTide from '@/components/games/shared/monsoon-high-tide';
import {
  MARCH_CALIBRATION, MonsoonGameLayer, marchRawScore, type GameLayerProps, type MonsoonLevelSpec,
} from '@/components/games/shared/monsoon-game-layer';
import { MARCH_LEVEL3_SCRIPT } from '@/lib/monsoon-lane/monsoon-march-round';
import { createMarchPerformer } from '@/lib/monsoon-lane/monsoon-march-body';

export type { GameLayerProps };

/** The development performer's knees: well over the halfway line. */
const DEMO_KNEE_FRAC = 0.7;

const SPEC: MonsoonLevelSpec = {
  gameId: 'monsoon-lane-l3',
  gameName: 'Monsoon Lane · Level 3',
  script: MARCH_LEVEL3_SCRIPT,
  total: Math.round(MARCH_LEVEL3_SCRIPT.marchMs / MARCH_LEVEL3_SCRIPT.stretchMs),
  createActivityEngine,
  Scene: MonsoonHighTide,
  scene: 'high-tide',
  createDemoPerformer: () => createMarchPerformer({ kneeFrac: DEMO_KNEE_FRAC }),
  rawScore: marchRawScore,
  calibration: MARCH_CALIBRATION,
};

export function GameLayer(props: GameLayerProps) {
  return <MonsoonGameLayer spec={SPEC} {...props} />;
}
