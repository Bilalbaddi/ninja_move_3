/**
 * kabaddi-raiders-haryana.narrative.ts — every word this game says or shows
 * during play, as pure data. No React, no DOM, no audio-manager wiring.
 * `kabaddi-raiders-haryana.theme.ts` keeps the mechanical values (thresholds,
 * joint map, scene, audio manifest, cosmetics pool, `acts[].startMs`); this
 * file takes the words. `missLine` stays in theme.ts — activity.test.ts pins
 * its exact text INSIDE that file's source, so it is never moved out.
 *
 * Source of the story: Kriya — The Five Most Exciting Games, Section 2.
 * Every act `beat` and the two finale lines are capped at 62 characters, and
 * every cosmetic line at 60 — pinned by narrative-caps.test.ts.
 */
import type { ActId, ActMeta } from '@/lib/fun/narrative/acts';
import type { VoiceBudget } from '@/lib/fun/narrative/voice-budget';
import { pickCosmetics, type CosmeticPick, type SafeWindow } from '@/lib/fun/cosmetic-scheduler';
import { KABADDI_RAIDERS_HARYANA_THEME } from './kabaddi-raiders-haryana.theme';

export const KABADDI_ACTS: Record<ActId, ActMeta> = {
  1: {
    id: 1,
    numeral: 'I',
    name: 'Warm-up',
    beat: 'Dusk on the mud pitch. The floodlights come on.',
    accent: '#FFC46B',
  },
  2: {
    id: 2,
    numeral: 'II',
    name: 'Match pace',
    beat: 'The ground fills. The crowd finds its rhythm.',
    accent: '#FFD27A',
  },
  3: {
    id: 3,
    numeral: 'III',
    name: 'Last minute',
    beat: 'Clock running down. Everything on this raid.',
    accent: '#FFB547',
  },
};

export const KABADDI_FINALE_CARDS = {
  hold: {
    eyebrow: 'HOLD',
    name: 'The whistle',
    beat: 'One breath. Then go, and get back.',
  },
  raid: {
    eyebrow: 'FINAL RAID',
    name: 'Go',
    beat: 'Cross, touch, and get back over the line.',
  },
} as const;

/** Voice lines, budgeted — see voice-budget.ts. Always redundant to a visual
 *  cue that is sufficient on its own; a new line replaces, never queues.
 *  `runStart` is spoken once, tacked onto the existing safety line ("Keep
 *  your lower back gentle on the mat. Raid!") — never on its own. */
export const KABADDI_VOICE_LINES = {
  runStart: 'Raid!',
  /** First raid point only — never repeated on the 2nd/3rd. */
  raidPoint: 'Raid point — the coach calls it.',
  lowerSlowly: 'Lower slowly',
  finalRaidEnd: 'Back over the line — the crowd is up.',
};

/** ≤4 ambient lines per run (3 act changes + the first raid point, in
 *  practice), never in the Final Raid, never repeating too soon. */
export const KABADDI_VOICE_BUDGET: VoiceBudget = { ambientSpacingS: 7, maxAmbient: 4, repeatGapS: 10 };

/**
 * Which cosmetics may appear in each act's window — 0-indexed, matching
 * `scene.actStartsMs` / `theme.acts[].startMs`, NOT the 1-based `ActId` the
 * act cards use. Act III (index 2) is deliberately empty: in this game Act
 * III (20-30s) coincides exactly with the Final Raid (FINAL_RAID_START_MS is
 * the same 20000ms boundary), and a cosmetic never fires in the Final Raid —
 * so there is no safe window in Act III to assign one to, ever. Confirmed by
 * `COSMETIC_SAFE_WINDOWS` in game-layer.tsx, which never extends past
 * `FINAL_RAID_START_MS` in the first place.
 */
export const KABADDI_ACT_COSMETICS: readonly (readonly string[])[] = [
  ['lassi-stall', 'tractor-passing', 'kite'], // Act I — dusk, the ground filling up
  ['village-dog', 'distant-fireworks', 'kid-drumming-on-a-tin'], // Act II — match pace
  [], // Act III — the Final Raid; no safe window ever exists here
];

/** Every cosmetic line ≤60 characters — pinned by narrative-caps.test.ts. */
export const KABADDI_COSMETIC_LINES: Record<string, string> = {
  'lassi-stall': 'The lassi stall opens up.',
  'tractor-passing': 'A tractor trundles past behind the ground.',
  kite: 'A kite drifts over the floodlights.',
  'village-dog': 'A village dog trots across the line.',
  'distant-fireworks': 'Fireworks, somewhere across the fields.',
  'kid-drumming-on-a-tin': 'A kid drums on a tin by the fence.',
};

/** The act boundaries cosmetics are scoped against — derived from the theme,
 *  never hand-copied. */
const ACT_BOUNDARIES_MS: readonly number[] = KABADDI_RAIDERS_HARYANA_THEME.acts.map((a) => a.startMs);

/**
 * Picks at most one cosmetic per act from the CALLER's own safe windows
 * (game-layer.tsx's `COSMETIC_SAFE_WINDOWS`, derived from the real cue
 * schedule), restricted to the cosmetics assigned to that act by
 * `KABADDI_ACT_COSMETICS`. Deterministic for a given seed. Act III
 * contributes nothing — its pool is empty and `COSMETIC_SAFE_WINDOWS` itself
 * never reaches that far — so a run yields at most 2 picks (Act I + Act II),
 * comfortably inside the "2-3 per run" spec.
 */
export function pickKabaddiCosmetics(seed: number, safeWindows: SafeWindow[]): CosmeticPick[] {
  const picks: CosmeticPick[] = [];
  KABADDI_ACT_COSMETICS.forEach((pool, i) => {
    if (pool.length === 0) return;
    const lo = ACT_BOUNDARIES_MS[i];
    const hi = i + 1 < ACT_BOUNDARIES_MS.length ? ACT_BOUNDARIES_MS[i + 1] : Infinity;
    // A safe window can straddle the act boundary (it runs to the NEXT cue,
    // which may fall just past `hi`) — clip it so a picked `atMs` can never
    // land outside the act its cosmetic was assigned to.
    const windows = safeWindows
      .filter((w) => w.startMs >= lo && w.startMs < hi)
      .map((w) => ({ startMs: w.startMs, endMs: Math.min(w.endMs, hi) }));
    if (windows.length === 0) return;
    // Seed offset per act so the acts don't draw the same relative sequence.
    picks.push(...pickCosmetics(seed + i * 7919, [...pool], windows, 1));
  });
  return picks.sort((a, b) => a.atMs - b.atMs);
}
