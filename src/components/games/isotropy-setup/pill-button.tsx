'use client';

/**
 * PillButton — the full-width, pale, rounded primary CTA shared by every
 * screen of the isotropy-styled pre-game reskin. Colour comes from the
 * caller's `GamePalette`, never a hard-coded hex.
 */

import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { GamePalette } from '@/config/games/palette';

export interface PillButtonProps {
  children: React.ReactNode;
  onClick: () => void;
  palette: GamePalette;
  disabled?: boolean;
  /** Shows the trailing arrow icon. Defaults to true. */
  showArrow?: boolean;
  variant?: 'primary' | 'ghost';
}

/** Full-width rounded pill CTA used across the isotropy-styled reskin screens. */
export function PillButton({
  children,
  onClick,
  palette,
  disabled = false,
  showArrow = true,
  variant = 'primary',
}: PillButtonProps) {
  if (variant === 'ghost') {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="w-full py-3 rounded-full font-semibold text-[13.5px] bg-transparent border transition-all duration-200 active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed"
        style={{ color: '#F3F6F8', borderColor: 'rgba(255,255,255,0.15)' }}
      >
        {children}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="w-full flex items-center justify-center gap-2 py-3.5 rounded-full font-semibold text-[13.5px] transition-all duration-200 active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed"
      style={{ background: palette.ctaTint, color: '#0B0E11' }}
    >
      {children}
      {showArrow && <ArrowRight size={16} />}
    </button>
  );
}
