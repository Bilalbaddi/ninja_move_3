'use client';

/**
 * FourStageActivityScreen — the activity screen in front of a Four-Stage
 * Balance level with a one-leg stand (Build Spec A7, C2: "Show the activity
 * screen before Level 2"). It comes before the flow asks for the camera, so
 * nothing is recorded while it is read. Every visit shows it again.
 *
 * The Pushkar fair at golden hour is behind it, and in front the low rope the
 * apprentice will step up on: strung between two bamboo trestles hung with
 * marigolds, Dadi Nat beside it with her pole. Below, a card of hand-printed
 * cotton asks the four things she asks before the one-leg stance. "Yes" opens
 * the level; "Not today" offers Level 1 (both feet on the ground) or the way
 * back.
 */

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { IsotropyFlowShell } from '@/components/games/isotropy-flow/isotropy-flow-shell';
import type { GameConfig } from '@/config/games/types';
import { FSB_ACTIVITY_SCREEN_COPY as COPY } from '@/lib/four-stage/fsb-activity-screen';
import PushkarWorld, { PUSHKAR_WORLD_CSS } from './pushkar-world';
import { DadiNat, PUSHKAR_CAST_CSS } from './pushkar-cast';
import { PushkarChrome } from './pushkar-overlay';
import {
  BRASS_LIGHT, COPPER, CREAM, CREAM_DEEP, INDIGO, INDIGO_DEEP, MARIGOLD, MARIGOLD_DEEP, RANI, RANI_DEEP, rgba,
} from './pushkar-palette';
import { PK_BODY, PK_DISPLAY, PK_STORY } from './pushkar-fonts';

const COTTON = `radial-gradient(120% 140% at 10% 0%, rgba(255,255,255,0.55), rgba(255,255,255,0) 55%), linear-gradient(172deg, ${CREAM} 0%, #F6E4BE 100%)`;
const PRINT_BORDER = `repeating-linear-gradient(90deg, ${RANI} 0 10px, ${MARIGOLD} 10px 14px, ${RANI} 14px 24px, ${INDIGO} 24px 28px)`;

const CSS = `
@keyframes pka-in { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
@keyframes pka-sway { 0%, 100% { transform: rotate(-0.5deg); } 50% { transform: rotate(0.5deg); } }
.pka-card { animation: pka-in 0.7s cubic-bezier(.2,.8,.3,1) both; }
.pka-row { animation: pka-in 0.6s cubic-bezier(.2,.8,.3,1) both; }
.pka-rope { transform-box: view-box; transform-origin: 200px 150px; animation: pka-sway 5s ease-in-out infinite; }
.pka-btn { width: 100%; min-height: 52px; border-radius: 16px; font-family: ${PK_BODY}; font-weight: 800 !important; font-size: 17px; line-height: 1.2; cursor: pointer; transition: transform 0.12s ease; }
.pka-btn:active { transform: scale(0.98); }
.pka-btn:focus-visible { outline: 3px solid ${BRASS_LIGHT}; outline-offset: 2px; }
.pka-wrap { position: relative; min-height: 100dvh; display: flex; flex-direction: column; justify-content: flex-end; align-items: center;
  padding: calc(14px + env(safe-area-inset-top, 0px)) 14px calc(16px + env(safe-area-inset-bottom, 0px)); }
.pka-hero { position: relative; width: 100%; max-width: 560px; height: clamp(120px, 22vh, 230px); flex: none; }
.pka-col { width: 100%; max-width: 520px; display: flex; flex-direction: column; align-items: center; }
.pka-check { display: flex; gap: 12px; align-items: center; padding: 9px 12px; border-radius: 14px; font: 700 15.5px/1.3 ${PK_BODY}; }
/* Wide and short (a laptop, a phone on its side): the scene on the left, the card on the right. */
@media (min-width: 860px) {
  .pka-wrap { flex-direction: row; justify-content: center; align-items: center; gap: 4vw; }
  .pka-hero { width: 44vw; max-width: 620px; height: min(70vh, 560px); }
}
@media (max-height: 760px) and (min-width: 860px) {
  .pka-check { padding: 7px 12px; font-size: 14.5px; }
}
@media (prefers-reduced-motion: reduce) { .pka-card, .pka-row { animation-duration: 0.01s !important; } .pka-rope { animation: none !important; } }
`;

/** The low rope seen from the side, as the crowd sees it: two X trestles, the rope, marigold garlands. viewBox 0 0 400 200. */
function LowRopeScene() {
  const trestle = (x: number, s: number) => (
    <g transform={`translate(${x} 150) scale(${s})`}>
      <ellipse cx={0} cy={44} rx={40} ry={6} fill="#5E3218" opacity={0.28} />
      <path d="M-26 44 L 14 -34 M 26 44 L -14 -34" stroke="url(#pka-bamboo)" strokeWidth={7} strokeLinecap="round" />
      <path d="M-20 32 L 20 32" stroke="#8A6A2E" strokeWidth={3} />
      <circle cx={0} cy={-12} r={5} fill="#B3223A" stroke="#F3D58D" strokeWidth={1.2} />
      {/* a garland hung on the trestle */}
      {Array.from({ length: 9 }, (_, i) => {
        const t = i / 8;
        return <circle key={i} cx={-14 + t * 28} cy={-24 + Math.sin(t * Math.PI) * 18} r={3.4} fill={i % 2 ? MARIGOLD : '#E2572A'} />;
      })}
    </g>
  );
  return (
    <svg viewBox="0 0 400 200" width="100%" height="100%" preserveAspectRatio="xMidYMax meet" aria-hidden="true" style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id="pka-bamboo" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8A6A2E" />
          <stop offset="0.5" stopColor="#E3C27A" />
          <stop offset="1" stopColor="#9A7432" />
        </linearGradient>
      </defs>
      {/* the rope's shadow on the sand, then the rope */}
      <path d="M78 196 Q 220 204 350 196" stroke="#5E3218" strokeWidth={5} fill="none" opacity={0.2} />
      <g className="pka-rope">
        <path d="M70 138 Q 210 150 352 138" stroke="#7A5428" strokeWidth={6} fill="none" strokeLinecap="round" />
        <path d="M70 138 Q 210 150 352 138" stroke="#E8C88A" strokeWidth={2.6} fill="none" strokeLinecap="round" strokeDasharray="5 5" />
        {[0.2, 0.36, 0.52, 0.68, 0.84].map((t, i) => {
          const x = (1 - t) * (1 - t) * 70 + 2 * (1 - t) * t * 210 + t * t * 352;
          const y = (1 - t) * (1 - t) * 138 + 2 * (1 - t) * t * 150 + t * t * 138;
          return <path key={t} d={`M${x - 4} ${y} L ${x + 4} ${y} L ${x} ${y + 10} Z`} fill={[RANI, MARIGOLD, '#1FA6A0', '#E2572A', RANI][i]} />;
        })}
      </g>
      {trestle(70, 0.95)}
      {trestle(352, 0.95)}
      {/* stakes and guy ropes beyond the trestles */}
      <path d="M58 122 L 18 192 M 364 122 L 396 192" stroke="#7A5428" strokeWidth={2} />
      <path d="M14 192 l 6 -14 M 392 192 l 6 -14" stroke="#5A3324" strokeWidth={4} strokeLinecap="round" />
    </svg>
  );
}

function Check({ i }: { i: number }) {
  return (
    <span style={{ flex: 'none', width: 30, height: 30, borderRadius: 999, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      background: `radial-gradient(circle at 35% 30%, #FFE3A0, ${MARIGOLD_DEEP})`, boxShadow: `0 0 0 1.5px ${rgba(COPPER, 0.7)}` }}>
      <span style={{ fontFamily: PK_DISPLAY, fontSize: 16, color: INDIGO_DEEP, lineHeight: 1 }}>{i + 1}</span>
    </span>
  );
}

export function FourStageActivityScreen({ config, onReady }: { config: GameConfig; onReady?: () => void }) {
  const router = useRouter();
  const [state, setState] = useState<'ask' | 'ready' | 'declined'>('ask');

  if (state === 'ready' && !onReady) return <IsotropyFlowShell key={config.id} config={config} />;

  const declined = state === 'declined';
  return (
    <div className="iso relative" data-testid="fsb-activity-screen" style={{ minHeight: '100dvh', background: INDIGO_DEEP, overflowX: 'hidden' }}>
      <style>{CSS + PUSHKAR_WORLD_CSS + PUSHKAR_CAST_CSS}</style>
      <PushkarChrome />
      <div style={{ position: 'fixed', inset: 0 }}>
        <PushkarWorld shown />
        <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, ${rgba(INDIGO_DEEP, 0)} 30%, ${rgba(INDIGO_DEEP, 0.55)} 62%, ${rgba(INDIGO_DEEP, 0.85)} 100%)` }} />
      </div>

      <div className="pka-wrap">
        {/* The low rope and Dadi Nat beside it. */}
        <div aria-hidden="true" className="pka-hero">
          <div style={{ position: 'absolute', left: '14%', right: 0, bottom: 0, height: '70%' }}>
            <LowRopeScene />
          </div>
          <div style={{ position: 'absolute', left: 0, bottom: -4, height: '100%', aspectRatio: '230 / 520' }}>
            <DadiNat pose="show" height={1} style={{ width: '100%', height: '100%' }} />
          </div>
        </div>

        <div className="pka-col">
        <div className="pka-card" style={{ width: '100%', marginTop: 6, borderRadius: 24, background: COTTON, color: INDIGO_DEEP, overflow: 'hidden',
          boxShadow: `0 0 0 1.5px ${rgba(COPPER, 0.6)}, 0 0 0 5px ${rgba(INDIGO_DEEP, 0.5)}, 0 30px 70px rgba(20, 8, 4, 0.55)` }}>
          <div style={{ height: 8, background: PRINT_BORDER }} />
          <div style={{ padding: '14px 16px 16px' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontFamily: PK_DISPLAY, fontSize: 22, color: RANI, lineHeight: 1.1 }}>पुष्कर</span>
              <span style={{ fontFamily: PK_BODY, fontWeight: 800, fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: MARIGOLD_DEEP }}>
                {declined ? 'Up on the Low Rope' : COPY.eyebrow}
              </span>
            </div>
            <h1 style={{ fontFamily: PK_DISPLAY, fontWeight: 400, fontSize: 'clamp(25px, 7vw, 32px)', lineHeight: 1.08, marginTop: 6, color: INDIGO_DEEP, textWrap: 'balance' }}>
              {declined ? COPY.declinedTitle : COPY.title}
            </h1>
            <p style={{ fontFamily: PK_STORY, fontStyle: 'italic', fontWeight: 600, fontSize: 18, lineHeight: 1.28, marginTop: 4, color: rgba(INDIGO_DEEP, 0.85) }}>
              {declined ? COPY.declinedLine : COPY.lead}
            </p>

            {declined ? null : (
              <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0, display: 'grid', gap: 7 }} data-testid="fsb-activity-checks">
                {COPY.checks.map((c, i) => (
                  <li key={c} className="pka-row pka-check" style={{ background: rgba(CREAM_DEEP, 0.55), border: `1px solid ${rgba(COPPER, 0.25)}`, animationDelay: `${0.15 + i * 0.08}s` }}>
                    <Check i={i} />
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
            )}
            {declined ? null : (
              <p style={{ fontFamily: PK_BODY, fontWeight: 700, fontSize: 13.5, lineHeight: 1.4, marginTop: 8, color: RANI_DEEP }}>{COPY.note}</p>
            )}

            <div style={{ display: 'grid', gap: 9, marginTop: 12 }}>
              {declined ? (
                <>
                  <button type="button" className="pka-btn" onClick={() => router.push('/app/games/four-stage-balance-l1')}
                    style={{ background: MARIGOLD, color: INDIGO_DEEP, border: 'none', boxShadow: `0 3px 0 ${MARIGOLD_DEEP}, 0 10px 22px ${rgba(MARIGOLD, 0.35)}` }}>
                    {COPY.toLevel1}
                  </button>
                  <button type="button" className="pka-btn" onClick={() => router.push('/')}
                    style={{ background: 'transparent', color: INDIGO_DEEP, border: `1.5px solid ${rgba(COPPER, 0.6)}` }}>
                    {COPY.back}
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="pka-btn" data-testid="fsb-activity-ready"
                    onClick={() => { if (onReady) onReady(); setState('ready'); }}
                    style={{ background: MARIGOLD, color: INDIGO_DEEP, border: 'none', boxShadow: `0 3px 0 ${MARIGOLD_DEEP}, 0 10px 22px ${rgba(MARIGOLD, 0.35)}` }}>
                    {COPY.ready}
                  </button>
                  <button type="button" className="pka-btn" onClick={() => setState('declined')}
                    style={{ background: 'transparent', color: INDIGO_DEEP, border: `1.5px solid ${rgba(COPPER, 0.6)}` }}>
                    {COPY.notToday}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
        <p style={{ position: 'relative', marginTop: 10, fontFamily: PK_BODY, fontSize: 11.5, color: rgba(CREAM, 0.7), textAlign: 'center' }}>
          Isotropy describes movement performance. It does not diagnose, treat or prevent any condition.
        </p>
        </div>
      </div>
    </div>
  );
}
