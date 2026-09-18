'use client';
// Ported from kriya-v3-main/src/components/isotropy/motion-glyph.tsx. Adapted: none.

/**
 * MotionGlyph — what the instrument MEASURES, drawn as an instrument.
 *
 * ── WHY THIS EXISTS (ADR-146) ──
 *
 * The deck at `/app/move` led with `GameFigure`: a line-art stick person in
 * the pose the game asks for. Govind, 2026-08-22: "the skeleton looks very
 * unrealistic & kiddish, come up with a better idea & amazing micro
 * animation."
 *
 * The deeper problem is what the stick figure was TRYING to say. A drawing of
 * a person standing on one leg tells you the shape of the movement, which the
 * one-line instruction underneath already says in words — so the largest,
 * loudest half of the card was a redundant illustration, and a childlike one.
 * What the card never said is the thing that makes a person press play: that
 * something is being MEASURED, on a scale, against a number.
 *
 * So the art is the measurement, not the mover:
 *
 *   sway   a statokinesiogram — the wandering trace a real centre-of-pressure
 *          plate draws, over the target rings it is scored against
 *   react  a stimulus arriving and a marker landing on a millisecond scale
 *   arc    a goniometer sweeping through its range, the arc filling in behind
 *   depth  a hinge closing past its limit and holding there
 *
 * Four geometric figures, one hairline weight, one colour — the parameter's
 * own. They are abstract on purpose: an abstraction cannot be a bad drawing of
 * a person, and it carries the product's actual claim, which is that this is
 * an instrument rather than a game about a cartoon.
 *
 * ── NOTHING HERE IS A READING ──
 *
 * Every figure is fixed geometry with a looping animation. No value is plotted,
 * no axis is labelled with a number, and nothing is bound to a session — which
 * is exactly why it is safe to animate. The moment one of these takes a score
 * as a prop it becomes a chart, and a chart is a claim about the reader in the
 * way a number is (no-fabrication.test.ts).
 */

import React from 'react';

export type GlyphKind = 'sway' | 'react' | 'arc' | 'depth';

/**
 * The glyph for a parameter.
 *
 * @param param - A catalogue parameter name, e.g. "Balance".
 * @returns The glyph that draws how that parameter is measured.
 */
export function glyphFor(param: string): GlyphKind {
  switch (param.toLowerCase()) {
    case 'balance':
      return 'sway';
    case 'reflex':
      return 'react';
    case 'flexibility':
      return 'arc';
    case 'mobility':
      return 'depth';
    default:
      return 'sway';
  }
}

/* ─────────────────────────────────────────────────────────────────────────
   the sway trace

   An epitrochoid: r wanders between R−r and R+r as the two circles turn at
   different rates, which is the shape a real centre-of-pressure trace makes
   and the reason the dot below is drawn as two nested rotations rather than
   as a keyframed path. Same two constants drive both, so the moving dot rides
   the drawn line exactly.
   ───────────────────────────────────────────────────────────────────────── */

const SWAY_R = 19;
const SWAY_r = 8;
const SWAY_K = 3;

/** The trace, as one path. Sampled once at module load, never at render. */
const SWAY_PATH = ((): string => {
  const points: string[] = [];
  const steps = 168;
  for (let i = 0; i <= steps; i += 1) {
    const t = (i / steps) * Math.PI * 2;
    const x = 60 + SWAY_R * Math.cos(t) + SWAY_r * Math.cos(SWAY_K * t);
    const y = 60 + SWAY_R * Math.sin(t) - SWAY_r * Math.sin(SWAY_K * t);
    points.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return `${points.join(' ')}Z`;
})();

/**
 * MotionGlyph — one animated measurement figure.
 *
 * @param kind - Which measurement to draw.
 * @param colour - The parameter's colour. Inherited by every stroke.
 * @returns A 120×120 SVG, sized by its container.
 */
export default function MotionGlyph({
  kind,
  colour,
}: {
  kind: GlyphKind;
  colour: string;
}): React.ReactElement {
  return (
    <svg
      className={`mg mg-${kind}`}
      viewBox="0 0 120 120"
      style={{ color: colour }}
      role="presentation"
      aria-hidden="true"
    >
      {kind === 'sway' && (
        <g fill="none" stroke="currentColor" strokeLinecap="round">
          {/* the scoring rings, and the plate's own centre */}
          <circle cx="60" cy="60" r="46" strokeWidth="1" opacity=".12" />
          <circle cx="60" cy="60" r="30" strokeWidth="1" opacity=".16" />
          <circle cx="60" cy="60" r="14" strokeWidth="1" opacity=".22" />
          <path d="M60 8v10M60 102v10M8 60h10M102 60h10" strokeWidth="1" opacity=".26" />

          {/* the recorded trace */}
          <path className="mg-trace" d={SWAY_PATH} strokeWidth="1.4" opacity=".5" />

          {/* the live point, riding the same two circles that drew it */}
          <g className="mg-o1">
            <g className="mg-o2">
              <circle
                cx={60 + SWAY_R + SWAY_r}
                cy="60"
                r="4"
                fill="currentColor"
                stroke="none"
              />
            </g>
          </g>
        </g>
      )}

      {kind === 'react' && (
        <g fill="none" stroke="currentColor" strokeLinecap="round">
          {/* the stimulus: a ring collapsing onto the target */}
          <circle className="mg-ping mg-ping-b" cx="60" cy="44" r="16" strokeWidth="1.4" />
          <circle className="mg-ping" cx="60" cy="44" r="16" strokeWidth="1.6" />
          <circle cx="60" cy="44" r="5.5" fill="currentColor" stroke="none" />

          {/* the scale it is answered against */}
          <path d="M18 88h84" strokeWidth="1.2" opacity=".3" />
          <path
            d="M18 82v6M39 84v4M60 82v6M81 84v4M102 82v6"
            strokeWidth="1.2"
            opacity=".3"
          />

          {/* the marker, landing */}
          <g className="mg-mark">
            <path d="M0 74v10" strokeWidth="2" transform="translate(18 0)" />
            <circle cx="18" cy="72" r="3.2" fill="currentColor" stroke="none" />
          </g>
        </g>
      )}

      {kind === 'arc' && (
        <g fill="none" stroke="currentColor" strokeLinecap="round">
          {/* the protractor */}
          <path d="M16 84a44 44 0 0 1 88 0" strokeWidth="1" opacity=".16" />
          <path d="M16 84h88" strokeWidth="1" opacity=".22" />
          <path
            d="M23.9 62.5l-8.6-4.9M60 40V30M96.1 62.5l8.6-4.9"
            strokeWidth="1"
            opacity=".26"
          />

          {/* the range covered so far, filling in behind the arm */}
          <path
            className="mg-fill"
            d="M104 84a44 44 0 0 0-88 0"
            strokeWidth="2.6"
            pathLength={100}
          />

          {/* the arm */}
          <g className="mg-arm">
            <path d="M60 84h40" strokeWidth="2" />
            <circle cx="100" cy="84" r="4" fill="currentColor" stroke="none" />
          </g>
          <circle cx="60" cy="84" r="3.4" fill="currentColor" stroke="none" />
        </g>
      )}

      {kind === 'depth' && (
        <g fill="none" stroke="currentColor" strokeLinecap="round">
          {/* the ground, and the depth the hinge is scored against */}
          <path d="M14 100h92" strokeWidth="1.2" opacity=".28" />
          <path d="M22 68h76" strokeWidth="1" opacity=".16" strokeDasharray="3 6" />

          {/* the fixed segment */}
          <path d="M60 100V64" strokeWidth="2" opacity=".34" />

          {/* the angle being read */}
          <path
            className="mg-sweep"
            d="M60 76a16 16 0 0 0-16 16"
            strokeWidth="1.6"
            opacity=".55"
            pathLength={100}
          />

          {/* the moving segment */}
          <g className="mg-hinge">
            <path d="M60 100V56" strokeWidth="2.4" />
            <circle cx="60" cy="56" r="4" fill="currentColor" stroke="none" />
          </g>
          <circle cx="60" cy="100" r="3.4" fill="currentColor" stroke="none" />
        </g>
      )}
    </svg>
  );
}
