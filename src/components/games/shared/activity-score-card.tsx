'use client';
// Ported from kriya-v3-main/src/components/games/shared/activity-score-card.tsx. Adapted: see EDITS in scripts/port-isotropy-flow.mjs.

/**
 * ActivityScoreCard — the immediate post-run card, for all twelve
 * (Phase 3, ADR-189).
 *
 * ── WHAT IT REPLACES, AND WHAT IT DOES NOT ──
 *
 * It replaces the FIRST thing a player sees when a round ends. That screen was
 * being written a twelfth time; there is now one of it, rendered from
 * `game-shell.tsx`'s `'complete'` branch, so every activity inherits it
 * without a line in its own layer.
 *
 * It does NOT replace the 30 per-activity `report-view.tsx` files. Those are
 * the DETAILED report behind the sign-in wall — a different screen with a
 * different job, carrying the body map, the movement breakdown and the trend.
 * Getting this boundary wrong in either direction is the main risk in the
 * phase: deleting the detailed reports loses real clinical content, and
 * leaving the immediate card per-activity leaves twelve cards to keep in sync.
 *
 * ── TWO HERO VALUES, NOT FIVE ──
 *
 * The parameter score and the Muscle Age. Everything else on the card — the
 * parameter's name, the level, the delta sentence — is supporting text sized
 * so that it cannot compete with them. The rating word the Final Run's own
 * card carried ("Excellent", "Average") is deliberately NOT here: it is read
 * from a band table only the runner has, and reproducing it for twelve would
 * mean twelve band lookups inside a presentation component. It survives in the
 * detailed report, which is where a graded word belongs.
 *
 * ── THE CARD COMPUTES NOTHING ──
 *
 * It receives numbers. It does not call `computeCDE`, does not import from
 * `src/server/`, and does not decide what a number means — every judgement,
 * down to which sentence a delta becomes, is a pure function in
 * `@/lib/isotropy/score-card-copy` and every rule of the clock is one in
 * `@/lib/isotropy/score-card-countdown`. That is not tidiness: the suite has
 * no JSX transform (ADR-173c), so anything decided inside this file is a
 * decision nothing can test.
 *
 * ── LEVELS ARE DIFFICULTY, NOT DIFFICULTY-ADJUSTMENT ──
 *
 * Phase 1's data gate found zero calibration rows for nine of the twelve, so
 * every level still scores against Level 1's band table (OPEN_GATES B2).
 * Nothing on this card may imply the score was adjusted for level. The level
 * is context and never a modifier on the number, and
 * `tests/isotropy/score-card.test.ts` scans this file against a banned-phrase
 * list to keep it that way.
 *
 * ── ONE SCREEN, AT 375×812 ──
 *
 * No scrolling. If it does not fit, supporting text is what gets cut — never
 * the delta sentence, and never the retake affordance.
 *
 * ── THE DUEL BAND (ADR-201) ──
 *
 * There are now EIGHT states, not seven: a challenge run puts a band above the
 * two hero values. It arrives as a `duel` node rather than as challenge props,
 * because this card computes nothing and knows nothing about the arena — the
 * shell hands it whatever `completeOverlay` returned, and outside a challenge
 * that is `null` and the card renders exactly as it did before.
 *
 * The band is ABOVE the heroes and does not weave through them. §5.4 is the
 * contract: the parameter score, the Muscle Age, and the two CTAs neither move
 * nor change meaning because a challenge is on.
 *
 * ── THE TAKEAWAY, AND A QUIETER CARD (ADR-217) ──
 *
 * Govind, 10 Sep: "looking very cluttered ... not able to understand anything
 * ... should feel some take away from reading the card". The card had nine
 * stacked blocks and told a player their numbers without ever telling them
 * what they did. It now reads top to bottom as one sentence would:
 *
 *   the score, on a ring that shows it is out of 100 →
 *   what you did, in the engine's own counts →
 *   one thing to try next time →
 *   the Muscle Age, on one line, with what it means →
 *   where to go next.
 *
 * The takeaway is computed OUTSIDE (`score-card-takeaway.ts`) from the run's
 * raw counts and handed in, like every other number here. The ring is CSS,
 * not an SVG, so the card still draws nothing of its own.
 */

import React, { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';

import CountRing from '@/components/games/shared/count-ring';
import { GENERIC_SAVE_FAILURE } from '@/lib/game/save-errors';
import {
  NO_READING_TITLE,
  SHORTFALL_UNKNOWN,
  deltaChip,
  deltaSentence,
  deltaTone,
  levelChip,
  muscleAgeDisplay,
  parameterHueVar,
  reportCtaLabel,
  scoreCardAffordances,
  shortfallLines,
  stopAffordanceLabel,
  type MuscleAgeDeltaBasis,
  type ScoreCardParameter,
} from '@/lib/isotropy/score-card-copy';
import {
  countdownInit,
  countdownNext,
  countdownShouldAdvance,
} from '@/lib/isotropy/score-card-countdown';
import {
  MUSCLE_AGE_LABEL,
  SCORE_SCALE_HINT,
  type ScoreCardTakeaway,
} from '@/lib/isotropy/score-card-takeaway';
import type { AssessmentFloor } from '@/types/raw-data';

// ────────────────────────────────────────────
// Props
// ────────────────────────────────────────────

/**
 * What a run recorded against its own floor, for the absent-reading state.
 *
 * Optional, and additive to the contract in §5.4 of the wiring spec. Without
 * it the card can still say that no reading was taken, but not what fell
 * short, and "names what fell short in plain words" is an acceptance criterion
 * of this phase rather than a nicety. Every number in it is one the ENGINE
 * measured; none of it comes from the scoring pipeline, because there is no
 * score.
 */
export interface ScoreCardShortfall {
  /** The activity's own floor, from its config. Undefined when it declares none. */
  floor?: AssessmentFloor;
  /** Pose-locked seconds the engine accumulated, or null when unrecorded. */
  activeSeconds: number | null;
  /** Countable events the engine tallied, or null when unrecorded. */
  events: number | null;
  /** What this activity counts, plural. Defaults to "movements". */
  eventNoun?: string;
}

export interface ActivityScoreCardProps {
  parameter: ScoreCardParameter;
  /** 0-100. Null when assessmentValid === 0. */
  score: number | null;
  /** Years. Null when unmeasurable (D1). */
  muscleAge: number | null;
  /** Signed years vs the 30-day rolling mean for this parameter.
   *  Negative = younger = better. */
  muscleAgeDelta: number | null;
  muscleAgeDeltaBasis: MuscleAgeDeltaBasis;
  level: 1 | 2 | 3 | 'one-run';
  nextLabel: string | null;
  autoAdvanceSeconds: number | null;
  onViewReport: () => void; // login wall
  onNext: () => void;
  onStop: () => void;
  /**
   * Anonymous readings queued on this device, including this one.
   *
   * Changes only the WORDS on the quiet exit: a player holding four readings
   * is leaving four behind, and "Stop here" does not say that. See
   * `stopAffordanceLabel`. Defaults to 0, which reads exactly as before.
   */
  pendingCount?: number;
  /**
   * Take the round again. Additive to §5.4's contract.
   *
   * A caller that can reach `score: null` must pass this: the absent-reading
   * state is required to offer a retake, and the three callbacks the spec
   * names have nowhere to put one — "Next" is the next activity, not this one.
   */
  onRetake?: () => void;
  /** What fell short, when nothing was read. See {@link ScoreCardShortfall}. */
  shortfall?: ScoreCardShortfall;
  /**
   * The challenge band, rendered above the two hero values (ADR-201).
   *
   * A NODE, not a set of challenge props. Everything the duel needs — the
   * challenger, the frozen gap, the board's eligibility verdict — belongs to
   * the arena, and this card is the one surface in the release that is
   * guaranteed to compute nothing. The shell passes whatever `completeOverlay`
   * returned; `null` (the ordinary run, every time) renders nothing at all,
   * not an empty box and not a placeholder.
   *
   * The caller is also what withholds it on an invalid reading: a run with no
   * score has the card's own absent-reading state to explain itself, and a
   * duel verdict beside that would be a second, contradictory explanation.
   */
  duel?: React.ReactNode;
  /**
   * What the player did and one thing to try next, in plain words (ADR-217).
   * Built from the run's raw counts by `takeawayFor`; null renders nothing.
   */
  takeaway?: ScoreCardTakeaway | null;
  /** Whether the reader is signed in — changes only the report button's words. */
  signedIn?: boolean;
  /** The report behind the button is being claimed or opened. */
  reportBusy?: boolean;
  /** The last attempt to open the report failed; shown, and the button retries. */
  reportError?: string | null;
}

// ────────────────────────────────────────────
// Pieces
// ────────────────────────────────────────────

/** The tone a delta sentence is painted in. Neutral is the safe default. */
const DELTA_TONE_COLOUR: Readonly<Record<'better' | 'worse' | 'neutral', string>> = Object.freeze({
  better: 'var(--success)',
  worse: 'var(--warning)',
  neutral: 'var(--sub)',
});

// ────────────────────────────────────────────
// The card
// ────────────────────────────────────────────

/**
 * The one score card.
 *
 * @param props See {@link ActivityScoreCardProps}.
 */
export default function ActivityScoreCard({
  parameter,
  score,
  muscleAge,
  muscleAgeDelta,
  muscleAgeDeltaBasis,
  level,
  nextLabel,
  autoAdvanceSeconds,
  onViewReport,
  onNext,
  onStop,
  pendingCount = 0,
  onRetake,
  shortfall,
  duel = null,
  takeaway = null,
  signedIn = false,
  reportBusy = false,
  reportError = null,
}: ActivityScoreCardProps): React.ReactElement {
  const hue = parameterHueVar(parameter);
  const show = useMemo(
    () =>
      scoreCardAffordances({
        score,
        autoAdvanceSeconds,
        canRetake: typeof onRetake === 'function',
      }),
    [score, autoAdvanceSeconds, onRetake],
  );

  const [clock, dispatch] = useReducer(countdownNext, autoAdvanceSeconds, countdownInit);

  /** `onNext` must fire once: the tick and the button both reach it. */
  const firedRef = useRef(false);
  const advance = useCallback(() => {
    dispatch('advance');
    if (firedRef.current) return;
    firedRef.current = true;
    onNext();
  }, [onNext]);

  /**
   * A deliberate act on this card stops the clock, permanently.
   *
   * ── WHAT COUNTS AS DELIBERATE (ADR-218, reversing part of ADR-189) ──
   *
   * It used to be ANY pointer-down or focus anywhere on the card. On a phone
   * that meant a thumb resting on the screen, or a scroll to read the card,
   * killed the countdown silently — Govind, 10 Sep: "auto loop or switch to
   * next game is not there"; his recording shows the ring at 9, 8, 7 and then
   * gone, with no navigation. Now the clock stops for the card's own controls
   * (the report, the retake, Next itself), for the explicit "Stay on this
   * card", and for a key press. It stays cancellable — by a control that says
   * what it does.
   */
  const stopClock = useCallback(() => dispatch('interact'), []);

  // The tick, and the advance when it reaches zero.
  useEffect(() => {
    if (countdownShouldAdvance(clock)) {
      advance();
      return;
    }
    if (!clock.running || clock.secondsLeft === null) return;
    const t = window.setTimeout(() => dispatch('tick'), 1000);
    return () => window.clearTimeout(t);
  }, [clock, advance]);

  // Keys reach the document, not this subtree, unless something inside it has
  // focus — and nothing does on mount, by design. A window listener is the
  // only way "any key cancels" is true for a player who never touched the card.
  useEffect(() => {
    if (!clock.running) return;
    const onKey = (): void => dispatch('interact');
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clock.running]);

  const viewReport = useCallback(() => {
    stopClock();
    onViewReport();
  }, [stopClock, onViewReport]);

  const goNext = useCallback(() => {
    stopClock();
    advance();
  }, [stopClock, advance]);

  const stopHere = useCallback(() => {
    stopClock();
    onStop();
  }, [stopClock, onStop]);

  const retake = useCallback(() => {
    stopClock();
    onRetake?.();
  }, [stopClock, onRetake]);

  const shortfalls = useMemo(
    () =>
      shortfall
        ? shortfallLines(
            shortfall.floor,
            shortfall.activeSeconds,
            shortfall.events,
            shortfall.eventNoun,
          )
        : [],
    [shortfall],
  );

  // Named for the parameter (ADR-222): the comparison is per parameter, so a
  // first Flexibility reading after a Reflex one says "First Flexibility".
  const deltaText = deltaChip(muscleAgeDelta, muscleAgeDeltaBasis, parameter);
  // The full sentence stays available to assistive tech, which has the room.
  const deltaSpoken = deltaSentence(muscleAgeDelta, muscleAgeDeltaBasis, parameter);
  const deltaColour = DELTA_TONE_COLOUR[deltaTone(muscleAgeDelta, muscleAgeDeltaBasis)];

  // The ring's fill and the count-up, as custom properties the stylesheet
  // sweeps from zero. The number is ALSO in the DOM as text, for every reader
  // that is not a pair of eyes.
  const heroStyle = {
    '--asc-p': String(score ?? 0),
    '--asc-n': String(score ?? 0),
    '--asc-hue': hue,
  } as React.CSSProperties;
  const ageStyle = { '--asc-a': String(muscleAge === null ? 0 : Math.round(muscleAge)) } as React.CSSProperties;

  return (
    <div
      className="asc-scrim"
      data-testid="activity-score-card"
    >
      <div className="asc-card" role="dialog" aria-label="Reading complete">
        {/* Context, never a modifier on the number below it. */}
        <p className="asc-context">
          <span className="asc-pip" style={{ background: hue, color: hue }} aria-hidden="true" />
          <span style={{ color: hue }}>{parameter}</span>
          <span className="asc-dot" aria-hidden="true">
            ·
          </span>
          <span>{levelChip(level)}</span>
        </p>

        {/* The eighth state. Above the heroes, never between them, and absent
            entirely on an ordinary run. */}
        {duel}

        {show.showScore ? (
          <>
            {/* HERO 1 — the parameter score: a ring that sweeps up to it while
                the number counts up with it. */}
            <div className="asc-hero" style={heroStyle}>
              <div className="asc-ring">
                <p className="asc-hero-num" aria-label={`${parameter} score ${score} ${SCORE_SCALE_HINT}`}>
                  <span className="asc-sr">{score}</span>
                </p>
                <p className="asc-hero-of" aria-hidden="true">
                  {SCORE_SCALE_HINT}
                </p>
              </div>
              {takeaway ? (
                <p className={takeaway.kind === 'reading' ? 'asc-take' : 'asc-take asc-take-meaning'}>
                  {takeaway.headline}
                </p>
              ) : null}
            </div>

            {/* HERO 2 and the one count that explains the score — two tiles. */}
            <div className="asc-tiles">
              <div className="asc-tile" style={ageStyle}>
                <p className="asc-tile-num">
                  {muscleAge === null ? (
                    muscleAgeDisplay(muscleAge)
                  ) : (
                    <span className="asc-age-count" aria-label={muscleAgeDisplay(muscleAge)}>
                      <span className="asc-sr">{muscleAgeDisplay(muscleAge)}</span>
                    </span>
                  )}
                </p>
                <p className="asc-tile-lab">{MUSCLE_AGE_LABEL}</p>
                <p className="asc-tile-note" style={{ color: deltaColour }} title={deltaSpoken}>
                  <span className="asc-sr">{deltaSpoken}</span>
                  <span aria-hidden="true">{deltaText}</span>
                </p>
              </div>
              {takeaway?.stat ? (
                <div className="asc-tile">
                  <p className="asc-tile-num">{takeaway.stat.value}</p>
                  <p className="asc-tile-lab">{takeaway.stat.label}</p>
                  {takeaway.stat.note ? (
                    <p className={`asc-tile-note asc-tone-${takeaway.stat.tone}`}>{takeaway.stat.note}</p>
                  ) : null}
                </div>
              ) : null}
            </div>

            {takeaway?.tip ? (
              <p className="asc-tip">
                <span className="asc-tip-mark" aria-hidden="true" />
                <span>{takeaway.tip}</span>
              </p>
            ) : null}
          </>
        ) : (
          /* D1 — no reading. No score, no Muscle Age, no zero standing in for
             either. The only numbers here are counts the engine recorded and
             the floor they are measured against, both named. */
          <div className="asc-absent">
            <p className="asc-absent-title">{NO_READING_TITLE}</p>
            <ul className="asc-absent-list">
              {(shortfalls.length > 0 ? shortfalls : [SHORTFALL_UNKNOWN]).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="asc-actions">
          {show.showRetake ? (
            <button type="button" className="asc-cta asc-cta-quiet" onClick={retake}>
              Try again
            </button>
          ) : null}

          {show.showNext ? (
            <button type="button" className="asc-cta asc-cta-go" onClick={goNext}>
              {show.showTimer && clock.running ? (
                <CountRing secondsLeft={clock.secondsLeft ?? 0} totalSeconds={autoAdvanceSeconds ?? undefined} size={30} />
              ) : null}
              <span className="asc-cta-text">
                <span className="asc-cta-eyebrow">
                  {show.showTimer && clock.running ? `Next in ${clock.secondsLeft ?? 0}s` : 'Next'}
                </span>
                <span>{nextLabel ?? 'Next assessment'}</span>
              </span>
            </button>
          ) : null}

          <button
            type="button"
            className={show.showNext ? 'asc-cta asc-cta-quiet' : 'asc-cta asc-cta-go'}
            onClick={viewReport}
            disabled={reportBusy}
            aria-busy={reportBusy || undefined}
          >
            {reportCtaLabel(signedIn, reportBusy, Boolean(reportError))}
          </button>
        </div>
        {reportError ? (
          <p className="asc-error" role="alert">
            {reportError}
          </p>
        ) : null}

        {/* While the clock runs, the quiet line is the way to STAY; once it
            has stopped, it is the way out. One line, never both. */}
        {show.showTimer && clock.running ? (
          <button type="button" className="asc-stop" onClick={stopClock}>
            Stay on this card
          </button>
        ) : (
          <button type="button" className="asc-stop" onClick={stopHere}>
            {stopAffordanceLabel(pendingCount, signedIn)}
          </button>
        )}
      </div>
    </div>
  );
}

/** Props for {@link ScoreCardStatus}. */
export interface ScoreCardStatusProps {
  parameter: ScoreCardParameter;
  level: 1 | 2 | 3 | 'one-run';
  /** Scoring is in flight, or it failed. */
  state: 'computing' | 'failed';
  /** One plain sentence for a failure (`saveErrorMessage`). Ignored while computing. */
  message?: string | null;
  onRetry: () => void;
  /** The next activity, when there is one. */
  nextLabel?: string | null;
  onNext?: () => void;
  onStop: () => void;
}

/**
 * The score card's two states before there is a score (ADR-218).
 *
 * They used to be the generic result screen — "YOUR RESULT IS READY",
 * "Calculating your Muscle Age…", and a red `internal_error` — in a different
 * design from everything around it, with no way forward but "Retry". Govind
 * met it on staging, signed in, 10 Sep. Now the same sheet as the card, the
 * same context line, a quiet ring while scoring, and when scoring failed: one
 * sentence, Retry, and the next activity so the lap is never stuck on it.
 *
 * @param props See {@link ScoreCardStatusProps}.
 */
export function ScoreCardStatus({
  parameter,
  level,
  state,
  message = null,
  onRetry,
  nextLabel = null,
  onNext,
  onStop,
}: ScoreCardStatusProps): React.ReactElement {
  const hue = parameterHueVar(parameter);
  const ringStyle = { '--asc-hue': hue } as React.CSSProperties;
  return (
    <div className="asc-scrim" data-testid="activity-score-status" data-state={state}>
      <div className="asc-card" role="dialog" aria-label={state === 'computing' ? 'Scoring' : 'Scoring failed'}>
        <p className="asc-context">
          <span className="asc-pip" style={{ background: hue, color: hue }} aria-hidden="true" />
          <span style={{ color: hue }}>{parameter}</span>
          <span className="asc-dot" aria-hidden="true">
            ·
          </span>
          <span>{levelChip(level)}</span>
        </p>
        <div className="asc-hero" style={ringStyle}>
          <div className={state === 'computing' ? 'asc-ring asc-ring-wait' : 'asc-ring asc-ring-idle'}>
            <p className="asc-status-title">{state === 'computing' ? 'Scoring' : 'Not scored'}</p>
          </div>
          <p className={state === 'computing' ? 'asc-take asc-take-meaning' : 'asc-take'}>
            {state === 'computing' ? 'A moment.' : 'That round did not save.'}
          </p>
        </div>
        {state === 'failed' ? (
          <>
            {/* The heading already says it did not save; a second sentence
                saying the same is the clutter Govind asked to cut. Only a
                message that adds something — offline, too old — is shown. */}
            {message && message !== GENERIC_SAVE_FAILURE ? <p className="asc-tip">{message}</p> : null}
            <div className="asc-actions">
              <button type="button" className="asc-cta asc-cta-go" onClick={onRetry}>
                Try again
              </button>
              {nextLabel && onNext ? (
                <button type="button" className="asc-cta asc-cta-quiet" onClick={onNext}>
                  <span className="asc-cta-text">
                    <span className="asc-cta-eyebrow">Next</span>
                    <span>{nextLabel}</span>
                  </span>
                </button>
              ) : null}
            </div>
            <button type="button" className="asc-stop" onClick={onStop}>
              Stop here
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
