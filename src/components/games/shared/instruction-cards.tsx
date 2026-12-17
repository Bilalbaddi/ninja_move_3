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

  // ── Shikara: seated on a chair, both hands sweeping the paddle down past one hip, then the other ──
  if (motion === 'paddle') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <path d="M10 62c6-2 10-2 16 0s10 2 16 0 10-2 20 0" stroke={FAINT} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M24 44h24M27 44v14M45 44v14" stroke={FAINT} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="36" cy="14" r="6.5" stroke={STROKE} strokeWidth="3" />
        <path d="M36 21v20" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        <path d="M36 41l-7 3v12M36 41l7 3v12" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        <g className="frc-paddle">
          <path d="M36 25l-6 9 6 2 6-2-6-9" stroke={STROKE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M36 30v26" stroke={STROKE} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M36 50c-4 2-4 8 0 11 4-3 4-9 0-11z" fill={STROKE} />
        </g>
      </svg>
    );
  }

  // ── Shikara, the Open Lake: seated, paddle at the chest, both feet lifting off the floor and held there ──
  if (motion === 'feetUp') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <path d="M10 62c6-2 10-2 16 0s10 2 16 0 10-2 20 0" stroke={FAINT} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M24 44h24M27 44v14M45 44v14" stroke={FAINT} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="36" cy="14" r="6.5" stroke={STROKE} strokeWidth="3" />
        <path d="M36 21v20" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        <path d="M36 26l-6 6 6 2 6-2-6-6" stroke={STROKE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M36 41l-7 3M36 41l7 3" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        <g className="frc-feet">
          <path d="M29 44v12h-4M43 44v12h4" stroke={STROKE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
    );
  }

  // ── Shikara, the Floating Market: no chair, paddle at the chest, sinking into a sit held in the air ──
  if (motion === 'sitHold') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <path d="M10 65c6-2 10-2 16 0s10 2 16 0 10-2 20 0" stroke={FAINT} strokeWidth="2.5" strokeLinecap="round" />
        <g className="frc-sit-body">
          <circle cx="36" cy="12" r="6.5" stroke={STROKE} strokeWidth="3" />
          <path d="M36 19v21" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
          <path d="M36 25l-6 6 6 2 6-2-6-6" stroke={STROKE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <path className="frc-sit-straight" d="M36 40l-6 22M36 40l6 22" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        <path className="frc-sit-bent" d="M36 50l-11 2 4 10M36 50l11 2-4 10" stroke={STROKE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  // ── Tea Garden: feet together, one arm reaching out to a sprig on the bush, plucking it, and lifting it over the shoulder ──
  if (motion === 'pluck') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <path d="M2 62h68" stroke={FAINT} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M4 46c0-8 4-11 10-11s10 3 10 11v16H4z" stroke={FAINT} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M31 21l18 0-3 15h-12z" stroke={FAINT} strokeWidth="2" strokeLinejoin="round" />
        <g className="frc-pluck-sprig">
          <path d="M18 35v-6M18 31c-3 0-4-2-4-3 2 0 4 1 4 3zM18 30c3 0 4-2 4-3-2 0-4 1-4 3z" stroke={STROKE} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <g className="frc-pluck-head">
          <circle cx="40" cy="16" r="6.5" stroke={STROKE} strokeWidth="3" />
        </g>
        <path d="M40 23v17" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        <path d="M40 40l-2 18M40 40l2 18" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        <path d="M40 27l5 14" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        <g className="frc-pluck-arm">
          <path d="M40 27l-5 15" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  // ── Tea Garden, the Steep Terrace: the far foot lifts, then the near arm reaches out to the sprig on one leg ──
  if (motion === 'liftPluck') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <path d="M2 62h44l6 8" stroke={FAINT} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M4 46c0-8 4-11 10-11s10 3 10 11v16H4z" stroke={FAINT} strokeWidth="2.5" strokeLinejoin="round" />
        <g className="frc-lift-sprig">
          <path d="M18 35v-6M18 31c-3 0-4-2-4-3 2 0 4 1 4 3zM18 30c3 0 4-2 4-3-2 0-4 1-4 3z" stroke={STROKE} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <circle cx="40" cy="16" r="6.5" stroke={STROKE} strokeWidth="3" />
        <path d="M40 23v17" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        <path d="M40 40l-2 22" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        <path className="frc-lift-straight" d="M40 40l2 22" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        <path className="frc-lift-bent" d="M40 40l4 11l1 5h3" stroke={STROKE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M40 27l5 14" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        <g className="frc-lift-arm">
          <path d="M40 27l-5 15" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  // ── Tea Garden, the Ridge: on one leg the whole time, the sprig plucked and lifted over the shoulder, the head turning to the basket ──
  if (motion === 'ridgeTurn') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <path d="M2 62h66" stroke={FAINT} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M4 46c0-8 4-11 10-11s10 3 10 11v16H4z" stroke={FAINT} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M49 21l13 0-2 13h-9z" stroke={FAINT} strokeWidth="2" strokeLinejoin="round" />
        <g className="frc-ridge-sprig">
          <path d="M18 35v-6M18 31c-3 0-4-2-4-3 2 0 4 1 4 3zM18 30c3 0 4-2 4-3-2 0-4 1-4 3z" stroke={STROKE} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <g className="frc-ridge-head">
          <circle cx="40" cy="16" r="6.5" stroke={STROKE} strokeWidth="3" />
        </g>
        <path d="M40 23v17" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        <path d="M40 40l-2 22" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        <g className="frc-ridge-foot">
          <path d="M40 40l4 11l1 5h3" stroke={STROKE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <path d="M40 27l5 14" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        <g className="frc-ridge-arm">
          <path d="M40 27l-5 15" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  // ── Arm Curl: seated side-on, the upper arm still by the side, the forearm curling from the knee up to the shoulder ──
  if (motion === 'curl') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <path d="M18 14v50M18 46h30v18" stroke={FAINT} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="30" cy="15" r="6.5" stroke={STROKE} strokeWidth="3" />
        <path d="M28 23v20h22v18" stroke={STROKE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M29 26l2 16" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        <g className="frc-curl-fore">
          <path d="M31 42l1 17" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  // ── Push-up Test: side-on at a wall, the body one straight line, the elbows bending to a right angle and pushing back ──
  if (motion === 'wallPush') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <path d="M60 6v58M8 64h56" stroke={FAINT} strokeWidth="2.5" strokeLinecap="round" />
        <g className="frc-wall-body">
          <circle cx="36" cy="15" r="6" stroke={STROKE} strokeWidth="3" />
          <path d="M33 21L18 63" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
          <g className="frc-wall-upper">
            <path d="M32 25l14 3" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
            <g className="frc-wall-fore">
              <path d="M46 28l13 -1" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
            </g>
          </g>
        </g>
      </svg>
    );
  }

  // ── Push-up Test, Level 2: kneeling on a mat, the body one straight line from knee to head, the elbows bending to a right angle and pushing back up ──
  if (motion === 'kneePush') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <path d="M4 62h64" stroke={FAINT} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M12 60L4 55" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        <g className="frc-knee-body">
          <path d="M12 60L46 34" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
          <circle cx="52" cy="29" r="5.5" stroke={STROKE} strokeWidth="3" />
          <g className="frc-knee-upper">
            <path d="M46 34v13" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
            <g className="frc-knee-fore">
              <path d="M46 47v13" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
            </g>
          </g>
        </g>
      </svg>
    );
  }

  // ── Push-up Test, Level 3: a plank on the toes on a mat, one straight line from heel to head, the elbows bending to a right angle and pushing back up ──
  if (motion === 'fullPush') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <path d="M2 62h68" stroke={FAINT} strokeWidth="2.5" strokeLinecap="round" />
        <g className="frc-full-body">
          <path d="M6 60L50 40" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
          <circle cx="56" cy="35" r="5.5" stroke={STROKE} strokeWidth="3" />
          <g className="frc-full-upper">
            <path d="M50 40v10" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
            <g className="frc-full-fore">
              <path d="M50 50v10" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
            </g>
          </g>
        </g>
      </svg>
    );
  }

  // ── Walk Speed: seen side-on, a walker passes between two tape lines at an everyday pace, legs and arms swinging ──
  if (motion === 'walk') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <path d="M4 62h64" stroke={FAINT} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M17 58v8M55 58v8" stroke={FAINT} strokeWidth="3" strokeLinecap="round" />
        <g className="frc-walk-body">
          <circle cx="36" cy="14" r="6" stroke={STROKE} strokeWidth="3" />
          <path d="M36 20.5v18" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
          <path className="frc-walk-arm-a" d="M36 24l-1 13" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
          <path className="frc-walk-arm-b" d="M36 24l-1 13" stroke={FAINT} strokeWidth="3" strokeLinecap="round" />
          <path className="frc-walk-leg-a" d="M36 38.5l1 10l-1 11" stroke={STROKE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path className="frc-walk-leg-b" d="M36 38.5l1 10l-1 11" stroke={FAINT} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
    );
  }

  // ── Boulders of Hampi: hands on hips, on one leg on a rock; a wide step sideways onto the next rock, landing on that foot; the other foot lifts ──
  if (motion === 'sideStep') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <ellipse cx="20" cy="63" rx="13" ry="4" stroke={FAINT} strokeWidth="2.5" />
        <ellipse cx="52" cy="63" rx="13" ry="4" stroke={FAINT} strokeWidth="2.5" />
        <g className="frc-step-body">
          <circle cx="20" cy="15" r="6.5" stroke={STROKE} strokeWidth="3" />
          <path d="M20 22v17" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
          <path d="M20 26l-8 6l5 6M20 26l8 6l-5 6" stroke={STROKE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path className="frc-step-a" d="M20 39l-2 22M20 39l6 9l-1 6" stroke={STROKE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path className="frc-step-mid" d="M20 39l-8 22M20 39l10 22" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
          <path className="frc-step-b" d="M20 39l2 22M20 39l-6 9l1 6" stroke={STROKE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
    );
  }

  // ── Boulders of Hampi, the Boulder Field: hands on hips, on one leg on a boulder; a small leap over the gap, both feet in the air, landing on the other foot ──
  if (motion === 'sideLeap') {
    return (
      <svg viewBox="0 0 72 72" width="100%" height="100%" fill="none" aria-hidden="true">
        <path d="M8 66 C 9 60, 14 58, 22 58 C 30 58, 33 61, 33 66" stroke={FAINT} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M40 66 C 40 61, 43 58, 51 58 C 59 58, 63 60, 64 66" stroke={FAINT} strokeWidth="2.5" strokeLinecap="round" />
        <path className="frc-leap-arc" d="M22 50 Q 37 26 51 50" stroke={FAINT} strokeWidth="2" strokeLinecap="round" strokeDasharray="2 4" />
        <g className="frc-leap-body">
          <circle cx="21" cy="18" r="6" stroke={STROKE} strokeWidth="3" />
          <path d="M21 24.5v15" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
          <path d="M21 28l-7 5.5l4.5 5.5M21 28l7 5.5l-4.5 5.5" stroke={STROKE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path className="frc-leap-a" d="M21 39.5l-1 18M21 39.5l6 8l-1 5" stroke={STROKE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path className="frc-leap-air" d="M21 39.5l-6 8l1 6M21 39.5l6 8l-1 6" stroke={STROKE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path className="frc-leap-b" d="M21 39.5l1 18M21 39.5l-6 8l1 5" stroke={STROKE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </g>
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
  /**
   * Told which card is up and whether the deck's clock is running, every time
   * either changes — for a demonstration that plays one card at a time.
   */
  onDeckChange?: (deck: { card: number; running: boolean }) => void;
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
  onDeckChange,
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
  const msOf = (i: number): number => cards[i]?.ms ?? INSTRUCTION_CARD_MS;
  const remainingRef = useRef(msOf(at));
  const cardRef = useRef(at);
  useEffect(() => {
    if (cardRef.current !== at) {
      cardRef.current = at;
      remainingRef.current = msOf(at);
    }
    if (!running) return;
    const started = performance.now();
    const timer = window.setTimeout(() => dispatch('tick'), Math.max(0, remainingRef.current));
    return () => {
      window.clearTimeout(timer);
      remainingRef.current -= performance.now() - started;
    };
    // `msOf` reads `cards`, which does not change for the life of a deck.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, running]);

  // The demonstration behind the deck follows the card and the clock.
  const onDeckChangeRef = useRef(onDeckChange);
  onDeckChangeRef.current = onDeckChange;
  useEffect(() => {
    onDeckChangeRef.current?.({ card: at, running });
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
                    animationDuration: `${msOf(i)}ms`,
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
