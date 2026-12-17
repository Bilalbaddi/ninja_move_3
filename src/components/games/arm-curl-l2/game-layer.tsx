'use client';

/**
 * GameLayer — Arm Curl · Level 2 (The Morning Train): thirty seconds of curls
 * with the full jug (the standard curl weight) in each hand, at Raman
 * Chettan's chai stall as the seven o'clock train stands at the platform.
 * Each full curl pours a glass for the traveller at the front of the queue;
 * between the arms the phone moves to the other side, and the other side of
 * the platform is served. The camera, the camera check, the painted stall and
 * the finish are the shared Arm Curl game layer; this hands it Level 2's
 * script, engine, scene and ending.
 */

import React from 'react';
import { createActivityEngine, SCRIPT } from '@/games/arm-curl-l2/activity';
import type { RawGameData } from '@/games/arm-curl-l2/types';
import { ChaiGameLayer, type CurlLevelSpec, type EndingContent, type GameLayerProps } from '@/components/games/shared/chai-game-layer';
import type { CurlHud } from '@/lib/arm-curl/curl-round';
import { STANDARD_LOAD_KG, curlSexOf, fmtCurls, meanCurls } from '@/lib/arm-curl/curl-scoring';
import { curlTypicalSentence } from '@/lib/arm-curl/curl-report';

export type { GameLayerProps };

const armName = (s: 'left' | 'right') => (s === 'left' ? 'Left arm' : 'Right arm');

function ending(hud: CurlHud, player: { age: number; gender?: string }): EndingContent {
  const done = hud.done;
  const stats = done.map(d => ({ label: `${armName(d.side)} · glasses`, value: String(d.pours) }));
  const partial = done.reduce((n, d) => n + d.dribbles + d.splashes, 0);
  if (hud.completed && done.length === 2) {
    const mean = meanCurls(done[0].pours, done[1].pours);
    const typical = curlTypicalSentence(player.age, curlSexOf(player.gender));
    return {
      eyebrow: 'Both sides served',
      title: 'Well poured!',
      stats: [...stats, { label: 'Partial curls', value: String(partial) }],
      note: `${fmtCurls(mean)} ${mean === 1 ? 'curl' : 'curls'} a side, on average.${typical ? ` ${typical}` : ''}`,
      line: SCRIPT.doneLine,
      nextLabel: 'Next · Level 3 · The Onam Rush',
      chip: 'Strength score · coming soon',
    };
  }
  return {
    eyebrow: 'Not finished',
    title: 'Another morning',
    stats,
    note: done.length === 1 ? 'Only one side was served: the result needs both arms.' : null,
    line: 'The train will be back tomorrow. Between the arms, move the phone to your other side, the same distance away, and sit back down.',
    nextLabel: null,
    chip: null,
  };
}

const SPEC: CurlLevelSpec<RawGameData> = {
  gameId: 'arm-curl-l2',
  gameName: 'Arm Curl · Level 2',
  levelNumber: 2,
  levelName: 'The Morning Train',
  story: {
    title: 'The Chai Stall',
    line: 'The morning train is in: 30 seconds of full curls with each arm, using the standard weight.',
  },
  script: SCRIPT,
  createActivityEngine,
  // Recorded; not shown while the Strength Isotropy is coming soon (Build Spec A9, C2).
  rawScore: raw => raw.baseScore,
  practice: false,
  next: {
    done: SCRIPT.doneLine,
    notDone: 'The train will be back tomorrow.',
    label: 'Next · Level 3 · The Onam Rush',
  },
  scene: { trains: true, queue: true, fullJug: true },
  weightLabel: player => `${STANDARD_LOAD_KG[curlSexOf(player.gender)].toFixed(1)} kg`,
  ending,
};

export function GameLayer(props: GameLayerProps) {
  return <ChaiGameLayer spec={SPEC} {...props} />;
}
