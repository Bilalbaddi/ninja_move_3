'use client';

/**
 * GameLayer — Push-up Test · Level 1 (Warm-Up at the Akhada Wall): wall
 * push-ups, as many as you can, in an old akhada at Kolhapur before sunrise.
 * Each push-up that bends the elbows to a right angle and pushes all the way
 * back beats the big dhol, and the wrestlers on the wall count with you. The
 * camera, the camera check, the painted akhada and the finish are the shared
 * Push-up game layer; this hands it Level 1's script, engine and ending.
 */

import React from 'react';
import { createActivityEngine, SCRIPT } from '@/games/push-up-test-l1/activity';
import type { RawGameData } from '@/games/push-up-test-l1/types';
import { AkhadaGameLayer, type EndingContent, type GameLayerProps, type PuLevelSpec } from '@/components/games/shared/akhada-game-layer';
import type { PuHud } from '@/lib/push-up/pu-round';
import { WALL_BAND_TEXT, depthPct, wallBand } from '@/lib/push-up/pu-scoring';

export type { GameLayerProps };

function ending(hud: PuHud): EndingContent {
  const pct = depthPct(hud.dands + hud.bent, hud.all);
  if (hud.completed && hud.all > 0 && pct !== null) {
    const band = wallBand(hud.dands);
    return {
      eyebrow: 'Shabaash!',
      title: hud.dands === 1 ? '1 wall push-up' : `${hud.dands} wall push-ups`,
      stats: [
        { label: 'Dands · to 90°', value: String(hud.dands) },
        { label: 'All push-ups', value: String(hud.all) },
        { label: 'Depth', value: `${pct}%` },
      ],
      note: `Band ${band} of 5 · ${WALL_BAND_TEXT[band]} against the Isotropy target of 20.`,
      line: SCRIPT.doneLine,
      nextLabel: null,
      chip: 'Endurance score · coming soon',
    };
  }
  return {
    eyebrow: 'Not finished',
    title: 'Another morning',
    stats: [],
    note: null,
    line: hud.endedBy === 'notReady'
      ? 'The camera could not see you ready at the wall. Stand side-on to the phone, hands flat on the wall at shoulder height, arms straight.'
      : 'The camera did not see a push-up. Bend your elbows to bring your chest towards the wall, then push back to straight arms.',
    nextLabel: null,
    chip: null,
  };
}

const SPEC: PuLevelSpec<RawGameData> = {
  gameId: 'push-up-test-l1',
  gameName: 'Push-up Test · Level 1',
  levelNumber: 1,
  levelName: 'Warm-Up at the Akhada Wall',
  story: {
    title: 'The Akhada',
    line: 'Warm-up at the akhada wall: as many wall push-ups as you can, elbows to a right angle.',
  },
  script: SCRIPT,
  createActivityEngine,
  // Recorded; not shown while the Endurance Isotropy is coming soon (Build Spec A9, C2).
  rawScore: raw => raw.baseScore,
  chip: 'WALL',
  ending,
};

export function GameLayer(props: GameLayerProps) {
  return <AkhadaGameLayer spec={SPEC} {...props} />;
}
