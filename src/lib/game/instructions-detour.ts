// Ported from kriya-v3-main/src/lib/game/instructions-detour.ts. Adapted: none.
/**
 * instructions-detour — "Read the instructions again" is a DETOUR, not a
 * restart (Phase 2D, ADR-184).
 *
 * ── THE SPECIFICATION ERROR THIS CORRECTS ──
 *
 * Phase 2B was told: "coming back from instructions must re-enter calibration,
 * not drop straight into a live round." That sentence is about FRAME SAFETY,
 * and it was implemented as `goToLayer('instructions')` — which unmounts the
 * playing layer, tears the engine down, and walks the flow forward through
 * calibration into a brand-new round. The player lost their score, their reps
 * and their clock for the crime of re-reading a card.
 *
 * Two separable things had been conflated:
 *
 *   · RE-VERIFY THE FRAME. Correct, and kept. The player walked to the phone
 *     and back; the framing they calibrated in is no longer trusted.
 *   · RESTART THE ROUND. Wrong. The round was paused, not abandoned.
 *
 * So the detour never leaves the `'paused'` layer. The playing branch of
 * `<GameShell>` covers `'playing' | 'paused'`, so staying on `'paused'` keeps
 * the layer mounted, the engine alive, the camera up and `PausableClock`
 * accumulating — which is why the whole detour lands in `pausedTotalMs` and
 * none of it in active time, for free and with no new arithmetic.
 *
 * The instruction deck and the frame check are rendered as OVERLAYS above that
 * still-live layer. Nothing re-runs the intake, the intro or the calibration
 * ceremony, because the flow never went anywhere.
 *
 * ── WHY THE STATE MACHINE IS PURE ──
 *
 * The suite is node-only. A detour that lives as three `useState` calls inside
 * a 2,000-line component cannot be asserted at all; the same machine written
 * here can be driven frame by frame with a fake clock, which is how
 * `tests/isotropy/hud-and-detour.test.ts` proves the round is not restarted
 * and that the paused span is charged to `pausedTotalMs`.
 */

import type { FramingState } from './pause-contract';

/**
 * Where the detour is.
 *
 *   · `none`       — not on a detour. The pause menu (or the round) is up.
 *   · `reading`    — the instruction deck is over the frozen round.
 *   · `frame_check`— the brief beat: are they still framed?
 *   · `reframing`  — the check failed. The calibration screen proper, held
 *                    until the frame comes back. Still not a new round.
 */
export type DetourStage = 'none' | 'reading' | 'frame_check' | 'reframing';

/**
 * How long the player must read as framed before the round resumes.
 *
 * Short on purpose. A player who never moved should experience a beat, not a
 * screen: the spec's words are "well under a second". 400 ms of continuous
 * framing is enough to rule out a single lucky detection frame and short
 * enough that the overlay reads as a transition.
 */
export const FRAME_CHECK_HOLD_MS = 400;

/**
 * How long the check will wait before it stops being a beat and becomes the
 * calibration screen proper.
 *
 * Three seconds is roughly the time it takes to walk back from a propped
 * phone. Below that, a player who is simply still walking gets escalated to a
 * screen they did not need; far above it, a player who is genuinely out of
 * frame stares at a spinner that is not telling them anything.
 */
export const FRAME_CHECK_TIMEOUT_MS = 3000;

export interface DetourState {
  stage: DetourStage;
  /** When the current stage began, on the caller's clock. */
  since: number;
  /**
   * When the CURRENT unbroken run of `framed` samples began, or null.
   *
   * Reset to null by any non-`framed` sample, which is what makes the hold
   * continuous rather than cumulative — a player flickering in and out of
   * detection has not steadied, and cumulative counting would call them framed
   * anyway.
   *
   * NULL AND NOT 0: `now` is the caller's clock, and a caller whose clock
   * starts at zero — every test that injects one, and a `performance.now()`
   * read in the first millisecond of a document — would have its first framed
   * sample read back as "no run in progress", so the hold could never start.
   */
  framedSince: number | null;
}

export const DETOUR_IDLE: DetourState = Object.freeze({
  stage: 'none' as DetourStage,
  since: 0,
  framedSince: null,
});

/** Enter the detour: the player chose "Read the instructions again". */
export function openDetour(now: number): DetourState {
  return { stage: 'reading', since: now, framedSince: null };
}

/** The player finished with the deck. The frame check begins. */
export function finishReading(now: number): DetourState {
  return { stage: 'frame_check', since: now, framedSince: null };
}

/**
 * What the caller should do after one framing sample.
 *
 *   · `wait`   — stay on the current stage and sample again.
 *   · `resume` — the frame is good. Resume THE SAME ROUND.
 *   · `escalate` — stop being a beat; show the calibration screen proper.
 */
export type FrameCheckOutcome = 'wait' | 'resume' | 'escalate';

export interface FrameCheckStep {
  state: DetourState;
  outcome: FrameCheckOutcome;
}

/**
 * Advance the frame check by one sample.
 *
 * ── `unknown` IS NOT `lost` ──
 *
 * An engine with no framing probe, or one whose detector has gone quiet,
 * reports `'unknown'`. That must not resume (nothing was verified) and must
 * not escalate to a "step back into frame" screen either (nothing said the
 * player left). It waits, and the timeout below decides — which for an
 * unverifiable engine means the player gets the reframing screen and confirms
 * their own framing there, rather than being told a fact nobody established.
 *
 * @param state The current detour state; must be at stage `frame_check`.
 * @param framing This sample, from `activeActivityFraming()`.
 * @param now `performance.now()`, injected so tests need no timers.
 */
export function stepFrameCheck(
  state: DetourState,
  framing: FramingState,
  now: number,
): FrameCheckStep {
  if (state.stage !== 'frame_check') return { state, outcome: 'wait' };

  if (framing === 'framed') {
    const framedSince = state.framedSince ?? now;
    if (now - framedSince >= FRAME_CHECK_HOLD_MS) {
      return { state: DETOUR_IDLE, outcome: 'resume' };
    }
    return { state: { ...state, framedSince }, outcome: 'wait' };
  }

  // Any non-framed sample breaks the hold. A player who flickers has not
  // steadied, and carrying the old `framedSince` forward would let a run of
  // dropouts accumulate into a pass.
  const broken = { ...state, framedSince: null };
  if (now - state.since >= FRAME_CHECK_TIMEOUT_MS) {
    return { state: { stage: 'reframing', since: now, framedSince: null }, outcome: 'escalate' };
  }
  return { state: broken, outcome: 'wait' };
}

/**
 * Advance the escalated reframing screen by one sample.
 *
 * The same hold, and no timeout: this screen waits as long as it has to. The
 * player's way out of it is to step back into frame, or to pause and exit —
 * both of which leave the round exactly as it was, which is the whole point.
 */
export function stepReframing(
  state: DetourState,
  framing: FramingState,
  now: number,
): FrameCheckStep {
  if (state.stage !== 'reframing') return { state, outcome: 'wait' };
  if (framing !== 'framed') return { state: { ...state, framedSince: null }, outcome: 'wait' };
  const framedSince = state.framedSince ?? now;
  if (now - framedSince >= FRAME_CHECK_HOLD_MS) {
    return { state: DETOUR_IDLE, outcome: 'resume' };
  }
  return { state: { ...state, framedSince }, outcome: 'wait' };
}

/** True while an overlay of the detour is covering the frozen round. */
export function isDetourOpen(state: DetourState): boolean {
  return state.stage !== 'none';
}

/**
 * True while the detour is showing a FRAMING screen rather than the deck.
 *
 * The tier-1 voice speaks on these two stages, and only these two: the player
 * is by definition away from the phone, and a text-only "step back into frame"
 * to someone three metres away is not a warning.
 */
export function isFramingStage(state: DetourState): boolean {
  return state.stage === 'frame_check' || state.stage === 'reframing';
}
