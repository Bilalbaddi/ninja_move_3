'use client';
// New for the five-game play-screen house treatment (see FIVE-GAMES-UI-PROMPT §2.6).

import React from 'react';
import { HUD_DISCLAIMER_BOTTOM_CSS } from '@/lib/game/hud-regions';

/**
 * PlaySafetyLine — the one wording, shared by all five: "Avoid if you have
 * active pain. Consult a physician first."
 *
 * Shows through the countdown and the first few seconds of GAME clock, then
 * fades — opacity only, never unmounted, so it never reflows anything else
 * on the bottom edge. `elapsedMs` is each engine's own round-clock elapsed
 * time (not wall clock), so a paused round does not silently age it out.
 */
export interface PlaySafetyLineProps {
  /** Game-clock ms since the round started. */
  elapsedMs: number;
  /** How long it stays fully visible before fading. */
  visibleForMs?: number;
}

const DEFAULT_VISIBLE_MS = 6000;

export function PlaySafetyLine({ elapsedMs, visibleForMs = DEFAULT_VISIBLE_MS }: PlaySafetyLineProps) {
  const show = elapsedMs < visibleForMs;
  return (
    <p
      aria-hidden={!show}
      className={`absolute inset-x-0 z-20 mx-auto max-w-[280px] text-center text-[11px] font-medium leading-snug text-white/75 pointer-events-none transition-opacity duration-700 ${show ? 'opacity-100' : 'opacity-0'}`}
      style={{ bottom: HUD_DISCLAIMER_BOTTOM_CSS }}
    >
      Avoid if you have active pain. Consult a physician first.
    </p>
  );
}

export default PlaySafetyLine;
