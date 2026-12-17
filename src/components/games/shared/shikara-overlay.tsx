'use client';

/**
 * shikara-overlay.tsx — the Shikara on Dal Lake game layer's HUD, for every
 * level.
 *
 * Every piece belongs to the lake, painted like Kashmiri papier-mâché: dark
 * lacquer with gold borders and small painted flowers.
 *
 *   LakePlate       top left beside the pause button: شکارا · Shikara on Dal
 *                   Lake, the level, and a lotus bud per stroke in three
 *                   stretches (gold when steady, pale gold when it swayed,
 *                   coral when the trunk tipped, a ring when missed).
 *   BowTally        top right under the exit button: the flower baskets in the
 *                   boat, and a kingfisher for each steady stretch.
 *   ShikaraCueCard  the one message: for a called stroke, a big arrow and the
 *                   side to paddle on. Speaks tier 1 through the shared message
 *                   voice (the engine speaks everything else).
 *   RestCard        between stretches: rest, breathe, a ring filling slowly.
 *   FeetGauge       Level 2, under the tally: a pair of Kashmiri juttis riding
 *                   above the water in the boat, lifted as high as the camera
 *                   reads the player's ankles, a gold line at a hand's width;
 *                   gold when both feet are up, coral when one is down.
 *   SitGauge        Level 3, under the tally: a little boatman, side on, whose
 *                   hips sink as low as the camera reads the player's, a gold
 *                   line at knee height; gold when the sit is low, amber when
 *                   the hips ride high, coral (never alarm red) when standing.
 *   ShikaraChrome   scoped styles: restyles the shell's pause and exit buttons
 *                   ONLY while a Shikara layer is mounted.
 *
 * The player sits in the middle of the screen and the lake fills its foot, so
 * nothing here sits low or in the middle. Everything shown is the engine's
 * own state; nothing here counts anything. No clock is ever shown.
 */
import React from 'react';
import { useMessageVoice } from '@/components/games/shared/game-message-slot';
import type { GameMessage } from '@/lib/game/game-message';
import { shikaraMessage, type FeetState, type ShikaraHudState, type SitState } from '@/lib/shikara/shikara-hud';
import {
  CORAL, CREAM, FRINGE_GOLD, INK, KINGFISHER_BLUE, KINGFISHER_ORANGE, MARIGOLD, PAPIER_TEAL, PAPIER_TEAL_DEEP, ROSE, STEADY_GOLD, shikaraRgba,
} from '@/lib/shikara/shikara-palette';
import { SHIKARA_NASTALIQ, SHIKARA_SERIF } from './shikara-fonts';

const BODY = 'var(--font-inter), Inter, system-ui, sans-serif';
const SERIF = `${SHIKARA_SERIF}, Georgia, serif`;
const NASTALIQ = `${SHIKARA_NASTALIQ}, serif`;
const LACQUER = `radial-gradient(140% 120% at 15% 0%, rgba(255, 255, 255, 0.14), rgba(255, 255, 255, 0) 50%), linear-gradient(175deg, ${PAPIER_TEAL} 0%, ${PAPIER_TEAL_DEEP} 100%)`;
const GOLD_EDGE = `0 0 0 1.5px ${FRINGE_GOLD}, 0 0 0 4px ${PAPIER_TEAL_DEEP}, 0 0 0 5px rgba(240, 194, 90, 0.5), 0 14px 28px rgba(6, 10, 24, 0.45)`;

/** The attribute the layer root carries, so the chrome styles can scope to it. */
export const SHIKARA_LAYER_ATTR = 'data-shikara-layer';

const CSS = `
.iso:has([${SHIKARA_LAYER_ATTR}]) [data-testid="pause-button"] {
  width: 52px !important; height: 52px !important;
  left: 16px !important; top: calc(16px + env(safe-area-inset-top, 0px)) !important;
  border-radius: 16px !important;
  background: linear-gradient(175deg, ${PAPIER_TEAL}, ${PAPIER_TEAL_DEEP}) !important;
  border: 1.5px solid ${FRINGE_GOLD} !important;
  color: ${CREAM} !important;
  box-shadow: 0 0 0 3px rgba(8, 51, 58, 0.9), 0 10px 24px rgba(4, 10, 24, 0.45) !important;
}
.iso:has([${SHIKARA_LAYER_ATTR}]) [data-testid="pause-button"] svg { width: 20px; height: 20px; stroke-width: 0; }
.iso:has([${SHIKARA_LAYER_ATTR}]) [data-testid="pause-button"] svg rect { fill: currentColor; rx: 1.5px; }
.iso:has([${SHIKARA_LAYER_ATTR}]) button.absolute[aria-label="Exit"] {
  width: 42px !important; height: 42px !important;
  top: calc(16px + env(safe-area-inset-top, 0px)) !important; right: 16px !important;
  background: linear-gradient(175deg, ${PAPIER_TEAL}, ${PAPIER_TEAL_DEEP}) !important;
  border: 1.5px solid rgba(240, 194, 90, 0.85) !important;
  color: ${CREAM} !important;
  box-shadow: 0 8px 20px rgba(4, 10, 24, 0.4) !important;
}
.iso:has([${SHIKARA_LAYER_ATTR}]) [data-testid="pause-button"]:hover,
.iso:has([${SHIKARA_LAYER_ATTR}]) button.absolute[aria-label="Exit"]:hover { border-color: ${STEADY_GOLD} !important; }
.sk-plate { position: absolute; left: 82px; top: calc(14px + env(safe-area-inset-top, 0px)); z-index: 20; pointer-events: none; }
.sk-tally { position: absolute; right: 16px; top: calc(70px + env(safe-area-inset-top, 0px)); z-index: 20; pointer-events: none; }
.sk-cue { position: absolute; left: 22px; top: 50%; transform: translateY(-50%); width: min(340px, 30vw);
  z-index: 30; pointer-events: none; animation: sk-cue-in 260ms cubic-bezier(.2,.8,.2,1) 1 both; }
.sk-cue-right { left: auto; right: 22px; }
@keyframes sk-cue-in { from { opacity: 0; transform: translateY(calc(-50% + 12px)) scale(0.96); } to { opacity: 1; transform: translateY(-50%); } }
@keyframes sk-arrow-l { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(-7px); } }
@keyframes sk-arrow-r { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(7px); } }
@keyframes sk-pip-now { 0%, 100% { filter: drop-shadow(0 0 0 rgba(255, 210, 122, 0)); } 50% { filter: drop-shadow(0 0 5px rgba(255, 210, 122, 0.95)); } }
@keyframes sk-pop-num { 0% { transform: scale(1.5); } 100% { transform: scale(1); } }
@keyframes sk-breathe { 0%, 100% { transform: scale(0.86); opacity: 0.75; } 50% { transform: scale(1.06); opacity: 1; } }
.sk-arrow-l { animation: sk-arrow-l 1s ease-in-out infinite; }
.sk-arrow-r { animation: sk-arrow-r 1s ease-in-out infinite; }
.sk-pip-now { animation: sk-pip-now 1.6s ease-in-out infinite; }
.sk-pop-num { display: inline-block; animation: sk-pop-num 480ms cubic-bezier(.2,.8,.2,1) 1; }
.sk-breathe { animation: sk-breathe 6s ease-in-out infinite; transform-origin: 50% 50%; }
.sk-plate-short { display: none !important; }
.sk-feet { position: absolute; right: 16px; top: calc(150px + env(safe-area-inset-top, 0px)); z-index: 20; pointer-events: none; }
.sk-feet-panel { transition: box-shadow 300ms ease; }
@keyframes sk-feet-alarm { 0%, 100% { box-shadow: 0 0 0 1.5px ${CORAL}, 0 0 0 4px ${PAPIER_TEAL_DEEP}, 0 0 0 5px rgba(224, 120, 86, 0.6), 0 14px 28px rgba(6, 10, 24, 0.45); }
  50% { box-shadow: 0 0 0 2.5px ${CORAL}, 0 0 0 4px ${PAPIER_TEAL_DEEP}, 0 0 14px 6px rgba(224, 120, 86, 0.65), 0 14px 28px rgba(6, 10, 24, 0.45); } }
@keyframes sk-feet-wave { from { transform: translateX(0); } to { transform: translateX(-16px); } }
@keyframes sk-feet-drop { 0% { transform: translate(0, 0); opacity: 0; } 15% { opacity: 1; } 100% { transform: translate(var(--dx), -14px); opacity: 0; } }
.sk-feet-alarm { animation: sk-feet-alarm 0.9s ease-in-out infinite; }
.sk-feet-wave { animation: sk-feet-wave 1.6s linear infinite; }
.sk-feet-drop { transform-box: fill-box; animation: sk-feet-drop 700ms ease-out 1 both; }
.sk-jutti { transition: transform 220ms cubic-bezier(.3,.7,.3,1); }
@media (max-aspect-ratio: 1/1) {
  .sk-plate { left: 76px; top: calc(12px + env(safe-area-inset-top, 0px)); max-width: calc(100vw - 76px - 66px); }
  .sk-plate-inner { padding: 6px 10px 8px !important; min-width: 0 !important; }
  .sk-plate-en, .sk-plate-long { display: none !important; }
  .sk-plate-short { display: inline-block !important; }
  .sk-plate-name { font-size: 18px !important; }
  .sk-pips { gap: 5px !important; margin-top: 4px !important; }
  .sk-pips svg { width: 8px; height: 11px; }
  .sk-tally { right: 10px; top: calc(68px + env(safe-area-inset-top, 0px)); }
  .sk-tally-label { display: none; }
  .sk-feet { right: 10px; top: calc(134px + env(safe-area-inset-top, 0px)); }
  .sk-cue, .sk-cue-right { left: 12px; right: 12px; width: auto; top: auto; bottom: calc(14px + env(safe-area-inset-bottom, 0px)); transform: none; animation-name: sk-cue-in-bottom; }
  .sk-cue-text { font-size: 25px !important; }
  .sk-cue-detail { font-size: 12px !important; }
}
@keyframes sk-cue-in-bottom { from { opacity: 0; transform: translateY(12px) scale(0.97); } to { opacity: 1; transform: none; } }
@keyframes sk-sit-glow { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
.sk-sit-glow { animation: sk-sit-glow 2.2s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .sk-arrow-l, .sk-arrow-r, .sk-pip-now, .sk-pop-num, .sk-cue, .sk-breathe, .sk-feet-alarm, .sk-feet-wave, .sk-feet-drop, .sk-sit-glow { animation: none; }
  .sk-jutti { transition: none; }
}
`;

export function ShikaraChrome(): React.ReactElement {
  return <style dangerouslySetInnerHTML={{ __html: CSS }} />;
}

// ---------------------------------------------------------------------------
// A lotus-bud pip
// ---------------------------------------------------------------------------

/** `wet`: made, but a foot was put down in its window (Level 2). `risen`: made, but the player stood up or rested the hands (Level 3). */
type PipState = 'steady' | 'sway' | 'tip' | 'wet' | 'risen' | 'missed' | 'now' | 'next';
type FilledPip = 'steady' | 'sway' | 'tip' | 'wet' | 'risen';

const PIP_FILL: Record<FilledPip, string> = { steady: STEADY_GOLD, sway: '#E9D7A8', tip: CORAL, wet: '#8CCFE0', risen: '#C3B1F0' };

function Pip({ state }: { state: PipState }) {
  const filled = state === 'steady' || state === 'sway' || state === 'tip' || state === 'wet' || state === 'risen';
  return (
    <svg width={10} height={13} viewBox="0 0 10 13" aria-hidden="true" data-pip={state}
      className={state === 'now' ? 'sk-pip-now' : undefined} style={{ flex: '0 0 auto', overflow: 'visible' }}>
      <path d="M5 1 C 8.5 4, 8.5 9, 5 12 C 1.5 9, 1.5 4, 5 1 Z"
        fill={filled ? PIP_FILL[state as FilledPip] : 'none'}
        stroke={state === 'missed' ? CORAL : filled ? 'rgba(80, 40, 10, 0.35)' : shikaraRgba(CREAM, state === 'now' ? 0.95 : 0.4)}
        strokeWidth={state === 'missed' ? 1.3 : 0.9}
        strokeDasharray={state === 'next' ? '1.6 1.3' : undefined} />
      {filled && <path d="M5 3 C 6.4 5, 6.4 8, 5 10" stroke="rgba(255, 255, 255, 0.55)" strokeWidth={0.8} fill="none" />}
    </svg>
  );
}

function pipStates(pips: string, total: number, cueN: number, active: boolean): PipState[] {
  return Array.from({ length: total }, (_, i) => {
    const c = pips[i];
    if (c === 's') return 'steady';
    if (c === 'y') return 'sway';
    if (c === 't') return 'tip';
    if (c === 'x') return 'missed';
    if (c === 'f') return 'wet';
    if (c === 'u') return 'risen';
    return active && i === cueN - 1 ? 'now' : 'next';
  });
}

// ---------------------------------------------------------------------------
// The plate
// ---------------------------------------------------------------------------

export interface LakePlateProps {
  levelNumber: number;
  levelName: string;
  hud: ShikaraHudState;
}

export function LakePlate({ levelNumber, levelName, hud }: LakePlateProps) {
  const active = hud.stage === 'stretch';
  const states = pipStates(hud.pips, hud.cuesTotal, hud.cueN, active);
  const groups = Array.from({ length: hud.stretches }, (_, g) => states.slice(g * hud.cuesPerStretch, (g + 1) * hud.cuesPerStretch));
  return (
    <div className="sk-plate" data-testid="shikara-plate">
      <div className="sk-plate-inner" style={{ minWidth: 236, borderRadius: 12, padding: '9px 16px 10px', background: LACQUER, boxShadow: GOLD_EDGE }}>
        <p style={{ display: 'flex', alignItems: 'center', gap: 9, lineHeight: 1 }}>
          <span className="sk-plate-name" style={{ fontFamily: NASTALIQ, fontSize: 20, color: FRINGE_GOLD, lineHeight: 1.6, marginTop: -6, marginBottom: -6 }}>
            شکارا
          </span>
          <span className="sk-plate-en" style={{ fontFamily: SERIF, fontSize: 19, fontWeight: 700, color: CREAM, letterSpacing: '0.02em' }}>
            Shikara
          </span>
          <span className="sk-plate-short" style={{
            fontFamily: BODY, fontSize: 9, fontWeight: 800, letterSpacing: '0.12em', color: INK, whiteSpace: 'nowrap',
            background: STEADY_GOLD, borderRadius: 4, padding: '3px 5px 2px',
          }}>
            L{levelNumber}
          </span>
        </p>
        <p className="sk-plate-en" style={{ fontFamily: BODY, fontSize: 9.5, fontWeight: 800, letterSpacing: '0.3em', color: 'rgba(255, 246, 229, 0.8)', marginTop: 5 }}>
          ON DAL LAKE
        </p>
        <div className="sk-plate-long flex items-center" style={{ gap: 7, marginTop: 7 }}>
          <span style={{
            fontFamily: BODY, fontSize: 9.5, fontWeight: 800, letterSpacing: '0.14em', color: INK, whiteSpace: 'nowrap',
            background: STEADY_GOLD, borderRadius: 4, padding: '3px 6px 2px',
          }}>
            LEVEL {levelNumber}
          </span>
          <span style={{ fontFamily: SERIF, fontSize: 19, fontWeight: 700, fontStyle: 'italic', color: CREAM, lineHeight: 1.05, whiteSpace: 'nowrap' }}>
            {levelName}
          </span>
        </div>
        <div className="sk-pips flex items-end" style={{ gap: 8, marginTop: 8 }} aria-label={`Stretch ${Math.min(hud.stretch, hud.stretches)} of ${hud.stretches}`}>
          {groups.map((g, gi) => (
            <div key={gi} className="flex items-end" style={{
              gap: 2.5, padding: '2px 3px', borderRadius: 4,
              background: hud.stretch === gi + 1 && hud.stage !== 'ending' ? 'rgba(240, 194, 90, 0.16)' : 'transparent',
            }}>
              {g.map((s, i) => <Pip key={i} state={s} />)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The baskets in the boat, and the kingfishers
// ---------------------------------------------------------------------------

function BasketIcon() {
  return (
    <svg width={40} height={34} viewBox="0 0 40 34" aria-hidden="true">
      <ellipse cx={20} cy={31} rx={16} ry={2.4} fill="rgba(0, 0, 0, 0.3)" />
      <path d="M5 15 L35 15 L30 30 L10 30 Z" fill="#C08A44" />
      <path d="M7 20 L33 20 M 8.5 25 L 31.5 25" stroke="#7A5220" strokeWidth={1} />
      <ellipse cx={20} cy={15} rx={15.5} ry={3} fill="#B8843E" stroke="#6E4418" strokeWidth={0.8} />
      <circle cx={13} cy={11} r={4.6} fill={MARIGOLD} />
      <circle cx={21} cy={9} r={5} fill={ROSE} />
      <circle cx={28} cy={11.5} r={4.4} fill={MARIGOLD} />
      <circle cx={17} cy={6} r={3.6} fill="#FFC53A" />
    </svg>
  );
}

function KingfisherIcon({ on }: { on: boolean }) {
  return (
    <svg width={18} height={13} viewBox="0 0 64 44" aria-hidden="true" style={{ opacity: on ? 1 : 0.28 }}>
      <path d="M14 30 L 2 38 L 6 40 L 18 34 Z" fill={on ? '#1774A8' : CREAM} />
      <path d="M16 30 C 14 20, 22 12, 32 12 C 40 12, 42 22, 38 32 C 34 40, 20 41, 16 30 Z" fill={on ? KINGFISHER_ORANGE : CREAM} />
      <path d="M16 30 C 14 22, 20 14, 30 13 C 26 20, 26 28, 30 36 C 22 37, 17 34, 16 30 Z" fill={on ? KINGFISHER_BLUE : CREAM} />
      <circle cx={34} cy={13} r={8.5} fill={on ? KINGFISHER_BLUE : CREAM} />
      <path d="M41 12 L 62 14 L 41 16 Z" fill={on ? '#1A1A1A' : CREAM} />
    </svg>
  );
}

export function BowTally({ hud }: { hud: ShikaraHudState }) {
  return (
    <div className="sk-tally" data-testid="shikara-tally" data-baskets={hud.baskets}>
      <div className="flex items-center" style={{ gap: 8, padding: '6px 12px 7px 8px', borderRadius: 12, background: LACQUER, boxShadow: GOLD_EDGE }}>
        <BasketIcon />
        <div style={{ lineHeight: 1 }}>
          <p className="sk-tally-label" style={{ fontFamily: BODY, fontSize: 8.5, fontWeight: 800, letterSpacing: '0.18em', color: 'rgba(255, 246, 229, 0.85)' }}>
            BASKETS
          </p>
          <p style={{ fontFamily: SERIF, fontSize: 24, fontWeight: 700, color: CREAM, fontVariantNumeric: 'lining-nums tabular-nums', marginTop: 2 }}>
            <span key={hud.baskets} className={hud.baskets > 0 ? 'sk-pop-num' : undefined}>{hud.baskets}</span>
            <span style={{ fontSize: 14, fontWeight: 600, color: shikaraRgba(CREAM, 0.6) }}> / {hud.basketsTotal}</span>
          </p>
          <div className="flex" style={{ gap: 3, marginTop: 3 }} aria-label={`${hud.kingfishers} steady stretches`}>
            {Array.from({ length: hud.stretches }, (_, i) => <KingfisherIcon key={i} on={i < hud.kingfishers} />)}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The feet (Level 2)
// ---------------------------------------------------------------------------

/** A Kashmiri jutti, side on, its toe curled up: the player's foot. `flip` points the toe to the screen's left. */
function Jutti({ flip, color }: { flip: boolean; color: string }) {
  return (
    <g transform={flip ? 'scale(-1 1)' : undefined}>
      <path d="M-9 0 C -9 -4, -6 -6, -2 -6 C 2 -6, 4 -5, 6 -4 C 8 -3.4, 9 -4.4, 10.4 -6.6 C 10.8 -4, 10 -1, 7 0 Z" fill={color} />
      <path d="M-8 -1.6 C -4 -3.4, 2 -3.4, 7 -1.6" stroke="rgba(255, 246, 229, 0.75)" strokeWidth={0.9} fill="none" strokeDasharray="1.4 1" />
      <circle cx={-3} cy={-3.6} r={0.9} fill={STEADY_GOLD} />
      <path d="M-9 0 L 7 0" stroke="rgba(31, 36, 48, 0.4)" strokeWidth={0.8} />
    </g>
  );
}

const FEET_WORD: Record<FeetState, { eyebrow: string; word: string; color: string }> = {
  up: { eyebrow: 'FEET UP', word: 'Dry', color: STEADY_GOLD },
  low: { eyebrow: 'FEET UP', word: 'Higher', color: '#F2C27A' },
  down: { eyebrow: 'FOOT DOWN', word: 'Lift!', color: CORAL },
  unseen: { eyebrow: 'FEET', word: '\u2014', color: shikaraRgba(CREAM, 0.6) },
};

export function FeetGauge({ hud }: { hud: ShikaraHudState }) {
  if (!hud.feetRule || (hud.stage !== 'ready' && hud.stage !== 'stretch' && hud.stage !== 'rest')) return null;
  const resting = hud.stage === 'rest';
  const state: FeetState = hud.feetState;
  const look = resting ? { eyebrow: 'FEET', word: 'Rest', color: shikaraRgba(CREAM, 0.75) } : FEET_WORD[state];
  const alarm = !resting && state === 'down';
  // Each jutti rides above the water line as high as its ankle reads (a hand's width at the gold line).
  const WATER = 33;
  const TARGET = 17;
  const lift = (v: number) => (v < 0 ? 0 : Math.min(1.3, v) * TARGET);
  const shoe = !resting && state === 'up' ? STEADY_GOLD : alarm ? CORAL : '#E7D3A6';
  return (
    <div className="sk-feet" data-testid="shikara-feet" data-feet={resting ? 'rest' : state}>
      <div className={`sk-feet-panel flex items-center${alarm ? ' sk-feet-alarm' : ''}`}
        style={{ gap: 8, padding: '5px 12px 6px 8px', borderRadius: 12, background: LACQUER, boxShadow: alarm ? undefined : GOLD_EDGE }}>
        <svg width={64} height={42} viewBox="0 0 64 42" aria-hidden="true" style={{ overflow: 'visible' }}>
          <defs>
            <clipPath id="skf-clip"><rect x={0} y={0} width={64} height={42} rx={6} /></clipPath>
            <linearGradient id="skf-water" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#7FC0D2" />
              <stop offset="1" stopColor="#1E5A70" />
            </linearGradient>
          </defs>
          <g clipPath="url(#skf-clip)">
            <rect x={0} y={0} width={64} height={42} fill="rgba(4, 24, 30, 0.45)" />
            {/* A hand's width above the water. */}
            <path d={`M2 ${WATER - TARGET} L 62 ${WATER - TARGET}`} stroke={STEADY_GOLD} strokeWidth={1} strokeDasharray="2.5 2" opacity={resting ? 0.35 : 0.85} />
            <g className="sk-jutti" style={{ transform: `translate(19px, ${WATER - 1 - (resting ? 0 : lift(hud.liftL))}px)` }}>
              <Jutti flip color={shoe} />
            </g>
            <g className="sk-jutti" style={{ transform: `translate(45px, ${WATER - 1 - (resting ? 0 : lift(hud.liftR))}px)` }}>
              <Jutti flip={false} color={shoe} />
            </g>
            {/* The water in the boat. */}
            <g className="sk-feet-wave">
              <path d={`M-4 ${WATER} q 4 -2.6 8 0 t 8 0 t 8 0 t 8 0 t 8 0 t 8 0 t 8 0 t 8 0 t 8 0 t 8 0 L 84 42 L -4 42 Z`} fill="url(#skf-water)" opacity={0.92} />
              <path d={`M-4 ${WATER} q 4 -2.6 8 0 t 8 0 t 8 0 t 8 0 t 8 0 t 8 0 t 8 0 t 8 0 t 8 0 t 8 0`} stroke="#E6F6FA" strokeWidth={1} fill="none" opacity={0.8} />
            </g>
            {alarm && (
              <g key={hud.footDownKey}>
                {[-6, -2, 2, 6].map((dx, i) => (
                  <circle key={i} className="sk-feet-drop" cx={32 + dx * 2} cy={WATER - 1} r={1.4} fill="#E6F6FA"
                    style={{ ['--dx' as string]: `${dx}px`, animationDelay: `${i * 40}ms` } as React.CSSProperties} />
                ))}
              </g>
            )}
          </g>
          <rect x={0.5} y={0.5} width={63} height={41} rx={6} fill="none" stroke="rgba(240, 194, 90, 0.45)" />
        </svg>
        <div style={{ lineHeight: 1, minWidth: 0 }}>
          <p className="sk-feet-label" style={{ fontFamily: BODY, fontSize: 8.5, fontWeight: 800, letterSpacing: '0.18em', color: alarm ? CORAL : 'rgba(255, 246, 229, 0.85)' }}>
            {look.eyebrow}
          </p>
          <p style={{ fontFamily: SERIF, fontSize: 21, fontWeight: 700, fontStyle: 'italic', color: look.color, marginTop: 3, whiteSpace: 'nowrap' }}>
            {look.word}
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The held sit (Level 3)
// ---------------------------------------------------------------------------

const SIT_WORD: Record<SitState, { eyebrow: string; word: string; color: string }> = {
  low: { eyebrow: 'SIT LOW', word: 'Steady', color: STEADY_GOLD },
  high: { eyebrow: 'SIT LOW', word: 'Lower', color: '#F2C27A' },
  up: { eyebrow: 'STANDING', word: 'Sink', color: CORAL },
  unseen: { eyebrow: 'SIT LOW', word: '\u2014', color: shikaraRgba(CREAM, 0.6) },
};

/**
 * A little boatman, side on, facing the screen's right: the feet planted, the
 * knee fixed, the hips swinging back and down on the thigh as low as the
 * camera reads the player's (`depth` 1 at the gold knee line), the back
 * leaning a little forward as a sitter's does, the paddle at the chest.
 */
function Sitter({ depth, color }: { depth: number; color: string }) {
  const f = Math.max(0, Math.min(1.15, depth));
  const ankle = { x: 35, y: 38 };
  const knee = { x: 40, y: 27 };
  const thigh = 10.5;
  const a = (f * 84 * Math.PI) / 180;
  const hip = { x: knee.x - thigh * Math.sin(a), y: knee.y - thigh * Math.cos(a) };
  const lean = ((6 + f * 22) * Math.PI) / 180;
  const torso = 10;
  const neck = { x: hip.x + torso * Math.sin(lean), y: hip.y - torso * Math.cos(lean) };
  const head = { x: neck.x + 2.2 * Math.sin(lean), y: neck.y - 3.6 };
  const chest = { x: hip.x + torso * 0.62 * Math.sin(lean), y: hip.y - torso * 0.62 * Math.cos(lean) };
  const hands = { x: chest.x + 5.4, y: chest.y + 0.6 };
  return (
    <g stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={`M${ankle.x + 4} ${ankle.y} L ${ankle.x - 1} ${ankle.y} L ${knee.x} ${knee.y} L ${hip.x.toFixed(2)} ${hip.y.toFixed(2)} L ${neck.x.toFixed(2)} ${neck.y.toFixed(2)}`} />
      <path d={`M${(neck.x - 0.6).toFixed(2)} ${(neck.y + 2.4).toFixed(2)} L ${hands.x.toFixed(2)} ${hands.y.toFixed(2)}`} strokeWidth={1.9} />
      <circle cx={head.x} cy={head.y} r={3} fill={color} stroke="none" />
      {/* The paddle, held upright at the chest. */}
      <path d={`M${hands.x.toFixed(2)} ${(hands.y - 7).toFixed(2)} L ${hands.x.toFixed(2)} ${(hands.y + 8).toFixed(2)}`} stroke="#C99A5A" strokeWidth={1.5} />
      <path d={`M${hands.x.toFixed(2)} ${(hands.y + 8).toFixed(2)} c -2 1.4 -2 4.6 0 6 c 2 -1.4 2 -4.6 0 -6 z`} fill="#C99A5A" stroke="none" />
    </g>
  );
}

export function SitGauge({ hud }: { hud: ShikaraHudState }) {
  if (!hud.sitRule || (hud.stage !== 'ready' && hud.stage !== 'stretch' && hud.stage !== 'rest')) return null;
  const resting = hud.stage === 'rest';
  const state: SitState = hud.sitState;
  const look = resting ? { eyebrow: 'LEGS', word: 'Rest', color: shikaraRgba(CREAM, 0.75) } : SIT_WORD[state];
  const alarm = !resting && state === 'up' && hud.stage === 'stretch';
  const figure = resting ? '#E7D3A6' : state === 'low' ? STEADY_GOLD : state === 'up' ? CORAL : state === 'high' ? '#F2C27A' : shikaraRgba(CREAM, 0.6);
  const depth = resting || hud.sitDepth < 0 ? 0 : hud.sitDepth;
  return (
    <div className="sk-feet" data-testid="shikara-sit" data-sit={resting ? 'rest' : state}>
      <div className={`sk-feet-panel flex items-center${alarm ? ' sk-feet-alarm' : ''}`}
        style={{ gap: 8, padding: '5px 12px 6px 8px', borderRadius: 12, background: LACQUER, boxShadow: alarm ? undefined : GOLD_EDGE }}>
        <svg width={64} height={42} viewBox="0 0 64 42" aria-hidden="true" style={{ overflow: 'visible' }}>
          <defs>
            <clipPath id="sks-clip"><rect x={0} y={0} width={64} height={42} rx={6} /></clipPath>
            <radialGradient id="sks-lamp" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#FFD27A" stopOpacity={0.55} />
              <stop offset="1" stopColor="#FFD27A" stopOpacity={0} />
            </radialGradient>
          </defs>
          <g clipPath="url(#sks-clip)">
            <rect x={0} y={0} width={64} height={42} fill="rgba(10, 14, 40, 0.5)" />
            {/* A lantern's glow behind the boatman when the sit is held. */}
            {!resting && state === 'low' && <circle className="sk-sit-glow" cx={34} cy={22} r={22} fill="url(#sks-lamp)" />}
            {/* The knee line: hips held this low are at knee height. */}
            <path d="M6 27 L 58 27" stroke={STEADY_GOLD} strokeWidth={1} strokeDasharray="2.5 2" opacity={resting ? 0.3 : 0.8} />
            {/* The boat's deck under the feet. */}
            <path d="M4 39 L 60 39" stroke="#8A5A36" strokeWidth={2.2} />
            <path d="M4 40.6 L 60 40.6" stroke={STEADY_GOLD} strokeWidth={0.6} opacity={0.6} />
            <Sitter depth={depth} color={figure} />
          </g>
          <rect x={0.5} y={0.5} width={63} height={41} rx={6} fill="none" stroke="rgba(240, 194, 90, 0.45)" />
        </svg>
        <div style={{ lineHeight: 1, minWidth: 0 }}>
          <p className="sk-feet-label" style={{ fontFamily: BODY, fontSize: 8.5, fontWeight: 800, letterSpacing: '0.18em', color: alarm ? CORAL : 'rgba(255, 246, 229, 0.85)' }}>
            {look.eyebrow}
          </p>
          <p style={{ fontFamily: SERIF, fontSize: 21, fontWeight: 700, fontStyle: 'italic', color: look.color, marginTop: 3, whiteSpace: 'nowrap' }}>
            {look.word}
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The one message
// ---------------------------------------------------------------------------

const TONE: Record<'alert' | 'action' | 'nudge', { eyebrow: string; accent: string; edge: string }> = {
  alert: { eyebrow: 'STEADY NOW', accent: '#B8452E', edge: CORAL },
  action: { eyebrow: 'PADDLE', accent: '#0F4A52', edge: FRINGE_GOLD },
  nudge: { eyebrow: 'WELL DONE', accent: '#9A6414', edge: STEADY_GOLD },
};

function Arrow({ dir }: { dir: 'left' | 'right' }) {
  return (
    // The flip lives on the wrapper: the nudge animation owns the svg's own transform.
    <span data-arrow={dir} style={{ display: 'inline-flex', flex: '0 0 auto', transform: dir === 'right' ? 'scaleX(-1)' : undefined }}>
      <svg width={46} height={34} viewBox="0 0 46 34" aria-hidden="true" className="sk-arrow-l">
        <path d="M3 17 L 20 3 L 20 11 L 43 11 L 43 23 L 20 23 L 20 31 Z" fill={STEADY_GOLD} stroke="#8A5A14" strokeWidth={1.4} strokeLinejoin="round" />
        <path d="M8 17 L 18 8.5" stroke="#FFF6D8" strokeWidth={1.4} strokeLinecap="round" opacity={0.8} />
      </svg>
    </span>
  );
}

interface CuePayload {
  cue?: string;
  side?: 'left' | 'right' | null;
}

export interface ShikaraCueCardProps {
  message: GameMessage | null;
  /** Silence the tier-1 voice (the shell's pause menu is open). */
  speak?: boolean;
}

export function ShikaraCueCard({ message, speak = true }: ShikaraCueCardProps) {
  useMessageVoice(message, speak, true);
  if (!message) return null;
  const tone = TONE[message.tone ?? 'action'];
  const payload = (message.payload ?? {}) as CuePayload;
  const arrow = (payload.cue === 'paddle' || payload.cue === 'other') && payload.side ? payload.side : null;
  const eyebrow = message.tier === 1 ? 'HOLD ON'
    : payload.cue === 'lift' ? 'FEET UP'
      : payload.cue === 'feet' ? 'KEEP THEM DRY'
        : payload.cue === 'sink' ? 'SIT LOW'
          : payload.cue === 'stood' ? 'WHEN YOU ARE READY'
            : payload.cue === 'chest' || payload.cue === 'back' || payload.cue === 'nextSoon' || payload.cue === 'thighs' ? 'THE PADDLE' : tone.eyebrow;
  return (
    <div key={message.key} className={`sk-cue${arrow === 'right' ? ' sk-cue-right' : ''}`} role="status" aria-live="polite" data-testid="shikara-cue">
      <div style={{
        position: 'relative', padding: '14px 18px 13px', borderRadius: 10,
        background: 'radial-gradient(120% 90% at 0% 0%, rgba(255, 255, 255, 0.5), rgba(255, 255, 255, 0) 60%), linear-gradient(176deg, #FCF5E6 0%, #F3E7CF 72%, #E9DAB9 100%)',
        boxShadow: `0 0 0 1.5px ${tone.edge}, 0 14px 30px rgba(4, 10, 24, 0.5)`,
      }}>
        <div className="flex items-center" style={{ gap: 12, flexDirection: arrow === 'right' ? 'row-reverse' : 'row' }}>
          {arrow ? <Arrow dir={arrow} /> : null}
          <div style={{ minWidth: 0, flex: 1, textAlign: arrow === 'right' ? 'right' : 'left' }}>
            <p style={{ fontFamily: BODY, fontSize: 9.5, fontWeight: 800, letterSpacing: '0.2em', color: tone.accent, lineHeight: 1 }}>{eyebrow}</p>
            <p className="sk-cue-text" style={{ fontFamily: SERIF, fontSize: 29, fontWeight: 700, color: INK, lineHeight: 1.05, marginTop: 5, textWrap: 'balance' }}>
              {message.text}
            </p>
          </div>
        </div>
        {message.detail ? (
          <p className="sk-cue-detail" style={{ fontFamily: BODY, fontSize: 12.5, color: 'rgba(31, 36, 48, 0.74)', marginTop: 6, lineHeight: 1.35, textAlign: arrow === 'right' ? 'right' : 'left' }}>
            {message.detail}
          </p>
        ) : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Rest
// ---------------------------------------------------------------------------

export function RestCard({ hud }: { hud: ShikaraHudState }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const next = hud.msg === 'nextSoon';
  const feet = hud.feetRule;
  const sit = hud.sitRule;
  return (
    <div className="sk-cue" role="status" aria-live="polite" data-testid="shikara-rest">
      <div className="flex items-center" style={{ gap: 14, padding: '14px 18px', borderRadius: 14, background: LACQUER, boxShadow: GOLD_EDGE }}>
        <svg width={64} height={64} viewBox="0 0 64 64" aria-hidden="true" style={{ flex: '0 0 auto' }}>
          <circle cx={32} cy={32} r={r} fill="none" stroke="rgba(255, 246, 229, 0.18)" strokeWidth={4} />
          <circle cx={32} cy={32} r={r} fill="none" stroke={STEADY_GOLD} strokeWidth={4} strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c * (1 - hud.restFrac)} transform="rotate(-90 32 32)" style={{ transition: 'stroke-dashoffset 900ms linear' }} />
          <g className="sk-breathe">
            {[0, 60, 120, 180, 240, 300].map(a => <ellipse key={a} cx={32} cy={24} rx={4.2} ry={8} transform={`rotate(${a} 32 32)`} fill="#F29BB4" opacity={0.85} />)}
            <circle cx={32} cy={32} r={4} fill={STEADY_GOLD} />
          </g>
        </svg>
        <div style={{ minWidth: 0 }}>
          <p style={{ fontFamily: BODY, fontSize: 9.5, fontWeight: 800, letterSpacing: '0.2em', color: FRINGE_GOLD, lineHeight: 1 }}>
            {next ? 'GET READY' : `REST · STRETCH ${Math.min(hud.stretch, hud.stretches)} OF ${hud.stretches} NEXT`}
          </p>
          <p className="sk-cue-text" style={{ fontFamily: SERIF, fontSize: 27, fontWeight: 700, fontStyle: 'italic', color: CREAM, lineHeight: 1.05, marginTop: 5 }}>
            {next ? (sit ? 'Paddle to your chest, then sink' : feet ? 'Paddle to your chest, feet up' : 'Hands back to your chest') : sit ? 'Stand tall, and breathe' : 'Rest, and breathe'}
          </p>
          <p className="sk-cue-detail" style={{ fontFamily: BODY, fontSize: 12.5, color: 'rgba(255, 246, 229, 0.78)', marginTop: 5, lineHeight: 1.35 }}>
            {next
              ? (sit ? 'Like holding the paddle, then hips back and low, knees bent.' : feet ? 'Like holding the paddle, then lift both feet off the floor.' : 'Like holding the paddle. Sit tall.')
              : (sit ? 'Shake out your legs. The boat drifts among the market boats.' : feet ? 'Feet down, hands in your lap. The boat drifts on the wind.' : 'Hands in your lap. The boat drifts on the still water.')}
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The whole playing HUD
// ---------------------------------------------------------------------------

export interface ShikaraPlayHudProps {
  hud: ShikaraHudState;
  poseLost: boolean;
  levelNumber: number;
  levelName: string;
  speak?: boolean;
}

export function ShikaraPlayHud({ hud, poseLost, levelNumber, levelName, speak = true }: ShikaraPlayHudProps) {
  const message = shikaraMessage(hud, poseLost);
  const resting = hud.stage === 'rest' && !poseLost && !hud.held;
  return (
    <>
      <LakePlate levelNumber={levelNumber} levelName={levelName} hud={hud} />
      <BowTally hud={hud} />
      <FeetGauge hud={hud} />
      <SitGauge hud={hud} />
      {resting ? <RestCard hud={hud} /> : <ShikaraCueCard message={message} speak={speak} />}
    </>
  );
}
