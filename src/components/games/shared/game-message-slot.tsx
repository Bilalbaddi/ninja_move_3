'use client';
// Ported from kriya-v3-main/src/components/games/shared/game-message-slot.tsx. Adapted: none.

/**
 * GameMessageSlot — the ONE place a mid-game message may appear, and the only
 * thing on the playing layer with a voice (Phase 2D, ADR-184).
 *
 * ── WHY IT IS SHARED AND NOT PART OF THE RUNNER ──
 *
 * The runner is where the collision was found — three blocks, two of them in
 * the same slot, all `z-30`, no arbitration — but it is not where the bug
 * lives. Every family renders corrections, cues and nudges from independent
 * conditions that can all be true at once. A slot built inside `runner-layer`
 * would fix one family and leave Fish Tap, the Great Warrior and Humanstand to
 * each grow their own copy of it. So it is here, and every family calls it.
 *
 * ── THE VOICE ──
 *
 * Only tier 1 is spoken (`isSpeakable`). The cadence is 2C's, unchanged and
 * deliberately reused rather than reimplemented:
 *
 *   · `speakInstruction` carries a 2500 ms global cooldown and RETURNS FALSE
 *     when it drops the line;
 *   · `createGuidanceVoice` advances its state only on a real utterance, so a
 *     dropped line is retried on the next tick instead of being assumed spoken;
 *   · it re-prompts every `GUIDANCE_REPROMPT_MS` while the same condition
 *     persists, and its own line is stopped the moment it clears (ADR-221).
 *
 * The tick is faster than the cooldown on purpose. It is the retry: a call
 * dropped by the cooldown is simply offered again a few hundred milliseconds
 * later, and fires as soon as the cooldown allows.
 */

import React, { useEffect, useRef } from 'react';
import { AlertTriangle, ArrowUp, Footprints, type LucideIcon } from 'lucide-react';

import {
  isSpeakable,
  type GameMessage,
  type MessageTone,
} from '@/lib/game/game-message';
import { MESSAGE_REGION, MESSAGE_TOP_CSS } from '@/lib/game/hud-regions';
import { speakInstruction } from '@/lib/game/audio-feedback';
import { cancelSpeechOwnedBy } from '@/lib/audio/speech-bus';
import { createGuidanceVoice } from '@/lib/game/calibration-voice';
import { isActiveActivityPaused } from '@/lib/game/pause-contract';

/**
 * How often the voice is offered the current tier-1 line.
 *
 * Well under `speakInstruction`'s 2500 ms cooldown, because this interval is
 * the retry mechanism as much as it is the re-prompt: a line the cooldown
 * dropped is re-offered until it actually fires.
 */
const VOICE_TICK_MS = 400;

const TONE_COLOR: Record<MessageTone, string> = {
  alert: '#ef4444',
  action: '#a9c9d4',
  nudge: '#e8913a',
};

const TONE_ICON: Record<MessageTone, LucideIcon> = {
  alert: AlertTriangle,
  action: ArrowUp,
  nudge: Footprints,
};

/** The speech-bus owner tag for the message slot's voice. */
export const MESSAGE_VOICE_OWNER = 'message';

/** Tone defaults follow the tier when the caller does not say otherwise. */
function toneFor(message: GameMessage): MessageTone {
  if (message.tone) return message.tone;
  if (message.tier === 1) return 'alert';
  return message.tier === 2 ? 'action' : 'nudge';
}

export interface GameMessageSlotProps {
  /** The winner of `pickMessage`, or null for an empty slot. */
  message: GameMessage | null;
  /**
   * Silence the voice without changing what is drawn.
   *
   * The shell passes `false` while a pause menu or an instruction deck is over
   * the round: the message may still be on screen behind it, but speaking over
   * a menu is the single most jarring thing this feature can do (ADR-182).
   */
  speak?: boolean;
  /**
   * Paint this message the family's own way instead of the default pill.
   *
   * The shared thing is the arbitration, the one region and the voice — not
   * the paint. See `GameMessage.payload` for why the runner's action cue keeps
   * its own body. Return `null` to fall back to the default for that message.
   */
  renderBody?: (message: GameMessage) => React.ReactNode;
  /**
   * Stay silent while the running activity is frozen. Default true.
   *
   * The one caller that passes `false` is the frame check, which speaks
   * BECAUSE the round is paused — the player has walked away from the phone
   * and the line telling them to come back is the line they cannot read.
   */
  respectPause?: boolean;
}

/**
 * Speak the current tier-1 message under 2C's cadence.
 *
 * Exported so a family that draws its own chrome can still inherit the voice
 * without inheriting the box.
 */
export function useMessageVoice(
  message: GameMessage | null,
  enabled = true,
  respectPause = true,
): void {
  // Tagged 'message' so clearing the slot can stop THIS voice's line without
  // cutting the activity's own speech (ADR-221).
  const voiceRef = useRef(createGuidanceVoice((text: string) => speakInstruction(text, MESSAGE_VOICE_OWNER)));
  // The rendered message, held in a ref so the interval below can read the
  // latest one without being torn down and recreated on every frame — a
  // re-created interval never reaches its own tick, and the voice would go
  // silent exactly while a message was changing rapidly.
  const messageRef = useRef<GameMessage | null>(message);
  messageRef.current = message;

  const speakable = enabled && isSpeakable(message);

  useEffect(() => {
    if (!speakable) {
      // The condition cleared (or the round was covered). Stop mid-word rather
      // than finishing a sentence about a problem that no longer exists.
      voiceRef.current.reset();
      // Only the slot's own line. Before ADR-221 this was a global cancel, and
      // it ran on mount and every time a tier-1 line cleared — cutting the
      // activity's "Go!" and switch-leg lines mid-word.
      cancelSpeechOwnedBy(MESSAGE_VOICE_OWNER);
      return;
    }
    const voice = voiceRef.current;
    const offer = () => {
      const current = messageRef.current;
      if (!current || !isSpeakable(current)) return;
      // Read at tick time rather than subscribed to: the pause bus is a module
      // singleton with no React binding here, and a 400 ms read is more than
      // fast enough for "do not talk over the menu" (ADR-182). Every family
      // inherits this without threading a prop it does not otherwise have.
      if (respectPause && isActiveActivityPaused()) return;
      voice.say(current.text, performance.now());
    };
    offer();
    const id = window.setInterval(offer, VOICE_TICK_MS);
    return () => window.clearInterval(id);
  }, [speakable, respectPause]);

  // A different tier-1 line while the slot stays speakable must re-announce
  // immediately rather than waiting out the re-prompt timer. `GuidanceVoice`
  // already speaks on change; this only makes the change visible to it at the
  // moment it happens instead of on the next tick.
  const key = speakable ? (message as GameMessage).key : '';
  useEffect(() => {
    if (!key) return;
    const current = messageRef.current;
    if (current) voiceRef.current.say(current.text, performance.now());
  }, [key]);
}

/**
 * Render the single message, in the single reserved region.
 *
 * Returns null for an empty slot — an empty region draws nothing at all, so a
 * quiet moment is a quiet screen.
 */
export function GameMessageSlot({
  message,
  speak = true,
  renderBody,
  respectPause = true,
}: GameMessageSlotProps) {
  useMessageVoice(message, speak, respectPause);

  if (!message) return null;

  const custom = renderBody?.(message) ?? null;

  return (
    <div
      data-testid="game-message-slot"
      data-tier={message.tier}
      className="pointer-events-none absolute z-30 flex flex-col items-center"
      style={{
        left: MESSAGE_REGION.x,
        right: MESSAGE_REGION.x,
        top: MESSAGE_TOP_CSS,
      }}
    >
      {custom ?? <DefaultMessageBody message={message} />}
    </div>
  );
}

/** The pill every family gets unless it supplies a `renderBody` of its own. */
export function DefaultMessageBody({ message }: { message: GameMessage }) {
  const tone = toneFor(message);
  const color = message.color ?? TONE_COLOR[tone];
  const Icon = TONE_ICON[tone];
  // Tier 2 is the action cue and is the largest type on the screen: it is what
  // the player is being scored on and they are reading it at three metres.
  const big = message.tier === 2;

  return (
      <div
        key={message.key}
        className="motion-safe:animate-cue-pop flex max-w-full flex-col items-center gap-1 rounded-2xl px-5 py-3 text-center backdrop-blur-md [will-change:transform]"
        style={{
          background: 'rgba(15, 21, 34, 0.82)',
          border: `2px solid ${color}`,
          boxShadow: `0 0 24px ${color}33`,
        }}
      >
        <div className="flex items-center gap-2.5">
          <Icon
            size={big ? 34 : 24}
            color={color}
            strokeWidth={2.5}
            style={{ flexShrink: 0 }}
          />
          <p
            className="font-heading font-black uppercase leading-tight tracking-wide"
            style={{
              color,
              fontSize: big ? 'clamp(30px, 9vw, 56px)' : 'clamp(19px, 5.5vw, 28px)',
              textShadow: '0 2px 8px rgba(0,0,0,0.9)',
            }}
          >
            {message.text}
          </p>
        </div>
        {message.detail && (
          <p className="text-[13px] font-semibold leading-snug text-slate-300">
            {message.detail}
          </p>
        )}
        {typeof message.progress === 'number' && (
          <div className="mt-1 h-2 w-40 max-w-full overflow-hidden rounded-full bg-black/50">
            <div
              className="h-full rounded-full transition-[width] duration-75"
              style={{
                width: `${Math.round(Math.max(0, Math.min(1, message.progress)) * 100)}%`,
                background: color,
              }}
            />
          </div>
        )}
      </div>
  );
}

export default GameMessageSlot;
