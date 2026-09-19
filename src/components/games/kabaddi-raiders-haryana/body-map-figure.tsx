import React from 'react';
import type { BodyRegion } from '@/lib/joint-focus/body-map';

/**
 * A small side-on figure lying on the mat, with the active body region(s)
 * shaded. Display only. Active regions are drawn with a heavier white outline
 * AND a fill, so the state never depends on colour alone; the label beside it
 * carries the same information in words.
 */
export function BodyMapFigure({ regions }: { regions: BodyRegion[] }) {
  const on = (r: BodyRegion) => regions.includes(r);
  const paint = (active: boolean) => ({
    fill: active ? '#E8B04B' : 'rgba(255,255,255,0.12)',
    stroke: active ? '#FFFFFF' : 'rgba(255,255,255,0.5)',
    strokeWidth: active ? 2.5 : 1,
  });
  const limb = (active: boolean) => ({
    fill: 'none',
    stroke: active ? '#E8B04B' : 'rgba(255,255,255,0.5)',
    strokeWidth: active ? 6 : 3,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  });
  return (
    <svg
      width="96" height="48" viewBox="0 0 120 60" role="img" aria-hidden="true"
      data-testid="body-map-figure" data-active-regions={regions.join(',')}
    >
      <line x1="4" y1="52" x2="116" y2="52" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
      <circle cx="12" cy="40" r="7" {...paint(false)} />
      <rect x="22" y="36" width="8" height="5" rx="2" {...paint(on('neck'))} />
      <rect x="30" y="34" width="34" height="14" rx="6" {...paint(on('core'))} />
      <circle cx="32" cy="35" r="4" {...paint(on('left-shoulder'))} />
      <circle cx="40" cy="35" r="4" {...paint(on('right-shoulder'))} />
      <polyline points="32,42 46,46 58,46" {...limb(on('left-arm'))} />
      <polyline points="40,40 52,44 62,45" {...limb(on('right-arm'))} />
      <circle cx="66" cy="38" r="5" {...paint(on('left-hip'))} />
      <circle cx="66" cy="46" r="5" {...paint(on('right-hip'))} />
      <polyline points="66,38 86,14 104,44" {...limb(on('left-leg'))} />
      <polyline points="66,46 88,20 108,46" {...limb(on('right-leg'))} />
    </svg>
  );
}

/** A horizontal fill bar for the live range reading: shape + length + number. */
export function RangeBar({ percent }: { percent: number }) {
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div className="flex items-center gap-2" data-testid="range-bar" data-percent={Math.round(p)}>
      <svg width="96" height="16" viewBox="0 0 96 16" aria-hidden="true">
        <rect x="1" y="2" width="94" height="12" rx="6" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.6)" strokeWidth="1.5" />
        <rect x="1" y="2" width={(94 * p) / 100} height="12" rx="6" fill={p >= 100 ? '#22C55E' : '#E8B04B'} />
        <line x1="95" y1="0" x2="95" y2="16" stroke="#FFFFFF" strokeWidth="2" />
      </svg>
      <span className="text-[18px] font-semibold text-white">{Math.round(p)}%</span>
    </div>
  );
}
