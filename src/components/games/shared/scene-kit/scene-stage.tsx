'use client';

/**
 * SceneStage — the React end of the scene kit.
 *
 * ── WHY THE COMPONENT IS THIS THIN ──
 *
 * Everything that runs per frame is in `scene-host.ts`, which is plain
 * TypeScript and has no idea React exists. This file does the four things only
 * React can do: own a box in the tree, build the host once, hand it landmarks
 * without re-rendering, and tear it down on unmount. The moment a scene's
 * animation state lives in component state, the loop is at the mercy of the
 * reconciler.
 *
 * ── WHY IT MUST BE REACHED THROUGH `next/dynamic` ──
 *
 * This file statically imports `scene-host`, which statically imports three.js.
 * Anything that imports THIS statically pulls three.js into its own chunk.
 * Every consumer therefore loads it through `next/dynamic` with `ssr: false`.
 */

import React, { useEffect, useRef } from 'react';

import type { LandmarkLike } from './landmark-bridge';
import { createSceneHost, type SceneHost, type SceneWorld } from './scene-host';

export interface SceneStageProps {
  /**
   * Builds the world. Called once per mount.
   *
   * A factory rather than a world, because a world holds three.js objects and
   * one that outlived a mount would be handing a disposed geometry to a new
   * renderer.
   */
  createWorld: () => SceneWorld;
  /**
   * The video the rig matches its `object-cover` crop to.
   *
   * Omit for a backdrop with no camera under it: the rig then treats the
   * container as the frame, which is right when there is no crop to match.
   */
  videoRef?: React.RefObject<HTMLVideoElement>;
  /** Read once per frame. Write it from the pose loop; never set state. */
  landmarksRef?: React.RefObject<readonly LandmarkLike[] | null>;
  /** Freeze the loop — the pause menu is open, or the round has ended. */
  paused?: boolean;
  /** Renderer pixel-ratio cap. See `SceneHostOptions.maxPixelRatio`. */
  maxPixelRatio?: number;
  /**
   * Carry the release mirror (§5.5), which is what a scene over a camera feed
   * needs. Defaults to true because every scene drawn over a player has to.
   *
   * A backdrop with no camera under it has nothing to mirror TO and passes
   * false, so a screenshot of it is not silently handed left for right.
   */
  mirrored?: boolean;
  /**
   * Called with `false` when WebGL could not start.
   *
   * The screen is complete without a world, so this is not an error path — it
   * exists so a caller can skip a scrim that was only there to hold the world
   * back.
   */
  onReady?: (ok: boolean) => void;
}

/**
 * A transparent three.js canvas, full-bleed inside its parent.
 *
 * The stage renders a positioned box and the host inserts its canvas as that
 * box's FIRST child, so anything a caller nests inside `SceneStage` is drawn
 * over the world.
 *
 * @param props See `SceneStageProps`.
 */
export default function SceneStage({
  createWorld,
  videoRef,
  landmarksRef,
  paused = false,
  maxPixelRatio,
  mirrored = true,
  onReady,
}: SceneStageProps): React.ReactElement {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const hostRef = useRef<SceneHost | null>(null);

  // Read at mount and NOT depended on: a media query that changes mid-round
  // would otherwise tear the scene down and rebuild it in the middle of an
  // assessment, which is worse than the motion the player asked to be rid of.
  const createWorldRef = useRef(createWorld);
  createWorldRef.current = createWorld;

  useEffect(() => {
    const container = boxRef.current;
    if (!container) return;

    const reducedMotion =
      typeof window !== 'undefined'
      && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

    const host = createSceneHost({
      container,
      world: createWorldRef.current(),
      video: videoRef?.current ?? null,
      reducedMotion,
      maxPixelRatio,
    });
    hostRef.current = host;
    onReady?.(host !== null);
    if (!host) return;

    // The landmark pump. One rAF of its own rather than a hook into the pose
    // loop: the pose loop belongs to the activity engine and threading a
    // callback through it for every family is exactly the per-activity
    // special-casing this kit exists to avoid. Reading a ref once a frame is
    // free.
    let raf = 0;
    const pump = () => {
      raf = requestAnimationFrame(pump);
      host.setLandmarks(landmarksRef?.current ?? null);
    };
    if (landmarksRef) raf = requestAnimationFrame(pump);

    return () => {
      cancelAnimationFrame(raf);
      host.dispose();
      hostRef.current = null;
    };
    // Mount-scoped on purpose: everything that varies per frame arrives by ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    hostRef.current?.setPaused(paused);
  }, [paused]);

  return (
    <div
      ref={boxRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        transform: mirrored ? 'scaleX(-1)' : undefined,
      }}
    />
  );
}
