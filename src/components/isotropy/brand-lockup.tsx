// Ported from kriya-v3-main/src/components/isotropy/brand-lockup.tsx. Adapted: none.
import React from 'react';
import Image from 'next/image';

/**
 * BrandLockup — the mark, the wordmark, and (optionally) the tagline.
 *
 * ── WHY THE WORDMARK IS TYPE AND NOT THE PNG ──
 *
 * The supplied artwork is one flat raster carrying three things at once: the
 * hexagonal ring, the word ISOTROPY, and the tagline. Only the ring survives
 * that trip — the type in the raster is fixed at one size and one colour and
 * cannot be read, selected, or recoloured.
 *
 * The rule is already settled here and this component only follows it:
 * `src/components/layout/TopBar.tsx` sets the header lockup as type for
 * exactly this reason, and records that there is no vector wordmark in the
 * brand assets — "a 440x440 raster cannot do that". Type is also the only form
 * that stays crisp at 88px and at 20px, reflows for a screen reader, inherits
 * `--ink` when the palette moves, and costs nothing to download.
 *
 * The consequence to keep in mind: the wordmark's letterforms come from
 * `var(--f)` — Space Grotesk via the `next/font` variable — and NOT from a
 * literal family name. `next/font` renames the family to a build-hashed
 * identifier, so `font-family:'Space Grotesk'` matches nothing and falls
 * through to the system stack without warning (ADR-134). Every rule below
 * goes through the variable.
 *
 * ── THE MARK'S CENTRE IS TRANSPARENT ──
 *
 * `/brand/isotropy-mark.png` is a 512x512 PNG whose background AND whose
 * hexagonal centre are both fully transparent — the strokes are the only
 * opaque pixels. That is what lets it sit on the dark app, and it is also the
 * thing that breaks the moment anyone gives this element a background fill, a
 * border, a radius or a light-coloured plate: the fill shows through the hole
 * in the middle of the ring and the weave stops reading as a weave. So the
 * mark is rendered with no box of its own, and nothing here paints behind it.
 *
 * The mark is line art, not a solid shape, and its alpha is genuinely partial:
 * the artwork is emissive strokes on black, so the cut-out was un-premultiplied
 * rather than key-coloured. It therefore keeps its cyan-to-lime run on ANY dark
 * ground — and washes out on a light one, which is the second reason nothing
 * here paints a plate behind it.
 *
 * ── TWO FILES, AND WHICH SIZE GETS WHICH ──
 *
 * At `sm` (20px) the master's ~40 hairline strokes average together on the
 * downscale and the ring lands at roughly 15% opacity — a grey smudge.
 * `/brand/isotropy-mark-sm.png` is the same artwork resampled to 96px with its
 * alpha gamma-lifted and renormalised, so it still reads as a hexagon that
 * small. Above that the master is sharper and is what `md` and `lg` use.
 */

/** The three sizes, and every measurement that scales with them. */
interface LockupMetrics {
  /** Edge length of the square mark, in px. */
  mark: number;
  /** Wordmark size, in px. */
  word: number;
  /** Wordmark tracking. Open, because the artwork's wordmark is open. */
  wordTrack: string;
  /** Tagline size, in px. */
  tag: number;
  /** Gap between the mark and the type block, in px. */
  gap: number;
}

/**
 * Mark sizes are fixed by the brief (20 / 40 / 88). The type is set against
 * each one rather than by a single ratio: at 20px the wordmark has to be
 * proportionally LARGER than at 88px or it disappears next to the ring, which
 * is the usual failure of a linearly-scaled lockup.
 */
const METRICS: Record<BrandLockupSize, LockupMetrics> = {
  sm: { mark: 20, word: 13, wordTrack: '.12em', tag: 7, gap: 8 },
  md: { mark: 40, word: 20, wordTrack: '.15em', tag: 8.5, gap: 12 },
  lg: { mark: 88, word: 38, wordTrack: '.17em', tag: 11, gap: 20 },
};

/** Mark 20px, 40px or 88px; the type scales with it. */
export type BrandLockupSize = 'sm' | 'md' | 'lg';

/** Mark beside the type (as the artwork), or above it (for a hero). */
export type BrandLockupOrientation = 'horizontal' | 'stacked';

export interface BrandLockupProps {
  /** Mark 20px / 40px / 88px, type scaling with it. Default `md`. */
  size?: BrandLockupSize;
  /** Render "SCIENCE BEHIND MUSCLES" under the wordmark. Default false. */
  tagline?: boolean;
  /** `horizontal` is mark-beside-type; `stacked` is mark-above-type. Default `horizontal`. */
  orientation?: BrandLockupOrientation;
  /** Extra classes on the outer element. */
  className?: string;
}

/**
 * The mark's own description, for anyone who cannot see it.
 *
 * It describes the RING and not the brand, because the wordmark beside it is
 * real text and already says ISOTROPY — an alt of "Isotropy logo" would make a
 * screen reader announce the name twice in a row.
 */
const MARK_ALT = 'The Isotropy mark: a hexagonal ring woven from fine cyan-to-lime lines.';

/**
 * The ISOTROPY lockup: woven mark plus the wordmark set in type.
 *
 * Deliberately NOT a client component. It holds no state and reads no browser
 * API, so leaving the `'use client'` directive off lets it be rendered from a
 * server component as readily as from the runner's preview screen.
 */
export default function BrandLockup({
  size = 'md',
  tagline = false,
  orientation = 'horizontal',
  className,
}: BrandLockupProps): React.ReactElement {
  const m = METRICS[size];
  const stacked = orientation === 'stacked';
  // See the two-files note above: below ~40px the master resamples to a smudge.
  const markSrc = size === 'sm' ? '/brand/isotropy-mark-sm.png' : '/brand/isotropy-mark.png';

  return (
    <div
      className={className}
      style={{
        display: 'inline-flex',
        flexDirection: stacked ? 'column' : 'row',
        alignItems: 'center',
        gap: m.gap,
        // No background, no border, no radius — see the header note. The hole
        // through the middle of the ring is transparent and must stay that way.
        lineHeight: 1,
      }}
    >
      <Image
        src={markSrc}
        alt={MARK_ALT}
        width={m.mark}
        height={m.mark}
        // Explicit, because the intrinsic file is square (512 or 96) and Next would
        // otherwise let the flex row stretch it off-square at the small sizes.
        style={{ width: m.mark, height: m.mark, display: 'block', flexShrink: 0 }}
        draggable={false}
      />

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: stacked ? 'center' : 'flex-start',
          // Leading between wordmark and tagline, set off the TAGLINE's size
          // rather than a fixed number: the two lines have to read as one
          // block at 88px and at 20px, and a constant gap is far too airy at
          // the small end. Zero when there is no tagline, so an empty flex gap
          // cannot add a stray pixel under the word.
          gap: tagline ? Math.round(m.tag * 0.62) : 0,
        }}
      >
        <span
          style={{
            fontFamily: 'var(--f)',
            fontWeight: 600,
            fontSize: m.word,
            letterSpacing: m.wordTrack,
            color: 'var(--ink)',
            lineHeight: 1,
            // Balances the trailing letter-space so the optical centre of the
            // word matches its box.
            marginRight: `-${m.wordTrack}`,
          }}
        >
          ISOTROPY
        </span>

        {tagline && (
          <span
            style={{
              fontFamily: 'var(--f)',
              fontWeight: 600,
              fontSize: m.tag,
              letterSpacing: '.22em',
              // The artwork's tagline blue samples as #6CA9D0. `--ice600` is
              // #7AA6D0 — the same colour to within a shade — so the token is
              // used and no seventh blue enters the system.
              color: 'var(--ice600)',
              lineHeight: 1.2,
              whiteSpace: 'nowrap',
              marginRight: '-.22em',
            }}
          >
            SCIENCE BEHIND MUSCLES
          </span>
        )}
      </div>
    </div>
  );
}
