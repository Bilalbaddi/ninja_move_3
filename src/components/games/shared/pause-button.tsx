'use client';
// Ported from kriya-v3-main/src/components/games/shared/pause-button.tsx. Adapted: none.

/**
 * PauseButton — the one control that is allowed to be large (Phase 2B,
 * ADR-182).
 *
 * ── WHY IT IS THIS BIG ──
 *
 * Every other control in this product is sized for a thumb on a held phone.
 * This one is not, because the player using it is standing two to three metres
 * away from a propped-up phone with their arms over their head — that is the
 * whole premise of the product (ADR-175). At that distance a 44 px target is
 * not a small target, it is an invisible one: the player has to walk in,
 * squint, and by the time they have found it the thing they wanted to pause
 * has happened.
 *
 * So it is {@link SIZE_PX} across, high-contrast, and in the same corner in all
 * twelve activities. "Consistent corner" is doing as much work as the size: a
 * player who has learned where pause lives in Fish Tap should not have to look
 * for it in the Great Warrior.
 *
 * ── WHY TOP-LEFT ──
 *
 * Top-right is the exit. Putting the two together is how someone who meant to
 * take a breath quits their run instead, and this flow has no confirmation on
 * exit by design (§5.1) — so the only protection is distance.
 *
 * ── WHY THE CORNER IS NOW A DECLARED REGION (Phase 2D, ADR-184) ──
 *
 * It shipped as `absolute top-3 left-3`, and every one of the twelve already
 * had a chip there — the level chip read "…DER" on a phone with its left half
 * under this button. The position now comes from {@link PAUSE_REGION}, which
 * `hud-layout.test.ts` asserts is disjoint from every other HUD element of all
 * twelve. The button did not move and did not shrink; the other things did.
 * Shrinking it was never available — see above.
 */

import React from 'react';
import { Pause } from 'lucide-react';

import { PAUSE_REGION, PAUSE_SIZE_PX } from '@/lib/game/hud-regions';

/**
 * Edge length in CSS pixels.
 *
 * 72 rather than the platform's 44 pt minimum: the minimum is a reachability
 * floor for a held device, and this control is used at arm's length or beyond.
 *
 * Re-exported from `hud-regions` so the drawn button and the reserved region
 * are the same number rather than two numbers that agree today.
 */
export const SIZE_PX = PAUSE_SIZE_PX;

export interface PauseButtonProps {
  onPause: () => void;
  /** Focus lands here when the menu closes, so `Escape` can toggle again. */
  buttonRef?: React.RefObject<HTMLButtonElement>;
}

export default function PauseButton({ onPause, buttonRef }: PauseButtonProps) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onPause}
      aria-label="Pause"
      data-testid="pause-button"
      style={{
        width: SIZE_PX,
        height: SIZE_PX,
        left: PAUSE_REGION.x,
        // The notch inset moves the whole top band down together, so carrying
        // it here keeps the region's arithmetic true on a device that has one.
        top: `calc(${PAUSE_REGION.y}px + env(safe-area-inset-top, 0px))`,
      }}
      className="
        absolute z-50
        rounded-2xl
        bg-black/55 border border-white/20
        text-slate-100 hover:text-white
        hover:bg-black/75 active:scale-95
        backdrop-blur-md
        transition-all duration-200
        flex items-center justify-center
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70
      "
    >
      <Pause size={32} strokeWidth={2.5} />
    </button>
  );
}
