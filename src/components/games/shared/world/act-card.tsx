'use client';

import React from 'react';

/**
 * ActCard — the one act/finale card every game's play screen uses. Lower
 * third, `pointer-events-none`, clear of the centre cue-reading area, and
 * self-unmounts on `animationend` so a game never has to hand-time how long
 * it stays up. Under `prefers-reduced-motion: reduce` it swaps to an
 * opacity-only keyframe of the SAME duration, rather than suppressing the
 * card — a card whose animation never runs never fires `animationend`, and
 * a player who asked for less movement still deserves the act.
 *
 * Serves both the act cards (numeral/name/beat) and the finale's two beats
 * (hold/rush) via the `eyebrow` override.
 */
export interface ActCardProps {
  numeral: string;
  name: string;
  beat: string;
  accent: string;
  reduced: boolean;
  /** e.g. 'HOLD' / 'SPARK STORM' for a finale beat; omitted for a plain act card. */
  eyebrow?: string;
  onDone: () => void;
}

const DURATION_MS = 3200;

const CSS = `
@keyframes act-card-rise {
  0%   { opacity: 0; transform: translateY(10px); }
  10%  { opacity: 1; transform: translateY(0); }
  82%  { opacity: 1; transform: translateY(0); }
  100% { opacity: 0; transform: translateY(-4px); }
}
@keyframes act-card-fade {
  0%   { opacity: 0; }
  10%  { opacity: 1; }
  82%  { opacity: 1; }
  100% { opacity: 0; }
}
.act-card { animation: act-card-rise ${DURATION_MS}ms ease-out forwards; }
.act-card-reduced { animation: act-card-fade ${DURATION_MS}ms ease-out forwards; }
`;

export function ActCard(p: ActCardProps) {
  return (
    <div
      className="absolute inset-x-0 z-20 flex justify-center pointer-events-none"
      style={{ bottom: 'calc(2.75rem + env(safe-area-inset-bottom, 0px))' }}
    >
      <style>{CSS}</style>
      <div
        role="status"
        aria-live="polite"
        data-testid="act-card"
        className={`max-w-[62vw] rounded-xl bg-black/60 px-4 py-2.5 text-center ${p.reduced ? 'act-card-reduced' : 'act-card'}`}
        style={{ borderLeft: `3px solid ${p.accent}` }}
        onAnimationEnd={p.onDone}
      >
        {p.eyebrow && (
          <p className="text-[14px] font-black uppercase tracking-widest" style={{ color: p.accent }}>
            {p.eyebrow}
          </p>
        )}
        <p className="text-[18px] font-black uppercase tracking-wide text-white">
          <span style={{ color: p.accent }}>{p.numeral}</span> · {p.name}
        </p>
        <p className="text-[16px] leading-snug text-white/90">{p.beat}</p>
      </div>
    </div>
  );
}
