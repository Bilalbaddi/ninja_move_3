// Ported from kriya-v3-main/src/lib/game/calibration-voice.ts. Adapted: none.
/**
 * calibration-voice — one spoken cadence for every calibration path.
 *
 * ── THE RULE THIS ENFORCES ──
 *
 * `speakInstruction` has a module-global 2500 ms cooldown and RETURNS FALSE
 * when it drops the utterance. `CalibrationLayer` was the only path that read
 * that return value; the ninja engines either ignored it or never spoke their
 * guidance at all — Fish Tap and Great Warrior put every correction on screen
 * and nothing through the speaker, to a player standing three metres away who
 * cannot read the screen.
 *
 * Worse, the one engine that did speak (Peacock) latched on the message text:
 *
 *     if (msg === lastGapMsg) return;          // never re-prompts
 *     lastGapMsg = msg;                        // latched even when dropped
 *
 * — so a player stuck on the same gap heard the correction once, at most, and
 * a correction dropped by the cooldown was silently forgotten forever.
 *
 * The contract, from ADR-182 and `CalibrationLayer` lines 467-489:
 *
 *   · speak on CHANGE, then re-prompt every {@link GUIDANCE_REPROMPT_MS} while
 *     the player stays stuck on the same gap;
 *   · advance the state ONLY when speech actually fired, so a dropped line is
 *     retried rather than assumed spoken;
 *   · never narrate every frame.
 *
 * Pure and DOM-free: the caller injects its own `speak`, so the node suite can
 * drive this with a stub and assert the retry.
 */

/** Re-speak the current guidance at most this often while the player is stuck. */
export const GUIDANCE_REPROMPT_MS = 5000;

export interface GuidanceVoice {
  /**
   * Offer `text` to the speaker under the change-or-reprompt cadence.
   *
   * @param text The single most-relevant correction for this frame.
   * @param now `performance.now()`, passed in so the caller's clock is the
   *            only clock and tests need no timers.
   * @returns True if this call actually spoke.
   */
  say(text: string, now: number): boolean;
  /** Forget what was said — call on (re)start, so a retry re-announces. */
  reset(): void;
}

/**
 * Build a guidance voice around a `speak` that reports whether it fired.
 *
 * @param speak Returns true when the utterance was queued, false when dropped
 *              by a cooldown or de-duplicated. `speakInstruction` and the
 *              per-game `speak` both satisfy this.
 * @param repromptMs Override the re-prompt interval. Defaults to
 *                   {@link GUIDANCE_REPROMPT_MS}.
 */
export function createGuidanceVoice(
  speak: (text: string) => boolean,
  repromptMs: number = GUIDANCE_REPROMPT_MS,
): GuidanceVoice {
  let lastSpoken = '';
  let lastSpokenAt = 0;

  return {
    say(text: string, now: number): boolean {
      if (!text) return false;
      const changed = text !== lastSpoken;
      if (!changed && now - lastSpokenAt < repromptMs) return false;
      // The refs advance only on a real utterance. A `false` here means the
      // line was DROPPED, so the next frame is free to try it again — which is
      // the whole difference between a retry and a silently lost instruction.
      if (!speak(text)) return false;
      lastSpoken = text;
      lastSpokenAt = now;
      return true;
    },
    reset(): void {
      lastSpoken = '';
      lastSpokenAt = 0;
    },
  };
}
