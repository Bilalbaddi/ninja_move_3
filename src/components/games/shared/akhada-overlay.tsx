'use client';

/**
 * akhada-overlay.tsx — what the player reads during a Push-up Test level, in
 * the look of the akhada: khadi cotton cards edged with the stripes of a
 * pheta, red earth, saffron, Teko numerals, Devanagari on the signboard.
 *
 *   AkhadaChrome    scoped styles: restyles the shell's pause and exit buttons
 *                   ONLY while a Push-up layer is mounted, and the keyframes.
 *   TitlePlate      top left beside the pause button: दंड, the story, the
 *                   level, the chip.
 *   GuideCard       Ustad speaking: his portrait, where we are, the one line;
 *                   the hands-on-the-wall hold before the count, the rest that
 *                   ends the set, and (while he shows it) a drawing of the dand.
 *   WallPushDiagram a figure side-on at a wall, bending to a right angle.
 *   CountBurst      the big count before the set (3, 2, 1, Dand!).
 *   StoryCaption    the story moment, once, as the akhada appears.
 *   EventToast      "Dand!", "Lower", "Body straight" by the hands.
 *   EndingCard      the dhol and what was done, or why not.
 *   RankRibbon      Level 3: the title the player has earned in the akhada,
 *                   unfurled for a moment as it is reached.
 *   AkhadaRotateNotice  the phone must stand on its side.
 *
 * Everything shown is the engine's own state; nothing here counts anything.
 * Text is large: the player reads it from more than two metres away.
 */

import React from 'react';
import type { DandEventKind, HudTone, PuStage } from '@/lib/push-up/pu-round';
import { AKHADA_BODY, AKHADA_DEVANAGARI, AKHADA_DISPLAY, AKHADA_STORY } from './akhada-fonts';
import { Dhol, UstadPortrait } from './akhada-cast';
import { FullPushDiagram, KneePushDiagram } from './akhada-mat';
import {
  EARTH, EARTH_DEEP, GOOD, INK, KHADI, KHADI_SHADE, MARIGOLD, MARIGOLD_LIGHT, MAROON, MAROON_DEEP, MUD, SAFFRON, SAFFRON_DEEP,
  SAFFRON_LIGHT, TEAK, TEAK_DEEP, TURMERIC, WARN, rgba,
} from './akhada-palette';

/** The attribute the layer root carries, so the chrome styles can scope to it. */
export const AKHADA_LAYER_ATTR = 'data-akhada-layer';

/** The khadi card: cream cotton with a pheta's saffron and maroon stripes near the top and bottom edges. */
export const KHADI_CARD: React.CSSProperties = {
  background: [
    `linear-gradient(180deg, transparent 0 6px, ${SAFFRON} 6px 10px, transparent 10px 12px, ${MAROON} 12px 14px, transparent 14px)`,
    `linear-gradient(0deg, transparent 0 6px, ${SAFFRON} 6px 10px, transparent 10px 12px, ${MAROON} 12px 14px, transparent 14px)`,
    'radial-gradient(120% 140% at 10% 0%, rgba(255,255,255,0.55), rgba(255,255,255,0) 55%)',
    `linear-gradient(172deg, ${KHADI} 0%, ${KHADI_SHADE} 100%)`,
  ].join(', '),
  borderRadius: 18,
  boxShadow: `0 18px 40px rgba(30, 10, 4, 0.45), 0 0 0 1.5px ${rgba(SAFFRON_DEEP, 0.5)}, inset 0 1px 0 rgba(255,255,255,0.7)`,
  color: INK,
};

export const AKHADA_OVERLAY_CSS = `
.iso:has([${AKHADA_LAYER_ATTR}]) [data-testid="pause-button"] {
  width: 52px !important; height: 52px !important;
  left: 16px !important; top: calc(16px + env(safe-area-inset-top, 0px)) !important;
  border-radius: 999px !important;
  background: radial-gradient(circle at 35% 30%, ${rgba(EARTH, 0.98)}, ${rgba(EARTH_DEEP, 0.98)}) !important;
  border: 2px solid ${SAFFRON_LIGHT} !important;
  color: ${KHADI} !important;
  box-shadow: 0 0 0 3px ${rgba(MAROON_DEEP, 0.6)}, 0 10px 24px rgba(30, 10, 4, 0.5), inset 0 1px 0 rgba(255, 220, 190, 0.4) !important;
}
.iso:has([${AKHADA_LAYER_ATTR}]) [data-testid="pause-button"] svg { width: 20px; height: 20px; }
.iso:has([${AKHADA_LAYER_ATTR}]) button.absolute[aria-label="Exit"] {
  width: 42px !important; height: 42px !important;
  top: calc(20px + env(safe-area-inset-top, 0px)) !important; right: 16px !important;
  background: radial-gradient(circle at 35% 30%, ${rgba(EARTH, 0.95)}, ${rgba(EARTH_DEEP, 0.95)}) !important;
  border: 1.5px solid ${SAFFRON_LIGHT} !important;
  color: ${KHADI} !important;
  box-shadow: 0 0 0 2px ${rgba(MAROON_DEEP, 0.55)}, 0 8px 20px rgba(30, 10, 4, 0.45) !important;
}
@keyframes ak-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
@keyframes ak-pop { 0% { opacity: 0; transform: scale(0.7); } 55% { opacity: 1; transform: scale(1.06); } 100% { opacity: 1; transform: scale(1); } }
@keyframes ak-num { 0% { opacity: 0; transform: scale(2.2); } 30% { opacity: 1; transform: scale(0.92); } 55% { transform: scale(1.04); } 100% { opacity: 1; transform: scale(1); } }
@keyframes ak-caption { 0% { opacity: 0; transform: translate(-50%, 18px) scale(0.98); } 12% { opacity: 1; transform: translate(-50%, 0) scale(1); } 86% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -8px); } }
@keyframes ak-toast { 0% { opacity: 0; transform: translate(-50%, 6px) scale(0.8); } 18% { opacity: 1; transform: translate(-50%, -6px) scale(1.08); } 70% { opacity: 1; transform: translate(-50%, -26px) scale(1); } 100% { opacity: 0; transform: translate(-50%, -44px) scale(0.96); } }
@keyframes ak-shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-4px); } 50% { transform: translateX(4px); } 75% { transform: translateX(-2px); } }
@keyframes ak-tilt { 0%, 100% { transform: rotate(-90deg); } 50% { transform: rotate(0deg); } }
@keyframes ak-glow { 0%, 100% { opacity: 0.7; } 50% { opacity: 1; } }
@keyframes ak-veil { from { opacity: 0; } to { opacity: 1; } }
@keyframes ak-dand-body { 0%, 16% { transform: rotate(0deg); } 48%, 58% { transform: rotate(14deg); } 90%, 100% { transform: rotate(0deg); } }
@keyframes ak-dand-fore { 0%, 16% { transform: rotate(0deg); } 48%, 58% { transform: rotate(-62deg); } 90%, 100% { transform: rotate(0deg); } }
@keyframes ak-dand-upper { 0%, 16% { transform: rotate(0deg); } 48%, 58% { transform: rotate(48deg); } 90%, 100% { transform: rotate(0deg); } }
@keyframes ak-petal { 0% { transform: translate(0, -10vh) rotate(0deg); opacity: 0; } 10% { opacity: 1; } 100% { transform: translate(var(--dx, 20px), 110vh) rotate(var(--r, 400deg)); opacity: 0.9; } }
@keyframes ak-flash { 0% { opacity: 0.55; } 100% { opacity: 0; } }
@keyframes ak-ribbon { 0% { opacity: 0; transform: translate(-50%, -50%) scale(0.4, 0.2); } 14% { opacity: 1; transform: translate(-50%, -50%) scale(1.08, 1.08); } 22% { transform: translate(-50%, -50%) scale(1, 1); } 82% { opacity: 1; transform: translate(-50%, -50%) scale(1, 1); } 100% { opacity: 0; transform: translate(-50%, -62%) scale(0.96, 0.96); } }
@keyframes ak-shine { 0% { transform: translateX(-120%) skewX(-20deg); } 100% { transform: translateX(220%) skewX(-20deg); } }
@keyframes ak-chip { 0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(255, 179, 92, 0.9); } 40% { transform: scale(1.14); box-shadow: 0 0 0 8px rgba(255, 179, 92, 0); } 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(255, 179, 92, 0); } }
.ak-in { animation: ak-in 0.5s cubic-bezier(.2,.8,.3,1) both; }
.ak-pop { animation: ak-pop 0.6s cubic-bezier(.2,.8,.3,1.1) both; }
.ak-num { animation: ak-num 0.55s cubic-bezier(.2,.8,.3,1.1) both; }
.ak-caption { animation: ak-caption 4.6s ease-in-out both; }
.ak-toast { animation: ak-toast 1.5s ease-out both; }
.ak-shake { animation: ak-shake 0.5s ease-in-out both; }
.ak-tilt { animation: ak-tilt 2.4s ease-in-out infinite; }
.ak-glow { animation: ak-glow 2s ease-in-out infinite; }
.ak-veil { animation: ak-veil 0.8s ease-out both; }
.ak-petal { animation: ak-petal var(--t, 5s) linear var(--d, 0s) infinite; }
.ak-flash { animation: ak-flash 0.6s ease-out both; }
.ak-ribbon { animation: ak-ribbon 2.4s cubic-bezier(.2,.8,.3,1.1) both; }
.ak-shine { animation: ak-shine 1.4s ease-in-out 0.3s both; }
.ak-chip { animation: ak-chip 0.9s ease-out both; }
.ak-dand-body { transform-box: view-box; transform-origin: 18px 92px; animation: ak-dand-body 2.8s ease-in-out infinite; }
.ak-dand-upper { transform-box: view-box; transform-origin: 58px 36px; animation: ak-dand-upper 2.8s ease-in-out infinite; }
.ak-dand-fore { transform-box: view-box; transform-origin: 82px 40px; animation: ak-dand-fore 2.8s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .ak-in, .ak-pop, .ak-num, .ak-caption, .ak-toast, .ak-shake, .ak-tilt, .ak-glow, .ak-veil, .ak-petal, .ak-flash, .ak-ribbon, .ak-shine, .ak-chip, .ak-dand-body, .ak-dand-upper, .ak-dand-fore { animation-duration: 0.01s !important; animation-iteration-count: 1 !important; }
}
`;

export function AkhadaChrome() {
  return <style>{AKHADA_OVERLAY_CSS}</style>;
}

// ── the title plate ──────────────────────────────────────────────────────
export function TitlePlate({ levelNumber, levelName, compact, chip, chipPop = false }: {
  levelNumber: number; levelName: string; compact: boolean; chip?: string | null;
  /** The chip is a title earned (Level 3): gold, and it pops each time it changes. */
  chipPop?: boolean;
}) {
  return (
    <div
      className="absolute z-20 pointer-events-none ak-in"
      style={{
        left: 80,
        top: 'calc(14px + env(safe-area-inset-top, 0px))',
        ...KHADI_CARD,
        borderRadius: 14,
        padding: compact ? '10px 14px 10px 10px' : '13px 18px 13px 13px',
        display: 'flex',
        alignItems: 'center',
        gap: compact ? 10 : 14,
        maxWidth: 'min(54vw, 560px)',
      }}
    >
      <div
        style={{
          width: compact ? 42 : 54, height: compact ? 42 : 54, borderRadius: 999, flex: '0 0 auto',
          background: `radial-gradient(circle at 35% 30%, ${EARTH} 0%, ${EARTH_DEEP} 100%)`,
          border: `2px solid ${SAFFRON_LIGHT}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: MARIGOLD_LIGHT, fontFamily: AKHADA_DEVANAGARI, fontSize: compact ? 15 : 19, lineHeight: 1, paddingTop: 3,
          boxShadow: `inset 0 -3px 6px ${rgba(MAROON_DEEP, 0.5)}`,
        }}
      >
        दंड
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontFamily: AKHADA_BODY, fontWeight: 800, fontSize: compact ? 10 : 11, letterSpacing: '0.16em', color: SAFFRON_DEEP, textTransform: 'uppercase' }}>
          The Akhada · Level {levelNumber}
        </div>
        <div style={{ fontFamily: AKHADA_DISPLAY, fontWeight: 600, fontSize: compact ? 22 : 28, lineHeight: 1, color: TEAK_DEEP, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 3 }}>
          {levelName}
        </div>
      </div>
      {chip ? (
        <div key={chip} className={chipPop ? 'ak-chip' : undefined} style={{ flex: '0 0 auto', padding: compact ? '3px 8px' : '4px 10px', borderRadius: 999, background: chipPop ? `linear-gradient(180deg, ${MARIGOLD_LIGHT}, ${SAFFRON})` : rgba(EARTH, 0.1), border: `1.5px solid ${chipPop ? SAFFRON_DEEP : rgba(EARTH, 0.45)}`, color: chipPop ? MAROON_DEEP : EARTH_DEEP, fontFamily: AKHADA_BODY, fontWeight: 800, fontSize: compact ? 9 : 10, letterSpacing: '0.14em', whiteSpace: 'nowrap' }}>
          {chip}
        </div>
      ) : null}
    </div>
  );
}

// ── the dand, drawn ──────────────────────────────────────────────────────
/** A figure side-on at a wall, the body one straight line, the elbows bending to a right angle and back. */
export function WallPushDiagram({ size = 110 }: { size?: number }) {
  return (
    <svg viewBox="0 0 120 100" width={size} height={size * (100 / 120)} aria-hidden="true">
      {/* the wall and the floor */}
      <rect x={100} y={4} width={14} height={92} rx={2} fill={MUD} />
      <path d="M100 10 L 114 10 M100 30 L 114 30 M100 50 L 114 50 M100 70 L 114 70" stroke={rgba(INK, 0.15)} strokeWidth={1.4} />
      <path d="M6 94 L 114 94" stroke={TEAK} strokeWidth={3} strokeLinecap="round" />
      <g className="ak-dand-body">
        {/* the body: one straight plank from heel to head */}
        <path d="M18 92 L 54 32" stroke={TEAK_DEEP} strokeWidth={8} strokeLinecap="round" />
        <circle cx={60} cy={22} r={8} fill={TEAK_DEEP} />
        <path d="M18 92 L 54 32" stroke={TURMERIC} strokeWidth={1.6} strokeDasharray="3 4" strokeLinecap="round" opacity={0.9} />
        {/* the arm: upper arm and forearm to the hand on the wall */}
        <g className="ak-dand-upper">
          <path d="M56 36 L 82 40" stroke={SAFFRON_DEEP} strokeWidth={6} strokeLinecap="round" />
          <g className="ak-dand-fore">
            <path d="M82 40 L 99 38" stroke={SAFFRON} strokeWidth={5.5} strokeLinecap="round" />
            <circle cx={82} cy={40} r={3.4} fill={MARIGOLD_LIGHT} stroke={SAFFRON_DEEP} strokeWidth={1} />
          </g>
        </g>
      </g>
      {/* the right angle to reach */}
      <path d="M86 70 L 86 82 L 98 82" stroke={GOOD} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <text x={70} y={80} textAnchor="middle" fontFamily={AKHADA_DISPLAY} fontWeight={600} fontSize={13} fill={GOOD}>90°</text>
    </svg>
  );
}

// ── Ustad speaking ───────────────────────────────────────────────────────
export function GuideCard({ eyebrow, message, tone, stage, readyFrac, restFrac, restLeft, width, compact, side, diagram = 'wall' }: {
  eyebrow: string; message: string; tone: HudTone; stage: PuStage; readyFrac: number; restFrac: number; restLeft: number;
  width: number; compact: boolean; side: 'left' | 'right'; diagram?: 'wall' | 'knee' | 'full';
}) {
  const accent = tone === 'warn' ? WARN : tone === 'good' ? GOOD : SAFFRON_DEEP;
  const showing = stage === 'show';
  const resting = stage === 'set' && restFrac > 0;
  const portrait = compact ? 46 : 72;
  return (
    <div
      key={`${eyebrow}|${message}`}
      className={`absolute z-20 pointer-events-none ${tone === 'warn' ? 'ak-shake' : 'ak-in'}`}
      style={{
        [side]: compact ? 10 : 20,
        bottom: `calc(${compact ? 10 : 18}px + env(safe-area-inset-bottom, 0px))`,
        width,
        ...KHADI_CARD,
        padding: compact ? '15px 12px 15px 10px' : '21px 20px 21px 16px',
        display: 'flex',
        alignItems: 'center',
        gap: compact ? 10 : 14,
        borderLeft: `6px solid ${accent}`,
      } as React.CSSProperties}
    >
      <div style={{ width: portrait, height: portrait, borderRadius: 999, overflow: 'hidden', flex: '0 0 auto', border: `3px solid ${SAFFRON}`, boxShadow: `0 0 0 2px ${rgba(MAROON, 0.4)}`, background: 'radial-gradient(circle at 50% 30%, #F8D9B0, #D99A6A)' }}>
        <UstadPortrait style={{ width: '100%', height: '100%' }} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: AKHADA_BODY, fontWeight: 800, fontSize: compact ? 10 : 11.5, letterSpacing: '0.16em', color: accent, textTransform: 'uppercase' }}>
          {resting ? `Resting · the set ends in ${restLeft}` : eyebrow}
        </div>
        <div style={{ fontFamily: AKHADA_STORY, fontWeight: 700, fontSize: compact ? 17 : 23, lineHeight: 1.15, color: INK, marginTop: 2 }}>
          {message}
        </div>
        {stage === 'ready' || resting ? (
          <div style={{ marginTop: 8, height: 7, borderRadius: 99, background: rgba(TEAK_DEEP, 0.12), overflow: 'hidden' }}>
            <div style={{
              width: `${Math.round((resting ? 1 - restFrac : readyFrac) * 100)}%`, height: '100%', borderRadius: 99,
              background: resting ? `linear-gradient(90deg, ${WARN}, ${SAFFRON})` : `linear-gradient(90deg, ${SAFFRON}, ${GOOD})`,
              transition: 'width 0.15s linear',
            }} />
          </div>
        ) : null}
      </div>
      {showing ? (
        <div className="ak-pop" style={{ flex: '0 0 auto' }}>
          {diagram === 'full' ? <FullPushDiagram size={compact ? 76 : 120} />
            : diagram === 'knee' ? <KneePushDiagram size={compact ? 76 : 120} /> : <WallPushDiagram size={compact ? 76 : 120} />}
        </div>
      ) : null}
    </div>
  );
}

// ── the count before the set ─────────────────────────────────────────────
export function CountBurst({ text, x, y, size }: { text: string; x: number; y: number; size: number }) {
  const short = text.length <= 2;
  return (
    <div className="absolute z-30 pointer-events-none" style={{ left: x, top: y, transform: 'translate(-50%, -50%)' }}>
      <div key={text} className="ak-num" style={{
        fontFamily: AKHADA_DISPLAY, fontWeight: 700, fontSize: short ? size : size * 0.62, lineHeight: 0.9, color: KHADI,
        textShadow: `0 4px 0 ${MAROON_DEEP}, 0 10px 30px rgba(0,0,0,0.55), 0 0 40px ${rgba(SAFFRON, 0.6)}`, whiteSpace: 'nowrap',
        WebkitTextStroke: `2px ${rgba(MAROON, 0.7)}`,
      }}>
        {text}
      </div>
    </div>
  );
}

// ── the story moment ─────────────────────────────────────────────────────
export function StoryCaption({ title, level, line, compact }: { title: string; level: string; line: string; compact: boolean }) {
  return (
    <div
      className="absolute z-30 pointer-events-none ak-caption"
      style={{
        left: '50%',
        bottom: compact ? '10%' : '13%',
        width: compact ? 'min(86vw, 540px)' : 'min(70vw, 660px)',
        ...KHADI_CARD,
        borderRadius: 22,
        padding: compact ? '22px 22px' : '28px 34px',
        textAlign: 'center',
      }}
    >
      <div style={{ fontFamily: AKHADA_BODY, fontWeight: 800, fontSize: compact ? 10.5 : 12, letterSpacing: '0.22em', color: SAFFRON_DEEP }}>
        {title.toUpperCase()} · <span style={{ fontFamily: AKHADA_DEVANAGARI, letterSpacing: 0, fontWeight: 400, fontSize: compact ? 13 : 15 }}>आखाडा</span>
      </div>
      <div style={{ fontFamily: AKHADA_DISPLAY, fontWeight: 600, fontSize: compact ? 36 : 50, lineHeight: 0.95, color: TEAK_DEEP, marginTop: 6 }}>
        {level}
      </div>
      <div style={{ width: 90, height: 3, margin: compact ? '10px auto' : '12px auto', background: `linear-gradient(90deg, transparent, ${SAFFRON}, transparent)` }} />
      <div style={{ fontFamily: AKHADA_STORY, fontWeight: 600, fontSize: compact ? 18 : 22, lineHeight: 1.35, color: INK }}>
        {line}
      </div>
    </div>
  );
}

// ── a word by the hands ──────────────────────────────────────────────────
export function EventToast({ kind, x, y, k, n, floor = false }: { kind: DandEventKind; x: number; y: number; k: number; n: number; floor?: boolean }) {
  const text = kind === 'dand' ? `Dand ${n}!` : kind === 'shallow' ? 'Lower — a right angle' : kind === 'bent' ? (floor ? 'Body line broken' : 'Body straight!') : floor ? 'All the way up' : 'Arms all the way';
  const good = kind === 'dand';
  return (
    <div
      key={k}
      className="absolute z-30 pointer-events-none ak-toast"
      style={{
        left: x, top: y, padding: '7px 16px 5px', borderRadius: 999, whiteSpace: 'nowrap',
        background: good ? `linear-gradient(180deg, ${MARIGOLD_LIGHT}, ${MARIGOLD})` : `linear-gradient(180deg, #F0A07E, ${WARN})`,
        color: good ? MAROON_DEEP : KHADI, fontFamily: AKHADA_DISPLAY, fontWeight: 600, fontSize: 26, lineHeight: 1,
        boxShadow: `0 8px 18px rgba(30, 10, 4, 0.4), 0 0 0 2px ${rgba(KHADI, 0.85)}`,
      }}
    >
      {text}
    </div>
  );
}

// ── the ending ───────────────────────────────────────────────────────────
export interface EndingStat {
  label: string;
  value: string;
}

/** Marigold petals falling over everything, for a finished set. */
export function PetalFall({ n = 26 }: { n?: number }) {
  return (
    <div className="absolute inset-0 z-[35] pointer-events-none overflow-hidden" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const left = (i * 37) % 100;
        return (
          <div key={i} className="ak-petal" style={{
            position: 'absolute', left: `${left}%`, top: 0, width: 10 + (i % 3) * 4, height: 7 + (i % 3) * 2, borderRadius: '50% 50% 50% 0',
            background: i % 3 === 0 ? MARIGOLD : i % 3 === 1 ? MARIGOLD_LIGHT : SAFFRON,
            ['--t' as string]: `${4 + (i % 5) * 0.8}s`, ['--d' as string]: `${(i % 9) * 0.35}s`, ['--dx' as string]: `${((i % 7) - 3) * 18}px`, ['--r' as string]: `${300 + (i % 4) * 120}deg`,
          } as React.CSSProperties} />
        );
      })}
    </div>
  );
}

export function EndingCard({ completed, stats, line, nextLabel, compact, eyebrow, title, chip, note, count }: {
  completed: boolean; stats: EndingStat[]; line: string; nextLabel: string | null; compact: boolean;
  eyebrow: string; title: string; chip?: string | null; note?: string | null; count: number;
}) {
  return (
    <div className="absolute inset-0 z-40 pointer-events-none flex items-center justify-center ak-veil" style={{ background: 'radial-gradient(70% 70% at 50% 50%, rgba(20, 8, 4, 0.3), rgba(20, 8, 4, 0.66))', padding: 16 }}>
      <div
        className="ak-pop"
        style={{
          ...KHADI_CARD,
          borderRadius: 26,
          width: compact ? 'min(92vw, 640px)' : 'min(78vw, 740px)',
          padding: compact ? '20px 20px' : '30px 34px',
          display: 'flex',
          alignItems: 'center',
          gap: compact ? 16 : 26,
        }}
      >
        <div style={{ flex: '0 0 auto', position: 'relative', width: compact ? 104 : 150, height: compact ? 114 : 165 }}>
          <div className="ak-glow" style={{ position: 'absolute', inset: -18, borderRadius: 999, background: `radial-gradient(circle, ${rgba(MARIGOLD_LIGHT, 0.7)}, ${rgba(MARIGOLD_LIGHT, 0)} 70%)` }} />
          <div style={{ position: 'relative', width: '100%', height: '100%' }}>
            <Dhol count={count} beat={0} dim={!completed} />
          </div>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontFamily: AKHADA_BODY, fontWeight: 800, fontSize: compact ? 10.5 : 12, letterSpacing: '0.2em', color: completed ? GOOD : SAFFRON_DEEP }}>
              {eyebrow.toUpperCase()}
            </span>
            {chip ? (
              <span style={{ padding: compact ? '2px 8px' : '3px 10px', borderRadius: 999, background: rgba(SAFFRON, 0.14), border: `1px solid ${rgba(SAFFRON_DEEP, 0.45)}`, color: SAFFRON_DEEP, fontFamily: AKHADA_BODY, fontWeight: 800, fontSize: compact ? 9 : 10, letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>
                {chip}
              </span>
            ) : null}
          </div>
          <div style={{ fontFamily: AKHADA_DISPLAY, fontWeight: 600, fontSize: compact ? 34 : 46, lineHeight: 0.95, color: TEAK_DEEP, margin: '4px 0 10px' }}>
            {title}
          </div>
          {stats.length ? (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(4, stats.length)}, minmax(0, 1fr))`, gap: compact ? 6 : 10 }}>
              {stats.map(s => (
                <div key={s.label} style={{ borderRadius: 12, padding: compact ? '6px 4px 5px' : '9px 6px 7px', background: rgba(EARTH_DEEP, 0.06), border: `1px solid ${rgba(SAFFRON_DEEP, 0.3)}`, textAlign: 'center' }}>
                  <div style={{ fontFamily: AKHADA_DISPLAY, fontWeight: 600, fontSize: compact ? 26 : 36, lineHeight: 0.9, color: INK }}>{s.value}</div>
                  <div style={{ fontFamily: AKHADA_BODY, fontWeight: 700, fontSize: compact ? 9 : 10.5, letterSpacing: '0.04em', color: TEAK, marginTop: 3 }}>{s.label}</div>
                </div>
              ))}
            </div>
          ) : null}
          {note ? (
            <div style={{ fontFamily: AKHADA_STORY, fontWeight: 700, fontSize: compact ? 15 : 18, lineHeight: 1.25, color: GOOD, marginTop: compact ? 8 : 12 }}>
              {note}
            </div>
          ) : null}
          <div style={{ fontFamily: AKHADA_STORY, fontWeight: 600, fontSize: compact ? 16 : 20, lineHeight: 1.3, color: INK, marginTop: compact ? 6 : 10 }}>
            {line}
          </div>
          {nextLabel ? (
            <div style={{ marginTop: compact ? 8 : 12, fontFamily: AKHADA_BODY, fontWeight: 700, fontSize: compact ? 11 : 12.5, color: SAFFRON_DEEP, letterSpacing: '0.05em' }}>
              {nextLabel}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

// ── a title earned (Level 3) ─────────────────────────────────────────────
/** Two crossed wrestler's gadas, the akhada's emblem, in a 40 × 40 box. */
function CrossedGadas({ size = 40 }: { size?: number }) {
  const gada = (rot: number) => (
    <g transform={`rotate(${rot} 20 20)`}>
      <path d="M20 37 L 20 12" stroke={TEAK_DEEP} strokeWidth={3} strokeLinecap="round" />
      <ellipse cx={20} cy={9} rx={7} ry={8} fill={SAFFRON} stroke={MAROON_DEEP} strokeWidth={1.4} />
      <path d="M14 8 Q 20 4 26 8" stroke={MARIGOLD_LIGHT} strokeWidth={1.6} fill="none" />
      <circle cx={20} cy={1.5} r={1.8} fill={MARIGOLD_LIGHT} />
    </g>
  );
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" style={{ overflow: 'visible' }}>
      {gada(-32)}
      {gada(32)}
    </svg>
  );
}

/**
 * The title the player has earned, unfurled over the akhada for a moment as
 * it is reached: a saffron ribbon with folded ends, crossed gadas, the title.
 */
export function RankRibbon({ title, line, x, y, compact }: { title: string; line: string; x: number; y: number; compact: boolean }) {
  return (
    <div key={title} className="absolute z-30 pointer-events-none ak-ribbon" style={{ left: x, top: y }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: compact ? 8 : 12 }}>
        {/* the folded ribbon ends */}
        <div style={{ position: 'absolute', left: compact ? -18 : -26, top: compact ? 12 : 16, width: compact ? 34 : 46, height: compact ? 36 : 46, background: SAFFRON_DEEP, clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 100%, 34% 50%)', zIndex: -1 }} />
        <div style={{ position: 'absolute', right: compact ? -18 : -26, top: compact ? 12 : 16, width: compact ? 34 : 46, height: compact ? 36 : 46, background: SAFFRON_DEEP, clipPath: 'polygon(0 0, 100% 0, 66% 50%, 100% 100%, 0 100%)', zIndex: -1 }} />
        <div style={{
          position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', gap: compact ? 8 : 12,
          padding: compact ? '8px 18px 6px 12px' : '10px 26px 8px 16px', borderRadius: 12,
          background: `linear-gradient(180deg, ${MARIGOLD_LIGHT} 0%, ${SAFFRON} 55%, ${SAFFRON_DEEP} 100%)`,
          boxShadow: `0 14px 30px rgba(30, 10, 4, 0.45), 0 0 0 2px ${rgba(KHADI, 0.9)}, inset 0 1px 0 rgba(255, 240, 200, 0.8)`,
        }}>
          <CrossedGadas size={compact ? 32 : 44} />
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontFamily: AKHADA_BODY, fontWeight: 800, fontSize: compact ? 9.5 : 11, letterSpacing: '0.2em', color: MAROON_DEEP, opacity: 0.85 }}>
              {line.toUpperCase()}
            </div>
            <div style={{ fontFamily: AKHADA_DISPLAY, fontWeight: 700, fontSize: compact ? 30 : 42, lineHeight: 0.92, color: KHADI, textShadow: `0 2px 0 ${MAROON_DEEP}`, whiteSpace: 'nowrap' }}>
              {title}
            </div>
          </div>
          <div className="ak-shine" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '35%', background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,250,230,0.65), rgba(255,255,255,0))' }} />
        </div>
      </div>
    </div>
  );
}

// ── the player out of sight ──────────────────────────────────────────────
export function LostChip() {
  return (
    <div className="absolute z-30 pointer-events-none ak-in" style={{ left: '50%', top: '36%', transform: 'translate(-50%, -50%)', padding: '12px 22px 10px', borderRadius: 16, background: rgba(EARTH_DEEP, 0.92), color: KHADI, fontFamily: AKHADA_DISPLAY, fontWeight: 600, fontSize: 26, lineHeight: 1, boxShadow: `0 0 0 1.5px ${SAFFRON_LIGHT}, 0 12px 26px rgba(0,0,0,0.45)`, whiteSpace: 'nowrap' }}>
      Stay side-on, so the camera can see you
    </div>
  );
}

// ── the phone on its side ────────────────────────────────────────────────
const ROTATE_WALL = 'The camera sees you from the side as you push against the wall, so the phone stands sideways, about two and a half metres away. If the screen does not turn, switch off rotation lock.';

export function AkhadaRotateNotice({ text = ROTATE_WALL }: { text?: string }) {
  return (
    <div
      className="absolute inset-0 z-[60] flex flex-col items-center justify-center gap-6 px-8 text-center"
      style={{ background: `radial-gradient(120% 80% at 50% 20%, ${EARTH} 0%, ${MAROON_DEEP} 75%)` }}
      role="alert"
    >
      <div className="ak-tilt" style={{ width: 64, height: 104, borderRadius: 14, border: `3px solid ${SAFFRON_LIGHT}`, position: 'relative', boxShadow: `0 0 30px ${rgba(SAFFRON, 0.4)}` }}>
        <div style={{ position: 'absolute', left: '50%', bottom: 7, width: 14, height: 3, marginLeft: -7, borderRadius: 3, background: SAFFRON_LIGHT }} />
      </div>
      <div style={{ fontFamily: AKHADA_DISPLAY, fontWeight: 600, fontSize: 40, color: KHADI, lineHeight: 1 }}>Turn your phone on its side</div>
      <div style={{ fontFamily: AKHADA_BODY, fontSize: 15, color: rgba(KHADI, 0.85), maxWidth: 360, lineHeight: 1.5 }}>
        {text}
      </div>
      <div style={{ fontFamily: AKHADA_DEVANAGARI, fontSize: 22, color: MARIGOLD_LIGHT }}>आखाडा</div>
    </div>
  );
}

