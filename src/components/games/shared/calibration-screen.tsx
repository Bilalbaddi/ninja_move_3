'use client';
// Ported from kriya-v3-main/src/components/games/shared/calibration-screen.tsx. Adapted: none.

/**
 * CalibrationScreen — the framing screen, for all twelve (ADR-188).
 *
 * ── WHAT THIS IS ──
 *
 * `runner/runner-layer.tsx`'s calibration overlay, lifted out whole. Govind
 * named that screen as the one he wants everywhere, so this is it: the same
 * heading and one line of guidance, the same mirrored circular self-view, the
 * same progress ring around it, the same percentage and live status line, the
 * same privacy sentence, the same retry on a timeout. The Final Run renders
 * through this component too, so the reference and the copies cannot drift.
 *
 * ── WHAT IT REPLACES ──
 *
 * Two older screens, not one. `calibration-layer.tsx` (the shell's, for
 * `balance-3`, `balance-4` and everything outside the ninja registry) and
 * `calibration-overlay.tsx` (the ported ninja layers' own, which the shell
 * hands straight past). Both drew a checklist of joint names, a list of
 * posture gates and a thin blue progress bar under a "Position Check" card.
 * They carried more than the Final Run's screen and read as an older, busier
 * product, which is the whole of the brief this phase answers.
 *
 * Two of those pieces are gone on purpose and one is not:
 *
 *   · The checklists and gate lists are REMOVED. They restate, as a grid of
 *     internal joint names, what the live status line already says as a
 *     sentence — 2C's ladder produces "Step back so your legs and feet are
 *     fully visible", which is the actionable form of the same fact. "Left
 *     Ankle: unchecked" is a debugging view, and a player three metres away
 *     cannot read it anyway.
 *   · The linear progress bar is REMOVED; the ring is the progress now.
 *   · The health disclaimer STAYS. Dropping a health notice to make a screen
 *     tidier is not a presentation decision, and the Final Run — which had
 *     none here — gaining one is the safe direction for that inconsistency to
 *     resolve in.
 *
 * ── TWO WAYS TO SHOW THE PLAYER THEMSELVES ──
 *
 * The Final Run and the shell's `CalibrationLayer` own the camera, so they
 * hand this screen a ref and it mounts the `<video>` itself. The twenty-seven
 * ported ninja layers do not: each already draws its OWN full-bleed mirrored
 * feed with the pose canvas over it, and `CalibrationOverlay` has always been
 * chrome painted on top of that.
 *
 * Rather than thread a MediaStream through twenty-seven components — which
 * would be rewriting what calibration DOES in order to change how it looks —
 * the ref is optional. Without one the screen switches to `cutout`: the circle
 * is a transparent hole and the scrim around it is painted by a 9999px spread
 * `box-shadow` on the hole itself. The player sees their own mirrored
 * self-view in a circle with the ring around it — the same picture, by the
 * same means, using the video that was already on screen.
 *
 * The spotlight is a `box-shadow` rather than a `mask-image` because a mask
 * needs the circle's viewport coordinates and the circle is laid out by flex.
 * The shadow needs nothing but the element it is on.
 *
 * ── WHAT THIS COMPONENT DOES NOT DO ──
 *
 * It decides nothing. Every threshold, the lock discipline, the two-way
 * distance guidance, the single-leg gate and the spoken cadence are 2C's
 * (ADR-182) and stay exactly where they are — this screen is handed a
 * progress number and a sentence and paints them. If a future change to what
 * calibration DECIDES arrives as an edit to this file, it is in the wrong
 * file.
 *
 * ── THE DOORS ──
 *
 * `children` is where ADR-170's seated route and ADR-182's Humanstand exit
 * go. They are the callers' business because only the caller knows how many
 * attempts have failed and whether this rung is single-leg, and they sit
 * ABOVE the disclaimer rather than below it because a reader who has spent
 * ninety seconds failing to fit in frame has already read everything else.
 */

import React, { type MutableRefObject, type ReactNode } from 'react';

import Glyph from '@/components/isotropy/glyph';
import { HealthDisclaimer } from '@/components/shared/health-disclaimer';

/**
 * The ring's circumference, for `strokeDasharray`.
 *
 * 2π × 47 is 295.31. The runner's overlay has used the rounded 295 since
 * ADR-173 and it is kept to the digit: the two thirds of a pixel it loses at
 * the top of the arc are invisible, and changing it would be a silent visual
 * diff on the one screen this phase is trying to hold still.
 */
const RING_CIRCUMFERENCE = 295;

export interface CalibrationScreenProps {
  /** The heading. Two or three words, e.g. "Stand back". */
  title: string;
  /** One line under it, telling the player what to do about it. */
  guidance: string;
  /**
   * The live camera element, for a caller that owns the camera.
   *
   * The screen renders the `<video>` and hands it back through this ref; the
   * caller attaches the stream and the pose detector reads from the same
   * element. Its CSS size is 160px square and its `videoWidth` is whatever the
   * camera gives — the detector reads the latter, so making the view circular
   * changes nothing about what is detected.
   *
   * OMIT IT when the caller already draws a full-bleed mirrored feed behind
   * this screen. The circle becomes a transparent window onto it and the scrim
   * is painted around the window. See the docblock above.
   */
  videoRef?: MutableRefObject<HTMLVideoElement | null>;
  /** How far calibration has got, 0..1. Drives the ring and the percentage. */
  progress: number;
  /** The live status line. 2C's guidance, verbatim — never reworded here. */
  statusMessage: string;
  /** The attempt has timed out; offer the retry. */
  isTimedOut?: boolean;
  /** Start the attempt again. Required when `isTimedOut` can become true. */
  onRetry?: () => void;
  /**
   * Leave the activity.
   *
   * Every screen in this flow has a visible way out. A calibration screen with
   * no exit is the worst version of that rule to break, because it is the one
   * screen a player can be stuck on through no fault of their own.
   */
  onExit?: () => void;
  /** The alternative routes, when the caller has one to offer. */
  children?: ReactNode;
}

/**
 * The framing screen.
 *
 * @param props See {@link CalibrationScreenProps}.
 */
export default function CalibrationScreen({
  title,
  guidance,
  videoRef,
  progress,
  statusMessage,
  isTimedOut = false,
  onRetry,
  onExit,
  children,
}: CalibrationScreenProps): React.ReactElement {
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);

  /** No ref means the caller's own feed is behind us — cut a hole in the scrim. */
  const cutout = videoRef == null;

  /**
   * Everything except the circle sits a layer up.
   *
   * In cutout mode the scrim IS a 9999px spread shadow on the circle, and a
   * shadow paints over anything earlier in the stacking order — which is the
   * heading and its guidance line. One z-index on the content and one on the
   * circle keeps the order right in both modes.
   */
  const above: React.CSSProperties = { position: 'relative', zIndex: 1 };

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 30,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 24px calc(24px + env(safe-area-inset-bottom))',
        textAlign: 'center',
        // In cutout mode the hole's shadow paints the ground, so a background
        // here would cover the very feed the hole exists to reveal.
        ...(cutout
          ? {}
          : {
              background: 'rgba(13,15,18,.88)',
              backdropFilter: 'blur(6px)',
              WebkitBackdropFilter: 'blur(6px)',
            }),
      }}
    >
      <h2
        style={{
          ...above,
          fontFamily: 'var(--disp)',
          fontSize: 'clamp(22px,6vw,28px)',
          fontWeight: 600,
          letterSpacing: '-.02em',
          lineHeight: 1.1,
          color: 'var(--ink)',
          margin: 0,
        }}
      >
        {title}
      </h2>
      <p
        style={{
          ...above,
          marginTop: 6,
          maxWidth: 320,
          fontSize: 'clamp(13px,3.6vw,15px)',
          lineHeight: 1.4,
          color: 'var(--sub)',
        }}
      >
        {guidance}
      </p>

      {/* The live mirrored self-view INSIDE the progress ring. The mirror is
          CSS — on the element here, and on the caller's own feed in cutout
          mode — which is the release convention (§5.5 of the wiring spec): a
          scene has to be flipped as a whole anyway, and per-landmark flipping
          cannot mirror one. */}
      <div
        style={{ position: 'relative', zIndex: 0, marginTop: 22, width: 176, height: 176 }}
      >
        {cutout ? (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 8,
              width: 160,
              height: 160,
              borderRadius: '9999px',
              boxShadow: '0 0 0 9999px rgba(13,15,18,.88)',
            }}
          />
        ) : (
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 8,
              width: 160,
              height: 160,
              borderRadius: '9999px',
              objectFit: 'cover',
              background: 'var(--bg3)',
              transform: 'scaleX(-1)',
            }}
          />
        )}
        <svg
          viewBox="0 0 100 100"
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            transform: 'rotate(-90deg)',
          }}
        >
          <circle cx="50" cy="50" r="47" fill="none" stroke="#1e293b" strokeWidth="5" />
          <circle
            cx="50"
            cy="50"
            r="47"
            fill="none"
            stroke="#06b6d4"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={`${(progress ?? 0) * RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
          />
        </svg>
      </div>

      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Calibration progress"
        style={{
          ...above,
          marginTop: 12,
          fontFamily: 'var(--disp)',
          fontSize: 19,
          fontWeight: 700,
          color: 'var(--ice)',
        }}
      >
        {pct}%
      </div>

      {/* The live status line. `aria-live` so a reader who cannot see the ring
          is still told what to change, which is the half of this screen that
          actually instructs. */}
      <p
        aria-live="polite"
        style={{
          ...above,
          marginTop: 4,
          maxWidth: 320,
          minHeight: 34,
          fontSize: 'clamp(13px,3.6vw,15px)',
          lineHeight: 1.35,
          color: 'var(--ice)',
        }}
      >
        {statusMessage}
      </p>

      {isTimedOut && onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="ibtn"
          style={{ ...above, marginTop: 8, width: 'auto', minHeight: 44 }}
        >
          Tap to retry
        </button>
      ) : null}

      {/* The alternative routes, when the caller has one. */}
      {children ? (
        <div style={{ ...above, marginTop: 12, width: '100%', maxWidth: 360 }}>
          {children}
        </div>
      ) : null}

      <div style={{ ...above, marginTop: 14, width: '100%', maxWidth: 360 }}>
        <HealthDisclaimer variant="pre-game" className="!p-2.5" />
      </div>

      <p
        style={{
          ...above,
          marginTop: 10,
          maxWidth: 340,
          fontSize: 11,
          lineHeight: 1.45,
          color: 'var(--mute)',
        }}
      >
        <Glyph kind="lock" size={12} /> Your camera video stays on your device and is
        never stored or uploaded.
      </p>

      {onExit ? (
        <button
          type="button"
          onClick={onExit}
          style={{
            ...above,
            marginTop: 14,
            minHeight: 44,
            padding: '10px 18px',
            background: 'none',
            border: 0,
            color: 'var(--sub)',
            fontFamily: 'var(--disp)',
            fontSize: 13.5,
            fontWeight: 600,
            textDecoration: 'underline',
            cursor: 'pointer',
          }}
        >
          Back
        </button>
      ) : null}
    </div>
  );
}
