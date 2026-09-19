import React from 'react';
import type { BodyRegion } from '@/lib/joint-focus/body-map';

/**
 * BodyMapFigure — the shared mini body map, used by all five games. A front and a
 * back view side by side, with the working region(s) shaded. Display only.
 *
 * Never colour alone: an active region has a fill AND a heavier white outline, and
 * the label beside the figure (rendered by the caller) says the same in words.
 * "Left" and "right" are the patient's own: the front view shows the patient's left
 * on the viewer's right; the back view shows it on the viewer's left.
 */
type Side = 'left' | 'right';

export function BodyMapFigure({ regions, accent = '#E8B04B' }: { regions: BodyRegion[]; accent?: string }) {
  const on = (r: BodyRegion): boolean => regions.includes(r);
  const paint = (active: boolean) => ({
    fill: active ? accent : 'rgba(255,255,255,0.12)',
    stroke: active ? '#FFFFFF' : 'rgba(255,255,255,0.55)',
    strokeWidth: active ? 2.5 : 1,
  });
  const limb = (active: boolean) => ({
    fill: 'none',
    stroke: active ? accent : 'rgba(255,255,255,0.55)',
    strokeWidth: active ? 7 : 4,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  });

  /** One standing figure centred at cx. `front` decides which side of the picture the patient's left is on. */
  const figure = (cx: number, front: boolean, key: string) => {
    const sx = (side: Side): number => {
      // Patient's left is on the viewer's right in the front view, viewer's left in the back view.
      const viewerRight = (side === 'left') === front;
      return viewerRight ? 1 : -1;
    };
    const arm = (side: Side) => {
      const d = sx(side);
      return (
        <polyline
          key={`${key}-arm-${side}`}
          points={`${cx + d * 12},20 ${cx + d * 19},34 ${cx + d * 20},46`}
          {...limb(on(side === 'left' ? 'left-arm' : 'right-arm'))}
        />
      );
    };
    const leg = (side: Side) => {
      const d = sx(side);
      return (
        <polyline
          key={`${key}-leg-${side}`}
          points={`${cx + d * 6},50 ${cx + d * 8},68 ${cx + d * 8},88`}
          {...limb(on(side === 'left' ? 'left-leg' : 'right-leg'))}
        />
      );
    };
    const shoulder = (side: Side) => (
      <circle key={`${key}-sh-${side}`} cx={cx + sx(side) * 12} cy={19} r={4.5}
        {...paint(on(side === 'left' ? 'left-shoulder' : 'right-shoulder'))} />
    );
    const hip = (side: Side) => (
      <circle key={`${key}-hip-${side}`} cx={cx + sx(side) * 6} cy={50} r={5}
        {...paint(on(side === 'left' ? 'left-hip' : 'right-hip'))} />
    );
    return (
      <g key={key}>
        <circle cx={cx} cy={8} r={6.5} {...paint(false)} />
        <rect x={cx - 3} y={13} width={6} height={5} rx={2} {...paint(on('neck'))} />
        <rect x={cx - 9} y={20} width={18} height={28} rx={7} {...paint(on('core'))} />
        {arm('left')}{arm('right')}
        {leg('left')}{leg('right')}
        {shoulder('left')}{shoulder('right')}
        {hip('left')}{hip('right')}
      </g>
    );
  };

  return (
    <svg
      width="104" height="66" viewBox="0 0 108 92" role="img" aria-hidden="true"
      data-testid="body-map-figure" data-active-regions={regions.join(',')}
    >
      <line x1="2" y1="90" x2="106" y2="90" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
      {figure(27, true, 'front')}
      {figure(81, false, 'back')}
    </svg>
  );
}
