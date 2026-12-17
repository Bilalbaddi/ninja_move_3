'use client';

/**
 * GameLayer — Push-up Test · Level 2 (Kneeling Dands): knee push-ups on the
 * mat, as many as you can without stopping, in the old akhada at Kolhapur
 * before sunrise. Each push-up that bends the elbows to a right angle and
 * pushes all the way up beats the big dhol and lays a marigold by the mat; a
 * sagging or piked body, or a rest, ends the set, and Ustad calls "Bas!".
 * The camera, the camera check on the mat, the painted akhada and the finish
 * are the shared Push-up game layer; this hands it Level 2's script, engine
 * and ending.
 */

import React from 'react';
import { createActivityEngine, normSexOf, SCRIPT } from '@/games/push-up-test-l2/activity';
import type { RawGameData } from '@/games/push-up-test-l2/types';
import { AkhadaGameLayer, type EndingContent, type GameLayerProps, type PuLayerPlayer, type PuLevelSpec } from '@/components/games/shared/akhada-game-layer';
import type { PuHud } from '@/lib/push-up/pu-round';
import { KNEE_BAND_TEXT, depthPct, kneeBand, kneeRangeFor } from '@/lib/push-up/pu-scoring';

export type { GameLayerProps };

/** Why Ustad called "Bas!", in a few words for the ending card. */
function whyBas(hud: PuHud): string | null {
  if (hud.endedBy === 'bodyLine') return hud.breakKind === 'pike' ? 'Ustad called Bas! when your hips rose.' : 'Ustad called Bas! when your hips dropped.';
  if (hud.endedBy === 'up') return 'Ustad called Bas! when you came up off the mat.';
  if (hud.endedBy === 'rest') return 'Ustad called Bas! when you rested.';
  return null;
}

function ending(hud: PuHud, player: PuLayerPlayer): EndingContent {
  const pct = depthPct(hud.dands + hud.bent, hud.all);
  if (hud.completed && hud.all > 0 && pct !== null) {
    const band = kneeBand(hud.dands);
    const row = normSexOf(player.gender) === 'W' ? kneeRangeFor(player.age) : null;
    return {
      eyebrow: 'Shabaash!',
      title: hud.dands === 1 ? '1 knee push-up' : `${hud.dands} knee push-ups`,
      stats: [
        { label: 'Dands · to 90°', value: String(hud.dands) },
        { label: 'All push-ups', value: String(hud.all) },
        { label: 'Depth', value: `${pct}%` },
      ],
      note: row
        ? `Typical for women ${row.ageMin}–${row.ageMax} is ${row.lo}–${row.hi}.`
        : `Band ${band} of 5 · ${KNEE_BAND_TEXT[band]} on the CSEP scale.`,
      line: [whyBas(hud), SCRIPT.doneLine].filter(Boolean).join(' '),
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
      ? 'The camera could not see you ready on the mat. Kneel side-on to the phone, hands under your shoulders, arms straight.'
      : hud.endedBy === 'bodyLine'
        ? 'Your body line broke before the first push-up was done. Keep one straight line from your head to your knees, then lower until your elbows make a right angle.'
        : 'The camera did not see a push-up. Lower your chest until your elbows make a right angle, then push all the way up.',
    nextLabel: null,
    chip: null,
  };
}

const SPEC: PuLevelSpec<RawGameData> = {
  gameId: 'push-up-test-l2',
  gameName: 'Push-up Test · Level 2',
  levelNumber: 2,
  levelName: 'Kneeling Dands',
  story: {
    title: 'The Akhada',
    line: 'Kneeling dands on the mat: as many as you can without stopping, body straight from head to knees.',
  },
  script: SCRIPT,
  createActivityEngine,
  // Recorded; not shown while the Endurance Isotropy is coming soon (Build Spec A9, C2).
  rawScore: raw => raw.baseScore,
  chip: 'ON THE MAT',
  ending,
  posture: 'floor',
  calibIntro: 'Stand the phone sideways on the floor, facing the side of the mat from about two metres away. Kneel on the mat side-on to it.',
  calibTimeout: 'The camera could not see you ready on the mat. Stand the phone sideways on the floor, facing the side of the mat from about two metres away, kneel side-on to it with your hands under your shoulders and your arms straight, then try again.',
  rotateText: 'The camera sees you from the side as you kneel on the mat, so the phone stands sideways on the floor, about two metres away. If the screen does not turn, switch off rotation lock.',
};

export function GameLayer(props: GameLayerProps) {
  return <AkhadaGameLayer spec={SPEC} {...props} />;
}
