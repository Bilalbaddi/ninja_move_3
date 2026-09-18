// Ported from kriya-v3-main/src/lib/isotropy/score-card-countdown.ts. Adapted: none.
/**
 * score-card-countdown.ts — the auto-advance clock, as a pure machine
 * (Phase 3, ADR-189).
 *
 * ── WHY THE CLOCK IS NOT JUST TWO useStates ──
 *
 * `final-run-mini-report.tsx` held the countdown in `useState` and cancelled
 * it from three button handlers. That worked, and none of it could be tested:
 * the suite has no JSX transform (ADR-173c), so the ONE rule ADR-175 actually
 * cares about — "an auto-advance the player cannot stop is where autoplay
 * stops being a convenience" — was held by review alone, across a component
 * that is now rendered by all twelve activities rather than by one.
 *
 * So the clock is a reducer over a plain object, and `score-card.test.ts`
 * drives it directly. The component is a `useReducer` and an effect that
 * schedules the next tick; every rule below is asserted, not reviewed.
 *
 * ── THE RULES ──
 *
 *   · No interval, no clock. Outside the loop there is nothing to advance to,
 *     so `secondsLeft` is null and `running` is false from the start.
 *   · Any interaction stops it PERMANENTLY. Not a pause — there is no resume.
 *     A player who reached for the card has taken control of the pace and does
 *     not get it taken back three seconds later.
 *   · It fires exactly once. The tick that reaches zero and a tap on "Next"
 *     both arrive at the same advance, and a loop that started two assessments
 *     because of a race is a worse bug than one that started none.
 */

/** The whole of the clock. */
export interface CountdownState {
  /** Whole seconds remaining, or null when there is no countdown at all. */
  secondsLeft: number | null;
  /** Whether the clock is still ticking. False forever once stopped. */
  running: boolean;
  /** Whether the advance has already been taken. Once, ever. */
  fired: boolean;
}

/**
 * What can happen to the clock.
 *
 *   · `tick`     — one second passed.
 *   · `interact` — the player did something deliberate on the card: a pointer
 *                  down, a key, or focus arriving. All three are the same
 *                  event as far as the clock is concerned.
 *   · `advance`  — the loop is moving on, whether by the clock or by the
 *                  button.
 */
export type CountdownEvent = 'tick' | 'interact' | 'advance';

/**
 * The clock as it starts.
 *
 * @param autoAdvanceSeconds - The loop's interval, or null outside the loop.
 *   The caller passes `AUTO_FLOW_ADVANCE_SECONDS`; this module deliberately
 *   does not import it, so there is no second copy of the ten.
 */
export function countdownInit(autoAdvanceSeconds: number | null): CountdownState {
  const usable =
    autoAdvanceSeconds !== null &&
    Number.isFinite(autoAdvanceSeconds) &&
    autoAdvanceSeconds > 0;
  return {
    secondsLeft: usable ? Math.round(autoAdvanceSeconds as number) : null,
    running: usable,
    fired: false,
  };
}

/**
 * The clock after one event.
 *
 * @param state - Where the clock is now.
 * @param event - What happened.
 * @returns The next state. The same object is never mutated.
 */
export function countdownNext(state: CountdownState, event: CountdownEvent): CountdownState {
  switch (event) {
    case 'interact':
      // Permanent. There is no event that sets `running` back to true, which
      // is the whole point: cancellation the player cannot undo by accident.
      return state.running ? { ...state, running: false } : state;
    case 'advance':
      return state.fired ? state : { ...state, running: false, fired: true };
    case 'tick':
      if (!state.running || state.secondsLeft === null) return state;
      // Floors at zero rather than counting into negatives. A ring reading
      // "−3" is a rendering bug wearing a countdown's clothes.
      return { ...state, secondsLeft: Math.max(0, state.secondsLeft - 1) };
    default:
      return state;
  }
}

/**
 * Whether the clock has reached the moment it advances.
 *
 * Asked by the component's effect rather than folded into `tick`, because the
 * advance is a side effect on the caller — a navigation — and a reducer that
 * navigates is a reducer that cannot be tested without a router.
 *
 * @param state - Where the clock is now.
 */
export function countdownShouldAdvance(state: CountdownState): boolean {
  return state.running && !state.fired && state.secondsLeft !== null && state.secondsLeft <= 0;
}
