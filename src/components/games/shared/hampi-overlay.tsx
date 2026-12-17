'use client';

/**
 * hampi-overlay.tsx — the Boulders of Hampi game layer's HUD, for every
 * level.
 *
 * Every piece is cut from the dark granite of the ruins and edged in temple
 * gold, its writing in the cream of an old inscription.
 *
 *   StonePlate   top left beside the pause button: ಹಂಪಿ · Boulders of Hampi,
 *                the level, and a pebble per landing, a row for each leg
 *                (gold when the landing was still, pale ochre when it never
 *                went still, terracotta with a splash when it slid, a ring
 *                when the rock was never reached).
 *   SunDial      top right under the exit button: the sun over the river,
 *                one step higher for each still landing, and the count.
 *   FootChip     under the dial: the foot to land on; in the hold, the free
 *                foot up (gold) or down (terracotta).
 *   HampiCueCard the one message: for a step, a big arrow to the rock's side;
 *                in the hold, a ring filling through the three seconds. Speaks
 *                tier 1 through the shared message voice (the engine speaks
 *                everything else).
 *   RestCard     the breather: a ring filling slowly.
 *   HampiChrome  scoped styles: restyles the shell's pause and exit buttons
 *                ONLY while a Boulders of Hampi layer is mounted.
 *
 * Everything shown is the engine's own state; nothing here counts anything.
 * No clock is ever shown.
 */
import React from 'react';
import { useMessageVoice } from '@/components/games/shared/game-message-slot';
import type { GameMessage } from '@/lib/game/game-message';
import { hampiMessage, type HampiCue, type HampiHudState } from '@/lib/hampi/hampi-hud';
import {
  CREAM, CREAM_DIM, GOLD, GOLD_DEEP, GOLD_LIGHT, GRANITE, GRANITE_SHADE, OCHRE_PALE, SKY_APRICOT, SKY_LILAC, SKY_ROSE, SPLASH, STONE, STONE_DEEP,
  STONE_MID, SUN, TERRACOTTA, hampiRgba,
} from '@/lib/hampi/hampi-palette';
import { HAMPI_DISPLAY, HAMPI_KANNADA } from './hampi-fonts';

const BODY = 'var(--font-inter), Inter, system-ui, sans-serif';
const DISPLAY = `${HAMPI_DISPLAY}, Georgia, serif`;
const KANNADA = `${HAMPI_KANNADA}, serif`;
const SLAB = `radial-gradient(140% 120% at 15% 0%, rgba(255, 220, 190, 0.13), rgba(255, 220, 190, 0) 50%), linear-gradient(175deg, ${STONE} 0%, ${STONE_DEEP} 100%)`;
const GOLD_EDGE = `0 0 0 1.5px ${GOLD}, 0 0 0 4px ${STONE_DEEP}, 0 0 0 5px ${hampiRgba(GOLD, 0.45)}, 0 14px 28px rgba(20, 8, 4, 0.45)`;

/** The attribute the layer root carries, so the chrome styles can scope to it. */
export const HAMPI_LAYER_ATTR = 'data-hampi-layer';

const CSS = `
.iso:has([${HAMPI_LAYER_ATTR}]) [data-testid="pause-button"] {
  width: 52px !important; height: 52px !important;
  left: 16px !important; top: calc(16px + env(safe-area-inset-top, 0px)) !important;
  border-radius: 16px !important;
  background: linear-gradient(175deg, ${STONE_MID}, ${STONE_DEEP}) !important;
  border: 1.5px solid ${GOLD} !important;
  color: ${CREAM} !important;
  box-shadow: 0 0 0 3px rgba(30, 14, 10, 0.9), 0 10px 24px rgba(20, 8, 4, 0.45) !important;
}
.iso:has([${HAMPI_LAYER_ATTR}]) [data-testid="pause-button"] svg { width: 20px; height: 20px; stroke-width: 0; }
.iso:has([${HAMPI_LAYER_ATTR}]) [data-testid="pause-button"] svg rect { fill: currentColor; rx: 1.5px; }
.iso:has([${HAMPI_LAYER_ATTR}]) button.absolute[aria-label="Exit"] {
  width: 42px !important; height: 42px !important;
  top: calc(16px + env(safe-area-inset-top, 0px)) !important; right: 16px !important;
  background: linear-gradient(175deg, ${STONE_MID}, ${STONE_DEEP}) !important;
  border: 1.5px solid ${hampiRgba(GOLD, 0.85)} !important;
  color: ${CREAM} !important;
  box-shadow: 0 8px 20px rgba(20, 8, 4, 0.4) !important;
}
.iso:has([${HAMPI_LAYER_ATTR}]) [data-testid="pause-button"]:hover,
.iso:has([${HAMPI_LAYER_ATTR}]) button.absolute[aria-label="Exit"]:hover { border-color: ${GOLD_LIGHT} !important; }
.hp-plate { position: absolute; left: 82px; top: calc(14px + env(safe-area-inset-top, 0px)); z-index: 20; pointer-events: none; }
.hp-dial { position: absolute; right: 16px; top: calc(70px + env(safe-area-inset-top, 0px)); z-index: 20; pointer-events: none; }
.hp-foot { position: absolute; right: 16px; top: calc(150px + env(safe-area-inset-top, 0px)); z-index: 20; pointer-events: none; }
.hp-cue { position: absolute; left: 22px; top: 50%; transform: translateY(-50%); width: min(350px, 30vw);
  z-index: 30; pointer-events: none; animation: hp-cue-in 260ms cubic-bezier(.2,.8,.2,1) 1 both; }
.hp-cue-right { left: auto; right: 22px; }
@keyframes hp-cue-in { from { opacity: 0; transform: translateY(calc(-50% + 12px)) scale(0.96); } to { opacity: 1; transform: translateY(-50%); } }
@keyframes hp-cue-in-bottom { from { opacity: 0; transform: translateY(12px) scale(0.97); } to { opacity: 1; transform: none; } }
@keyframes hp-arrow-l { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(-7px); } }
@keyframes hp-arrow-r { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(7px); } }
@keyframes hp-pip-now { 0%, 100% { filter: drop-shadow(0 0 0 rgba(255, 198, 92, 0)); } 50% { filter: drop-shadow(0 0 5px rgba(255, 198, 92, 0.95)); } }
@keyframes hp-pop { 0% { transform: scale(1.5); } 100% { transform: scale(1); } }
@keyframes hp-breathe { 0%, 100% { transform: scale(0.86); opacity: 0.75; } 50% { transform: scale(1.06); opacity: 1; } }
@keyframes hp-foot-up { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
@keyframes hp-alarm { 0%, 100% { box-shadow: 0 0 0 1.5px ${TERRACOTTA}, 0 0 0 4px ${STONE_DEEP}, 0 0 0 5px rgba(217, 113, 78, 0.6), 0 14px 28px rgba(20, 8, 4, 0.45); }
  50% { box-shadow: 0 0 0 2.5px ${TERRACOTTA}, 0 0 0 4px ${STONE_DEEP}, 0 0 14px 6px rgba(217, 113, 78, 0.6), 0 14px 28px rgba(20, 8, 4, 0.45); } }
.hp-arrow-l { animation: hp-arrow-l 1s ease-in-out infinite; }
.hp-arrow-r { animation: hp-arrow-r 1s ease-in-out infinite; }
.hp-pip-now { animation: hp-pip-now 1.6s ease-in-out infinite; }
.hp-pop { display: inline-block; animation: hp-pop 480ms cubic-bezier(.2,.8,.2,1) 1; }
.hp-breathe { animation: hp-breathe 5s ease-in-out infinite; transform-origin: 50% 50%; }
.hp-foot-up { animation: hp-foot-up 1.2s ease-in-out infinite; transform-box: fill-box; }
.hp-alarm { animation: hp-alarm 0.9s ease-in-out infinite; }
.hp-plate-short { display: none !important; }
@media (max-aspect-ratio: 1/1) {
  .hp-plate { left: 76px; top: calc(12px + env(safe-area-inset-top, 0px)); max-width: calc(100vw - 76px - 66px); }
  .hp-plate-inner { padding: 6px 10px 7px !important; }
  .hp-plate-en { display: none !important; }
  .hp-plate-name { font-size: 19px !important; }
  .hp-pips { gap: 4px !important; }
  .hp-pips svg { width: 12px; height: 10px; }
  .hp-dial { display: none; }
  .hp-plate-count { display: inline-flex !important; }
  .hp-foot { right: 10px; top: calc(66px + env(safe-area-inset-top, 0px)); }
  .hp-foot-label { display: none; }
  .hp-cue, .hp-cue-right { left: 10px; right: 10px; width: auto; top: auto; bottom: calc(10px + env(safe-area-inset-bottom, 0px)); transform: none; animation-name: hp-cue-in-bottom; }
  .hp-cue-inner { padding: 9px 12px 9px 10px !important; gap: 10px !important; border-radius: 14px !important; }
  .hp-cue-icon svg { width: 36px; height: 36px; }
  .hp-cue-text { font-size: 20px !important; }
  .hp-cue-detail { font-size: 11.5px !important; margin-top: 3px !important; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
}
@media (prefers-reduced-motion: reduce) {
  .hp-arrow-l, .hp-arrow-r, .hp-pip-now, .hp-pop, .hp-cue, .hp-breathe, .hp-foot-up, .hp-alarm { animation: none; }
}
`;

export function HampiChrome(): React.ReactElement {
  return <style dangerouslySetInnerHTML={{ __html: CSS }} />;
}

// ---------------------------------------------------------------------------
// A pebble per landing
// ---------------------------------------------------------------------------

type PipState = 'c' | 'u' | 's' | 'm' | 'now' | 'next';

/** A tiny granite boulder: one per landing. */
function Pip({ state }: { state: PipState }) {
  const shape = 'M2 10.5 C 1 7, 3 3.2, 7 2.4 C 10.5 1.8, 14 4, 14 7.6 C 14 10.2, 12.2 11.4, 8 11.4 C 4.6 11.4, 2.6 11.4, 2 10.5 Z';
  if (state === 'next' || state === 'now') {
    return (
      <svg width={15} height={12} viewBox="0 0 16 13" className={state === 'now' ? 'hp-pip-now' : undefined} aria-hidden="true">
        <path d={shape} fill={state === 'now' ? hampiRgba(SUN, 0.28) : 'rgba(248, 235, 208, 0.08)'} stroke={state === 'now' ? GOLD_LIGHT : 'rgba(248, 235, 208, 0.42)'} strokeWidth={1.2} />
      </svg>
    );
  }
  if (state === 'm') {
    return (
      <svg width={15} height={12} viewBox="0 0 16 13" aria-hidden="true">
        <path d={shape} fill="none" stroke="rgba(248, 235, 208, 0.55)" strokeWidth={1.2} strokeDasharray="2 1.6" />
      </svg>
    );
  }
  const fill = state === 'c' ? GOLD : state === 'u' ? OCHRE_PALE : TERRACOTTA;
  return (
    <svg width={15} height={12} viewBox="0 0 16 13" className="hp-pop" aria-hidden="true">
      <path d={shape} fill={fill} stroke={state === 'c' ? GOLD_LIGHT : 'rgba(30, 14, 10, 0.5)'} strokeWidth={0.8} />
      {state === 'c' ? <path d="M5 4.6 C 6.5 3.6, 9 3.4, 10.5 4.4" stroke="#FFF4C8" strokeWidth={1.1} fill="none" strokeLinecap="round" /> : null}
      {state === 's' ? <path d="M8 3 L 7 6.5 L 9 7.5 L 8 10.5" stroke="rgba(30, 14, 10, 0.75)" strokeWidth={1} fill="none" /> : null}
    </svg>
  );
}

function legRow(hud: HampiHudState, leg: 'l' | 'r', perLeg: number): PipState[] {
  const filed: PipState[] = [];
  for (let i = 0; i < hud.pips.length; i++) if (hud.pipLegs[i] === leg) filed.push(hud.pips[i] as PipState);
  const out: PipState[] = filed.slice(0, Math.max(perLeg, filed.length));
  const nowLeg = hud.landLeg === 'left' ? 'l' : hud.landLeg === 'right' ? 'r' : null;
  const live = hud.stage === 'lit' || hud.stage === 'hold';
  while (out.length < perLeg) out.push(live && nowLeg === leg && out.length === filed.length ? 'now' : 'next');
  return out;
}

function StonePlate({ levelNumber, levelName, hud }: { levelNumber: number; levelName: string; hud: HampiHudState }) {
  const perLeg = Math.max(1, Math.round(hud.total / 2));
  const rows: { leg: 'l' | 'r'; label: string }[] = [{ leg: 'l', label: 'L' }, { leg: 'r', label: 'R' }];
  return (
    <div className="hp-plate" data-testid="hampi-plate">
      <div className="hp-plate-inner" style={{ background: SLAB, boxShadow: GOLD_EDGE, borderRadius: 14, padding: '8px 14px 9px', color: CREAM }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <span className="hp-plate-name" style={{ fontFamily: KANNADA, fontSize: 22, color: GOLD_LIGHT, lineHeight: 1.15 }}>ಹಂಪಿ</span>
          <span style={{ fontFamily: BODY, fontSize: 10.5, fontWeight: 800, letterSpacing: '0.08em', background: GOLD, color: STONE_DEEP, borderRadius: 6, padding: '2px 6px', lineHeight: 1.2 }}>
            L{levelNumber}
          </span>
          <span className="hp-plate-en" style={{ fontFamily: DISPLAY, fontSize: 12.5, fontWeight: 600, letterSpacing: '0.06em', color: CREAM_DIM, whiteSpace: 'nowrap' }}>
            Boulders of Hampi · {levelName}
          </span>
          {/* In a narrow frame the sun dial is folded into the plate: the still landings, beside the name. */}
          <span className="hp-plate-count" style={{ display: 'none', alignItems: 'baseline', gap: 2, marginLeft: 2, fontFamily: DISPLAY, lineHeight: 1 }}>
            <svg width={14} height={14} viewBox="0 0 14 14" aria-hidden="true" style={{ alignSelf: 'center', marginRight: 2 }}>
              <circle cx={7} cy={7} r={4} fill={SUN} />
              {[0, 45, 90, 135, 180, 225, 270, 315].map(a => (
                <path key={a} d="M7 0.6 V 2.2" stroke={SUN} strokeWidth={1.2} strokeLinecap="round" transform={`rotate(${a} 7 7)`} />
              ))}
            </svg>
            <span key={hud.gold} className="hp-pop" style={{ fontSize: 17, fontWeight: 700, color: GOLD_LIGHT }}>{hud.gold}</span>
            <span style={{ fontSize: 11, fontWeight: 600, color: CREAM_DIM }}>/{hud.total}</span>
          </span>
        </div>
        <div style={{ display: 'grid', gap: 3, marginTop: 5 }}>
          {rows.map(row => (
            <div key={row.leg} className="hp-pips" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ fontFamily: BODY, fontSize: 9.5, fontWeight: 800, color: CREAM_DIM, width: 10, letterSpacing: '0.04em' }}>{row.label}</span>
              {legRow(hud, row.leg, perLeg).map((s, i) => <Pip key={`${row.leg}${i}${s}`} state={s} />)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The sun over the river
// ---------------------------------------------------------------------------

function SunDial({ hud }: { hud: HampiHudState }) {
  const p = hud.total > 0 ? Math.min(1, hud.gold / hud.total) : 0;
  // From low on the left of the horizon up toward the top: the sun's climb this morning.
  const a = Math.PI * (1 - 0.62 * p) - 0.08;
  const sx = 34 + Math.cos(a) * 24;
  const sy = 34 - Math.sin(a) * 24;
  return (
    <div className="hp-dial" data-testid="hampi-dial">
      <div style={{ background: SLAB, boxShadow: GOLD_EDGE, borderRadius: 14, padding: '7px 12px 7px 8px', display: 'flex', alignItems: 'center', gap: 9, color: CREAM }}>
        <svg width={68} height={40} viewBox="0 0 68 40" aria-hidden="true">
          <defs>
            <linearGradient id="hpDialSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={p > 0.5 ? '#8EB9D6' : SKY_LILAC} />
              <stop offset="0.7" stopColor={p > 0.5 ? SKY_APRICOT : SKY_ROSE} />
              <stop offset="1" stopColor="#FFD9A0" />
            </linearGradient>
            <clipPath id="hpDialClip"><path d="M6 34 A 28 28 0 0 1 62 34 Z" /></clipPath>
          </defs>
          <path d="M6 34 A 28 28 0 0 1 62 34 Z" fill="url(#hpDialSky)" stroke={hampiRgba(GOLD, 0.7)} strokeWidth={1} />
          <g clipPath="url(#hpDialClip)">
            <circle cx={sx} cy={sy} r={9} fill="rgba(255, 220, 140, 0.35)" style={{ transition: 'all 1.6s cubic-bezier(.3,.7,.3,1)' }} />
            <circle cx={sx} cy={sy} r={5} fill={SUN} stroke="#FFF2C8" strokeWidth={1} style={{ transition: 'all 1.6s cubic-bezier(.3,.7,.3,1)' }} />
            {/* The gopuram across the river. */}
            <path d="M44 34 L 45.5 22 L 50.5 22 L 52 34 Z M45 22 L 51 22 L 50.4 20 L 45.6 20 Z" fill={GRANITE_SHADE} />
            <path d="M8 34 C 14 28, 20 30, 24 27 C 28 25, 31 30, 36 34 Z" fill={GRANITE} opacity={0.85} />
          </g>
          <path d="M3 34 H 65" stroke={hampiRgba('#A8CDD0', 0.9)} strokeWidth={2} />
          <path d="M10 37.5 H 26 M32 37.5 H 56" stroke={hampiRgba('#A8CDD0', 0.5)} strokeWidth={1} />
        </svg>
        <div style={{ textAlign: 'left' }}>
          <div style={{ fontFamily: DISPLAY, lineHeight: 1 }}>
            <span key={hud.gold} className="hp-pop" style={{ fontSize: 28, fontWeight: 700, color: GOLD_LIGHT }}>{hud.gold}</span>
            <span style={{ fontSize: 15, fontWeight: 600, color: CREAM_DIM }}> / {hud.total}</span>
          </div>
          <div className="hp-dial-label" style={{ fontFamily: BODY, fontSize: 10, fontWeight: 700, letterSpacing: '0.14em', color: CREAM_DIM, marginTop: 3 }}>STILL LANDINGS</div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The feet
// ---------------------------------------------------------------------------

function FootPrint({ x, lifted, color, glow }: { x: number; lifted: boolean; color: string; glow: boolean }) {
  return (
    // The animation is on the inner group: a CSS animation would replace the outer group's placing transform.
    <g transform={`translate(${x} ${lifted ? -4 : 0})`}>
      <g className={lifted ? 'hp-foot-up' : undefined}>
        {glow ? <ellipse cx={8} cy={13} rx={9} ry={11} fill={hampiRgba(SUN, 0.35)} /> : null}
        <path d="M8 4 C 12 4, 13 9, 12.5 14 C 12 19, 10.5 22, 8 22 C 5.5 22, 4 19, 3.6 14 C 3 9, 4 4, 8 4 Z" fill={color} />
        {[3.4, 5.6, 8, 10.4, 12.4].map((cx, i) => <circle key={i} cx={cx} cy={2.4 - (i === 2 ? 0.6 : i === 1 || i === 3 ? 0.3 : 0)} r={i === 2 ? 1.5 : 1.2} fill={color} />)}
      </g>
    </g>
  );
}

function FootChip({ hud }: { hud: HampiHudState }) {
  const live = hud.stage === 'lit' || hud.stage === 'hold' || hud.stage === 'place';
  if (!live || !hud.landLeg) return null;
  const land = hud.landLeg;
  const free = land === 'left' ? 'right' : 'left';
  const holding = hud.stage === 'hold' || hud.stage === 'place';
  const freeDown = holding && !hud.freeUp;
  // The player's left shows on the screen's left (the picture is a mirror).
  const colorOf = (f: 'left' | 'right') => {
    if (f === land) return holding ? GOLD : CREAM;
    return freeDown ? TERRACOTTA : holding ? GOLD_LIGHT : 'rgba(248, 235, 208, 0.45)';
  };
  const label = hud.stage === 'lit'
    ? hud.mode === 'leap' ? `Leap onto your ${land} foot` : `Land on your ${land} foot`
    : freeDown ? `${free === 'left' ? 'Left' : 'Right'} foot up` : `On your ${land} leg`;
  return (
    <div className="hp-foot" data-testid="hampi-foot">
      <div className={freeDown ? 'hp-alarm' : undefined} style={{ background: SLAB, boxShadow: GOLD_EDGE, borderRadius: 14, padding: '7px 12px 6px 9px', display: 'flex', alignItems: 'center', gap: 9, color: CREAM }}>
        <svg width={40} height={30} viewBox="0 -6 40 30" aria-hidden="true">
          <FootPrint x={2} lifted={holding && free === 'left' && hud.freeUp} color={colorOf('left')} glow={hud.stage === 'lit' && land === 'left'} />
          <FootPrint x={22} lifted={holding && free === 'right' && hud.freeUp} color={colorOf('right')} glow={hud.stage === 'lit' && land === 'right'} />
        </svg>
        <span className="hp-foot-label" style={{ fontFamily: DISPLAY, fontSize: 13.5, fontWeight: 600, color: freeDown ? '#FFC9B4' : CREAM, whiteSpace: 'nowrap' }}>{label}</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The cue card
// ---------------------------------------------------------------------------

function CueIcon({ cue, side, holdFrac, steady, leap }: { cue: HampiCue; side: 'left' | 'right'; holdFrac: number; steady: boolean; leap: boolean }) {
  if ((cue === 'step' && leap) || cue === 'leapNext') {
    // A leap: a dotted arc rising off one rock and landing on the other, its arrowhead toward the lit side.
    const left = side === 'left';
    return (
      <svg width={58} height={42} viewBox="0 0 58 42" className={cue === 'step' ? (left ? 'hp-arrow-l' : 'hp-arrow-r') : undefined} aria-hidden="true">
        <g transform={left ? 'translate(58 0) scale(-1 1)' : undefined}>
          <ellipse cx={11} cy={36} rx={9} ry={3.2} fill={GRANITE} stroke={hampiRgba(GOLD, 0.7)} strokeWidth={1} />
          <ellipse cx={47} cy={36} rx={9} ry={3.2} fill={hampiRgba(SUN, 0.45)} stroke={GOLD_LIGHT} strokeWidth={1.2} />
          <path d="M11 31 Q 29 -2 45 27" fill="none" stroke={GOLD} strokeWidth={3.4} strokeLinecap="round" strokeDasharray="0.1 6.2" />
          <path d="M11 31 Q 29 -2 45 27" fill="none" stroke={hampiRgba(GOLD_LIGHT, 0.35)} strokeWidth={1.4} strokeLinecap="round" />
          <path d="M38.5 24.5 L 46.5 29.5 L 47.5 20 Z" fill={GOLD} stroke={GOLD_DEEP} strokeWidth={1} strokeLinejoin="round" />
        </g>
      </svg>
    );
  }
  if (cue === 'step' || cue === 'onto') {
    const left = side === 'left';
    return (
      <svg width={54} height={40} viewBox="0 0 54 40" className={left ? 'hp-arrow-l' : 'hp-arrow-r'} aria-hidden="true">
        <g transform={left ? undefined : 'translate(54 0) scale(-1 1)'}>
          <path d="M3 20 L 22 3 L 22 12 L 50 12 L 50 28 L 22 28 L 22 37 Z" fill={GOLD} stroke={GOLD_DEEP} strokeWidth={1.4} strokeLinejoin="round" />
          <path d="M8 20 L 20 9" stroke="#FFF2C8" strokeWidth={1.6} strokeLinecap="round" opacity={0.7} />
        </g>
      </svg>
    );
  }
  if (cue === 'hold' || cue === 'gold') {
    const f = cue === 'gold' ? 1 : holdFrac;
    const R = 16;
    const C = 2 * Math.PI * R;
    return (
      <svg width={44} height={44} viewBox="0 0 44 44" aria-hidden="true">
        <circle cx={22} cy={22} r={R} fill="none" stroke="rgba(248, 235, 208, 0.18)" strokeWidth={5} />
        <circle cx={22} cy={22} r={R} fill="none" stroke={steady || cue === 'gold' ? GOLD_LIGHT : SUN} strokeWidth={5} strokeLinecap="round"
          strokeDasharray={`${(C * f).toFixed(1)} ${C.toFixed(1)}`} transform="rotate(-90 22 22)" style={{ transition: 'stroke-dasharray 120ms linear' }} />
        <circle cx={22} cy={22} r={7} fill={steady || cue === 'gold' ? GOLD : 'rgba(255, 198, 92, 0.35)'} />
      </svg>
    );
  }
  if (cue === 'footDown' || cue === 'hop' || cue === 'stumble' || cue === 'handsOff') {
    return (
      <svg width={44} height={40} viewBox="0 0 44 40" aria-hidden="true">
        <path d="M6 34 C 10 30, 34 30, 38 34" stroke={SPLASH} strokeWidth={2.4} fill="none" strokeLinecap="round" />
        {[-14, -6, 2, 10].map((dx, i) => <path key={i} d={`M22 30 Q ${22 + dx * 0.5} ${18 - (i % 2) * 6} ${22 + dx} ${10 + (i % 2) * 4}`} stroke={SPLASH} strokeWidth={2.2} fill="none" strokeLinecap="round" />)}
        <circle cx={22} cy={6} r={2.2} fill={TERRACOTTA} />
      </svg>
    );
  }
  // place, liftFree, otherLeg, hands, unsettled, missed, nextSoon: a footprint on a rock.
  return (
    <svg width={44} height={40} viewBox="0 0 44 40" aria-hidden="true">
      <ellipse cx={22} cy={30} rx={19} ry={6.5} fill={GRANITE} stroke={GOLD} strokeWidth={1} />
      <path d="M22 13 C 26 13, 27 18, 26.5 23 C 26 27, 24.5 30, 22 30 C 19.5 30, 18 27, 17.6 23 C 17 18, 18 13, 22 13 Z" fill={GOLD_LIGHT} />
      {[17.6, 19.8, 22, 24.2, 26.4].map((cx, i) => <circle key={i} cx={cx} cy={10.6 - (i === 2 ? 0.6 : 0)} r={1.3} fill={GOLD_LIGHT} />)}
    </svg>
  );
}

function HampiCueCard({ message, hud, speak }: { message: GameMessage | null; hud: HampiHudState; speak: boolean }) {
  useMessageVoice(message, speak);
  if (!message) return null;
  const payload = (message.payload ?? {}) as { cue?: HampiCue; landLeg?: 'left' | 'right' | null; foot?: 'left' | 'right' | null };
  const cue = payload.cue ?? null;
  const alert = message.tone === 'alert';
  const praise = message.tone === 'nudge';
  const side: 'left' | 'right' = (cue === 'onto' ? payload.foot : payload.landLeg) ?? 'right';
  // In a wide frame a step cue stands on the side of the step; everything else on the left.
  const onRight = (cue === 'step' || cue === 'onto') && side === 'right';
  return (
    <div key={message.key} className={`hp-cue${onRight ? ' hp-cue-right' : ''}`} data-testid="hampi-cue" data-cue={cue ?? message.key}>
      <div className={`hp-cue-inner${alert ? ' hp-alarm' : ''}`} style={{
        background: SLAB, boxShadow: alert ? undefined : GOLD_EDGE, borderRadius: 16, padding: '13px 16px 13px 14px',
        display: 'flex', alignItems: 'center', gap: 14, color: CREAM,
      }}>
        {cue || message.tier === 1 ? <div className="hp-cue-icon" style={{ flex: 'none' }}><CueIcon cue={cue} side={side} holdFrac={hud.holdFrac} steady={hud.steady} leap={hud.mode === 'leap'} /></div> : null}
        <div style={{ minWidth: 0 }}>
          <p className="hp-cue-text" style={{ fontFamily: DISPLAY, fontSize: 26, fontWeight: 700, lineHeight: 1.08, color: alert ? '#FFD3C2' : praise ? GOLD_LIGHT : CREAM, letterSpacing: '0.01em', textWrap: 'balance' }}>
            {message.text}
          </p>
          {message.detail ? (
            <p className="hp-cue-detail" style={{ fontFamily: BODY, fontSize: 13, color: CREAM_DIM, marginTop: 5, lineHeight: 1.4, textWrap: 'balance' }}>{message.detail}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function RestCard({ hud }: { hud: HampiHudState }) {
  const R = 30;
  const C = 2 * Math.PI * R;
  const halfway = hud.msg === 'rest';
  return (
    <div className="hp-cue" data-testid="hampi-rest">
      <div className="hp-cue-inner" style={{ background: SLAB, boxShadow: GOLD_EDGE, borderRadius: 16, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 14, color: CREAM }}>
        <svg width={72} height={72} viewBox="0 0 72 72" aria-hidden="true" style={{ flex: 'none' }}>
          <circle cx={36} cy={36} r={R} fill="none" stroke="rgba(248, 235, 208, 0.16)" strokeWidth={6} />
          <circle cx={36} cy={36} r={R} fill="none" stroke={GOLD} strokeWidth={6} strokeLinecap="round"
            strokeDasharray={`${(C * hud.restFrac).toFixed(1)} ${C.toFixed(1)}`} transform="rotate(-90 36 36)" style={{ transition: 'stroke-dasharray 400ms linear' }} />
          <g className="hp-breathe"><circle cx={36} cy={36} r={13} fill={hampiRgba(SUN, 0.55)} /><circle cx={36} cy={36} r={7} fill={SUN} /></g>
        </svg>
        <div>
          <p className="hp-cue-text" style={{ fontFamily: DISPLAY, fontSize: 26, fontWeight: 700, lineHeight: 1.08, color: GOLD_LIGHT }}>{halfway ? 'Halfway across' : 'Take a breath'}</p>
          <p className="hp-cue-detail" style={{ fontFamily: BODY, fontSize: 13, color: CREAM_DIM, marginTop: 5, lineHeight: 1.4 }}>
            Both feet down, hands loose. Breathe.{hud.restSecs > 0 ? ` The next rock glows in ${hud.restSecs}.` : ''}
          </p>
        </div>
      </div>
    </div>
  );
}

export interface HampiPlayHudProps {
  hud: HampiHudState;
  poseLost: boolean;
  levelNumber: number;
  levelName: string;
  /** Speak tier-1 messages (off in the development preview). */
  speak?: boolean;
}

export function HampiPlayHud({ hud, poseLost, levelNumber, levelName, speak = true }: HampiPlayHudProps) {
  const message = hampiMessage(hud, poseLost);
  const resting = hud.stage === 'rest' && !poseLost && !hud.held;
  return (
    <>
      <StonePlate levelNumber={levelNumber} levelName={levelName} hud={hud} />
      <SunDial hud={hud} />
      <FootChip hud={hud} />
      {resting ? <RestCard hud={hud} /> : <HampiCueCard message={message} hud={hud} speak={speak} />}
    </>
  );
}
