// Ported from kriya-v3-main/src/config/isotropy/instruction-nav.ts. Adapted: none.
/**
 * instruction-nav.ts — where the instruction deck is, and what moves it
 * (ADR-206, closes F6; rebuilt for the swipe deck, field test 10 Sep 2026).
 *
 * ── WHAT CHANGED ON 10 SEP, AND WHY ──
 *
 * ADR-206 gave the deck four pill buttons — back, hold, next, skip — and a rule
 * that any deliberate act stopped the clock for good. Govind met it on a phone
 * and called the controls "very less intuitive … the user should be able to
 * swipe the instruction card itself, hold card should hold the auto swipe".
 *
 * So the card IS the control now, the way a story card is on every phone:
 *
 *   · swipe left / right on the card → next / previous card;
 *   · tap the card → next (the left edge → previous);
 *   · press and HOLD the card → the auto-advance holds for as long as the
 *     finger is down, and carries on from where it was when it lifts;
 *   · a pause toggle beside the progress bar, and space on a keyboard, hold it
 *     until they are pressed again — the path for a reader who is not holding
 *     the phone, and for assistive tech.
 *
 * ── WHY A HOLD NOW RESUMES ──
 *
 * ADR-206's permanent stop answered "a timer that resumes itself after the
 * reader stopped it is the product deciding they had finished reading". A
 * press-and-hold does not have that problem: the reader decides the end of the
 * hold by lifting their thumb, which is the gesture every story viewer has
 * taught them, and the deck resumes exactly then and not a moment on its own.
 * The pause toggle is the deliberate, lasting stop, and it stays stopped until
 * the same reader starts it again. Steps (swipe, tap, arrows) move the card and
 * leave the clock running on the new one — also the story convention.
 *
 * ── WHY THIS IS A PURE MODULE AND NOT A `useState` IN THE COMPONENT ──
 *
 * `vitest.config.ts` has no JSX transform: a component test cannot be parsed
 * in this project's suite at all, so "render-path defects have to be pinned by
 * testing the pure functions the render depends on". The deck's behaviour
 * lives here, where a test can reach it, and the component holds the markup
 * and the gesture reading.
 */

/** Where the deck is. The component holds one of these and nothing else. */
export interface DeckState {
  /** Index of the card on screen. */
  at: number;
  /** A finger is on the card. The clock waits; lifting it lets it go on. */
  pressed: boolean;
  /** Paused by the toggle (or reduced motion). Holds until resumed. */
  paused: boolean;
  /** The deck is over. `onDone` is owed exactly once. */
  done: boolean;
}

/**
 * What can move the deck.
 *
 * · `tick`    — the card's time ran out. The only action that is not the
 *               reader's, so the only one a press or a pause refuses.
 * · `next`    — swipe left, tap, →.
 * · `back`    — swipe right, tap the left edge, ←.
 * · `press`   — a finger landed on the card.
 * · `release` — it lifted (or the gesture was cancelled).
 * · `pause` / `resume` — the toggle, or space.
 * · `finish`  — the reader left the deck (Skip, or Start on the last card).
 */
export type DeckAction =
  | 'tick'
  | 'next'
  | 'back'
  | 'press'
  | 'release'
  | 'pause'
  | 'resume'
  | 'finish';

/**
 * The deck's opening state.
 *
 * Under `prefers-reduced-motion` it opens PAUSED: no card moves on its own.
 * Swipe, tap and the arrows all still work, and the reader can resume it.
 *
 * @param reducedMotion The reader has asked for less motion.
 */
export function initialDeckState(reducedMotion: boolean): DeckState {
  return { at: 0, pressed: false, paused: reducedMotion, done: false };
}

/** Is the clock running? One definition, for the reducer and the component. */
export function deckRunning(state: DeckState): boolean {
  return !state.pressed && !state.paused && !state.done;
}

/**
 * The next state of the deck.
 *
 * @param state Where the deck is.
 * @param action What happened.
 * @param cardCount How many cards the deck holds.
 * @returns The new state. Returned unchanged — by identity — when the action
 *          does nothing, so a caller can tell "did nothing" from "did
 *          something invisible".
 */
export function reduceDeck(state: DeckState, action: DeckAction, cardCount: number): DeckState {
  // A finished deck is finished. `onDone` fires once and the flow has already
  // started the next layer; a late swipe must not walk back into a screen that
  // is no longer on top.
  if (state.done) return state;

  const last = Math.max(0, cardCount - 1);

  switch (action) {
    case 'tick':
      // The component clears its timer while held or paused, so this is the
      // second of two guards: a tick already in flight when a thumb landed
      // must not move the card out from under it.
      if (!deckRunning(state)) return state;
      if (state.at >= last) return { ...state, done: true };
      return { ...state, at: state.at + 1 };

    case 'next':
      if (state.at >= last) return { ...state, pressed: false, done: true };
      return { ...state, at: state.at + 1, pressed: false };

    case 'back':
      if (state.at <= 0) return state.pressed ? { ...state, pressed: false } : state;
      return { ...state, at: state.at - 1, pressed: false };

    case 'press':
      return state.pressed ? state : { ...state, pressed: true };

    case 'release':
      return state.pressed ? { ...state, pressed: false } : state;

    case 'pause':
      return state.paused ? state : { ...state, paused: true };

    case 'resume':
      return state.paused ? { ...state, paused: false } : state;

    case 'finish':
      return { ...state, pressed: false, done: true };

    default:
      return state;
  }
}

/* ── Reading a gesture ───────────────────────────────────────────────────── */

/** A finger's path over the card, from landing to lifting. */
export interface CardGesture {
  /** Horizontal travel, CSS px, positive to the right. */
  dx: number;
  /** Vertical travel, CSS px. */
  dy: number;
  /** Time on the glass, ms. */
  ms: number;
  /** Where it landed, as a fraction of the card's width (0 = left edge). */
  startX: number;
}

/** A drag further than this, px, is a swipe. */
export const SWIPE_DISTANCE_PX = 56;
/** Or a flick faster than this, px per ms, over at least a short distance. */
export const SWIPE_VELOCITY = 0.45;
/** A contact shorter than this, and nearly still, is a tap. Longer is a hold. */
export const TAP_MS = 240;
/** "Nearly still", px. */
export const TAP_SLOP_PX = 10;
/** The left fraction of the card that steps back on a tap. */
export const TAP_BACK_ZONE = 0.28;

/**
 * What a finished gesture meant.
 *
 * Returns the step to take, or null for a hold — which moves nothing: the
 * press already held the clock, and its release lets it go.
 */
export function readGesture(g: CardGesture): 'next' | 'back' | null {
  const horizontal = Math.abs(g.dx) > Math.abs(g.dy);
  const fast = Math.abs(g.dx) / Math.max(g.ms, 1) > SWIPE_VELOCITY && Math.abs(g.dx) > 24;
  if (horizontal && (Math.abs(g.dx) > SWIPE_DISTANCE_PX || fast)) {
    return g.dx < 0 ? 'next' : 'back';
  }
  const still = Math.abs(g.dx) < TAP_SLOP_PX && Math.abs(g.dy) < TAP_SLOP_PX;
  if (still && g.ms < TAP_MS) return g.startX < TAP_BACK_ZONE ? 'back' : 'next';
  return null;
}
