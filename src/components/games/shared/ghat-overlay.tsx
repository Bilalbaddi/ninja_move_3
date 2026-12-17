'use client';

/**
 * ghat-overlay.tsx — the Walk Speed game layer's words on screen, for every
 * level. Polished brass and dark temple wood, cream writing, saffron light.
 *
 *   GhatChrome     scoped styles: restyles the shell's pause and exit buttons
 *                  ONLY while a Walk Speed layer is mounted.
 *   TitlePlate     top left beside the pause button: घाट · Evening on the
 *                  Ghats, the level, and four little diyas for the four steps
 *                  (the two lamp posts, back to the start, the walk), lit as
 *                  each is done.
 *   GuideBanner    the one line on screen, large enough to read from the path,
 *                  with a small eyebrow saying where in the steps we are. On
 *                  the first lamp post it carries a sketch of the set-up.
 *   BellCountdown  the three bells before the walk, then "Walk".
 *   EndingCard     "Practice done." and the evening's last line.
 *   RotateNotice   the phone held upright: turn it on its side.
 *
 * Everything shown is the engines' own state; nothing here counts anything.
 * No clock is ever shown during the walk: it is never a race.
 */
import React from 'react';
import {
  BRASS, BRASS_DEEP, BRASS_LIGHT, CREAM, CREAM_DIM, MARIGOLD, MARIGOLD_LIGHT, SAFFRON, VERMILION, rgba,
} from '@/lib/walk-speed/ghat-palette';
import { GHAT_BODY, GHAT_DEVANAGARI, GHAT_DISPLAY } from './ghat-fonts';
import { DiyaSvg } from './ghat-world';

/** The attribute the layer root carries, so the chrome styles can scope to it. */
export const GHAT_LAYER_ATTR = 'data-ghat-layer';

const WOOD = 'linear-gradient(170deg, rgba(58, 22, 30, 0.86) 0%, rgba(30, 12, 24, 0.9) 100%)';
const BRASS_RING = `0 0 0 1.5px ${rgba(BRASS, 0.95)}, 0 0 0 4px rgba(24, 8, 16, 0.75), 0 0 0 5px ${rgba(BRASS_LIGHT, 0.35)}, 0 16px 34px rgba(8, 2, 10, 0.5)`;

export const GHAT_OVERLAY_CSS = `
.iso:has([${GHAT_LAYER_ATTR}]) [data-testid="pause-button"] {
  border-radius: 999px !important;
  background: radial-gradient(circle at 35% 30%, rgba(90, 36, 44, 0.95), rgba(26, 10, 20, 0.95)) !important;
  border: 2px solid ${BRASS} !important;
  color: ${BRASS_LIGHT} !important;
  box-shadow: 0 0 0 3px rgba(20, 6, 14, 0.85), 0 10px 26px rgba(8, 2, 10, 0.5), inset 0 1px 0 rgba(255, 220, 160, 0.25) !important;
}
.iso:has([${GHAT_LAYER_ATTR}]) [aria-label="Exit"] {
  background: radial-gradient(circle at 35% 30%, rgba(90, 36, 44, 0.92), rgba(26, 10, 20, 0.92)) !important;
  border: 1.5px solid ${rgba(BRASS, 0.85)} !important;
  color: ${BRASS_LIGHT} !important;
}
@keyframes go-in { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }
@keyframes go-pop { 0% { opacity: 0; transform: scale(0.6); } 40% { opacity: 1; transform: scale(1.08); } 100% { opacity: 1; transform: scale(1); } }
@keyframes go-out { 0% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(1.6); } }
@keyframes go-ring { 0% { transform: scale(0.85); opacity: 0.9; } 100% { transform: scale(1.5); opacity: 0; } }
@keyframes go-glow { 0%, 100% { opacity: 0.75; } 50% { opacity: 1; } }
@keyframes go-tilt { 0%, 30% { transform: rotate(0deg); } 60%, 100% { transform: rotate(-90deg); } }
@keyframes go-shake { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-5px); } 40% { transform: translateX(5px); } 60% { transform: translateX(-3px); } 80% { transform: translateX(3px); } }
.go-in { animation: go-in 0.45s cubic-bezier(.2,.8,.3,1) both; }
.go-pop { animation: go-pop 0.55s cubic-bezier(.2,.8,.3,1.1) both; }
.go-out { animation: go-out 1.1s ease-out both; }
.go-ring { animation: go-ring 1s ease-out both; }
.go-glow { animation: go-glow 2.4s ease-in-out infinite; }
.go-tilt { animation: go-tilt 2.4s ease-in-out infinite alternate; }
.go-shake { animation: go-shake 0.5s ease-in-out both; }
@media (prefers-reduced-motion: reduce) {
  .go-in, .go-pop, .go-out, .go-ring, .go-glow, .go-tilt, .go-shake { animation-duration: 0.01s !important; animation-iteration-count: 1 !important; }
}
`;

/** Scoped styles for the shell's own buttons while this layer is up. */
export function GhatChrome() {
  return <style>{GHAT_OVERLAY_CSS}</style>;
}

export const STEP_LABELS = ['Your height', 'Camera check', 'Back to the start', 'Walk the path'] as const;

export interface TitlePlateProps {
  levelNumber: number;
  levelName: string;
  practice: boolean;
  /** 0..steps: steps done. */
  stepsDone: number;
  compact: boolean;
  /** The level's steps, one little diya each (default: Level 1's four). */
  steps?: readonly string[];
  /** The tag at the end of the diyas for a scored level, e.g. "BEST OF 2". */
  badge?: string | null;
}

export function TitlePlate({ levelNumber, levelName, practice, stepsDone, compact, steps = STEP_LABELS, badge = null }: TitlePlateProps) {
  const tag = practice ? 'PRACTICE' : badge;
  return (
    <div
      className="go-in"
      style={{
        borderRadius: 18,
        padding: compact ? '8px 12px 9px' : '10px 16px 11px',
        background: WOOD,
        boxShadow: BRASS_RING,
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        color: CREAM,
        minWidth: compact ? 0 : 196,
        // Room for one more little diya per step beyond four, so the badge never spills out.
        maxWidth: (compact ? 180 : 240) + Math.max(0, steps.length - 4) * (compact ? 24 : 28),
        pointerEvents: 'none',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontFamily: GHAT_DEVANAGARI, fontSize: compact ? 22 : 28, lineHeight: 1, color: MARIGOLD, textShadow: `0 0 14px ${rgba(SAFFRON, 0.6)}` }}>घाट</span>
        <span style={{ fontFamily: GHAT_DISPLAY, fontWeight: 700, fontSize: compact ? 15 : 18, lineHeight: 1.05, letterSpacing: '0.01em' }}>
          Evening on the Ghats
        </span>
      </div>
      {!compact ? (
        <div style={{ marginTop: 4, fontFamily: GHAT_BODY, fontSize: 11.5, color: CREAM_DIM, letterSpacing: '0.02em' }}>
          Level {levelNumber} · {levelName}
        </div>
      ) : null}
      <div style={{ marginTop: 7, display: 'flex', alignItems: 'center', gap: compact ? 5 : 7 }}>
        {steps.map((label, i) => {
          const done = i < stepsDone;
          const now = i === stepsDone;
          return (
            <div key={label} title={label} style={{ position: 'relative', width: compact ? 16 : 19, height: compact ? 18 : 21, opacity: done || now ? 1 : 0.45 }}>
              <DiyaSvg s={compact ? 16 : 19} lit={done || now} glow={now} />
            </div>
          );
        })}
        {tag ? (
          <span
            style={{
              marginLeft: 'auto', fontFamily: GHAT_BODY, fontSize: 9.5, fontWeight: 700, letterSpacing: '0.12em', whiteSpace: 'nowrap',
              color: '#1A0A10', background: `linear-gradient(180deg, ${MARIGOLD_LIGHT}, ${MARIGOLD})`, padding: '3px 7px', borderRadius: 999,
            }}
          >
            {tag}
          </span>
        ) : null}
      </div>
      {!compact && stepsDone < steps.length ? (
        <div style={{ marginTop: 5, fontFamily: GHAT_BODY, fontSize: 11, color: MARIGOLD_LIGHT, letterSpacing: '0.03em' }}>
          Step {stepsDone + 1} of {steps.length} · {steps[stepsDone]}
        </div>
      ) : null}
    </div>
  );
}

/** The set-up, sketched from above: the camera about three metres away, the player in the middle, the lamp posts two metres apart with the start mark before the first. Nothing on the floor. */
export function SetupSketch({ w }: { w: number }) {
  return (
    <svg width={w} height={w * 0.62} viewBox="0 0 160 100" aria-label="Stand about three metres from the camera, in the middle of the picture. The game places the lamp posts two metres apart, with a start mark before the first. Nothing needs to be put on the floor." role="img">
      <path d="M24 26 L 140 26" stroke={rgba(CREAM, 0.35)} strokeWidth="9" strokeLinecap="round" />
      <ellipse cx="34" cy="26" rx="7" ry="3" fill="none" stroke={MARIGOLD} strokeWidth="1.6" />
      <text x="34" y="42" textAnchor="middle" fontSize="7" fill={MARIGOLD} fontFamily="Inter, sans-serif">start</text>
      <path d="M56 16 L 56 36 M120 16 L 120 36" stroke={MARIGOLD} strokeWidth="2.4" strokeDasharray="3 2.5" />
      <circle cx="56" cy="12" r="2.6" fill={MARIGOLD} />
      <circle cx="120" cy="12" r="2.6" fill={MARIGOLD} />
      <circle cx="80" cy="26" r="5" fill={CREAM} />
      <path d="M59 7 L 117 7" stroke={rgba(CREAM, 0.55)} strokeWidth="0.9" />
      <text x="88" y="5" textAnchor="middle" fontSize="7.5" fill={CREAM} fontFamily="Inter, sans-serif">2 m</text>
      <path d="M80 34 L 80 80" stroke={rgba(CREAM, 0.5)} strokeWidth="1" strokeDasharray="3 3" />
      <text x="86" y="62" fontSize="8" fill={CREAM_DIM} fontFamily="Inter, sans-serif">about 3 m</text>
      <rect x="70" y="82" width="20" height="11" rx="2.5" fill="#1A1020" stroke={BRASS_LIGHT} strokeWidth="1.4" />
      <circle cx="74" cy="87.5" r="1.6" fill={BRASS_LIGHT} />
      <text x="96" y="91" fontSize="8" fill={CREAM_DIM} fontFamily="Inter, sans-serif">camera</text>
    </svg>
  );
}

export type BannerTone = 'guide' | 'again' | 'go';

export interface GuideBannerProps {
  eyebrow: string;
  message: string;
  tone: BannerTone;
  /** Show the sketch of the set-up beside the line. */
  sketch: boolean;
  /** Bumped to replay the shake on a walk not read. */
  shakeKey: number;
  compact: boolean;
}

export function GuideBanner({ eyebrow, message, tone, sketch, shakeKey, compact }: GuideBannerProps) {
  const edge = tone === 'again' ? VERMILION : tone === 'go' ? MARIGOLD : BRASS;
  return (
    <div
      key={`${message}:${shakeKey}`}
      className={tone === 'again' ? 'go-in go-shake' : 'go-in'}
      role="status"
      aria-live="polite"
      style={{
        display: 'flex', alignItems: 'center', gap: 14,
        margin: '0 auto', maxWidth: 880, width: 'fit-content',
        borderRadius: 20,
        padding: compact ? '9px 16px 10px' : '12px 22px 14px',
        background: WOOD,
        boxShadow: `0 0 0 1.5px ${rgba(edge, 0.95)}, 0 0 0 4px rgba(24, 8, 16, 0.75), 0 0 0 5px ${rgba(edge, 0.35)}, 0 0 28px ${rgba(edge, tone === 'guide' ? 0.12 : 0.3)}, 0 16px 34px rgba(8, 2, 10, 0.5)`,
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        pointerEvents: 'none',
      }}
    >
      {sketch && !compact ? <div style={{ flex: '0 0 auto' }}><SetupSketch w={150} /></div> : null}
      <div style={{ minWidth: 0 }}>
        <div style={{ fontFamily: GHAT_BODY, fontSize: compact ? 10 : 11.5, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', color: tone === 'again' ? '#FF9A7A' : MARIGOLD_LIGHT }}>
          {eyebrow}
        </div>
        <div style={{ marginTop: 3, fontFamily: GHAT_DISPLAY, fontWeight: 700, fontSize: compact ? 'clamp(18px, 2.7vw, 26px)' : 'clamp(20px, 2.6vw, 38px)', lineHeight: 1.12, color: CREAM, textShadow: '0 2px 10px rgba(0,0,0,0.45)' }}>
          {message}
        </div>
      </div>
    </div>
  );
}

/** Three small bells, then "Walk". */
export function BellCountdown({ n }: { n: number | null }) {
  if (n === null) return null;
  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none" aria-live="assertive">
      <div key={n} className="go-pop" style={{ position: 'relative', width: 'min(42vh, 260px)', height: 'min(42vh, 260px)' }}>
        <div className="go-ring absolute inset-0 rounded-full" style={{ border: `3px solid ${rgba(MARIGOLD, 0.9)}` }} />
        <div
          className="absolute inset-0 rounded-full flex flex-col items-center justify-center"
          style={{
            background: 'radial-gradient(circle at 50% 38%, rgba(90, 36, 44, 0.88), rgba(24, 8, 18, 0.92) 70%)',
            boxShadow: `0 0 0 2px ${BRASS}, 0 0 0 7px rgba(20, 6, 14, 0.8), 0 0 0 8px ${rgba(BRASS_LIGHT, 0.4)}, 0 0 60px ${rgba(SAFFRON, 0.45)}`,
          }}
        >
          <svg width="18%" viewBox="0 0 40 40" aria-hidden="true" style={{ marginBottom: '-2%' }}>
            <path d="M20 4 C 12 4, 9 12, 9 20 L 6 30 L 34 30 L 31 20 C 31 12, 28 4, 20 4 Z" fill={BRASS} />
            <path d="M20 4 C 15 4, 12 10, 12 18" stroke={BRASS_LIGHT} strokeWidth="2" fill="none" />
            <circle cx="20" cy="34" r="3.4" fill={BRASS_DEEP} />
            <rect x="18.5" y="0" width="3" height="5" rx="1" fill={BRASS_DEEP} />
          </svg>
          <div style={{ fontFamily: GHAT_DISPLAY, fontWeight: 700, fontSize: 'min(20vh, 128px)', lineHeight: 1, color: CREAM, textShadow: `0 0 30px ${rgba(SAFFRON, 0.9)}` }}>{n}</div>
          <div style={{ fontFamily: GHAT_BODY, fontSize: 'min(2.4vh, 13px)', letterSpacing: '0.16em', textTransform: 'uppercase', color: MARIGOLD_LIGHT, marginTop: '2%' }}>
            Walk at the conch
          </div>
        </div>
      </div>
    </div>
  );
}

/** "Walk" — the moment the conch sounds (a fast walk: "Walk fast", and "No running" under it). */
export function WalkFlash({ word = 'Walk', sub = null }: { word?: string; sub?: string | null }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none" aria-hidden="true">
      <div className="go-out" style={{ textAlign: 'center' }}>
        <div style={{ fontFamily: GHAT_DISPLAY, fontWeight: 700, fontSize: sub ? 'min(22vh, 150px)' : 'min(26vh, 170px)', lineHeight: 1, color: CREAM, textShadow: `0 0 40px ${rgba(SAFFRON, 1)}, 0 0 90px ${rgba(SAFFRON, 0.7)}` }}>
          {word}
        </div>
        {sub ? (
          <div style={{ marginTop: '1.5vh', fontFamily: GHAT_BODY, fontWeight: 700, fontSize: 'min(3.6vh, 22px)', letterSpacing: '0.22em', textTransform: 'uppercase', color: MARIGOLD_LIGHT, textShadow: '0 2px 12px rgba(0,0,0,0.7)' }}>
            {sub}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export interface EndingCardProps {
  completed: boolean;
  diya: boolean;
}

export function EndingCard({ completed, diya }: EndingCardProps) {
  const line = !completed
    ? 'Your report shows what to change before you walk again.'
    : diya
      ? 'The lamps of the ghat are lit, and your diya floats down the Ganga.'
      : 'The lamps of the ghat are lit for the evening aarti.';
  // Sits in the banner's place at the top, so the lit ghat below stays in view.
  return (
    <div className="flex justify-center pointer-events-none" role="status" aria-live="polite">
      <div
        className="go-pop"
        style={{
          display: 'flex', alignItems: 'center', gap: 16,
          textAlign: 'left', padding: '12px 24px 14px', borderRadius: 22, maxWidth: 880,
          background: WOOD, boxShadow: BRASS_RING, backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)',
        }}
      >
        <div style={{ display: 'flex', gap: 4, flex: '0 0 auto' }}>
          {[0, 1, 2].map(i => <div key={i} className="go-glow" style={{ animationDelay: `${i * 0.4}s` }}><DiyaSvg s={24} lit={completed} /></div>)}
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: GHAT_DISPLAY, fontWeight: 700, fontSize: 'clamp(26px, 3.6vw, 46px)', lineHeight: 1.02, color: CREAM, textShadow: `0 0 26px ${rgba(SAFFRON, 0.6)}` }}>
            {completed ? 'Practice done.' : 'Not read this time.'}
          </div>
          <div style={{ marginTop: 4, fontFamily: GHAT_DISPLAY, fontStyle: 'italic', fontWeight: 600, fontSize: 'clamp(15px, 1.8vw, 22px)', lineHeight: 1.2, color: CREAM_DIM }}>
            {line}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The phone is held upright: the path needs the wide picture. */
export function RotateNotice() {
  return (
    <div
      className="absolute inset-0 z-[60] flex flex-col items-center justify-center gap-6 px-8 text-center"
      style={{ background: 'radial-gradient(120% 80% at 50% 20%, #3A1830 0%, #160A18 70%)' }}
      role="alert"
    >
      <div className="go-tilt" style={{ width: 64, height: 104, borderRadius: 14, border: `3px solid ${BRASS_LIGHT}`, position: 'relative', boxShadow: `0 0 30px ${rgba(SAFFRON, 0.35)}` }}>
        <div style={{ position: 'absolute', left: '50%', bottom: 7, width: 14, height: 3, marginLeft: -7, borderRadius: 3, background: BRASS_LIGHT }} />
      </div>
      <div style={{ fontFamily: GHAT_DISPLAY, fontWeight: 700, fontSize: 30, color: CREAM, lineHeight: 1.1 }}>Turn your phone on its side</div>
      <div style={{ fontFamily: GHAT_BODY, fontSize: 15, color: CREAM_DIM, maxWidth: 340, lineHeight: 1.5 }}>
        The path runs across the picture, so the phone stands sideways, about 3 metres from where you walk. If the screen does not turn, switch off rotation lock.
      </div>
    </div>
  );
}

/** Centimetres as feet and inches, for the height card. */
export function feetInches(cm: number): string {
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)} ft ${inches % 12} in`;
}

export interface HeightCardProps {
  cm: number;
  min: number;
  max: number;
  onChange: (cm: number) => void;
  onConfirm: () => void;
  compact: boolean;
}

/**
 * The one thing set up for the walk, and it is set up in the game: the
 * player's height. The camera measures the path from it, so nothing needs to
 * be marked on the floor. Large controls: tapped once, at arm's length.
 */
export function HeightCard({ cm, min, max, onChange, onConfirm, compact }: HeightCardProps) {
  const btn: React.CSSProperties = {
    width: 56, height: 56, borderRadius: 999, flex: '0 0 auto',
    background: 'radial-gradient(circle at 35% 30%, rgba(90, 36, 44, 0.95), rgba(26, 10, 20, 0.95))',
    border: `2px solid ${BRASS}`, color: BRASS_LIGHT, fontSize: 30, lineHeight: 1, fontFamily: GHAT_BODY, fontWeight: 600,
    display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
  };
  return (
    <div className="absolute inset-0 z-[45] flex items-center justify-center px-4" style={{ background: 'rgba(14, 6, 18, 0.62)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' }}>
      <div
        className="go-pop"
        role="dialog"
        aria-labelledby="ghat-height-title"
        style={{
          width: 'min(520px, 94vw)', borderRadius: 26, padding: compact ? '16px 20px 18px' : '24px 30px 26px', textAlign: 'center',
          background: WOOD, boxShadow: BRASS_RING, color: CREAM,
        }}
      >
        <div style={{ fontFamily: GHAT_BODY, fontSize: 11.5, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', color: MARIGOLD_LIGHT }}>
          Before you walk
        </div>
        <div id="ghat-height-title" style={{ marginTop: 4, fontFamily: GHAT_DISPLAY, fontWeight: 700, fontSize: compact ? 26 : 34, lineHeight: 1.1 }}>
          How tall are you?
        </div>
        <div style={{ marginTop: 6, fontFamily: GHAT_BODY, fontSize: 14, lineHeight: 1.45, color: CREAM_DIM }}>
          The camera measures the walk from your height. Nothing needs to be marked on the floor.
        </div>
        <div style={{ marginTop: compact ? 12 : 18, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
          <button type="button" aria-label="Shorter by one centimetre" style={btn} onClick={() => onChange(Math.max(min, cm - 1))}>−</button>
          <div style={{ minWidth: 150 }}>
            <div aria-live="polite" style={{ fontFamily: GHAT_DISPLAY, fontWeight: 700, fontSize: compact ? 44 : 56, lineHeight: 1, color: CREAM, textShadow: `0 0 24px ${rgba(SAFFRON, 0.55)}` }}>
              {cm}<span style={{ fontSize: '0.42em', marginLeft: 6, color: CREAM_DIM }}>cm</span>
            </div>
            <div style={{ marginTop: 4, fontFamily: GHAT_BODY, fontSize: 13, color: CREAM_DIM }}>{feetInches(cm)}</div>
          </div>
          <button type="button" aria-label="Taller by one centimetre" style={btn} onClick={() => onChange(Math.min(max, cm + 1))}>+</button>
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={cm}
          aria-label="Your height in centimetres"
          onChange={e => onChange(Number(e.target.value))}
          style={{ width: '100%', marginTop: compact ? 12 : 18, accentColor: SAFFRON, height: 28 }}
        />
        <button
          type="button"
          onClick={onConfirm}
          style={{
            marginTop: compact ? 12 : 18, width: '100%', minHeight: 52, borderRadius: 999, border: 'none', cursor: 'pointer',
            background: `linear-gradient(180deg, ${MARIGOLD_LIGHT}, ${MARIGOLD})`, color: '#1A0A10',
            fontFamily: GHAT_BODY, fontWeight: 700, fontSize: 16, boxShadow: `0 0 0 2px ${BRASS}, 0 10px 24px rgba(8, 2, 10, 0.45)`,
          }}
        >
          That is my height
        </button>
        <div style={{ marginTop: 10, fontFamily: GHAT_BODY, fontSize: 12.5, lineHeight: 1.45, color: CREAM_DIM }}>
          Then set the camera on its side and step about three metres back, where it sees you from head to feet with room either side.
        </div>
      </div>
    </div>
  );
}
