'use client';

/**
 * ChaiWeightScreen — the equipment check in front of an Arm Curl level done
 * with the curl weight (Build Spec A7: "If an item is missing, the level is
 * skipped, never improvised"). It comes before the flow asks for the camera,
 * so nothing is recorded while it is read. Every visit shows it again.
 *
 * Level 2: behind it, the platform at Kozhikode at seven, the blue train
 * standing; in front, the full brass jug wearing the two standard weights on
 * brass tags, Raman Chettan beside it. Level 3: the platform dressed for
 * Onam, the Onam Special standing, and the big festival kettle wearing the
 * two heavier weights, Chettan in his kasavu. Below, a kasavu card: the two
 * weights, how to make one with water, and the three things to have ready.
 * "I have …" opens the level; "I do not have it" offers the levels that need
 * no such weight, or the way back.
 */

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { IsotropyFlowShell } from '@/components/games/isotropy-flow/isotropy-flow-shell';
import type { GameConfig } from '@/config/games/types';
import { curlWeightScreenCopy } from '@/lib/arm-curl/curl-weight-screen';
import { CHAI_ONAM_CSS, KettleArt, MarigoldSwag } from './chai-onam';
import ChaiStationWorld, { CHAI_WORLD_CSS } from './chai-station-world';
import { CHAI_TRAIN_CSS } from './chai-train';
import { CHAI_CAST_CSS, Chettan } from './chai-cast';
import { CHAI_STALL_CSS, Steam } from './chai-stall';
import { ChaiChrome, KASAVU_CARD } from './chai-overlay';
import { CHAI_BODY, CHAI_DISPLAY, CHAI_STORY } from './chai-fonts';
import {
  BRASS, BRASS_DEEP, BRASS_LIGHT, CHAI_DEEP, FROTH, GOLD, GOLD_DEEP, GOLD_LIGHT, INK, KASAVU, LEAF, LEAF_DEEP, TEAK, TEAK_DEEP, rgba,
} from './chai-palette';

const CSS = `
@keyframes cw-in { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
@keyframes cw-swing { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } }
.cw-card { animation: cw-in 0.7s cubic-bezier(.2,.8,.3,1) both; }
.cw-row { animation: cw-in 0.6s cubic-bezier(.2,.8,.3,1) both; }
.cw-swing { transform-box: fill-box; transform-origin: 50% 0%; animation: cw-swing 3.2s ease-in-out infinite; }
.cw-btn { width: 100%; min-height: 52px; border-radius: 16px; font-family: ${CHAI_BODY}; font-weight: 800 !important; font-size: 17px; line-height: 1.2; cursor: pointer; transition: transform 0.12s ease; }
.cw-btn:active { transform: scale(0.98); }
.cw-btn:focus-visible { outline: 3px solid ${BRASS_LIGHT}; outline-offset: 2px; }
.cw-wrap { position: relative; min-height: 100dvh; display: flex; flex-direction: column; justify-content: flex-end; align-items: center;
  padding: calc(14px + env(safe-area-inset-top, 0px)) 14px calc(16px + env(safe-area-inset-bottom, 0px)); }
.cw-hero { position: relative; width: 100%; max-width: 520px; height: clamp(130px, 24vh, 240px); flex: none; }
.cw-col { width: 100%; max-width: 540px; display: flex; flex-direction: column; align-items: center; }
.cw-check { display: flex; gap: 12px; align-items: center; padding: 8px 12px; border-radius: 14px; font: 700 15px/1.3 ${CHAI_BODY}; }
@media (min-width: 860px) {
  .cw-wrap { flex-direction: row; justify-content: center; align-items: center; gap: 4vw; }
  .cw-hero { width: 40vw; max-width: 560px; height: min(66vh, 520px); }
}
@media (max-height: 760px) and (min-width: 860px) { .cw-check { padding: 6px 12px; font-size: 14px; } }
@media (prefers-reduced-motion: reduce) { .cw-card, .cw-row { animation-duration: 0.01s !important; } .cw-swing { animation: none !important; } }
`;

/** A weight on a brass tag, hung from the vessel's handle. */
function WeightTag({ x, kg, who, delay }: { x: number; kg: string; who: string; delay: string }) {
  return (
    <g className="cw-swing" style={{ animationDelay: delay }}>
      <path d={`M${x} 86 L ${x} 128`} stroke={TEAK_DEEP} strokeWidth={2} />
      <circle cx={x} cy={150} r={24} fill="url(#cw-brass)" stroke={BRASS_DEEP} strokeWidth={2.4} />
      <circle cx={x} cy={131} r={2.6} fill={BRASS_DEEP} />
      <text x={x} y={153} textAnchor="middle" fontFamily={CHAI_DISPLAY} fontWeight={800} fontSize={16} fill={TEAK_DEEP}>{kg}</text>
      <text x={x} y={164} textAnchor="middle" fontFamily={CHAI_BODY} fontWeight={800} fontSize={7} letterSpacing={1} fill={TEAK_DEEP}>KG</text>
      <text x={x} y={188} textAnchor="middle" fontFamily={CHAI_BODY} fontWeight={800} fontSize={9} letterSpacing={1.4} fill={KASAVU}>{who.toUpperCase()}</text>
    </g>
  );
}

/** Level 3: the big festival kettle on the counter, garlanded, wearing both heavier weights. viewBox 0 0 300 240. */
function KettleScene({ weights }: { weights: readonly { who: string; kg: string }[] }) {
  const [a, b] = weights;
  return (
    <svg viewBox="0 0 300 240" width="100%" height="100%" preserveAspectRatio="xMidYMax meet" aria-hidden="true" style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id="cw-brass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={BRASS_DEEP} />
          <stop offset="0.3" stopColor={BRASS_LIGHT} />
          <stop offset="0.6" stopColor={BRASS} />
          <stop offset="1" stopColor={BRASS_DEEP} />
        </linearGradient>
        <linearGradient id="cw-teak" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#A06A3C" />
          <stop offset="1" stopColor={TEAK_DEEP} />
        </linearGradient>
      </defs>
      <rect x={10} y={214} width={280} height={16} rx={3} fill="url(#cw-teak)" />
      <ellipse cx={160} cy={214} rx={84} ry={7} fill="rgba(30,14,6,0.3)" />
      <g transform="translate(116 154) scale(1.3)">
        <KettleArt id="cw-kettle" />
      </g>
      {a ? <WeightTag x={62} kg={a.kg.replace(' kg', '')} who={a.who} delay="0s" /> : null}
      {b ? <WeightTag x={262} kg={b.kg.replace(' kg', '')} who={b.who} delay="-1.6s" /> : null}
      <path d="M62 86 C 84 72 98 76 112 92 M262 86 C 246 76 236 80 226 92" stroke={TEAK_DEEP} strokeWidth={2} fill="none" />
      <MarigoldSwag x0={14} y0={218} x1={150} y1={218} sag={7} r={6} tassels={false} />
      <MarigoldSwag x0={150} y0={218} x1={286} y1={218} sag={7} r={6} tassels={false} />
    </svg>
  );
}

/** The full brass jug on the counter, wearing both standard weights on brass tags. viewBox 0 0 300 240. */
function FullJugScene() {
  return (
    <svg viewBox="0 0 300 240" width="100%" height="100%" preserveAspectRatio="xMidYMax meet" aria-hidden="true" style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id="cw-brass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={BRASS_DEEP} />
          <stop offset="0.3" stopColor={BRASS_LIGHT} />
          <stop offset="0.6" stopColor={BRASS} />
          <stop offset="1" stopColor={BRASS_DEEP} />
        </linearGradient>
        <linearGradient id="cw-teak" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#A06A3C" />
          <stop offset="1" stopColor={TEAK_DEEP} />
        </linearGradient>
      </defs>
      {/* the counter */}
      <rect x={10} y={214} width={280} height={16} rx={3} fill="url(#cw-teak)" />
      <ellipse cx={150} cy={214} rx={74} ry={7} fill="rgba(30,14,6,0.3)" />
      {/* the jug */}
      <g transform="translate(160 212) scale(1.12)">
        <path d="M-22 -112 C -54 -112 -56 -40 -24 -36" stroke={BRASS_DEEP} strokeWidth={8} fill="none" strokeLinecap="round" />
        <path d="M-22 -120 L 38 -120 L 50 -132 L 55 -124 C 47 -118 43 -112 43 -104 C 45 -60 42 -26 34 0 L -24 0 C -32 -26 -34 -60 -22 -120 Z" fill="url(#cw-brass)" stroke={BRASS_DEEP} strokeWidth={1.8} strokeLinejoin="round" />
        <path d="M-25 -126 L 40 -126 L 40 -118 L -23 -118 Z" fill={BRASS_LIGHT} stroke={BRASS_DEEP} strokeWidth={1.2} />
        <ellipse cx={8} cy={-125} rx={30} ry={3.6} fill={CHAI_DEEP} />
        <ellipse cx={8} cy={-125.5} rx={24} ry={2.4} fill={FROTH} />
        <path d="M-22 -78 L 42 -78 M-20 -24 L 38 -24" stroke={BRASS_DEEP} strokeWidth={2.2} opacity={0.5} />
        <path d="M-12 -110 C -15 -80 -15 -40 -10 -8" stroke="rgba(255,250,225,0.75)" strokeWidth={6} strokeLinecap="round" fill="none" />
      </g>
      <Steam x={169} y={62} s={0.9} n={3} spread={14} />
      {/* the two weights on brass tags, hung from the handle */}
      <WeightTag x={78} kg="2.3" who="Women" delay="0s" />
      <WeightTag x={250} kg="3.6" who="Men" delay="-1.6s" />
      <path d="M78 86 C 100 74 112 80 128 92 M250 86 C 232 76 220 80 210 92" stroke={TEAK_DEEP} strokeWidth={2} fill="none" />
    </svg>
  );
}

function Num({ i }: { i: number }) {
  return (
    <span style={{ flex: 'none', width: 28, height: 28, borderRadius: 999, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: `radial-gradient(circle at 35% 30%, ${GOLD_LIGHT}, ${GOLD})`, boxShadow: `0 0 0 1.5px ${rgba(GOLD_DEEP, 0.7)}` }}>
      <span style={{ fontFamily: CHAI_DISPLAY, fontWeight: 800, fontSize: 15, color: TEAK_DEEP, lineHeight: 1 }}>{i + 1}</span>
    </span>
  );
}

export function ChaiWeightScreen({ config, onReady }: { config: GameConfig; onReady?: () => void }) {
  const router = useRouter();
  const [state, setState] = useState<'ask' | 'ready' | 'declined'>('ask');
  const COPY = curlWeightScreenCopy(config.id);
  const festive = COPY.vessel === 'kettle';

  if (state === 'ready' && !onReady) return <IsotropyFlowShell key={config.id} config={config} />;

  const declined = state === 'declined';
  return (
    <div className="iso relative" data-testid="curl-weight-screen" style={{ minHeight: '100dvh', background: TEAK_DEEP, overflowX: 'hidden' }}>
      <style>{CSS + CHAI_WORLD_CSS + CHAI_TRAIN_CSS + CHAI_CAST_CSS + CHAI_STALL_CSS + (festive ? CHAI_ONAM_CSS : '')}</style>
      <ChaiChrome />
      <div style={{ position: 'fixed', inset: 0 }}>
        <ChaiStationWorld shown mood={festive ? 'onam' : 'morning'} nearTrain="stand" />
        <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, ${rgba(TEAK_DEEP, 0)} 25%, ${rgba(TEAK_DEEP, 0.55)} 60%, ${rgba(TEAK_DEEP, 0.88)} 100%)` }} />
      </div>

      <div className="cw-wrap">
        <div aria-hidden="true" className="cw-hero">
          <div style={{ position: 'absolute', left: '24%', right: 0, bottom: 0, height: '86%' }}>
            {festive ? <KettleScene weights={COPY.weights} /> : <FullJugScene />}
          </div>
          <div style={{ position: 'absolute', left: 0, bottom: -6, height: '100%', aspectRatio: '220 / 480' }}>
            <Chettan pose="show" festive={festive} style={{ width: '100%', height: '100%', overflow: 'visible' }} />
          </div>
        </div>

        <div className="cw-col">
          <div className="cw-card" style={{ ...KASAVU_CARD, width: '100%', marginTop: 6, borderRadius: 24, overflow: 'hidden' }}>
            <div style={{ padding: '18px 18px 16px' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontFamily: CHAI_DISPLAY, fontWeight: 800, fontSize: 20, color: LEAF, lineHeight: 1.1 }}>ചായ</span>
                <span style={{ fontFamily: CHAI_BODY, fontWeight: 800, fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: GOLD_DEEP }}>
                  {declined ? COPY.levelName : COPY.eyebrow}
                </span>
              </div>
              <h1 style={{ fontFamily: CHAI_STORY, fontWeight: 700, fontSize: 'clamp(26px, 7vw, 34px)', lineHeight: 1.05, marginTop: 4, color: TEAK_DEEP, textWrap: 'balance' }}>
                {declined ? COPY.declinedTitle : COPY.title}
              </h1>
              <p style={{ fontFamily: CHAI_STORY, fontStyle: 'italic', fontWeight: 600, fontSize: 18, lineHeight: 1.28, marginTop: 4, color: rgba(INK, 0.85) }}>
                {declined ? COPY.declinedLine : COPY.lead}
              </p>

              {declined ? null : (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 12 }} data-testid="curl-weights">
                    {COPY.weights.map(w => (
                      <div key={w.who} className="cw-row" style={{ borderRadius: 16, padding: '10px 12px', textAlign: 'center', background: `linear-gradient(180deg, ${rgba(BRASS_LIGHT, 0.55)}, ${rgba(BRASS, 0.35)})`, border: `1.5px solid ${rgba(BRASS_DEEP, 0.55)}` }}>
                        <div style={{ fontFamily: CHAI_BODY, fontWeight: 800, fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', color: TEAK }}>{w.who}</div>
                        <div style={{ fontFamily: CHAI_DISPLAY, fontWeight: 800, fontSize: 30, lineHeight: 1.05, color: TEAK_DEEP }}>{w.kg}</div>
                      </div>
                    ))}
                  </div>
                  <p style={{ fontFamily: CHAI_BODY, fontWeight: 600, fontSize: 13, lineHeight: 1.4, marginTop: 8, color: rgba(INK, 0.78) }}>{COPY.weightNote}</p>
                  <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0, display: 'grid', gap: 7 }} data-testid="curl-weight-checks">
                    {COPY.checks.map((c, i) => (
                      <li key={c} className="cw-row cw-check" style={{ background: rgba(KASAVU, 0.7), border: `1px solid ${rgba(GOLD_DEEP, 0.25)}`, color: INK, animationDelay: `${0.15 + i * 0.08}s` }}>
                        <Num i={i} />
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              <div style={{ display: 'grid', gap: 9, marginTop: 14 }}>
                {declined ? (
                  <>
                    {COPY.fallbacks.map((f, i) => (
                      <button key={f.href} type="button" className="cw-btn" onClick={() => router.push(f.href)}
                        style={i === 0
                          ? { background: GOLD, color: TEAK_DEEP, border: 'none', boxShadow: `0 3px 0 ${GOLD_DEEP}, 0 10px 22px ${rgba(GOLD, 0.35)}` }
                          : { background: rgba(GOLD, 0.14), color: TEAK_DEEP, border: `1.5px solid ${rgba(GOLD_DEEP, 0.6)}` }}>
                        {f.label}
                      </button>
                    ))}
                    <button type="button" className="cw-btn" onClick={() => router.push('/')}
                      style={{ background: 'transparent', color: TEAK_DEEP, border: `1.5px solid ${rgba(GOLD_DEEP, 0.6)}` }}>
                      {COPY.back}
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className="cw-btn" data-testid="curl-weight-ready"
                      onClick={() => { if (onReady) onReady(); setState('ready'); }}
                      style={{ background: `linear-gradient(180deg, ${LEAF}, ${LEAF_DEEP})`, color: KASAVU, border: 'none', boxShadow: `0 3px 0 #0F3322, 0 10px 22px ${rgba(LEAF, 0.35)}` }}>
                      {COPY.ready}
                    </button>
                    <button type="button" className="cw-btn" onClick={() => setState('declined')}
                      style={{ background: 'transparent', color: TEAK_DEEP, border: `1.5px solid ${rgba(GOLD_DEEP, 0.6)}` }}>
                      {COPY.notToday}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
          <p style={{ position: 'relative', marginTop: 10, fontFamily: CHAI_BODY, fontSize: 11.5, color: rgba(KASAVU, 0.75), textAlign: 'center' }}>
            Isotropy describes movement performance. It does not diagnose, treat or prevent any condition.
          </p>
        </div>
      </div>
    </div>
  );
}
