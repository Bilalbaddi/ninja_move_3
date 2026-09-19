import React from 'react';

/** The body map is now the shared front + back figure used by all five games. */
export { BodyMapFigure } from '@/components/games/shared/world/body-map-figure';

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
