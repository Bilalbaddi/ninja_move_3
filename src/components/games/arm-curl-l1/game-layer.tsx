'use client';

/**
 * GameLayer — Arm Curl · Level 1 (Learning the Pour): thirty seconds of
 * practice curls with an empty hand at Raman Chettan's chai stall, before the
 * first train. The camera, the side-on camera check, the painted stall and
 * the finish are the shared Arm Curl game layer; this hands it Level 1's
 * script and engine.
 */

import React from 'react';
import { createActivityEngine, SCRIPT } from '@/games/arm-curl-l1/activity';
import type { RawGameData } from '@/games/arm-curl-l1/types';
import { ChaiGameLayer, type CurlLevelSpec, type GameLayerProps } from '@/components/games/shared/chai-game-layer';

export type { GameLayerProps };

const SPEC: CurlLevelSpec<RawGameData> = {
  gameId: 'arm-curl-l1',
  gameName: 'Arm Curl · Level 1',
  levelNumber: 1,
  levelName: 'Learning the Pour',
  story: {
    title: 'The Chai Stall',
    line: 'Practise the pour before the trains arrive: full curls with no weight.',
  },
  script: SCRIPT,
  createActivityEngine,
  // Practice: recorded, not scored (Code X p.131).
  rawScore: () => 0,
  practice: true,
  next: {
    done: 'The first train is coming in. Tomorrow you hold the real jug.',
    notDone: 'Chettan will keep the stall warm. Sit side-on to the phone, your arm hanging by your side, and try again.',
    label: 'Next · Level 2 · The Morning Train',
  },
};

export function GameLayer(props: GameLayerProps) {
  return <ChaiGameLayer spec={SPEC} {...props} />;
}
