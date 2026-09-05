'use client';

/**
 * ProgressSteps — the two-segment progress bar shown on the level-confirm
 * and about-you screens (e.g. "1 · YOUR RUN" / "2 · ABOUT YOU").
 */

import React from 'react';
import type { GamePalette } from '@/config/games/palette';

export interface ProgressStepsProps {
  labels: [string, string];
  /** 1-indexed: which segment is currently lit. */
  activeStep: 1 | 2;
  palette: GamePalette;
}

/** Two-segment step indicator used by the level-confirm + about-you screens. */
export function ProgressSteps({ labels, activeStep, palette }: ProgressStepsProps) {
  return (
    <div className="flex gap-3">
      {labels.map((label, idx) => {
        const step = (idx + 1) as 1 | 2;
        const on = step <= activeStep;
        return (
          <div key={label} className="flex-1 space-y-1.5">
            <div
              className="h-[3px] rounded-full transition-colors duration-300"
              style={{ background: on ? palette.accent : 'rgba(255,255,255,0.15)' }}
            />
            <p
              className="text-[9.5px] font-semibold uppercase tracking-[0.2em]"
              style={{ color: on ? palette.accent : 'rgba(255,255,255,0.35)' }}
            >
              {label}
            </p>
          </div>
        );
      })}
    </div>
  );
}
