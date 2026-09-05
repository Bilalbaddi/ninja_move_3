'use client';

/**
 * FallbackImage — renders `src` if it loads, otherwise a CSS gradient in
 * the activity's own accent colours. Lets art be dropped into `/public`
 * later with no code change: until a file exists at `src`, the layout
 * never shows a broken-image box.
 */

import React, { useState } from 'react';
import type { GamePalette } from '@/config/games/palette';

export interface FallbackImageProps {
  src: string;
  alt: string;
  palette: GamePalette;
  className?: string;
  style?: React.CSSProperties;
  /** CSS `object-fit` for the rendered `<img>`. Default `cover`. */
  fit?: React.CSSProperties['objectFit'];
  /** CSS `object-position` for the rendered `<img>`. Default `center`. */
  objectPosition?: string;
}

/** Image with a gradient-in-accent-colours fallback if `src` fails to load. */
export function FallbackImage({
  src,
  alt,
  palette,
  className = '',
  style,
  fit = 'cover',
  objectPosition = 'center',
}: FallbackImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={className}
        style={{
          background: `linear-gradient(155deg, ${palette.accentSoft} 0%, #0A0E17 65%)`,
          ...style,
        }}
        aria-label={alt}
        role="img"
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={className}
      loading="eager"
      onError={() => setFailed(true)}
      style={{ objectFit: fit, objectPosition, ...style }}
    />
  );
}
