'use client';

/**
 * pushkar-overlay.tsx — what the player reads during a Four-Stage Balance
 * level, in the look of the Pushkar fair: hand-printed cotton, brass and
 * copper, marigolds.
 *
 *   PushkarChrome  scoped styles: restyles the shell's pause and exit buttons
 *                  ONLY while a Four-Stage layer is mounted.
 *   TitlePlate     top left beside the pause button: पुष्कर, the story, the
 *                  level, and one footprint per stance, lit gold when held.
 *   GuideCard      Dadi Nat speaking: her portrait, where we are in the
 *                  lesson, the one line, and a top-down drawing of the stance.
 *   BeatBadge      the nagara's skin with the drum count (1–10) and ten brass
 *                  studs that light as the beats fall.
 *   StoryCaption   the story moment, once, as the fair appears.
 *   MarigoldShower marigolds thrown by the crowd when a stance is held.
 *   EndingCard     the red turban, or a rest, and what was held.
 *
 * Level 3 (The Night Show) passes a few more things to the same pieces: the
 * foot in front and the arms-crossed reading to the stance drawing, thirty
 * studs to the drum, a tag per foot on the title plate, and the lanterns as
 * its finale.
 *
 * Everything shown is the engine's own state; nothing here counts anything.
 * Text is large: the player reads it from two or three metres away.
 */

import React, { useMemo } from 'react';
import type { FrontFoot, FsbStage, HudTone, StanceResult } from '@/lib/four-stage/fsb-round';
import type { StanceId } from '@/lib/four-stage/fsb-stances';
import {
  BRASS, BRASS_LIGHT, COPPER, CREAM, CREAM_DEEP, INDIGO, INDIGO_DEEP, MARIGOLD, MARIGOLD_DEEP, RANI, RANI_DEEP, TURBAN_RED, rgba,
} from './pushkar-palette';
import { PK_BODY, PK_DISPLAY, PK_STORY } from './pushkar-fonts';
import { DadiNat, RedSafa } from './pushkar-cast';
import { FINALE_COPY, GarlandBadge } from './pushkar-rope-scene';
import { LanternBadge } from './pushkar-night-scene';

/** The attribute the layer root carries, so the chrome styles can scope to it. */
export const PUSHKAR_LAYER_ATTR = 'data-pushkar-layer';

const COTTON = `radial-gradient(120% 140% at 10% 0%, rgba(255,255,255,0.55), rgba(255,255,255,0) 55%), linear-gradient(172deg, ${CREAM} 0%, #F6E4BE 100%)`;
const PRINT_BORDER = `repeating-linear-gradient(90deg, ${RANI} 0 10px, ${MARIGOLD} 10px 14px, ${RANI} 14px 24px, ${INDIGO} 24px 28px)`;

export const PUSHKAR_OVERLAY_CSS = `
.iso:has([${PUSHKAR_LAYER_ATTR}]) [data-testid="pause-button"] {
  width: 52px !important; height: 52px !important;
  left: 16px !important; top: calc(16px + env(safe-area-inset-top, 0px)) !important;
  border-radius: 999px !important;
  background: radial-gradient(circle at 35% 30%, ${rgba('#E7965E', 0.98)}, ${rgba('#7A3418', 0.98)}) !important;
  border: 2px solid ${BRASS_LIGHT} !important;
  color: ${CREAM} !important;
  box-shadow: 0 0 0 3px ${rgba(INDIGO_DEEP, 0.85)}, 0 10px 24px rgba(30, 10, 4, 0.45), inset 0 1px 0 rgba(255, 236, 200, 0.4) !important;
}
.iso:has([${PUSHKAR_LAYER_ATTR}]) [data-testid="pause-button"] svg { width: 20px; height: 20px; }
.iso:has([${PUSHKAR_LAYER_ATTR}]) button.absolute[aria-label="Exit"] {
  width: 42px !important; height: 42px !important;
  top: calc(20px + env(safe-area-inset-top, 0px)) !important; right: 16px !important;
  background: radial-gradient(circle at 35% 30%, ${rgba('#E7965E', 0.95)}, ${rgba('#7A3418', 0.95)}) !important;
  border: 1.5px solid ${BRASS_LIGHT} !important;
  color: ${CREAM} !important;
  box-shadow: 0 0 0 2px ${rgba(INDIGO_DEEP, 0.7)}, 0 8px 20px rgba(30, 10, 4, 0.4) !important;
}
@keyframes pk-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
@keyframes pk-pop { 0% { opacity: 0; transform: scale(0.7); } 55% { opacity: 1; transform: scale(1.06); } 100% { opacity: 1; transform: scale(1); } }
@keyframes pk-beat { 0% { transform: scale(1); } 22% { transform: scale(1.12); } 100% { transform: scale(1); } }
@keyframes pk-num { 0% { opacity: 0; transform: translateY(14px) scale(0.6); } 60% { opacity: 1; transform: translateY(-2px) scale(1.08); } 100% { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes pk-wave-ring { 0% { transform: scale(0.9); opacity: 0.8; } 100% { transform: scale(1.55); opacity: 0; } }
@keyframes pk-fall { 0% { transform: translate3d(0, -12vh, 0) rotate(0deg); opacity: 0; } 8% { opacity: 1; } 100% { transform: translate3d(var(--dx), 112vh, 0) rotate(var(--rot)); opacity: 1; } }
@keyframes pk-glow { 0%, 100% { opacity: 0.7; } 50% { opacity: 1; } }
@keyframes pk-shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-4px); } 50% { transform: translateX(4px); } 75% { transform: translateX(-2px); } }
@keyframes pk-safa-drop { 0% { transform: translateY(-60%) scale(1.3); opacity: 0; } 60% { transform: translateY(4%) scale(0.97); opacity: 1; } 100% { transform: translateY(0) scale(1); opacity: 1; } }
@keyframes pk-sparkle { 0% { transform: scale(0) rotate(0deg); opacity: 0; } 40% { opacity: 1; } 100% { transform: scale(1.2) rotate(90deg); opacity: 0; } }
@keyframes pk-caption { 0% { opacity: 0; transform: translateY(18px) scale(0.98); } 12% { opacity: 1; transform: translateY(0) scale(1); } 86% { opacity: 1; } 100% { opacity: 0; transform: translateY(-8px); } }
.pk-in { animation: pk-in 0.5s cubic-bezier(.2,.8,.3,1) both; }
.pk-pop { animation: pk-pop 0.6s cubic-bezier(.2,.8,.3,1.1) both; }
.pk-beat { animation: pk-beat 0.38s ease-out both; }
.pk-num { animation: pk-num 0.42s cubic-bezier(.2,.8,.3,1.1) both; }
.pk-wave-ring { animation: pk-wave-ring 0.7s ease-out both; }
.pk-fall { animation: pk-fall var(--dur) cubic-bezier(.35,.1,.6,1) var(--delay) both; }
.pk-glow { animation: pk-glow 2.2s ease-in-out infinite; }
.pk-shake { animation: pk-shake 0.5s ease-in-out both; }
.pk-safa { animation: pk-safa-drop 0.9s cubic-bezier(.2,.8,.3,1.1) both; }
.pk-sparkle { animation: pk-sparkle 1.1s ease-out both; }
.pk-caption { animation: pk-caption 4.4s ease-in-out both; }
@media (prefers-reduced-motion: reduce) {
  .pk-in, .pk-pop, .pk-beat, .pk-num, .pk-wave-ring, .pk-glow, .pk-shake, .pk-safa, .pk-sparkle, .pk-caption { animation-duration: 0.01s !important; animation-iteration-count: 1 !important; }
  .pk-fall { display: none; }
}
`;

export function PushkarChrome() {
  return <style>{PUSHKAR_OVERLAY_CSS}</style>;
}

// ── a bare foot seen from above, toes up, about 40 × 96 ────────────────────
function Foot({ x, y, s, mirror, tone, glow }: { x: number; y: number; s: number; mirror?: boolean; tone: string; glow?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${mirror ? -s : s} ${s})`}>
      {glow ? <ellipse cx={0} cy={4} rx={30} ry={58} fill={rgba(MARIGOLD, 0.35)} /> : null}
      <path d="M-14 -30 C -18 -10 -16 14 -12 30 C -10 42 10 44 12 30 C 16 10 18 -16 14 -32 C 10 -44 -10 -46 -14 -30 Z" fill={tone} stroke="#FFF4DE" strokeWidth={1.6} />
      <ellipse cx={-10} cy={-44} rx={6.5} ry={7.5} fill={tone} />
      <ellipse cx={0} cy={-47} rx={4.2} ry={5} fill={tone} />
      <ellipse cx={7.5} cy={-45} rx={3.8} ry={4.4} fill={tone} />
      <ellipse cx={13.5} cy={-41} rx={3.3} ry={3.8} fill={tone} />
      <ellipse cx={18} cy={-35.5} rx={3} ry={3.4} fill={tone} />
    </g>
  );
}

/** Two forearms folded across a chest: the arms-crossed sign, in a disc. */
function ArmsSign({ x, y, ok }: { x: number; y: number; ok: boolean }) {
  const c = ok ? MARIGOLD_DEEP : RANI;
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={15} fill={ok ? '#FFF4D6' : '#FFE6EE'} stroke={c} strokeWidth={2.2} />
      <path d="M-9 -5 C -4 -1 4 3 9 7" stroke={c} strokeWidth={4.6} strokeLinecap="round" fill="none" />
      <path d="M-9 7 C -4 3 4 -1 9 -5" stroke={c} strokeWidth={4.6} strokeLinecap="round" fill="none" />
      {ok ? (
        <g transform="translate(10 -10)">
          <circle r={6.5} fill={MARIGOLD_DEEP} stroke="#FFF4D6" strokeWidth={1.4} />
          <path d="M-3 0 L -0.8 2.4 L 3.2 -2.4" stroke="#FFF" strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : null}
    </g>
  );
}

/**
 * The stance from above: where each foot goes. Level 3 names the foot in
 * front (`front`: that foot glows, on a rope, with its letter) and shows
 * whether the arms are seen crossed (`armsOk`).
 */
export function StanceDiagram({ stance, size = 92, front = null, armsOk = null }: {
  stance: StanceId; size?: number; front?: FrontFoot | null; armsOk?: boolean | null;
}) {
  const skin = '#8E5B3D';
  const lit = '#A8673F';
  if (stance === 'heelToToe' && front) {
    // A left foot is the right one mirrored (the big toe on the inside).
    const leftFront = front === 'left';
    return (
      <svg viewBox="0 0 120 150" width={size} height={(size * 150) / 120} aria-hidden="true">
        <defs>
          <linearGradient id="sd-night" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2B2C66" />
            <stop offset="1" stopColor="#1A1B44" />
          </linearGradient>
          <radialGradient id="sd-pool" cx="0.5" cy="0.55" r="0.55">
            <stop offset="0" stopColor="#FFE3A8" stopOpacity="0.55" />
            <stop offset="1" stopColor="#FFE3A8" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="sd-rope" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#7E5628" />
            <stop offset="0.5" stopColor="#F2D49A" />
            <stop offset="1" stopColor="#7E5628" />
          </linearGradient>
        </defs>
        <rect x={4} y={4} width={112} height={142} rx={18} fill="url(#sd-night)" />
        <ellipse cx={60} cy={82} rx={52} ry={66} fill="url(#sd-pool)" />
        <rect x={4} y={4} width={112} height={142} rx={18} fill="none" stroke={rgba(BRASS_LIGHT, 0.7)} strokeWidth={2} />
        {/* the rope under the feet */}
        <rect x={56} y={10} width={8} height={130} rx={4} fill="url(#sd-rope)" />
        <path d="M56 18 l 8 6 M56 34 l 8 6 M56 50 l 8 6 M56 66 l 8 6 M56 82 l 8 6 M56 98 l 8 6 M56 114 l 8 6 M56 130 l 8 6" stroke="rgba(84, 50, 18, 0.55)" strokeWidth={1.4} />
        <Foot x={60} y={110} s={0.62} mirror={!leftFront} tone={skin} />
        <Foot x={60} y={52} s={0.62} mirror={leftFront} tone={lit} glow />
        <g transform="translate(96 40)">
          <circle r={12} fill={MARIGOLD} stroke="#FFF4D6" strokeWidth={1.6} />
          <text x={0} y={5} textAnchor="middle" style={{ fontFamily: PK_DISPLAY, fontSize: 15, fill: INDIGO_DEEP }}>{leftFront ? 'L' : 'R'}</text>
        </g>
        {armsOk !== null ? <ArmsSign x={24} y={124} ok={armsOk} /> : null}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 150" width={size} height={(size * 150) / 120} aria-hidden="true">
      <defs>
        <radialGradient id="sd-sand" cx="0.5" cy="0.5" r="0.6">
          <stop offset="0" stopColor="#F6D7A0" />
          <stop offset="1" stopColor="#E3AE6B" />
        </radialGradient>
      </defs>
      <rect x={4} y={4} width={112} height={142} rx={18} fill="url(#sd-sand)" />
      <rect x={4} y={4} width={112} height={142} rx={18} fill="none" stroke={rgba(COPPER, 0.5)} strokeWidth={2} />
      {stance === 'sideBySide' ? (
        <g>
          <Foot x={47} y={84} s={0.78} mirror tone={skin} />
          <Foot x={73} y={84} s={0.78} tone={skin} />
          <path d="M60 50 L 60 118" stroke={rgba(INDIGO, 0.35)} strokeWidth={1.4} strokeDasharray="3 3" />
        </g>
      ) : stance === 'halfForward' ? (
        <g>
          <Foot x={50} y={92} s={0.78} mirror tone={skin} />
          <Foot x={72} y={66} s={0.78} tone={lit} glow />
          <path d="M92 100 C 100 90 100 76 92 66" stroke={RANI} strokeWidth={3} fill="none" strokeLinecap="round" />
          <path d="M86 70 L 92 64 L 96 72" stroke={RANI} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : stance === 'heelToToe' ? (
        <g>
          <Foot x={60} y={110} s={0.66} tone={skin} />
          <Foot x={60} y={50} s={0.66} tone={lit} glow />
        </g>
      ) : (
        <g>
          <Foot x={50} y={84} s={0.78} mirror tone={skin} />
          <g opacity={0.35}>
            <Foot x={74} y={80} s={0.78} tone={lit} />
          </g>
          <path d="M74 112 L 74 128" stroke={RANI} strokeWidth={3} strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

// ── title plate ────────────────────────────────────────────────────────────
function FootPip({ state }: { state: 'held' | 'broke' | 'now' | 'later' }) {
  const fill = state === 'held' ? MARIGOLD : state === 'broke' ? rgba('#E7C9B5', 0.8) : state === 'now' ? CREAM : rgba(CREAM, 0.35);
  return (
    <svg viewBox="-24 -60 48 110" width={13} height={30} aria-hidden="true" style={{ filter: state === 'held' ? `drop-shadow(0 0 5px ${rgba(MARIGOLD, 0.9)})` : undefined }}>
      <Foot x={0} y={0} s={0.82} tone={fill} />
    </svg>
  );
}

export function TitlePlate({ levelNumber, levelName, stanceCount, stanceIdx, results, compact, tags, note }: {
  levelNumber: number; levelName: string; stanceCount: number; stanceIdx: number; results: (StanceResult | null)[]; compact: boolean;
  /** A short tag under each footprint (Level 3: "L", "R"). */
  tags?: readonly string[];
  /** A small line beside the footprints (Level 3: "Try 2 of 2"). */
  note?: string | null;
}) {
  return (
    <div
      className="pk-in absolute z-20 pointer-events-none"
      style={{
        left: 82,
        top: 'calc(14px + env(safe-area-inset-top, 0px))',
        padding: compact ? '7px 12px 8px 12px' : '9px 16px 10px 14px',
        borderRadius: 16,
        background: `linear-gradient(170deg, ${rgba(INDIGO, 0.92)}, ${rgba(INDIGO_DEEP, 0.94)})`,
        boxShadow: `0 0 0 1.5px ${rgba(BRASS, 0.9)}, 0 0 0 4px ${rgba(INDIGO_DEEP, 0.6)}, 0 14px 30px rgba(10, 6, 20, 0.45)`,
        color: CREAM,
        display: 'flex',
        alignItems: 'center',
        gap: compact ? 10 : 14,
        maxWidth: 'calc(100vw - 140px)',
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontFamily: PK_DISPLAY, fontSize: compact ? 19 : 23, color: MARIGOLD, lineHeight: 1 }}>पुष्कर</span>
          {compact ? null : (
            <span style={{ fontFamily: PK_BODY, fontSize: 10.5, letterSpacing: '0.16em', textTransform: 'uppercase', color: rgba(CREAM, 0.75), whiteSpace: 'nowrap' }}>
              The Rope Walkers
            </span>
          )}
        </div>
        <div style={{ fontFamily: PK_BODY, fontWeight: 700, fontSize: compact ? 12.5 : 14, marginTop: 3, whiteSpace: 'nowrap' }}>
          {compact ? `L${levelNumber} · ${levelName}` : `Level ${levelNumber} · ${levelName}`}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 4, alignItems: 'center', paddingLeft: compact ? 8 : 12, borderLeft: `1px solid ${rgba(BRASS_LIGHT, 0.35)}` }}>
        {Array.from({ length: stanceCount }, (_, i) => {
          const r = results[i];
          const state = r ? (r.held ? 'held' : tags && i === stanceIdx ? 'now' : 'broke') : i === stanceIdx ? 'now' : 'later';
          if (!tags) return <FootPip key={i} state={state} />;
          return (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
              <FootPip state={state} />
              <span style={{ fontFamily: PK_BODY, fontWeight: 800, fontSize: 9.5, lineHeight: 1, color: state === 'held' ? MARIGOLD : rgba(CREAM, state === 'now' ? 0.95 : 0.55) }}>{tags[i]}</span>
            </div>
          );
        })}
        {note ? (
          <span style={{ marginLeft: 4, fontFamily: PK_BODY, fontWeight: 800, fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase', color: rgba(CREAM, 0.8), whiteSpace: 'nowrap' }}>{note}</span>
        ) : null}
      </div>
    </div>
  );
}

// ── Dadi Nat's card ────────────────────────────────────────────────────────
export function DadiPortrait({ size, pose = 'show' }: { size: number; pose?: 'idle' | 'show' | 'cheer' | 'rest' }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        overflow: 'hidden',
        flex: 'none',
        background: `radial-gradient(circle at 50% 35%, #FFD9A0, ${MARIGOLD_DEEP})`,
        boxShadow: `0 0 0 2.5px ${BRASS_LIGHT}, 0 0 0 5px ${RANI}, 0 8px 18px rgba(60, 20, 10, 0.35)`,
        position: 'relative',
      }}
    >
      {/* Her head and shoulders: the full figure, drawn large and framed on the face. */}
      <div style={{ position: 'absolute', left: -size * 0.296, top: -size * 0.3 }}>
        <DadiNat pose={pose === 'show' ? 'idle' : pose} height={size * 3.6} />
      </div>
    </div>
  );
}

export function GuideCard({ eyebrow, message, tone, stance, showStance, stage, width, compact, style, front = null, armsOk = null }: {
  eyebrow: string;
  message: string;
  tone: HudTone;
  stance: StanceId;
  showStance: boolean;
  stage: FsbStage;
  width: number;
  compact: boolean;
  style?: React.CSSProperties;
  /** Level 3: the foot in front and the arms-crossed reading, for the stance drawing. */
  front?: FrontFoot | null;
  armsOk?: boolean | null;
}) {
  const accent = tone === 'warn' ? RANI_DEEP : tone === 'good' ? MARIGOLD_DEEP : RANI;
  const pose = stage === 'held' || stage === 'ending' ? 'cheer' : stage === 'broke' ? 'rest' : 'show';
  const portrait = compact ? 54 : 66;
  const msgSize = compact ? (message.length > 70 ? 15.5 : 17.5) : message.length > 80 ? 18 : 21;
  return (
    <div
      key={`${stage}-${eyebrow}`}
      className="pk-in"
      style={{
        width,
        borderRadius: 20,
        background: COTTON,
        boxShadow: `0 0 0 1.5px ${rgba(COPPER, 0.55)}, 0 18px 40px rgba(40, 14, 6, 0.42)`,
        color: INDIGO_DEEP,
        overflow: 'hidden',
        position: 'relative',
        ...style,
      }}
    >
      <div style={{ height: 7, background: PRINT_BORDER }} />
      <div style={{ display: 'flex', gap: compact ? 10 : 14, padding: compact ? '10px 12px 12px 12px' : '14px 16px 16px 16px', alignItems: 'center' }}>
        <DadiPortrait size={portrait} pose={pose} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: PK_BODY, fontWeight: 800, fontSize: compact ? 10.5 : 11.5, letterSpacing: '0.14em', textTransform: 'uppercase', color: accent, lineHeight: 1.3 }}>
            {compact ? eyebrow.split(' · ')[0] : eyebrow}
          </div>
          <div
            key={message}
            className={tone === 'warn' ? 'pk-shake' : 'pk-in'}
            style={{ fontFamily: PK_BODY, fontWeight: 700, fontSize: msgSize, lineHeight: 1.22, marginTop: 4, color: INDIGO_DEEP }}
          >
            {message}
          </div>
        </div>
        {showStance ? <StanceDiagram stance={stance} size={compact ? 60 : 78} front={front} armsOk={armsOk} /> : null}
      </div>
    </div>
  );
}

// ── the drum count ─────────────────────────────────────────────────────────
export function BeatBadge({ beat, stage, setFrac, size, total = 10 }: { beat: number; stage: FsbStage; setFrac: number; size: number; total?: number }) {
  const holding = stage === 'hold' || stage === 'held';
  // Ten big studs, or (the thirty-beat roll) thirty small ones with every tenth a little larger.
  const many = total > 12;
  const studs = Array.from({ length: total }, (_, i) => {
    const a = -Math.PI / 2 + ((i + 0.5) / total) * Math.PI * 2;
    const lit = holding ? i < beat : false;
    const tenth = many && (i + 1) % 10 === 0;
    const r = many ? (tenth ? (lit ? 3.4 : 2.9) : lit ? 2.5 : 2.0) : lit ? 4.2 : 3.4;
    return { x: 50 + Math.cos(a) * 43, y: 50 + Math.sin(a) * 43, lit, i, r };
  });
  const r = 36;
  const circ = 2 * Math.PI * r;
  return (
    <div style={{ width: size, height: size + 22, position: 'relative', flex: 'none' }} aria-live="polite">
      <div key={holding ? beat : 's'} className={holding && beat > 0 ? 'pk-beat' : undefined} style={{ width: size, height: size, position: 'relative' }}>
        <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
          <defs>
            <radialGradient id="bb-copper" cx="0.35" cy="0.3" r="0.8">
              <stop offset="0" stopColor="#F2B07A" />
              <stop offset="0.55" stopColor={COPPER} />
              <stop offset="1" stopColor="#5E2812" />
            </radialGradient>
            <radialGradient id="bb-skin" cx="0.42" cy="0.36" r="0.7">
              <stop offset="0" stopColor="#FFF7E4" />
              <stop offset="1" stopColor="#E9CC94" />
            </radialGradient>
          </defs>
          <circle cx={50} cy={50} r={49} fill="url(#bb-copper)" />
          <circle cx={50} cy={50} r={38} fill="url(#bb-skin)" />
          <circle cx={50} cy={50} r={38} fill="none" stroke="#7A3A1A" strokeWidth={1.4} />
          {stage === 'set' ? (
            <circle cx={50} cy={50} r={r} fill="none" stroke={RANI} strokeWidth={4} strokeLinecap="round"
              strokeDasharray={`${(setFrac * circ).toFixed(1)} ${circ.toFixed(1)}`} transform="rotate(-90 50 50)" />
          ) : null}
          {studs.map(s => (
            <circle key={s.i} cx={s.x} cy={s.y} r={s.r} fill={s.lit ? '#FFE07A' : BRASS} stroke={s.lit ? '#FFF6C8' : '#6E3A16'} strokeWidth={s.lit ? 1.2 : 0.8}
              style={s.lit ? { filter: 'drop-shadow(0 0 3px #FFD25A)' } : undefined} />
          ))}
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {holding ? (
            <span key={beat} className="pk-num" style={{ fontFamily: PK_DISPLAY, fontSize: size * (beat >= 10 ? 0.36 : 0.42), color: beat >= total ? RANI_DEEP : INDIGO_DEEP, lineHeight: 1, marginTop: size * 0.04 }}>
              {beat}
            </span>
          ) : (
            <span style={{ fontFamily: PK_DISPLAY, fontSize: size * 0.2, color: rgba(INDIGO_DEEP, 0.75), lineHeight: 1 }}>
              {stage === 'set' ? 'Set' : 'ढोल'}
            </span>
          )}
        </div>
        {holding && beat > 0 ? <div key={`w${beat}`} className="pk-wave-ring" style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: `3px solid ${rgba('#FFE07A', 0.9)}` }} /> : null}
      </div>
      <div style={{ position: 'absolute', left: -10, right: -10, bottom: 0, textAlign: 'center', fontFamily: PK_BODY, fontWeight: 800, fontSize: 10.5, letterSpacing: '0.08em', textTransform: 'uppercase', whiteSpace: 'nowrap', color: CREAM, textShadow: '0 1px 6px rgba(40, 10, 4, 0.8)' }}>
        {holding ? `of ${total} beats` : stage === 'set' ? 'Get set' : 'The drum'}
      </div>
    </div>
  );
}

// ── the story moment ───────────────────────────────────────────────────────
export function StoryCaption({ title, level, line }: { title: string; level: string; line: string }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none" style={{ padding: 18 }}>
      <div
        className="pk-caption"
        style={{
          maxWidth: 520,
          width: '100%',
          textAlign: 'center',
          padding: '22px 22px 24px',
          borderRadius: 26,
          background: `linear-gradient(170deg, ${rgba(INDIGO, 0.84)}, ${rgba(INDIGO_DEEP, 0.9)})`,
          boxShadow: `0 0 0 1.5px ${rgba(BRASS, 0.9)}, 0 0 0 5px ${rgba(INDIGO_DEEP, 0.5)}, 0 30px 60px rgba(10, 6, 20, 0.5)`,
          color: CREAM,
          backdropFilter: 'blur(3px)',
        }}
      >
        <div style={{ fontFamily: PK_DISPLAY, fontSize: 44, color: MARIGOLD, lineHeight: 1 }}>पुष्कर</div>
        <div style={{ height: 6, margin: '12px auto 12px', width: 160, background: PRINT_BORDER, borderRadius: 3 }} />
        <div style={{ fontFamily: PK_BODY, fontSize: 11.5, fontWeight: 800, letterSpacing: '0.2em', textTransform: 'uppercase', color: rgba(CREAM, 0.8) }}>{title}</div>
        <div style={{ fontFamily: PK_DISPLAY, fontSize: 30, marginTop: 6, lineHeight: 1.1 }}>{level}</div>
        <div style={{ fontFamily: PK_STORY, fontStyle: 'italic', fontWeight: 600, fontSize: 21, lineHeight: 1.3, marginTop: 10, color: rgba(CREAM, 0.95) }}>{line}</div>
      </div>
    </div>
  );
}

// ── marigolds ──────────────────────────────────────────────────────────────
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function Marigold({ size, deep }: { size: number; deep: boolean }) {
  const c1 = deep ? '#E2572A' : MARIGOLD;
  const c2 = deep ? '#F57D2E' : '#FFC14A';
  return (
    <svg viewBox="-20 -20 40 40" width={size} height={size} aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <ellipse key={i} cx={0} cy={-11} rx={5.5} ry={8.5} fill={i % 2 ? c1 : c2} transform={`rotate(${i * 30})`} />
      ))}
      {Array.from({ length: 9 }, (_, i) => (
        <ellipse key={`b${i}`} cx={0} cy={-6} rx={4} ry={6} fill={i % 2 ? c2 : c1} transform={`rotate(${i * 40 + 15})`} />
      ))}
      <circle cx={0} cy={0} r={4.5} fill={deep ? '#B8401C' : '#E58A12'} />
    </svg>
  );
}

/** A shower of marigolds and petals, once per `burstKey`. */
export function MarigoldShower({ burstKey, count = 34 }: { burstKey: number; count?: number }) {
  const items = useMemo(() => {
    const r = rng(burstKey * 7919 + 17);
    return Array.from({ length: count }, (_, i) => ({
      i,
      left: r() * 100,
      size: 18 + r() * 26,
      petal: r() < 0.45,
      deep: r() < 0.35,
      dur: 2.4 + r() * 1.8,
      delay: r() * 0.9,
      dx: (r() - 0.5) * 30,
      rot: (r() - 0.5) * 900,
    }));
  }, [burstKey, count]);
  if (burstKey <= 0) return null;
  return (
    <div key={burstKey} className="absolute inset-0 z-30 pointer-events-none overflow-hidden" aria-hidden="true">
      {items.map(it => (
        <div
          key={it.i}
          className="pk-fall"
          style={{
            position: 'absolute',
            left: `${it.left}%`,
            top: 0,
            ['--dx' as string]: `${it.dx}vw`,
            ['--rot' as string]: `${it.rot}deg`,
            ['--dur' as string]: `${it.dur}s`,
            ['--delay' as string]: `${it.delay}s`,
          } as React.CSSProperties}
        >
          {it.petal ? (
            <div style={{ width: it.size * 0.45, height: it.size * 0.28, borderRadius: '60% 40% 60% 40%', background: it.deep ? '#E2572A' : MARIGOLD }} />
          ) : (
            <Marigold size={it.size} deep={it.deep} />
          )}
        </div>
      ))}
    </div>
  );
}

// ── the ending ─────────────────────────────────────────────────────────────
const STANCE_SHORT: Record<StanceId, string> = {
  sideBySide: 'Feet side by side',
  halfForward: 'One foot half forward',
  heelToToe: 'Heel to toe',
  oneLeg: 'One leg',
};

export function EndingCard({ completed, results, stances, next, compact, levelName = 'Lesson on the Sand', reward = 'turban', holdSec = 10, slotNames, restTitle = 'Rest now, apprentice', note }: {
  completed: boolean;
  results: (StanceResult | null)[];
  stances: readonly StanceId[];
  next: string;
  compact: boolean;
  /** The level's name, on the card's eyebrow. */
  levelName?: string;
  /** What an apprentice who held every stance is given. */
  reward?: 'turban' | 'garland' | 'lanterns';
  /** Seconds a hold lasts (Level 3: 30). */
  holdSec?: number;
  /** Each row's name in place of the stance's (Level 3: "Left foot in front"). */
  slotNames?: readonly string[];
  /** The title when not every stance was held. */
  restTitle?: string;
  /** A small line under the rows (Level 3: "Your better try of each foot"). */
  note?: string;
}) {
  return (
    <div className="absolute inset-0 z-40 flex items-end justify-center pointer-events-none" style={{ padding: compact ? '0 12px 14px' : '0 24px 26px' }}>
      <div
        className="pk-pop"
        style={{
          width: '100%',
          maxWidth: 520,
          borderRadius: 26,
          background: COTTON,
          color: INDIGO_DEEP,
          overflow: 'hidden',
          boxShadow: `0 0 0 1.5px ${rgba(COPPER, 0.6)}, 0 30px 70px rgba(30, 10, 4, 0.55)`,
          animationDelay: '0.5s',
        }}
      >
        <div style={{ height: 8, background: PRINT_BORDER }} />
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', padding: compact ? '14px 16px 6px' : '18px 22px 8px' }}>
          {completed ? (
            <div style={{ width: compact ? 70 : 88, height: compact ? 70 : 88, flex: 'none', borderRadius: 18, background: `radial-gradient(circle at 50% 40%, #FFE6B0, ${MARIGOLD_DEEP})`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 0 2px ${BRASS_LIGHT}` }}>
              {reward === 'garland'
                ? <GarlandBadge size={compact ? 64 : 80} />
                : reward === 'lanterns'
                  ? <LanternBadge size={compact ? 62 : 78} />
                  : <svg viewBox="-80 -140 160 200" width={compact ? 62 : 78} height={compact ? 62 : 78} aria-hidden="true"><RedSafa /></svg>}
            </div>
          ) : (
            <DadiPortrait size={compact ? 64 : 78} pose="idle" />
          )}
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: PK_BODY, fontWeight: 800, fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', color: completed ? RANI : MARIGOLD_DEEP }}>
              {completed ? `${levelName} · done` : levelName}
            </div>
            <div style={{ fontFamily: PK_DISPLAY, fontSize: compact ? 25 : 30, lineHeight: 1.08, marginTop: 4, color: completed ? TURBAN_RED : INDIGO_DEEP }}>
              {completed ? FINALE_COPY[reward].title : restTitle}
            </div>
          </div>
        </div>
        <div style={{ padding: compact ? '4px 16px 0' : '6px 22px 0' }}>
          {stances.map((s, i) => {
            const r = results[i];
            const value = !r ? 'Not tried today' : r.held ? `${holdSec} s · held` : r.reason === 'notSet' ? 'Not placed' : `${r.sec.toFixed(1)} s`;
            return (
              <div key={`${s}-${i}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 0', borderTop: i ? `1px dashed ${rgba(COPPER, 0.35)}` : undefined, fontFamily: PK_BODY }}>
                <span style={{ fontWeight: 600, fontSize: compact ? 15 : 16.5 }}>{slotNames?.[i] ?? STANCE_SHORT[s]}</span>
                <span style={{ fontWeight: 800, fontSize: compact ? 15 : 16.5, color: r?.held ? MARIGOLD_DEEP : rgba(INDIGO_DEEP, 0.7) }}>{value}</span>
              </div>
            );
          })}
        </div>
        {note ? (
          <div style={{ padding: compact ? '0 16px' : '0 22px', fontFamily: PK_BODY, fontWeight: 700, fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase', color: rgba(INDIGO_DEEP, 0.55) }}>{note}</div>
        ) : null}
        <div style={{ margin: compact ? '8px 16px 16px' : '10px 22px 20px', padding: '10px 14px', borderRadius: 14, background: rgba(CREAM_DEEP, 0.7), fontFamily: PK_STORY, fontStyle: 'italic', fontWeight: 600, fontSize: compact ? 17 : 18.5, lineHeight: 1.3 }}>
          {next}
        </div>
      </div>
    </div>
  );
}

/** A small gold sparkle, for the turban landing. */
export function Sparkle({ x, y, size, delay }: { x: number; y: number; size: number; delay: number }) {
  return (
    <svg className="pk-sparkle" viewBox="-10 -10 20 20" width={size} height={size}
      style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, animationDelay: `${delay}s` }} aria-hidden="true">
      <path d="M0 -10 L 2 -2 L 10 0 L 2 2 L 0 10 L -2 2 L -10 0 L -2 -2 Z" fill="#FFE9A0" />
    </svg>
  );
}

