/**
 * nagada-duel.narrative.ts — every word this game says or shows during play,
 * as pure data. No React, no DOM, no audio-manager wiring. `nagada-duel.
 * theme.ts` keeps the mechanical values (thresholds, joint map, scene, audio
 * manifest, cosmetics pool, `acts[].startMs`); this file takes the words.
 *
 * Source of the story: Kriya — The Five Most Exciting Games, Section 1.
 * Every act `beat` and the two finale lines are capped at 62 characters —
 * pinned by narrative-caps.test.ts alongside the miss line's word-choice.
 */
import type { ActId, ActMeta } from '@/lib/fun/narrative/acts';
import type { VoiceBudget } from '@/lib/fun/narrative/voice-budget';

export const NAGADA_ACTS: Record<ActId, ActMeta> = {
  1: {
    id: 1,
    numeral: 'I',
    name: 'Dusk',
    beat: 'The fort walls go orange. He picks up his sticks.',
    accent: '#E8913A',
  },
  2: {
    id: 2,
    numeral: 'II',
    name: 'First stars',
    beat: 'The beat tightens. The sand starts to glow.',
    accent: '#E8B04B',
  },
  3: {
    id: 3,
    numeral: 'III',
    name: 'Full night',
    beat: 'The last exchange. Everything he has left.',
    accent: '#9CD9FF',
  },
};

export const NAGADA_FINALE_CARDS = {
  hold: {
    eyebrow: 'HOLD',
    name: 'He lifts both sticks',
    beat: 'No more feints. Every beat is real now.',
  },
  rush: {
    eyebrow: 'SPARK STORM',
    name: 'Chingari Toofan',
    beat: 'Take everything he has left.',
  },
} as const;

/** Encouraging miss copy — never "OUT", never "Wrong", never "Fail". */
export const NAGADA_MISS_LINE = 'The fire dims a little — answer the next beat!';
/** The decoy feint: the champion lifts the stick but doesn't strike. */
export const NAGADA_STEADY_LINE = 'Steady!';

/** Voice lines, budgeted — see voice-budget.ts. Always redundant to a visual
 *  cue that is sufficient on its own; a new line replaces, never queues. */
export const NAGADA_VOICE_LINES = {
  /** Once per session, sessionStorage-gated. */
  runStart: 'He calls the first beat.',
  /** First ember only. */
  firstEmber: 'A spark, into the jar.',
  /** The storm's own close. */
  stormEnd: 'The storm passes — the champion nods.',
};

/** ≤2 ambient lines per run in practice (this game has exactly 2 act
 *  transitions), never inside the storm, never repeating too soon. */
export const NAGADA_VOICE_BUDGET: VoiceBudget = { ambientSpacingS: 8, maxAmbient: 3, repeatGapS: 12 };
