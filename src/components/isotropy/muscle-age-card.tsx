'use client';
// Ported from kriya-v3-main/src/components/isotropy/muscle-age-card.tsx. Adapted: none.

import { useEffect, useRef } from 'react';

/**
 * MuscleAgeCard — the signature surface of the product, ported from
 * `isotropy-reference/src/components/muscle-age-card.tsx` (ADR-106).
 *
 * The 64-tick dial, the sweep animation and the `.tt-card` markup are the
 * reference's own, unchanged. What IS changed is everything to do with values,
 * because the reference is a design prototype and this is a health product.
 *
 * WHAT WAS REMOVED ON PORT, AND WHY
 *
 * The reference ships defaults: `age = 28, actualAge = 31, score = 82` and a
 * `DEFAULT_SYSTEMS` array with six invented readings. Rendered with no props
 * that is a complete, plausible, personal health claim with nothing behind it —
 * the exact thing the project rules forbid:
 *
 *   "NEVER display a fabricated, default, or placeholder number. A block with
 *    no data renders an explicit 'not measured' state. A zero is a claim."
 *
 * So every value here is REQUIRED and nullable, and null renders as an explicit
 * unmeasured state rather than a number. A card with no data shows a dark dial
 * and an em dash, which is the truth.
 *
 * STRENGTH AND POSTURE
 *
 * Roadmap parameters. They never render a number, band, percentage or fill
 * under any code path — they render "Coming soon". Passing a value for either
 * is ignored on purpose, so a future data bug cannot turn one into a claim.
 */

/** One isotropy row. `value` is null when unmeasured — never 0 as a stand-in. */
export interface SystemReading {
  name: string;
  /** 0–100, or null when there is no reading. */
  value: number | null;
}

export interface MuscleAgeCardProps {
  /** Musculage in years. null before a valid reading exists (D1). */
  age: number | null;
  /** Chronological age. null when the user has not given one. */
  actualAge: number | null;
  /** 0–100 composite driving how much of the dial lights. null = unlit. */
  score: number | null;
  /** The six isotropies, in the reference's order. */
  systems: SystemReading[];
}

/** Parameters with no measurement behind them, ever (Phase 4 hard rule). */
const ROADMAP = new Set(['Strength', 'Posture']);

const N = 64;
const CX = 118;
const CY = 118;
const R1 = 86;
const R2 = 100;

export function MuscleAgeCard({
  age,
  actualAge,
  score,
  systems,
}: MuscleAgeCardProps): React.ReactElement {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const ticks = Array.from(el.querySelectorAll<SVGLineElement>('.tk'));
    const fills = Array.from(el.querySelectorAll<HTMLElement>('.fill'));
    const rows = Array.from(el.querySelectorAll<HTMLElement>('.srow'));

    // null score lights nothing. Math.round(null/100*64) would be 0 either way,
    // but going through the null check keeps "no reading" and "a reading of
    // zero" distinguishable in the code as well as on screen.
    const lit = score == null ? 0 : Math.round((score / 100) * N);

    const timers: ReturnType<typeof setTimeout>[] = [];

    const paint = (): void => {
      fills.forEach((f, i) => {
        f.style.width = `${f.dataset.w ?? '0'}%`;
        rows[i]?.classList.add('done');
      });
    };

    const run = (): void => {
      if (reduced) {
        ticks.forEach((t, i) => {
          if (i < lit) t.classList.add('lit');
        });
        paint();
        return;
      }
      ticks.forEach((t, i) => {
        timers.push(
          setTimeout(() => {
            if (i < lit) t.classList.add('lit');
          }, 18 * i)
        );
      });
      fills.forEach((f, i) => {
        timers.push(
          setTimeout(() => {
            f.style.width = `${f.dataset.w ?? '0'}%`;
            rows[i]?.classList.add('done');
          }, 120 * i + 260)
        );
      });
    };

    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            run();
            io.disconnect();
          }
        }),
      { threshold: 0.35 }
    );
    io.observe(el);

    return () => {
      io.disconnect();
      timers.forEach(clearTimeout);
    };
  }, [score]);

  // A delta needs BOTH numbers. One missing means no claim, not a zero gap.
  const delta = age != null && actualAge != null ? actualAge - age : null;

  return (
    <div className="tt-card" ref={root}>
      <div className="dial">
        <svg viewBox="0 0 236 236" aria-hidden="true">
          <defs>
            <linearGradient id="tg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#9cc2e6" />
              <stop offset="1" stopColor="#eef4fb" />
            </linearGradient>
          </defs>
          <g>
            {Array.from({ length: N }, (_, i) => {
              const a = ((-90 + (i / N) * 360) * Math.PI) / 180;
              return (
                <line
                  key={i}
                  className="tk"
                  x1={(CX + R1 * Math.cos(a)).toFixed(2)}
                  y1={(CY + R1 * Math.sin(a)).toFixed(2)}
                  x2={(CX + R2 * Math.cos(a)).toFixed(2)}
                  y2={(CY + R2 * Math.sin(a)).toFixed(2)}
                />
              );
            })}
          </g>
        </svg>
        <div className="c">
          <div className="age">{age ?? '—'}</div>
          <div className="cap">{age == null ? 'Not measured' : 'Muscle Age'}</div>
        </div>
      </div>

      {/* Both directions, or neither. The reference only rendered "younger",
          which would have silently hidden the other half of the truth. */}
      {delta != null && delta !== 0 && (
        <div className={delta > 0 ? 'delta' : 'delta over'}>
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d={delta > 0 ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
          </svg>
          {Math.abs(delta)} year{Math.abs(delta) === 1 ? '' : 's'}{' '}
          {delta > 0 ? 'younger' : 'older'}
        </div>
      )}

      <div className="subline">
        {actualAge != null ? `Actual Age: ${actualAge} years` : 'Add your age to see the gap'}
      </div>

      <div className="divider" />

      <div className="sys-head">
        <span className="l">Six isotropies</span>
        <span className="r">
          {score != null ? (
            <>
              Muscle Score <b>{score}</b>/100
            </>
          ) : (
            'No score yet'
          )}
        </span>
      </div>

      <div className="sys">
        {systems.map((s) => {
          const roadmap = ROADMAP.has(s.name);
          // Roadmap parameters ignore any value passed. A data bug upstream
          // must not be able to turn "Coming soon" into a measurement.
          const value = roadmap ? null : s.value;
          return (
            <div className={roadmap ? 'srow soon' : 'srow'} key={s.name}>
              {/* ADR-218: a third of the card's width cannot hold "Not
                  measured" beside a name — on a phone it ran out of the card.
                  An unread system is a muted dash with the words for assistive
                  tech, and a roadmap one a one-word "Soon" (Whoop and Oura show
                  an unread metric the same way). Neither is a number. */}
              <div className="n">
                <span className="nm">{s.name}</span>
                {roadmap ? (
                  <span className="v v-quiet">Soon</span>
                ) : value == null ? (
                  <span className="v v-quiet" aria-label="Not measured" title="Not measured">—</span>
                ) : (
                  <span className="v">{value}</span>
                )}
              </div>
              <div className="track">
                <div className="fill" data-w={value == null ? '0' : String(value)} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default MuscleAgeCard;
