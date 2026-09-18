'use client';
// Ported from kriya-v3-main/src/components/games/shared/pause-menu.tsx. Adapted: none.

/**
 * PauseMenu — three actions over a frozen frame (Phase 2B, ADR-182).
 *
 * ── WHY EXACTLY THREE, IN EXACTLY THIS ORDER ──
 *
 * §5.1 fixes them: Resume, Read the instructions again, Exit. The order is the
 * order of likelihood. Someone who pressed pause almost always wants to carry
 * on, so Resume is first, largest, and the initially focused control; someone
 * who paused because they had forgotten what they were meant to do wants the
 * instructions; and the person leaving is leaving.
 *
 * ── WHY EXIT DOES NOT ASK ──
 *
 * It does not confirm. An exit that argues with the player is worse than a
 * lost run: the player standing three metres away who has decided to stop has
 * usually already stopped moving, and a modal asking "are you sure?" is a
 * second thing they have to walk over and dismiss. The run is not precious
 * enough to justify that — they can take it again.
 *
 * ── WHY "READ THE INSTRUCTIONS AGAIN" COSTS A FRAME CHECK, NOT A ROUND ──
 *
 * Reading the cards takes a while and the player reads them by walking up to
 * the phone — so by the time they come back, the frame they were calibrated in
 * is not the frame they are standing in. Scoring a round against a stale
 * baseline is exactly the silent-wrong-number failure this release exists to
 * remove, so the frame IS re-verified on the way back.
 *
 * What it does NOT cost is the round (Phase 2D, ADR-184). This action shipped
 * as `goToLayer('instructions')`, which tore the engine down and walked the
 * flow forward into a brand-new round: the player lost their score, their reps
 * and their clock for re-reading a card. It is a DETOUR now — the layer stays
 * `'paused'`, the round stays frozen underneath, and the way back is a brief
 * frame check that resumes it. See `instructions-detour.ts`.
 *
 * ── FOCUS ──
 *
 * The dialog traps focus while it is open and returns it to the pause button
 * on close, so `Escape` keeps toggling rather than falling through to the
 * document. The trap is deliberately small and local: a general-purpose focus
 * library for one dialog with three buttons would be more code than the dialog.
 */

import React, { useCallback, useEffect, useRef } from 'react';

export interface PauseMenuProps {
  /** Resume the run: unfreezes both the store layer and the engine. */
  onResume: () => void;
  /** Back to the instruction cards; returning re-enters calibration. */
  onInstructions: () => void;
  /** Leave the loop for the worlds page. Confirms nothing. */
  onExit: () => void;
  /** Named in the heading so the player knows what they paused. */
  activityName?: string;
}

export default function PauseMenu({
  onResume,
  onInstructions,
  onExit,
  activityName,
}: PauseMenuProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const resumeRef = useRef<HTMLButtonElement>(null);

  // Resume is the likely action, so it is the one already under the player's
  // finger — and under Enter, for anyone on a keyboard.
  useEffect(() => {
    resumeRef.current?.focus();
  }, []);

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Escape') {
        // Escape TOGGLES pause (§2B.3), so from inside the menu it resumes.
        event.preventDefault();
        event.stopPropagation();
        onResume();
        return;
      }
      if (event.key !== 'Tab') return;

      const focusable = dialogRef.current?.querySelectorAll<HTMLButtonElement>('button');
      if (!focusable || focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    },
    [onResume],
  );

  return (
    <div
      className="absolute inset-0 z-[60] flex items-center justify-center bg-black/80 p-6 backdrop-blur-sm"
      data-testid="pause-menu"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Paused"
        onKeyDown={onKeyDown}
        className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0F1522] p-6 text-center"
      >
        <h2 className="font-heading text-2xl font-bold text-slate-50">Paused</h2>
        <p className="mt-1.5 text-[13px] text-slate-400">
          {activityName
            ? `${activityName} is on hold. Your timer and score are frozen.`
            : 'Your timer and score are frozen.'}
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <button
            ref={resumeRef}
            type="button"
            onClick={onResume}
            data-testid="pause-resume"
            className="
              rounded-xl bg-white px-4 py-4 text-[16px] font-bold text-slate-900
              hover:bg-slate-100 active:scale-[0.98] transition-all duration-200
              focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70
            "
          >
            Resume
          </button>

          <button
            type="button"
            onClick={onInstructions}
            data-testid="pause-instructions"
            className="
              rounded-xl border border-white/15 bg-white/5 px-4 py-3.5
              text-[15px] font-semibold text-slate-100
              hover:bg-white/10 active:scale-[0.98] transition-all duration-200
              focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70
            "
          >
            Read the instructions again
          </button>

          <button
            type="button"
            onClick={onExit}
            data-testid="pause-exit"
            className="
              rounded-xl px-4 py-3.5 text-[15px] font-semibold text-slate-400
              hover:bg-white/5 hover:text-slate-200
              active:scale-[0.98] transition-all duration-200
              focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70
            "
          >
            Exit
          </button>
        </div>

        <p className="mt-5 text-[11px] text-slate-500">
          Pausing does not affect your reading.
        </p>
      </div>
    </div>
  );
}
