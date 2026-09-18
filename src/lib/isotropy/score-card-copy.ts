// Ported from kriya-v3-main/src/lib/isotropy/score-card-copy.ts. Adapted: see EDITS in scripts/port-isotropy-flow.mjs.
/**
 * score-card-copy.ts — every word and every judgement the one score card makes
 * (Phase 3, ADR-189).
 *
 * ── WHY THE COPY IS A PURE MODULE AND NOT JSX ──
 *
 * `vitest.config.ts` has no JSX transform, deliberately (ADR-173c), so a
 * component cannot be rendered in this repo's suite at all. Its own comment
 * names the consequence: "render-path defects have to be pinned by testing the
 * pure functions the render depends on."
 *
 * This phase takes that seriously rather than working around it. Every
 * decision the card makes — which sentence a delta becomes, whether a number
 * may be shown, what fell short of the floor, which hue a parameter carries —
 * is a function here, and `activity-score-card.tsx` is a layout over the
 * answers. The card has no branch this file does not own.
 *
 * ── THE RULE THIS FILE EXISTS TO ENFORCE ──
 *
 * `null` and `0` are different facts. Phase 1 built `musculageDeltaBasis`
 * precisely so the card can tell "measured, and unchanged" from "no comparison
 * exists", and this module is where that distinction survives contact with a
 * sentence. {@link deltaSentence} never emits a zero quantity, and for the two
 * bases that carry no comparison it emits no digit at all.
 *
 * ── AND THE RULE PHASE 1's DATA GATE MADE BINDING ──
 *
 * Nine of the twelve have zero calibration rows, so every level still scores
 * against Level 1's band table (ADR-180, OPEN_GATES B2). Nothing here may
 * imply the score was adjusted for difficulty. The level is context — "Level
 * 2" — and never a modifier on the number. `tests/isotropy/score-card.test.ts`
 * carries the banned-phrase list that holds this file, and the card, to it.
 */

import type { AssessmentFloor } from '@/types/raw-data';

// ────────────────────────────────────────────
// The four parameters, and their hues
// ────────────────────────────────────────────

/**
 * The parameters an instrument actually measures.
 *
 * Deliberately narrower than `Param` from the catalogue, which also carries
 * Posture and Strength. Those two have no instrument and must never display a
 * number under any code path (`config/isotropy/params.ts` §6), so they cannot
 * reach a score card and the type says so.
 */
export type ScoreCardParameter = 'Reflex' | 'Flexibility' | 'Balance' | 'Mobility';

/** The four, in the order the product presents them. For exhaustive tests. */
export const SCORE_CARD_PARAMETERS: readonly ScoreCardParameter[] = Object.freeze([
  'Balance',
  'Reflex',
  'Flexibility',
  'Mobility',
]);

/**
 * Why a Muscle Age delta is what it is.
 *
 * Structurally identical to `MusculageDeltaBasis` in
 * `src/server/scoring/musculage-delta.ts`, and re-declared rather than
 * imported because that module is `server-only` and this one renders in a
 * browser. `tests/isotropy/score-card.test.ts` asserts the two unions agree,
 * so the duplication cannot drift.
 */
export type MuscleAgeDeltaBasis = 'rolling_30d' | 'building_baseline' | 'first_reading';

/** All three, so a test cannot miss a state the card must answer for. */
export const DELTA_BASES: readonly MuscleAgeDeltaBasis[] = Object.freeze([
  'rolling_30d',
  'building_baseline',
  'first_reading',
]);

/**
 * Parameter → the CSS custom property carrying its colour.
 *
 * The values themselves live in `:root` in `isotropy.css` and are pinned by
 * `design-tokens.test.ts` against `PARAM_COLOUR`. This map names the variable;
 * it does not carry a second copy of the hex, which is how Balance ends up
 * teal on one screen and ice on the next.
 */
export const PARAMETER_HUE_VAR: Readonly<Record<ScoreCardParameter, string>> = Object.freeze({
  Reflex: 'var(--reflex)',
  Flexibility: 'var(--flex)',
  Balance: 'var(--balance)',
  Mobility: 'var(--mobility)',
});

/**
 * The hue for a parameter.
 *
 * @param parameter - The parameter this reading measured.
 * @returns A CSS colour expression.
 */
export function parameterHueVar(parameter: ScoreCardParameter): string {
  return PARAMETER_HUE_VAR[parameter];
}

/**
 * The level, as a player reads it.
 *
 * "Level 2" and nothing more. Not "Level 2 (harder)", not "adjusted for
 * difficulty", not a bonus. Every level is still scored against Level 1's band
 * table, so any word here implying otherwise is a claim the pipeline cannot
 * back — and the honest answer to "why did a harder level score the same?" is
 * that it is the same measurement, so the card simply does not raise the
 * question.
 *
 * @param level - The rung this run was played at.
 */
export function levelChip(level: 1 | 2 | 3 | 'one-run'): string {
  return level === 'one-run' ? 'One run' : `Level ${level}`;
}

// ────────────────────────────────────────────
// The Muscle Age, and its delta
// ────────────────────────────────────────────

/** The em dash the whole product uses where a measurement is absent (ADR-171). */
export const ABSENT = '—';

/**
 * The Muscle Age as it is printed.
 *
 * An em dash for an absent one — never "0", never "N/A", never an empty string
 * — which is the same answer `MusculageValue` gives in every one of the 27
 * in-game reports, because there is one vocabulary for "there is no number
 * here".
 *
 * @param muscleAge - Years, or null when the run produced none (D1).
 */
export function muscleAgeDisplay(muscleAge: number | null): string {
  return muscleAge === null ? ABSENT : String(Math.round(muscleAge));
}

/**
 * Below this many years, a difference is reported as "level with" rather than
 * as a quantity.
 *
 * 0.05 rather than 0.5: the server returns the delta UNROUNDED precisely so a
 * real −0.4-year improvement is not flattened into "0 years", which reads as
 * no change and is not what was measured. Anything above this floor is a
 * difference somebody measured, and it gets said; below it the two readings
 * are the same reading.
 */
export const MIN_SPOKEN_YEARS = 0.05;

/**
 * Whether a delta may be spoken as a quantity at all.
 *
 * Only `rolling_30d` compares this reading against anything. The other two
 * bases describe a history too short to compare, and printing a number beside
 * either of them would be inventing the comparison the basis exists to deny.
 *
 * @param basis - Why the delta is what it is.
 */
export function deltaIsQuantified(basis: MuscleAgeDeltaBasis): boolean {
  return basis === 'rolling_30d';
}

/**
 * How a delta should be coloured, or not.
 *
 * A null returns 'neutral' rather than falling through a `<= 0` comparison,
 * which in JavaScript is TRUE for null and would paint an absent comparison in
 * the green reserved for the best possible result. `heroToneClass` in
 * `musculage-absent.tsx` carries the same guard for the same reason.
 *
 * @param delta - Signed years against the rolling mean, or null.
 * @param basis - Why the delta is what it is.
 */
export function deltaTone(
  delta: number | null,
  basis: MuscleAgeDeltaBasis,
): 'better' | 'worse' | 'neutral' {
  if (!deltaIsQuantified(basis) || delta === null) return 'neutral';
  if (delta <= -MIN_SPOKEN_YEARS) return 'better';
  if (delta >= MIN_SPOKEN_YEARS) return 'worse';
  return 'neutral';
}

/**
 * The delta, as the sentence a player actually reads.
 *
 * ── WHY IT IS A SENTENCE AND NOT A SIGNED NUMBER ──
 *
 * "−2" is a fact about a subtraction. "2 years younger than your recent
 * average" is a fact about a person, and it is the one this card is for. The
 * direction is in words because a minus sign at three metres is a smudge, and
 * because a minus meaning "better" is a convention nobody outside this
 * codebase has agreed to.
 *
 * ── THE FOUR STATES, AND WHY NONE OF THEM IS A ZERO ──
 *
 *   rolling_30d, negative  → younger than your recent average
 *   rolling_30d, positive  → older than your recent average
 *   building_baseline      → one reading so far; nothing to compare yet
 *   first_reading          → this is the first
 *
 * A difference smaller than {@link MIN_SPOKEN_YEARS} is a fifth state and it
 * is also not a zero: "level with your recent average" says the same thing
 * without printing a digit that would be read as an absence rather than as a
 * measurement.
 *
 * A magnitude under a year is spoken as "just under a year" rather than as
 * "0.4 years". The decimal is honest but it leads with a zero, and a zero
 * beside "years" on this card is the one shape that must never appear.
 *
 * @param delta - Signed years against the 30-day rolling mean, or null.
 * @param basis - Why the delta is what it is.
 * @param parameter - The parameter the comparison is within, when known
 *   (ADR-222): the first reading of ONE parameter, not of the person.
 * @returns One sentence, always. Never an empty string.
 */
export function deltaSentence(
  delta: number | null,
  basis: MuscleAgeDeltaBasis,
  parameter?: string | null,
): string {
  if (basis === 'first_reading') {
    if (parameter) {
      return `Nothing to compare this ${parameter} reading against yet — this is where its history starts.`;
    }
    // Worded as "nothing recorded to compare against" rather than "your first
    // ever reading", because it is also what an ANONYMOUS player gets: their
    // runs are held on the device and none of them is in the history the delta
    // is read from. "Your first reading" would be plainly false on the fifth
    // lap of a signed-out session; this sentence is true in both cases and
    // still invents no number.
    return 'Nothing to compare against yet — this is where your history starts.';
  }
  if (basis === 'building_baseline') {
    return 'Still building your baseline — one more reading and this compares.';
  }
  // rolling_30d from here. A null delta means this run took no reading, so
  // there is a baseline but no second number to set against it.
  if (delta === null) {
    return 'No Muscle Age this time, so there is nothing to compare it with.';
  }

  const magnitude = Math.abs(delta);
  if (magnitude < MIN_SPOKEN_YEARS) {
    return 'Level with your recent average.';
  }

  const direction = delta < 0 ? 'younger' : 'older';
  if (magnitude < 1) {
    return `Just under a year ${direction} than your recent average.`;
  }
  const years = Math.round(magnitude);
  return `${years} ${years === 1 ? 'year' : 'years'} ${direction} than your recent average.`;
}

/**
 * The label above the delta sentence.
 *
 * "your recent average", not "your last month" and not "your 30-day rolling
 * mean". The first is what the window is for; the second is a date range a
 * reader has to do arithmetic on; the third is a statistic.
 */
export const DELTA_LABEL = 'Against your recent average';

// ────────────────────────────────────────────
// The absent reading
// ────────────────────────────────────────────

/**
 * The headline for a run that produced no reading.
 *
 * The words are `final-run-result.tsx`'s, unchanged. That screen already
 * solved this sentence, and a second vocabulary for the same fact is how one
 * activity ends up saying "Not measured" and the next "No reading taken" for
 * identical runs.
 */
export const NO_READING_TITLE = 'No reading taken';

/** The one line under it. Also the runner's, generalised off the runner. */
export const NO_READING_BODY =
  'There was not enough movement in that round to score. That is a measurement problem, not a verdict on you.';

/** The closing line, so nobody wonders whether a bad number was filed. */
export const NO_READING_FOOT =
  'Nothing was scored, so nothing was recorded as a reading. We would rather show you nothing than a number nobody measured.';

/** The line for a short run whose engine did not say which half was missing. */
export const SHORTFALL_UNKNOWN =
  'The round was marked short by the engine. We are not going to guess at which part was missing.';

/**
 * Seconds, to one decimal at most, without a trailing ".0".
 *
 * @param seconds - Pose-locked seconds.
 */
function formatSeconds(seconds: number): string {
  const rounded = Math.round(seconds * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/**
 * What actually fell short, in the counts the engine recorded.
 *
 * Every number in these lines is one the activity MEASURED — seconds it saw
 * the player for, events it counted — set against the floor its own config
 * declares. Nothing here is derived from the scoring pipeline, because there
 * is no score: a run below the floor is not a low reading, it is no reading.
 *
 * @param floor - The activity's own floor, or undefined when it declares none.
 * @param activeSeconds - Pose-locked seconds the engine accumulated, or null
 *   when the run recorded none (a pre-Phase-1 engine, or a crash).
 * @param events - Countable events the engine tallied, or null.
 * @param eventNoun - What this activity counts, plural. "movements" is the
 *   honest generic: a rep, a tap, an orb and a hold are each one of these.
 * @returns Zero or more plain lines. Empty means the floor is unknown or was
 *   cleared, and the caller shows {@link SHORTFALL_UNKNOWN} instead.
 */
export function shortfallLines(
  floor: AssessmentFloor | undefined,
  activeSeconds: number | null,
  events: number | null,
  eventNoun = 'movements',
): string[] {
  if (!floor) return [];
  const lines: string[] = [];
  if (activeSeconds !== null && activeSeconds < floor.minActiveSeconds) {
    lines.push(
      `You were in frame for ${formatSeconds(activeSeconds)} of the ${floor.minActiveSeconds} seconds a reading needs.`,
    );
  }
  if (events !== null && events < floor.minEvents) {
    lines.push(`${events} of the ${floor.minEvents} ${eventNoun} a reading needs were counted.`);
  }
  return lines;
}

// ────────────────────────────────────────────
// What the card offers
// ────────────────────────────────────────────

/** Which affordances this card carries. All of them decided here, not in JSX. */
export interface ScoreCardAffordances {
  /** The parameter score hero. Replaced by the absent-reading panel when false. */
  showScore: boolean;
  /** The Muscle Age block, delta sentence included. */
  showMuscleAge: boolean;
  /** "Next activity". Only inside the loop. */
  showNext: boolean;
  /** The countdown ring on it. Only inside the loop. */
  showTimer: boolean;
  /**
   * "Try it again". Only on a run that took no reading.
   *
   * A good reading does not need a retake offered beside it: the spec names
   * two CTAs and a quiet Stop, and a fourth button on every card is how the
   * two that matter stop reading as the two that matter. A run that produced
   * NOTHING is the case the affordance exists for, and there it is required —
   * it is one of the two things §3.5 says may never be cut.
   */
  showRetake: boolean;
}

/**
 * What the card puts on screen, from the facts that decide it.
 *
 * ── WHY THE TIMER AND "NEXT" ARE ONE DECISION AND NOT TWO ──
 *
 * Outside the loop there is nothing to advance TO, so a countdown would be a
 * clock counting down to nothing and a "Next" would be a button with no
 * destination. Both are gated on the loop, and the loop is exactly
 * `autoAdvanceSeconds !== null` — the caller passes the interval when it is
 * driving a loop and null when it is not.
 *
 * `nextLabel` is separately nullable because the last stop of a lap has
 * somewhere to go and nothing to name it; the button reads "Next assessment"
 * then. It is not what decides whether the button exists.
 *
 * ── WHY THE MUSCLE AGE HANGS OFF THE SCORE ──
 *
 * A Muscle Age without a score is unreachable: the same D1 branch nulls both.
 * A score without a Muscle Age is NOT — `finalizeMusculage` answers null for a
 * non-positive conditioned value — so the block still renders and prints the
 * em dash. The two nulls are independent facts and the card treats them so.
 *
 * @param options.score - The 0-100 conditioned score, or null (assessmentValid 0).
 * @param options.autoAdvanceSeconds - The loop's interval, or null outside it.
 * @param options.canRetake - Whether the caller gave the card a way to retake.
 */
export function scoreCardAffordances(options: {
  score: number | null;
  autoAdvanceSeconds: number | null;
  canRetake: boolean;
}): ScoreCardAffordances {
  const hasReading = options.score !== null;
  const inLoop = options.autoAdvanceSeconds !== null;
  return {
    showScore: hasReading,
    showMuscleAge: hasReading,
    showNext: inLoop,
    showTimer: inLoop,
    showRetake: options.canRetake && !hasReading,
  };
}

/**
 * The countdown's starting value.
 *
 * Takes the interval it is given rather than reading the constant itself, so
 * that the number on the ring and the number the loop advances on are the same
 * value by construction. The caller passes `AUTO_FLOW_ADVANCE_SECONDS`; a
 * second literal here is how the intro screen and the score card drift apart.
 *
 * @param autoAdvanceSeconds - The loop's interval, or null outside the loop.
 * @returns Whole seconds, or null when there is no countdown.
 */
export function countdownFrom(autoAdvanceSeconds: number | null): number | null {
  if (autoAdvanceSeconds === null) return null;
  if (!Number.isFinite(autoAdvanceSeconds) || autoAdvanceSeconds <= 0) return null;
  return Math.round(autoAdvanceSeconds);
}

/**
 * The quiet affordance at the foot of the card.
 *
 * ── WHY IT CHANGES WORDS (ADR-195, OPEN_GATES B1) ──
 *
 * "Stop here" is honest for a player holding one reading: they stop, and the
 * single record waits for them. It is NOT honest for a player holding four.
 * Their readings are anonymous, they live in a queue on this device, and the
 * thing that turns them into a profile is signing in. B1 asked for the change
 * because this is the moment the player is already deciding to leave — no
 * interruption, no wall, no change to the clock, just the true sentence in the
 * place they are already looking.
 *
 * It does not become a wall and it does not become the loud button. The exit
 * from the loop must stay available: a loop the player cannot leave is a trap
 * (ADR-175), and that is why this affordance exists at all.
 *
 * @param pendingCount How many anonymous readings are queued on this device.
 * @returns The label. "Stop here" for zero or one; the sign-in line above that.
 */
export function stopAffordanceLabel(pendingCount: number, signedIn = false): string {
  // A signed-in reader's readings are already theirs (or queued for the claim
  // to retry); "sign in to keep" would be false, and it was on staging, 10 Sep.
  if (signedIn) return 'Stop here';
  return pendingCount > 1 ? 'Sign in to keep your readings' : 'Stop here';
}

/**
 * The detailed-report button's words (ADR-217).
 *
 * Govind, 10 Sep: it is "View Detailed Report", signed in or not — "Save
 * report" (ADR-217's attempt to warn a signed-out reader about the wall)
 * read as a different action. The wall itself says what it needs. The
 * busy and failed states still change the words, because they change what a
 * tap will do.
 *
 * @param signedIn Whether the reader has an account session.
 * @param busy The claim or navigation behind the button is in flight.
 * @param failed The last attempt failed, so the button retries.
 */
export function reportCtaLabel(signedIn: boolean, busy = false, failed = false): string {
  void signedIn;
  if (busy) return 'Opening your report…';
  if (failed) return 'Try again';
  return 'View Detailed Report';
}

/**
 * The delta as a two- or three-word chip, for the minimal card (ADR-217).
 *
 * The same four facts `deltaSentence` states, and the same rules: the basis
 * decides whether a comparison exists at all, a non-comparing basis prints no
 * digit, a sub-year difference is words and never "0.4", and a measured
 * no-change is "level", never zero. No minus sign — the direction is a word.
 *
 * NAMED FOR ITS PARAMETER (ADR-222). The comparison is per parameter — a
 * 30-day mean of that parameter's readings — so a Flexibility card after a
 * Reflex card is honestly the first FLEXIBILITY reading. Printed as "First
 * reading" it read as "your first Muscle Age", on a lap whose first activity
 * had already produced one (Govind, 11 Sep). With the parameter it says which
 * history is starting; short enough for the tile ("First Flexibility").
 *
 * @param delta Signed years against the rolling mean; negative is younger.
 * @param basis Whether a comparison exists.
 * @param parameter The parameter the comparison is within, when known.
 */
export function deltaChip(
  delta: number | null,
  basis: MuscleAgeDeltaBasis,
  parameter?: string | null,
): string {
  if (basis === 'first_reading') return parameter ? `First ${parameter}` : 'First reading';
  if (basis === 'building_baseline') return 'Building baseline';
  if (delta === null) return 'No comparison';
  const magnitude = Math.abs(delta);
  if (magnitude < MIN_SPOKEN_YEARS) return 'Level with average';
  const direction = delta < 0 ? 'younger' : 'older';
  if (magnitude < 1) return `Under 1 yr ${direction}`;
  const years = Math.round(magnitude);
  return `${years} ${years === 1 ? 'yr' : 'yrs'} ${direction}`;
}
