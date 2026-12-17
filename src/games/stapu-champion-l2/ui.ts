// ui.ts — Stapu Champion · Level 2 draws with the shared Stapu floor art, and
// maps its HUD state onto the big-court board.
import type { StapuCourtBoardData } from '@/components/games/shared/stapu-overlay';
import type { HUDState } from './types';

export * from '@/lib/stapu/stapu-fx';

/** The big-court board's two ladders, from the engine's HUD state. */
export function courtBoardOf(hud: HUDState): StapuCourtBoardData {
  return {
    side: { steps: hud.sideSteps, rungs: hud.sideRungs, closed: hud.sideClosed, now: hud.nowBox === 'side' },
    cross: { steps: hud.crossSteps, rungs: hud.crossRungs, closed: hud.crossClosed, now: hud.nowBox === 'cross' },
  };
}
