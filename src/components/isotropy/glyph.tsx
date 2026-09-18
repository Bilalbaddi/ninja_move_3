// Ported from kriya-v3-main/src/components/isotropy/glyph.tsx. Adapted: none.
/**
 * Glyph — the app's interface icons, as line art.
 *
 * ── WHY ──
 *
 * Govind, 2026-08-25, on the library's region emoji: *"Remove these sort of
 * emojis which looks unprofessional."* The three he named were the worst of it
 * (🔙 Back, 🔩 Core, 🍑 Hip & Glutes), but a sweep found emoji standing in for
 * interface furniture across the app — a padlock on every gated report, a
 * warning sign on every health disclaimer, a magnifying glass in the library's
 * search field, a flame for the streak.
 *
 * An emoji is not a neutral icon. It renders in a different font, at a size
 * the layout does not control, in colours the palette does not own, and
 * differently on every platform — Apple's 🔒 is a gold padlock, Google's is a
 * flat grey one, and neither is Isotropy's. On a health product that reads as
 * consumer-grade in a way nothing else on the screen does.
 *
 * ── THE RULES THESE FOLLOW ──
 *
 * The same rules `game-figure.tsx` states for the figures, one weight down:
 * a single stroke, rounded caps and joins, no fill, and `currentColor` as the
 * only hue — so a glyph inherits whatever colour the text beside it already
 * has, and a warning in `--danger` needs no separate icon variant.
 *
 * `size` is in px and defaults to the line-height of body copy, so a glyph
 * sitting inline with text lands on the baseline without adjustment.
 *
 * ── NOT AN ICON LIBRARY ──
 *
 * `lucide-react` is already a dependency and is used on three report surfaces.
 * This is deliberately NOT that: these are the marks the app needs, drawn at
 * the app's weight, and a set that stays this small is one somebody can hold
 * in their head. Add to it when a screen genuinely needs a mark; do not add a
 * kind speculatively, and do not reach for an emoji when the mark is missing —
 * add it here.
 */

import React from 'react';

export type GlyphKind =
  | 'lock'
  | 'warn'
  | 'search'
  | 'flame'
  | 'sound'
  | 'target'
  | 'chart'
  | 'info'
  | 'trophy'
  | 'pin'
  | 'coin'
  | 'ruler'
  | 'pot';

export interface GlyphProps {
  kind: GlyphKind;
  /** Edge length in px. Defaults to body line-height so it sits inline. */
  size?: number;
  /** Stroke weight. The app's line art is 1.7 at 48px; 1.6 reads right at 16. */
  weight?: number;
  className?: string;
  /**
   * An accessible name. Omit for a glyph that repeats adjacent text — the
   * common case — and it is hidden from assistive technology instead.
   */
  label?: string;
}

/** The paths, in a 24x24 box. Stroke only; no path here carries a fill. */
const PATHS: Record<GlyphKind, React.ReactNode> = {
  lock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="9.5" rx="2.2" />
      <path d="M8 10.5V7.6a4 4 0 0 1 8 0v2.9" />
      <path d="M12 14.4v2.2" />
    </>
  ),
  warn: (
    <>
      <path d="M12 4.2 2.9 19.4h18.2L12 4.2Z" />
      <path d="M12 10v3.9" />
      <path d="M12 16.6v.1" />
    </>
  ),
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="6.3" />
      <path d="m15.4 15.4 4.3 4.3" />
    </>
  ),
  flame: (
    <>
      <path d="M12 3.4c3.6 3.4 5.6 6 5.6 8.9a5.6 5.6 0 0 1-11.2 0c0-1.6.6-3 1.8-4.4.5 1.1 1.1 1.8 1.8 2.1.3-2.4.9-4.5 2-6.6Z" />
      <path d="M12 20.6a2.7 2.7 0 0 1-2.7-2.7c0-1.3.9-2.4 2.7-4 1.8 1.6 2.7 2.7 2.7 4a2.7 2.7 0 0 1-2.7 2.7Z" />
    </>
  ),
  sound: (
    <>
      <path d="M4.5 9.4h3.2L12 5.9v12.2l-4.3-3.5H4.5V9.4Z" />
      <path d="M15.4 9.6a3.6 3.6 0 0 1 0 4.8" />
      <path d="M18 7.2a7 7 0 0 1 0 9.6" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="7.8" />
      <circle cx="12" cy="12" r="3.9" />
      <path d="M12 1.8v3.1M12 19.1v3.1M1.8 12h3.1M19.1 12h3.1" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V4" />
      <path d="M4 20h16" />
      <path d="M8 20v-5.4M12.7 20V9.2M17.4 20v-8.1" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.2" />
      <path d="M12 11.2v5" />
      <path d="M12 8.2v.1" />
    </>
  ),
  trophy: (
    <>
      <path d="M7.6 4.4h8.8v4.4a4.4 4.4 0 0 1-8.8 0V4.4Z" />
      <path d="M7.6 5.9H5.1a2.4 2.4 0 0 0 2.5 3.4" />
      <path d="M16.4 5.9h2.5a2.4 2.4 0 0 1-2.5 3.4" />
      <path d="M12 13.2v3.2" />
      <path d="M8.7 19.6h6.6" />
      <path d="M10 16.4h4v3.2h-4z" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21.2s6.4-6 6.4-10.4a6.4 6.4 0 1 0-12.8 0C5.6 15.2 12 21.2 12 21.2Z" />
      <circle cx="12" cy="10.6" r="2.4" />
    </>
  ),
  coin: (
    <>
      <circle cx="12" cy="12" r="8.2" />
      <circle cx="12" cy="12" r="4.6" />
    </>
  ),
  ruler: (
    <>
      <path d="M3.6 15.2 15.2 3.6l5.2 5.2L8.8 20.4l-5.2-5.2Z" />
      <path d="M7.4 11.4 9 13M10.2 8.6l1.6 1.6M13 5.8l1.6 1.6" />
    </>
  ),
  // Two rewrites. Arcs collapsed the belly into a flat line across a circle;
  // then the neck was barely narrower than the belly and the whole thing read
  // as a circle with a bar through it. The neck has to be visibly pinched.
  pot: (
    <>
      <path d="M8.6 5.4h6.8" />
      <path d="M9.6 5.4c0 2.1-4.6 3.9-4.6 8.2 0 3.9 3.1 6.9 7 6.9s7-3 7-6.9c0-4.3-4.6-6.1-4.6-8.2" />
    </>
  ),
};

/**
 * One interface glyph.
 *
 * @param props - See {@link GlyphProps}.
 * @returns An inline SVG that inherits the surrounding text colour.
 */
export default function Glyph({
  kind,
  size = 16,
  weight = 1.6,
  className,
  label,
}: GlyphProps): React.ReactElement {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      style={{ flex: 'none', display: 'inline-block', verticalAlign: '-0.15em' }}
    >
      {PATHS[kind]}
    </svg>
  );
}
