'use client';
// Ported from kriya-v3-main/src/components/games/shared/count-ring.tsx. Adapted: none.

/**
 * CountRing — the circular auto-advance countdown (ADR-175, extracted ADR-180).
 *
 * ── WHY IT IS DRAWN AND NOT WRITTEN ──
 *
 * The player is two to three metres from a propped-up phone. At that distance
 * "7" and "1" are the same shape, so the amount of time left has to be a
 * quantity you can see shrinking. The digit sits inside the ring for anyone
 * close enough to want the exact number.
 *
 * ── WHY IT MOVED OUT OF `final-run-mini-report.tsx` ──
 *
 * The intro layer needs the same countdown for the same reason — a loop that
 * carries the player from one activity to the next has exactly two moments
 * where it advances on its own, and both must look like the same promise. A
 * second implementation would have drifted; there is one ring.
 *
 * ── THE DURATION IS THE CONSTANT, NOT A NUMBER THAT MATCHES IT ──
 *
 * `.frc-count-ring` in isotropy.css carries `animation: frcCount 10s`. That
 * ten is a literal in a stylesheet that cannot import anything, so the sweep
 * is set inline from {@link AUTO_FLOW_ADVANCE_SECONDS} and the inline style
 * wins. Change the constant and the ring follows it; the stylesheet's value is
 * the fallback for a ring rendered without this component.
 */

import React from 'react';

import { AUTO_FLOW_ADVANCE_SECONDS } from '@/lib/isotropy/auto-flow';

export interface CountRingProps {
  /** Whole seconds remaining, shown inside the ring. */
  secondsLeft: number;
  /**
   * How long the sweep takes, in seconds. Defaults to the loop's own
   * auto-advance interval, which is what both callers want.
   */
  totalSeconds?: number;
  /** Outer size in px. 30 is the in-button size the mini report uses. */
  size?: number;
}

/**
 * The countdown ring.
 *
 * @param props See {@link CountRingProps}.
 */
export default function CountRing({
  secondsLeft,
  totalSeconds = AUTO_FLOW_ADVANCE_SECONDS,
  size = 30,
}: CountRingProps): React.ReactElement {
  return (
    <span
      style={{
        position: 'relative',
        width: size,
        height: size,
        flex: '0 0 auto',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true">
        <circle cx="15" cy="15" r="12" fill="none" stroke="rgba(10,13,16,.25)" strokeWidth="2.5" />
        <circle
          className="frc-count-ring"
          cx="15"
          cy="15"
          r="12"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="75.4"
          transform="rotate(-90 15 15)"
          style={{ animationDuration: `${totalSeconds}s` }}
        />
      </svg>
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          fontFamily: 'var(--disp)',
          fontSize: Math.round(size * 0.4),
          fontWeight: 700,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {secondsLeft}
      </span>
    </span>
  );
}
