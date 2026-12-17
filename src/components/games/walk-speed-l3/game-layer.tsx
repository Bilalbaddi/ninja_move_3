'use client';

/**
 * GameLayer — Walk Speed · Level 3 (Before the Bells Ring): one walk at the
 * everyday pace, then the walk (2 m timed) as fast as is safe, no running,
 * twice; the better fast walk counts, with the reserve over the everyday
 * walk. The camera, the two-line camera check and the evening on the ghats
 * are the shared Walk Speed game layer; this hands it Level 3's script and
 * engine, and paints the ghat at the blue hour: the conch sounded, a full
 * moon rising, the stone wet, the far bank's great lamps still dark. Each walk
 * read lights a third of them and rings the bells on the garland; a fast walk
 * lifts marigold petals in the walker's wake; at the end the aarti begins.
 */

import React from 'react';
import { createActivityEngine, SCRIPT } from '@/games/walk-speed-l3/activity';
import type { RawGameData } from '@/games/walk-speed-l3/types';
import { WalkGameLayer, type GameLayerProps, type WalkLevelSpec } from '@/components/games/shared/walk-game-layer';

export type { GameLayerProps };

const SPEC: WalkLevelSpec<RawGameData> = {
  gameId: 'walk-speed-l3',
  gameName: 'Walk Speed · Level 3',
  script: SCRIPT,
  createActivityEngine,
  rawScore: raw => raw.conditionedScore ?? 0,
  scene: {
    mood: 'conch',
    taper: true,
    bells: true,
    ignite: true,
    wake: true,
    ending: 'reserve',
    steps: ['Your height', 'Camera check', 'Everyday walk', 'Fast walk 1', 'Fast walk 2'],
    badge: 'BEST OF 2',
    // शंख: the conch.
    glyph: 'शंख',
    story: {
      title: 'Before the Bells Ring',
      line: 'The conch has sounded. One everyday walk, then walk as fast as you safely can to light the lamps. No running on the wet steps.',
    },
  },
};

export function GameLayer(props: GameLayerProps) {
  return <WalkGameLayer spec={SPEC} {...props} />;
}
