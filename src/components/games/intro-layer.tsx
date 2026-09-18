'use client';
// Ported from kriya-v3-main/src/components/games/intro-layer.tsx. Adapted: none.

/**
 * IntroLayer — the first thing anyone sees of an activity (ADR-180).
 *
 * ── WHAT STOOD HERE BEFORE ──
 *
 * A `Loader2` spinner. `idle` was the entry state of every assessment in the
 * product and it rendered a spinning icon on a dark page while the config
 * resolved. The one game that had something better — The Final Run, with its
 * valley film — had built that screen for itself, outside the layer machine.
 * This is that idea, in the machine, for all of them.
 *
 * ── ONE CTA ──
 *
 * "Enter the game", and nothing else. The intro's whole job is to make someone
 * want to stand up and then get out of the way in one tap. Every other
 * question this flow needs — age, gender, pain — is asked on the card after
 * it, over the running demo, and asking any of them here would put a form in
 * front of the thing that is supposed to sell the run.
 *
 * ── THE COUNTDOWN, AND WHY ONLY IN THE LOOP ──
 *
 * Arriving from a previous activity means the player is standing two to three
 * metres from a propped-up phone and cannot reach it. So the CTA fires itself
 * after {@link AUTO_FLOW_ADVANCE_SECONDS}, with the ring visible for the whole
 * of that time.
 *
 * Outside the loop there is NO timer at all. A player who chose one activity
 * deliberately is not on a conveyor, and a countdown they did not ask for
 * would be the product deciding they had finished reading.
 *
 * ── AND IT IS CANCELLABLE BY ANYTHING (ADR-175) ──
 *
 * Pointer, key, or focus. Not just the button — ANY interaction, because the
 * player who wants to stop the clock is by definition the player who is
 * reaching for the screen, and the first thing they touch may be nothing in
 * particular. An auto-advance the player cannot stop is a loss of control, not
 * a convenience, and that is not negotiable.
 *
 * ── THE RUNG, STATED ONCE (ADR-206, F2) ──
 *
 * Six of the twelve carry "· Level N" inside the config's own name and six do
 * not, so before this the three Balance rungs announced themselves with a
 * bare movement name and the reader could not tell which of three they were
 * about to perform. The rung now comes from `previewLevelMarker` — which reads
 * the ladder in `twelve.ts` and NOT the catalogue's per-movement `lv` — and
 * `nameWithoutRung` takes the suffix off the six that carried it, so the
 * screen states the rung once rather than twice in two forms.
 *
 * An activity outside the twelve renders no marker at all. `fish-tap-l4` is
 * reachable and is not on a ladder; "Level 1" would be a claim, not a default.
 *
 * ── THE ONE LINE UNDER THE TITLE (ADR-206, F1) ──
 *
 * Before this the heading was followed by the CTA and nothing else, so nine of
 * the twelve announced themselves with a name. The line comes from
 * `preview-copy.ts`, which is a HUMAN-AUTHORED CLINICAL INPUT and is never
 * generated — nothing here derives, templates or falls back to a sentence. An
 * activity with no authored line renders none, and the screen is exactly what
 * it was.
 *
 * ── THE MARK (ADR-206, half of F3) ──
 *
 * The preview sat between two branded screens carrying no mark of its own, so
 * the flow read as an unbranded page in the middle of the product. The lockup
 * `final-run-preview.tsx` already uses is now at the top of this screen too,
 * over the same scrim that screen built for it.
 *
 * It is NOT placed on any camera screen. A mark over a full-bleed camera feed
 * sits on the player's body, and where it belongs there is an open question —
 * A70 in `OPEN_GATES.md`, which names the screens still unmarked.
 *
 * ── REDUCED MOTION ──
 *
 * No video autoplay — the element is never mounted, so nothing downloads and
 * nothing moves — and the poster is the background. The countdown STILL RUNS:
 * `prefers-reduced-motion` is a request about animation, not about time, and a
 * player in the loop who asked for less motion still cannot reach the phone.
 * The ring's own sweep is what the media query silences, in `isotropy.css`.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';

import { AUTO_FLOW_ADVANCE_SECONDS } from '@/lib/isotropy/auto-flow';
import { introMediaFor } from '@/config/isotropy/intro-media';
import { previewSubtitleFor } from '@/config/isotropy/preview-copy';
import { nameWithoutRung, previewLevelMarker } from '@/config/isotropy/preview-level';

import BrandLockup from '@/components/isotropy/brand-lockup';

import ActivityPreview from './shared/activity-preview';
import CountRing from './shared/count-ring';

export interface IntroLayerProps {
  /** The route game id. Picks the film and, failing that, the demo still. */
  gameId: string;
  /** The activity's name, as the player should read it. */
  gameName: string;
  /** Leave the intro. Fired by the CTA, or by the countdown inside the loop. */
  onEnter: () => void;
  /**
   * This render is a stop on the hands-free loop.
   *
   * The ONLY thing it changes here is whether the CTA has a clock on it.
   */
  autoFlow?: boolean;
}

/**
 * The intro screen.
 *
 * @param props See {@link IntroLayerProps}.
 */
export default function IntroLayer({
  gameId,
  gameName,
  onEnter,
  autoFlow = false,
}: IntroLayerProps): React.ReactElement {
  /**
   * The film, when one has been commissioned for this activity.
   *
   * Null is normal — only The Final Run has been filmed — and the preview host
   * below then falls back to the activity's own demo still. Either way the
   * SAME component renders it: the poster fallback, the reduced-motion rule
   * and the imperative autoplay are one implementation, not two that drift.
   */
  const media = introMediaFor(gameId);

  /**
   * The rung, and the heading that no longer repeats it.
   *
   * No `runnerLevel` is passed because this screen never renders for The Final
   * Run: `game-shell.tsx` short-circuits that route to its own
   * `FinalRunPreview`, which sits BEFORE the level picker and therefore has no
   * rung to state yet. `previewLevelMarker` answers null for `final-run` for
   * exactly that reason rather than guessing one of its three rungs.
   */
  const marker = previewLevelMarker(gameId);
  const heading = nameWithoutRung(gameName);

  /** Authored, never derived. Null for anything outside the twelve. */
  const subtitle = previewSubtitleFor(gameId);

  // ── the countdown ────────────────────────────────────────────────────
  const [secondsLeft, setSecondsLeft] = useState(AUTO_FLOW_ADVANCE_SECONDS);
  const [running, setRunning] = useState(autoFlow);

  /** `onEnter` must fire once: the tick and the button both reach it. */
  const firedRef = useRef(false);
  const advance = useCallback(() => {
    if (firedRef.current) return;
    firedRef.current = true;
    onEnter();
  }, [onEnter]);

  /** Any deliberate act on this screen stops the clock, permanently. */
  const stopClock = useCallback(() => setRunning(false), []);

  useEffect(() => {
    if (!running) return;
    if (secondsLeft <= 0) {
      advance();
      return;
    }
    const t = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [running, secondsLeft, advance]);

  const handleEnter = useCallback(() => {
    stopClock();
    advance();
  }, [stopClock, advance]);

  return (
    <div
      // The cancel handlers sit on the WHOLE screen, not on the button. A
      // player reaching to stop the clock touches whatever is under their
      // thumb, and `onFocusCapture` catches the keyboard user who has not
      // pressed anything yet.
      onPointerDown={stopClock}
      onKeyDown={stopClock}
      onFocusCapture={stopClock}
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: 'var(--shell)',
        margin: '0 auto',
        minHeight: '100svh',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        // Lockup at the top, title and CTA at the bottom, exactly as
        // `final-run-preview.tsx` arranges the same two things.
        justifyContent: 'space-between',
        background: 'var(--bg)',
      }}
    >
      {/* ── BACKGROUND ──────────────────────────────────────────────────
          The preview host, absolute against this column and never fixed:
          fixed resolves against the viewport, so on a desktop the film would
          escape the column and run the full width of the window while the
          type stayed in a 748px strip in the middle of it. `ActivityPreview`
          is already absolute-inset, so it fills exactly this box.

          With a film it plays the film over its poster; without one it plays
          the activity's own demo — the same host the intake card sits on a
          screen later, so the two screens are continuous. */}
      <ActivityPreview
        gameId={gameId}
        video={media?.video}
        poster={media?.poster}
        posterAlt={media?.posterAlt ?? ''}
        scrim="screen"
      />

      {/* ── THE MARK ─────────────────────────────────────────────────────
          Above the film, on the top wash of the scrim. The tagline is left
          off: this screen already carries a title and a sentence about the
          activity, and a third line of brand copy would compete with the one
          the reader is here for. */}
      <header
        className="pad"
        style={{
          position: 'relative',
          zIndex: 1,
          paddingTop: 'calc(18px + env(safe-area-inset-top))',
        }}
      >
        <BrandLockup size="sm" />
      </header>

      {/* ── TITLE AND THE ONE CTA ───────────────────────────────────────── */}
      <div
        className="pad"
        style={{
          position: 'relative',
          zIndex: 1,
          paddingBottom: 'calc(28px + env(safe-area-inset-bottom))',
        }}
      >
        {marker ? (
          <p
            style={{
              margin: '0 0 10px',
              fontSize: 11,
              letterSpacing: '.2em',
              textTransform: 'uppercase',
              fontWeight: 800,
              color: 'var(--mute)',
            }}
          >
            {marker.param}
            <span aria-hidden="true" style={{ opacity: 0.5, padding: '0 8px' }}>
              ·
            </span>
            {marker.label}
          </p>
        ) : null}

        <h1
          style={{
            fontFamily: 'var(--f)',
            fontSize: 'clamp(30px,8.5vw,48px)',
            fontWeight: 600,
            letterSpacing: '-.035em',
            lineHeight: 1.04,
            color: 'var(--ink)',
            margin: 0,
          }}
        >
          {heading}
        </h1>

        {subtitle ? (
          <p
            style={{
              marginTop: 12,
              // Held to a comfortable measure rather than the column width:
              // a single sentence set the full width of a desktop shell is one
              // long line the eye loses its place in.
              maxWidth: '32ch',
              fontSize: 'clamp(13px, 3.6vw, 15px)',
              lineHeight: 1.55,
              color: 'var(--sub)',
            }}
          >
            {subtitle}
          </p>
        ) : null}

        <button
          className="ibtn"
          type="button"
          onClick={handleEnter}
          style={{ marginTop: 20, display: 'flex', alignItems: 'center', gap: 10 }}
        >
          Enter the game
          {running ? (
            <CountRing secondsLeft={secondsLeft} />
          ) : (
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}
