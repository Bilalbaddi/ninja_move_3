/**
 * finale.ts — pure, DOM-free maths for the two-beat special-moment card
 * (a held moment, then the payoff), shared by every game's in-play story
 * layer. Nothing here changes cue timing, cue count, decoy rate or any
 * point value: `specialStartMs`/`specialEndMs` are always read from the
 * engine's own constants by the caller, never re-declared here.
 *
 * The "hold" is the existing gap immediately before the special moment —
 * this module only describes a CANDIDATE window ending exactly at
 * `specialStartMs`; whether a real gap that long actually exists in a
 * game's own cue schedule is for the caller to measure (see
 * `shouldShowHold`) and is never invented here.
 */

/** The hold window never renders over a schedule gap shorter than this. */
export const HOLD_MIN_GAP_MS = 900;
/** Candidate hold-window length — bracketed against the real gap by the caller. */
const HOLD_WINDOW_MS = 900;

export interface FinaleWindows {
  holdStart: number;
  holdEnd: number;
  rushStart: number;
  /** Exactly the engine's own `specialEndMs` — the rush window never
   *  outlives the special moment it announces. */
  rushEnd: number;
}

/** `p`/window fields are all elapsed-ms, the same unit as `specialStartMs`. */
export function finaleWindows(sessionMs: number, specialStartMs: number, specialEndMs: number): FinaleWindows {
  const start = Math.max(0, Math.min(sessionMs, specialStartMs));
  const end = Math.max(start, Math.min(sessionMs, specialEndMs));
  return {
    holdStart: Math.max(0, start - HOLD_WINDOW_MS),
    holdEnd: start,
    rushStart: start,
    rushEnd: end,
  };
}

/** True only for `p` (elapsed ms) inside the candidate hold window. */
export function isHeldBeat(p: number, w: FinaleWindows): boolean {
  if (!Number.isFinite(p)) return false;
  return p >= w.holdStart && p < w.holdEnd;
}

/** True for `p` (elapsed ms) inside the rush window — exactly the engine's
 *  own special-moment window, never re-derived or moved. */
export function isRush(p: number, w: FinaleWindows): boolean {
  if (!Number.isFinite(p)) return false;
  return p >= w.rushStart && p < w.rushEnd;
}

/** Whether the ACTUAL gap (measured by the caller against its own cue
 *  schedule) immediately before the special moment is long enough to show
 *  a hold card at all. Below this, rendering a hold card would occlude or
 *  outrun the previous cue's own response window — skip it and say so. */
export function shouldShowHold(actualGapMs: number): boolean {
  return Number.isFinite(actualGapMs) && actualGapMs >= HOLD_MIN_GAP_MS;
}
