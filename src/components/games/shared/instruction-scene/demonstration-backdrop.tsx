'use client';

/**
 * DemonstrationBackdrop — what stands behind the instruction deck for an
 * activity that has a finished 3D demonstration.
 *
 * ── THREE LAYERS, ONE OF THEM OPTIONAL ──
 *
 *   1. The ROOM — a plate (a real, looped frame of a family's own film) or,
 *      for a room no film has a shot of, one the world draws itself
 *      (`settings.ts`).
 *   2. The DEMONSTRATOR — `InstructionBackdrop`'s transparent 3D canvas,
 *      fading in when (and only if) the body has loaded. The instruction
 *      screen never waits on it.
 *   3. If the 3D layer CANNOT run — no WebGL, `?scene=off`, a body that will
 *      not load — the room gives way to this activity's EXISTING 2D backdrop
 *      (`ActivityPreview`), which is the screen that shipped before this
 *      component existed and is always a complete screen on its own.
 *
 * Nothing here decides WHICH activities get this. `showsDemonstration` in
 * `settings.ts` does, and the caller asks it before ever rendering this
 * component (so every other activity's instruction screen is untouched).
 */

import React, { useCallback, useState } from 'react';

import ActivityPreview from '../activity-preview';
import InstructionBackdrop from './instruction-backdrop';
import { sceneFor } from './settings';
import type { DeckState } from './instruction-world';

export interface DemonstrationBackdropProps {
  /** The route game id — also the clip id. */
  gameId: string;
  /** The activity's own demo video, for the fallback — see `ActivityPreview`. */
  film?: string;
  /** The activity's own still, for the fallback — see `ActivityPreview`. */
  poster?: string;
  /** Freeze the demonstration (the deck is off screen, or the app is hidden). */
  paused?: boolean;
  /**
   * The instruction deck's current card and whether its clock runs. An
   * activity whose clip has a chapter per card follows it; the others ignore
   * it and loop as they always have.
   */
  deck?: DeckState | null;
}

/**
 * The room, the demonstrator in it, and this activity's existing backdrop if
 * the demonstrator cannot come.
 *
 * @param props See {@link DemonstrationBackdropProps}.
 */
export default function DemonstrationBackdrop({
  gameId,
  film,
  poster,
  paused = false,
  deck = null,
}: DemonstrationBackdropProps): React.ReactElement {
  const scene = sceneFor(gameId);
  const [failed, setFailed] = useState(false);
  const onReady = useCallback((ok: boolean) => {
    if (!ok) setFailed(true);
  }, []);

  const { plate, drawn } = scene;
  // No room (a studio-set activity) or a failed scene: this activity's
  // existing backdrop, exactly as it rendered before this component existed.
  if ((!plate && !drawn) || failed) {
    return <ActivityPreview gameId={gameId} video={film} poster={poster} dim={0.42} />;
  }

  if (!plate) {
    return (
      <InstructionBackdrop
        gameId={gameId}
        enabled
        paused={paused}
        deck={deck}
        onReady={onReady}
        fallback={
          <div
            aria-hidden="true"
            style={{ position: 'absolute', inset: 0, background: drawn?.backdropCss }}
          />
        }
      />
    );
  }

  return (
    <InstructionBackdrop
      gameId={gameId}
      enabled
      paused={paused}
      deck={deck}
      onReady={onReady}
      fallback={
        <ActivityPreview
          gameId={gameId}
          video={plate.video}
          poster={plate.poster}
          dim={0.22}
        />
      }
    />
  );
}
