'use client';

/**
 * mango-overlay.tsx — the Mango Season game layer's HUD, for every level.
 *
 * Every piece belongs to the orchard:
 *
 *   MangoSign      a carved teak signboard hanging on jute rope at the top
 *                  left, beside the pause button: आंबा · Mango Season, the
 *                  level, and one mango per jump (gold, ripe, or taken by a
 *                  monkey).
 *   MangoTally     a small woven-basket badge at the top right, under the
 *                  exit button: how many mangoes are in the basket.
 *   MangoCueCard   a paper tag tied on with twine at the side of the play
 *                  area: the one message. Speaks tier 1 through the shared
 *                  message voice (the engine speaks everything else).
 *   MangoChrome    scoped styles: restyles the shell's pause and exit buttons
 *                  ONLY while a Mango Season layer is mounted.
 *
 * The top middle of the screen is kept clear: the mango hangs there.
 * Everything shown is the engine's own state; nothing here counts anything.
 */
import React from 'react';
import { useMessageVoice } from '@/components/games/shared/game-message-slot';
import type { GameMessage } from '@/lib/game/game-message';
import { mangoMessage, type MangoHudState } from '@/lib/mango-season/mango-hud';
import { CORAL, INK, LATERITE, LEAF_DEEP, MANGO_GOLD, MANGO_SAFFRON, mangoRgba } from '@/lib/mango-season/mango-palette';
import { MANGO_DEVANAGARI, MANGO_SERIF } from './mango-fonts';

const BODY = 'var(--font-inter), Inter, system-ui, sans-serif';
const SERIF = `${MANGO_SERIF}, Georgia, serif`;
const DEVA = `${MANGO_DEVANAGARI}, ${MANGO_SERIF}, serif`;
const CREAM = '#FBF1DA';
const TEAK = 'linear-gradient(160deg, #9A6236 0%, #7A4626 45%, #5C3219 100%)';
const PANEL = `radial-gradient(130% 120% at 90% 0%, ${mangoRgba(MANGO_SAFFRON, 0.16)}, rgba(0, 0, 0, 0) 55%), linear-gradient(180deg, #275A33, ${LEAF_DEEP})`;

/** The attribute the layer root carries, so the chrome styles can scope to it. */
export const MANGO_LAYER_ATTR = 'data-mango-layer';

const CSS = `
.iso:has([${MANGO_LAYER_ATTR}]) [data-testid="pause-button"] {
  width: 52px !important; height: 52px !important;
  left: 16px !important; top: calc(16px + env(safe-area-inset-top, 0px)) !important;
  border-radius: 16px !important;
  background: linear-gradient(180deg, #2E6A3B, ${LEAF_DEEP}) !important;
  border: 2px solid ${mangoRgba(MANGO_SAFFRON, 0.8)} !important;
  color: ${CREAM} !important;
  box-shadow: 0 0 0 3px rgba(92, 50, 25, 0.85), 0 10px 24px rgba(20, 10, 4, 0.38) !important;
}
.iso:has([${MANGO_LAYER_ATTR}]) [data-testid="pause-button"] svg { width: 20px; height: 20px; stroke-width: 0; }
.iso:has([${MANGO_LAYER_ATTR}]) [data-testid="pause-button"] svg rect { fill: currentColor; rx: 1.5px; }
.iso:has([${MANGO_LAYER_ATTR}]) button.absolute[aria-label="Exit"] {
  width: 42px !important; height: 42px !important;
  top: calc(16px + env(safe-area-inset-top, 0px)) !important; right: 16px !important;
  background: linear-gradient(180deg, #2E6A3B, ${LEAF_DEEP}) !important;
  border: 2px solid ${mangoRgba(MANGO_SAFFRON, 0.65)} !important;
  color: ${CREAM} !important;
  box-shadow: 0 8px 20px rgba(20, 10, 4, 0.32) !important;
}
.iso:has([${MANGO_LAYER_ATTR}]) [data-testid="pause-button"]:hover,
.iso:has([${MANGO_LAYER_ATTR}]) button.absolute[aria-label="Exit"]:hover { border-color: ${MANGO_GOLD} !important; }
.mango-sign { position: absolute; left: 82px; top: calc(14px + env(safe-area-inset-top, 0px)); z-index: 20; pointer-events: none; }
.mango-sign::before, .mango-sign::after { content: ''; position: absolute; top: -40px; width: 3px; height: 44px;
  background: repeating-linear-gradient(to bottom, #C9A066 0 4px, #8E6A3A 4px 7px); border-radius: 2px; }
.mango-sign::before { left: 26px; } .mango-sign::after { right: 26px; }
.mango-peg { position: absolute; width: 7px; height: 7px; border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #F3D9A0, #9C7A3C 60%, #5A4220); box-shadow: 0 1px 1px rgba(0, 0, 0, 0.5); }
.mango-tally { position: absolute; right: 16px; top: calc(70px + env(safe-area-inset-top, 0px)); z-index: 20; pointer-events: none; }
.mango-cue { position: absolute; left: 22px; top: 50%; transform: translateY(-50%) rotate(-1.2deg); max-width: min(330px, 28vw);
  z-index: 30; pointer-events: none; animation: mango-cue-in 260ms cubic-bezier(.2,.8,.2,1) 1 both; }
@keyframes mango-cue-in { from { opacity: 0; transform: translateY(calc(-50% + 12px)) rotate(-4deg) scale(0.96); } to { opacity: 1; transform: translateY(-50%) rotate(-1.2deg); } }
@keyframes mango-pip-now { 0%, 100% { filter: drop-shadow(0 0 0 ${mangoRgba(MANGO_GOLD, 0)}); transform: translateY(0); } 50% { filter: drop-shadow(0 0 5px ${mangoRgba(MANGO_GOLD, 0.95)}); transform: translateY(-1.5px); } }
@keyframes mango-pop { 0% { transform: scale(1.5); } 100% { transform: scale(1); } }
.mango-pip-now { animation: mango-pip-now 1.6s ease-in-out infinite; }
.mango-pop { display: inline-block; animation: mango-pop 480ms cubic-bezier(.2,.8,.2,1) 1; }
.mango-pill-a, .mango-taken-short { display: none !important; }
@media (max-aspect-ratio: 1/1) {
  .mango-sign { left: 10px; top: calc(80px + env(safe-area-inset-top, 0px)); }
  .mango-sign::before, .mango-sign::after { display: none; }
  .mango-sign-inner { min-width: 0 !important; padding: 7px 10px 8px !important; }
  .mango-sign-en, .mango-pill-b, .mango-taken-long { display: none !important; }
  .mango-pill-a, .mango-taken-short { display: inline-block !important; }
  .mango-sign-name { font-size: 16.5px !important; }
  .mango-tally { right: 10px; top: calc(70px + env(safe-area-inset-top, 0px)); }
  .mango-tally-label { display: none; }
  .mango-tally-inner { padding: 4px 10px 4px 6px !important; }
  .mango-cue { left: 10px; top: 42%; max-width: 42vw; }
  .mango-cue-text { font-size: 21px !important; }
  /* Eight mangoes (Level 3): smaller pips keep the board narrow, so it never covers the mango hanging above the player. */
  .mango-pips-many { gap: 3px !important; }
  .mango-pips-many svg { width: 14px; height: 14px; }
  .mango-pips-many .mango-taken-short { display: none !important; }
}
@media (prefers-reduced-motion: reduce) {
  .mango-pip-now, .mango-pop, .mango-cue { animation: none; }
}
`;

export function MangoChrome(): React.ReactElement {
  return <style dangerouslySetInnerHTML={{ __html: CSS }} />;
}

function Pegs() {
  return (
    <>
      <span className="mango-peg" style={{ left: 5, top: 5 }} />
      <span className="mango-peg" style={{ right: 5, top: 5 }} />
      <span className="mango-peg" style={{ left: 5, bottom: 5 }} />
      <span className="mango-peg" style={{ right: 5, bottom: 5 }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// A mango pip
// ---------------------------------------------------------------------------

type PipState = 'golden' | 'ripe' | 'snatched' | 'now' | 'next';

const PIP_D = 'M9 1.6 C 14.4 1.4, 16.2 6.4, 15.6 10.6 C 15.1 14.6, 12 16.6, 9 16.4 C 6.6 16.3, 5.3 15.2, 4.8 13.4 C 3.7 13.4, 2.9 11.9, 3.3 9.9 C 3.4 5.1, 5.3 1.7, 9 1.6 Z';

function Pip({ state }: { state: PipState }) {
  const id = React.useId();
  return (
    <svg width={20} height={20} viewBox="0 0 18 18" aria-hidden="true" data-pip={state}
      className={state === 'now' ? 'mango-pip-now' : undefined} style={{ flex: '0 0 auto', overflow: 'visible' }}>
      <defs>
        <radialGradient id={`${id}-g`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#FFFBE0" />
          <stop offset="0.4" stopColor={MANGO_GOLD} />
          <stop offset="1" stopColor="#D9961A" />
        </radialGradient>
        <radialGradient id={`${id}-r`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#FFF1A8" />
          <stop offset="0.4" stopColor={MANGO_SAFFRON} />
          <stop offset="1" stopColor="#B8661A" />
        </radialGradient>
      </defs>
      {state === 'golden' && (
        <>
          <circle cx={9} cy={9} r={9} fill={mangoRgba(MANGO_GOLD, 0.25)} />
          <path d={PIP_D} fill={`url(#${id}-g)`} />
          <path d="M14.5 2 L 15.2 3.6 L 16.8 4.3 L 15.2 5 L 14.5 6.6 L 13.8 5 L 12.2 4.3 L 13.8 3.6 Z" fill="#FFFFFF" />
        </>
      )}
      {state === 'ripe' && <path d={PIP_D} fill={`url(#${id}-r)`} />}
      {state === 'snatched' && (
        <>
          <path d={PIP_D} fill="rgba(160, 120, 80, 0.45)" />
          <path d="M14.2 4 C 12 5.4, 12.2 7.6, 14.6 8.4 C 13 9.8, 13.4 11.8, 15.4 12.2" stroke={CORAL} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        </>
      )}
      {state === 'now' && <path d={PIP_D} fill={mangoRgba(MANGO_GOLD, 0.22)} stroke={MANGO_GOLD} strokeWidth={1.4} />}
      {state === 'next' && <path d={PIP_D} fill="none" stroke={mangoRgba(CREAM, 0.45)} strokeWidth={1.1} strokeDasharray="2 1.6" />}
      <path d="M9 1.8 L 9.4 0" stroke={state === 'next' ? mangoRgba(CREAM, 0.4) : '#5A4A22'} strokeWidth={1} strokeLinecap="round" />
    </svg>
  );
}

function pipStates(pips: string, total: number, mango: number, active: boolean): PipState[] {
  return Array.from({ length: total }, (_, i) => {
    const c = pips[i];
    if (c === 'g') return 'golden';
    if (c === 'r') return 'ripe';
    if (c === 's') return 'snatched';
    return active && i === mango - 1 ? 'now' : 'next';
  });
}

// ---------------------------------------------------------------------------
// The signboard
// ---------------------------------------------------------------------------

export interface MangoSignProps {
  levelNumber: number;
  levelName: string;
  hud: MangoHudState;
}

export function MangoSign({ levelNumber, levelName, hud }: MangoSignProps) {
  const active = hud.stage !== 'intro' && hud.stage !== 'ending';
  return (
    <div className="mango-sign" data-testid="mango-sign">
      <div style={{ position: 'relative', padding: 4, borderRadius: 12, background: TEAK, boxShadow: '0 14px 28px rgba(20, 10, 4, 0.4), inset 0 1px 0 rgba(255, 220, 170, 0.32)' }}>
        <Pegs />
        <div className="mango-sign-inner" style={{
          minWidth: 238, borderRadius: 8, padding: '9px 16px 10px', background: PANEL,
          border: `1.5px solid ${mangoRgba(MANGO_SAFFRON, 0.72)}`,
        }}>
          <p style={{ display: 'flex', alignItems: 'baseline', gap: 8, lineHeight: 1 }}>
            <span style={{ fontFamily: DEVA, fontSize: 19, color: MANGO_SAFFRON, textShadow: '0 1px 0 rgba(0, 0, 0, 0.35)' }}>आंबा</span>
            <span className="mango-sign-en" style={{ fontFamily: BODY, fontSize: 10, fontWeight: 800, letterSpacing: '0.24em', color: mangoRgba(MANGO_SAFFRON, 0.92) }}>MANGO SEASON</span>
            <span className="mango-pill-a" style={{
              fontFamily: BODY, fontSize: 9, fontWeight: 800, letterSpacing: '0.12em', color: INK, whiteSpace: 'nowrap',
              background: MANGO_SAFFRON, borderRadius: 4, padding: '3px 5px 2px', boxShadow: `1.5px 1.5px 0 ${LATERITE}`,
            }}>
              LEVEL {levelNumber}
            </span>
          </p>
          <div className="flex items-center" style={{ gap: 8, marginTop: 4 }}>
            <span className="mango-pill-b" style={{
              fontFamily: BODY, fontSize: 9.5, fontWeight: 800, letterSpacing: '0.14em', color: INK, whiteSpace: 'nowrap', flex: '0 0 auto',
              background: MANGO_SAFFRON, borderRadius: 4, padding: '3px 6px 2px', boxShadow: `1.5px 1.5px 0 ${LATERITE}`,
            }}>
              LEVEL {levelNumber}
            </span>
            <span className="mango-sign-name" style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 700, fontStyle: 'italic', color: CREAM, lineHeight: 1.05, whiteSpace: 'nowrap', textShadow: '0 2px 0 rgba(0, 0, 0, 0.3)' }}>
              {levelName}
            </span>
          </div>
          <div className={hud.total > 5 ? 'mango-pips mango-pips-many flex items-center' : 'mango-pips flex items-center'} style={{ gap: 5, marginTop: 8 }} aria-label={`Mango ${hud.mango} of ${hud.total}`}>
            {pipStates(hud.pips, hud.total, hud.mango, active).map((s, i) => <Pip key={i} state={s} />)}
            {hud.snatched > 0 && (
              <span style={{ marginLeft: 6, fontFamily: BODY, fontSize: 10, fontWeight: 800, letterSpacing: '0.1em', color: mangoRgba(CORAL, 0.95), whiteSpace: 'nowrap' }}>
                <span className="mango-taken-long">{hud.snatched} TO THE MONKEYS</span>
                <span className="mango-taken-short">{hud.snatched} TAKEN</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The basket badge
// ---------------------------------------------------------------------------

function BasketIcon() {
  return (
    <svg width={44} height={36} viewBox="0 0 44 36" aria-hidden="true">
      <ellipse cx={22} cy={11} rx={19} ry={5} fill="#7A5428" />
      <ellipse cx={22} cy={11.5} rx={17} ry={4} fill="#E6C778" />
      <path d={PIP_D} transform="translate(9 0) scale(0.75)" fill={MANGO_SAFFRON} />
      <path d={PIP_D} transform="translate(20 -1) scale(0.8)" fill="#F7C948" />
      <path d="M3 11 C 4 24, 10 32, 16 33 L 28 33 C 34 32, 40 24, 41 11 C 30 15, 14 15, 3 11 Z" fill="#C99A55" />
      <path d="M6 18 Q 22 24 38 18 M 9 25 Q 22 30 35 25" stroke="rgba(90, 60, 24, 0.6)" strokeWidth={1.4} fill="none" />
      <path d="M12 14 L 14 33 M 22 15 L 22 33 M 32 14 L 30 33" stroke="rgba(90, 60, 24, 0.45)" strokeWidth={1.2} />
      <path d="M3 11 C 14 15, 30 15, 41 11" stroke="#A97A3A" strokeWidth={2.4} fill="none" />
    </svg>
  );
}

export function MangoTally({ basket, total }: { basket: number; total: number }) {
  return (
    <div className="mango-tally" data-testid="mango-tally" data-basket={basket}>
      <div style={{ position: 'relative', padding: 4, borderRadius: 14, background: TEAK, boxShadow: '0 14px 28px rgba(20, 10, 4, 0.4), inset 0 1px 0 rgba(255, 220, 170, 0.32)' }}>
        <div className="mango-tally-inner flex items-center" style={{ gap: 8, padding: '6px 12px 6px 8px', borderRadius: 10, background: PANEL, border: `1.5px solid ${mangoRgba(MANGO_SAFFRON, 0.6)}` }}>
          <BasketIcon />
          <div style={{ lineHeight: 1 }}>
            <p style={{ fontFamily: SERIF, fontSize: 26, fontWeight: 800, color: CREAM, fontVariantNumeric: 'tabular-nums' }}>
              <span key={basket} className={basket > 0 ? 'mango-pop' : undefined}>{basket}</span>
              <span style={{ fontSize: 16, fontWeight: 600, color: mangoRgba(CREAM, 0.6) }}> / {total}</span>
            </p>
            <p className="mango-tally-label" style={{ fontFamily: BODY, fontSize: 8.5, fontWeight: 800, letterSpacing: '0.18em', color: mangoRgba(MANGO_SAFFRON, 0.9), marginTop: 4 }}>IN THE BASKET</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The paper tag (the one message)
// ---------------------------------------------------------------------------

const TONE: Record<'alert' | 'action' | 'nudge', { eyebrow: string; accent: string; tape: string }> = {
  alert: { eyebrow: 'HOLD ON', accent: '#B8452E', tape: mangoRgba(CORAL, 0.8) },
  action: { eyebrow: 'NOW', accent: LATERITE, tape: mangoRgba(MANGO_SAFFRON, 0.8) },
  nudge: { eyebrow: 'WELL DONE', accent: '#3F7A3A', tape: mangoRgba(MANGO_GOLD, 0.85) },
};

export interface MangoCueCardProps {
  message: GameMessage | null;
  /** A number to show large on the tag (the breath's seconds), or null. */
  count?: number | null;
  /** Silence the tier-1 voice (the shell's pause menu is open). */
  speak?: boolean;
}

export function MangoCueCard({ message, count = null, speak = true }: MangoCueCardProps) {
  useMessageVoice(message, speak, true);
  if (!message) return null;
  const tone = TONE[message.tone ?? 'action'];
  return (
    <div key={message.key} className="mango-cue" role="status" aria-live="polite" data-testid="mango-cue">
      <div style={{
        position: 'relative', padding: '15px 20px 14px', borderRadius: 5,
        background: `radial-gradient(120% 90% at 0% 0%, rgba(255, 255, 255, 0.4), rgba(255, 255, 255, 0) 60%), linear-gradient(176deg, #FBF1DA 0%, #F6E6C4 72%, #EED8AA 100%)`,
        boxShadow: '0 14px 30px rgba(20, 10, 4, 0.42), inset 0 0 0 1px rgba(160, 110, 50, 0.22)',
      }}>
        <span style={{ position: 'absolute', left: '50%', top: -10, width: 68, height: 19, transform: 'translateX(-50%) rotate(-3deg)', background: tone.tape, boxShadow: '0 1px 2px rgba(0, 0, 0, 0.15)' }} />
        {message.tone === 'nudge' && (
          <svg width={30} height={32} viewBox="-15 -16 30 32" aria-hidden="true" style={{ position: 'absolute', right: -10, top: -14 }}>
            <circle r={13} fill={mangoRgba(MANGO_GOLD, 0.35)} />
            <path d={PIP_D} transform="translate(-9 -9)" fill={MANGO_GOLD} stroke="#C9861A" strokeWidth={0.8} />
          </svg>
        )}
        <p style={{ fontFamily: BODY, fontSize: 9.5, fontWeight: 800, letterSpacing: '0.2em', color: tone.accent, lineHeight: 1 }}>{tone.eyebrow}</p>
        <p className="mango-cue-text" style={{ fontFamily: SERIF, fontSize: 26, fontWeight: 700, color: INK, lineHeight: 1.12, marginTop: 6, textWrap: 'balance' }}>
          {message.text}
        </p>
        {message.detail ? (
          <p style={{ fontFamily: BODY, fontSize: 12.5, color: 'rgba(46, 36, 24, 0.72)', marginTop: 5, lineHeight: 1.35 }}>{message.detail}</p>
        ) : null}
        {count !== null && count > 0 && (
          <p key={count} className="mango-pop" style={{ fontFamily: SERIF, fontSize: 34, fontWeight: 800, color: LATERITE, lineHeight: 1, marginTop: 8 }}>{count}</p>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The whole playing HUD
// ---------------------------------------------------------------------------

export interface MangoPlayHudProps {
  hud: MangoHudState;
  poseLost: boolean;
  levelNumber: number;
  levelName: string;
  speak?: boolean;
}

export function MangoPlayHud({ hud, poseLost, levelNumber, levelName, speak = true }: MangoPlayHudProps) {
  const message = mangoMessage(hud, poseLost);
  return (
    <>
      <MangoSign levelNumber={levelNumber} levelName={levelName} hud={hud} />
      <MangoTally basket={hud.basket} total={hud.total} />
      <MangoCueCard message={message} count={hud.stage === 'breath' ? hud.breathSecs : null} speak={speak} />
    </>
  );
}
