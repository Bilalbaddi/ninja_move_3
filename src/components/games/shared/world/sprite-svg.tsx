import React from 'react';
import type { ActPalette, VectorSprite } from '@/lib/fun/scene/types';

/**
 * SpriteSvg — draws a theme's `VectorSprite` as inline SVG (pose 0), so the
 * tally icon, the end screen and the canvas world all share one definition of
 * "the dhol beat" or "the marigold". Decorative: hidden from assistive tech;
 * the words beside it carry the meaning.
 */
export function SpriteSvg({ sprite, palette, size }: { sprite: VectorSprite; palette: ActPalette; size: number }) {
  return (
    <svg
      width={(size * sprite.w) / sprite.h} height={size}
      viewBox={`${-sprite.w / 2} ${-sprite.h} ${sprite.w} ${sprite.h}`}
      aria-hidden="true" focusable="false" data-testid="sprite-svg"
    >
      {sprite.ops.map((op, i) => {
        const opacity = op.alpha ?? 1;
        if (op.t === 'poly') {
          const pts: string[] = [];
          for (let k = 0; k < op.pts.length; k += 2) pts.push(`${op.pts[k]},${op.pts[k + 1]}`);
          return <polygon key={i} points={pts.join(' ')} fill={palette[op.fill]} opacity={opacity} />;
        }
        if (op.t === 'ell') {
          return <ellipse key={i} cx={op.cx} cy={op.cy} rx={op.rx} ry={op.ry} fill={palette[op.fill]} opacity={opacity} />;
        }
        if (op.t === 'rect') {
          return <rect key={i} x={op.x} y={op.y} width={op.w} height={op.h} rx={op.r ?? 0} fill={palette[op.fill]} opacity={opacity} />;
        }
        const pts: string[] = [];
        for (let k = 0; k < op.pts.length; k += 2) pts.push(`${op.pts[k]},${op.pts[k + 1]}`);
        return (
          <polyline
            key={i} points={pts.join(' ')} fill="none" stroke={palette[op.stroke]} strokeWidth={op.width}
            strokeLinecap="round" strokeLinejoin="round" opacity={opacity}
          />
        );
      })}
    </svg>
  );
}
