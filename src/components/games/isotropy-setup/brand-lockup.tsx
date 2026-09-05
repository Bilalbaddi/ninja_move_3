import React from 'react';
import Image from 'next/image';

/**
 * BrandLockup — hexagon mark + "ISOTROPY" wordmark + optional tagline.
 *
 * Wordmark is set in type (font-heading / Space Grotesk), not baked into the
 * mark artwork: `/brand/isotropy-mark.png` is a 512x512 PNG whose background
 * AND hexagonal centre are transparent — only the ribbons are opaque — so it
 * carries no box, border or fill of its own.
 */

interface LockupMetrics {
  mark: number;
  word: number;
  wordTrack: string;
  tag: number;
  gap: number;
}

const METRICS: Record<BrandLockupSize, LockupMetrics> = {
  sm: { mark: 20, word: 13, wordTrack: '.12em', tag: 7, gap: 8 },
  md: { mark: 40, word: 20, wordTrack: '.15em', tag: 8.5, gap: 12 },
  lg: { mark: 88, word: 38, wordTrack: '.17em', tag: 11, gap: 20 },
};

export type BrandLockupSize = 'sm' | 'md' | 'lg';

export interface BrandLockupProps {
  size?: BrandLockupSize;
  tagline?: boolean;
  className?: string;
}

const MARK_ALT = 'The Isotropy mark: six ribbons woven into a hexagonal ring.';

export function BrandLockup({ size = 'md', tagline = false, className }: BrandLockupProps) {
  const m = METRICS[size];

  return (
    <div
      className={className}
      style={{ display: 'inline-flex', alignItems: 'center', gap: m.gap, lineHeight: 1 }}
    >
      <Image
        src="/brand/isotropy-mark.png"
        alt={MARK_ALT}
        width={m.mark}
        height={m.mark}
        style={{
          width: m.mark,
          height: m.mark,
          display: 'block',
          flexShrink: 0,
          filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.55))',
        }}
        draggable={false}
      />

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: tagline ? Math.round(m.tag * 0.62) : 0,
        }}
      >
        <span
          className="font-heading"
          style={{
            fontWeight: 600,
            fontSize: m.word,
            letterSpacing: m.wordTrack,
            color: '#F3F6F8',
            lineHeight: 1,
            marginRight: `-${m.wordTrack}`,
            textShadow: '0 1px 4px rgba(0,0,0,0.6)',
          }}
        >
          ISOTROPY
        </span>

        {tagline && (
          <span
            className="font-heading"
            style={{
              fontWeight: 600,
              fontSize: m.tag,
              letterSpacing: '.22em',
              color: '#7AA6D0',
              lineHeight: 1.2,
              whiteSpace: 'nowrap',
              marginRight: '-.22em',
              textShadow: '0 1px 4px rgba(0,0,0,0.6)',
            }}
          >
            SCIENCE BEHIND MUSCLES
          </span>
        )}
      </div>
    </div>
  );
}
