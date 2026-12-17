'use client';

/**
 * stapu-overlay.tsx — the Stapu game layer's HUD, for every Stapu level.
 *
 * Every piece is an object from the lane, so the HUD belongs to the story:
 *
 *   StapuTitleBar    a hand-painted signboard hanging at the top left, beside
 *                    the pause button: "स्टापू · Stapu Champion", the level, a
 *                    row of stones (one per attempt), the planted foot, slips.
 *   StapuScoreboard  the lane's chalk blackboard at the top right, under the
 *                    exit button: you against the lane champion, in tallies.
 *   StapuCourtBoard  Level 2's blackboard in the same place: the big court as
 *                    two chalk ladders (side, across), a rung for every
 *                    distance, filled as the box moves out; you against the
 *                    champion underneath.
 *   StapuToast       a paper note taped up at the side of the play area
 *                    (landscape) or under the sign (portrait): the one message.
 *                    Speaks tier 1 through the shared message voice.
 *   StapuSwitchCard  a bigger note between legs (and for the rest card).
 *   StapuChrome      scoped styles: restyles the shell's pause and exit
 *                    buttons ONLY while a Stapu layer is mounted.
 *
 * Everything shown is the engine's own state; nothing here counts anything.
 */
import React from 'react';
import { useMessageVoice } from '@/components/games/shared/game-message-slot';
import { STAPU_CHALK_FONT } from '@/components/games/shared/stapu-fonts';
import type { GameMessage } from '@/lib/game/game-message';
import type { LegSide } from '@/lib/stapu/stapu-geometry';
import { stapuMessages, type StapuHudState } from '@/lib/stapu/stapu-hud';
import {
  STAPU_CHALK, STAPU_CORAL, STAPU_DUSK_INDIGO, STAPU_MARIGOLD, STAPU_STONE_DARK, STAPU_STONE_LIGHT, STAPU_TERRACOTTA,
  stapuRgba,
} from '@/lib/stapu/stapu-palette';

const DISPLAY = 'var(--font-space-grotesk), "Space Grotesk", system-ui, sans-serif';
const BODY = 'var(--font-inter), Inter, system-ui, sans-serif';
const CHALK = `${STAPU_CHALK_FONT}, "Segoe Print", cursive`;

const CHALK_DIM = stapuRgba(STAPU_CHALK, 0.66);
const PAPER = '#F7EEDA';
const PAPER_EDGE = '#E6D6B4';
const INK = '#2B2F55';
const WOOD = 'linear-gradient(160deg, #8A5634 0%, #6B3F24 45%, #55301B 100%)';
const SLATE = 'linear-gradient(170deg, #26332E 0%, #1E2925 55%, #18211E 100%)';

/** The attribute the layer root carries, so the chrome styles can scope to it. */
export const STAPU_LAYER_ATTR = 'data-stapu-layer';

const CHROME_CSS = `
.iso:has([${STAPU_LAYER_ATTR}]) [data-testid="pause-button"] {
  width: 52px !important; height: 52px !important;
  left: 16px !important; top: calc(16px + env(safe-area-inset-top, 0px)) !important;
  border-radius: 14px !important;
  background: ${stapuRgba(STAPU_DUSK_INDIGO, 0.92)} !important;
  border: 2px solid ${stapuRgba(STAPU_MARIGOLD, 0.75)} !important;
  color: ${STAPU_CHALK} !important;
  box-shadow: 0 0 0 3px rgba(85, 48, 27, 0.85), 0 10px 24px rgba(20, 10, 4, 0.35) !important;
}
.iso:has([${STAPU_LAYER_ATTR}]) [data-testid="pause-button"] svg { width: 20px; height: 20px; stroke-width: 0; }
.iso:has([${STAPU_LAYER_ATTR}]) [data-testid="pause-button"] svg rect { fill: currentColor; rx: 1.5px; }
.iso:has([${STAPU_LAYER_ATTR}]) button.absolute[aria-label="Exit"] {
  width: 40px !important; height: 40px !important;
  top: calc(16px + env(safe-area-inset-top, 0px)) !important; right: 16px !important;
  background: ${stapuRgba(STAPU_DUSK_INDIGO, 0.88)} !important;
  border: 2px solid ${stapuRgba(STAPU_MARIGOLD, 0.6)} !important;
  color: ${STAPU_CHALK} !important;
  box-shadow: 0 8px 20px rgba(20, 10, 4, 0.3) !important;
}
.iso:has([${STAPU_LAYER_ATTR}]) [data-testid="pause-button"]:hover,
.iso:has([${STAPU_LAYER_ATTR}]) button.absolute[aria-label="Exit"]:hover {
  background: ${STAPU_DUSK_INDIGO} !important;
  border-color: ${STAPU_MARIGOLD} !important;
}
.stapu-sign { position: absolute; left: 82px; top: calc(14px + env(safe-area-inset-top, 0px)); }
.stapu-sign::before, .stapu-sign::after { content: ''; position: absolute; top: -40px; width: 2px; height: 42px;
  background: linear-gradient(to bottom, rgba(70, 44, 26, 0), rgba(70, 44, 26, 0.9)); }
.stapu-sign::before { left: 28px; } .stapu-sign::after { right: 28px; }
.stapu-nail { position: absolute; width: 6px; height: 6px; border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #F3D9A0, #9C7A3C 60%, #5A4220); box-shadow: 0 1px 1px rgba(0, 0, 0, 0.5); }
@keyframes stapu-stone-pulse { 0%, 100% { filter: drop-shadow(0 0 0 ${stapuRgba(STAPU_MARIGOLD, 0)}); } 50% { filter: drop-shadow(0 0 4px ${stapuRgba(STAPU_MARIGOLD, 0.95)}); } }
@keyframes stapu-pop { 0% { transform: scale(1.45); color: ${STAPU_MARIGOLD}; } 100% { transform: scale(1); } }
@keyframes stapu-draw { from { stroke-dashoffset: 18; } to { stroke-dashoffset: 0; } }
@keyframes stapu-rung-now { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
@keyframes stapu-rung-in { from { transform: scaleY(0.2); opacity: 0; } to { transform: scaleY(1); opacity: 1; } }
.stapu-rung-now { animation: stapu-rung-now 1.2s ease-in-out infinite; }
.stapu-rung-in { transform-box: fill-box; transform-origin: 50% 100%; animation: stapu-rung-in 320ms cubic-bezier(.2,.8,.2,1) 1 both; }
@keyframes stapu-note-in { from { opacity: 0; transform: translate(var(--stapu-tx), calc(var(--stapu-ty) + 10px)) rotate(-4deg) scale(0.96); }
  to { opacity: 1; transform: translate(var(--stapu-tx), var(--stapu-ty)) rotate(var(--stapu-rot)); } }
@keyframes stapu-card-in { from { opacity: 0; transform: translate(-50%, -46%) rotate(-2deg) scale(0.96); } to { opacity: 1; transform: translate(-50%, -50%) rotate(-0.6deg) scale(1); } }
.stapu-stone-now { animation: stapu-stone-pulse 1.6s ease-in-out infinite; }
.stapu-pop { display: inline-block; animation: stapu-pop 460ms cubic-bezier(.2,.8,.2,1) 1; }
.stapu-stroke-new { stroke-dasharray: 18; animation: stapu-draw 240ms ease-out 1 both; }
.stapu-toast {
  --stapu-tx: 0px; --stapu-ty: -50%; --stapu-rot: -1.4deg;
  position: absolute; left: 22px; top: 54%;
  max-width: min(330px, 28vw);
  transform: translate(var(--stapu-tx), var(--stapu-ty)) rotate(var(--stapu-rot));
  animation: stapu-note-in 240ms cubic-bezier(.2,.8,.2,1) 1 both;
}
.stapu-balance { text-wrap: balance; }
.stapu-switch { animation: stapu-card-in 280ms cubic-bezier(.2,.8,.2,1) 1 both; }
.stapu-slate-pos { right: 18px; top: calc(70px + env(safe-area-inset-top, 0px)); }
@media (max-aspect-ratio: 1/1) {
  .stapu-toast { --stapu-ty: 0px; left: 12px; top: calc(156px + env(safe-area-inset-top, 0px)); max-width: calc(100% - 24px - 200px); }
  .stapu-slate-pos { right: 10px; top: calc(156px + env(safe-area-inset-top, 0px)); transform: scale(0.78); transform-origin: 100% 0; }
  .stapu-sign { left: 76px; right: 60px; }
  .stapu-sign-inner { min-width: 0 !important; }
  .stapu-leg-label { display: none; }
  .stapu-devanagari { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .stapu-stone-now, .stapu-pop, .stapu-stroke-new, .stapu-toast, .stapu-switch, .stapu-rung-now, .stapu-rung-in { animation: none; }
  .stapu-stroke-new { stroke-dasharray: none; }
}
`;

export function StapuChrome(): React.ReactElement {
  return <style dangerouslySetInnerHTML={{ __html: CHROME_CSS }} />;
}

function Nails() {
  return (
    <>
      <span className="stapu-nail" style={{ left: 5, top: 5 }} />
      <span className="stapu-nail" style={{ right: 5, top: 5 }} />
      <span className="stapu-nail" style={{ left: 5, bottom: 5 }} />
      <span className="stapu-nail" style={{ right: 5, bottom: 5 }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Stones (progress)
// ---------------------------------------------------------------------------

function FootIcon({ color }: { color: string }) {
  return (
    <svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true">
      <ellipse cx="6" cy="9" rx="3.4" ry="4.4" fill={color} />
      <circle cx="3" cy="2.6" r="1.2" fill={color} />
      <circle cx="5.6" cy="1.7" r="1.2" fill={color} />
      <circle cx="8.3" cy="2.3" r="1.1" fill={color} />
    </svg>
  );
}

type PipState = 'clean' | 'slipped' | 'missed' | 'now' | 'next';

/** One attempt as a stapu stone: painted when clean, chalk outline when not yet played. */
function Pip({ state }: { state: PipState }) {
  const id = React.useId();
  return (
    <svg
      width={14} height={10} viewBox="0 0 14 10" aria-hidden="true" data-pip={state}
      className={state === 'now' ? 'stapu-stone-now' : undefined} style={{ flex: '0 0 auto', overflow: 'visible' }}
    >
      {state === 'clean' && (
        <>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={STAPU_STONE_LIGHT} />
              <stop offset="1" stopColor={STAPU_STONE_DARK} />
            </linearGradient>
          </defs>
          <ellipse cx={7} cy={5} rx={6.4} ry={4.2} fill={`url(#${id})`} />
          <path d="M3.4 6.2 L 10.6 3.8" stroke={STAPU_MARIGOLD} strokeWidth={1.6} strokeLinecap="round" />
          <ellipse cx={4.8} cy={3.3} rx={1.4} ry={0.8} fill="rgba(255, 255, 255, 0.45)" />
        </>
      )}
      {state === 'slipped' && (
        <>
          <ellipse cx={7} cy={5} rx={6.4} ry={4.2} fill={stapuRgba(STAPU_TERRACOTTA, 0.55)} />
          <path d="M5 2 L 7.5 5 L 6 8" stroke={stapuRgba(STAPU_CORAL, 0.95)} strokeWidth={1} fill="none" strokeLinecap="round" />
        </>
      )}
      {state === 'missed' && <ellipse cx={7} cy={5} rx={5.8} ry={3.7} fill="none" stroke={stapuRgba(STAPU_CHALK, 0.45)} strokeWidth={1.1} strokeDasharray="2 1.6" />}
      {state === 'now' && <ellipse cx={7} cy={5} rx={5.8} ry={3.7} fill={stapuRgba(STAPU_MARIGOLD, 0.2)} stroke={STAPU_MARIGOLD} strokeWidth={1.4} />}
      {state === 'next' && <ellipse cx={7} cy={5} rx={5.2} ry={3.3} fill={stapuRgba(STAPU_CHALK, 0.16)} />}
    </svg>
  );
}

function pipStates(outcomes: string, perLeg: number, current: boolean): PipState[] {
  return Array.from({ length: perLeg }, (_, i) => {
    const c = outcomes[i];
    if (c === 'c') return 'clean';
    if (c === 's') return 'slipped';
    if (c === 'm') return 'missed';
    return current && i === outcomes.length ? 'now' : 'next';
  });
}

// ---------------------------------------------------------------------------
// The signboard (title)
// ---------------------------------------------------------------------------

export interface StapuTitleBarProps {
  levelNumber: number;
  levelName: string;
  /** Per-leg outcome strings (c / s / m per filed attempt). */
  outcomes: [string, string];
  perLeg: number;
  /** 1 or 2. */
  leg: 1 | 2;
  standing: LegSide;
  slips: number;
  /** False on the switch card: no stone is "now". */
  active: boolean;
  /** Level 2: the leg as two phase stones and a running count, instead of attempt stones. */
  tally?: StapuTally;
}

export interface StapuTally {
  value: number;
  /** e.g. 'boxes'. */
  label: string;
}

export function StapuTitleBar({ levelNumber, levelName, outcomes, perLeg, leg, standing, slips, active, tally }: StapuTitleBarProps) {
  return (
    <div className="stapu-sign pointer-events-none z-20" data-testid="stapu-title">
      <div style={{ position: 'relative', padding: 4, borderRadius: 12, background: WOOD, boxShadow: '0 14px 28px rgba(20, 10, 4, 0.38), inset 0 1px 0 rgba(255, 220, 170, 0.3)' }}>
        <Nails />
        <div
          className="stapu-sign-inner"
          style={{
            minWidth: 252, borderRadius: 8, padding: '9px 16px 10px',
            background: `radial-gradient(130% 120% at 85% 0%, ${stapuRgba(STAPU_MARIGOLD, 0.16)}, rgba(0, 0, 0, 0) 55%), linear-gradient(180deg, #333868, ${STAPU_DUSK_INDIGO})`,
            border: `1.5px solid ${stapuRgba(STAPU_MARIGOLD, 0.7)}`,
          }}
        >
          <p style={{ display: 'flex', alignItems: 'baseline', gap: 7, lineHeight: 1 }}>
            <span className="stapu-devanagari" style={{ fontFamily: CHALK, fontSize: 15, fontWeight: 700, color: STAPU_MARIGOLD }}>स्टापू</span>
            <span style={{ fontFamily: DISPLAY, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.24em', color: STAPU_MARIGOLD }}>STAPU CHAMPION</span>
          </p>
          <div className="flex items-center" style={{ gap: 9, marginTop: 3 }}>
            <span style={{
              fontFamily: DISPLAY, fontSize: 9.5, fontWeight: 800, letterSpacing: '0.14em', color: INK,
              background: STAPU_MARIGOLD, borderRadius: 4, padding: '3px 6px 2px', boxShadow: `1.5px 1.5px 0 ${STAPU_TERRACOTTA}`, whiteSpace: 'nowrap', flex: '0 0 auto',
            }}>
              LEVEL {levelNumber}
            </span>
            <span style={{
              fontFamily: CHALK, fontSize: 25, fontWeight: 700, color: PAPER, lineHeight: 1.05, whiteSpace: 'nowrap',
              textShadow: `2px 2px 0 ${stapuRgba(STAPU_TERRACOTTA, 0.85)}`,
            }}>
              {levelName}
            </span>
          </div>
          {tally ? (
            <div className="flex items-center" style={{ gap: 6, marginTop: 7 }} aria-label={`Leg ${leg} of 2`} data-testid="stapu-tally">
              {[1, 2].map(l => <Pip key={l} state={l < leg ? 'clean' : l === leg && active ? 'now' : 'next'} />)}
              <span
                key={tally.value}
                className={tally.value > 0 ? 'stapu-pop' : undefined}
                style={{ marginLeft: 6, fontFamily: CHALK, fontSize: 19, fontWeight: 700, color: PAPER, fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}
              >
                {tally.value}
              </span>
              <span style={{ fontFamily: BODY, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.1em', color: CHALK_DIM }}>
                {tally.label.toUpperCase()}
              </span>
            </div>
          ) : (
            <div className="flex items-center" style={{ gap: 10, marginTop: 8 }} aria-label={`Leg ${leg} of 2`}>
              {[0, 1].map(l => (
                <div key={l} className="flex items-center" style={{ gap: 2, opacity: l + 1 === leg || outcomes[l].length > 0 ? 1 : 0.5 }}>
                  {pipStates(outcomes[l], perLeg, active && l + 1 === leg).map((s, i) => <Pip key={i} state={s} />)}
                </div>
              ))}
            </div>
          )}
          <div className="flex items-center" style={{
            gap: 8, marginTop: 8, paddingTop: 7, borderTop: `1px dashed ${stapuRgba(STAPU_CHALK, 0.2)}`,
            fontFamily: BODY, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.1em', whiteSpace: 'nowrap',
          }}>
            <span className="flex items-center" style={{ gap: 6, color: PAPER }} data-testid="stapu-planted">
              <FootIcon color={STAPU_MARIGOLD} />
              {standing === 'right' ? 'RIGHT' : 'LEFT'} FOOT PLANTED
            </span>
            <span className="stapu-leg-label" style={{ color: stapuRgba(STAPU_CHALK, 0.3) }}>·</span>
            <span className="stapu-leg-label" style={{ color: CHALK_DIM }}>LEG {leg} OF 2</span>
            {slips > 0 && (
              <>
                <span style={{ color: stapuRgba(STAPU_CHALK, 0.3) }}>·</span>
                <span style={{ color: STAPU_CORAL }} data-testid="stapu-slips">
                  {slips} {slips === 1 ? 'SLIP' : 'SLIPS'}
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The blackboard (scoreboard)
// ---------------------------------------------------------------------------

/** Tally strokes grouped in fives: four uprights and a diagonal, a little uneven like chalk. */
function tallyStrokes(count: number, hgt: number): { x1: number; y1: number; x2: number; y2: number }[] {
  const out: { x1: number; y1: number; x2: number; y2: number }[] = [];
  const gap = 3.8;
  const groupW = gap * 3 + 7.5;
  for (let i = 0; i < count; i++) {
    const g = Math.floor(i / 5);
    const k = i % 5;
    const gx = 2 + g * groupW;
    const wob = ((i * 37) % 7) / 7 - 0.5;
    if (k < 4) out.push({ x1: gx + k * gap + wob * 0.6, y1: 1 + wob, x2: gx + k * gap - wob * 0.6, y2: hgt - 1 });
    else out.push({ x1: gx - 2, y1: hgt - 2.5, x2: gx + gap * 3 + 2, y2: 2.5 });
  }
  return out;
}

/** Width the tally strokes for `count` need, in the row's 16-high units. */
function tallyWidth(count: number): number {
  const groups = Math.ceil(count / 5);
  return 4 + groups * (3.8 * 3 + 7.5);
}

function CrownIcon() {
  return (
    <svg width={14} height={11} viewBox="0 0 14 11" aria-hidden="true" style={{ marginLeft: 5, flex: '0 0 auto' }}>
      <path d="M1 10 L 1.5 3 L 4.5 6 L 7 1 L 9.5 6 L 12.5 3 L 13 10 Z" fill={STAPU_MARIGOLD} />
    </svg>
  );
}

function TallyRow({ label, count, highlight, newFrom, fitCount = 0, crown = false }: {
  label: string; count: number; highlight: boolean; newFrom: number; fitCount?: number; crown?: boolean;
}) {
  const strokes = tallyStrokes(count, 16);
  const vbW = Math.max(84, tallyWidth(fitCount));
  return (
    <div className="flex items-center" style={{ gap: 8, height: 28 }}>
      <span className="flex items-center" style={{
        width: 96, flex: '0 0 auto', fontFamily: CHALK, fontSize: 17, fontWeight: 700, lineHeight: 1,
        color: highlight ? STAPU_CHALK : CHALK_DIM, whiteSpace: 'nowrap',
      }}>
        {label}
        {crown && <CrownIcon />}
      </span>
      <svg width={84} height={16} viewBox={`0 0 ${vbW} 16`} preserveAspectRatio="xMinYMid meet" aria-hidden="true" style={{ flex: '0 0 auto' }}>
        <g stroke={highlight ? stapuRgba(STAPU_CHALK, 0.95) : stapuRgba(STAPU_CHALK, 0.5)} strokeWidth={1.8} strokeLinecap="round">
          {strokes.map((s, i) => (
            <line key={i} className={highlight && i >= newFrom ? 'stapu-stroke-new' : undefined} {...s} />
          ))}
        </g>
      </svg>
      <span
        key={highlight ? count : undefined}
        className={highlight && count > 0 ? 'stapu-pop' : undefined}
        style={{
          marginLeft: 'auto', minWidth: 26, textAlign: 'right', fontFamily: CHALK, fontSize: 25, fontWeight: 700, lineHeight: 1,
          fontVariantNumeric: 'tabular-nums', color: highlight ? STAPU_CHALK : CHALK_DIM,
        }}
      >
        {count}
      </span>
    </div>
  );
}

export interface StapuScoreboardProps {
  you: number;
  champion: number;
  /** The slate's heading; 'Lane board' unless a level names it. */
  title?: string;
}

export function StapuScoreboard({ you, champion, title = 'Lane board' }: StapuScoreboardProps) {
  const prev = React.useRef(you);
  const newFrom = prev.current;
  React.useEffect(() => {
    prev.current = you;
  }, [you]);
  return (
    <div
      className="stapu-slate-pos pointer-events-none absolute z-20"
      style={{ width: 252, borderRadius: 10, padding: 6, background: WOOD, boxShadow: '0 16px 30px rgba(20, 10, 4, 0.42), inset 0 1px 0 rgba(255, 220, 170, 0.3)' }}
      data-testid="stapu-slate"
      data-you={you}
      data-champion={champion}
    >
      <Nails />
      <div style={{
        position: 'relative', borderRadius: 5, padding: '7px 13px 7px', overflow: 'hidden',
        background: `radial-gradient(90% 70% at 25% 20%, rgba(255, 255, 255, 0.07), rgba(255, 255, 255, 0) 60%), radial-gradient(60% 50% at 80% 90%, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0) 70%), ${SLATE}`,
        boxShadow: 'inset 0 2px 6px rgba(0, 0, 0, 0.5)',
      }}>
        <p style={{ fontFamily: CHALK, fontSize: 15, fontWeight: 700, color: stapuRgba(STAPU_MARIGOLD, 0.95), lineHeight: 1.1 }}>
          {title}
        </p>
        <svg width={64} height={5} viewBox="0 0 64 5" aria-hidden="true" style={{ display: 'block', marginBottom: 2 }}>
          <path d="M1 3 Q 20 1 40 3 T 63 2" stroke={stapuRgba(STAPU_MARIGOLD, 0.6)} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        </svg>
        <TallyRow label="You" count={you} highlight newFrom={newFrom} fitCount={Math.max(you, champion)} />
        <TallyRow label="Champion" count={champion} highlight={false} newFrom={champion} fitCount={Math.max(you, champion)} crown />
        {/* Chalk dust along the ledge. */}
        <div style={{ position: 'absolute', left: 8, right: 8, bottom: 2, height: 3, borderRadius: 2, background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.18), rgba(255,255,255,0.05), rgba(255,255,255,0.14), rgba(255,255,255,0))' }} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The big-court board (Level 2)
// ---------------------------------------------------------------------------

export interface StapuCourtLadder {
  /** Steps cleared this leg. */
  steps: number;
  /** Distances this leg can offer (0 until the court is drawn). */
  rungs: number;
  closed: boolean;
  /** The next tap is for this box. */
  now: boolean;
}

export interface StapuCourtBoardData {
  side: StapuCourtLadder;
  cross: StapuCourtLadder;
}

/** One box's ladder: a chalk rung per distance, taller further out, filled as it is cleared. */
function Ladder({ label, l }: { label: string; l: StapuCourtLadder }) {
  const n = Math.max(l.rungs, 1);
  const W = 118;
  const gap = W / n;
  return (
    <div className="flex items-center" style={{ gap: 8, height: 30 }} data-testid="stapu-ladder" data-steps={l.steps} data-rungs={l.rungs}>
      <span style={{ width: 54, flex: '0 0 auto', fontFamily: CHALK, fontSize: 16, fontWeight: 700, lineHeight: 1, color: l.closed ? CHALK_DIM : STAPU_CHALK }}>
        {label}
      </span>
      <svg width={W} height={24} viewBox={`0 0 ${W} 24`} aria-hidden="true" style={{ flex: '0 0 auto', overflow: 'visible' }}>
        {/* The rail. */}
        <path d={`M1 22 L ${W - 1} 22`} stroke={stapuRgba(STAPU_CHALK, 0.35)} strokeWidth={1.4} strokeLinecap="round" />
        {l.rungs > 0 && Array.from({ length: n }, (_, i) => {
          const x = gap * (i + 0.5);
          const hgt = 8 + (12 * (i + 1)) / n;
          const done = i < l.steps;
          const isNow = !l.closed && l.now && i === l.steps;
          const color = done ? STAPU_MARIGOLD : isNow ? STAPU_CHALK : stapuRgba(STAPU_CHALK, l.closed ? 0.14 : 0.3);
          return (
            <path
              key={`${i}-${done ? 1 : 0}`}
              className={done ? 'stapu-rung-in' : isNow ? 'stapu-rung-now' : undefined}
              d={`M${x.toFixed(1)} 22 L ${x.toFixed(1)} ${(22 - hgt).toFixed(1)}`}
              stroke={color}
              strokeWidth={done ? 3.4 : 2.2}
              strokeLinecap="round"
              strokeDasharray={done || isNow ? undefined : '2 2.4'}
            />
          );
        })}
        {/* The farthest step, starred once the box has closed. */}
        {l.closed && l.steps > 0 && (
          <path
            transform={`translate(${(gap * (l.steps - 0.5)).toFixed(1)} 2) scale(0.55)`}
            d="M0 -9 L 2.6 -2.8 L 9 -2.8 L 3.8 1.2 L 5.6 7.6 L 0 3.8 L -5.6 7.6 L -3.8 1.2 L -9 -2.8 L -2.6 -2.8 Z"
            fill={STAPU_MARIGOLD}
          />
        )}
      </svg>
      <span style={{
        marginLeft: 'auto', minWidth: 34, textAlign: 'right', fontFamily: CHALK, fontSize: 18, fontWeight: 700, lineHeight: 1,
        fontVariantNumeric: 'tabular-nums', color: l.steps > 0 ? STAPU_CHALK : CHALK_DIM, whiteSpace: 'nowrap',
      }}>
        <span key={l.steps} className={l.steps > 0 ? 'stapu-pop' : undefined}>{l.steps}</span>
        <span style={{ fontSize: 13, color: CHALK_DIM }}>{l.rungs > 0 ? `/${l.rungs}` : ''}</span>
      </span>
    </div>
  );
}

export interface StapuCourtBoardProps {
  court: StapuCourtBoardData;
  you: number;
  champion: number;
}

export function StapuCourtBoard({ court, you, champion }: StapuCourtBoardProps) {
  return (
    <div
      className="stapu-slate-pos pointer-events-none absolute z-20"
      style={{ width: 252, borderRadius: 10, padding: 6, background: WOOD, boxShadow: '0 16px 30px rgba(20, 10, 4, 0.42), inset 0 1px 0 rgba(255, 220, 170, 0.3)' }}
      data-testid="stapu-court-board"
      data-you={you}
      data-champion={champion}
    >
      <Nails />
      <div style={{
        position: 'relative', borderRadius: 5, padding: '7px 13px 8px', overflow: 'hidden',
        background: `radial-gradient(90% 70% at 25% 20%, rgba(255, 255, 255, 0.07), rgba(255, 255, 255, 0) 60%), radial-gradient(70% 60% at 0% 0%, rgba(255, 190, 110, 0.12), rgba(255, 190, 110, 0) 70%), ${SLATE}`,
        boxShadow: 'inset 0 2px 6px rgba(0, 0, 0, 0.5)',
      }}>
        <div className="flex items-baseline" style={{ gap: 8 }}>
          <p style={{ fontFamily: CHALK, fontSize: 15, fontWeight: 700, color: stapuRgba(STAPU_MARIGOLD, 0.95), lineHeight: 1.1 }}>Big court</p>
          <p style={{ fontFamily: BODY, fontSize: 9, fontWeight: 700, letterSpacing: '0.16em', color: CHALK_DIM }}>HOW FAR OUT</p>
        </div>
        <svg width={64} height={5} viewBox="0 0 64 5" aria-hidden="true" style={{ display: 'block', marginBottom: 1 }}>
          <path d="M1 3 Q 20 1 40 3 T 63 2" stroke={stapuRgba(STAPU_MARIGOLD, 0.6)} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        </svg>
        <Ladder label="Side" l={court.side} />
        <Ladder label="Across" l={court.cross} />
        <div className="flex items-center" style={{
          gap: 6, marginTop: 4, paddingTop: 5, borderTop: `1px dashed ${stapuRgba(STAPU_CHALK, 0.18)}`,
          fontFamily: CHALK, fontSize: 15, fontWeight: 700, lineHeight: 1, color: CHALK_DIM,
        }}>
          <span>You</span>
          <span key={you} className={you > 0 ? 'stapu-pop' : undefined} style={{ color: STAPU_CHALK, fontSize: 19, fontVariantNumeric: 'tabular-nums' }}>{you}</span>
          <span style={{ marginLeft: 'auto' }}>Champion</span>
          <CrownIcon />
          <span style={{ fontSize: 19, fontVariantNumeric: 'tabular-nums' }}>{champion}</span>
        </div>
        <div style={{ position: 'absolute', left: 8, right: 8, bottom: 2, height: 3, borderRadius: 2, background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.18), rgba(255,255,255,0.05), rgba(255,255,255,0.14), rgba(255,255,255,0))' }} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The paper note (toast)
// ---------------------------------------------------------------------------

const TONE: Record<'alert' | 'action' | 'nudge', { eyebrow: string; accent: string; tape: string }> = {
  alert: { eyebrow: 'HOLD ON', accent: '#C2452E', tape: stapuRgba(STAPU_CORAL, 0.75) },
  action: { eyebrow: 'NEXT', accent: STAPU_TERRACOTTA, tape: stapuRgba(STAPU_MARIGOLD, 0.7) },
  nudge: { eyebrow: 'CLEAN TAP', accent: '#3F8E4A', tape: stapuRgba(STAPU_MARIGOLD, 0.7) },
};

function StarDoodle() {
  return (
    <svg width={30} height={30} viewBox="0 0 30 30" aria-hidden="true" style={{ position: 'absolute', right: -10, top: -12 }}>
      <path d="M15 2 L 18.4 11 L 28 11.4 L 20.4 17.4 L 23.2 27 L 15 21.4 L 6.8 27 L 9.6 17.4 L 2 11.4 L 11.6 11 Z" fill={STAPU_MARIGOLD} stroke="#B9822A" strokeWidth={1} strokeLinejoin="round" />
    </svg>
  );
}

export interface StapuToastProps {
  message: GameMessage | null;
  /** Silence the voice (the shell's pause menu is open). */
  speak?: boolean;
}

export function StapuToast({ message, speak = true }: StapuToastProps) {
  useMessageVoice(message, speak, true);
  if (!message) return null;
  const tone = TONE[message.tone ?? 'action'];
  return (
    <div key={message.key} className="stapu-toast pointer-events-none z-30" role="status" aria-live="polite" data-testid="stapu-toast">
      <div style={{
        position: 'relative', padding: '14px 20px 13px', borderRadius: 3,
        background: `linear-gradient(175deg, ${PAPER} 0%, ${PAPER} 70%, ${PAPER_EDGE} 100%)`,
        boxShadow: '0 12px 26px rgba(20, 10, 4, 0.38), 0 2px 0 rgba(0, 0, 0, 0.08)',
      }}>
        <span style={{ position: 'absolute', left: '50%', top: -9, width: 64, height: 18, transform: 'translateX(-50%) rotate(-3deg)', background: tone.tape, boxShadow: '0 1px 2px rgba(0, 0, 0, 0.15)' }} />
        {message.tone === 'nudge' && <StarDoodle />}
        <p style={{ fontFamily: BODY, fontSize: 9.5, fontWeight: 800, letterSpacing: '0.2em', color: tone.accent, lineHeight: 1 }}>
          {tone.eyebrow}
        </p>
        <p style={{ fontFamily: CHALK, fontSize: 25, fontWeight: 700, color: INK, lineHeight: 1.15, marginTop: 5 }}>
          {message.text}
        </p>
        {message.detail ? (
          <p style={{ fontFamily: BODY, fontSize: 12, color: stapuRgba(STAPU_DUSK_INDIGO, 0.7), marginTop: 3 }}>{message.detail}</p>
        ) : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The big note (switch and rest cards)
// ---------------------------------------------------------------------------

export interface StapuSwitchCardProps {
  eyebrow: string;
  lit: number;
  total: number;
  title: string;
  subtitle: string;
  seconds: number;
}

export function StapuSwitchCard({ eyebrow, lit, total, title, subtitle, seconds }: StapuSwitchCardProps) {
  return (
    <div
      className="stapu-switch pointer-events-none absolute z-40 text-center"
      style={{ left: '50%', top: '50%', width: 'min(420px, calc(100% - 32px))', transform: 'translate(-50%, -50%) rotate(-0.6deg)' }}
      data-testid="stapu-switch"
    >
      <div style={{
        position: 'relative', padding: '24px 26px 20px', borderRadius: 4,
        background: `linear-gradient(175deg, ${PAPER} 0%, ${PAPER} 72%, ${PAPER_EDGE} 100%)`,
        boxShadow: '0 22px 44px rgba(20, 10, 4, 0.45)',
      }}>
        <span style={{ position: 'absolute', left: 22, top: -10, width: 70, height: 20, transform: 'rotate(-6deg)', background: stapuRgba(STAPU_MARIGOLD, 0.7) }} />
        <span style={{ position: 'absolute', right: 22, top: -10, width: 70, height: 20, transform: 'rotate(5deg)', background: stapuRgba(STAPU_MARIGOLD, 0.7) }} />
        <p style={{ fontFamily: BODY, fontSize: 10.5, fontWeight: 800, letterSpacing: '0.22em', color: STAPU_TERRACOTTA }}>{eyebrow}</p>
        {total > 0 && (
          <div className="flex justify-center" style={{ gap: 4, marginTop: 12 }} aria-label={`${lit} of ${total} clean`}>
            {Array.from({ length: total }, (_, i) => <Pip key={i} state={i < lit ? 'clean' : 'missed'} />)}
          </div>
        )}
        <p className="stapu-balance" style={{ fontFamily: CHALK, fontSize: 30, fontWeight: 700, color: INK, lineHeight: 1.15, marginTop: 12 }}>{title}</p>
        <p style={{ fontFamily: BODY, fontSize: 13, color: stapuRgba(STAPU_DUSK_INDIGO, 0.72), marginTop: 6 }}>{subtitle}</p>
        <div
          style={{
            width: 64, height: 64, margin: '14px auto 0', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: `2.5px dashed ${stapuRgba(STAPU_TERRACOTTA, 0.7)}`,
          }}
        >
          <span key={seconds} className="stapu-pop" style={{ fontFamily: CHALK, fontSize: 38, fontWeight: 700, color: INK, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
            {seconds > 0 ? seconds : ''}
          </span>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The whole playing HUD
// ---------------------------------------------------------------------------

export interface StapuPlayHudProps {
  hud: StapuHudState;
  poseLost: boolean;
  levelNumber: number;
  levelName: string;
  perLeg: number;
  champion: number;
  /** Level 2: show a running tally instead of attempt stones; the slate counts it. */
  tally?: StapuTally;
  /** The switch card's first line. */
  switchEyebrow?: string;
  /** The switch card's title and second line. */
  switchTitle?: string;
  switchSubtitle?: string;
  /** The slate's heading. */
  boardTitle?: string;
  /** Seconds left on the rest card; null or absent when not resting. */
  restSecs?: number | null;
  /** Level 2: show the big-court board instead of the lane board. */
  court?: StapuCourtBoardData;
  /** A level's own board in the slate's place (Level 3's final board). */
  board?: React.ReactNode;
}

/** Title sign, lane board, the one message, and the switch card, from the engine's HUD state. */
export const STAPU_REST_EYEBROW = 'TAKE A BREATH';
export const STAPU_REST_TITLE = 'Rest for a moment';
export const STAPU_REST_SUBTITLE = 'Both feet down. We carry on in a few seconds.';

export function StapuPlayHud({
  hud, poseLost, levelNumber, levelName, perLeg, champion, tally, switchEyebrow = 'LEG ONE DONE',
  switchTitle = 'Now stand on your left leg', switchSubtitle = 'Move your chair to your other side', boardTitle, restSecs = null, court, board,
}: StapuPlayHudProps) {
  return (
    <>
      <StapuTitleBar
        levelNumber={levelNumber}
        levelName={levelName}
        outcomes={[hud.outcomesLeg1, hud.outcomesLeg2]}
        perLeg={perLeg}
        leg={hud.leg}
        standing={hud.standing}
        slips={hud.slips}
        active={hud.stage === 'playing'}
        tally={tally}
      />
      {board ?? (court ? (
        <StapuCourtBoard court={court} you={tally ? tally.value : hud.cleanTaps} champion={champion} />
      ) : (
        <StapuScoreboard you={tally ? tally.value : hud.cleanTaps} champion={champion} title={boardTitle} />
      ))}
      {restSecs !== null && (
        <StapuSwitchCard
          eyebrow={STAPU_REST_EYEBROW}
          lit={0}
          total={0}
          title={STAPU_REST_TITLE}
          subtitle={STAPU_REST_SUBTITLE}
          seconds={restSecs}
        />
      )}
      {restSecs === null && hud.stage === 'switch' && (
        <StapuSwitchCard
          eyebrow={switchEyebrow}
          lit={hud.switchGemsLit}
          total={hud.switchGemsTotal}
          title={switchTitle}
          subtitle={switchSubtitle}
          seconds={hud.switchSecs}
        />
      )}
      <StapuToast message={stapuMessages(hud, poseLost)} />
    </>
  );
}
