'use client';

/**
 * monsoon-overlay.tsx — the Monsoon Lane game layer's HUD, for every level.
 *
 * Every piece belongs to the lane:
 *
 *   LanePlate     the lane's blue enamel street plate, Mumbai style, bolted
 *                 on at the top left beside the pause button: मान्सून गल्ली ·
 *                 Monsoon Lane, the level, and one street light per crossing
 *                 (Level 1: per ten seconds of the march), gold once dry,
 *                 rain-blue after a splash.
 *   JalebiBox     the box of hot jalebis being carried home, at the top
 *                 right under the exit button, with its dry meter. It shivers
 *                 and gets spotted with rain on a splash.
 *   MonsoonCueCard  a rain-spotted paper chit with blue tape: the one
 *                 message. Speaks tier 1 through the shared message voice
 *                 (the engine speaks everything else).
 *   MonsoonChrome scoped styles: restyles the shell's pause and exit buttons
 *                 ONLY while a Monsoon Lane layer is mounted.
 *
 * The player steps across the middle of the screen and the floor at their
 * feet carries the puddle, so nothing here sits low or in the middle.
 * Everything shown is the engine's own state; nothing here counts anything.
 */
import React from 'react';
import { useMessageVoice } from '@/components/games/shared/game-message-slot';
import type { GameMessage } from '@/lib/game/game-message';
import { monsoonMessage, type MonsoonHudState } from '@/lib/monsoon-lane/monsoon-hud';
import {
  CORAL, CREAM, DRY_GOLD, INK, JALEBI, JALEBI_SYRUP, MITHAI_CREAM, MITHAI_PINK, PLATE_BLUE, PLATE_BLUE_DEEP, SODIUM, TARP_BLUE, monsoonRgba,
} from '@/lib/monsoon-lane/monsoon-palette';
import { MONSOON_DEVANAGARI, MONSOON_SERIF } from './monsoon-fonts';

const BODY = 'var(--font-inter), Inter, system-ui, sans-serif';
const SERIF = `${MONSOON_SERIF}, Georgia, serif`;
const DEVA = `${MONSOON_DEVANAGARI}, ${MONSOON_SERIF}, sans-serif`;
const ENAMEL = `radial-gradient(140% 120% at 20% 0%, rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0) 45%), linear-gradient(180deg, #1B5498 0%, ${PLATE_BLUE} 55%, ${PLATE_BLUE_DEEP} 100%)`;

/** The attribute the layer root carries, so the chrome styles can scope to it. */
export const MONSOON_LAYER_ATTR = 'data-monsoon-layer';

const CSS = `
.iso:has([${MONSOON_LAYER_ATTR}]) [data-testid="pause-button"] {
  width: 52px !important; height: 52px !important;
  left: 16px !important; top: calc(16px + env(safe-area-inset-top, 0px)) !important;
  border-radius: 16px !important;
  background: linear-gradient(180deg, #1B5498, ${PLATE_BLUE_DEEP}) !important;
  border: 2px solid rgba(246, 240, 226, 0.92) !important;
  color: ${CREAM} !important;
  box-shadow: 0 0 0 3px rgba(10, 30, 60, 0.85), 0 10px 24px rgba(4, 10, 24, 0.45) !important;
}
.iso:has([${MONSOON_LAYER_ATTR}]) [data-testid="pause-button"] svg { width: 20px; height: 20px; stroke-width: 0; }
.iso:has([${MONSOON_LAYER_ATTR}]) [data-testid="pause-button"] svg rect { fill: currentColor; rx: 1.5px; }
.iso:has([${MONSOON_LAYER_ATTR}]) button.absolute[aria-label="Exit"] {
  width: 42px !important; height: 42px !important;
  top: calc(16px + env(safe-area-inset-top, 0px)) !important; right: 16px !important;
  background: linear-gradient(180deg, #1B5498, ${PLATE_BLUE_DEEP}) !important;
  border: 2px solid rgba(246, 240, 226, 0.8) !important;
  color: ${CREAM} !important;
  box-shadow: 0 8px 20px rgba(4, 10, 24, 0.4) !important;
}
.iso:has([${MONSOON_LAYER_ATTR}]) [data-testid="pause-button"]:hover,
.iso:has([${MONSOON_LAYER_ATTR}]) button.absolute[aria-label="Exit"]:hover { border-color: ${DRY_GOLD} !important; }
.ml-plate { position: absolute; left: 82px; top: calc(14px + env(safe-area-inset-top, 0px)); z-index: 20; pointer-events: none;
  filter: drop-shadow(0 12px 22px rgba(4, 10, 24, 0.45)); }
.ml-bolt { position: absolute; width: 7px; height: 7px; border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #FFFFFF, #B8C2D0 50%, #5E6878); box-shadow: 0 1px 1px rgba(0, 0, 0, 0.45); }
.ml-bolt::after { content: ''; position: absolute; left: 1.5px; right: 1.5px; top: 3px; height: 1px; background: rgba(40, 50, 60, 0.6); transform: rotate(-30deg); }
.ml-box { position: absolute; right: 16px; top: calc(70px + env(safe-area-inset-top, 0px)); z-index: 20; pointer-events: none;
  filter: drop-shadow(0 12px 22px rgba(4, 10, 24, 0.45)); }
.ml-box-shiver { animation: ml-shiver 520ms ease-in-out 1; }
.ml-cue { position: absolute; left: 22px; top: 50%; transform: translateY(-50%) rotate(-1deg); max-width: min(330px, 28vw);
  z-index: 30; pointer-events: none; animation: ml-cue-in 260ms cubic-bezier(.2,.8,.2,1) 1 both; }
@keyframes ml-cue-in { from { opacity: 0; transform: translateY(calc(-50% + 12px)) rotate(-4deg) scale(0.96); } to { opacity: 1; transform: translateY(-50%) rotate(-1deg); } }
@keyframes ml-pip-now { 0%, 100% { filter: drop-shadow(0 0 0 rgba(255, 210, 122, 0)); } 50% { filter: drop-shadow(0 0 5px rgba(255, 210, 122, 0.95)); } }
@keyframes ml-pop { 0% { transform: scale(1.45); } 100% { transform: scale(1); } }
@keyframes ml-shiver { 0%, 100% { transform: rotate(0); } 20% { transform: rotate(-6deg); } 45% { transform: rotate(5deg); } 70% { transform: rotate(-3deg); } }
@keyframes ml-drop-in { 0% { opacity: 0; transform: translateY(-6px) scale(0.6); } 100% { opacity: 1; transform: translateY(0) scale(1); } }
.ml-pip-now { animation: ml-pip-now 1.6s ease-in-out infinite; }
.ml-pop { display: inline-block; animation: ml-pop 480ms cubic-bezier(.2,.8,.2,1) 1; }
.ml-wetdrop { animation: ml-drop-in 300ms ease-out 1 both; }
.ml-plate-short { display: none !important; }
@media (max-aspect-ratio: 1/1) {
  .ml-plate { left: 76px; top: calc(12px + env(safe-area-inset-top, 0px)); max-width: calc(100vw - 76px - 66px); }
  .ml-plate-inner { padding: 6px 9px 7px !important; }
  .ml-plate-en, .ml-plate-long { display: none !important; }
  .ml-plate-short { display: inline-block !important; }
  .ml-plate-name { font-size: 17px !important; }
  .ml-pips { gap: 2.5px !important; margin-top: 5px !important; }
  .ml-pips svg { width: 11px; height: 14px; }
  .ml-box { right: 10px; top: calc(68px + env(safe-area-inset-top, 0px)); }
  .ml-box-label { display: none; }
  .ml-box-inner { padding: 4px 8px 5px 6px !important; }
  .ml-box-art { width: 38px !important; height: 34px !important; }
  .ml-cue { left: 10px; top: calc(96px + env(safe-area-inset-top, 0px)); transform: rotate(-0.8deg); max-width: calc(100vw - 124px); animation-name: ml-cue-in-top; }
  .ml-cue-text { font-size: 19px !important; }
  .ml-cue-detail { font-size: 12px !important; }
}
@keyframes ml-cue-in-top { from { opacity: 0; transform: translateY(-10px) rotate(-3deg) scale(0.96); } to { opacity: 1; transform: rotate(-0.8deg); } }
@media (prefers-reduced-motion: reduce) {
  .ml-pip-now, .ml-pop, .ml-cue, .ml-box-shiver, .ml-wetdrop { animation: none; }
}
`;

export function MonsoonChrome(): React.ReactElement {
  return <style dangerouslySetInnerHTML={{ __html: CSS }} />;
}

// ---------------------------------------------------------------------------
// A street-light pip
// ---------------------------------------------------------------------------

type PipState = 'dry' | 'wet' | 'none' | 'now' | 'next';

function Pip({ state }: { state: PipState }) {
  const id = React.useId();
  const on = state === 'dry' || state === 'wet';
  return (
    <svg width={14} height={18} viewBox="0 0 14 18" aria-hidden="true" data-pip={state}
      className={state === 'now' ? 'ml-pip-now' : undefined} style={{ flex: '0 0 auto', overflow: 'visible' }}>
      <defs>
        <radialGradient id={`${id}-g`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={state === 'wet' ? '#D6ECFF' : '#FFF4D6'} />
          <stop offset="0.45" stopColor={state === 'wet' ? '#7FB8EA' : SODIUM} stopOpacity={0.75} />
          <stop offset="1" stopColor={state === 'wet' ? '#7FB8EA' : SODIUM} stopOpacity={0} />
        </radialGradient>
      </defs>
      {on && <circle cx={7} cy={10} r={7} fill={`url(#${id}-g)`} />}
      {/* The lamp's hood and post. */}
      <path d="M3 6.5 L 11 6.5 L 9.4 3.4 L 4.6 3.4 Z" fill={on ? '#2A3038' : 'none'} stroke={on ? 'none' : monsoonRgba(CREAM, state === 'now' ? 0.95 : 0.45)} strokeWidth={0.9} />
      <path d="M7 3.4 L 7 1" stroke={on ? '#2A3038' : monsoonRgba(CREAM, state === 'now' ? 0.95 : 0.4)} strokeWidth={1} strokeLinecap="round" />
      {on && <circle cx={7} cy={8.6} r={2.2} fill={state === 'wet' ? '#E8F4FF' : '#FFF6DC'} />}
      {state === 'now' && <circle cx={7} cy={8.6} r={2.2} fill="none" stroke={DRY_GOLD} strokeWidth={1} />}
      {state === 'next' && <circle cx={7} cy={8.6} r={1.6} fill="none" stroke={monsoonRgba(CREAM, 0.4)} strokeWidth={0.8} strokeDasharray="1.4 1.2" />}
      {state === 'none' && <path d="M4.6 9.8 L 9.4 13.6 M 9.4 9.8 L 4.6 13.6" stroke={monsoonRgba(CORAL, 0.85)} strokeWidth={1.2} strokeLinecap="round" />}
      {state === 'wet' && <path d="M11.6 11.8 C 12.8 13.4, 13.2 14.4, 11.6 15.4 C 10 14.4, 10.4 13.4, 11.6 11.8 Z" fill="#9FD0FA" />}
    </svg>
  );
}

function pipStates(pips: string, total: number, crossing: number, active: boolean): PipState[] {
  return Array.from({ length: total }, (_, i) => {
    const c = pips[i];
    if (c === 'd') return 'dry';
    if (c === 'w') return 'wet';
    if (c === 'n') return 'none';
    return active && i === crossing - 1 ? 'now' : 'next';
  });
}

// ---------------------------------------------------------------------------
// The street plate
// ---------------------------------------------------------------------------

export interface LanePlateProps {
  levelNumber: number;
  levelName: string;
  hud: MonsoonHudState;
}

export function LanePlate({ levelNumber, levelName, hud }: LanePlateProps) {
  const active = hud.stage !== 'intro' && hud.stage !== 'ending';
  return (
    <div className="ml-plate" data-testid="monsoon-plate">
      <div style={{ position: 'relative', padding: 3, borderRadius: 11, background: ENAMEL, boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.35)' }}>
        <span className="ml-bolt" style={{ left: 6, top: 6 }} />
        <span className="ml-bolt" style={{ right: 6, top: 6 }} />
        <span className="ml-bolt" style={{ left: 6, bottom: 6 }} />
        <span className="ml-bolt" style={{ right: 6, bottom: 6 }} />
        <div className="ml-plate-inner" style={{ minWidth: 230, borderRadius: 8, padding: '9px 18px 10px', border: '2px solid rgba(246, 240, 226, 0.92)' }}>
          <p style={{ display: 'flex', alignItems: 'baseline', gap: 8, lineHeight: 1 }}>
            <span className="ml-plate-name" style={{ fontFamily: DEVA, fontSize: 21, fontWeight: 800, color: '#FFFFFF', letterSpacing: '0.01em', textShadow: '0 1px 0 rgba(0, 0, 0, 0.35)' }}>
              मान्सून गल्ली
            </span>
            <span className="ml-plate-short" style={{
              fontFamily: BODY, fontSize: 9, fontWeight: 800, letterSpacing: '0.12em', color: INK, whiteSpace: 'nowrap',
              background: DRY_GOLD, borderRadius: 4, padding: '3px 5px 2px',
            }}>
              L{levelNumber}
            </span>
          </p>
          <p className="ml-plate-en" style={{ fontFamily: BODY, fontSize: 10, fontWeight: 800, letterSpacing: '0.3em', color: 'rgba(246, 240, 226, 0.92)', marginTop: 4 }}>
            MONSOON LANE
          </p>
          <div className="ml-plate-long flex items-center" style={{ gap: 7, marginTop: 6 }}>
            <span style={{
              fontFamily: BODY, fontSize: 9.5, fontWeight: 800, letterSpacing: '0.14em', color: INK, whiteSpace: 'nowrap',
              background: DRY_GOLD, borderRadius: 4, padding: '3px 6px 2px',
            }}>
              LEVEL {levelNumber}
            </span>
            <span style={{ fontFamily: SERIF, fontSize: 17, fontWeight: 700, fontStyle: 'italic', color: CREAM, lineHeight: 1.05, whiteSpace: 'nowrap' }}>
              {levelName}
            </span>
          </div>
          <div className="ml-pips flex items-end" style={{ gap: 4, marginTop: 8 }} aria-label={`Street light ${Math.min(hud.crossing, hud.total)} of ${hud.total}`}>
            {pipStates(hud.pips, hud.total, hud.crossing, active).map((s, i) => <Pip key={i} state={s} />)}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The box of jalebis, and its dry meter
// ---------------------------------------------------------------------------

/** A coil of jalebi, seen from above: a loose double spiral, glossy with syrup. */
function coilD(cx: number, cy: number, r: number, turns: number): string {
  let d = '';
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const a = u * turns * Math.PI * 2;
    const rr = r * (0.15 + 0.85 * u);
    d += `${i === 0 ? 'M' : 'L'}${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr * 0.62).toFixed(2)} `;
  }
  return d;
}

/** The open mithai box, its lid propped back, hot jalebis piled inside. */
function BoxArt({ dry, wet }: { dry: number; wet: number }) {
  const id = React.useId();
  const drops = Math.min(6, wet);
  const spots: [number, number][] = [[10, 31], [36, 33], [22, 36], [16, 8], [30, 6], [40, 26]];
  const coils: [number, number, number][] = [[14, 19, 5.6], [25, 18, 6.2], [36, 19.5, 5.4], [19.5, 15, 5], [31, 14.6, 5]];
  return (
    <svg className="ml-box-art" width={48} height={42} viewBox="0 0 48 42" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-box`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F0779A" />
          <stop offset="1" stopColor={MITHAI_PINK} />
        </linearGradient>
        <linearGradient id={`${id}-lid`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF8EC" />
          <stop offset="1" stopColor={MITHAI_CREAM} />
        </linearGradient>
      </defs>
      <ellipse cx={24} cy={39.5} rx={21} ry={2.4} fill="rgba(0, 0, 0, 0.32)" />
      {/* The lid, propped open behind. */}
      <path d="M6 15 L 9 3 L 39 3 L 42 15 Z" fill={`url(#${id}-lid)`} />
      <path d="M9 3 L 39 3" stroke="#E2557A" strokeWidth={1.2} />
      <text x={24} y={11.4} textAnchor="middle" fontFamily={DEVA} fontWeight={800} fontSize={6.4} fill={MITHAI_PINK}>मिठाई</text>
      {/* The inside of the box, butter paper, and the jalebis piled on it. */}
      <path d="M5 16 L 43 16 L 41 22 L 7 22 Z" fill="#F7EBD3" />
      {coils.map(([cx, cy, r], i) => (
        <g key={i}>
          <path d={coilD(cx, cy, r, 2.3)} stroke={JALEBI_SYRUP} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d={coilD(cx, cy, r, 2.3)} stroke={JALEBI} strokeWidth={1.7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d={coilD(cx - 0.3, cy - 0.4, r, 2.3)} stroke="rgba(255, 240, 180, 0.7)" strokeWidth={0.45} fill="none" />
        </g>
      ))}
      {/* The front of the box, and its cotton string. */}
      <path d="M5 20 L 43 20 L 41 38 L 7 38 Z" fill={`url(#${id}-box)`} />
      <path d="M5 20 L 43 20" stroke="rgba(255, 220, 230, 0.8)" strokeWidth={0.9} />
      <path d="M24 20 L 24 38" stroke="#F4EBDC" strokeWidth={1.3} />
      <ellipse cx={24} cy={29} rx={6.2} ry={4} fill={DRY_GOLD} />
      <ellipse cx={24} cy={29} rx={4.6} ry={2.8} fill="none" stroke={JALEBI_SYRUP} strokeWidth={0.7} />
      {/* Rain spots, one per splash. */}
      {spots.slice(0, drops).map(([x, y], i) => (
        <g key={i} className="ml-wetdrop">
          <ellipse cx={x} cy={y} rx={2.6} ry={2.2} fill="rgba(60, 90, 130, 0.35)" />
          <ellipse cx={x - 0.6} cy={y - 0.7} rx={0.8} ry={0.6} fill="rgba(255, 255, 255, 0.8)" />
        </g>
      ))}
      {/* Wet: the colour runs a little. */}
      {dry < 100 && <path d="M7 38 L 41 38 L 41.5 33 L 6.5 33 Z" fill={monsoonRgba(TARP_BLUE, Math.min(0.35, (100 - dry) / 160))} />}
    </svg>
  );
}

export function JalebiBox({ dry, splashes }: { dry: number; splashes: number }) {
  const pct = Math.max(0, Math.min(100, Math.round(dry)));
  const warm = pct >= 70;
  return (
    <div className="ml-box" data-testid="monsoon-box" data-dry={pct}>
      <div key={splashes} className={splashes > 0 ? 'ml-box-shiver' : undefined} style={{ transformOrigin: '50% 100%' }}>
        <div className="ml-box-inner flex items-center" style={{
          gap: 8, padding: '6px 12px 7px 8px', borderRadius: 12, background: ENAMEL, border: '2px solid rgba(246, 240, 226, 0.85)',
        }}>
          <BoxArt dry={pct} wet={splashes} />
          <div style={{ lineHeight: 1, minWidth: 54 }}>
            <p style={{ fontFamily: BODY, fontSize: 8.5, fontWeight: 800, letterSpacing: '0.18em', color: 'rgba(246, 240, 226, 0.9)' }}>
              <span className="ml-box-label">JALEBIS · </span>DRY
            </p>
            <p style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 800, color: CREAM, fontVariantNumeric: 'tabular-nums', marginTop: 3 }}>
              <span key={pct} className={pct < 100 ? 'ml-pop' : undefined}>{pct}</span>
              <span style={{ fontSize: 13, fontWeight: 600, color: monsoonRgba(CREAM, 0.65) }}>%</span>
            </p>
            <div style={{ marginTop: 4, height: 5, borderRadius: 3, background: 'rgba(0, 0, 0, 0.35)', overflow: 'hidden' }}>
              <div style={{
                width: `${pct}%`, height: '100%', borderRadius: 3, transition: 'width 500ms ease',
                background: warm ? `linear-gradient(90deg, ${JALEBI}, ${DRY_GOLD})` : `linear-gradient(90deg, #4E8FD0, #9FD0FA)`,
              }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The paper chit (the one message)
// ---------------------------------------------------------------------------

const TONE: Record<'alert' | 'action' | 'nudge', { eyebrow: string; accent: string; tape: string }> = {
  alert: { eyebrow: 'SPLASH', accent: '#B8452E', tape: monsoonRgba(CORAL, 0.8) },
  action: { eyebrow: 'NOW', accent: TARP_BLUE, tape: monsoonRgba('#7FB8EA', 0.85) },
  nudge: { eyebrow: 'WELL DONE', accent: '#A8661A', tape: monsoonRgba(DRY_GOLD, 0.9) },
};

export interface MonsoonCueCardProps {
  message: GameMessage | null;
  /** Silence the tier-1 voice (the shell's pause menu is open). */
  speak?: boolean;
}

export function MonsoonCueCard({ message, speak = true }: MonsoonCueCardProps) {
  useMessageVoice(message, speak, true);
  if (!message) return null;
  const tone = TONE[message.tone ?? 'action'];
  const eyebrow = message.tone === 'alert' && message.key.startsWith('cue-') ? tone.eyebrow : message.tone === 'alert' ? 'HOLD ON' : tone.eyebrow;
  return (
    <div key={message.key} className="ml-cue" role="status" aria-live="polite" data-testid="monsoon-cue">
      <div style={{
        position: 'relative', padding: '15px 20px 14px', borderRadius: 5,
        background: 'radial-gradient(120% 90% at 0% 0%, rgba(255, 255, 255, 0.45), rgba(255, 255, 255, 0) 60%), linear-gradient(176deg, #FBF6EA 0%, #F2EAD8 72%, #E8DDC6 100%)',
        boxShadow: '0 14px 30px rgba(4, 10, 24, 0.5), inset 0 0 0 1px rgba(120, 110, 90, 0.22)',
      }}>
        <span style={{ position: 'absolute', left: '50%', top: -10, width: 68, height: 19, transform: 'translateX(-50%) rotate(-3deg)', background: tone.tape, boxShadow: '0 1px 2px rgba(0, 0, 0, 0.15)' }} />
        {/* Rain spots on the paper. */}
        <span style={{ position: 'absolute', right: 12, top: 10, width: 8, height: 8, borderRadius: '50%', background: 'radial-gradient(circle at 35% 35%, rgba(255, 255, 255, 0.7), rgba(100, 130, 170, 0.2) 60%, rgba(100, 130, 170, 0) 72%)' }} />
        <span style={{ position: 'absolute', right: 26, bottom: 12, width: 5, height: 5, borderRadius: '50%', background: 'radial-gradient(circle at 35% 35%, rgba(255, 255, 255, 0.7), rgba(100, 130, 170, 0.2) 60%, rgba(100, 130, 170, 0) 72%)' }} />
        <p style={{ fontFamily: BODY, fontSize: 9.5, fontWeight: 800, letterSpacing: '0.2em', color: tone.accent, lineHeight: 1 }}>{eyebrow}</p>
        <p className="ml-cue-text" style={{ fontFamily: SERIF, fontSize: 25, fontWeight: 700, color: INK, lineHeight: 1.12, marginTop: 6, textWrap: 'balance' }}>
          {message.text}
        </p>
        {message.detail ? (
          <p className="ml-cue-detail" style={{ fontFamily: BODY, fontSize: 12.5, color: 'rgba(31, 36, 48, 0.72)', marginTop: 5, lineHeight: 1.35 }}>{message.detail}</p>
        ) : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The whole playing HUD
// ---------------------------------------------------------------------------

export interface MonsoonPlayHudProps {
  hud: MonsoonHudState;
  poseLost: boolean;
  levelNumber: number;
  levelName: string;
  speak?: boolean;
}

export function MonsoonPlayHud({ hud, poseLost, levelNumber, levelName, speak = true }: MonsoonPlayHudProps) {
  const message = monsoonMessage(hud, poseLost);
  return (
    <>
      <LanePlate levelNumber={levelNumber} levelName={levelName} hud={hud} />
      <JalebiBox dry={hud.dry} splashes={hud.splashes} />
      <MonsoonCueCard message={message} speak={speak} />
    </>
  );
}
