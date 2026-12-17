'use client';

/**
 * InstructionStage — the heavy half. Everything three.js is behind this module.
 *
 * ── NOTHING MAY IMPORT THIS STATICALLY ──
 *
 * It pulls `scene-stage`, which pulls three.js, and it pulls `GLTFLoader` and
 * `SkeletonUtils` on top. `instruction-backdrop.tsx` is the one boundary, it
 * uses `next/dynamic` with `ssr: false`, and it is the only file that may name
 * this one.
 *
 * ── THE MODEL LOAD IS HERE AND IT IS NOT AWAITED BY ANYTHING VISIBLE ──
 *
 * The world cannot be built until the body has arrived, so this component holds
 * the load — and holds NOTHING on screen while it runs. It renders null until
 * the body resolves; the backdrop above it keeps showing the 2D fallback that
 * was already there.
 */

import React, { useEffect, useRef, useState } from 'react';

import SceneStage from '../scene-kit/scene-stage';
import type { SceneWorld } from '../scene-kit/scene-host';
import { loadBody, type LoadedBody } from './body-loader';
import { createInstructionWorld, type DeckState } from './instruction-world';
import { clipFor } from './clips/registry';
import { sceneFor } from './settings';

export interface InstructionStageProps {
  /** The activity whose clip should play. No clip for it means no scene. */
  clipId: string;
  /** Freeze the loop. */
  paused?: boolean;
  /** Renderer pixel-ratio cap; see `SceneHostOptions.maxPixelRatio`. */
  maxPixelRatio?: number;
  /** Called once the body has loaded and the scene is about to appear. */
  onReady?: (ok: boolean) => void;
  /**
   * Pose at this millisecond instead of running the loop. Dev harness only.
   *
   * Delivered to the world through a ref rather than by rebuilding it, so
   * scrubbing does not tear down and re-create a skeleton sixty times a second.
   */
  freezeAtMs?: number | null;
  /**
   * Which instruction card is up and whether the deck is running. Only a clip
   * with chapters reads it (`ClipChapter`); it plays that card's chapter and
   * stops with the deck. Read through a ref, so a card change never rebuilds
   * the world.
   */
  deck?: DeckState | null;
}

/**
 * Dev builds only: `window.__instructionSceneT = <ms>` freezes whichever scene
 * is mounted at that clip time, so a screenshot of the REAL card flow can pick
 * the exact pose. Always null in production.
 */
function devSceneTime(): number | null {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return null;
  const t = (window as Window & { __instructionSceneT?: unknown }).__instructionSceneT;
  return typeof t === 'number' && Number.isFinite(t) ? t : null;
}

/**
 * The 3D instruction layer, or nothing.
 *
 * @param props See `InstructionStageProps`.
 */
export default function InstructionStage({
  clipId,
  paused = false,
  maxPixelRatio,
  onReady,
  freezeAtMs = null,
  deck = null,
}: InstructionStageProps): React.ReactElement | null {
  const [body, setBody] = useState<LoadedBody | null>(null);
  const clip = clipFor(clipId);
  // Which body and which room (settings.ts). Stable per clip id, and the stage
  // is keyed on the clip id, so it cannot change under a mounted world.
  const scene = sceneFor(clipId);

  // Held in a ref so a re-render cannot fire it twice, and read by the factory
  // rather than closed over, so `createWorld` is stable across renders.
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const freezeRef = useRef(freezeAtMs);
  freezeRef.current = freezeAtMs;
  const deckRef = useRef(deck);
  deckRef.current = deck;

  useEffect(() => {
    if (!clip) {
      onReadyRef.current?.(false);
      return;
    }
    let alive = true;
    void loadBody(scene.rig)
      .then((loaded) => {
        if (alive) setBody(loaded);
      })
      .catch(() => {
        // A body that will not load is a screen with its 2D backdrop, which is
        // the screen that shipped before this phase. Nothing to recover and
        // nothing a reader should be told.
        if (alive) onReadyRef.current?.(false);
      });
    return () => {
      alive = false;
    };
    // `scene.rig` is a frozen module constant per clip id, so `clip` already
    // carries every change that could move it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip]);

  // Ready is reported by the STAGE, not by the body arriving: a body with no
  // WebGL context to draw it in is not a scene, and the caller must be told
  // so it can put its fallback back.

  if (!body || !clip) return null;

  return (
    <SceneStage
      // ── THE KEY IS LOAD-BEARING: WITHOUT IT THE CLIP NEVER CHANGES ──
      //
      // `SceneStage` calls `createWorld` once, when it mounts, and the world
      // closes over the clip it was handed. Keying on the id remounts the
      // stage, which is the only thing that rebuilds the world.
      key={clipId}
      createWorld={(): SceneWorld =>
        createInstructionWorld(
          body, clip, () => freezeRef.current ?? devSceneTime(), scene.setting, () => deckRef.current,
        )}
      paused={paused}
      maxPixelRatio={maxPixelRatio}
      // No camera feed under this scene, so there is nothing to mirror TO.
      mirrored={false}
      onReady={(ok) => onReadyRef.current?.(ok)}
    />
  );
}
