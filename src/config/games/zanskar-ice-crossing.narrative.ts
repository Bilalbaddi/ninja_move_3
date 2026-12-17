/**
 * zanskar-ice-crossing.narrative.ts — every word The Zanskar Ice Crossing says or shows during
 * play, as pure data. No React, no DOM, no audio wiring. `zanskar-ice-crossing.theme.ts` keeps
 * the mechanical values (thresholds, joint map, scene, audio manifest, `acts[].startMs`) and
 * `zanskar-ice-crossing.scene.ts` keeps the colours (the light ramp included); this file takes
 * the words.
 *
 * Source of the story: Kriya — The Five Most Exciting Games, Section 5. The Chadar — the frozen
 * sheet of the Zanskar river — is walked in the depths of winter, the only route into the valley
 * once the passes close. At a rest stop on the ice the guide has everyone lie back and hold their
 * hips raised, knees marching, to keep the blood moving. You are on that crossing, learning to
 * trust your body's warmth to your own effort.
 *
 * Every act `beat` and every finale line is capped at 62 characters (narrative-caps.test.ts).
 *
 * The form and orientation cues — "Lift your hips", "Left", "Right" — are NOT narration and are
 * deliberately not here: they stay exactly as they were in the game layer, outside every budget.
 */
import type { ActId, ActMeta } from '@/lib/fun/narrative/acts';
import type { VoiceBudget } from '@/lib/fun/narrative/voice-budget';
import { REACHABLE_FROZEN_MARCHES } from '@/games/zanskar-ice-crossing/activity';

/** The light coming up the gorge — thirds of run progress, cross-faded. */
export const ZANSKAR_ACTS: Record<ActId, ActMeta> = {
  1: {
    id: 1,
    numeral: 'I',
    name: 'Blue hour',
    beat: 'Still dark in the gorge. The ice is holding.',
    accent: '#4A6FA5',
  },
  2: {
    id: 2,
    numeral: 'II',
    name: 'Grey morning',
    beat: 'Light on the walls. The cold gets into the legs.',
    accent: '#8FA3B5',
  },
  3: {
    id: 3,
    numeral: 'III',
    name: 'The wind',
    beat: 'It comes down the gorge. Keep moving, keep warm.',
    accent: '#7DD8F0',
  },
};

const COUNT_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'] as const;

/** A count as a capitalised word — the rush card never promises a march the schedule cannot deliver. */
function countWord(n: number): string {
  return COUNT_WORDS[n] ?? String(n);
}

/**
 * The Frozen Crossing, in two beats. The rush line's count is the engine's REACHABLE Frozen
 * Crossing marches (read, never re-declared): the schedule calls 8 but the 8th lands on
 * FROZEN_END_MS and is never activated, so the card says what the player will actually get —
 * the same policy the report copy follows ("All 7 marched", never "All 8").
 */
export const ZANSKAR_FINALE_CARDS = {
  hold: {
    eyebrow: 'HOLD',
    name: 'The gorge goes quiet',
    beat: 'Wind coming. Hips high, and keep marching.',
  },
  rush: {
    eyebrow: 'FROZEN CROSSING',
    name: 'The wind',
    beat: `${countWord(REACHABLE_FROZEN_MARCHES)} marches. Stay warm through it.`,
  },
} as const;

/** The hip-line fault is a prompt to lift, never a failure: no "out", no red, no cross. */
export const ZANSKAR_MISS_LINE = 'The hips dropped — lift and carry on.';

/** Voice lines, budgeted (see voice-budget.ts). Always redundant to what is already on screen;
 *  a new line replaces, never queues. */
export const ZANSKAR_VOICE_LINES = {
  /** Once per session, gated under `kriya:zanskar-ice-crossing:intro-seen`. */
  runStart: "Hips up. Let's cross.",
  /** The first ice crystal only. */
  firstCrystal: 'A crystal, caught in the light.',
  /** The Frozen Crossing has passed (pre-recorded: voice-special-end.mp3). */
  frozenCrossingEnd: 'The wind eases. First light on the gorge.',
} as const;

/**
 * Sentences that used to live inside the play screen's synth closures / start call and are no
 * longer spoken by it: the run start is now `runStart` (once per session) and an act change now
 * speaks the act's own beat. Kept verbatim — they are the text keys of pre-recorded files
 * (voice-lets-cross.mp3, voice-act-change.mp3) in audio-spec.json.
 */
export const ZANSKAR_RETIRED_LINES = {
  letsCross: "Lift your hips — let's cross the ice.",
  actChange: 'The light changes on the ice.',
} as const;

/** At most 3 ambient lines, 8 s apart, no line repeating within 12 s. */
export const ZANSKAR_VOICE_BUDGET: VoiceBudget = { ambientSpacingS: 8, maxAmbient: 3, repeatGapS: 12 };

/** Camera-stopped copy — encouraging, never an error code. */
export const CAMERA_LOST_MESSAGE = 'The camera stopped — check it and tap Retry';

/** Timeout tip shown on the calibration timeout screen (asserted in tests). */
export const CALIBRATION_TIMEOUT_TIP =
  'Place the phone on the floor to your side, about 2 metres away. Lie on your back, knees bent, and lift your hips.';
