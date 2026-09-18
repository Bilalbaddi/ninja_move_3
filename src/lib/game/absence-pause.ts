// Ported from kriya-v3-main/src/lib/game/absence-pause.ts. Adapted: none.
/**
 * absence-pause.ts — pause the round when nobody has been in frame for five
 * seconds (ADR-218).
 *
 * Govind, 10 Sep: "Nobody in screen for 5 secs, should pause the game." On
 * the phone he walked out of shot mid-round; the engine said "Step back into
 * frame" and the clock kept running, so the round ended on time spent in
 * another room and scored it.
 *
 * The decision is pure, so it can be tested; the shell polls the running
 * engine's framing probe (`activeActivityFraming`, the same one the pause
 * detour's frame check reads) and, when this says so, pauses exactly as the
 * pause button does — and then waits on the frame check, which resumes the
 * SAME round the moment the player is back and steady. Nothing is deducted;
 * the gap lands in `pausedTotalMs`, not in active time.
 *
 * ── WHAT COUNTS AS "NOBODY" ──
 *
 * Only `'lost'`: the detector is running and has seen no body for longer than
 * `FRAMING_PRESENT_MS`. `'unknown'` — the detector is not sampling at all, as
 * between phases or before the camera is up — neither counts nor resets,
 * because it says nothing about the player. `'framed'` resets.
 */

import type { FramingState } from './pause-contract';

/** How long nobody may be in frame before the round pauses. */
export const ABSENCE_PAUSE_MS = 5000;

/** The absence being timed, if any. */
export interface AbsenceState {
  /** When the current unbroken absence began, or null. */
  lostSince: number | null;
}

/** No absence under way. */
export const ABSENCE_IDLE: AbsenceState = Object.freeze({ lostSince: null });

/**
 * One poll.
 *
 * @param state The absence so far.
 * @param framing The running engine's framing right now.
 * @param now A real monotonic timestamp (`performance.now()`).
 * @returns The next state, and whether to pause now. `pause` is true once per
 *   absence: the state resets when it fires.
 */
export function stepAbsence(
  state: AbsenceState,
  framing: FramingState,
  now: number,
): { state: AbsenceState; pause: boolean } {
  if (framing === 'framed') return { state: ABSENCE_IDLE, pause: false };
  if (framing === 'unknown') return { state, pause: false };
  const lostSince = state.lostSince ?? now;
  if (now - lostSince >= ABSENCE_PAUSE_MS) return { state: ABSENCE_IDLE, pause: true };
  return { state: { lostSince }, pause: false };
}
