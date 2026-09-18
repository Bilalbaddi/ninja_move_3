'use client';
// Ported from kriya-v3-main/src/components/games/shared/intake-card.tsx. Adapted: none.

/**
 * IntakeCard — the one form in the flow, for every family (ADR-178, ADR-180).
 *
 * ── WHAT IT ASKS, AND THE TWO OPPOSITE LIFETIMES ──
 *
 *   AGE and GENDER are PROPERTIES. They pick the band the score is read
 *   against, they barely change, and re-asking a returning player is pure
 *   friction. Asked ONCE PER LIFETIME — when both are already known the block
 *   is not rendered at all, not pre-filled and shown, not shown greyed. A
 *   player who answered as a stranger keeps that answer when they sign in,
 *   because `useDemographicsStore` claims it into the profile.
 *
 *   LIFESTYLE is a PROPERTY too, and it rides with them for that reason
 *   (ADR-198). `LIVES[].exclude` has named the activities a lifestyle must
 *   not be offered since the port, and until this card asked, nothing in the
 *   app ever stated one — so the loop offered `Blindfold Leg Stand` to a
 *   pregnant player, which is the exact case the list was written to prevent.
 *   It is asked beside age and gender, on the one screen guaranteed to be seen
 *   before any activity, so the exclusion is live from the first lap rather
 *   than from whenever somebody finds a settings page. `/app/life/<slug>`
 *   stays reachable for a reader whose answer changes.
 *
 *   Unlike the other two it is OPTIONAL and it is a MULTI-select: the five are
 *   not mutually exclusive, and an unanswered card means all twelve, which is
 *   today's behaviour unchanged. Nothing about it blocks entry.
 *
 *   It has its OWN lifetime, separate from age and gender's (ADR-200). It
 *   shipped later than they did, so a device can know the profile and never
 *   have been asked this — every reader who was already using the app, which
 *   is the population `LIVES[].exclude` most needs to hear from. `asksProfile`
 *   and `asksLifestyle` are therefore two questions and not one, and a
 *   returning reader sees the lifestyle block ALONE. Once answered — an
 *   answer of none included — it is not asked again.
 *
 *   Nothing here asks about a condition and nothing here is diagnostic. It
 *   asks how somebody's days go, so the activities suit them.
 *
 *   PAIN is a STATE. It is true today and may be false tomorrow, which is why
 *   the gate's own record expires after a day. Asked once per SESSION — on the
 *   first activity, when the device has no fresh answer — and never remembered
 *   as a property. `asksPain` is the caller's reading of the pain gate, not a
 *   guess made here.
 *
 * ── WHY THE PAIN QUESTION HAS NO DEFAULT ──
 *
 * A pre-set "no" would be the product answering a health question on the
 * player's behalf and then measuring them on the strength of its own answer.
 * The switch starts in NEITHER position — the thumb sits centred and
 * half-width — and the primary action stays disabled until it is touched.
 * That costs one tap and is not negotiable.
 *
 * ── WHY YES IS A FULL STOP, NOT A BRANCH (ADR-178) ──
 *
 * It used to ask where it hurt and how badly, then route `bad` to care and let
 * `mild` play on with that joint excluded. Govind's call: *"Just Yes or No is
 * enough. If pain is there it should clearly tell them not to play & move back
 * to the World page."*
 *
 * That is the safer rule as well as the shorter one. The excluded-joint path
 * assumed we could name the joint an activity loads, and these activities load
 * more than they name — a jump is not only knees. Answering yes ends the flow
 * on a screen that says so plainly, with one way out and an undo, because a
 * mis-tap on a health question should not cost someone their session.
 *
 * **A yes writes NO pain record**, and that is the caller's contract too:
 * storing `bad` would make the shell's own mount guard redirect the player to
 * `/app/care` for twenty-four hours — a different screen from the one they
 * were just sent to, and a promise nobody made them. Pain is a state; the next
 * attempt asks again.
 *
 * ── WHY THE TYPE IS THIS BIG ──
 *
 * The player is two to three metres away, propping the phone against
 * something. The house scale — 8.5px eyebrows, 9.5px captions — is built for a
 * phone in the hand and is unreadable at that distance. This card uses the
 * distance scale the play screen's action cue set (ADR-173). Colours, radii,
 * easing and the one family are the house tokens, unchanged, and the glass is
 * the `.fri-*` block in `isotropy.css` — there is one glass treatment, not two.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';

import type { Gender } from '@/stores/demographics-store';
import { LIFESTYLE_CHOICES } from '@/stores/lifestyle-store';

// ────────────────────────────────────────────
// The age control
// ────────────────────────────────────────────

/**
 * The age range the control offers.
 *
 * Bounded by the band tables the score is read against rather than by biology:
 * outside them there is no cohort to compare a reading to, and the result
 * screen already refuses to borrow a neighbouring cohort's rating word.
 */
export const INTAKE_AGE_MIN = 12;
export const INTAKE_AGE_MAX = 90;

/** Where the control opens when the player has never given an age. */
export const INTAKE_AGE_START = 30;

/** The three values the scoring engine accepts, in the order they are shown. */
const GENDERS: readonly { id: Gender; label: string }[] = Object.freeze([
  { id: 'female', label: 'Female' },
  { id: 'male', label: 'Male' },
  { id: 'other', label: 'Other' },
]);

/** Clamp an age into the range the bands cover. */
export function clampAge(value: number): number {
  if (!Number.isFinite(value)) return INTAKE_AGE_START;
  return Math.min(INTAKE_AGE_MAX, Math.max(INTAKE_AGE_MIN, Math.round(value)));
}

// ────────────────────────────────────────────
// Props
// ────────────────────────────────────────────

/** What the card hands back when the player commits. */
export interface IntakeAnswer {
  age: number;
  gender: Gender;
  /**
   * Always true.
   *
   * A yes never reaches `onSubmit` — it ends the flow through `onStop`. The
   * field stays so the caller writes the same pain record it always did,
   * rather than inferring one from the absence of a field.
   */
  noPain: true;
  /**
   * The lifestyles the reader ticked, by slug — or NULL when the card did not
   * ask, which is every activity after the first.
   *
   * The distinction is load-bearing and is ADR-193's A9 lesson applied to a
   * third field: an empty ARRAY is an answer ("none of these fit"), and the
   * caller must write it, clearing anything stated before. NULL is not an
   * answer, and a caller that wrote it as one would erase a stated lifestyle
   * on the second activity — which is exactly how A9 lost every reading after
   * the first.
   */
  lifestyles: readonly string[] | null;
}

export interface IntakeCardProps {
  /**
   * The age already on this device or in the player's profile, if any.
   *
   * When present alongside {@link knownGender} the age and gender block is not
   * rendered. A player who has answered once never sees the question again.
   */
  knownAge?: number | null;
  /** The gender already known, paired with {@link knownAge}. */
  knownGender?: Gender | null;
  /**
   * The lifestyles already stated on this device, by slug.
   *
   * Shown ticked when the question is asked, so a reader correcting one answer
   * on the card does not have to re-state the others. Read from
   * `useLifestyleStore` by the caller; this card never inspects storage.
   */
  knownLifestyles?: readonly string[] | null;
  /**
   * Whether to ask about the lifestyle at all.
   *
   * TRUE when nothing has ever been answered on this device — including by a
   * reader who has an age and a gender on it, which is the whole of ADR-200.
   * FALSE once an answer exists, `[]` included: a reader who ticked none of
   * the five has answered, and asking again would make an optional question a
   * nag. The caller reads `lifestyleAnswered(slugs)`; this card never
   * inspects storage.
   *
   * Independent of {@link knownAge} — the two questions have separate
   * lifetimes because the lifestyle one shipped later.
   */
  asksLifestyle?: boolean;
  /**
   * Whether to ask about pain at all.
   *
   * TRUE on the first activity of a session — the device has no fresh
   * pain-gate answer. FALSE once one exists, because the answer covers the
   * session and re-asking between activities is the friction the loop exists
   * to remove. The caller reads `getPainGateRecord()`; this card never
   * inspects storage itself.
   *
   * With pain not asked, demographics known and the lifestyle answered there
   * is nothing left to ask, and the caller should not render the card at all.
   */
  asksPain?: boolean;
  /** The player answered no, and everything the assessment needs is in hand. */
  onSubmit: (answer: IntakeAnswer) => void;
  /**
   * The player answered yes. Nothing is measured and no session starts — the
   * caller takes them back to the activities (`/app/games`) and writes NO
   * pain record.
   */
  onStop: () => void;
  /** Leave without answering — the only way out, and always available. */
  onClose: () => void;
}

// ────────────────────────────────────────────
// Pieces
// ────────────────────────────────────────────

/**
 * The pain answer: one switch, two states, no default.
 *
 * A switch rather than two plates because there is one question with one
 * answer, and a pair of large cards implied two doors — which is what the
 * branching version behind them used to be. It starts in neither position, so
 * the thumb sits centred until it is touched: an unset switch that looked
 * "off" would be a pre-filled health answer.
 */
function PainToggle({
  value,
  onChange,
}: {
  value: boolean | null;
  onChange: (yes: boolean) => void;
}): React.ReactElement {
  return (
    <div className="fri-toggle" role="group" aria-label="Does any joint hurt today?">
      <span
        className="fri-thumb"
        aria-hidden="true"
        data-at={value === null ? 'none' : value ? 'yes' : 'no'}
      />
      <button
        type="button"
        className="fri-opt"
        aria-pressed={value === false}
        onClick={() => onChange(false)}
      >
        No
      </button>
      <button
        type="button"
        className="fri-opt"
        aria-pressed={value === true}
        onClick={() => onChange(true)}
      >
        Yes
      </button>
    </div>
  );
}

/**
 * What a yes leads to.
 *
 * It replaces the card's contents rather than appearing under them, because
 * the answer has ended the flow and leaving the age control and a Begin button
 * on screen would be offering two things at once — one of which we have just
 * said not to do.
 *
 * Plain, and not alarming. A sore knee is an ordinary thing; the screen says
 * what to do about today and nothing more. No diagnosis, no advice about the
 * joint, and no number.
 */
function StopPanel({
  onStop,
  onUndo,
}: {
  onStop: () => void;
  onUndo: () => void;
}): React.ReactElement {
  return (
    <div className="fri-stop">
      <span className="fri-stop-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v5" />
          <path d="M12 16.4v.1" />
        </svg>
      </span>
      <p className="fri-eyebrow">Not today</p>
      <h2 className="fri-stop-title">Give the joint a rest</h2>
      <p className="fri-stop-body">
        These activities ask a lot of a sore joint. Come back when it has
        settled — the reading will keep.
      </p>
      <button type="button" onClick={onStop} className="fri-cta fri-cta-on">
        Back to activities
      </button>
      <button type="button" onClick={onUndo} className="fri-undo">
        I tapped that by mistake
      </button>
    </div>
  );
}

/**
 * The lifestyle question: five chips, any number of them, none required.
 *
 * ── WHY CHIPS AND NOT A LIST WITH BLURBS ──
 *
 * `/app/life/<slug>` is where a lifestyle is explained — a page of it, per
 * lifestyle. This is a tick-box on the way into an activity, and reproducing
 * even one line of that page's copy here would put authored clinical content
 * in two places and add four hundred pixels to a card that already scrolls at
 * 375x812. The five names carry themselves.
 *
 * ── WHY NOTHING IS PRE-TICKED, AND WHY THAT IS NOT THE PAIN RULE ──
 *
 * The pain switch has no default because a pre-set "no" would be the product
 * answering a health question on somebody's behalf. Here nothing ticked is a
 * real and complete answer — it is what everybody got before this question
 * existed — so there is nothing to guard against and no state to leave unset.
 *
 * The labels come from `LIVES` and are never re-typed here.
 */
function LifestylePicker({
  chosen,
  onToggle,
}: {
  chosen: readonly string[];
  onToggle: (slug: string) => void;
}): React.ReactElement {
  return (
    <div
      role="group"
      aria-label="How your days go"
      style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}
    >
      {LIFESTYLE_CHOICES.map((c) => {
        const on = chosen.includes(c.slug);
        return (
          <button
            key={c.slug}
            type="button"
            onClick={() => onToggle(c.slug)}
            aria-pressed={on}
            style={{
              padding: '6px 11px',
              borderRadius: 'var(--r-full)',
              border: `1px solid ${on ? 'var(--ice)' : 'var(--stroke)'}`,
              background: on ? 'var(--ice)' : 'var(--glass)',
              color: on ? '#0A0D10' : 'var(--sub)',
              fontFamily: 'var(--disp)',
              fontSize: 'clamp(12px, 3.2vw, 13.5px)',
              fontWeight: 600,
              lineHeight: 1.1,
              cursor: 'pointer',
              transition: 'all var(--d-f) var(--e-out)',
            }}
          >
            {c.label}
          </button>
        );
      })}
    </div>
  );
}

/** The −/+ control either side of the age. Big targets, no keyboard. */
function AgeStep({
  sign,
  onPress,
  disabled,
}: {
  sign: '-' | '+';
  onPress: () => void;
  disabled: boolean;
}): React.ReactElement {
  return (
    <button
      type="button"
      onClick={onPress}
      disabled={disabled}
      aria-label={sign === '-' ? 'Younger by one year' : 'Older by one year'}
      style={{
        width: 52,
        height: 52,
        flex: '0 0 auto',
        borderRadius: 'var(--r-full)',
        border: '1px solid var(--stroke2)',
        background: 'var(--glass2)',
        color: 'var(--ink)',
        fontFamily: 'var(--disp)',
        fontSize: 26,
        fontWeight: 300,
        lineHeight: 1,
        opacity: disabled ? 0.3 : 1,
        cursor: disabled ? 'default' : 'pointer',
        transition: 'transform var(--d-xf) var(--e-out), background var(--d-f) var(--e-out)',
      }}
    >
      {sign === '-' ? '−' : '+'}
    </button>
  );
}

// ────────────────────────────────────────────
// The card
// ────────────────────────────────────────────

/**
 * The intake card.
 *
 * @param props See {@link IntakeCardProps}.
 */
export default function IntakeCard({
  knownAge,
  knownGender,
  knownLifestyles,
  asksLifestyle = true,
  asksPain = true,
  onSubmit,
  onStop,
  onClose,
}: IntakeCardProps): React.ReactElement {
  /**
   * Whether the profile half is asked at all.
   *
   * Both halves must be present to skip it: an age with no gender still leaves
   * the band lookup a guess, and guessing is the thing this product does not
   * do with a clinical input.
   */
  const asksProfile = knownAge == null || knownGender == null;

  const [age, setAge] = useState<number>(() => clampAge(knownAge ?? INTAKE_AGE_START));
  const [gender, setGender] = useState<Gender | null>(knownGender ?? null);
  /**
   * The lifestyles ticked so far. Seeded from what the device already knows,
   * so the card never asks a reader to re-state an answer to see it.
   */
  const [lifestyles, setLifestyles] = useState<readonly string[]>(
    () => knownLifestyles ?? [],
  );
  /** null until the switch is touched. `true` means a joint hurts. */
  const [hurts, setHurts] = useState<boolean | null>(null);

  const stepAge = useCallback((by: number) => {
    setAge((prev) => clampAge(prev + by));
  }, []);

  const toggleLifestyle = useCallback((slug: string) => {
    setLifestyles((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug],
    );
  }, []);

  /**
   * Everything the assessment needs is answered.
   *
   * When the pain switch is not shown there is nothing to answer about today,
   * so the profile alone gates the action. When it IS shown, only an explicit
   * NO will do — neither null nor yes.
   *
   * The lifestyle is deliberately absent from this expression. It is optional,
   * an untouched picker is a complete answer, and a safety question that
   * BLOCKED entry would be answered at random by everybody in a hurry.
   */
  const ready = useMemo(
    () => (asksPain ? hurts === false : true) && (!asksProfile || gender !== null),
    [asksPain, hurts, asksProfile, gender],
  );

  const commit = useCallback(() => {
    if (asksPain && hurts !== false) return;
    const resolvedGender = asksProfile ? gender : (knownGender ?? gender);
    if (!resolvedGender) return;
    onSubmit({
      age: asksProfile ? age : clampAge(knownAge ?? age),
      gender: resolvedGender,
      noPain: true,
      // NULL when the question was not on screen. The caller must not treat
      // that as "none" — see `IntakeAnswer.lifestyles`.
      lifestyles: asksLifestyle ? lifestyles : null,
    });
  }, [
    asksPain,
    hurts,
    asksProfile,
    asksLifestyle,
    gender,
    knownGender,
    knownAge,
    age,
    lifestyles,
    onSubmit,
  ]);

  // Escape closes, like every other modal in the app.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  /**
   * The heading counts what is actually being asked.
   *
   * The once-per-lifetime block is TWO questions — the profile and the
   * lifestyle — and today's pain switch is the third. Saying "two quick
   * things" over three blocks is a small lie, and small lies about the length
   * of a form are the ones people remember. The lifestyle is counted even
   * though it is optional, because it is on the screen and a reader counts
   * what they can see, not what is required.
   *
   * Each block counts for itself (ADR-200). They used to be added as a pair
   * because they were shown as a pair; a returning reader now sees the
   * lifestyle alone and is told "One quick thing", which is the truth about
   * the card in front of them.
   */
  const asked =
    (asksProfile ? 1 : 0) + (asksLifestyle ? 1 : 0) + (asksPain ? 1 : 0);

  /** Small numbers spelled out, because the heading is prose. */
  const ASKED_WORD: Record<number, string> = {
    1: 'One quick thing',
    2: 'Two quick things',
    3: 'Three quick things',
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Before we measure"
      className="fri-scrim"
    >
      <div className="fri-card">
        <button type="button" onClick={onClose} aria-label="Close" className="fri-close">
          {'×'}
        </button>

        {hurts === true ? (
          <StopPanel onStop={onStop} onUndo={() => setHurts(null)} />
        ) : (
        <>
        <p className="fri-eyebrow">Before we measure</p>
        <h2 className="fri-title">
          {ASKED_WORD[asked] ?? 'A few quick things'}
        </h2>
        <p className="fri-sub">
          {/* "Asked once, ever" is a promise about the once-per-lifetime
              block, and it holds for either half of it on its own — a
              returning reader is being asked this once and then never again,
              which is exactly what it says. */}
          {asksProfile || asksLifestyle
            ? 'Asked once, ever. The rest runs on its own.'
            : 'Just today’s answer. Everything after this runs on its own.'}
        </p>

        {asksProfile ? (
          <section style={{ marginTop: 12 }}>
            <p className="fri-eyebrow">Your age</p>
            <div
              style={{
                marginTop: 8,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
              }}
            >
              <AgeStep sign="-" onPress={() => stepAge(-1)} disabled={age <= INTAKE_AGE_MIN} />
              <div style={{ textAlign: 'center', minWidth: 0, flex: 1 }}>
                <div
                  aria-live="polite"
                  style={{
                    fontFamily: 'var(--disp)',
                    fontSize: 'clamp(40px, 11vw, 54px)',
                    fontWeight: 200,
                    letterSpacing: '-.03em',
                    // 1.16, not 1 (OPEN_GATES A14). At this size the digits'
                    // own box is taller than a line box of 1, so the number's
                    // text rect ran 4 px into the "years" rect below it. No
                    // reader could see it — digits have no descenders — but
                    // the walker measures live text rects and reported the
                    // touch on every pre-play screenshot since ADR-193. The
                    // line box now contains the glyphs it is drawing.
                    lineHeight: 1.16,
                    color: 'var(--ink)',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {age}
                </div>
                <div style={{ marginTop: 4, fontSize: 11.5, color: 'var(--faint)' }}>years</div>
              </div>
              <AgeStep sign="+" onPress={() => stepAge(1)} disabled={age >= INTAKE_AGE_MAX} />
            </div>

            <input
              type="range"
              min={INTAKE_AGE_MIN}
              max={INTAKE_AGE_MAX}
              value={age}
              aria-label="Your age"
              onChange={(e) => setAge(clampAge(Number(e.target.value)))}
              // 22px, not the UA's 32 (ADR-215, B8). Chrome gives a range
              // input a 32 px box for a 16 px track and a 16 px thumb; the
              // extra sixteen are the tallest single piece of dead space on
              // the card. The thumb is unclipped at 22 and the target is the
              // full width of the card.
              style={{ width: '100%', height: 22, marginTop: 10, accentColor: 'var(--ice)' }}
            />

            <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
              {GENDERS.map((g) => {
                const on = gender === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGender(g.id)}
                    aria-pressed={on}
                    style={{
                      flex: 1,
                      padding: '11px 6px',
                      borderRadius: 'var(--r-sm)',
                      border: `1px solid ${on ? 'var(--ice)' : 'var(--stroke)'}`,
                      background: on ? 'var(--ice)' : 'var(--glass)',
                      color: on ? '#0A0D10' : 'var(--sub)',
                      fontFamily: 'var(--disp)',
                      fontSize: 'clamp(13px, 3.6vw, 15px)',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all var(--d-f) var(--e-out)',
                    }}
                  >
                    {g.label}
                  </button>
                );
              })}
            </div>
            <p style={{ marginTop: 6, fontSize: 11, lineHeight: 1.4, color: 'var(--faint)' }}>
              These pick the group you are compared against. Nothing else.
            </p>
          </section>
        ) : null}

        {/* Deliberately the most compact block on the card.

            It is optional, it is the third thing on a screen that had two, and
            at 375x812 the card had 44 px of headroom before this arrived. A
            full question-and-caution treatment like the two blocks either side
            costs about 240 px and pushes Begin well below the fold, which is
            the defect B4b was opened for on a different screen. So: a label,
            the chips, one line of why. The lifestyle is EXPLAINED on
            `/app/life/<slug>`, a page each, and nothing here is trying to be
            that page.

            `asksLifestyle`, not `asksProfile` (ADR-200): a returning reader
            who has never been asked gets this block and only this block, on a
            card with no age control and no gender row above it. */}
        {asksLifestyle ? (
          <section style={{ marginTop: asksProfile ? 10 : 14 }}>
            <p className="fri-eyebrow">How your days go · optional</p>
            <LifestylePicker chosen={lifestyles} onToggle={toggleLifestyle} />
            <p style={{ marginTop: 6, fontSize: 11, lineHeight: 1.4, color: 'var(--faint)' }}>
              Only changes which activities we offer. Change it any time.
            </p>
          </section>
        ) : null}

        {asksPain ? (
          <section style={{ marginTop: asksProfile || asksLifestyle ? 10 : 14 }}>
            <p className="fri-eyebrow">Today</p>
            <p className="fri-question">Does any joint hurt today?</p>
            <p className="fri-caution">
              Back, neck, shoulder, knee — anything that hurts more than a little.
              These activities are not for a sore joint.
            </p>
            <div style={{ marginTop: 10 }}>
              <PainToggle value={hurts} onChange={setHurts} />
            </div>
          </section>
        ) : null}

        <button type="button" onClick={commit} disabled={!ready} className="fri-cta">
          Begin
        </button>
        <p className="fri-foot">
          Prop the phone up and step back. The rest runs without you touching it.
        </p>
        </>
        )}
      </div>
    </div>
  );
}
