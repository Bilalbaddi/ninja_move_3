'use client';
// Ported from kriya-v3-main/src/components/games/shared/activity-preview.tsx. Adapted: see EDITS in scripts/port-isotropy-flow.mjs.

/**
 * ActivityPreview — the running demo the glass sits on (ADR-180).
 *
 * ── WHAT IT GENERALISES ──
 *
 * ADR-178 put the Final Run's intake card over `FinalRunPreview` in `backdrop`
 * mode, so the film kept running behind the glass and the player was looking
 * at the thing they were about to do rather than at a form on a black page.
 * That was one game's arrangement of one game's component. This is the same
 * arrangement for all four families.
 *
 * ── WHAT IT RENDERS TODAY, AND WHAT SLOTS IN BEHIND IT LATER ──
 *
 * The activity's own demo still, or its demo video where one exists, under the
 * same scrim the Final Run's backdrop mode uses — and, for a family that has
 * one, a live three.js world in front of both.
 *
 * Phase 5 (ADR-194) took the first of those slots. `<ActivityWorld>` renders
 * the family's world when the registry has one and renders NOTHING when it
 * does not, so the still and the film are still what the other nine of the
 * twelve get, and this component's box, scrim, sizing and the intake card in
 * front of it are byte-for-byte what ADR-180 shipped. Phases 6 and 7 add a
 * registry row each and change nothing here.
 *
 * The world goes ON TOP of the film rather than instead of it. The Fish Tap
 * film is a person tapping at fish; the water is what they are tapping in, and
 * a player who sees the water on this screen recognises it when the round
 * starts. If a world ever wants the film gone, that is a registry-level
 * decision and it belongs there, not in a branch here.
 *
 * ── WHERE THE STILL COMES FROM ──
 *
 * `GameConfig`, which every activity already has: `basicInfo.heroImage`, else
 * the first swipe slide. Both are real frames of the movement, authored per
 * family and already shipped. Nothing new is invented, no path is guessed, and
 * an activity with neither renders the scrim alone over the app background —
 * a plain dark field, which is what the screen looked like before ADR-178 and
 * is never a broken image box.
 *
 * ── REDUCED MOTION ──
 *
 * No autoplay. Under `prefers-reduced-motion: reduce` the `<video>` is never
 * mounted — not muted, not paused, not hidden — so nothing downloads and
 * nothing moves. The still is the background, which is what it is for.
 */

import React, { useEffect, useRef, useState } from 'react';

import { getGameConfig } from '@/config/games';

export interface ActivityPreviewProps {
  /** The route game id whose demo should play. */
  gameId: string;
  /**
   * A looping demo video for this activity, if one exists. Optional and
   * usually absent: only the Final Run has been filmed. When absent no
   * `<video>` element is emitted at all — a `src` pointing at a file that is
   * not there is a broken element and a wasted request.
   */
  video?: string;
  /**
   * Override the still. Defaults to the activity's own hero image or its
   * first instruction frame, resolved from its config.
   */
  poster?: string;
  /**
   * What the still shows, for anyone who cannot see it.
   *
   * Empty by default and that is correct behind the intake card: the preview
   * is scenery for a card that carries its own heading and its own question,
   * and announcing the scenery would tell a screen reader nothing it needs.
   *
   * The intro passes a real description, because there the frame IS the
   * screen. It is announced only when the film is not playing — a moving frame
   * marked decorative above it already covers the same scene, and saying it
   * twice tells a screen reader nothing new.
   */
  posterAlt?: string;
  /**
   * The gradient's shape.
   *
   * `card` is heavier at both ends, for a glass card that has to win a
   * contrast contest against the frame behind it. `screen` keeps the middle
   * clear and lands on `--bg` at top and bottom, for the intro, where the
   * frame is the point and only the title needs a ground.
   */
  scrim?: 'card' | 'screen';
  /**
   * How hard the scrim is, 0-1.
   *
   * The default is HEAVIER than the Final Run's backdrop mode, and that is
   * deliberate. ADR-178 tuned `.86 / .52 / .62` against a dawn valley — a
   * landscape, soft, low local contrast. These stills are studio portraits: a
   * lit figure against a bright window, with hard edges running right through
   * where the card's secondary copy sits. At the Final Run's numbers the
   * caption under the gender plates and the footer line were legibly worse
   * than the rest of the card, which is the half of the trade ADR-178 said
   * was NOT the nice-to-have.
   */
  dim?: number;
}

/**
 * The still this activity already ships, or null.
 *
 * `basicInfo.heroImage` first — it is chosen to represent the activity —
 * then the first swipe slide, which is the same family's step 1.
 */
export function previewStillFor(gameId: string): string | null {
  const config = getGameConfig(gameId);
  if (!config) return null;
  return config.isotropySetup?.poster.heroImage ?? config.basicInfo?.heroImage ?? null;
}

/**
 * The demo behind the glass.
 *
 * @param props See {@link ActivityPreviewProps}.
 */
export default function ActivityPreview({
  gameId,
  video,
  poster,
  posterAlt = '',
  dim = 0.74,
  scrim = 'card',
}: ActivityPreviewProps): React.ReactElement {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  /**
   * Read once on mount rather than during render: `window.matchMedia` does not
   * exist on the server, and starting `false` means the server's markup and
   * the first client render agree.
   */
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setReducedMotion(true);
    }
  }, []);

  const still = poster ?? previewStillFor(gameId);
  const showVideo = Boolean(video) && !reducedMotion && !videoFailed;

  /**
   * Autoplay, imperatively.
   *
   * `muted` is set on the element as well as in JSX because React can drop the
   * attribute between render and commit, and an unmuted video is refused
   * autoplay on iOS every time. `play()` rejects when the browser declines —
   * Low Power Mode, a data-saver setting, a background tab — and an unhandled
   * rejection on a screen nobody has interacted with is a console error, so it
   * is caught and turned into the still.
   */
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !showVideo) return;
    let cancelled = false;
    el.muted = true;
    el.play().catch(() => {
      if (!cancelled) setVideoFailed(true);
    });
    return () => {
      // Guards the pause-interrupt AbortError that React 18's double-invoked
      // effects otherwise raise on mount in development.
      cancelled = true;
      el.pause();
    };
  }, [showVideo]);

  return (
    <div
      aria-hidden={posterAlt === '' ? 'true' : undefined}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 0,
        overflow: 'hidden',
        background: 'var(--bg)',
      }}
    >
      {still ? (
        <img
          src={still}
          alt={showVideo ? '' : posterAlt}
          draggable={false}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
      ) : null}

      {showVideo ? (
        <video
          ref={videoRef}
          src={video}
          poster={still ?? undefined}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          disablePictureInPicture
          aria-hidden="true"
          onError={() => setVideoFailed(true)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            // The film must never eat a tap meant for the card over it.
            pointerEvents: 'none',
          }}
        />
      ) : null}

      {/* THE WORLD (ADR-194), when this family has one.
          Above the film, below the scrim: the scrim's whole job is to win the
          contrast contest for the card in front, and a world drawn over it
          would take that back. `mirrored={false}` because there is no camera
          on this screen and so nothing to mirror TO — the mirror convention
          (§5.5) is about agreeing with a player's own image, and there is no
          player here. */}
      {null}

      {/* THE SCRIM. `card` is heavier at both ends and never fully clear in
          the middle — the demo survives, and the card's text still wins the
          contrast contest, which is the balance ADR-178 tuned for the Final
          Run's backdrop mode. `screen` keeps the middle transparent and
          dissolves into `--bg` at both ends, so the intro's frame reads as a
          photograph rather than as a dimmed one. One treatment, two shapes. */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background:
            scrim === 'screen'
              ? 'linear-gradient(180deg, var(--bg) 0%, transparent 24%, transparent 46%, var(--bg) 94%)'
              : `linear-gradient(180deg, rgba(13,15,18,${Math.min(1, dim + 0.16).toFixed(
                  2,
                )}) 0%, rgba(13,15,18,${Math.max(0, dim - 0.06).toFixed(
                  2,
                )}) 34%, rgba(13,15,18,${dim.toFixed(2)}) 62%, var(--bg) 97%)`,
        }}
      />
    </div>
  );
}
