'use client';

/**
 * GameLayer — Four-Stage Balance · Level 3 (The Night Show): the long tandem
 * stand. Lanterns light the Pushkar fairground and the apprentice is on the
 * high rope: heel to toe, arms crossed, while the drummer plays a long roll
 * of thirty beats, first with the left foot in front, then the right; a foot
 * not held all the way gets a second try. The fair is seen at night from the
 * rope: the moon over the lake, the lit town and temple, the arena of torches
 * far below with its crowd looking up. Two follow-spots meet on the player, a
 * string of paper lanterns overhead lights one by one as the roll goes on,
 * sky lanterns rise for every hold kept to the last beat, and a performer
 * steady both ways gets the whole fair's lanterns and fireworks. The camera,
 * the camera check and the finish are the shared Four-Stage game layer; this
 * hands it Level 3's script, engine and scene.
 */

import React from 'react';
import { createActivityEngine, SCRIPT } from '@/games/four-stage-balance-l3/activity';
import type { RawGameData } from '@/games/four-stage-balance-l3/types';
import { FourStageGameLayer, type FsbLevelSpec, type GameLayerProps } from '@/components/games/shared/four-stage-game-layer';

export type { GameLayerProps };

export const LEVEL3_SPEC: FsbLevelSpec<RawGameData> = {
  gameId: 'four-stage-balance-l3',
  gameName: 'Four-Stage Balance · Level 3',
  levelNumber: 3,
  levelName: 'The Night Show',
  story: {
    title: 'The Rope Walkers of Pushkar',
    line: 'The night show on the high rope: heel to toe, arms crossed, up to 30 seconds with each foot in front.',
  },
  script: SCRIPT,
  createActivityEngine,
  rawScore: raw => raw.baseScore,
  next: {
    done: 'Thirty beats with each foot in front, arms crossed, high on the rope. Dadi Nat says the rope walkers of Pushkar have a new performer.',
    notDone: 'Every night show is a rehearsal for the next. Keep the wall close, and try again when you feel ready.',
  },
  scene: {
    night: true,
    highRope: true,
    lowRopeFrom: 'heelToToe',
    reward: 'lanterns',
    slotTags: ['L', 'R'],
    restTitle: 'Rest now, rope walker',
    endingNote: 'Your better try with each foot in front',
    slotChapters: [
      {
        script: 'बायाँ पैर आगे',
        title: 'Left foot in front',
        line: 'Heel to toe on the high rope, arms crossed, for the drummer\'s long roll.',
        retryTitle: 'Once more: left foot in front',
        retryLine: 'Your better try counts. Breathe, and find the rope again.',
      },
      {
        script: 'दायाँ पैर आगे',
        title: 'Now the right foot in front',
        line: 'Swap feet. The crowd loves a performer who is steady both ways.',
        retryTitle: 'Once more: right foot in front',
        retryLine: 'Your better try counts. Eyes on one lantern, and hold.',
      },
    ],
  },
};

export function GameLayer(props: GameLayerProps) {
  return <FourStageGameLayer spec={LEVEL3_SPEC} {...props} />;
}
