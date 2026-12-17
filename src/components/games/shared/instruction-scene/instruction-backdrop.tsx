'use client';

/**
 * InstructionBackdrop — the one boundary a caller needs to know.
 *
 * ── WHAT A CALLER GETS ──
 *
 * "This activity, this box, and here is what to show instead." It renders the
 * caller's existing 2D backdrop, and — if a clip exists, if the chunk loads,
 * if WebGL starts and if the body arrives — fades a 3D demonstration in over
 * it. Any one of those failing leaves the screen exactly as it is today.
 *
 * ── THE THREE THINGS THAT MUST NEVER HAPPEN ──
 *
 * 1. **three.js must not enter the caller's bundle.** `next/dynamic` with
 *    `ssr: false`.
 * 2. **The camera must not be delayed.** This screen sits immediately before
 *    calibration and competes for the network with the MediaPipe WASM the next
 *    screen needs. So the chunk is not even requested until the browser is
 *    idle — `requestIdleCallback`, with a short timeout as its floor.
 * 3. **Nothing may reach a reader when disabled.** With `enabled` false this
 *    component returns the fallback and never touches `import()`.
 *
 * ── REDUCED MOTION ──
 *
 * Handled below the boundary, not here. `scene-host` renders a reduced-motion
 * world once and stops, and `instruction-world` poses it at the clip's
 * authored still.
 */

import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';

import { sceneDisabledByUrl } from '../scene-kit/scene-probe';
import type { DeckState } from './instruction-world';

const InstructionStage = dynamic(() => import('./instruction-stage'), { ssr: false });

/** How long to wait for an idle callback before giving up and loading anyway. */
const IDLE_TIMEOUT_MS = 2500;

export interface InstructionBackdropProps {
  /** The activity to demonstrate. */
  gameId: string;
  /**
   * What the screen shows today, and what it keeps showing until — and unless —
   * the 3D layer is ready. Rendered underneath the scene, never replaced, so a
   * scene that dies mid-loop leaves a complete screen behind it.
   */
  fallback: React.ReactNode;
  /** Off by default — a caller turns this on per activity. */
  enabled?: boolean;
  /** Freeze the loop. */
  paused?: boolean;
  /** Renderer pixel-ratio cap; see `SceneHostOptions.maxPixelRatio`. */
  maxPixelRatio?: number;
  /**
   * Called with `true` the moment the 3D layer is on screen, and with `false`
   * when it will never be.
   */
  onReady?: (ok: boolean) => void;
  /** Pose at this millisecond instead of looping. Dev harness only. */
  freezeAtMs?: number | null;
  /** The instruction deck's card and clock, for a clip played by the deck. */
  deck?: DeckState | null;
}

/** True once the browser has nothing better to do, or `IDLE_TIMEOUT_MS` passes. */
function useIdle(active: boolean): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!active) return;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (h: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const h = win.requestIdleCallback(() => setIdle(true), { timeout: IDLE_TIMEOUT_MS });
      return () => win.cancelIdleCallback?.(h);
    }
    // Safari has no requestIdleCallback. A timeout is a worse signal but it is
    // still off the first paint, which is the part that matters.
    const t = window.setTimeout(() => setIdle(true), IDLE_TIMEOUT_MS);
    return () => window.clearTimeout(t);
  }, [active]);
  return idle;
}

/**
 * The activity's demonstration, over the caller's own backdrop.
 *
 * @param props See `InstructionBackdropProps`.
 */
export default function InstructionBackdrop({
  gameId,
  fallback,
  enabled = false,
  paused = false,
  maxPixelRatio,
  onReady,
  freezeAtMs = null,
  deck = null,
}: InstructionBackdropProps): React.ReactElement {
  const [killed, setKilled] = useState(false);
  const [ready, setReady] = useState(false);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    // `?scene=off` is a kill switch and is deliberately not gated on NODE_ENV.
    if (sceneDisabledByUrl(window.location.search)) {
      setKilled(true);
      onReadyRef.current?.(false);
    }
  }, []);

  const armed = enabled && !killed;
  const idle = useIdle(armed);

  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      {fallback}
      {armed && idle && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            opacity: ready ? 1 : 0,
            // Long enough to read as the scene arriving rather than as a flash,
            // short enough that a reader who glanced away does not miss it.
            transition: 'opacity 420ms ease-out',
            pointerEvents: 'none',
          }}
        >
          <InstructionStage
            clipId={gameId}
            paused={paused}
            maxPixelRatio={maxPixelRatio}
            freezeAtMs={freezeAtMs}
            deck={deck}
            onReady={(ok) => {
              setReady(ok);
              onReady?.(ok);
            }}
          />
        </div>
      )}
    </div>
  );
}
