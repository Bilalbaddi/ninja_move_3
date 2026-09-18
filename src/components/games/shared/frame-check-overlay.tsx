'use client';
// Ported from kriya-v3-main/src/components/games/shared/frame-check-overlay.tsx. Adapted: none.

/**
 * FrameCheckOverlay — the beat between the instruction cards and the round the
 * player is going back to (Phase 2D, ADR-184).
 *
 * ── IT IS A CHECK, NOT A CEREMONY ──
 *
 * The round underneath is still there: still mounted, still frozen, still
 * holding its score, its reps and its clock. Nothing here restarts anything.
 * All this screen does is re-establish the one fact the detour invalidated —
 * that the player is standing where the camera can see them — and get out of
 * the way.
 *
 * A player who never left their spot should experience this as a transition,
 * not a screen: {@link FRAME_CHECK_HOLD_MS} of continuous framing and it is
 * gone, which is well under a second. Only when the frame is genuinely lost
 * does it escalate — `stage === 'reframing'` — into the calibration screen
 * proper, and even then it is a wait, not a restart.
 *
 * ── THE VOICE ──
 *
 * This is the case Defect 4 was really about. "Step back into frame" appears
 * precisely when the player cannot read the screen, because they have walked
 * out of the camera's view. So the tier-1 line goes through the shared
 * message slot, which speaks it under 2C's cadence. A text-only warning to
 * someone three metres away is not a warning.
 */

import React from 'react';
import { Loader2 } from 'lucide-react';

import Glyph from '@/components/isotropy/glyph';
import { GameMessageSlot } from './game-message-slot';
import { trackingLostMessage } from '@/lib/game/game-message';
import type { DetourStage } from '@/lib/game/instructions-detour';

export interface FrameCheckOverlayProps {
  /** `frame_check` for the beat, `reframing` for the escalated screen. */
  stage: Extract<DetourStage, 'frame_check' | 'reframing'>;
  /** Named so the player knows which round they are going back to. */
  activityName?: string;
  /** Abandon the detour and go back to the pause menu over the same round. */
  onCancel?: () => void;
  /**
   * Why the round is on hold (ADR-218). `'absent'` — nobody was in frame for
   * five seconds and the round paused itself — changes only the words.
   */
  reason?: 'detour' | 'absent';
}

export default function FrameCheckOverlay({
  stage,
  activityName,
  onCancel,
  reason = 'detour',
}: FrameCheckOverlayProps) {
  const escalated = stage === 'reframing';

  return (
    <div
      data-testid="frame-check-overlay"
      data-stage={stage}
      className="absolute inset-0 z-[70] flex flex-col items-center justify-center bg-black/85 p-6 text-center backdrop-blur-sm"
    >
      {/* The tier-1 line, through the one slot — so it is spoken, and so it is
          drawn in exactly the place every other tier-1 message is drawn. */}
      {escalated && (
        <GameMessageSlot
          message={trackingLostMessage('detour-reframe')}
          // The one place that speaks over a frozen round, and the reason the
          // exception exists: the round is paused BECAUSE the player walked
          // away, and this is the line they cannot read from where they are.
          respectPause={false}
        />
      )}

      {!escalated && (
        <>
          <Loader2 className="h-8 w-8 animate-spin text-iso-accent" aria-hidden />
          <h2 className="mt-4 font-heading text-xl font-bold text-slate-50">
            Checking your frame
          </h2>
          <p className="mt-1.5 max-w-sm text-[13px] text-slate-400">
            {activityName
              ? `${activityName} is still on hold — your score and your clock are exactly where you left them.`
              : 'Your score and your clock are exactly where you left them.'}
          </p>
        </>
      )}

      {escalated && (
        <div className="mt-[220px] max-w-sm">
          <h2 className="font-heading text-xl font-bold text-slate-50">
            {reason === 'absent' ? 'Paused. Nobody in frame.' : 'Get back into frame'}
          </h2>
          <p className="mt-1.5 text-[13px] text-slate-400">
            {reason === 'absent'
              ? 'Step back where the camera can see you, head to feet. The round carries on by itself.'
              : 'Stand where the camera can see you — head to feet. Your round picks up from exactly where it paused; nothing has been lost.'}
          </p>
        </div>
      )}

      <p className="mt-6 text-[11px] text-slate-500">
        <Glyph kind="lock" size={13} /> On-device only. Nothing is uploaded.
      </p>

      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          data-testid="frame-check-cancel"
          className="
            mt-5 rounded-xl border border-white/15 px-4 py-3 text-[14px] font-semibold
            text-slate-300 hover:bg-white/5 active:scale-[0.98]
            transition-all duration-200
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70
          "
        >
          Back to the pause menu
        </button>
      )}
    </div>
  );
}
