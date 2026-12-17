'use client';

/**
 * GameLayer — Arm Curl · Level 3 (The Onam Rush): thirty seconds of curls
 * with the big festival kettle (the heavier load, 1.5 × the standard weight)
 * in each hand, at Raman Chettan's chai stall as all of Kerala travels home
 * for Onam. The platform and the stall are dressed for the festival, the
 * Onam Special stands on each line, and travellers in their Onam clothes
 * queue for each glass; each full curl pours one and throws up a handful of
 * petals. Between the arms the phone moves to the other side. A finished
 * round ends with Maveli raising a glass, a shower of petals and the chenda.
 * The camera, the camera check, the stall and the finish are the shared Arm
 * Curl game layer; this hands it Level 3's script, engine, scene and ending.
 */

import React from 'react';
import { createActivityEngine, SCRIPT } from '@/games/arm-curl-l3/activity';
import type { RawGameData } from '@/games/arm-curl-l3/types';
import { ChaiGameLayer, type CurlLevelSpec, type EndingContent, type GameLayerProps } from '@/components/games/shared/chai-game-layer';
import type { CurlHud } from '@/lib/arm-curl/curl-round';
import { HEAVY_LOAD_KG, curlBandL3, curlSexOf, fmtCurls, meanCurls } from '@/lib/arm-curl/curl-scoring';

export type { GameLayerProps };

const armName = (s: 'left' | 'right') => (s === 'left' ? 'Left arm' : 'Right arm');

function ending(hud: CurlHud): EndingContent {
  const done = hud.done;
  const stats = done.map(d => ({ label: `${armName(d.side)} · glasses`, value: String(d.pours) }));
  const partial = done.reduce((n, d) => n + d.dribbles + d.splashes, 0);
  if (hud.completed && done.length === 2) {
    const mean = meanCurls(done[0].pours, done[1].pours);
    return {
      eyebrow: 'Both sides served',
      title: 'Happy Onam!',
      stats: [...stats, { label: 'Partial curls', value: String(partial) }],
      note: `${fmtCurls(mean)} ${mean === 1 ? 'curl' : 'curls'} a side with the heavier load: band ${curlBandL3(mean)} of 5 against the Isotropy target of 20.`,
      line: SCRIPT.doneLine,
      nextLabel: 'Pour again next week with the same weight',
      chip: 'Strength score · coming soon',
    };
  }
  return {
    eyebrow: 'Not finished',
    title: 'The rush goes on',
    stats,
    note: done.length === 1 ? 'Only one side was served: the result needs both arms.' : null,
    line: 'The Onam rush goes on all week. Between the arms, move the phone to your other side, the same distance away, and sit back down.',
    nextLabel: null,
    chip: null,
  };
}

const SPEC: CurlLevelSpec<RawGameData> = {
  gameId: 'arm-curl-l3',
  gameName: 'Arm Curl · Level 3',
  levelNumber: 3,
  levelName: 'The Onam Rush',
  story: {
    title: 'The Chai Stall',
    line: 'The Onam rush with the big kettle: 30 seconds of full curls per arm with the heavier weight.',
  },
  script: SCRIPT,
  createActivityEngine,
  // Recorded; not shown while the Strength Isotropy is coming soon (Build Spec A9, C2).
  rawScore: raw => raw.baseScore,
  practice: false,
  next: {
    done: SCRIPT.doneLine,
    notDone: 'The Onam rush goes on all week.',
    label: null,
  },
  scene: { trains: true, queue: true, fullJug: true, festival: true },
  weightLabel: player => `${HEAVY_LOAD_KG[curlSexOf(player.gender)].toFixed(1)} kg`,
  ending,
};

export function GameLayer(props: GameLayerProps) {
  return <ChaiGameLayer spec={SPEC} {...props} />;
}
