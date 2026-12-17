/**
 * bihu-boat-race.narrative.ts — every word this game says or shows during
 * play, as pure data. No React, no DOM, no audio-manager wiring.
 * `bihu-boat-race.theme.ts` keeps the mechanical values (thresholds, joint
 * map, scene, audio manifest, cosmetics pool, `acts[].startMs`); this file
 * takes the words. `missLine` stays in theme.ts, unmoved, exactly as
 * `kabaddi-raiders-haryana.narrative.ts` established.
 *
 * Source of the story: Kriya — The Five Most Exciting Games, Section 3.
 * Every act `beat` and the two finale lines are capped at 62 characters —
 * pinned by narrative-caps.test.ts.
 *
 * Act NAMES deviate from the build prompt's own wording ("Off the bank",
 * "The last reach" — both 3 words) because the shared `ActMeta` contract
 * (see acts.ts's doc comment, and both nagada-duel/kabaddi-raiders-haryana's
 * own narrative-caps.test.ts) caps a name at 1-2 words for legibility on a
 * 40px chip. Shortened to "Push off" / "Mid-river" / "Last reach" — same
 * beats, same meaning, same 2-word ceiling every other game in this series
 * already honours.
 */
import type { ActId, ActMeta } from '@/lib/fun/narrative/acts';
import type { VoiceBudget } from '@/lib/fun/narrative/voice-budget';

export const BIHU_ACTS: Record<ActId, ActMeta> = {
  1: {
    id: 1,
    numeral: 'I',
    name: 'Push off',
    beat: 'Flat water. The drummer sets an easy time.',
    accent: '#4CAF7D',
  },
  2: {
    id: 2,
    numeral: 'II',
    name: 'Mid-river',
    beat: 'The river widens. The drum picks up.',
    accent: '#9AAE6B',
  },
  3: {
    id: 3,
    numeral: 'III',
    name: 'Last reach',
    beat: 'Other boats close in. The bank is lined with people.',
    accent: '#E8C46A',
  },
};

export const BIHU_FINALE_CARDS = {
  /** Never actually rendered in this game — the real gap before the Final
   *  Stretch measures under the 900ms floor (see finale-windows.test.ts) —
   *  kept for shape-parity with the other four games' narrative files and in
   *  case the base schedule is ever re-tuned. */
  hold: {
    eyebrow: 'HOLD',
    name: 'The drummer waits',
    beat: 'One breath. Then everything you have.',
  },
  rush: {
    eyebrow: 'LAST HUNDRED',
    name: 'The drum doubles',
    beat: 'The line is there. Pull.',
  },
} as const;

/** Voice lines, budgeted — see voice-budget.ts. Always redundant to a visual
 *  cue that is sufficient on its own; a new line replaces, never queues.
 *  `runStart` is spoken once, QUEUED right after the existing safety line
 *  ('Lie face down with the camera at your side...') — never on its own,
 *  and the safety line itself stays outside this budget entirely, unchanged,
 *  in game-layer.tsx (see voice-budget.test.ts). */
export const BIHU_VOICE_LINES = {
  runStart: 'Find the drum.',
  /** First river reed only — never repeated on the 2nd/3rd. */
  firstReed: 'A reed, tied onto your cord.',
  finalStretchEnd: 'Across the line — the crew is cheering.',
};

/** <=3 ambient lines per run in practice (this game has exactly 2 act
 *  transitions after Act I), never inside the Final Stretch, never
 *  repeating too soon. */
export const BIHU_VOICE_BUDGET: VoiceBudget = { ambientSpacingS: 8, maxAmbient: 3, repeatGapS: 12 };

/**
 * The rival's finishing line, in words — never a number. Three buckets
 * (spec's "three finishing lines"), keyed off the scene renderer's own goal
 * value once it has settled (0..1; > neutral means you're ahead of the
 * rival, < neutral means it edged ahead). Never a failure: even "behind" is
 * a description, not a verdict — see stake-resolution.test.ts / rival.test.ts.
 *
 * NOT wired into a live caption in game-layer.tsx: the repo's established
 * convention (kabaddi-raiders-haryana's and nagada-duel's own
 * stake-resolution.test.ts) is that the renderer's live goal value is never
 * read back by the game layer at all — the resolution the player sees is
 * the PICTURE (the two boats settling at the positions they earned via
 * `freezeGoal()`), not a sentence. This function stays as tested, reusable
 * data — pure and derivable, per the build prompt's rival.test.ts — should a
 * caption ever be wanted later.
 */
export const BIHU_RIVAL_FINISH_LINES = {
  ahead: 'Clear water at the line — the crew pulled hard.',
  level: 'Bows level at the line — a close race.',
  behind: 'A length back at the line — every stroke still counted.',
} as const;

/** Above this goal value at the line, you finished clearly ahead. */
const RIVAL_AHEAD_FRAC = 0.65;
/** Below this goal value at the line, the rival edged ahead. */
const RIVAL_BEHIND_FRAC = 0.35;

/** Pure: derives one of the three finishing lines from the scene renderer's
 *  final (frozen) goal value. Never reads or writes any engine/score state. */
export function rivalFinishLine(goalValue: number): string {
  const v = Number.isFinite(goalValue) ? goalValue : 0.5;
  if (v >= RIVAL_AHEAD_FRAC) return BIHU_RIVAL_FINISH_LINES.ahead;
  if (v <= RIVAL_BEHIND_FRAC) return BIHU_RIVAL_FINISH_LINES.behind;
  return BIHU_RIVAL_FINISH_LINES.level;
}
