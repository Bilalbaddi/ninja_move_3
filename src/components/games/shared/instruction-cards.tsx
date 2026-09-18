'use client';
// Ported from kriya-v3-main/src/components/games/shared/instruction-cards.tsx. Adapted: none.

/**
 * InstructionCards — the instruction layer as a HUD widget over a running
 * backdrop, for all twelve (ADR-175, generalised by ADR-188; rebuilt as a swipe
 * deck on 10 Sep 2026).
 *
 * ── ONE SCREEN, MANY CALLERS ──
 *
 * The Final Run renders through this too (`final-run-instruction-cards.tsx`).
 * A reference implementation that copies are hand-matched to drifts by one
 * padding value per phase; there is one screen.
 *
 * ── WHY CARDS THAT MOVE THEMSELVES ──
 *
 * The player is across the room. Every "Next" we ask for is a walk to the
 * phone and back, so the deck advances on a timer and shows how long each card
 * has left.
 *
 * ── AND WHY THE CARD IS NOW THE CONTROL (field test, 10 Sep) ──
 *
 * ADR-206 put four pill buttons under the card — back, hold, next, skip.
 * Govind, on a phone: the buttons were "very less intuitive … the user should
 * be able to swipe the instruction card itself, hold card should hold the auto
 * swipe". So the card behaves like every story card a phone owner has used:
 *
 *   · SWIPE it left or right to step; it follows the thumb and springs back if
 *     the swipe was not meant;
 *   · TAP it to go on (the left edge goes back);
 *   · PRESS AND HOLD it and the clock holds, its segment visibly stopped,
 *     until the thumb lifts;
 *   · a pause toggle beside the progress bar, and the space bar, hold the deck
 *     until pressed again — for a reader who is not holding the phone, and for
 *     assistive technology;
 *   · Skip, and on the last card Start, leave it.
 *
 * The rules live in `config/isotropy/instruction-nav.ts` — the reducer and
 * `readGesture` — because this project's vitest has no JSX transform, and
 * behaviour in a `.tsx` is behaviour with no test.
 *
 * ── THE MARK (ADR-206, half of F3) ──
 *
 * The lockup sits at the top of the HUD, absolutely placed so it cannot disturb
 * the deck's bottom-anchored column. It is NOT placed on any camera screen (A70).
 */

import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';

import {
  INSTRUCTION_CARD_MS,
  type CardMotion,
  type InstructionCard,
} from '@/config/isotropy/instruction-deck';
import BrandLockup from '@/components/isotropy/brand-lockup';
import {
  deckRunning,
  initialDeckState,
  readGesture,
  reduceDeck,
  type DeckAction,
  type DeckState,
} from '@/config/isotropy/instruction-nav';

/**
 * The conditional motions are applied as CLASSES, not as inline shorthand:
 * `motion-audit.mjs` reads an inline shorthand as a list of keyframe names, so
 * a variable there is reported as a keyframe that does not exist. The rules sit
 * beside their `@keyframes` in `src/styles/isotropy/isotropy.css`.
 */
const CLASS_SEGMENT_FILL = 'frc-seg-fill';
const CLASS_CARD_IN_NEXT = 'frc-card-in-next';
const CLASS_CARD_IN_BACK = 'frc-card-in-back';

/**
 * The smallest a control on this screen may be, on both axes — the floor every
 * platform guideline sets. The card itself is far larger than this.
 */
const MIN_TAP = 44;

/** How far the card leans while it is dragged, degrees per 100 px. */
const DRAG_TILT = 2.2;

// ────────────────────────────────────────────
// The figure
// ────────────────────────────────────────────

/** Every figure is drawn on this grid, so proportions cannot drift between them. */
const STROKE = 'var(--ice)';
const FAINT = 'rgba(156,194,230,.28)';

/** The head/spine/arms/legs skeleton the body figures share. */
function Skeleton({
  className,
  arms = 'M36 29l-11 7M36 29l11 7',
  legs = 'M36 42l-9 13M36 42l9 13',
}: {
  className?: string;
  arms?: string;
  legs?: string;
}): React.ReactElement {
  return (
    <g className={className}>
      <circle cx="36" cy="18" r="6.5" stroke={STROKE} strokeWidth="3" />
      <path d="M36 25v17" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
      <path d={arms} stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
      <path d={legs} stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

/**
 * The micro-animation beside each card.
 *
 * Deliberately a diagram and not an illustration: a stick figure at this size
 * reads from across a room where a photograph does not, and it can be made to
 * MOVE the way the card says. It takes no reading as an input, so it is a
 * picture and never a claim (the rule `motion-glyph.tsx` sets).
 */
function CardFigure({ motion }: { motion: CardMotion }): React.ReactElement {
  if (motion === 'clock') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <circle cx="36" cy="36" r="26" stroke={FAINT} strokeWidth="2.5" />
        <circle
          cx="36"
          cy="36"
          r="26"
          stroke={STROKE}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="163"
          strokeDashoffset="163"
          transform="rotate(-90 36 36)"
          style={{ animation: 'frcSweep 2.6s var(--e-inout) infinite both' }}
        />
        <path d="M36 22v15l10 6" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }

  if (motion === 'read') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <rect
            key={i}
            x={14 + i * 9.5}
            y={20}
            width="5"
            height="32"
            rx="2.5"
            fill={STROKE}
            style={{
              transformOrigin: `${16.5 + i * 9.5}px 52px`,
              animation: `frcBar 1.9s var(--e-inout) ${i * 0.11}s infinite both`,
            }}
          />
        ))}
      </svg>
    );
  }

  // ── Fish Tap: a hand crossing to meet something drifting past ──
  if (motion === 'tap') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <circle cx="52" cy="30" r="5" fill={FAINT} className="frc-drift" />
        <Skeleton className="frc-tap" arms="M36 29l-11 9M36 29l13 2" />
      </svg>
    );
  }

  // ── Great Warrior: a leg swinging up through the stack ──
  if (motion === 'kick') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        {[52, 44, 36, 28].map((cy, i) => (
          <circle key={cy} cx="56" cy={cy} r="3.4" fill={FAINT} opacity={0.4 + i * 0.16} />
        ))}
        <Skeleton className="frc-kick" arms="M36 29l-10 8M36 29l10 8" legs="M36 42l-8 13M36 42l12 6" />
      </svg>
    );
  }

  // ── Humanstand: one leg, and the smallest sway a figure can show ──
  if (motion === 'hold') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <path d="M16 58h40" stroke={FAINT} strokeWidth="2.5" strokeLinecap="round" />
        <Skeleton
          className="frc-hold"
          arms="M36 30l-7 6 7 4 7-4-7-6"
          legs="M36 42v14M36 42l8 7-4 5"
        />
      </svg>
    );
  }

  // ── Peacock's head target / Fish Tap's black fish: the head leans in ──
  // (ADR-219). The arms stay where they are; only the head moves to the target.
  if (motion === 'head') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <circle cx="47" cy="14" r="4.2" stroke={FAINT} strokeWidth="2" className="frc-head-target" />
        <Skeleton className="frc-head" arms="M36 30l-16 4M36 30l16 4" />
      </svg>
    );
  }

  // ── Peacock Stance: arms opening wide, and held there ──
  if (motion === 'reach') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <circle cx="14" cy="34" r="3.4" fill={FAINT} />
        <circle cx="58" cy="34" r="3.4" fill={FAINT} />
        <circle cx="36" cy="8" r="3.4" fill={FAINT} />
        <Skeleton className="frc-reach" arms="M36 30l-16 4M36 30l16 4" legs="M36 42v14M36 42l8 7-4 5" />
      </svg>
    );
  }

  // ── Blindfold Leg Stand: the eye closing ──
  if (motion === 'eyes') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <path
          d="M12 36c8-11 18-16 24-16s16 5 24 16c-8 11-18 16-24 16s-16-5-24-16z"
          stroke={FAINT}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="36" cy="36" r="7.5" stroke={STROKE} strokeWidth="3" className="frc-eye-open" />
        <path
          d="M12 36c8 11 18 16 24 16s16-5 24-16"
          stroke={STROKE}
          strokeWidth="3"
          strokeLinecap="round"
          className="frc-eye-lid"
        />
      </svg>
    );
  }

  // The three runner body figures share the skeleton and differ only in the
  // class that animates it.
  const figureClass =
    motion === 'jump' ? 'frc-jump' : motion === 'squat' ? 'frc-squat' : 'frc-approach';

  return (
    <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
      {motion !== 'approach' ? (
        <rect
          x="8"
          y={motion === 'jump' ? 52 : 20}
          width="56"
          height="5"
          rx="2.5"
          fill={FAINT}
          style={{ animation: 'frcObstacle 1.6s var(--e-out) infinite both' }}
        />
      ) : null}
      <Skeleton className={figureClass} />
    </svg>
  );
}

// ────────────────────────────────────────────
// The deck
// ────────────────────────────────────────────

export interface InstructionCardsProps {
  /**
   * The deck, already built and already capped — by `buildActivityDeck` (the
   * nine) or `buildInstructionCards` (the Final Run). This component never
   * assembles copy.
   */
  cards: readonly InstructionCard[];
  /** The deck finished, or the player left it. Always called exactly once. */
  onDone: () => void;
  /** Honour the reader's motion setting: no auto-advance, no figure animation. */
  reducedMotion?: boolean;
}

/** The pause/play glyph, drawn, not an emoji (ADR-160). */
function ClockGlyph({ running }: { running: boolean }): React.ReactElement {
  return running ? (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <rect x="2.5" y="2" width="3" height="10" rx="1" fill="currentColor" />
      <rect x="8.5" y="2" width="3" height="10" rx="1" fill="currentColor" />
    </svg>
  ) : (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M4 2.4v9.2a.6.6 0 0 0 .9.5l7.3-4.6a.6.6 0 0 0 0-1L4.9 1.9a.6.6 0 0 0-.9.5z" fill="currentColor" />
    </svg>
  );
}

/**
 * The swipeable, holdable, auto-advancing instruction deck.
 *
 * @param props See {@link InstructionCardsProps}.
 */
export default function InstructionCards({
  cards,
  onDone,
  reducedMotion = false,
}: InstructionCardsProps): React.ReactElement {
  /**
   * `cards.length` through a ref, so the reducer every input shares is stable
   * for the life of the deck. A deck does not change length mid-read.
   */
  const countRef = useRef(cards.length);
  countRef.current = cards.length;

  const [state, dispatch] = useReducer(
    (prev: DeckState, action: DeckAction) => reduceDeck(prev, action, countRef.current),
    reducedMotion,
    initialDeckState,
  );
  const { at } = state;
  const running = deckRunning(state);

  /** Which way the last step went, so the next card arrives from that side. */
  const [dir, setDir] = useState<'next' | 'back'>('next');
  /** The reader has touched the deck at least once; the hint can go. */
  const [touched, setTouched] = useState(false);

  /**
   * `onDone` must fire once and only once. The timer, a swipe, a tap, the
   * arrows and Skip can all reach the end; the reducer refuses to leave
   * `done`, and this ref is the second guard (React 18 double-invokes effects
   * in development).
   */
  const doneRef = useRef(false);
  useEffect(() => {
    if (!state.done || doneRef.current) return;
    doneRef.current = true;
    onDone();
  }, [state.done, onDone]);

  const step = useCallback((to: 'next' | 'back') => {
    setDir(to);
    setTouched(true);
    dispatch(to);
  }, []);
  const finish = useCallback(() => dispatch('finish'), []);
  const togglePause = useCallback(() => {
    setTouched(true);
    dispatch(state.paused ? 'resume' : 'pause');
  }, [state.paused]);

  /**
   * The clock, and it RESUMES.
   *
   * A hold stops it mid-card; lifting the thumb must carry on from there, not
   * restart the card and not skip it. So the time left on this card is kept in
   * a ref: spent while running, frozen while held, and reset to the full beat
   * only when the card changes. The segment fill is the same clock drawn — a
   * CSS animation whose play state follows `running` — so the bar and the
   * advance cannot disagree.
   */
  const remainingRef = useRef(INSTRUCTION_CARD_MS);
  const cardRef = useRef(at);
  useEffect(() => {
    if (cardRef.current !== at) {
      cardRef.current = at;
      remainingRef.current = INSTRUCTION_CARD_MS;
    }
    if (!running) return;
    const started = performance.now();
    const timer = window.setTimeout(() => dispatch('tick'), Math.max(0, remainingRef.current));
    return () => {
      window.clearTimeout(timer);
      remainingRef.current -= performance.now() - started;
    };
  }, [at, running]);

  /**
   * Keyboard: ← → step, space toggles the pause. On `window`, because this
   * deck is a HUD and nothing in it holds focus on arrival. Space on a focused
   * button is left to the button.
   */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') step('back');
      else if (e.key === 'ArrowRight') step('next');
      else if (e.key === ' ' || e.key === 'Spacebar') {
        const el = document.activeElement;
        if (el instanceof HTMLElement && (el.tagName === 'BUTTON' || el.tagName === 'A')) return;
        e.preventDefault();
        togglePause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, togglePause]);

  // ── The gesture ─────────────────────────────────────────────────────────
  //
  // Pointer events, one path for touch, pen and mouse. The press lands on
  // contact (the clock holds at once), the card follows a horizontal drag, and
  // the lift is read by `readGesture`: a swipe steps, a tap steps, a hold does
  // nothing but let the clock go again. `touch-action: pan-y` hands vertical
  // movement back to the browser, so the card never traps a scroll.
  const [dragX, setDragX] = useState(0);
  const gesture = useRef<{ id: number; x: number; y: number; t: number; w: number; left: number } | null>(null);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (gesture.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), w: rect.width, left: rect.left };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setTouched(true);
    dispatch('press');
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    // Follow only a horizontal drag; a mostly vertical one is not ours.
    if (Math.abs(dx) > Math.abs(dy)) setDragX(dx);
  };

  const endGesture = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    setDragX(0);
    dispatch('release');
    if (cancelled) return;
    const move = readGesture({
      dx: e.clientX - g.x,
      dy: e.clientY - g.y,
      ms: performance.now() - g.t,
      startX: (g.x - g.left) / Math.max(g.w, 1),
    });
    if (move) step(move);
  };

  const card = cards[at];
  if (!card) return <></>;

  const isLast = at === cards.length - 1;
  const next = cards[at + 1];
  const cardIn = reducedMotion ? undefined : dir === 'next' ? CLASS_CARD_IN_NEXT : CLASS_CARD_IN_BACK;
  const dragging = dragX !== 0;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        padding: '20px 16px calc(14px + env(safe-area-inset-bottom))',
        pointerEvents: 'none',
      }}
    >
      {/* ── THE MARK ── absolute, so it cannot push the bottom column. */}
      <header style={{ position: 'absolute', top: 'calc(18px + env(safe-area-inset-top))', left: 20 }}>
        <BrandLockup size="sm" />
      </header>

      {/* ── THE CLOCK ─────────────────────────────────────────────────────
          One segment per card, and the toggle that holds them. */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, pointerEvents: 'auto' }}>
        <div style={{ flex: 1, display: 'flex', gap: 5 }} aria-hidden="true">
          {cards.map((c, i) => {
            const isNow = i === at;
            const fill = isNow && !reducedMotion ? CLASS_SEGMENT_FILL : undefined;
            return (
              <div
                key={c.id}
                style={{ flex: 1, height: 3, borderRadius: 2, overflow: 'hidden', background: 'rgba(255,255,255,.16)' }}
              >
                <div
                  key={isNow ? `now-${at}` : 'idle'}
                  className={fill}
                  style={{
                    height: '100%',
                    borderRadius: 2,
                    background: 'var(--ice)',
                    width: i > at ? '0%' : '100%',
                    transformOrigin: 'left',
                    transform: isNow ? (reducedMotion ? 'scaleX(1)' : 'scaleX(0)') : 'none',
                    // The class carries the keyframe; the DURATION comes from
                    // the constant, so the bar and the timer cannot drift.
                    animationDuration: `${INSTRUCTION_CARD_MS}ms`,
                    // And it holds when the deck holds — mid-fill, so it also
                    // says how far the card had got. A longhand, which keeps
                    // it out of motion-audit's inline-shorthand trap.
                    animationPlayState: running ? 'running' : 'paused',
                  }}
                />
              </div>
            );
          })}
        </div>
        <button
          type="button"
          className="frc-ctl frc-clock"
          onClick={togglePause}
          disabled={reducedMotion}
          aria-pressed={state.paused}
          aria-label={state.paused ? 'Play the cards' : 'Pause the cards'}
          style={{
            width: MIN_TAP,
            height: MIN_TAP,
            minWidth: MIN_TAP,
            minHeight: MIN_TAP,
            margin: '-10px -8px -10px 0',
            display: 'grid',
            placeItems: 'center',
            border: 0,
            borderRadius: 'var(--r-full)',
            background: 'transparent',
            color: 'var(--sub)',
            cursor: reducedMotion ? 'default' : 'pointer',
            opacity: reducedMotion ? 0 : 1,
          }}
        >
          <span className="frc-clock-dot">
            <ClockGlyph running={!state.paused} />
          </span>
        </button>
      </div>

      {/* ── THE STACK ─────────────────────────────────────────────────────
          The next card peeks from behind the one on top: the one sign, before
          anybody touches anything, that this is a deck and it moves. */}
      <div style={{ position: 'relative', pointerEvents: 'none' }}>
        {next ? <div className="frc-peek" aria-hidden="true" /> : null}

        <div
          key={card.id}
          className={`frc-card${cardIn ? ` ${cardIn}` : ''}${state.pressed ? ' frc-card-held' : ''}`}
          role="group"
          aria-roledescription="card"
          aria-label={`Card ${at + 1} of ${cards.length}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(e) => endGesture(e, false)}
          onPointerCancel={(e) => endGesture(e, true)}
          style={{
            pointerEvents: 'auto',
            touchAction: 'pan-y',
            transform: dragging ? `translateX(${dragX}px) rotate(${(dragX / 100) * DRAG_TILT}deg)` : undefined,
            transition: dragging ? 'none' : undefined,
          }}
        >
          <div className="frc-figure">
            <CardFigure motion={card.motion} />
          </div>

          <div style={{ minWidth: 0, flex: 1 }}>
            <p className="frc-eyebrow">
              <span>{card.eyebrow}</span>
              <span className="frc-count" aria-hidden="true">
                {at + 1}/{cards.length}
              </span>
            </p>
            <p
              className="frc-headline"
              style={{
                fontSize: card.cue ? 'clamp(32px, 9vw, 52px)' : 'clamp(23px, 6.4vw, 33px)',
                fontWeight: card.cue ? 700 : 300,
                letterSpacing: card.cue ? '.02em' : '-.02em',
              }}
            >
              {card.headline}
            </p>
            {card.detail ? <p className="frc-detail">{card.detail}</p> : null}
          </div>

          {!running && !reducedMotion ? (
            <span className="frc-held" aria-live="polite">
              <ClockGlyph running={false} />
              {state.pressed ? 'Holding' : 'Paused'}
            </span>
          ) : null}
        </div>
      </div>

      {/* ── THE WAY OUT ───────────────────────────────────────────────────
          A hint until the reader has touched the deck once, and Skip — which
          becomes Start on the last card, because that is what it does there.
          The two step buttons are for keyboards and screen readers: invisible
          until focused, since a thumb has the card. */}
      <div
        style={{
          pointerEvents: 'auto',
          marginTop: 8,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          minHeight: MIN_TAP,
        }}
      >
        <p className={`frc-hint${touched ? ' frc-hint-gone' : ''}`} aria-hidden={touched}>
          Swipe to move · hold to pause
        </p>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <button
            type="button"
            className="frc-ctl frc-sr"
            onClick={() => step('back')}
            disabled={at === 0}
            aria-label="Previous card"
            style={{ minWidth: MIN_TAP, minHeight: MIN_TAP }}
          >
            Back
          </button>
          <button
            type="button"
            className="frc-ctl frc-sr"
            onClick={() => step('next')}
            aria-label="Next card"
            style={{ minWidth: MIN_TAP, minHeight: MIN_TAP }}
          >
            Next
          </button>
          <button
            type="button"
            className={`frc-ctl frc-skip${isLast ? ' frc-skip-start' : ''}`}
            onClick={finish}
            style={{ minWidth: MIN_TAP, minHeight: MIN_TAP }}
          >
            {isLast || reducedMotion ? 'Start' : 'Skip'}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
