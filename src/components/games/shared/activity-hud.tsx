'use client';
// Ported from kriya-v3-main/src/components/games/shared/activity-hud.tsx. Adapted: none.

/**
 * ActivityHud — the playing HUD for every activity that is not Great Warrior
 * or The Final Run, built from the Great Warrior HUD's parts (ADR-219).
 *
 * Govind, 10 Sep, on Great Warrior: "The design of the game play screen has
 * to be more elegant ... to say wow and come back next time" — and then, "the
 * same problem will be there in other games too." It was: Fish Tap and
 * Humanstand still drew a bare "{n}s", a SCORE readout and a row of always-on
 * black tiles, half of them reading 0 for most of a round.
 *
 * This is `WarriorHud`'s design with the Great Warrior specifics taken out,
 * so every family's playing screen speaks the same language and shares one
 * set of styles (`.wh-*` in isotropy.css — no new CSS):
 *
 * - **a draining clock ring**, top centre, amber for the last seconds;
 * - **the phase beside it as lit dots** (a leg, a ten-second window);
 * - **the score** in its corner, popping when it rises (omit it for a family
 *   whose in-round number is not the card's score — a second, different
 *   "score" is a contradiction);
 * - **an optional gem column** for a ladder-like count;
 * - **one running tally**, and **chips that arrive only once the thing they
 *   count has happened** (a wobble, a pearl) — never a permanent zero.
 *
 * Presentation only: every number arrives from the engine's HUD callback.
 */

import React from 'react';

/** A chip that appears only once its count is above zero. */
export interface ActivityHudChip {
  /** Stable key. */
  id: string;
  /** How many times it has happened. Hidden at 0. */
  count: number;
  /** The label, e.g. `Wobble` → "Wobble ×2". */
  label: string;
  /** 'watch' for something to fix (red), 'gain' for something earned (amber). */
  tone: 'watch' | 'gain';
}

/** Props for {@link ActivityHud}. Every number is the engine's. */
export interface ActivityHudProps {
  /** Milliseconds left in the timed part of the round, or null when untimed. */
  remainMs: number | null;
  /** The timed part's full length, for the ring. */
  durationMs: number;
  /** The phase label and its dots, e.g. `{ label: 'Leg 1', count: 2, lit: 1 }`. */
  phase?: { label: string; count: number; lit: number } | null;
  /** The in-round score, or null to hide the score corner. */
  score?: number | null;
  /** An optional gem column, bottom gem first. */
  ladder?: { total: number; lit: number } | null;
  /** The one running tally, e.g. `{ value: 12, total: 30, label: 'fish' }`. */
  tally?: { value: number; total: number | null; label: string } | null;
  /** Chips that appear only once they have happened. */
  chips?: readonly ActivityHudChip[];
  /** The framing guard has paused scoring. */
  paused?: boolean;
  /** Seconds at which the ring warms to amber. */
  urgentAtSecs?: number;
  /** The score corner's right offset, from `hud-regions`. */
  scoreRightCss: string;
  /** Row two's top, from `hud-regions`. */
  row2TopCss: string;
  /** The first y below the message slot, from `hud-regions`. */
  belowMessageTopCss: string;
}

/**
 * The shared playing HUD.
 *
 * @param props See {@link ActivityHudProps}.
 */
export default function ActivityHud({
  remainMs,
  durationMs,
  phase = null,
  score = null,
  ladder = null,
  tally = null,
  chips = [],
  paused = false,
  urgentAtSecs = 3,
  scoreRightCss,
  row2TopCss,
  belowMessageTopCss,
}: ActivityHudProps): React.ReactElement {
  const secs = remainMs === null ? null : Math.max(0, Math.ceil(remainMs / 1000));
  const frac = remainMs === null || durationMs <= 0 ? 1 : Math.max(0, Math.min(1, remainMs / durationMs));
  const urgent = secs !== null && secs <= urgentAtSecs && !paused;
  const ringStyle = { '--wh-f': String(frac) } as React.CSSProperties;

  return (
    <div className="wh" data-far={paused || undefined} aria-hidden="true">
      <div className="wh-clock">
        <div className={urgent ? 'wh-ring wh-ring-urgent' : 'wh-ring'} style={ringStyle}>
          <span className="wh-secs">{secs ?? ''}</span>
        </div>
        {phase ? (
          <div className="wh-leg">
            <span className="wh-leg-lab">{phase.label}</span>
            <span className="wh-leg-dots">
              {Array.from({ length: Math.max(0, phase.count) }, (_, i) => (
                <span key={i} className={i < phase.lit ? 'on' : ''} />
              ))}
            </span>
          </div>
        ) : null}
      </div>

      {score !== null ? (
        <div className="wh-score" style={{ right: scoreRightCss }}>
          <span className="wh-score-lab">Score</span>
          <span className="wh-score-num" key={score}>
            {score}
          </span>
        </div>
      ) : null}

      {ladder ? (
        <div className="wh-ladder" style={{ top: row2TopCss }}>
          {Array.from({ length: ladder.total }, (_, i) => ladder.total - 1 - i).map((tier) => (
            <span
              key={tier}
              className={tier < ladder.lit ? 'wh-gem on' : tier === ladder.lit ? 'wh-gem next' : 'wh-gem'}
            />
          ))}
        </div>
      ) : null}

      <div className="wh-chips" style={{ top: belowMessageTopCss }}>
        {tally ? (
          <span className="wh-chip">
            <b>{tally.value}</b>
            {tally.total !== null ? `/${tally.total}` : ''} {tally.label}
          </span>
        ) : null}
        {chips
          .filter((c) => c.count > 0)
          .map((c) => (
            <span
              key={`${c.id}-${c.count}`}
              className={c.tone === 'watch' ? 'wh-chip wh-chip-lean' : 'wh-chip wh-chip-gear'}
            >
              {c.label} ×{c.count}
            </span>
          ))}
      </div>
    </div>
  );
}

/** Props for {@link ActivitySwitch}. */
export interface ActivitySwitchProps {
  /** A few words above, e.g. "Leg one done". */
  eyebrow: string;
  /** What the first half reached, as gems; omit for none. */
  gems?: { lit: number; total: number } | null;
  /** The instruction, two short lines at most. */
  title: React.ReactNode;
  /** Seconds left before the next half begins; 0 hides the number. */
  countdown: number;
}

/**
 * The between-halves screen (a leg switch), in the Great Warrior design.
 *
 * @param props See {@link ActivitySwitchProps}.
 */
export function ActivitySwitch({ eyebrow, gems = null, title, countdown }: ActivitySwitchProps): React.ReactElement {
  return (
    <div className="wh-switch">
      <div className="wh-switch-card">
        <p className="wh-switch-eyebrow">{eyebrow}</p>
        {gems ? (
          <p className="wh-switch-gems" aria-label={`${gems.lit} of ${gems.total}`}>
            {Array.from({ length: gems.total }, (_, i) => (
              <span key={i} className={i < gems.lit ? 'wh-gem on' : 'wh-gem'} />
            ))}
          </p>
        ) : null}
        <p className="wh-switch-title">{title}</p>
        <p className="wh-switch-count" key={countdown}>
          {countdown > 0 ? countdown : ''}
        </p>
      </div>
    </div>
  );
}
