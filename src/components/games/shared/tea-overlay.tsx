'use client';

/**
 * tea-overlay.tsx — the Tea Garden of Darjeeling game layer's HUD, for every
 * level.
 *
 * Every piece is printed like an old Darjeeling estate's tea label: deep
 * green with a gold foil rule, cream paper and green ink.
 *
 *   EstatePlate   top left beside the pause button: चिया बगान · Tea Garden of
 *                 Darjeeling, the level, and a sprig per pluck in two picks
 *                 of five (gold when clean and steady, pale gold when the
 *                 hips swayed, terracotta when a foot moved, amber when the
 *                 turn to the basket was not seen, pale green when plucked
 *                 on both feet where the level asks for one leg, a ring when
 *                 out of reach).
 *   DokoTally     top right under the exit button: the woven doko basket,
 *                 heaping up with leaves, and the count.
 *   FeetChip      under the basket: two footprints, gold while the feet stay
 *                 still, terracotta the moment one moves. On one leg it shows
 *                 the foot to lift rising, then the leg the player stands on,
 *                 the lifted foot floating above it.
 *   TeaCueCard    the one message, on a paper tea tag: for leaves to pluck,
 *                 a big arrow to their side; for the turn, a curl over the
 *                 shoulder. Speaks tier 1 through the shared message voice
 *                 (the engine speaks everything else).
 *   RestCard      the halfway breather: a ring of leaves filling slowly.
 *   TeaChrome     scoped styles: restyles the shell's pause and exit buttons
 *                 ONLY while a Tea Garden layer is mounted.
 *
 * The player stands in the middle and the bushes fill the lower corners, so
 * nothing here sits low in the middle in a wide frame. Everything shown is
 * the engine's own state; nothing here counts anything. No clock is ever
 * shown.
 */
import React from 'react';
import { useMessageVoice } from '@/components/games/shared/game-message-slot';
import type { GameMessage } from '@/lib/game/game-message';
import { teaMessage, type TeaHudState } from '@/lib/tea-garden/tea-hud';
import {
  BAMBOO, BAMBOO_DARK, CREAM, FLUSH, FLUSH_BRIGHT, FOIL_GOLD, FOIL_LIGHT, INK, LABEL_GREEN, LABEL_GREEN_DEEP, LEAF_GOLD, TEA, TEA_DEEP, TEA_LIGHT,
  TERRACOTTA, teaRgba,
} from '@/lib/tea-garden/tea-palette';
import { TEA_DEVANAGARI, TEA_SERIF } from './tea-fonts';

const BODY = 'var(--font-inter), Inter, system-ui, sans-serif';
const SERIF = `${TEA_SERIF}, Georgia, serif`;
const DEVA = `${TEA_DEVANAGARI}, serif`;
const LABEL = `radial-gradient(140% 120% at 15% 0%, rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0) 50%), linear-gradient(175deg, ${LABEL_GREEN} 0%, ${LABEL_GREEN_DEEP} 100%)`;
const FOIL_EDGE = `0 0 0 1.5px ${FOIL_GOLD}, 0 0 0 4px ${LABEL_GREEN_DEEP}, 0 0 0 5px rgba(217, 180, 90, 0.5), 0 14px 28px rgba(4, 18, 10, 0.45)`;

/** The attribute the layer root carries, so the chrome styles can scope to it. */
export const TEA_LAYER_ATTR = 'data-tea-layer';

const CSS = `
.iso:has([${TEA_LAYER_ATTR}]) [data-testid="pause-button"] {
  width: 52px !important; height: 52px !important;
  left: 16px !important; top: calc(16px + env(safe-area-inset-top, 0px)) !important;
  border-radius: 16px !important;
  background: linear-gradient(175deg, ${LABEL_GREEN}, ${LABEL_GREEN_DEEP}) !important;
  border: 1.5px solid ${FOIL_GOLD} !important;
  color: ${CREAM} !important;
  box-shadow: 0 0 0 3px rgba(10, 42, 31, 0.9), 0 10px 24px rgba(4, 18, 10, 0.45) !important;
}
.iso:has([${TEA_LAYER_ATTR}]) [data-testid="pause-button"] svg { width: 20px; height: 20px; stroke-width: 0; }
.iso:has([${TEA_LAYER_ATTR}]) [data-testid="pause-button"] svg rect { fill: currentColor; rx: 1.5px; }
.iso:has([${TEA_LAYER_ATTR}]) button.absolute[aria-label="Exit"] {
  width: 42px !important; height: 42px !important;
  top: calc(16px + env(safe-area-inset-top, 0px)) !important; right: 16px !important;
  background: linear-gradient(175deg, ${LABEL_GREEN}, ${LABEL_GREEN_DEEP}) !important;
  border: 1.5px solid rgba(217, 180, 90, 0.85) !important;
  color: ${CREAM} !important;
  box-shadow: 0 8px 20px rgba(4, 18, 10, 0.4) !important;
}
.iso:has([${TEA_LAYER_ATTR}]) [data-testid="pause-button"]:hover,
.iso:has([${TEA_LAYER_ATTR}]) button.absolute[aria-label="Exit"]:hover { border-color: ${FOIL_LIGHT} !important; }
.tg-plate { position: absolute; left: 82px; top: calc(14px + env(safe-area-inset-top, 0px)); z-index: 20; pointer-events: none; }
.tg-tally { position: absolute; right: 16px; top: calc(70px + env(safe-area-inset-top, 0px)); z-index: 20; pointer-events: none; }
.tg-feet { position: absolute; right: 16px; top: calc(156px + env(safe-area-inset-top, 0px)); z-index: 20; pointer-events: none; }
.tg-cue { position: absolute; left: 22px; top: 50%; transform: translateY(-50%); width: min(340px, 30vw);
  z-index: 30; pointer-events: none; animation: tg-cue-in 260ms cubic-bezier(.2,.8,.2,1) 1 both; }
.tg-cue-right { left: auto; right: 22px; }
@keyframes tg-cue-in { from { opacity: 0; transform: translateY(calc(-50% + 12px)) scale(0.96); } to { opacity: 1; transform: translateY(-50%); } }
@keyframes tg-cue-in-bottom { from { opacity: 0; transform: translateY(12px) scale(0.97); } to { opacity: 1; transform: none; } }
@keyframes tg-arrow { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(-7px); } }
@keyframes tg-curl { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(-14deg); } }
@keyframes tg-arrow-up { 0%, 100% { transform: translateY(0); opacity: 0.6; } 50% { transform: translateY(-3px); opacity: 1; } }
@keyframes tg-foot-rise { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
@keyframes tg-pip-now { 0%, 100% { filter: drop-shadow(0 0 0 rgba(245, 211, 107, 0)); } 50% { filter: drop-shadow(0 0 5px rgba(245, 211, 107, 0.95)); } }
@keyframes tg-pop { 0% { transform: scale(1.5); } 100% { transform: scale(1); } }
@keyframes tg-leaf-in { 0% { transform: translateY(-14px) scale(0.4); opacity: 0; } 70% { transform: translateY(1px) scale(1.08); opacity: 1; } 100% { transform: none; opacity: 1; } }
@keyframes tg-breathe { 0%, 100% { transform: scale(0.86); opacity: 0.75; } 50% { transform: scale(1.06); opacity: 1; } }
@keyframes tg-alarm { 0%, 100% { box-shadow: 0 0 0 1.5px ${TERRACOTTA}, 0 0 0 4px ${LABEL_GREEN_DEEP}, 0 0 0 5px rgba(215, 122, 85, 0.6), 0 14px 28px rgba(4, 18, 10, 0.45); }
  50% { box-shadow: 0 0 0 2.5px ${TERRACOTTA}, 0 0 0 4px ${LABEL_GREEN_DEEP}, 0 0 14px 6px rgba(215, 122, 85, 0.6), 0 14px 28px rgba(4, 18, 10, 0.45); } }
.tg-arrow { animation: tg-arrow 1s ease-in-out infinite; }
.tg-curl { animation: tg-curl 1.4s ease-in-out infinite; transform-origin: 30% 80%; }
.tg-arrow-up { animation: tg-arrow-up 1s ease-in-out infinite; transform-box: fill-box; }
.tg-foot-rise { animation: tg-foot-rise 1.2s ease-in-out infinite; transform-box: fill-box; }
.tg-pip-now { animation: tg-pip-now 1.6s ease-in-out infinite; }
.tg-pop { display: inline-block; animation: tg-pop 480ms cubic-bezier(.2,.8,.2,1) 1; }
.tg-leaf-in { animation: tg-leaf-in 620ms cubic-bezier(.2,.8,.2,1) 1 both; transform-box: fill-box; transform-origin: center; }
.tg-breathe { animation: tg-breathe 5s ease-in-out infinite; transform-origin: 50% 50%; }
.tg-alarm { animation: tg-alarm 0.9s ease-in-out infinite; }
.tg-plate-short { display: none !important; }
@media (max-aspect-ratio: 1/1) {
  .tg-plate { left: 76px; top: calc(12px + env(safe-area-inset-top, 0px)); max-width: calc(100vw - 76px - 66px); }
  .tg-plate-inner { padding: 6px 10px 8px !important; min-width: 0 !important; }
  .tg-plate-en, .tg-plate-long { display: none !important; }
  .tg-plate-short { display: inline-block !important; }
  .tg-plate-name { font-size: 18px !important; }
  .tg-pips { gap: 5px !important; margin-top: 4px !important; }
  .tg-pips svg { width: 9px; height: 12px; }
  .tg-tally { right: 10px; top: calc(68px + env(safe-area-inset-top, 0px)); }
  .tg-tally-label { display: none; }
  .tg-feet { right: 10px; top: calc(146px + env(safe-area-inset-top, 0px)); }
  .tg-feet-label { display: none; }
  .tg-cue, .tg-cue-right { left: 12px; right: 12px; width: auto; top: auto; bottom: calc(14px + env(safe-area-inset-bottom, 0px)); transform: none; animation-name: tg-cue-in-bottom; }
  .tg-cue-text { font-size: 25px !important; }
  .tg-cue-detail { font-size: 12px !important; }
}
@media (prefers-reduced-motion: reduce) {
  .tg-arrow, .tg-curl, .tg-pip-now, .tg-pop, .tg-cue, .tg-leaf-in, .tg-breathe, .tg-alarm, .tg-arrow-up, .tg-foot-rise { animation: none; }
}
`;

export function TeaChrome(): React.ReactElement {
  return <style dangerouslySetInnerHTML={{ __html: CSS }} />;
}

// ---------------------------------------------------------------------------
// A sprig pip
// ---------------------------------------------------------------------------

type PipState = 'clean' | 'sway' | 'wobble' | 'slip' | 'noturn' | 'twofeet' | 'missed' | 'now' | 'next';
const PIP_FILL: Record<'clean' | 'sway' | 'wobble' | 'slip' | 'noturn' | 'twofeet', string> = {
  clean: LEAF_GOLD, sway: '#EADDB0', wobble: '#E3C88A', slip: TERRACOTTA, noturn: '#E9A548', twofeet: '#B9D99A',
};

/** Two leaves and a bud, tiny: one per pluck. */
function Pip({ state }: { state: PipState }) {
  const filled = state !== 'missed' && state !== 'now' && state !== 'next';
  const fill = filled ? PIP_FILL[state as keyof typeof PIP_FILL] : 'none';
  const stroke = state === 'missed' ? TERRACOTTA : filled ? 'rgba(60, 40, 10, 0.4)' : teaRgba(CREAM, state === 'now' ? 0.95 : 0.4);
  return (
    <svg width={11} height={14} viewBox="0 0 11 14" aria-hidden="true" data-pip={state}
      className={state === 'now' ? 'tg-pip-now' : undefined} style={{ flex: '0 0 auto', overflow: 'visible' }}>
      <path d="M5.5 13 L 5.5 5" stroke={filled ? fill : stroke} strokeWidth={0.9} />
      <path d="M5.5 9 C 2 9, 0.6 6.6, 1 4.6 C 3.4 4.6, 5.4 6.4, 5.5 9 Z" fill={fill} stroke={stroke} strokeWidth={0.8}
        strokeDasharray={state === 'next' ? '1.4 1.1' : undefined} />
      <path d="M5.5 7 C 9 7, 10.4 4.6, 10 2.6 C 7.6 2.6, 5.6 4.4, 5.5 7 Z" fill={fill} stroke={stroke} strokeWidth={0.8}
        strokeDasharray={state === 'next' ? '1.4 1.1' : undefined} />
      <path d="M5.5 5 C 6.5 3.6, 6.3 1.8, 5.5 0.8 C 4.7 1.8, 4.5 3.6, 5.5 5 Z" fill={filled ? '#F6F2DA' : 'none'} stroke={stroke} strokeWidth={0.7} />
    </svg>
  );
}

function pipStates(pips: string, total: number, n: number, active: boolean): PipState[] {
  return Array.from({ length: total }, (_, i) => {
    const c = pips[i];
    if (c === 'c') return 'clean';
    if (c === 'y') return 'sway';
    if (c === 'w') return 'wobble';
    if (c === 's') return 'slip';
    if (c === 'n') return 'noturn';
    if (c === 'l') return 'twofeet';
    if (c === 'x') return 'missed';
    return active && i === n - 1 ? 'now' : 'next';
  });
}

// ---------------------------------------------------------------------------
// The estate plate
// ---------------------------------------------------------------------------

export interface EstatePlateProps {
  levelNumber: number;
  levelName: string;
  hud: TeaHudState;
}

export function EstatePlate({ levelNumber, levelName, hud }: EstatePlateProps) {
  const active = hud.stage === 'lift' || hud.stage === 'reach' || hud.stage === 'turn' || hud.stage === 'back' || hud.stage === 'ready';
  const states = pipStates(hud.pips, hud.total, hud.n, active);
  const half = Math.ceil(hud.total / 2);
  const groups = [states.slice(0, half), states.slice(half)];
  return (
    <div className="tg-plate" data-testid="tea-plate">
      <div className="tg-plate-inner" style={{ minWidth: 236, borderRadius: 12, padding: '9px 16px 10px', background: LABEL, boxShadow: FOIL_EDGE }}>
        <p style={{ display: 'flex', alignItems: 'center', gap: 9, lineHeight: 1 }}>
          <span className="tg-plate-name" style={{ fontFamily: DEVA, fontSize: 19, color: FOIL_LIGHT, lineHeight: 1.3, marginTop: -2, marginBottom: -3 }}>
            चिया बगान
          </span>
          <span className="tg-plate-en" style={{ fontFamily: SERIF, fontSize: 18, fontWeight: 600, color: CREAM, letterSpacing: '0.01em' }}>
            Tea Garden
          </span>
          <span className="tg-plate-short" style={{
            fontFamily: BODY, fontSize: 9, fontWeight: 800, letterSpacing: '0.12em', color: INK, whiteSpace: 'nowrap',
            background: LEAF_GOLD, borderRadius: 4, padding: '3px 5px 2px',
          }}>
            L{levelNumber}
          </span>
        </p>
        <p className="tg-plate-en" style={{ fontFamily: BODY, fontSize: 9.5, fontWeight: 800, letterSpacing: '0.3em', color: 'rgba(251, 245, 230, 0.8)', marginTop: 5 }}>
          OF DARJEELING
        </p>
        <div className="tg-plate-long flex items-center" style={{ gap: 7, marginTop: 7 }}>
          <span style={{
            fontFamily: BODY, fontSize: 9.5, fontWeight: 800, letterSpacing: '0.14em', color: INK, whiteSpace: 'nowrap',
            background: LEAF_GOLD, borderRadius: 4, padding: '3px 6px 2px',
          }}>
            LEVEL {levelNumber}
          </span>
          <span style={{ fontFamily: SERIF, fontSize: 18, fontWeight: 600, fontStyle: 'italic', color: CREAM, lineHeight: 1.05, whiteSpace: 'nowrap' }}>
            {levelName}
          </span>
        </div>
        <div className="tg-pips flex items-end" style={{ gap: 8, marginTop: 8 }} aria-label={`Pluck ${Math.min(hud.n, hud.total)} of ${hud.total}`}>
          {groups.map((g, gi) => (
            <div key={gi} className="flex items-end" style={{
              gap: 3, padding: '2px 3px', borderRadius: 4,
              background: (gi === 0 ? hud.n <= half : hud.n > half) && hud.stage !== 'ending' ? 'rgba(245, 211, 107, 0.15)' : 'transparent',
            }}>
              {g.map((st, i) => <Pip key={i} state={st} />)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The doko basket
// ---------------------------------------------------------------------------

/** The doko: a conical woven bamboo basket, its leaves heaping up with each clean pluck. */
function Doko({ count, total }: { count: number; total: number }) {
  const f = total > 0 ? Math.max(0, Math.min(1, count / total)) : 0;
  // The heap of leaves rises in the mouth of the basket.
  const heapY = 15 - f * 9;
  const leaves = Array.from({ length: count }, (_, i) => {
    const a = (i * 137.5 * Math.PI) / 180;
    const rr = 3 + (i % 4) * 2.4;
    return { x: 22 + Math.cos(a) * rr * 1.25, y: heapY + 3 - Math.abs(Math.sin(a)) * rr * 0.45 - (i / Math.max(1, total)) * 3, rot: (i * 47) % 180, c: i % 3 === 0 ? FLUSH : i % 3 === 1 ? TEA_LIGHT : FLUSH_BRIGHT };
  });
  return (
    <svg width={44} height={46} viewBox="0 0 44 46" aria-hidden="true">
      <defs>
        <pattern id="tgd-weave" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="1.5" height="4" fill={BAMBOO_DARK} opacity={0.75} />
          <rect width="4" height="1.1" fill={BAMBOO_DARK} opacity={0.5} />
        </pattern>
        <linearGradient id="tgd-body" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#B88A48" />
          <stop offset="0.5" stopColor={BAMBOO} />
          <stop offset="1" stopColor="#9C7236" />
        </linearGradient>
      </defs>
      <ellipse cx={22} cy={43.5} rx={9} ry={1.8} fill="rgba(0, 0, 0, 0.3)" />
      {/* The heap behind the rim. */}
      {count > 0 && <ellipse cx={22} cy={heapY + 4} rx={14} ry={4 + f * 3} fill={TEA} />}
      {leaves.map((l, i) => (
        <ellipse key={i} className={i === count - 1 ? 'tg-leaf-in' : undefined} cx={l.x} cy={l.y} rx={3.4} ry={1.6} transform={`rotate(${l.rot} ${l.x.toFixed(1)} ${l.y.toFixed(1)})`} fill={l.c} />
      ))}
      {/* The basket: wide at the mouth, narrowing to a small foot. */}
      <path d="M6 16 L 38 16 L 27 42 L 17 42 Z" fill="url(#tgd-body)" />
      <path d="M6 16 L 38 16 L 27 42 L 17 42 Z" fill="url(#tgd-weave)" />
      <path d="M8 22 L 36 22 M 11 30 L 33 30 M 14 37 L 30 37" stroke="#6E4E22" strokeWidth={0.9} opacity={0.75} />
      <ellipse cx={22} cy={16} rx={16.4} ry={3.6} fill="none" stroke="#7A5226" strokeWidth={1.6} />
      <ellipse cx={22} cy={16} rx={16.4} ry={3.6} fill="none" stroke={FOIL_LIGHT} strokeWidth={0.4} opacity={0.5} />
      {/* The namlo strap. */}
      <path d="M8 16 C 6 6, 38 6, 36 16" stroke="#7A4E2A" strokeWidth={1.6} fill="none" opacity={0.85} />
    </svg>
  );
}

export function DokoTally({ hud }: { hud: TeaHudState }) {
  return (
    <div className="tg-tally" data-testid="tea-tally" data-basket={hud.basket}>
      <div className="flex items-center" style={{ gap: 8, padding: '5px 12px 6px 7px', borderRadius: 12, background: LABEL, boxShadow: FOIL_EDGE }}>
        <Doko count={hud.basket} total={hud.total} />
        <div style={{ lineHeight: 1 }}>
          <p className="tg-tally-label" style={{ fontFamily: BODY, fontSize: 8.5, fontWeight: 800, letterSpacing: '0.18em', color: 'rgba(251, 245, 230, 0.85)' }}>
            BASKET
          </p>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 23, fontWeight: 700, color: CREAM, fontVariantNumeric: 'lining-nums tabular-nums', marginTop: 2 }}>
            <span key={hud.basket} className={hud.basket > 0 ? 'tg-pop' : undefined}>{hud.basket}</span>
            <span style={{ fontSize: 13, fontWeight: 600, color: teaRgba(CREAM, 0.6) }}> / {hud.total}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The feet
// ---------------------------------------------------------------------------

function Footprint({ x, color }: { x: number; color: string }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <ellipse cx={0} cy={12} rx={4.4} ry={7.4} fill={color} />
      <ellipse cx={0} cy={22} rx={3.4} ry={3.8} fill={color} />
      {[-3.4, -1.2, 1, 3].map((tx, i) => <circle key={i} cx={tx} cy={3.4 - (i === 1 || i === 2 ? 1 : 0)} r={1.2 - i * 0.12} fill={color} />)}
    </g>
  );
}

/** A footprint lifted off the slope: raised, glowing, an arrow under it. */
function LiftedFootprint({ x, color, up, rising }: { x: number; color: string; up: boolean; rising: number }) {
  const dy = up ? -7 : -7 * rising;
  return (
    <g>
      <ellipse cx={x} cy={25.5} rx={4.6} ry={1.4} fill="rgba(0, 0, 0, 0.35)" opacity={up ? 1 : 0.4 + 0.6 * rising} />
      <g transform={`translate(0 ${dy.toFixed(1)})`} style={{ transition: 'transform 220ms ease' }}>
        {up ? <circle cx={x} cy={14} r={10} fill="rgba(245, 211, 107, 0.22)" /> : null}
        <Footprint x={x} color={color} />
      </g>
    </g>
  );
}

/** On one leg: the foot to lift rising, then the standing leg with the lifted foot floating above it. */
function OneLegChip({ hud }: { hud: TeaHudState }) {
  const lift = hud.liftFoot;
  const lifting = hud.stage === 'lift';
  // On the Ridge the foot stays up through the turn as well.
  const footStage = hud.stage === 'reach' || (hud.stage === 'turn' && hud.stance === 'oneLeg');
  const onOneLeg = footStage && hud.footUp && lift !== null;
  const moving = (hud.stage === 'reach' || hud.stage === 'turn' || hud.stage === 'back') && hud.feetMoving;
  const watching = hud.stage === 'reach' || hud.stage === 'turn' || hud.stage === 'back';
  let label: string;
  let word: string;
  let color: string;
  if (moving) {
    label = onOneLeg ? 'STANDING FOOT' : 'FEET';
    word = 'Still!';
    color = TERRACOTTA;
  } else if (lifting && lift) {
    label = 'LIFT';
    word = `${lift === 'left' ? 'Left' : 'Right'} foot`;
    color = FOIL_LIGHT;
  } else if (onOneLeg && lift) {
    label = 'ON ONE LEG';
    word = `${lift === 'left' ? 'Right' : 'Left'} leg`;
    color = LEAF_GOLD;
  } else if (footStage && lift) {
    label = 'FOOT UP';
    word = 'Lift it again';
    color = TERRACOTTA;
  } else {
    label = 'BOTH FEET';
    word = watching ? 'Down' : 'Together';
    color = watching ? LEAF_GOLD : teaRgba(CREAM, 0.7);
  }
  const standColor = moving ? TERRACOTTA : onOneLeg ? LEAF_GOLD : watching ? LEAF_GOLD : teaRgba(CREAM, 0.7);
  const liftColor = onOneLeg ? FOIL_LIGHT : lifting ? FOIL_LIGHT : standColor;
  const alarm = moving || (footStage && lift !== null && !hud.footUp && hud.msg === 'touchDown');
  return (
    <div className="tg-feet" data-testid="tea-feet" data-feet={moving ? 'moving' : onOneLeg ? 'one-leg' : lifting ? 'lifting' : 'still'}>
      <div className={`flex items-center${alarm ? ' tg-alarm' : ''}`} style={{ gap: 8, padding: '6px 12px 6px 9px', borderRadius: 12, background: LABEL, boxShadow: alarm ? undefined : FOIL_EDGE }}>
        <svg width={26} height={30} viewBox="-13 -5 26 32" aria-hidden="true" style={{ overflow: 'visible' }}>
          {(['left', 'right'] as const).map(f => {
            const x = f === 'left' ? -5.2 : 5.2;
            if (f === lift && (lifting || onOneLeg)) {
              return <LiftedFootprint key={f} x={x} color={liftColor} up={onOneLeg} rising={lifting ? hud.liftFrac : 0} />;
            }
            return <Footprint key={f} x={x} color={standColor} />;
          })}
          {lifting && lift ? (
            <path className="tg-arrow-up" d={`M${lift === 'left' ? -5.2 : 5.2} -4 l -3.4 3.6 h 2.2 v 3 h 2.4 v -3 h 2.2 Z`} fill={FOIL_LIGHT} />
          ) : null}
        </svg>
        <div style={{ lineHeight: 1 }}>
          <p className="tg-feet-label" style={{ fontFamily: BODY, fontSize: 8.5, fontWeight: 800, letterSpacing: '0.18em', color: moving ? TERRACOTTA : 'rgba(251, 245, 230, 0.85)' }}>
            {label}
          </p>
          <p style={{ fontFamily: SERIF, fontSize: 18, fontWeight: 600, fontStyle: 'italic', color, marginTop: 2, whiteSpace: 'nowrap' }}>
            {word}
          </p>
        </div>
      </div>
    </div>
  );
}

export function FeetChip({ hud }: { hud: TeaHudState }) {
  if (hud.stance !== 'twoFeet' && hud.stage !== 'intro' && hud.stage !== 'rest' && hud.stage !== 'ending') return <OneLegChip hud={hud} />;
  const watching = hud.stage === 'reach' || hud.stage === 'turn' || hud.stage === 'back';
  if (!watching && hud.stage !== 'ready') return null;
  const moving = watching && hud.feetMoving;
  const color = moving ? TERRACOTTA : watching ? LEAF_GOLD : teaRgba(CREAM, 0.7);
  return (
    <div className="tg-feet" data-testid="tea-feet" data-feet={moving ? 'moving' : 'still'}>
      <div className={`flex items-center${moving ? ' tg-alarm' : ''}`} style={{ gap: 8, padding: '6px 12px 6px 9px', borderRadius: 12, background: LABEL, boxShadow: moving ? undefined : FOIL_EDGE }}>
        <svg width={26} height={28} viewBox="-13 -1 26 28" aria-hidden="true">
          <Footprint x={-5.2} color={color} />
          <Footprint x={5.2} color={color} />
        </svg>
        <div style={{ lineHeight: 1 }}>
          <p className="tg-feet-label" style={{ fontFamily: BODY, fontSize: 8.5, fontWeight: 800, letterSpacing: '0.18em', color: moving ? TERRACOTTA : 'rgba(251, 245, 230, 0.85)' }}>
            FEET
          </p>
          <p style={{ fontFamily: SERIF, fontSize: 18, fontWeight: 600, fontStyle: 'italic', color, marginTop: 2, whiteSpace: 'nowrap' }}>
            {moving ? 'Still!' : 'Together'}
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
  alert: { eyebrow: 'STEADY NOW', accent: '#A4492A', edge: TERRACOTTA },
  action: { eyebrow: 'PLUCK', accent: LABEL_GREEN, edge: FOIL_GOLD },
  nudge: { eyebrow: 'WELL PLUCKED', accent: '#8A6414', edge: LEAF_GOLD },
};

function Arrow({ dir }: { dir: 'left' | 'right' }) {
  return (
    // The flip lives on the wrapper: the nudge animation owns the svg's own transform.
    <span data-arrow={dir} style={{ display: 'inline-flex', flex: '0 0 auto', transform: dir === 'right' ? 'scaleX(-1)' : undefined }}>
      <svg width={48} height={36} viewBox="0 0 48 36" aria-hidden="true" className="tg-arrow">
        <path d="M3 18 L 20 3 L 20 11 L 45 11 L 45 25 L 20 25 L 20 33 Z" fill={TEA} stroke={TEA_DEEP} strokeWidth={1.4} strokeLinejoin="round" />
        <path d="M8 18 L 18 9" stroke="#D6F28A" strokeWidth={1.4} strokeLinecap="round" opacity={0.9} />
        {/* A sprig riding on the arrow's tail. */}
        <path d="M40 11 C 38 6, 40 3, 43 2 C 44 5, 43 8, 40 11 Z" fill={FLUSH} />
      </svg>
    </span>
  );
}

/** Over the shoulder: a curl from a shoulder up and back, to the basket. */
function Curl({ dir }: { dir: 'left' | 'right' }) {
  return (
    <span style={{ display: 'inline-flex', flex: '0 0 auto', transform: dir === 'right' ? 'scaleX(-1)' : undefined }}>
      <svg width={48} height={40} viewBox="0 0 48 40" aria-hidden="true">
        <circle cx={30} cy={12} r={6} fill="none" stroke={LABEL_GREEN} strokeWidth={2} />
        <path d="M18 38 C 18 26, 22 22, 30 22 C 38 22, 42 26, 42 38" fill="none" stroke={LABEL_GREEN} strokeWidth={2} />
        <g className="tg-curl">
          <path d="M14 26 C 6 18, 10 6, 22 4" fill="none" stroke={TERRACOTTA} strokeWidth={2.6} strokeLinecap="round" />
          <path d="M19 0 L 25 4 L 19 8 Z" fill={TERRACOTTA} />
        </g>
      </svg>
    </span>
  );
}

/** Lift: a foot rising off the slope, the leg it belongs to bending at the knee. */
function LiftIcon({ foot }: { foot: 'left' | 'right' }) {
  return (
    <span style={{ display: 'inline-flex', flex: '0 0 auto', transform: foot === 'right' ? 'scaleX(-1)' : undefined }}>
      <svg width={46} height={44} viewBox="0 0 46 44" aria-hidden="true" style={{ overflow: 'visible' }}>
        <path d="M2 41 h 42" stroke={TEA_DEEP} strokeWidth={1.6} strokeLinecap="round" opacity={0.5} />
        <path d="M30 4 v 37" stroke={LABEL_GREEN} strokeWidth={3.2} strokeLinecap="round" />
        <path d="M30 41 h 6" stroke={LABEL_GREEN} strokeWidth={3.2} strokeLinecap="round" />
        <g className="tg-foot-rise">
          <path d="M22 4 L 18 20 L 14 30 h -6" stroke={TERRACOTTA} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <ellipse cx={11} cy={36} rx={6} ry={1.4} fill="rgba(0, 0, 0, 0.18)" />
        </g>
        <path d="M5 26 l 3.4 -4.4 l 3.4 4.4 M 8.4 22 v 8" stroke={FLUSH} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
    </span>
  );
}

interface CuePayload {
  cue?: string;
  side?: 'left' | 'right' | null;
  liftFoot?: 'left' | 'right' | null;
}

export interface TeaCueCardProps {
  message: GameMessage | null;
  /** Silence the tier-1 voice (the shell's pause menu is open). */
  speak?: boolean;
}

export function TeaCueCard({ message, speak = true }: TeaCueCardProps) {
  useMessageVoice(message, speak, true);
  if (!message) return null;
  const tone = TONE[message.tone ?? 'action'];
  const payload = (message.payload ?? {}) as CuePayload;
  const arrow = (payload.cue === 'reach' || payload.cue === 'further') && payload.side ? payload.side : null;
  const curl = payload.cue === 'turn' && payload.side ? payload.side : null;
  const lift = (payload.cue === 'lift' || payload.cue === 'liftHint') && payload.liftFoot ? payload.liftFoot : null;
  const dir = arrow ?? curl ?? (lift && payload.side ? payload.side : null);
  const eyebrow = message.tier === 1 ? 'HOLD ON'
    : payload.cue === 'turn' ? 'INTO THE BASKET'
      : payload.cue === 'stand' || payload.cue === 'front' || payload.cue === 'nextSoon' ? 'STAND TALL'
        : payload.cue === 'feet' ? 'FEET STILL'
          : payload.cue === 'lift' || payload.cue === 'liftHint' ? 'ON ONE LEG'
            : payload.cue === 'touchDown' ? 'FOOT UP'
              : payload.cue === 'twoFeet' ? 'BOTH FEET'
                : payload.cue === 'outOfReach' || payload.cue === 'noTurn' ? 'NEXT BUSH'
                  : tone.eyebrow;
  return (
    <div key={message.key} className={`tg-cue${dir === 'right' ? ' tg-cue-right' : ''}`} role="status" aria-live="polite" data-testid="tea-cue" data-cue={payload.cue ?? ''}>
      <div style={{
        position: 'relative', padding: '14px 18px 13px 22px', borderRadius: 8,
        background: 'radial-gradient(120% 90% at 0% 0%, rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0) 60%), linear-gradient(176deg, #FCF7EA 0%, #F4EBD3 72%, #EADDBC 100%)',
        boxShadow: `0 0 0 1.5px ${tone.edge}, inset 0 0 0 4px rgba(252, 247, 234, 0.9), inset 0 0 0 5px ${teaRgba(tone.edge === FOIL_GOLD ? '#B99A4A' : tone.edge, 0.45)}, 0 14px 30px rgba(4, 18, 10, 0.5)`,
      }}>
        {/* The tea tag's string hole. */}
        <span aria-hidden="true" style={{
          position: 'absolute', left: 8, top: '50%', width: 7, height: 7, marginTop: -3.5, borderRadius: 999,
          background: 'radial-gradient(circle at 40% 40%, #CDBE9A, #8C7A52)', boxShadow: 'inset 0 1px 1px rgba(0, 0, 0, 0.35)',
        }} />
        <div className="flex items-center" style={{ gap: 12, flexDirection: dir === 'right' ? 'row-reverse' : 'row' }}>
          {arrow ? <Arrow dir={arrow} /> : curl ? <Curl dir={curl} /> : lift ? <LiftIcon foot={lift} /> : null}
          <div style={{ minWidth: 0, flex: 1, textAlign: dir === 'right' ? 'right' : 'left' }}>
            <p style={{ fontFamily: BODY, fontSize: 9.5, fontWeight: 800, letterSpacing: '0.2em', color: tone.accent, lineHeight: 1 }}>{eyebrow}</p>
            <p className="tg-cue-text" style={{ fontFamily: SERIF, fontSize: 28, fontWeight: 600, color: INK, lineHeight: 1.06, marginTop: 5, textWrap: 'balance' }}>
              {message.text}
            </p>
          </div>
        </div>
        {message.detail ? (
          <p className="tg-cue-detail" style={{ fontFamily: BODY, fontSize: 12.5, color: 'rgba(30, 42, 34, 0.76)', marginTop: 6, lineHeight: 1.35, textAlign: dir === 'right' ? 'right' : 'left' }}>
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

export function RestCard({ hud }: { hud: TeaHudState }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const next = hud.msg === 'nextSoon';
  const oneLeg = hud.stance !== 'twoFeet';
  return (
    <div className="tg-cue" role="status" aria-live="polite" data-testid="tea-rest">
      <div className="flex items-center" style={{ gap: 14, padding: '14px 18px', borderRadius: 14, background: LABEL, boxShadow: FOIL_EDGE }}>
        <svg width={64} height={64} viewBox="0 0 64 64" aria-hidden="true" style={{ flex: '0 0 auto' }}>
          <circle cx={32} cy={32} r={r} fill="none" stroke="rgba(251, 245, 230, 0.18)" strokeWidth={4} />
          <circle cx={32} cy={32} r={r} fill="none" stroke={LEAF_GOLD} strokeWidth={4} strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c * (1 - hud.restFrac)} transform="rotate(-90 32 32)" style={{ transition: 'stroke-dashoffset 900ms linear' }} />
          <g className="tg-breathe">
            {[0, 72, 144, 216, 288].map(a => (
              <path key={a} d="M32 32 C 28 26, 29 19, 32 15 C 35 19, 36 26, 32 32 Z" transform={`rotate(${a} 32 32)`} fill={a % 144 === 0 ? FLUSH : TEA_LIGHT} opacity={0.92} />
            ))}
            <circle cx={32} cy={32} r={3.4} fill={LEAF_GOLD} />
          </g>
        </svg>
        <div style={{ minWidth: 0 }}>
          <p style={{ fontFamily: BODY, fontSize: 9.5, fontWeight: 800, letterSpacing: '0.2em', color: FOIL_LIGHT, lineHeight: 1 }}>
            {next ? 'GET READY' : `HALFWAY · ${hud.basket} IN THE BASKET`}
          </p>
          <p className="tg-cue-text" style={{ fontFamily: SERIF, fontSize: 26, fontWeight: 600, fontStyle: 'italic', color: CREAM, lineHeight: 1.05, marginTop: 5 }}>
            {next ? (oneLeg ? 'Both feet down, face the front' : 'Feet together, face the front') : 'Rest, and breathe'}
          </p>
          <p className="tg-cue-detail" style={{ fontFamily: BODY, fontSize: 12.5, color: 'rgba(251, 245, 230, 0.78)', marginTop: 5, lineHeight: 1.35 }}>
            {next
              ? `Arms relaxed by your sides. ${hud.total - hud.n + 1} more to pluck.`
              : oneLeg ? 'Both feet down, arms loose. Let your legs settle; the mist climbs out of the valley.' : 'Let your arms hang loose. The mist drifts up the valley.'}
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The whole playing HUD
// ---------------------------------------------------------------------------

export interface TeaPlayHudProps {
  hud: TeaHudState;
  poseLost: boolean;
  levelNumber: number;
  levelName: string;
  speak?: boolean;
}

export function TeaPlayHud({ hud, poseLost, levelNumber, levelName, speak = true }: TeaPlayHudProps) {
  const message = teaMessage(hud, poseLost);
  const resting = hud.stage === 'rest' && !poseLost && !hud.held;
  return (
    <>
      <EstatePlate levelNumber={levelNumber} levelName={levelName} hud={hud} />
      <DokoTally hud={hud} />
      <FeetChip hud={hud} />
      {resting ? <RestCard hud={hud} /> : <TeaCueCard message={message} speak={speak} />}
    </>
  );
}
