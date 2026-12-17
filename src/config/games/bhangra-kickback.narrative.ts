/**
 * bhangra-kickback.narrative.ts — every word this game says or shows during play,
 * as pure data. No React, no DOM, no audio-manager wiring. `bhangra-kickback.
 * theme.ts` keeps the mechanical values (thresholds, joint map, scene, audio
 * manifest, cosmetics pool, `acts[].startMs`); this file takes the words.
 *
 * Source of the story: Kriya — The Five Most Exciting Games, Section 4. You
 * start at the back of the akhara, matching the kick to the beat before
 * you're allowed to dance in the front row.
 *
 * Every act `beat` and the two finale lines are capped at 62 characters —
 * pinned by narrative-caps.test.ts. `runStart` and `baisakhiEnd` are kept
 * byte-identical to their real recordings in audio-spec.json (voice-lets-
 * dance.mp3 / voice-special-end.mp3) so pre-recorded audio keeps matching.
 * The rush line's kick count is read from GAME.BAISAKHI_KICK_COUNT, never
 * hand-copied — the brief's own "eight kicks" no longer matches the engine
 * (it is 6).
 */
import type { ActId, ActMeta } from '@/lib/fun/narrative/acts';
import type { VoiceBudget } from '@/lib/fun/narrative/voice-budget';
import { GAME } from '@/games/bhangra-kickback/activity';

export const BHANGRA_ACTS: Record<ActId, ActMeta> = {
  1: {
    id: 1, numeral: 'I', name: 'Back row',
    beat: 'The dhol starts slow. You are learning the shape.',
    accent: '#C98A3C',
  },
  2: {
    id: 2, numeral: 'II', name: 'Middle row',
    beat: 'The drummer speeds up. Feet stamping all around you.',
    accent: '#F0B429',
  },
  3: {
    id: 3, numeral: 'III', name: 'Front row',
    beat: 'Everyone is watching the line you are standing in.',
    accent: '#F5C542',
  },
};

export const BHANGRA_FINALE_CARDS = {
  hold: { eyebrow: 'HOLD', name: 'One drum', beat: 'The festival call is next. Square on the beat.' },
  rush: { eyebrow: 'BAISAKHI', name: 'The opening call', beat: `${GAME.BAISAKHI_KICK_COUNT} kicks. Land every one of them.` },
} as const;

/** Never "OUT", never red, never a cross — an on-screen line only, never narrated. */
export const BHANGRA_MISS_LINE = 'Off the beat — the drum waits for you.';

export const BHANGRA_VOICE_LINES = {
  runStart: 'Let\'s dance!',
  firstBeat: 'The drum answers you.',
  baisakhiEnd: 'The beat settles. Well kicked!',
};

export const BHANGRA_VOICE_BUDGET: VoiceBudget = { ambientSpacingS: 7, maxAmbient: 3, repeatGapS: 10 };
