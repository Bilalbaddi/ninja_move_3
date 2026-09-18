// Ported from kriya-v3-main/src/lib/game/game-message.ts. Adapted: none.
/**
 * game-message — one message slot, three tiers, at most one message on screen
 * (Phase 2D, ADR-184).
 *
 * ── WHAT WENT WRONG ──
 *
 * `runner-layer.tsx` grew three independent message blocks, each with its own
 * hardcoded position and its own `z-30`, and two of them claimed the SAME slot
 * (`top-1/3`). Their conditions are not mutually exclusive — a player who has
 * drifted out of frame is also, by construction, not marching — so on a real
 * phone all three could be up at once, stacked over the action cue. Nothing
 * arbitrated because nothing had been given the job.
 *
 * The other three families have the same shape and have not hit it yet only
 * because they carry fewer messages. So the arbitration lives HERE, in a pure
 * module every family calls, rather than inside the runner where it would be
 * re-invented three more times.
 *
 * ── THE PRIORITY IS THE DESIGN ──
 *
 *   1. TRACKING AND SAFETY — "Step back into frame", "Recenter". If the camera
 *      cannot see the player, nothing else on screen matters, because nothing
 *      else is being measured. This is also the only tier that is SPOKEN
 *      (`game-message-slot.tsx`): it appears exactly when the player is too far
 *      away to read it.
 *   2. THE ACTION CUE — JUMP, SQUAT, the reach prompt. What the player is being
 *      scored on.
 *   3. LOCOMOTION AND IDLE NUDGES — "March in place to move". Encouragement.
 *
 * ── SUPPRESSED, NOT QUEUED ──
 *
 * A lower tier that loses is DROPPED. It is not held and shown when the winner
 * clears. By the time a nudge would get its turn the moment it referred to has
 * passed, and a nudge that arrives three seconds late is worse than one that
 * never arrives — it tells the player to fix something they already fixed.
 *
 * Every caller therefore recomputes its candidates each frame and hands the
 * CURRENT set to {@link pickMessage}. There is no queue anywhere in this file
 * on purpose.
 */

/** Priority band. Lower wins. */
export type MessageTier = 1 | 2 | 3;

/** Tier 1 — tracking and safety. Spoken. */
export const TIER_TRACKING: MessageTier = 1;
/** Tier 2 — the action cue the player is scored on. Never spoken. */
export const TIER_ACTION: MessageTier = 2;
/** Tier 3 — locomotion and idle nudges. Never spoken. */
export const TIER_NUDGE: MessageTier = 3;

/** How the slot paints a message. Not a tier — two tiers can share a tone. */
export type MessageTone = 'alert' | 'action' | 'nudge';

export interface GameMessage {
  tier: MessageTier;
  /**
   * Identity of the message, not of the text.
   *
   * The slot re-announces when this changes, so a cue whose text is stable
   * across two different obstacles must vary the key (the runner passes the
   * obstacle id). Two frames with the same key are the same message still up.
   */
  key: string;
  /** The line itself. Also the utterance, for tier 1. */
  text: string;
  /** Optional second line. Never spoken, at any tier. */
  detail?: string;
  tone?: MessageTone;
  /**
   * Progress 0..1 for a message that carries a countdown (the runner's action
   * cue). Purely presentational.
   */
  progress?: number;
  /** Accent colour override. Defaults are per-tone. */
  color?: string;
  /**
   * Whatever a family needs to paint its own version of this message.
   *
   * ── WHY THE SLOT ALLOWS A BESPOKE BODY AT ALL ──
   *
   * The shared thing is the ARBITRATION, the one region and the voice. It is
   * not the paint. The runner's action cue is a photographic bezel with a
   * fluid `clamp(40px, 11vw, 88px)` label, tuned against a player three metres
   * from a propped phone and argued for at length in `runner-hud.tsx`;
   * replacing it with a generic pill to win a refactor would be a second
   * defect shipped to fix the first.
   *
   * So the slot decides WHICH message and WHERE, and a family may hand it a
   * `renderBody` that reads this. Untyped here on purpose — `game-message.ts`
   * is pure and knows nothing about React.
   */
  payload?: unknown;
}

/** Anything a caller may hand the slot, so call sites can inline `cond && msg`. */
export type MessageCandidate = GameMessage | null | undefined | false;

/**
 * The one message that gets the slot this frame, or null for an empty slot.
 *
 * Lowest tier wins. Within a tier the FIRST candidate wins, so a caller orders
 * its own same-tier messages by listing them in the order it wants them — an
 * explicit, local decision rather than a hidden one.
 */
export function pickMessage(candidates: readonly MessageCandidate[]): GameMessage | null {
  let best: GameMessage | null = null;
  for (const candidate of candidates) {
    if (!candidate) continue;
    if (best === null || candidate.tier < best.tier) best = candidate;
  }
  return best;
}

/**
 * Whether the slot should speak this message.
 *
 * ── WHY ONLY TIER 1 ──
 *
 * An action cue every few seconds becomes noise, and noise is what makes a
 * person mute the tab. A muted player then gets no tier-1 warning either — so
 * speaking tier 2 does not merely add clutter, it costs the tier-1 warning its
 * audience. Speaking ONLY the tier that matters is what keeps the voice worth
 * listening to.
 */
export function isSpeakable(message: GameMessage | null): boolean {
  return message !== null && message.tier === TIER_TRACKING;
}

/** The utterance for a message, or '' when it must not be spoken. */
export function utteranceFor(message: GameMessage | null): string {
  return isSpeakable(message) ? (message as GameMessage).text : '';
}

/** Shorthand for the common tier-1 message, so the wording stays identical. */
export function trackingLostMessage(key = 'tracking-lost'): GameMessage {
  return { tier: TIER_TRACKING, key, text: 'Step back into frame', tone: 'alert' };
}

/**
 * Shorthand for "too far from the camera to score fairly" (ADR-217). Tier 1:
 * while it stands nothing is being scored, exactly like tracking lost, and a
 * player at the back of a room is the one who most needs it spoken.
 */
export function tooFarMessage(key = 'too-far'): GameMessage {
  return {
    tier: TIER_TRACKING,
    key,
    text: 'Come a little closer',
    detail: 'The orbs wait for you — nothing is scored from back there',
    tone: 'alert',
  };
}

/** Shorthand for the drift warning — tier 1 for the same reason. */
export function recenterMessage(key = 'tracking-drift'): GameMessage {
  return {
    tier: TIER_TRACKING,
    key,
    text: 'Recenter',
    detail: 'Move back to your start spot',
    tone: 'alert',
  };
}
