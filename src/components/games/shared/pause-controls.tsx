'use client';
// Ported from kriya-v3-main/src/components/games/shared/pause-controls.tsx. Adapted: none.

/**
 * PauseControls — the whole pause surface, in one chunk (Phase 2B, ADR-182).
 *
 * ── WHY THIS WRAPPER EXISTS AT ALL ──
 *
 * It is a loading decision, not a design one. `<GameShell>` imports this
 * dynamically so the pause code stays off the entry route of every assessment;
 * what it must NOT do is defer the MENU's chunk until the moment someone
 * presses pause. That is the one instant in this feature where a stall is
 * visible: the engine freezes immediately either way, but the screen would sit
 * there unchanged while a chunk arrived, which reads as a button that did not
 * work.
 *
 * Putting the button and the menu behind one component puts them in one chunk,
 * and that chunk is fetched when the round STARTS — because the button renders
 * then. By the time anyone can press it, the menu is already local.
 *
 * The two components stay in their own files (§2B.3 names both). This is the
 * seam between them and the shell, and nothing more.
 */

import React from 'react';

import PauseButton from './pause-button';
import PauseMenu from './pause-menu';

export interface PauseControlsProps {
  /** True while the run is frozen: render the menu instead of the button. */
  paused: boolean;
  onPause: () => void;
  onResume: () => void;
  onInstructions: () => void;
  onExit: () => void;
  activityName?: string;
  buttonRef?: React.RefObject<HTMLButtonElement>;
}

export default function PauseControls({
  paused,
  onPause,
  onResume,
  onInstructions,
  onExit,
  activityName,
  buttonRef,
}: PauseControlsProps) {
  if (paused) {
    return (
      <PauseMenu
        onResume={onResume}
        onInstructions={onInstructions}
        onExit={onExit}
        activityName={activityName}
      />
    );
  }
  return <PauseButton onPause={onPause} buttonRef={buttonRef} />;
}
