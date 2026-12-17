'use client';

/**
 * chai-overlay.tsx — what the player reads during an Arm Curl level, in the
 * look of a Kerala chai stall: the cream and gold of a kasavu mundu, teak and
 * brass, a railway clock, a chalk slate.
 *
 *   ChaiChrome     scoped styles: restyles the shell's pause and exit buttons
 *                  ONLY while an Arm Curl layer is mounted, and the keyframes.
 *   TitlePlate     top left beside the pause button: ചായ, the story, the
 *                  level, "practice".
 *   RailwayClock   hanging from the awning: the thirty seconds sweep round a
 *                  platform clock's face; it shows the count before them.
 *   PourSlate      the chalk slate where Chettan keeps the tally of glasses.
 *   GuideCard      Chettan speaking: his portrait, where we are, the one line,
 *                  and (while he shows it) a drawing of the curl.
 *   CurlDiagram    a seated figure, side-on, curling: knee to shoulder.
 *   StoryCaption   the story moment, once, as the stall appears.
 *   EventToast     "+1 glass", "Half lift", "Splash!" over the glass.
 *   EndingCard     a steaming glass and what was poured, or why not.
 *   ChaiRotateNotice  the phone must stand on its side.
 *
 * Everything shown is the engine's own state; nothing here counts anything.
 * Text is large: the player reads it from two metres away.
 */

import React from 'react';
import type { CurlEventKind, CurlStage, HudTone } from '@/lib/arm-curl/curl-round';
import { CHAI_BODY, CHAI_DISPLAY, CHAI_STORY } from './chai-fonts';
import { Chettan } from './chai-cast';
import {
  BRASS, BRASS_DEEP, BRASS_LIGHT, CHAI, CHAI_DEEP, FROTH, GOLD, GOLD_DEEP, GOLD_LIGHT, INK, KASAVU, LATERITE, LEAF, LEAF_DEEP,
  TEAK, TEAK_DEEP, TEAK_LIGHT, rgba,
} from './chai-palette';

/** The attribute the layer root carries, so the chrome styles can scope to it. */
export const CHAI_LAYER_ATTR = 'data-chai-layer';

/** The kasavu card: cream cotton with a gold border woven near each edge. */
export const KASAVU_CARD: React.CSSProperties = {
  background: [
    `linear-gradient(180deg, transparent 0 7px, ${GOLD} 7px 10px, transparent 10px 13px, ${rgba(GOLD, 0.55)} 13px 14px, transparent 14px)`,
    `linear-gradient(0deg, transparent 0 7px, ${GOLD} 7px 10px, transparent 10px 13px, ${rgba(GOLD, 0.55)} 13px 14px, transparent 14px)`,
    'radial-gradient(120% 140% at 10% 0%, rgba(255,255,255,0.6), rgba(255,255,255,0) 55%)',
    `linear-gradient(172deg, ${KASAVU} 0%, #F1E3C1 100%)`,
  ].join(', '),
  borderRadius: 18,
  boxShadow: `0 18px 40px rgba(30, 14, 6, 0.38), 0 0 0 1.5px ${rgba(GOLD_DEEP, 0.5)}, inset 0 1px 0 rgba(255,255,255,0.7)`,
  color: INK,
};

export const CHAI_OVERLAY_CSS = `
.iso:has([${CHAI_LAYER_ATTR}]) [data-testid="pause-button"] {
  width: 52px !important; height: 52px !important;
  left: 16px !important; top: calc(16px + env(safe-area-inset-top, 0px)) !important;
  border-radius: 999px !important;
  background: radial-gradient(circle at 35% 30%, ${rgba(TEAK_LIGHT, 0.98)}, ${rgba(TEAK_DEEP, 0.98)}) !important;
  border: 2px solid ${BRASS_LIGHT} !important;
  color: ${KASAVU} !important;
  box-shadow: 0 0 0 3px ${rgba(TEAK_DEEP, 0.6)}, 0 10px 24px rgba(30, 14, 6, 0.45), inset 0 1px 0 rgba(255, 236, 200, 0.4) !important;
}
.iso:has([${CHAI_LAYER_ATTR}]) [data-testid="pause-button"] svg { width: 20px; height: 20px; }
.iso:has([${CHAI_LAYER_ATTR}]) button.absolute[aria-label="Exit"] {
  width: 42px !important; height: 42px !important;
  top: calc(20px + env(safe-area-inset-top, 0px)) !important; right: 16px !important;
  background: radial-gradient(circle at 35% 30%, ${rgba(TEAK_LIGHT, 0.95)}, ${rgba(TEAK_DEEP, 0.95)}) !important;
  border: 1.5px solid ${BRASS_LIGHT} !important;
  color: ${KASAVU} !important;
  box-shadow: 0 0 0 2px ${rgba(TEAK_DEEP, 0.55)}, 0 8px 20px rgba(30, 14, 6, 0.4) !important;
}
@keyframes ch-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
@keyframes ch-pop { 0% { opacity: 0; transform: scale(0.7); } 55% { opacity: 1; transform: scale(1.06); } 100% { opacity: 1; transform: scale(1); } }
@keyframes ch-bump { 0% { transform: scale(1); } 30% { transform: scale(1.22); } 100% { transform: scale(1); } }
@keyframes ch-num { 0% { opacity: 0; transform: translateY(16px) scale(0.5); } 55% { opacity: 1; transform: translateY(-2px) scale(1.1); } 100% { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes ch-caption { 0% { opacity: 0; transform: translate(-50%, 18px) scale(0.98); } 12% { opacity: 1; transform: translate(-50%, 0) scale(1); } 86% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -8px); } }
@keyframes ch-toast { 0% { opacity: 0; transform: translate(-50%, 6px) scale(0.8); } 18% { opacity: 1; transform: translate(-50%, -6px) scale(1.06); } 70% { opacity: 1; transform: translate(-50%, -26px) scale(1); } 100% { opacity: 0; transform: translate(-50%, -44px) scale(0.96); } }
@keyframes ch-shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-4px); } 50% { transform: translateX(4px); } 75% { transform: translateX(-2px); } }
@keyframes ch-sway { 0%, 100% { transform: rotate(-1.4deg); } 50% { transform: rotate(1.4deg); } }
@keyframes ch-curl-fore { 0%, 14% { transform: rotate(0deg); } 48%, 58% { transform: rotate(-138deg); } 92%, 100% { transform: rotate(0deg); } }
@keyframes ch-steam { 0% { transform: translate(0, 0) scale(0.6); opacity: 0; } 25% { opacity: 0.7; } 100% { transform: translate(var(--sx, 6px), -46px) scale(1.4); opacity: 0; } }
@keyframes ch-tilt { 0%, 100% { transform: rotate(-90deg); } 50% { transform: rotate(0deg); } }
@keyframes ch-glow { 0%, 100% { opacity: 0.7; } 50% { opacity: 1; } }
@keyframes ch-veil { from { opacity: 0; } to { opacity: 1; } }
@keyframes ch-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
.ch-in { animation: ch-in 0.5s cubic-bezier(.2,.8,.3,1) both; }
.ch-pop { animation: ch-pop 0.6s cubic-bezier(.2,.8,.3,1.1) both; }
.ch-bump { animation: ch-bump 0.5s cubic-bezier(.2,.8,.3,1.1) both; }
.ch-num { animation: ch-num 0.42s cubic-bezier(.2,.8,.3,1.1) both; }
.ch-caption { animation: ch-caption 4.6s ease-in-out both; }
.ch-toast { animation: ch-toast 1.5s ease-out both; }
.ch-shake { animation: ch-shake 0.5s ease-in-out both; }
.ch-sway { transform-origin: 50% 0%; animation: ch-sway 5s ease-in-out infinite; }
.ch-curl-fore { transform-box: view-box; transform-origin: 36px 64px; animation: ch-curl-fore 2.6s ease-in-out infinite; }
.ch-steam { transform-box: fill-box; transform-origin: 50% 50%; animation: ch-steam 2.8s ease-out var(--delay, 0s) infinite both; }
.ch-tilt { animation: ch-tilt 2.4s ease-in-out infinite; }
.ch-glow { animation: ch-glow 2s ease-in-out infinite; }
.ch-veil { animation: ch-veil 0.8s ease-out both; }
.ch-spin { transform-box: view-box; transform-origin: 20px 20px; animation: ch-spin 1.4s linear infinite; }
@media (prefers-reduced-motion: reduce) {
  .ch-in, .ch-pop, .ch-bump, .ch-num, .ch-caption, .ch-toast, .ch-shake, .ch-sway, .ch-curl-fore, .ch-steam, .ch-tilt, .ch-glow, .ch-veil, .ch-spin { animation-duration: 0.01s !important; animation-iteration-count: 1 !important; }
}
`;

export function ChaiChrome() {
  return <style>{CHAI_OVERLAY_CSS}</style>;
}

// ── the title plate ──────────────────────────────────────────────────────
export function TitlePlate({ levelNumber, levelName, practice, compact, chip }: { levelNumber: number; levelName: string; practice: boolean; compact: boolean; chip?: string | null }) {
  return (
    <div
      className="absolute z-20 pointer-events-none ch-in"
      style={{
        left: 80,
        top: 'calc(14px + env(safe-area-inset-top, 0px))',
        ...KASAVU_CARD,
        borderRadius: 14,
        padding: compact ? '9px 14px 9px 12px' : '12px 18px 12px 14px',
        display: 'flex',
        alignItems: 'center',
        gap: compact ? 10 : 14,
        maxWidth: 'min(46vw, 420px)',
      }}
    >
      <div
        style={{
          width: compact ? 40 : 52, height: compact ? 40 : 52, borderRadius: 999, flex: '0 0 auto',
          background: `radial-gradient(circle at 35% 30%, ${LEAF} 0%, ${LEAF_DEEP} 100%)`,
          border: `2px solid ${GOLD}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: GOLD_LIGHT, fontFamily: CHAI_DISPLAY, fontWeight: 800, fontSize: compact ? 15 : 19, lineHeight: 1,
        }}
      >
        ചായ
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontFamily: CHAI_BODY, fontWeight: 800, fontSize: compact ? 10 : 11, letterSpacing: '0.16em', color: GOLD_DEEP, textTransform: 'uppercase' }}>
          The Chai Stall · Level {levelNumber}
        </div>
        <div style={{ fontFamily: CHAI_DISPLAY, fontWeight: 800, fontSize: compact ? 18 : 23, lineHeight: 1.1, color: TEAK_DEEP, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {levelName}
        </div>
      </div>
      {practice ? (
        <div style={{ flex: '0 0 auto', padding: compact ? '3px 8px' : '4px 10px', borderRadius: 999, background: rgba(LEAF, 0.12), border: `1.5px solid ${rgba(LEAF, 0.5)}`, color: LEAF_DEEP, fontFamily: CHAI_BODY, fontWeight: 800, fontSize: compact ? 9 : 10, letterSpacing: '0.14em' }}>
          PRACTICE
        </div>
      ) : chip ? (
        <div title="Your curl weight" style={{ flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: 5, padding: compact ? '3px 8px 3px 5px' : '4px 11px 4px 6px', borderRadius: 999, background: `linear-gradient(180deg, ${BRASS_LIGHT}, ${BRASS})`, border: `1.5px solid ${BRASS_DEEP}`, color: TEAK_DEEP, fontFamily: CHAI_DISPLAY, fontWeight: 800, fontSize: compact ? 11 : 13, whiteSpace: 'nowrap', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.6)' }}>
          <svg viewBox="0 0 20 20" width={compact ? 13 : 15} height={compact ? 13 : 15} aria-hidden="true">
            <path d="M6 6 C 6 2 14 2 14 6" stroke={TEAK_DEEP} strokeWidth={2} fill="none" />
            <path d="M3 18 L 5 7 L 15 7 L 17 18 Z" fill={TEAK_DEEP} />
          </svg>
          {chip}
        </div>
      ) : null}
    </div>
  );
}

// ── the railway clock ────────────────────────────────────────────────────
/**
 * The platform clock, hanging from the awning on a bracket. Its face is a
 * thirty-second dial: the red hand sweeps once round in the pour, the time
 * gone shaded behind it, the seconds left large in the middle. Before the
 * pour it shows the count.
 */
export function RailwayClock({ stage, secLeft, pourSec, count, size, hangFrom }: {
  stage: CurlStage; secLeft: number; pourSec: number; count: number; size: number; hangFrom: number;
}) {
  const counting = stage === 'count';
  const pouring = stage === 'pour';
  const done = stage === 'time' || stage === 'ending';
  const frac = pouring ? Math.max(0, Math.min(1, 1 - secLeft / pourSec)) : done ? 1 : 0;
  const deg = frac * 360;
  const r = 44;
  const sector = (() => {
    if (frac <= 0) return '';
    if (frac >= 0.999) return `M50 50 m -${r} 0 a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 -${r * 2} 0`;
    const a = (deg - 90) * (Math.PI / 180);
    const x = 50 + r * Math.cos(a);
    const y = 50 + r * Math.sin(a);
    return `M50 50 L 50 ${50 - r} A ${r} ${r} 0 ${deg > 180 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`;
  })();
  const big = counting ? (count > 0 ? String(count) : '') : pouring ? String(Math.ceil(secLeft)) : done ? '0' : String(pourSec);
  const urgent = pouring && secLeft <= 5;
  return (
    <div className="absolute z-20 pointer-events-none" style={{ left: '50%', top: 0, transform: 'translateX(-50%)', width: size, height: hangFrom + size + 6 }}>
      <div className="ch-sway" style={{ position: 'absolute', inset: 0 }}>
        {/* the bracket from the awning */}
        <div style={{ position: 'absolute', left: '50%', top: 0, width: 6, height: hangFrom + 6, marginLeft: -3, background: `linear-gradient(90deg, ${BRASS_DEEP}, ${BRASS_LIGHT}, ${BRASS_DEEP})`, borderRadius: 3 }} />
        <div
          className={counting ? 'ch-bump' : undefined}
          key={counting ? `c${count}` : 'clock'}
          style={{ position: 'absolute', left: 0, top: hangFrom, width: size, height: size, transform: counting ? 'scale(1.18)' : undefined, transition: 'transform 0.4s cubic-bezier(.2,.8,.3,1.1)' }}
        >
          <svg viewBox="0 0 100 100" width={size} height={size} style={{ overflow: 'visible', filter: 'drop-shadow(0 10px 16px rgba(30, 14, 6, 0.45))' }} aria-hidden="true">
            <defs>
              <linearGradient id="ch-rim" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor={BRASS_LIGHT} />
                <stop offset="0.5" stopColor={BRASS} />
                <stop offset="1" stopColor={BRASS_DEEP} />
              </linearGradient>
              <radialGradient id="ch-face" cx="0.45" cy="0.4" r="0.7">
                <stop offset="0" stopColor="#FFFFFF" />
                <stop offset="1" stopColor="#EEE6D4" />
              </radialGradient>
            </defs>
            <circle cx={50} cy={50} r={49} fill="url(#ch-rim)" />
            <circle cx={50} cy={50} r={46} fill={INK} />
            <circle cx={50} cy={50} r={44.5} fill="url(#ch-face)" />
            {sector ? <path d={sector} fill={urgent ? rgba(LATERITE, 0.32) : rgba(LATERITE, 0.18)} /> : null}
            {Array.from({ length: 30 }, (_, i) => {
              const a = (i / 30) * Math.PI * 2 - Math.PI / 2;
              const major = i % 5 === 0;
              const r0 = major ? 36 : 39.5;
              return (
                <line key={i} x1={50 + r0 * Math.cos(a)} y1={50 + r0 * Math.sin(a)} x2={50 + 42.5 * Math.cos(a)} y2={50 + 42.5 * Math.sin(a)}
                  stroke={INK} strokeWidth={major ? 2.2 : 0.9} strokeLinecap="round" />
              );
            })}
            {[0, 5, 10, 15, 20, 25].map((n, i) => {
              const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
              return (
                <text key={n} x={50 + 28.5 * Math.cos(a)} y={50 + 28.5 * Math.sin(a) + 3.2} textAnchor="middle" fontFamily={CHAI_DISPLAY} fontWeight={700} fontSize={8.5} fill={TEAK_DEEP}>
                  {n === 0 ? pourSec : n}
                </text>
              );
            })}
            <text
              key={big}
              className={counting ? 'ch-num' : undefined}
              x={50} y={big.length > 1 ? 59 : 60} textAnchor="middle" fontFamily={CHAI_DISPLAY} fontWeight={800}
              fontSize={counting ? 34 : 24} fill={urgent || counting ? LATERITE : INK}
            >
              {big}
            </text>
            {/* the red sweep hand */}
            <g style={{ transform: `rotate(${deg}deg)`, transformOrigin: '50px 50px', transition: pouring ? 'transform 0.12s linear' : 'transform 0.6s ease-out' }}>
              <path d="M50 54 L 50 9" stroke={LATERITE} strokeWidth={1.8} strokeLinecap="round" />
              <circle cx={50} cy={13} r={2.2} fill={LATERITE} />
            </g>
            <circle cx={50} cy={50} r={3} fill={LATERITE} stroke={INK} strokeWidth={0.8} />
            <path d="M22 22 C 34 12 52 10 64 14" stroke="rgba(255,255,255,0.75)" strokeWidth={3} strokeLinecap="round" fill="none" />
          </svg>
          <div style={{ position: 'absolute', left: '50%', bottom: -4, transform: 'translate(-50%, 100%)', fontFamily: CHAI_BODY, fontWeight: 800, fontSize: Math.max(9, size * 0.085), letterSpacing: '0.18em', color: KASAVU, textShadow: '0 1px 3px rgba(0,0,0,0.6)', whiteSpace: 'nowrap' }}>
            {counting ? 'GET READY' : pouring ? 'SECONDS' : done ? 'TIME' : `${pourSec} SECONDS`}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── the chalk slate ──────────────────────────────────────────────────────
/** One arm on the slate (Level 2 on): its name and its glasses, null while it has not poured. */
export interface SlateArm {
  label: string;
  pours: number | null;
  current: boolean;
}

export function PourSlate({ pours, dribbles, splashes, eventKey, practice, compact, side, arms, armLabel }: {
  pours: number; dribbles: number; splashes: number; eventKey: number; practice: boolean; compact: boolean; side: 'left' | 'right';
  /** Each arm's tally (Level 2 on). */
  arms?: SlateArm[];
  /** The arm pouring now, over the count (Level 2 on). */
  armLabel?: string | null;
}) {
  // On the right it hangs under the exit button; on the left, under the title plate (the pause button sits beside that).
  const top = side === 'right' ? 12 : compact ? 84 : 104;
  const inset = side === 'right' ? (compact ? 70 : 76) : 16;
  const w = compact ? 118 : 150;
  return (
    <div
      className="absolute z-20 pointer-events-none ch-in"
      style={{ [side]: inset, top: `calc(${top}px + env(safe-area-inset-top, 0px))`, width: w } as React.CSSProperties}
    >
      <div style={{ position: 'absolute', left: '50%', top: -10, width: 2, height: 12, background: rgba(INK, 0.7) }} />
      <div
        style={{
          padding: compact ? '8px 10px 9px' : '10px 12px 12px',
          borderRadius: 10,
          background: 'radial-gradient(120% 90% at 30% 20%, #3C4A42 0%, #232D28 70%)',
          border: `5px solid ${TEAK}`,
          boxShadow: `0 12px 26px rgba(20, 10, 4, 0.45), inset 0 0 0 1px rgba(255,255,255,0.06), 0 0 0 1px ${TEAK_DEEP}`,
          textAlign: 'center',
          color: '#F4F1E8',
        }}
      >
        <div style={{ fontFamily: CHAI_BODY, fontWeight: 700, fontSize: compact ? 9 : 10, letterSpacing: '0.16em', opacity: 0.85 }}>
          {practice ? 'PRACTICE POURS' : armLabel ? armLabel.toUpperCase() : 'GLASSES POURED'}
        </div>
        <div key={eventKey} className={eventKey ? 'ch-bump' : undefined} style={{ fontFamily: CHAI_DISPLAY, fontWeight: 800, fontSize: compact ? 38 : 50, lineHeight: 1, margin: '4px 0 2px', textShadow: '0 0 8px rgba(255,255,255,0.25)' }}>
          {pours}
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 4, minHeight: 10, flexWrap: 'wrap' }}>
          {Array.from({ length: Math.min(pours, compact ? 8 : 12) }, (_, i) => (
            <svg key={i} viewBox="0 0 10 14" width={compact ? 7 : 8} height={compact ? 10 : 11} aria-hidden="true">
              <path d="M1 1 L 9 1 L 8 13 L 2 13 Z" fill="none" stroke="rgba(244,241,232,0.85)" strokeWidth={1.2} />
              <path d="M2 5 L 8 5 L 7.6 12.4 L 2.4 12.4 Z" fill="rgba(244,241,232,0.6)" />
            </svg>
          ))}
        </div>
        <div style={{ fontFamily: CHAI_BODY, fontWeight: 600, fontSize: compact ? 9.5 : 11, opacity: 0.8, marginTop: 4 }}>
          half {dribbles} · splash {splashes}
        </div>
        {arms && arms.length > 1 ? (
          <div style={{ display: 'flex', justifyContent: 'center', gap: compact ? 6 : 8, marginTop: compact ? 5 : 7, paddingTop: compact ? 5 : 7, borderTop: '1px dashed rgba(244,241,232,0.35)' }}>
            {arms.map(a => (
              <div key={a.label} style={{ flex: 1, minWidth: 0, opacity: a.current ? 1 : 0.78 }}>
                <div style={{ fontFamily: CHAI_BODY, fontWeight: 700, fontSize: compact ? 8 : 9, letterSpacing: '0.12em', textDecoration: a.current ? 'underline' : undefined, textUnderlineOffset: 3 }}>
                  {a.label.toUpperCase()}
                </div>
                <div style={{ fontFamily: CHAI_DISPLAY, fontWeight: 800, fontSize: compact ? 15 : 19, lineHeight: 1.1 }}>{a.pours === null ? '–' : a.pours}</div>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

// ── the curl, drawn ──────────────────────────────────────────────────────
/** A seated figure, side-on, facing right, curling the near arm from knee to shoulder with a little jug. */
export function CurlDiagram({ size = 110 }: { size?: number }) {
  return (
    <svg viewBox="0 0 110 110" width={size} height={size} aria-hidden="true">
      <rect x={0} y={0} width={110} height={110} rx={16} fill={rgba(TEAK_DEEP, 0.06)} />
      {/* the chair */}
      <path d="M22 26 L 22 96 M22 70 L 64 70 L 64 96" stroke={TEAK} strokeWidth={4} strokeLinecap="round" fill="none" />
      {/* the body: head, trunk, thigh, shin */}
      <circle cx={34} cy={18} r={8} fill={TEAK_DEEP} />
      <path d="M32 28 L 32 66" stroke={TEAK_DEEP} strokeWidth={8} strokeLinecap="round" />
      <path d="M32 66 L 66 66 L 66 96" stroke={TEAK_DEEP} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {/* the dotted path of the hand, from beside the knee up to the shoulder */}
      <path d="M38 92 A 28 28 0 0 0 55 43" stroke={GOLD} strokeWidth={2.2} strokeDasharray="2 4" strokeLinecap="round" fill="none" />
      <path d="M56.3 48.8 L 55 43 L 60.9 43.8" stroke={GOLD} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {/* the upper arm, held still by the side */}
      <path d="M34 30 L 36 64" stroke={CHAI_DEEP} strokeWidth={6} strokeLinecap="round" />
      <circle cx={36} cy={64} r={3.6} fill={GOLD} stroke={GOLD_DEEP} strokeWidth={1} />
      {/* the forearm, curling */}
      <g className="ch-curl-fore">
        <path d="M36 64 L 38 92" stroke={CHAI_DEEP} strokeWidth={5.5} strokeLinecap="round" />
        <circle cx={38.3} cy={95} r={4} fill={CHAI} />
      </g>
    </svg>
  );
}

// ── Chettan speaking ─────────────────────────────────────────────────────
export function GuideCard({ eyebrow, message, tone, stage, readyFrac, width, compact, side }: {
  eyebrow: string; message: string; tone: HudTone; stage: CurlStage; readyFrac: number; width: number; compact: boolean; side: 'left' | 'right';
}) {
  const accent = tone === 'warn' ? LATERITE : tone === 'good' ? LEAF : GOLD_DEEP;
  const showing = stage === 'show';
  const portrait = compact ? 44 : 70;
  return (
    <div
      key={`${eyebrow}|${message}`}
      className={`absolute z-20 pointer-events-none ${tone === 'warn' ? 'ch-shake' : 'ch-in'}`}
      style={{
        [side]: compact ? 10 : 20,
        bottom: `calc(${compact ? 10 : 18}px + env(safe-area-inset-bottom, 0px))`,
        width,
        ...KASAVU_CARD,
        padding: compact ? '14px 12px 14px 10px' : '20px 20px 20px 16px',
        display: 'flex',
        alignItems: 'center',
        gap: compact ? 10 : 14,
        borderLeft: `6px solid ${accent}`,
      } as React.CSSProperties}
    >
      <div style={{ width: portrait, height: portrait, borderRadius: 999, overflow: 'hidden', flex: '0 0 auto', border: `3px solid ${GOLD}`, boxShadow: `0 0 0 2px ${rgba(GOLD_DEEP, 0.4)}`, background: 'radial-gradient(circle at 50% 30%, #FBE8C4, #E9C99A)' }}>
        <Chettan pose="watch" portrait style={{ width: '100%', height: '100%' }} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: CHAI_BODY, fontWeight: 800, fontSize: compact ? 10 : 11.5, letterSpacing: '0.16em', color: accent, textTransform: 'uppercase' }}>
          {eyebrow}
        </div>
        <div style={{ fontFamily: CHAI_DISPLAY, fontWeight: 700, fontSize: compact ? 15 : 21, lineHeight: 1.2, color: INK, marginTop: 2 }}>
          {message}
        </div>
        {stage === 'ready' ? (
          <div style={{ marginTop: 8, height: 7, borderRadius: 99, background: rgba(TEAK_DEEP, 0.12), overflow: 'hidden' }}>
            <div style={{ width: `${Math.round(readyFrac * 100)}%`, height: '100%', borderRadius: 99, background: `linear-gradient(90deg, ${GOLD}, ${LEAF})`, transition: 'width 0.15s linear' }} />
          </div>
        ) : null}
      </div>
      {showing ? (
        <div className="ch-pop" style={{ flex: '0 0 auto' }}>
          <CurlDiagram size={compact ? 64 : 104} />
        </div>
      ) : null}
    </div>
  );
}

// ── the story moment ─────────────────────────────────────────────────────
export function StoryCaption({ title, level, line, compact }: { title: string; level: string; line: string; compact: boolean }) {
  return (
    <div
      className="absolute z-30 pointer-events-none ch-caption"
      style={{
        left: '50%',
        bottom: compact ? '10%' : '13%',
        width: compact ? 'min(86vw, 520px)' : 'min(70vw, 640px)',
        ...KASAVU_CARD,
        borderRadius: 22,
        padding: compact ? '20px 22px' : '26px 32px',
        textAlign: 'center',
      }}
    >
      <div style={{ fontFamily: CHAI_BODY, fontWeight: 800, fontSize: compact ? 10.5 : 12, letterSpacing: '0.22em', color: GOLD_DEEP }}>
        {title.toUpperCase()} · ചായക്കട
      </div>
      <div style={{ fontFamily: CHAI_STORY, fontWeight: 700, fontSize: compact ? 30 : 40, lineHeight: 1.05, color: TEAK_DEEP, marginTop: 4 }}>
        {level}
      </div>
      <div style={{ width: 90, height: 3, margin: compact ? '10px auto' : '12px auto', background: `linear-gradient(90deg, transparent, ${GOLD}, transparent)` }} />
      <div style={{ fontFamily: CHAI_STORY, fontWeight: 600, fontSize: compact ? 17 : 21, lineHeight: 1.35, color: INK }}>
        {line}
      </div>
    </div>
  );
}

// ── a word over the glass ────────────────────────────────────────────────
export function EventToast({ kind, x, y, k }: { kind: CurlEventKind; x: number; y: number; k: number }) {
  const text = kind === 'pour' || kind === 'late' ? '+1 glass' : kind === 'dribble' ? 'Half lift' : kind === 'splash' ? 'Splash!' : 'All the way down';
  const good = kind === 'pour' || kind === 'late';
  return (
    <div
      key={k}
      className="absolute z-30 pointer-events-none ch-toast"
      style={{
        left: x, top: y, padding: '6px 14px', borderRadius: 999, whiteSpace: 'nowrap',
        background: good ? `linear-gradient(180deg, ${GOLD_LIGHT}, ${GOLD})` : `linear-gradient(180deg, #F0A07E, ${LATERITE})`,
        color: good ? TEAK_DEEP : KASAVU, fontFamily: CHAI_DISPLAY, fontWeight: 800, fontSize: 19,
        boxShadow: `0 8px 18px rgba(30, 14, 6, 0.35), 0 0 0 2px ${good ? rgba(KASAVU, 0.9) : rgba(KASAVU, 0.6)}`,
      }}
    >
      {text}
    </div>
  );
}

// ── the ending ───────────────────────────────────────────────────────────
/** A tall glass of pulled tea under its froth, steaming. */
export function GlassOfChai({ size = 120 }: { size?: number }) {
  return (
    <svg viewBox="0 0 100 130" width={size} height={size * 1.3} style={{ overflow: 'visible' }} aria-hidden="true">
      <defs>
        <linearGradient id="ch-tea" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={CHAI_DEEP} />
          <stop offset="0.45" stopColor={CHAI} />
          <stop offset="1" stopColor={CHAI_DEEP} />
        </linearGradient>
      </defs>
      {[0, 1, 2].map(i => (
        <ellipse key={i} className="ch-steam" cx={38 + i * 12} cy={18} rx={6} ry={9} fill="rgba(255,255,255,0.7)" style={{ ['--delay' as string]: `${i * 0.8}s`, ['--sx' as string]: `${(i - 1) * 8}px` }} />
      ))}
      <ellipse cx={50} cy={124} rx={34} ry={5} fill="rgba(30, 14, 6, 0.25)" />
      <path d="M18 30 L 82 30 L 76 122 L 24 122 Z" fill="url(#ch-tea)" />
      <path d="M18 30 L 82 30 L 80.6 48 L 19.4 48 Z" fill={FROTH} />
      {[24, 34, 46, 58, 70].map(bx => <circle key={bx} cx={bx} cy={44} r={2.4} fill="rgba(255,255,255,0.8)" />)}
      <path d="M16 28 L 84 28 L 77 124 L 23 124 Z" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth={2.4} strokeLinejoin="round" />
      {[34, 46, 58, 70].map(rx => <path key={rx} d={`M${rx * 0.92 + 4} 56 L ${rx * 0.86 + 7} 118`} stroke="rgba(255,255,255,0.22)" strokeWidth={2} />)}
      <path d="M24 36 L 28 116" stroke="rgba(255,255,255,0.6)" strokeWidth={3.4} strokeLinecap="round" />
    </svg>
  );
}

export interface EndingStat {
  label: string;
  value: string;
}

export function EndingCard({ completed, stats, line, nextLabel, compact, eyebrow, title, chip, note, art }: {
  completed: boolean; stats: EndingStat[]; line: string; nextLabel: string | null; compact: boolean;
  /** Over the title (default the practice wording). */
  eyebrow?: string;
  /** The title (default "Well poured!" or "Another morning"). */
  title?: string;
  /** A chip beside the eyebrow ("Strength score · coming soon"). */
  chip?: string | null;
  /** A line between the stats and the closing line (the typical range). */
  note?: string | null;
  /** The picture beside the words, in place of the glass of chai (Onam: Maveli). */
  art?: React.ReactNode;
}) {
  return (
    <div className="absolute inset-0 z-40 pointer-events-none flex items-center justify-center ch-veil" style={{ background: 'radial-gradient(70% 70% at 50% 50%, rgba(20, 10, 4, 0.25), rgba(20, 10, 4, 0.6))', padding: 16 }}>
      <div
        className="ch-pop"
        style={{
          ...KASAVU_CARD,
          borderRadius: 26,
          width: compact ? 'min(92vw, 620px)' : 'min(78vw, 720px)',
          padding: compact ? '18px 20px' : '28px 32px',
          display: 'flex',
          alignItems: 'center',
          gap: compact ? 16 : 26,
        }}
      >
        <div style={{ flex: '0 0 auto', position: 'relative' }}>
          <div className="ch-glow" style={{ position: 'absolute', inset: -18, borderRadius: 999, background: `radial-gradient(circle, ${rgba(GOLD_LIGHT, 0.75)}, ${rgba(GOLD_LIGHT, 0)} 70%)` }} />
          <div style={{ position: 'relative' }}>
            {art ?? <GlassOfChai size={compact ? 70 : 110} />}
          </div>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontFamily: CHAI_BODY, fontWeight: 800, fontSize: compact ? 10.5 : 12, letterSpacing: '0.2em', color: completed ? LEAF : GOLD_DEEP }}>
              {(eyebrow ?? (completed ? 'Practice done' : 'Practice not finished')).toUpperCase()}
            </span>
            {chip ? (
              <span style={{ padding: compact ? '2px 8px' : '3px 10px', borderRadius: 999, background: rgba(GOLD, 0.16), border: `1px solid ${rgba(GOLD_DEEP, 0.45)}`, color: GOLD_DEEP, fontFamily: CHAI_BODY, fontWeight: 800, fontSize: compact ? 9 : 10, letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>
                {chip}
              </span>
            ) : null}
          </div>
          <div style={{ fontFamily: CHAI_STORY, fontWeight: 700, fontSize: compact ? 26 : 36, lineHeight: 1.05, color: TEAK_DEEP, margin: '2px 0 10px' }}>
            {title ?? (completed ? 'Well poured!' : 'Another morning')}
          </div>
          {stats.length ? (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(4, stats.length)}, minmax(0, 1fr))`, gap: compact ? 6 : 10 }}>
              {stats.map(s => (
                <div key={s.label} style={{ borderRadius: 12, padding: compact ? '6px 4px' : '9px 6px', background: rgba(TEAK_DEEP, 0.06), border: `1px solid ${rgba(GOLD_DEEP, 0.3)}`, textAlign: 'center' }}>
                  <div style={{ fontFamily: CHAI_DISPLAY, fontWeight: 800, fontSize: compact ? 20 : 28, lineHeight: 1, color: INK }}>{s.value}</div>
                  <div style={{ fontFamily: CHAI_BODY, fontWeight: 700, fontSize: compact ? 9 : 10.5, letterSpacing: '0.04em', color: TEAK, marginTop: 3 }}>{s.label}</div>
                </div>
              ))}
            </div>
          ) : null}
          {note ? (
            <div style={{ fontFamily: CHAI_DISPLAY, fontWeight: 700, fontSize: compact ? 13.5 : 16, lineHeight: 1.3, color: LEAF_DEEP, marginTop: compact ? 8 : 12 }}>
              {note}
            </div>
          ) : null}
          <div style={{ fontFamily: CHAI_STORY, fontWeight: 600, fontSize: compact ? 15 : 19, lineHeight: 1.3, color: INK, marginTop: compact ? 6 : 10 }}>
            {line}
          </div>
          {nextLabel ? (
            <div style={{ marginTop: compact ? 8 : 12, fontFamily: CHAI_BODY, fontWeight: 700, fontSize: compact ? 11 : 12.5, color: GOLD_DEEP, letterSpacing: '0.05em' }}>
              {nextLabel}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

// ── the arm out of sight ─────────────────────────────────────────────────
export function LostChip() {
  return (
    <div className="absolute z-30 pointer-events-none ch-in" style={{ left: '50%', top: '38%', transform: 'translate(-50%, -50%)', padding: '12px 20px', borderRadius: 16, background: rgba(TEAK_DEEP, 0.9), color: KASAVU, fontFamily: CHAI_DISPLAY, fontWeight: 700, fontSize: 20, boxShadow: `0 0 0 1.5px ${BRASS_LIGHT}, 0 12px 26px rgba(0,0,0,0.4)`, whiteSpace: 'nowrap' }}>
      Turn so the camera can see your arm
    </div>
  );
}

// ── the phone on its side ────────────────────────────────────────────────
export function ChaiRotateNotice() {
  return (
    <div
      className="absolute inset-0 z-[60] flex flex-col items-center justify-center gap-6 px-8 text-center"
      style={{ background: `radial-gradient(120% 80% at 50% 20%, ${TEAK} 0%, ${TEAK_DEEP} 75%)` }}
      role="alert"
    >
      <div className="ch-tilt" style={{ width: 64, height: 104, borderRadius: 14, border: `3px solid ${BRASS_LIGHT}`, position: 'relative', boxShadow: `0 0 30px ${rgba(GOLD, 0.35)}` }}>
        <div style={{ position: 'absolute', left: '50%', bottom: 7, width: 14, height: 3, marginLeft: -7, borderRadius: 3, background: BRASS_LIGHT }} />
      </div>
      <div style={{ fontFamily: CHAI_DISPLAY, fontWeight: 800, fontSize: 30, color: KASAVU, lineHeight: 1.1 }}>Turn your phone on its side</div>
      <div style={{ fontFamily: CHAI_BODY, fontSize: 15, color: rgba(KASAVU, 0.8), maxWidth: 340, lineHeight: 1.5 }}>
        You sit side-on to the phone, so it stands sideways at shoulder height, about two metres away. If the screen does not turn, switch off rotation lock.
      </div>
      <div style={{ fontFamily: CHAI_DISPLAY, fontWeight: 700, fontSize: 18, color: GOLD_LIGHT }}>ചായ</div>
    </div>
  );
}


// ── between arms ─────────────────────────────────────────────────────────
/** The three things to do between arms, each drawn: the jug set down, the phone moved round, sitting with the other hand. */
function SwitchIcon({ n, size }: { n: 1 | 2 | 3; size: number }) {
  return (
    <svg viewBox="0 0 72 60" width={size} height={size * (60 / 72)} aria-hidden="true">
      {n === 1 ? (
        <g>
          {/* the jug, set down on the counter */}
          <rect x={6} y={50} width={60} height={6} rx={2} fill={TEAK} />
          <path d="M26 22 L 46 22 L 50 18 L 52 21 C 49 24 48 26 48 29 C 49 38 48 44 45 50 L 27 50 C 24 44 23 38 24 29 Z" fill={BRASS} stroke={BRASS_DEEP} strokeWidth={1.4} strokeLinejoin="round" />
          <path d="M26 22 C 16 22 16 42 26 44" stroke={BRASS_DEEP} strokeWidth={3} fill="none" strokeLinecap="round" />
          <path d="M30 26 L 31 46" stroke="rgba(255,248,220,0.75)" strokeWidth={2.4} strokeLinecap="round" />
          {/* down */}
          <path d="M60 6 L 60 30 M53 23 L 60 30 L 67 23" stroke={LEAF} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : n === 2 ? (
        <g>
          {/* the chair against the wall, the phone moving round to the other side */}
          <rect x={33} y={4} width={6} height={46} fill={rgba(TEAK_DEEP, 0.18)} />
          <path d="M30 24 L 30 52 M30 38 L 46 38 L 46 52" stroke={TEAK} strokeWidth={3.4} strokeLinecap="round" fill="none" />
          <rect x={4} y={22} width={9} height={15} rx={2} fill="none" stroke={rgba(INK, 0.35)} strokeWidth={1.6} strokeDasharray="2 2" />
          <path d="M8.5 37 L 8.5 52 M4 52 L 8.5 44 L 13 52" stroke={rgba(INK, 0.3)} strokeWidth={1.4} fill="none" />
          <rect x={59} y={22} width={9} height={15} rx={2} fill={INK} />
          <rect x={60.5} y={24} width={6} height={10} rx={1} fill="#7FB6CF" />
          <path d="M63.5 37 L 63.5 52 M59 52 L 63.5 44 L 68 52" stroke={INK} strokeWidth={1.6} fill="none" />
          <path d="M10 18 C 20 2 52 2 62 16" stroke={GOLD_DEEP} strokeWidth={2.4} fill="none" strokeDasharray="3 3" strokeLinecap="round" />
          <path d="M55 15 L 62 16 L 61 9" stroke={GOLD_DEEP} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : (
        <g>
          {/* sitting tall, the jug in the other hand, the arm hanging */}
          <path d="M18 14 L 18 52 M18 38 L 42 38 L 42 52" stroke={TEAK} strokeWidth={3.4} strokeLinecap="round" fill="none" />
          <circle cx={28} cy={10} r={6} fill={TEAK_DEEP} />
          <path d="M26 17 L 26 37" stroke={TEAK_DEEP} strokeWidth={6.5} strokeLinecap="round" />
          <path d="M26 36 L 48 36 L 48 52" stroke={TEAK_DEEP} strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M27 19 L 29 30 L 30 41" stroke={CHAI_DEEP} strokeWidth={4.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M28 42 L 40 42 L 42 40 L 43 42 C 41 44 41 46 41 47 C 41 50 40 53 39 55 L 30 55 C 29 52 28 48 28 42 Z" fill={BRASS} stroke={BRASS_DEEP} strokeWidth={1.1} strokeLinejoin="round" />
          <path d="M58 12 L 58 34 M52 28 L 58 34 L 64 28" stroke={LEAF} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />
        </g>
      )}
    </svg>
  );
}

/** The three steps between arms, naming what is held ("jug", or Level 3's "kettle"). */
function switchSteps(vessel: string): readonly { n: 1 | 2 | 3; text: string }[] {
  return [
    { n: 1, text: `Put the ${vessel} down and rest your arm` },
    { n: 2, text: 'Move your phone to your other side, the same distance away' },
    { n: 3, text: `Sit tall, the ${vessel} in your other hand, arm hanging` },
  ];
}

/**
 * Between arms: the first side is served; the three things to do before the
 * other side, and the camera check for the other arm as it runs (a ring that
 * fills over its one-second hold, and its live line).
 */
export function SwitchCard({ doneLabel, donePours, message, frac, compact, vessel = 'jug' }: {
  /** The arm just finished ("Right arm"). */
  doneLabel: string;
  donePours: number;
  /** The camera check's live line ('' before it starts). */
  message: string;
  /** 0..1 of the camera check's hold for the other arm. */
  frac: number;
  compact: boolean;
  /** What the player holds: 'jug', or 'kettle' at the Onam rush. */
  vessel?: string;
}) {
  const r = 15;
  const C = 2 * Math.PI * r;
  const holding = frac > 0;
  const icon = compact ? 46 : 64;
  return (
    <div className="absolute inset-x-0 bottom-0 z-30 pointer-events-none ch-veil" style={{ padding: `0 12px calc(${compact ? 8 : 18}px + env(safe-area-inset-bottom, 0px))`, display: 'flex', justifyContent: 'center', background: 'linear-gradient(180deg, rgba(20,10,4,0) 0%, rgba(20,10,4,0.35) 45%, rgba(20,10,4,0.6) 100%)' }}>
      <div className="ch-pop" style={{ ...KASAVU_CARD, borderRadius: 22, width: 'min(94vw, 860px)', padding: compact ? '13px 14px 12px' : '20px 24px 18px' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontFamily: CHAI_BODY, fontWeight: 800, fontSize: compact ? 10 : 11.5, letterSpacing: '0.18em', color: LEAF }}>
            TIME! · {doneLabel.toUpperCase()} · {donePours} {donePours === 1 ? 'GLASS' : 'GLASSES'}
          </span>
        </div>
        <div style={{ fontFamily: CHAI_STORY, fontWeight: 700, fontSize: compact ? 22 : 32, lineHeight: 1.05, color: TEAK_DEEP, marginTop: 2 }}>
          Now the other side of the platform
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: compact ? 8 : 12, marginTop: compact ? 8 : 14 }}>
          {switchSteps(vessel).map((st, i) => (
            <div key={st.n} className="ch-in" style={{ animationDelay: `${0.15 + i * 0.12}s`, display: 'flex', alignItems: 'center', gap: compact ? 6 : 10, padding: compact ? '6px 8px' : '10px 12px', borderRadius: 14, background: rgba(TEAK_DEEP, 0.05), border: `1px solid ${rgba(GOLD_DEEP, 0.28)}` }}>
              <div style={{ position: 'relative', flex: '0 0 auto' }}>
                <SwitchIcon n={st.n} size={icon} />
                <span style={{ position: 'absolute', left: -4, top: -4, width: compact ? 17 : 21, height: compact ? 17 : 21, borderRadius: 999, background: `radial-gradient(circle at 35% 30%, ${GOLD_LIGHT}, ${GOLD})`, color: TEAK_DEEP, fontFamily: CHAI_DISPLAY, fontWeight: 800, fontSize: compact ? 11 : 13, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 0 1.5px ${KASAVU}` }}>
                  {st.n}
                </span>
              </div>
              <div style={{ fontFamily: CHAI_DISPLAY, fontWeight: 700, fontSize: compact ? 12.5 : 16, lineHeight: 1.18, color: INK }}>{st.text}</div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: compact ? 8 : 12, marginTop: compact ? 8 : 14 }}>
          <svg viewBox="0 0 40 40" width={compact ? 30 : 38} height={compact ? 30 : 38} aria-hidden="true" style={{ flex: '0 0 auto' }}>
            <circle cx={20} cy={20} r={r} fill="none" stroke={rgba(TEAK_DEEP, 0.15)} strokeWidth={4.5} />
            <g className={holding ? undefined : "ch-spin"}>
              <circle cx={20} cy={20} r={r} fill="none" stroke={holding ? LEAF : GOLD} strokeWidth={4.5} strokeLinecap="round"
              strokeDasharray={`${(C * (holding ? frac : 0.22)).toFixed(1)} ${C.toFixed(1)}`} transform="rotate(-90 20 20)"
                style={{ transition: 'stroke-dasharray 0.15s linear' }} />
            </g>
            <path d="M14 16 L 14 25 L 20 21 Z M22 15 L 27 15 L 27 25 L 22 25 Z" fill={holding ? LEAF : rgba(TEAK_DEEP, 0.45)} />
          </svg>
          <div style={{ fontFamily: CHAI_DISPLAY, fontWeight: 700, fontSize: compact ? 13.5 : 18, lineHeight: 1.2, color: holding ? LEAF_DEEP : TEAK }}>
            {holding ? 'Hold still… the camera has your other arm' : message || 'The camera is looking for your other arm'}
          </div>
        </div>
      </div>
    </div>
  );
}
