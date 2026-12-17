'use client';

/**
 * GameLayer — Push-up Test · Level 3 (Full Dands): full push-ups on the
 * mat, on the toes, as many as you can without stopping, in the old akhada
 * at Kolhapur as the sun comes up. Each push-up that bends the elbows to a
 * right angle and pushes all the way up beats the big dhol and lays a
 * marigold by the mat; a sagging or piked body, the knees coming down, or a
 * rest, ends the set, and Ustad calls "Bas!". As the dands add up the player
 * earns the akhada's titles, from shagird to Maha Kesari [added: the titles
 * are not in the Build Spec; they sit on the CSEP men's band edges, 6 / 12 /
 * 20 / 29]. The camera, the camera check on the mat, the painted akhada and
 * the finish are the shared Push-up game layer; this hands it Level 3's
 * script, engine and ending.
 */

import React from 'react';
import { createActivityEngine, normSexOf, SCRIPT } from '@/games/push-up-test-l3/activity';
import type { RawGameData } from '@/games/push-up-test-l3/types';
import { AkhadaGameLayer, type EndingContent, type GameLayerProps, type PuLayerPlayer, type PuLevelSpec } from '@/components/games/shared/akhada-game-layer';
import type { PuHud } from '@/lib/push-up/pu-round';
import { FULL_BAND_TEXT, depthPct, fullBand, fullRangeFor } from '@/lib/push-up/pu-scoring';

export type { GameLayerProps };

/** The akhada's titles, earned at the CSEP men's band edges (Code X p.160: 6, 12, 20, 29). */
export const FULL_DAND_RANKS: readonly { from: number; title: string; line: string }[] = Object.freeze([
  { from: 29, title: 'Maha Kesari', line: 'The champion of the akhada' },
  { from: 20, title: 'Kesari', line: 'The lion of the akhada' },
  { from: 12, title: 'Bada Pehelwan', line: 'A strong wrestler' },
  { from: 6, title: 'Pehelwan', line: 'A wrestler now' },
  { from: 1, title: 'Shagird', line: 'Ustad\'s new pupil' },
]);

/** The title earned for a count of full dands, or null before the first. */
export function fullDandRank(dands: number): { title: string; line: string } | null {
  const r = FULL_DAND_RANKS.find(x => dands >= x.from);
  return r ? { title: r.title, line: r.line } : null;
}

/** Why Ustad called "Bas!", in a few words for the ending card. */
function whyBas(hud: PuHud): string | null {
  if (hud.endedBy === 'bodyLine') {
    if (hud.breakKind === 'knees') return 'Ustad called Bas! when your knees came down.';
    return hud.breakKind === 'pike' ? 'Ustad called Bas! when your hips rose.' : 'Ustad called Bas! when your hips dropped.';
  }
  if (hud.endedBy === 'up') return 'Ustad called Bas! when you came up off the mat.';
  if (hud.endedBy === 'rest') return 'Ustad called Bas! when you rested.';
  return null;
}

function ending(hud: PuHud, player: PuLayerPlayer): EndingContent {
  const pct = depthPct(hud.dands + hud.bent, hud.all);
  if (hud.completed && hud.all > 0 && pct !== null) {
    const band = fullBand(hud.dands);
    const row = normSexOf(player.gender) === 'M' ? fullRangeFor(player.age) : null;
    const rank = fullDandRank(hud.dands);
    return {
      eyebrow: rank ? `Shabaash · ${rank.title}` : 'Shabaash!',
      title: hud.dands === 1 ? '1 full push-up' : `${hud.dands} full push-ups`,
      stats: [
        { label: 'Dands · to 90°', value: String(hud.dands) },
        { label: 'All push-ups', value: String(hud.all) },
        { label: 'Depth', value: `${pct}%` },
      ],
      note: row
        ? `Typical for men ${row.ageMin}–${row.ageMax} is ${row.lo}–${row.hi}.`
        : `Band ${band} of 5 · ${FULL_BAND_TEXT[band]} on the CSEP scale.`,
      line: [whyBas(hud), SCRIPT.doneLine].filter(Boolean).join(' '),
      nextLabel: null,
      chip: 'Endurance score · coming soon',
    };
  }
  return {
    eyebrow: 'Not finished',
    title: 'Another sunrise',
    stats: [],
    note: null,
    line: hud.endedBy === 'notReady'
      ? 'The camera could not see you ready on the mat. Get into a plank side-on to the phone, up on your toes, hands under your shoulders, arms straight.'
      : hud.endedBy === 'bodyLine' && hud.breakKind === 'knees'
        ? 'Your knees came down before the first push-up was done. Stay up on your toes, one straight line from your head to your heels, then lower until your elbows make a right angle.'
        : hud.endedBy === 'bodyLine'
          ? 'Your body line broke before the first push-up was done. Keep one straight line from your head to your heels, then lower until your elbows make a right angle.'
          : 'The camera did not see a push-up. Lower your chest until your elbows make a right angle, then push all the way up.',
    nextLabel: null,
    chip: null,
  };
}

const SPEC: PuLevelSpec<RawGameData> = {
  gameId: 'push-up-test-l3',
  gameName: 'Push-up Test · Level 3',
  levelNumber: 3,
  levelName: 'Full Dands',
  story: {
    title: 'The Akhada',
    line: 'Full dands on the mat: as many as you can without stopping, body straight from head to heels.',
  },
  script: SCRIPT,
  createActivityEngine,
  // Recorded; not shown while the Endurance Isotropy is coming soon (Build Spec A9, C2).
  rawScore: raw => raw.baseScore,
  chip: 'ON THE TOES',
  ending,
  posture: 'floor',
  support: 'toes',
  mood: 'sunrise',
  rank: fullDandRank,
  calibIntro: 'Stand the phone sideways on the floor, facing the side of the mat from about two metres away. Get into a plank on the mat, side-on to it.',
  calibTimeout: 'The camera could not see you ready on the mat. Stand the phone sideways on the floor, facing the side of the mat from about two metres away, get into a plank side-on to it, up on your toes, with your hands under your shoulders and your arms straight, then try again.',
  rotateText: 'The camera sees you from the side in a plank on the mat, so the phone stands sideways on the floor, about two metres away. If the screen does not turn, switch off rotation lock.',
};

export function GameLayer(props: GameLayerProps) {
  return <AkhadaGameLayer spec={SPEC} {...props} />;
}
