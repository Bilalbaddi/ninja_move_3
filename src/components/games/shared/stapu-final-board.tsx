'use client';

/**
 * StapuFinalBoard — Level 3's board, in the place of the lane's blackboard.
 *
 * The night of the final gets a marquee instead of a slate: a plum board edged
 * in bulbs (they chase round when a clean landing is chalked up). Inside, the
 * whole round is drawn as a little stapu court: one row of ten chalk boxes per
 * leg, named by the hopping leg. A clean landing fills its box marigold with a
 * star; a slip smudges it coral; a landing not steady in time is a grey wobble;
 * a miss stays a dashed outline; the hop being played pulses. Underneath: your
 * clean landings against the champion's twenty.
 *
 * Everything shown is the engine's own state; nothing here counts anything.
 */
import React from 'react';
import { STAPU_CHALK_FONT } from '@/components/games/shared/stapu-fonts';
import type { LegSide } from '@/lib/stapu/stapu-geometry';
import { STAPU_CORAL, STAPU_MARIGOLD, STAPU_TERRACOTTA, stapuRgba } from '@/lib/stapu/stapu-palette';

const CHALK = `${STAPU_CHALK_FONT}, "Segoe Print", cursive`;
const BODY = 'var(--font-inter), Inter, system-ui, sans-serif';
const PAPER = '#FFF4DC';
const DIM = 'rgba(244, 239, 230, 0.62)';

type Cell = 'clean' | 'slipped' | 'unsettled' | 'missed' | 'now' | 'next';

function cells(outcomes: string, perLeg: number, current: boolean): Cell[] {
  return Array.from({ length: perLeg }, (_, i) => {
    const c = outcomes[i];
    if (c === 'c') return 'clean';
    if (c === 's') return 'slipped';
    if (c === 'u') return 'unsettled';
    if (c === 'm') return 'missed';
    return current && i === outcomes.length ? 'now' : 'next';
  });
}

/** One hop as a chalk box on the board's little court. */
function HopCell({ state }: { state: Cell }) {
  return (
    <svg width={16} height={14} viewBox="0 0 17 15" aria-hidden="true" data-cell={state}
      className={state === 'now' ? 'sfb-now' : state === 'clean' ? 'sfb-clean' : undefined} style={{ flex: '0 0 auto', overflow: 'visible' }}>
      {/* A box on the floor: a touch wider at the near edge. */}
      <path d="M2.5 1.5 L 14.5 1.5 L 15.8 13.5 L 1.2 13.5 Z"
        fill={state === 'clean' ? STAPU_MARIGOLD : state === 'slipped' ? stapuRgba(STAPU_CORAL, 0.35) : state === 'now' ? stapuRgba(STAPU_MARIGOLD, 0.18) : 'rgba(255, 255, 255, 0.04)'}
        stroke={state === 'clean' ? '#FFE7B0' : state === 'now' ? STAPU_MARIGOLD : state === 'next' ? 'rgba(244, 239, 230, 0.32)' : 'rgba(244, 239, 230, 0.55)'}
        strokeWidth={1.3} strokeLinejoin="round" strokeDasharray={state === 'missed' ? '2 1.6' : undefined} />
      {state === 'clean' && (
        <path d="M8.5 3.6 L 9.7 6.4 L 12.6 6.6 L 10.4 8.5 L 11.1 11.3 L 8.5 9.8 L 5.9 11.3 L 6.6 8.5 L 4.4 6.6 L 7.3 6.4 Z" fill="#FFFFFF" />
      )}
      {state === 'slipped' && (
        <path d="M3.5 10.5 C 6 6, 9 9, 13.5 4" stroke={STAPU_CORAL} strokeWidth={2} fill="none" strokeLinecap="round" />
      )}
      {state === 'unsettled' && (
        <path d="M3.4 8 Q 5.2 5.6 7 8 T 10.6 8 T 14 8" stroke="rgba(244, 239, 230, 0.7)" strokeWidth={1.3} fill="none" strokeLinecap="round" />
      )}
    </svg>
  );
}

function Crown() {
  return (
    <svg width={14} height={11} viewBox="0 0 14 11" aria-hidden="true" style={{ flex: '0 0 auto' }}>
      <path d="M1 10 L 1.5 3 L 4.5 6 L 7 1 L 9.5 6 L 12.5 3 L 13 10 Z" fill={STAPU_MARIGOLD} />
    </svg>
  );
}

/** Bulbs round the marquee's edge, as shares of its width and height. */
const EDGE_BULBS = (() => {
  const out: { left: number; top: number }[] = [];
  const across = 12;
  for (let i = 0; i < across; i++) {
    const x = (i / (across - 1)) * 100;
    out.push({ left: x, top: 0 }, { left: x, top: 100 });
  }
  for (const y of [20, 40, 60, 80]) out.push({ left: 0, top: y }, { left: 100, top: y });
  return out;
})();

const BOARD_CSS = `
.sfb-board { position: relative; width: 268px; border-radius: 14px; padding: 10px 13px 9px;
  background: radial-gradient(120% 80% at 50% 0%, rgba(245, 185, 58, 0.16), rgba(245, 185, 58, 0) 60%), linear-gradient(180deg, #3B2150 0%, #241533 100%);
  border: 2px solid #B9822A;
  box-shadow: 0 0 0 4px rgba(36, 21, 51, 0.95), 0 0 0 5px rgba(185, 130, 42, 0.6), 0 16px 30px rgba(6, 2, 16, 0.5), 0 0 34px rgba(245, 185, 58, 0.18); }
.sfb-bulb { position: absolute; width: 5px; height: 5px; margin: -2.5px 0 0 -2.5px; border-radius: 50%; background: #FFE7B0;
  box-shadow: 0 0 5px 1.5px rgba(245, 185, 58, 0.75); }
.sfb-chase .sfb-bulb { animation: sfb-chase 900ms ease-out 1 both; }
.sfb-now { animation: sfb-now 1.2s ease-in-out infinite; }
.sfb-clean { animation: sfb-in 420ms cubic-bezier(.2,.8,.2,1) 1 both; }
.sfb-pop { display: inline-block; animation: sfb-pop 460ms cubic-bezier(.2,.8,.2,1) 1; }
@keyframes sfb-chase { 0% { opacity: 1; transform: scale(1); } 30% { opacity: 1; transform: scale(1.9); filter: brightness(1.8); } 100% { opacity: 1; transform: scale(1); } }
@keyframes sfb-now { 0%, 100% { filter: drop-shadow(0 0 0 rgba(245, 185, 58, 0)); } 50% { filter: drop-shadow(0 0 4px rgba(245, 185, 58, 0.95)); } }
@keyframes sfb-in { from { transform: scale(1.6); } to { transform: scale(1); } }
@keyframes sfb-pop { 0% { transform: scale(1.45); color: ${STAPU_MARIGOLD}; } 100% { transform: scale(1); } }
[data-stapu-final] .stapu-sign > div { box-shadow: 0 14px 28px rgba(6, 2, 16, 0.5), 0 0 28px rgba(245, 185, 58, 0.3), inset 0 1px 0 rgba(255, 220, 170, 0.3) !important; }
[data-stapu-final] .stapu-toast { filter: drop-shadow(0 0 18px rgba(245, 185, 58, 0.28)); }
@media (prefers-reduced-motion: reduce) {
  .sfb-chase .sfb-bulb, .sfb-now, .sfb-clean, .sfb-pop { animation: none; }
}
`;

export interface StapuFinalBoardProps {
  /** Per-leg outcome strings: c clean, s slipped, u not steady in time, m missed. */
  outcomes: [string, string];
  perLeg: number;
  /** The leg being played, 1 or 2. */
  leg: 1 | 2;
  /** The hopping leg of leg one and leg two. */
  legs: [LegSide, LegSide];
  /** False on a card: no box is "now". */
  active: boolean;
  you: number;
  champion: number;
}

export function StapuFinalBoard({ outcomes, perLeg, leg, legs, active, you, champion }: StapuFinalBoardProps) {
  return (
    <div className="stapu-slate-pos pointer-events-none absolute z-20" data-testid="stapu-final-board" data-you={you} data-champion={champion}>
      <style dangerouslySetInnerHTML={{ __html: BOARD_CSS }} />
      <div key={you} className={`sfb-board${you > 0 ? ' sfb-chase' : ''}`}>
        {EDGE_BULBS.map((b, i) => (
          <span key={i} className="sfb-bulb" style={{ left: `${b.left}%`, top: `${b.top}%`, animationDelay: `${(i % 12) * 50}ms` }} />
        ))}
        <div className="flex items-baseline" style={{ gap: 8 }}>
          <p style={{ fontFamily: CHALK, fontSize: 18, fontWeight: 700, color: STAPU_MARIGOLD, lineHeight: 1, textShadow: `0 0 10px ${stapuRgba(STAPU_MARIGOLD, 0.45)}` }}>
            The Final
          </p>
          <p style={{ marginLeft: 'auto', fontFamily: BODY, fontSize: 9.5, fontWeight: 800, letterSpacing: '0.18em', color: DIM }}>
            CLEAN LANDINGS
          </p>
        </div>
        <div style={{ marginTop: 7, display: 'flex', flexDirection: 'column', gap: 5 }}>
          {[0, 1].map(l => (
            <div key={l} className="flex items-center" style={{ gap: 6, opacity: l + 1 === leg || outcomes[l].length > 0 ? 1 : 0.5 }}>
              <span style={{
                width: 56, flex: '0 0 auto', fontFamily: CHALK, fontSize: 13.5, fontWeight: 700, lineHeight: 1,
                color: l + 1 === leg ? PAPER : DIM, whiteSpace: 'nowrap',
              }}>
                {legs[l] === 'right' ? 'Right leg' : 'Left leg'}
              </span>
              <div className="flex items-center" style={{ gap: 1.5 }} aria-label={`${legs[l] === 'right' ? 'Right' : 'Left'} leg hops`}>
                {cells(outcomes[l], perLeg, active && l + 1 === leg).map((c, i) => <HopCell key={`${i}-${c}`} state={c} />)}
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center" style={{ gap: 8, marginTop: 7, paddingTop: 6, borderTop: `1px dashed ${stapuRgba('#F4EFE6', 0.2)}` }}>
          <span style={{ fontFamily: CHALK, fontSize: 15, fontWeight: 700, color: PAPER, lineHeight: 1 }}>You</span>
          <span key={you} className={you > 0 ? 'sfb-pop' : undefined}
            style={{ fontFamily: CHALK, fontSize: 24, fontWeight: 700, color: PAPER, lineHeight: 1, fontVariantNumeric: 'tabular-nums', textShadow: `2px 2px 0 ${STAPU_TERRACOTTA}` }}>
            {you}
          </span>
          <span className="flex items-center" style={{ marginLeft: 'auto', gap: 5, fontFamily: CHALK, fontSize: 15, fontWeight: 700, color: DIM, lineHeight: 1 }}>
            Champion <Crown />
            <span style={{ fontSize: 22, fontVariantNumeric: 'tabular-nums' }}>{champion}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

export default StapuFinalBoard;
