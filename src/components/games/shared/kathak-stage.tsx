'use client';

/**
 * KathakStage — the scenery of every Kathak level: a Kathak classroom in
 * Lucknow on a winter morning (Level 1), the rehearsal hall in the late
 * afternoon (Level 2), and a proscenium stage at night before a full hall
 * (Level 3).
 *
 * Inline SVG only, never mirrored, never taking a pointer. It lives where the
 * body and the floor circle are not: the band under the top HUD row, the
 * screen edges, the bottom corners and the bottom strip. Positions are on the
 * 375 x 812 reference screen, anchored to the corner each piece belongs to.
 */

import React, { useEffect, useRef, useState } from 'react';
import { KATHAK, withAlpha } from '@/lib/kathak/kathak-palette';
import type { KathakBeatId, KathakCaption } from '@/lib/kathak/kathak-hud';

export type KathakScene = 'classroom' | 'rehearsal' | 'stage';

export interface KathakStageProps {
  scene: KathakScene;
  /** Lamps lit, out of six. */
  lampsLit: number;
  caption: KathakCaption | null;
  /** Changes for a small reaction (the teacher's nod, a murmur). */
  reactionKey: number;
  /** Changes for applause. */
  applauseKey: number;
  /** Changes to start the flower shower. */
  showerKey: number;
  tablaPlaying: boolean;
  dizzy: boolean;
  /** The story beat on now (the rehearsal's work lights and the teacher's arms follow it). */
  beat?: KathakBeatId | null;
}

const LAMPS = 6;
const SAFE_TOP = 'env(safe-area-inset-top, 0px)';
/** The tabla's beat at 72 per minute, for the drum pulse and the teacher's hands. */
const BEAT_S = 60 / 72;

const P = KATHAK;
const A = withAlpha;

// ---------------------------------------------------------------------------
// Keyframes: every name starts with `kathak-`
// ---------------------------------------------------------------------------

const STYLES = `
@keyframes kathak-sway { 0%, 100% { transform: rotate(-0.75deg); } 50% { transform: rotate(0.75deg); } }
@keyframes kathak-flicker {
  0%, 100% { transform: scale(1, 1) skewX(0deg); opacity: 1; }
  23% { transform: scale(0.96, 1.05) skewX(-2deg); opacity: 0.93; }
  47% { transform: scale(1.03, 0.96) skewX(1.5deg); opacity: 1; }
  71% { transform: scale(0.98, 1.03) skewX(-1deg); opacity: 0.96; }
}
@keyframes kathak-halo { 0%, 100% { opacity: 0.85; } 50% { opacity: 1; } }
@keyframes kathak-bloom { 0% { transform: scale(0.1); opacity: 0; } 70% { transform: scale(1.25); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
@keyframes kathak-halo-bloom { 0% { transform: scale(0.2); opacity: 0; } 60% { transform: scale(1.6); opacity: 1; } 100% { transform: scale(1); opacity: 0.9; } }
@keyframes kathak-breathe { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-0.6px); } }
@keyframes kathak-clap { 0%, 100% { transform: translateX(0); } 25%, 75% { transform: translateX(2.5px); } 50% { transform: translateX(0); } }
@keyframes kathak-spark { 0% { opacity: 0; transform: translateY(0) scale(0.4); } 30% { opacity: 1; } 100% { opacity: 0; transform: translateY(-9px) scale(1); } }
@keyframes kathak-nod { 0%, 100% { transform: rotate(0deg); } 40% { transform: rotate(9deg); } }
@keyframes kathak-pulse { 0% { opacity: 0.85; transform: scale(1); } 100% { opacity: 0; transform: scale(1.55); } }
@keyframes kathak-hands { 0%, 100% { transform: translateY(0); } 18% { transform: translateY(2px); } }
@keyframes kathak-fall {
  0% { transform: translate3d(0, -40px, 0) rotate(0deg); opacity: 0; }
  8% { opacity: 0.85; }
  92% { opacity: 0.85; }
  100% { transform: translate3d(var(--kathak-drift), 860px, 0) rotate(var(--kathak-spin)); opacity: 0; }
}
@keyframes kathak-petal-sway { 0%, 100% { margin-left: -6px; } 50% { margin-left: 6px; } }
@keyframes kathak-caption-in { from { opacity: 0; transform: translate(-50%, 10px); } to { opacity: 1; transform: translate(-50%, 0); } }
@keyframes kathak-caption-out { from { opacity: 1; transform: translate(-50%, 0); } to { opacity: 0; transform: translate(-50%, -6px); } }
@keyframes kathak-fade { from { opacity: 1; } to { opacity: 0; } }
@keyframes kathak-worklight-on { 0% { opacity: 0.12; } 18% { opacity: 1; } 28% { opacity: 0.3; } 44% { opacity: 1; } 56% { opacity: 0.65; } 100% { opacity: 1; } }
.kathak-sway { transform-origin: 50% 0%; animation: kathak-sway 8s ease-in-out infinite; }
.kathak-flame { transform-box: fill-box; transform-origin: 50% 100%; animation: kathak-flicker 2.3s ease-in-out infinite; }
.kathak-halo { transform-box: fill-box; transform-origin: 50% 50%; animation: kathak-halo 3.1s ease-in-out infinite; }
.kathak-bloom { transform-box: fill-box; transform-origin: 50% 100%; animation: kathak-bloom 400ms ease-out both; }
.kathak-halo-bloom { transform-box: fill-box; transform-origin: 50% 50%; animation: kathak-halo-bloom 400ms ease-out both; }
.kathak-breathe { animation: kathak-breathe 4.2s ease-in-out infinite; }
.kathak-clap { animation: kathak-clap 300ms ease-in-out 3; }
.kathak-spark { transform-box: fill-box; animation: kathak-spark 900ms ease-out both; }
.kathak-nod { transform-box: fill-box; transform-origin: 50% 100%; animation: kathak-nod 700ms ease-in-out 1; }
.kathak-pulse { transform-box: fill-box; transform-origin: 50% 50%; animation: kathak-pulse ${BEAT_S}s ease-out infinite; }
.kathak-hands { animation: kathak-hands ${BEAT_S}s ease-in-out infinite; }
.kathak-petal { position: absolute; top: 0; animation-name: kathak-fall; animation-timing-function: linear; animation-fill-mode: both; }
.kathak-petal > svg { animation: kathak-petal-sway 1.1s ease-in-out infinite; }
.kathak-caption { animation: kathak-caption-in 300ms ease-out both; }
.kathak-caption-leave { animation: kathak-caption-out 300ms ease-in both; }
.kathak-clap2 { animation: kathak-clap 320ms ease-in-out 2; }
.kathak-worklight-on { animation: kathak-worklight-on 700ms ease-out both; }
@keyframes kathak-hall-sway { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-0.5px); } }
@keyframes kathak-hall-clap { 0%, 100% { transform: translateY(0) scaleX(1); } 50% { transform: translateY(-0.6px) scaleX(0.55); } }
@keyframes kathak-hands-up { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
@keyframes kathak-floor-glow { 0% { opacity: 0; transform: scale(0.6); } 25% { opacity: 1; } 100% { opacity: 0; transform: scale(1.25); } }
@keyframes kathak-settle { 0% { transform: translateY(-88vh) rotate(0deg); opacity: 0; } 8% { opacity: 0.9; } 100% { transform: translateY(0) rotate(var(--kathak-spin)); opacity: 0.9; } }
@keyframes kathak-wings-in { from { opacity: 0; transform: translateX(14px); } to { opacity: 1; transform: translateX(0); } }
.kathak-hall-sway { animation: kathak-hall-sway 5.2s ease-in-out infinite; }
.kathak-hall-hands { transform-box: fill-box; transform-origin: 50% 50%; animation: kathak-hands-up 260ms ease-out both; }
.kathak-hall-clap { transform-box: fill-box; transform-origin: 50% 50%; animation: kathak-hall-clap 280ms ease-in-out infinite; }
.kathak-floor-glow { animation: kathak-floor-glow 1600ms ease-out both; }
.kathak-settle { position: absolute; animation: kathak-settle 3s cubic-bezier(0.3, 0.1, 0.5, 1) both; }
.kathak-wings-in { animation: kathak-wings-in 600ms ease-out both; }
@media (prefers-reduced-motion: reduce) {
  .kathak-hall-sway, .kathak-hall-clap { animation: none; }
  .kathak-hall-hands, .kathak-wings-in { animation: none; opacity: 1; }
  .kathak-floor-glow { animation: kathak-fade 600ms ease-out both; }
  .kathak-settle { animation: none; opacity: 0.9; }
}
@media (prefers-reduced-motion: reduce) {
  .kathak-clap2 { animation: none; }
  .kathak-worklight-on { animation: none; opacity: 1; }
  .kathak-sway, .kathak-flame, .kathak-halo, .kathak-breathe, .kathak-pulse, .kathak-hands,
  .kathak-petal > svg, .kathak-nod { animation: none; }
  .kathak-bloom, .kathak-halo-bloom { animation: none; opacity: 1; }
  .kathak-clap { animation: none; }
  .kathak-spark { animation: kathak-fade 300ms ease-out both; }
  .kathak-petal { animation: kathak-fade 300ms ease-out both; }
  .kathak-caption, .kathak-caption-leave { animation-duration: 1ms; }
}
`;

/** A fixed per-index jitter in 0..1. */
function seed(i: number): number {
  const s = Math.sin(i * 91.7 + 17.3) * 43758.5453;
  return s - Math.floor(s);
}

// ---------------------------------------------------------------------------
// Morning light through the lattice
// ---------------------------------------------------------------------------

function MorningLight(): React.ReactElement {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 375 812" preserveAspectRatio="xMinYMin slice" aria-hidden="true">
      <defs>
        <linearGradient id="kathak-shaft" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={P.ivory} stopOpacity="0.5" />
          <stop offset="0.35" stopColor={P.lampGold} stopOpacity="0.22" />
          <stop offset="0.62" stopColor={P.lampGold} stopOpacity="0.04" />
          <stop offset="0.8" stopColor={P.lampGold} stopOpacity="0" />
        </linearGradient>
        <pattern id="kathak-jaali" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
          <path d="M11 2 L13.5 8.5 L20 11 L13.5 13.5 L11 20 L8.5 13.5 L2 11 L8.5 8.5 Z" fill={P.ivory} opacity="0.55" />
          <circle cx="0" cy="0" r="1.6" fill={P.ivory} opacity="0.45" />
          <circle cx="22" cy="22" r="1.6" fill={P.ivory} opacity="0.45" />
        </pattern>
        <clipPath id="kathak-shafts-clip">
          <polygon points="0,96 70,92 330,560 230,600" />
          <polygon points="0,170 40,160 250,640 170,660" />
          <polygon points="80,92 118,92 375,420 375,470" />
        </clipPath>
        <radialGradient id="kathak-vignette" cx="0.5" cy="0.48" r="0.75">
          <stop offset="0.55" stopColor={P.maroon} stopOpacity="0" />
          <stop offset="1" stopColor={P.maroon} stopOpacity="0.38" />
        </radialGradient>
        <radialGradient id="kathak-window-glow" cx="0" cy="0.12" r="0.6">
          <stop offset="0" stopColor={P.lampGold} stopOpacity="0.28" />
          <stop offset="1" stopColor={P.lampGold} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="375" height="812" fill="url(#kathak-window-glow)" />
      <g clipPath="url(#kathak-shafts-clip)" opacity="0.32">
        <rect x="0" y="80" width="375" height="600" fill="url(#kathak-shaft)" />
        <rect x="0" y="80" width="375" height="600" fill="url(#kathak-jaali)" opacity="0.18" />
      </g>
      <rect x="0" y="0" width="375" height="812" fill="url(#kathak-vignette)" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The lattice arch (top left) and the marigold toran (across the top)
// ---------------------------------------------------------------------------

function LatticeArch(): React.ReactElement {
  // A cusped, many-lobed Lucknow arch, cut off by the left screen edge.
  const lobes = 7;
  const cx = 60;
  const cy = 112;
  const r = 98;
  let d = `M ${cx - r} ${cy}`;
  for (let i = 0; i < lobes; i++) {
    const a0 = Math.PI + (i / lobes) * Math.PI;
    const a1 = Math.PI + ((i + 1) / lobes) * Math.PI;
    const x1 = cx + Math.cos(a1) * r;
    const y1 = cy + Math.sin(a1) * r;
    const am = (a0 + a1) / 2;
    const xm = cx + Math.cos(am) * (r - 13);
    const ym = cy + Math.sin(am) * (r - 13);
    d += ` Q ${xm.toFixed(1)} ${ym.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  const inner = `M ${cx - r + 16} ${cy} A ${r - 16} ${r - 16} 0 0 1 ${cx + r - 16} ${cy} Z`;
  return (
    <svg
      className="absolute"
      style={{ left: 0, top: `calc(92px + ${SAFE_TOP})`, width: 180, height: 100, opacity: 0.85 }}
      viewBox="0 0 180 100"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="kathak-stone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={P.sandstone} />
          <stop offset="1" stopColor={P.brass} />
        </linearGradient>
        <pattern id="kathak-arch-jaali" width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill={P.sandstone} />
          <path d="M6 1 L7.6 4.4 L11 6 L7.6 7.6 L6 11 L4.4 7.6 L1 6 L4.4 4.4 Z" fill={P.ivory} opacity="0.95" />
          <circle cx="0" cy="0" r="1.3" fill={P.lampGold} opacity="0.7" />
          <circle cx="12" cy="12" r="1.3" fill={P.lampGold} opacity="0.7" />
        </pattern>
        <clipPath id="kathak-arch-inner"><path d={inner} /></clipPath>
        <linearGradient id="kathak-lintel" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={P.brass} stopOpacity="1" />
          <stop offset="0.7" stopColor={P.brass} stopOpacity="0.7" />
          <stop offset="1" stopColor={P.brass} stopOpacity="0" />
        </linearGradient>
      </defs>
      <g clipPath="url(#kathak-arch-inner)">
        <rect x="0" y="0" width="180" height="120" fill="url(#kathak-arch-jaali)" />
        <rect x="0" y="0" width="180" height="120" fill={P.lampGold} opacity="0.18" />
      </g>
      {/* The carved frame of the cusped arch, and its pillar at the screen edge. */}
      <path d={d} fill="none" stroke="url(#kathak-stone)" strokeWidth="11" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={P.ivory} strokeWidth="1.4" opacity="0.85" />
      <path d={inner} fill="none" stroke={P.maroon} strokeWidth="1.2" opacity="0.45" />
      <rect x="0" y="0" width="12" height="100" fill="url(#kathak-stone)" />
      <rect x="11" y="0" width="1.2" height="100" fill={P.ivory} opacity="0.6" />
      {/* The lintel above, fading into the wall. */}
      <rect x="0" y="0" width="180" height="8" fill="url(#kathak-lintel)" />
      {Array.from({ length: 12 }, (_, i) => (
        <circle key={i} cx={6 + i * 12} cy={4} r={1.6} fill={P.ivory} opacity={0.8 * (1 - i / 12)} />
      ))}
    </svg>
  );
}

function Toran(): React.ReactElement {
  // A garland string sagging gently across the top band, with marigolds and mango leaves.
  const pts: { x: number; y: number }[] = [];
  const n = 19;
  for (let i = 0; i < n; i++) {
    const x = 6 + (i / (n - 1)) * 363;
    const u = x / 375;
    pts.push({ x, y: 6 + 12 * Math.sin(Math.PI * u) * 0.9 + 2 * Math.sin(Math.PI * u * 3) });
  }
  return (
    <svg
      className="absolute"
      style={{ left: 0, top: `calc(92px + ${SAFE_TOP})`, width: '100%', height: 30 }}
      viewBox="0 0 375 30"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <g className="kathak-sway">
        <path d={`M 0 4 Q 187 ${30} 375 4`} fill="none" stroke={P.maroon} strokeWidth="1" opacity="0.8" />
        {pts.map((p, i) => (
          <g key={i} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}>
            {i % 3 === 1 ? (
              <path d="M0 0 C 3 4, 3 10, 0 14 C -3 10, -3 4, 0 0 Z" fill={P.teal} opacity="0.9" />
            ) : null}
            <circle r={4.4} fill={i % 2 ? P.marigold : P.lampGold} />
            <circle r={2.6} fill={i % 2 ? P.vermilion : P.marigold} opacity="0.85" />
            <circle r={1} fill={P.maroon} opacity="0.6" />
          </g>
        ))}
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The teacher at the tabla (bottom right) and the classmates (bottom left)
// ---------------------------------------------------------------------------

function TeacherAndTabla({ playing, reactionKey }: { playing: boolean; reactionKey: number }): React.ReactElement {
  return (
    <svg className="absolute" style={{ right: 0, bottom: 0, width: 92, height: 122 }} viewBox="0 0 92 122" aria-hidden="true">
      <defs>
        <linearGradient id="kathak-brass-drum" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={P.brass} />
          <stop offset="0.45" stopColor={P.lampGold} />
          <stop offset="1" stopColor={P.brass} />
        </linearGradient>
        <linearGradient id="kathak-wood-drum" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={P.maroon} />
          <stop offset="0.5" stopColor={P.vermilion} stopOpacity="0.85" />
          <stop offset="1" stopColor={P.maroon} />
        </linearGradient>
      </defs>
      {/* The teacher, seated cross-legged, seen from three-quarter behind. */}
      <g>
        <ellipse cx="62" cy="108" rx="30" ry="9" fill={P.maroon} />
        <path d="M44 106 C 44 84, 50 66, 62 62 C 76 66, 82 84, 82 106 Z" fill={P.maroon} />
        {/* The shawl over one shoulder. */}
        <path d="M50 70 C 58 64, 72 64, 80 74 L 76 104 C 70 96, 60 92, 52 96 Z" fill={P.vermilion} opacity="0.55" />
        <path d="M44 106 C 44 84, 50 66, 62 62 C 76 66, 82 84, 82 106" fill="none" stroke={P.lampGold} strokeWidth="1" opacity="0.8" />
        <g key={`nod-${reactionKey}`} className={reactionKey > 0 ? 'kathak-nod' : undefined}>
          <circle cx="62" cy="52" r="9" fill={P.maroon} />
          <circle cx="66" cy="45" r="4.2" fill={P.maroon} />
          <path d="M53 52 A 9 9 0 0 1 62 43" fill="none" stroke={P.lampGold} strokeWidth="1" opacity="0.85" />
        </g>
        {/* Arms reaching to the drums; the hands move with the rhythm. */}
        <g className={playing ? 'kathak-hands' : undefined}>
          <path d="M50 76 C 40 84, 32 90, 26 92" fill="none" stroke={P.maroon} strokeWidth="5" strokeLinecap="round" />
          <path d="M56 80 C 50 90, 46 94, 42 96" fill="none" stroke={P.maroon} strokeWidth="5" strokeLinecap="round" />
          <circle cx="25" cy="92" r="2.4" fill={P.sandstone} opacity="0.8" />
          <circle cx="42" cy="96" r="2.4" fill={P.sandstone} opacity="0.8" />
        </g>
      </g>
      {/* The tabla: the small wooden right drum and the larger brass left drum. */}
      <g>
        <path d="M14 96 L 34 96 L 32 116 L 16 116 Z" fill="url(#kathak-wood-drum)" />
        <ellipse cx="24" cy="96" rx="10" ry="3.4" fill={P.ivory} />
        <ellipse cx="24" cy="96" rx="3.6" ry="1.3" fill={P.indigo} />
        <path d="M36 100 C 34 108, 36 116, 46 117 C 56 116, 58 108, 56 100 Z" fill="url(#kathak-brass-drum)" />
        <ellipse cx="46" cy="100" rx="10" ry="3.4" fill={P.ivory} />
        <ellipse cx="44" cy="100" rx="3.4" ry="1.2" fill={P.indigo} />
        {playing ? (
          <>
            <ellipse className="kathak-pulse" cx="24" cy="96" rx="10" ry="3.4" fill="none" stroke={P.lampGold} strokeWidth="1.2" />
            <ellipse className="kathak-pulse" style={{ animationDelay: `${BEAT_S / 2}s` }} cx="46" cy="100" rx="10" ry="3.4" fill="none" stroke={P.lampGold} strokeWidth="1.2" />
          </>
        ) : null}
      </g>
    </svg>
  );
}

function Classmate({ x, scale, tone, applauseKey, delay }: {
  x: number; scale: number; tone: string; applauseKey: number; delay: number;
}): React.ReactElement {
  return (
    <g transform={`translate(${x} ${112 - 100 * scale}) scale(${scale})`}>
      <g className="kathak-breathe" style={{ animationDelay: `${delay}s` }}>
        <ellipse cx="20" cy="96" rx="20" ry="6" fill={P.indigo} />
        <path d="M5 96 C 5 74, 10 58, 20 55 C 30 58, 35 74, 35 96 Z" fill={P.indigo} />
        {/* The dupatta over the shoulders. */}
        <path d="M8 66 C 14 58, 26 58, 32 66 L 34 92 C 26 84, 14 84, 6 92 Z" fill={tone} opacity="0.55" />
        <path d="M5 96 C 5 74, 10 58, 20 55 C 30 58, 35 74, 35 96" fill="none" stroke={P.sandstone} strokeWidth="1.2" opacity="0.8" />
        <circle cx="20" cy="46" r="8" fill={P.indigo} />
        <path d="M12 46 A 8 8 0 0 1 28 46" fill="none" stroke={P.sandstone} strokeWidth="1" opacity="0.8" />
        <path d="M20 38 C 26 40, 27 50, 22 54" fill="none" stroke={P.indigo} strokeWidth="3.5" strokeLinecap="round" />
        {applauseKey > 0 ? (
          <g key={`clap-${applauseKey}`}>
            <g className="kathak-clap" style={{ animationDelay: `${delay * 0.3}s` }}>
              <circle cx="7" cy="66" r="2.4" fill={P.sandstone} />
            </g>
            <circle cx="33" cy="66" r="2.4" fill={P.sandstone} />
            {[0, 1, 2].map(k => (
              <circle key={k} className="kathak-spark" style={{ animationDelay: `${k * 0.2 + delay * 0.2}s` }}
                cx={18 + k * 3} cy={60 - k * 2} r="1.2" fill={P.lampGold} />
            ))}
          </g>
        ) : null}
      </g>
    </g>
  );
}

function Classmates({ applauseKey }: { applauseKey: number }): React.ReactElement {
  return (
    <svg className="absolute" style={{ left: 0, bottom: 0, width: 92, height: 112 }} viewBox="0 0 92 112" aria-hidden="true">
      <Classmate x={-6} scale={0.92} tone={P.teal} applauseKey={applauseKey} delay={0} />
      <Classmate x={50} scale={0.82} tone={P.rose} applauseKey={applauseKey} delay={1.3} />
      <Classmate x={20} scale={1} tone={P.marigold} applauseKey={applauseKey} delay={0.6} />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The lamp row (bottom strip) and the floor line
// ---------------------------------------------------------------------------

function Diya({ x, lit, newest, i, scale = 1 }: { x: number; lit: boolean; newest: boolean; i: number; scale?: number }): React.ReactElement {
  const flicker = { animationDelay: `${(seed(i) * 2.3).toFixed(2)}s`, animationDuration: `${(2 + seed(i + 7) * 0.9).toFixed(2)}s` };
  return (
    <g transform={scale === 1 ? `translate(${x} 0)` : `translate(${x} 41) scale(${scale}) translate(0 -41)`}>
      {lit ? (
        <g className={newest ? 'kathak-halo-bloom' : undefined}>
          <circle className="kathak-halo" style={flicker} cx="8" cy="12" r="26" fill="url(#kathak-halo)" />
        </g>
      ) : null}
      {/* The brass bowl on its little stand. */}
      <path d="M-11 30 C -10 37, 10 37, 11 30 Z" fill="url(#kathak-diya-brass)" />
      <path d="M-11 30 L 13 29 L 11 30" fill={P.brass} />
      <rect x="-3" y="35" width="6" height="4" fill={P.brass} />
      <ellipse cx="0" cy="39.5" rx="6" ry="1.6" fill={P.brass} />
      <ellipse cx="0" cy="30" rx="11" ry="2.4" fill={lit ? P.lampGold : P.brass} opacity={lit ? 0.9 : 0.55} />
      {/* The wick. */}
      <path d="M9 29 L 12 26" stroke={P.indigo} strokeWidth="1.2" strokeLinecap="round" opacity={lit ? 0.9 : 0.6} />
      {lit ? (
        <g key={newest ? `bloom-${x}` : `lit-${x}`} className={newest ? 'kathak-bloom' : undefined}>
          <g className="kathak-flame" style={flicker}>
            <path d="M12 27 C 3 19, 7 6, 13 -6 C 19 6, 22 19, 12 27 Z" fill="url(#kathak-flame-edge)" />
            <path d="M12.3 25.5 C 8 20, 10 12, 13 4 C 16 12, 17 20, 12.3 25.5 Z" fill="url(#kathak-flame-core)" />
          </g>
          {/* A faint reflection on the brass. */}
          <ellipse cx="4" cy="33" rx="5" ry="1.2" fill={P.ivory} opacity="0.45" />
        </g>
      ) : null}
    </g>
  );
}

/** The six diyas. The stage sets them on its front edge, a little smaller and with no plank. */
function LampRow({ lampsLit, bottom = 12, diyaScale = 1, plank = true }: {
  lampsLit: number; bottom?: number; diyaScale?: number; plank?: boolean;
}): React.ReactElement {
  const lit = Math.max(0, Math.min(LAMPS, lampsLit));
  return (
    <svg
      className="absolute"
      style={{ left: '50%', bottom, width: 183, height: 52, marginLeft: -91.5, overflow: 'visible' }}
      viewBox="0 0 183 52"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="kathak-halo">
          <stop offset="0" stopColor={P.lampGold} stopOpacity="0.75" />
          <stop offset="0.45" stopColor={P.marigold} stopOpacity="0.28" />
          <stop offset="1" stopColor={P.marigold} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="kathak-flame-edge" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={P.vermilion} />
          <stop offset="0.5" stopColor={P.marigold} />
          <stop offset="1" stopColor={P.lampGold} />
        </linearGradient>
        <radialGradient id="kathak-flame-core" cx="0.5" cy="0.7" r="0.6">
          <stop offset="0" stopColor={P.ivory} />
          <stop offset="1" stopColor={P.lampGold} />
        </radialGradient>
        <linearGradient id="kathak-diya-brass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={P.lampGold} />
          <stop offset="1" stopColor={P.brass} />
        </linearGradient>
        <linearGradient id="kathak-plank" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={P.maroon} />
          <stop offset="1" stopColor={P.indigo} />
        </linearGradient>
      </defs>
      {plank ? (
        <>
          {/* The low carved wooden plank. */}
          <rect x="2" y="40" width="179" height="10" rx="4" fill="url(#kathak-plank)" />
          <path d="M8 44 H 175" stroke={P.sandstone} strokeWidth="0.7" strokeDasharray="2 3" opacity="0.6" />
          <rect x="2" y="40" width="179" height="1.4" fill={P.sandstone} opacity="0.5" />
        </>
      ) : null}
      {Array.from({ length: LAMPS }, (_, i) => (
        <Diya key={i} i={i} x={17 + i * 29.8} lit={i < lit} newest={i === lit - 1} scale={diyaScale} />
      ))}
    </svg>
  );
}

function FloorLine(): React.ReactElement {
  return (
    <div
      className="absolute"
      style={{
        left: 0, right: 0, bottom: 0, height: 12,
        background: `linear-gradient(180deg, ${A(P.maroon, 0.9)} 0%, ${P.indigo} 100%)`,
        boxShadow: `0 -1px 0 ${A(P.sandstone, 0.35)}`,
      }}
      aria-hidden="true"
    />
  );
}

// ---------------------------------------------------------------------------
// The caption card
// ---------------------------------------------------------------------------

function Arrow({ dir }: { dir: 'left' | 'right' }): React.ReactElement {
  return (
    <svg width="54" height="22" viewBox="0 0 54 22" aria-hidden="true" style={{ transform: dir === 'right' ? 'scaleX(-1)' : undefined }}>
      <path d="M52 11 C 36 4, 22 4, 10 11" fill="none" stroke={P.maroon} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M14 4 L 6 11 L 14 18" fill="none" stroke={P.maroon} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CaptionCard({ caption, leaving }: { caption: KathakCaption; leaving: boolean }): React.ReactElement {
  return (
    <div
      className={leaving ? 'kathak-caption-leave' : 'kathak-caption'}
      style={{
        position: 'absolute', left: '50%', top: `calc(212px + ${SAFE_TOP})`, width: 'min(320px, calc(100% - 40px))',
        minHeight: 96, maxHeight: 118, boxSizing: 'border-box', padding: '12px 18px 12px',
        background: `linear-gradient(180deg, ${P.ivory} 0%, ${A(P.sandstone, 0.92)} 140%)`,
        border: `1px solid ${P.brass}`, borderRadius: 10,
        boxShadow: `0 0 0 3px ${A(P.ivory, 0.35)}, 0 10px 28px ${A(P.indigo, 0.45)}`,
        textAlign: 'center', color: P.maroon,
      }}
      role="status"
    >
      <svg width="22" height="10" viewBox="0 0 22 10" aria-hidden="true" style={{ display: 'block', margin: '0 auto 4px' }}>
        <path d="M11 0 C 13 3, 13 7, 11 10 C 9 7, 9 3, 11 0 Z" fill={P.vermilion} />
        <path d="M11 10 C 7 9, 4 6, 2 3 C 6 3, 9 6, 11 10 Z" fill={P.marigold} />
        <path d="M11 10 C 15 9, 18 6, 20 3 C 16 3, 13 6, 11 10 Z" fill={P.marigold} />
      </svg>
      {caption.eyebrow ? (
        <div style={{ fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase', fontWeight: 700, marginBottom: 4 }}>
          {caption.eyebrow}
        </div>
      ) : null}
      {caption.arrow ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
          {caption.arrow === 'left' ? <Arrow dir="left" /> : null}
          <span style={{ fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 30, fontWeight: 600 }}>{caption.line}</span>
          {caption.arrow === 'right' ? <Arrow dir="right" /> : null}
        </div>
      ) : (
        <div style={{ fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 18, lineHeight: 1.3, fontStyle: caption.small ? 'italic' : 'normal' }}>
          {caption.line}
        </div>
      )}
      {caption.small ? (
        <div style={{ fontSize: 11.5, lineHeight: 1.35, marginTop: 6, opacity: 0.85 }}>{caption.small}</div>
      ) : null}
    </div>
  );
}

/** Keeps the last caption on screen for its 300 ms fade-out. */
function useCaption(caption: KathakCaption | null): { shown: KathakCaption | null; leaving: boolean; key: string } {
  const [shown, setShown] = useState<KathakCaption | null>(caption);
  const [leaving, setLeaving] = useState(false);
  const latest = useRef(caption);
  latest.current = caption;
  const key = caption ? JSON.stringify(caption) : '';
  useEffect(() => {
    const next = latest.current;
    if (next) {
      setShown(next);
      setLeaving(false);
      return;
    }
    setLeaving(true);
    const id = setTimeout(() => {
      setShown(null);
      setLeaving(false);
    }, 300);
    return () => clearTimeout(id);
  }, [key]);
  return { shown, leaving, key: shown ? JSON.stringify(shown) : '' };
}

// ---------------------------------------------------------------------------
// The flower shower
// ---------------------------------------------------------------------------

interface Petal { left: string; size: number; delay: string; dur: string; drift: string; spin: string; rose: boolean }

function makePetals(count: number, maxDelay: number, minDur: number, durSpread: number, roseEvery: number): Petal[] {
  return Array.from({ length: count }, (_, i) => ({
    left: `${(seed(i) * 100).toFixed(1)}%`,
    size: 6 + Math.round(seed(i + 100) * 6),
    delay: (seed(i + 200) * maxDelay).toFixed(2),
    dur: (minDur + seed(i + 300) * durSpread).toFixed(2),
    drift: `${Math.round((seed(i + 400) - 0.5) * 70)}px`,
    spin: `${Math.round((seed(i + 500) - 0.5) * 720)}deg`,
    rose: i % roseEvery === 0,
  }));
}

const PETALS = makePetals(60, 1.1, 1.7, 0.8, 3);
/** The stage's richer shower: about ninety petals of marigold and rose, falling for 4 seconds. */
const STAGE_PETALS = makePetals(90, 1.3, 2.0, 0.7, 2);

function FlowerShower({ showerKey, petals = PETALS, ms = 3000 }: {
  showerKey: number; petals?: readonly Petal[]; ms?: number;
}): React.ReactElement | null {
  const [active, setActive] = useState(false);
  useEffect(() => {
    if (showerKey <= 0) return;
    setActive(true);
    const id = setTimeout(() => setActive(false), ms);
    return () => clearTimeout(id);
  }, [showerKey, ms]);
  if (!active) return null;
  return (
    <div key={showerKey} className="absolute inset-0 overflow-hidden" aria-hidden="true">
      {petals.map((p, i) => (
        <div
          key={i}
          className="kathak-petal"
          style={{
            left: p.left,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
            ['--kathak-drift' as string]: p.drift,
            ['--kathak-spin' as string]: p.spin,
          } as React.CSSProperties}
        >
          <svg width={p.size} height={p.size} viewBox="0 0 12 12" style={{ opacity: 0.85 }}>
            {p.rose ? (
              <path d="M6 1 C 10 3, 10 9, 6 11 C 2 9, 2 3, 6 1 Z" fill={P.rose} />
            ) : (
              <>
                <path d="M6 1 C 10 3, 10 9, 6 11 C 2 9, 2 3, 6 1 Z" fill={P.marigold} />
                <path d="M6 3 C 8 4.5, 8 8, 6 9.5 C 4 8, 4 4.5, 6 3 Z" fill={P.lampGold} />
              </>
            )}
          </svg>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Level 2: the rehearsal hall, late afternoon
// ---------------------------------------------------------------------------

/** A warm amber wash from high windows at the upper right, gone before the middle of the screen. */
function AfternoonLight({ golden }: { golden: boolean }): React.ReactElement {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 375 812" preserveAspectRatio="xMinYMin slice" aria-hidden="true">
      <defs>
        <radialGradient id="kathak-reh-wash" gradientUnits="userSpaceOnUse" cx="375" cy="40" r="360">
          <stop offset="0" stopColor={P.marigold} stopOpacity="0.34" />
          <stop offset="0.45" stopColor={P.brass} stopOpacity="0.14" />
          <stop offset="1" stopColor={P.brass} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="kathak-reh-gold" gradientUnits="userSpaceOnUse" cx="375" cy="40" r="420">
          <stop offset="0" stopColor={P.lampGold} stopOpacity="0.2" />
          <stop offset="1" stopColor={P.lampGold} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="kathak-reh-shaft" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={P.lampGold} stopOpacity="0.3" />
          <stop offset="0.6" stopColor={P.lampGold} stopOpacity="0.05" />
          <stop offset="1" stopColor={P.lampGold} stopOpacity="0" />
        </linearGradient>
        <radialGradient id="kathak-reh-vignette" cx="0.5" cy="0.5" r="0.75">
          <stop offset="0.5" stopColor={P.indigo} stopOpacity="0" />
          <stop offset="1" stopColor={P.indigo} stopOpacity="0.55" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="375" height="812" fill="url(#kathak-reh-wash)" />
      {/* Two long shafts from the high windows, fading out before they reach the player. */}
      <g opacity="0.22">
        <polygon points="375,96 375,150 210,330 180,300" fill="url(#kathak-reh-shaft)" />
        <polygon points="375,190 375,236 250,380 226,356" fill="url(#kathak-reh-shaft)" />
      </g>
      <rect x="0" y="0" width="375" height="812" fill="url(#kathak-reh-gold)"
        style={{ opacity: golden ? 1 : 0, transition: 'opacity 2400ms ease' }} />
      <rect x="0" y="0" width="375" height="812" fill="url(#kathak-reh-vignette)" />
    </svg>
  );
}

/** Deep maroon velvet curtains, half drawn, at both screen edges below the top band. */
function Wings(): React.ReactElement {
  const velvet = (side: 'left' | 'right'): React.CSSProperties => ({
    position: 'absolute',
    top: `calc(92px + ${SAFE_TOP})`,
    bottom: 0,
    [side]: 0,
    width: 22,
    background: [
      `repeating-linear-gradient(90deg, ${A('#000000', 0.32)} 0px, ${A('#000000', 0)} 3px, ${A(P.rose, 0.12)} 5px, ${A('#000000', 0)} 7px)`,
      `linear-gradient(${side === 'left' ? 90 : 270}deg, #3E0F17 0%, ${P.maroon} 70%, #561722 100%)`,
    ].join(', '),
    boxShadow: `${side === 'left' ? 'inset -1.5px' : 'inset 1.5px'} 0 0 ${A(P.lampGold, 0.75)}, ${side === 'left' ? '4px' : '-4px'} 0 10px ${A('#000000', 0.35)}`,
  });
  return (
    <>
      <div style={velvet('left')} aria-hidden="true" />
      <div style={velvet('right')} aria-hidden="true" />
    </>
  );
}

/** The work-light batten: a black bar with five bare rehearsal lamps. */
function WorkLights({ lit }: { lit: boolean }): React.ReactElement {
  const bulbs = [12, 31, 50, 69, 88];
  return (
    <div className="absolute" style={{ left: 0, right: 0, top: `calc(92px + ${SAFE_TOP})`, height: 40 }} aria-hidden="true">
      {/* The bar and its two hanging cables. */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 8, height: 7, background: 'linear-gradient(180deg, #24242a 0%, #0b0b0e 100%)', boxShadow: `0 1px 0 ${A(P.sandstone, 0.18)}` }} />
      <div style={{ position: 'absolute', left: '22%', top: 0, width: 1, height: 8, background: '#0b0b0e' }} />
      <div style={{ position: 'absolute', left: '78%', top: 0, width: 1, height: 8, background: '#0b0b0e' }} />
      {bulbs.map((x, i) => (
        <div key={i} style={{ position: 'absolute', left: `${x}%`, top: 14, width: 0, height: 0 }}>
          {/* The socket. */}
          <div style={{ position: 'absolute', left: -3, top: 0, width: 6, height: 5, background: '#16161a', borderRadius: 1 }} />
          {/* The bulb and its halo, dark until the work lights come on. */}
          <div
            key={lit ? 'on' : 'off'}
            className={lit ? 'kathak-worklight-on' : undefined}
            style={{ position: 'absolute', left: 0, top: 0, opacity: lit ? 1 : 0.12, animationDelay: `${i * 0.28}s` }}
          >
            <div style={{
              position: 'absolute', left: -22, top: -6, width: 44, height: 44, borderRadius: '50%',
              background: `radial-gradient(circle, ${A(P.lampGold, 0.55)} 0%, ${A(P.marigold, 0.18)} 45%, ${A(P.marigold, 0)} 70%)`,
            }} />
            <div style={{
              position: 'absolute', left: -4.5, top: 5, width: 9, height: 11, borderRadius: '45% 45% 50% 50%',
              background: `radial-gradient(circle at 45% 40%, ${P.ivory} 0%, ${P.lampGold} 55%, ${P.marigold} 100%)`,
              boxShadow: `0 0 8px ${A(P.lampGold, 0.9)}`,
            }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** The teacher, standing at the bottom right, arms folded, watching every turn. */
function StandingTeacher({ reactionKey, applauseKey, armsFolded }: {
  reactionKey: number; applauseKey: number; armsFolded: boolean;
}): React.ReactElement {
  const clapping = applauseKey > 0;
  const rim = P.lampGold;
  return (
    <svg className="absolute" style={{ right: 0, bottom: 0, width: 45, height: 192 }} viewBox="0 0 45 192" aria-hidden="true">
      <defs>
        <linearGradient id="kathak-reh-teacher" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={P.maroon} />
          <stop offset="1" stopColor="#3E0F17" />
        </linearGradient>
      </defs>
      <g className="kathak-breathe">
        {/* The long kurta falling to the floor. */}
        <path d="M12 60 C 10 100, 6 150, 4 192 L 45 192 L 45 70 C 40 62, 34 58, 28 58 Z" fill="url(#kathak-reh-teacher)" />
        <path d="M12 60 C 10 100, 6 150, 4 192" fill="none" stroke={rim} strokeWidth="1.1" opacity="0.85" />
        {/* The shawl over both shoulders, one end hanging in front. */}
        <path d="M10 46 C 18 40, 32 40, 45 46 L 45 92 C 36 84, 24 82, 14 88 Z" fill={P.vermilion} opacity="0.5" />
        <path d="M14 50 L 10 112 L 18 112 L 20 56 Z" fill={P.vermilion} opacity="0.4" />
        <path d="M10 112 L 18 112" stroke={P.lampGold} strokeWidth="1" opacity="0.7" />
        {/* The shoulders. */}
        <path d="M10 48 C 14 40, 22 37, 28 37 C 36 37, 42 40, 45 44 L 45 62 L 12 62 Z" fill="url(#kathak-reh-teacher)" />
        <path d="M10 48 C 14 40, 22 37, 28 37" fill="none" stroke={rim} strokeWidth="1.1" opacity="0.9" />
        {clapping ? (
          // Arms unfolded, the hands meeting in front for two claps.
          <g key={`teacher-clap-${applauseKey}`}>
            <path d="M14 58 C 10 70, 12 78, 18 80" fill="none" stroke="#3E0F17" strokeWidth="6" strokeLinecap="round" />
            <circle cx="20" cy="80" r="2.6" fill={P.sandstone} opacity="0.85" />
            <g className="kathak-clap2">
              <circle cx="15" cy="80" r="2.6" fill={P.sandstone} opacity="0.85" />
            </g>
          </g>
        ) : armsFolded ? (
          // Arms folded across the chest.
          <g>
            <path d="M12 66 C 20 72, 34 72, 45 66" fill="none" stroke="#3E0F17" strokeWidth="8" strokeLinecap="round" />
            <path d="M12 66 C 20 72, 34 72, 45 66" fill="none" stroke={rim} strokeWidth="0.9" opacity="0.6" />
            <circle cx="15" cy="66" r="2.6" fill={P.sandstone} opacity="0.75" />
          </g>
        ) : (
          <path d="M13 58 C 11 80, 12 100, 14 112" fill="none" stroke="#3E0F17" strokeWidth="6" strokeLinecap="round" />
        )}
        {/* The head, with a bun; it nods once on a reaction. */}
        <g key={`reh-nod-${reactionKey}`} className={reactionKey > 0 ? 'kathak-nod' : undefined}>
          <rect x="24" y="28" width="7" height="10" fill="url(#kathak-reh-teacher)" />
          <circle cx="27" cy="20" r="9.5" fill={P.maroon} />
          <circle cx="34" cy="14" r="4.4" fill={P.maroon} />
          <path d="M18 21 A 9.5 9.5 0 0 1 26 10.6" fill="none" stroke={rim} strokeWidth="1.1" opacity="0.9" />
        </g>
      </g>
    </svg>
  );
}

/** The tabla player, seated behind the drums in front of the teacher. */
function SeatedTabla({ playing }: { playing: boolean }): React.ReactElement {
  const rim = P.sandstone;
  return (
    <svg className="absolute" style={{ right: 40, bottom: 0, width: 52, height: 77 }} viewBox="0 0 52 77" aria-hidden="true">
      <defs>
        <linearGradient id="kathak-reh-brass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={P.brass} />
          <stop offset="0.45" stopColor={P.lampGold} />
          <stop offset="1" stopColor={P.brass} />
        </linearGradient>
        <linearGradient id="kathak-reh-wood" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={P.maroon} />
          <stop offset="0.5" stopColor={P.vermilion} stopOpacity="0.85" />
          <stop offset="1" stopColor={P.maroon} />
        </linearGradient>
      </defs>
      {/* The player, cross-legged, in night indigo with a sandstone rim. */}
      <ellipse cx="28" cy="70" rx="24" ry="7" fill={P.indigo} />
      <path d="M14 70 C 14 48, 20 32, 28 30 C 37 32, 42 48, 42 70 Z" fill={P.indigo} stroke={rim} strokeWidth="0.8" strokeOpacity="0.55" />
      <path d="M14 70 C 14 48, 20 32, 28 30" fill="none" stroke={rim} strokeWidth="1.4" opacity="0.95" />
      <path d="M17 40 C 22 46, 30 46, 36 40" fill="none" stroke={P.teal} strokeWidth="2" opacity="0.6" />
      <circle cx="28" cy="21" r="7.5" fill={P.indigo} stroke={rim} strokeWidth="0.8" strokeOpacity="0.55" />
      <path d="M20.5 21 A 7.5 7.5 0 0 1 28 13.5" fill="none" stroke={rim} strokeWidth="1.4" opacity="0.95" />
      <g className={playing ? 'kathak-hands' : undefined}>
        <path d="M18 42 C 14 50, 12 54, 12 58" fill="none" stroke={P.indigo} strokeWidth="4.5" strokeLinecap="round" />
        <path d="M38 42 C 40 50, 38 56, 36 60" fill="none" stroke={P.indigo} strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="12" cy="58" r="2.2" fill={rim} opacity="0.8" />
        <circle cx="36" cy="60" r="2.2" fill={rim} opacity="0.8" />
      </g>
      {/* The drums in front: the small wooden one and the larger brass one. */}
      <path d="M4 60 L 20 60 L 18 76 L 6 76 Z" fill="url(#kathak-reh-wood)" />
      <ellipse cx="12" cy="60" rx="8" ry="2.8" fill={P.ivory} />
      <ellipse cx="12" cy="60" rx="3" ry="1.1" fill={P.indigo} />
      <path d="M26 63 C 24 70, 26 77, 36 77 C 46 77, 48 70, 46 63 Z" fill="url(#kathak-reh-brass)" />
      <ellipse cx="36" cy="63" rx="10" ry="3.2" fill={P.ivory} />
      <ellipse cx="34" cy="63" rx="3.4" ry="1.2" fill={P.indigo} />
      {playing ? (
        <>
          <ellipse className="kathak-pulse" cx="12" cy="60" rx="8" ry="2.8" fill="none" stroke={P.lampGold} strokeWidth="1.2" />
          <ellipse className="kathak-pulse" style={{ animationDelay: `${BEAT_S / 2}s` }} cx="36" cy="63" rx="10" ry="3.2" fill="none" stroke={P.lampGold} strokeWidth="1.2" />
        </>
      ) : null}
    </svg>
  );
}

/** One fellow dancer in costume, waiting in the wings: flared skirt, dupatta, ankle-bell glints. */
function WingDancer({ x, scale, tone, applauseKey, delay }: {
  x: number; scale: number; tone: string; applauseKey: number; delay: number;
}): React.ReactElement {
  return (
    <g transform={`translate(${x} ${132 - 120 * scale}) scale(${scale})`}>
      <g className="kathak-breathe" style={{ animationDelay: `${delay}s` }}>
        {/* The flared skirt, its hem catching the light. */}
        <path d="M14 56 C 8 76, 2 98, 0 112 L 40 112 C 38 98, 32 76, 26 56 Z" fill={P.indigo} stroke={tone} strokeWidth="0.8" strokeOpacity="0.45" />
        <path d="M2 108 C 14 113, 26 113, 38 108" fill="none" stroke={P.lampGold} strokeWidth="1.3" opacity="0.8" />
        <path d="M14 56 C 8 76, 2 98, 0 112" fill="none" stroke={tone} strokeWidth="1.1" opacity="0.85" />
        {/* The bodice and the dupatta across it. */}
        <path d="M13 58 C 12 44, 15 34, 20 32 C 25 34, 28 44, 27 58 Z" fill={P.indigo} />
        <path d="M12 38 C 18 44, 24 50, 30 60 L 26 64 C 22 54, 16 48, 11 44 Z" fill={tone} opacity="0.6" />
        <path d="M13 58 C 12 44, 15 34, 20 32" fill="none" stroke={P.lampGold} strokeWidth="0.9" opacity="0.75" />
        <circle cx="20" cy="24" r="7" fill={P.indigo} stroke={tone} strokeWidth="0.8" strokeOpacity="0.45" />
        <path d="M13 24 A 7 7 0 0 1 20 17" fill="none" stroke={tone} strokeWidth="1" opacity="0.85" />
        {/* The feet and their own ankle bells. */}
        <rect x="14" y="112" width="4" height="6" fill={P.indigo} />
        <rect x="22" y="112" width="4" height="6" fill={P.indigo} />
        {[15, 17, 23, 25].map((cx, i) => (
          <circle key={i} cx={cx} cy={115} r={0.9} fill={P.lampGold} opacity="0.9" />
        ))}
        {applauseKey > 0 ? (
          <g key={`dancer-clap-${applauseKey}`}>
            <circle cx="24" cy="46" r="2" fill={P.sandstone} />
            <g className="kathak-clap" style={{ animationDelay: `${delay * 0.3}s` }}>
              <circle cx="16" cy="46" r="2" fill={P.sandstone} />
            </g>
            {[0, 1, 2].map(k => (
              <circle key={k} className="kathak-spark" style={{ animationDelay: `${k * 0.2 + delay * 0.2}s` }}
                cx={18 + k * 3} cy={40 - k * 2} r="1.1" fill={P.lampGold} />
            ))}
          </g>
        ) : null}
      </g>
    </g>
  );
}

/** The three dancers in the wings, and the harmonium player seated at their feet in the corner. */
function DancersAndHarmonium({ applauseKey }: { applauseKey: number }): React.ReactElement {
  return (
    <svg className="absolute" style={{ left: 0, bottom: 0, width: 92, height: 132 }} viewBox="0 0 92 132" aria-hidden="true">
      <WingDancer x={50} scale={0.86} tone={P.rose} applauseKey={applauseKey} delay={1.1} />
      <WingDancer x={6} scale={0.94} tone={P.lampGold} applauseKey={applauseKey} delay={0.4} />
      <WingDancer x={28} scale={1} tone={P.rose} applauseKey={applauseKey} delay={0} />
      {/* The harmonium player, seated low at the corner, with the box in front. */}
      <g>
        <ellipse cx="18" cy="128" rx="20" ry="5" fill={P.indigo} />
        <path d="M6 128 C 6 114, 10 104, 18 102 C 26 104, 30 114, 30 128 Z" fill={P.indigo} />
        <path d="M6 128 C 6 114, 10 104, 18 102" fill="none" stroke={P.rose} strokeWidth="1" opacity="0.8" />
        <circle cx="18" cy="96" r="6" fill={P.indigo} />
        <path d="M12 96 A 6 6 0 0 1 18 90" fill="none" stroke={P.lampGold} strokeWidth="0.9" opacity="0.8" />
        <rect x="26" y="114" width="26" height="14" rx="1.5" fill={P.maroon} />
        <rect x="26" y="114" width="26" height="3" fill={P.ivory} opacity="0.8" />
        {[0, 1, 2, 3, 4, 5].map(i => (
          <rect key={i} x={28 + i * 4} y={114} width={1.6} height={2} fill={P.indigo} opacity="0.8" />
        ))}
        <path d="M26 120 H 52" stroke={P.lampGold} strokeWidth="0.7" opacity="0.6" />
      </g>
    </svg>
  );
}

/** The stage's front edge: a band of polished dark wood with a thin gold trim. */
function StageEdge(): React.ReactElement {
  return (
    <div
      className="absolute"
      style={{
        left: 0, right: 0, bottom: 0, height: 22,
        background: [
          `linear-gradient(180deg, ${A(P.sandstone, 0.18)} 0%, ${A(P.sandstone, 0)} 30%)`,
          `repeating-linear-gradient(90deg, ${A('#000000', 0)} 0px, ${A('#000000', 0.12)} 46px, ${A('#000000', 0)} 92px)`,
          `linear-gradient(180deg, #4a1d18 0%, #2a0f10 60%, ${P.indigo} 100%)`,
        ].join(', '),
        boxShadow: `0 -1px 0 ${A(P.lampGold, 0.8)}, 0 -6px 14px ${A(P.indigo, 0.5)}`,
      }}
      aria-hidden="true"
    />
  );
}

function Rehearsal(props: KathakStageProps): React.ReactElement {
  const [workLit, setWorkLit] = useState(false);
  const [golden, setGolden] = useState(false);
  useEffect(() => {
    if (props.beat === 'lesson-begins') setWorkLit(true);
    if (props.beat === 'halfway') setGolden(true);
  }, [props.beat]);
  // The lights stay on for anything after the opening beat, even if the stage mounted late.
  const lit = workLit || props.lampsLit > 0 || props.applauseKey > 0;
  return (
    <>
      <AfternoonLight golden={golden} />
      <Wings />
      <WorkLights lit={lit} />
      <StageEdge />
      <DancersAndHarmonium applauseKey={props.applauseKey} />
      <StandingTeacher reactionKey={props.reactionKey} applauseKey={props.applauseKey} armsFolded={lit} />
      <SeatedTabla playing={props.tablaPlaying} />
      <LampRow lampsLit={props.lampsLit} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Level 3: the proscenium stage at night, a full hall
// ---------------------------------------------------------------------------

/**
 * The spotlight: a warm cone from the top centre made only by darkening
 * outside it, never by painting over the body. Before the curtain goes up the
 * house is darker and the cone narrow; it opens over 1.5 seconds.
 */
function Spotlight({ open, warm }: { open: boolean; warm: boolean }): React.ReactElement {
  const ind = (a: number) => A(P.indigo, a);
  const layer: React.CSSProperties = { position: 'absolute', inset: 0 };
  return (
    <>
      {/* Open: nothing over the middle third, up to 45% night indigo at the corners. */}
      <div aria-hidden="true" style={{
        ...layer,
        background: `radial-gradient(ellipse 64% 56% at 50% 50%, ${ind(0)} 0%, ${ind(0)} 52%, ${ind(0.2)} 74%, ${ind(0.45)} 100%)`,
      }} />
      {/* The cone's edges: soft shadow wedges either side of the beam from the top centre. */}
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 375 812" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <filter id="kathak-cone-soft" x="-20%" y="-5%" width="140%" height="110%"><feGaussianBlur stdDeviation="12" /></filter>
          <linearGradient id="kathak-cone-l" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={P.indigo} stopOpacity="0.22" />
            <stop offset="1" stopColor={P.indigo} stopOpacity="0" />
          </linearGradient>
          <linearGradient id="kathak-cone-r" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0" stopColor={P.indigo} stopOpacity="0.22" />
            <stop offset="1" stopColor={P.indigo} stopOpacity="0" />
          </linearGradient>
        </defs>
        <g filter="url(#kathak-cone-soft)">
          <polygon points="-20,92 150,92 30,812 -20,812" fill="url(#kathak-cone-l)" />
          <polygon points="395,92 225,92 345,812 395,812" fill="url(#kathak-cone-r)" />
        </g>
      </svg>
      {/* Halfway, the light warms a little, at the cone's edge only. */}
      <div aria-hidden="true" style={{
        ...layer,
        background: `radial-gradient(ellipse 60% 52% at 50% 50%, ${A(P.lampGold, 0)} 0%, ${A(P.lampGold, 0)} 50%, ${A(P.lampGold, 0.1)} 70%, ${A(P.marigold, 0)} 100%)`,
        opacity: warm ? 1 : 0, transition: 'opacity 2400ms ease',
      }} />
      {/* The house before the curtain: darker, the cone still narrow. */}
      <div aria-hidden="true" style={{
        ...layer,
        background: `radial-gradient(ellipse 44% 36% at 50% 52%, ${ind(0)} 0%, ${ind(0.12)} 45%, ${ind(0.42)} 100%)`,
        opacity: open ? 0 : 1, transition: 'opacity 1500ms ease-out',
      }} />
    </>
  );
}

/** The carved, gilded arch top and the maroon velvet valance gathered in swags. */
function Proscenium(): React.ReactElement {
  const swags = 5;
  const w = 375 / swags;
  return (
    <svg
      className="absolute"
      style={{ left: 0, top: `calc(92px + ${SAFE_TOP})`, width: '100%', height: 58 }}
      viewBox="0 0 375 58"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="kathak-gild" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={P.lampGold} />
          <stop offset="0.5" stopColor={P.brass} />
          <stop offset="1" stopColor="#6f4f16" />
        </linearGradient>
        <linearGradient id="kathak-valance" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5E1824" />
          <stop offset="0.55" stopColor={P.maroon} />
          <stop offset="1" stopColor="#2E0A10" />
        </linearGradient>
      </defs>
      {/* The swags, each with its folds and a gold fringe along the hem. */}
      {Array.from({ length: swags }, (_, i) => {
        const x0 = i * w;
        const x1 = x0 + w;
        const xm = x0 + w / 2;
        const hem = `M ${x1.toFixed(1)} 10 Q ${xm.toFixed(1)} 66 ${x0.toFixed(1)} 10`;
        return (
          <g key={i}>
            <path d={`M ${x0.toFixed(1)} 10 L ${x1.toFixed(1)} 10 Q ${xm.toFixed(1)} 66 ${x0.toFixed(1)} 10 Z`} fill="url(#kathak-valance)" />
            <path d={`M ${(x0 + 7).toFixed(1)} 10 Q ${xm.toFixed(1)} 54 ${(x1 - 7).toFixed(1)} 10`} fill="none" stroke="#2E0A10" strokeWidth="2.2" opacity="0.7" />
            <path d={`M ${(x0 + 14).toFixed(1)} 10 Q ${xm.toFixed(1)} 44 ${(x1 - 14).toFixed(1)} 10`} fill="none" stroke={P.rose} strokeWidth="1.4" opacity="0.28" />
            <path d={`M ${(x0 + 22).toFixed(1)} 10 Q ${xm.toFixed(1)} 32 ${(x1 - 22).toFixed(1)} 10`} fill="none" stroke="#2E0A10" strokeWidth="1.6" opacity="0.55" />
            <path d={hem} fill="none" stroke={P.lampGold} strokeWidth="3.2" strokeDasharray="0.8 1.4" opacity="0.9" />
            <path d={hem} fill="none" stroke={P.lampGold} strokeWidth="0.9" />
          </g>
        );
      })}
      {/* The jabots between the swags, each ending in a gold tassel. */}
      {Array.from({ length: swags + 1 }, (_, i) => {
        const x = i * w;
        return (
          <g key={`j${i}`}>
            <path d={`M ${x - 6} 9 L ${x + 6} 9 L ${x + 3} 36 L ${x} 40 L ${x - 3} 36 Z`} fill="url(#kathak-valance)" stroke={P.lampGold} strokeWidth="0.7" />
            <rect x={x - 1.6} y="40" width="3.2" height="3" rx="1" fill={P.lampGold} />
            <path d={`M ${x - 2.4} 43 L ${x - 3} 52 M ${x} 43 L ${x} 53 M ${x + 2.4} 43 L ${x + 3} 52`} stroke={P.lampGold} strokeWidth="0.9" opacity="0.9" />
          </g>
        );
      })}
      {/* The gilded arch top: a carved band with rosettes, its edge curving down at the sides. */}
      <path d="M 0 0 H 375 V 11 Q 187.5 4 0 11 Z" fill="url(#kathak-gild)" />
      <path d="M 0 11 Q 187.5 4 375 11" fill="none" stroke={P.ivory} strokeWidth="0.8" opacity="0.7" />
      {Array.from({ length: 25 }, (_, i) => (
        <g key={`r${i}`} transform={`translate(${7.5 + i * 15} 4.2)`}>
          <circle r="2.3" fill="#6f4f16" opacity="0.6" />
          <circle r="1.3" fill={P.ivory} opacity="0.75" />
        </g>
      ))}
    </svg>
  );
}

/** Deep maroon velvet curtains at both edges; during "curtain up" they part from 40 to 26 px. */
function StageCurtains({ open }: { open: boolean }): React.ReactElement {
  const velvet = (side: 'left' | 'right'): React.CSSProperties => ({
    position: 'absolute',
    top: `calc(92px + ${SAFE_TOP})`,
    bottom: 0,
    [side]: 0,
    width: open ? 26 : 40,
    transition: 'width 1800ms cubic-bezier(0.4, 0, 0.2, 1)',
    background: [
      // The spotlight catching the inner folds.
      `linear-gradient(${side === 'left' ? 270 : 90}deg, ${A(P.lampGold, 0.24)} 0%, ${A(P.lampGold, 0)} 34%)`,
      `repeating-linear-gradient(90deg, ${A('#000000', 0.4)} 0px, ${A('#000000', 0)} 4px, ${A(P.rose, 0.18)} 6.5px, ${A('#000000', 0)} 9px)`,
      `linear-gradient(${side === 'left' ? 90 : 270}deg, #2E0A10 0%, ${P.maroon} 62%, #6a1c29 100%)`,
    ].join(', '),
    boxShadow: `${side === 'left' ? '6px' : '-6px'} 0 14px ${A('#000000', 0.45)}`,
  });
  const fringe = (side: 'left' | 'right'): React.CSSProperties => ({
    position: 'absolute', top: 0, bottom: 0, [side === 'left' ? 'right' : 'left']: 0, width: 3,
    background: `repeating-linear-gradient(180deg, ${P.lampGold} 0px, ${P.lampGold} 1.6px, ${P.brass} 1.6px, ${P.brass} 3.2px)`,
    boxShadow: `0 0 6px ${A(P.lampGold, 0.55)}`,
  });
  return (
    <>
      <div style={velvet('left')} aria-hidden="true"><div style={fringe('left')} /></div>
      <div style={velvet('right')} aria-hidden="true"><div style={fringe('right')} /></div>
    </>
  );
}

/** The teacher at the edge of the right wing, gold rim light; shown only for "from the wings". */
function TeacherInWings({ show }: { show: boolean }): React.ReactElement {
  const rim = P.lampGold;
  return (
    <svg
      className="absolute"
      style={{
        right: 0, bottom: 212, width: 40, height: 180,
        opacity: show ? 1 : 0, transform: show ? 'translateX(0)' : 'translateX(14px)',
        transition: 'opacity 600ms ease, transform 600ms ease',
      }}
      viewBox="0 0 40 180"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="kathak-wings-body" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3E0F17" />
          <stop offset="1" stopColor="#14060a" />
        </linearGradient>
      </defs>
      {/* The long kurta, the shawl and the head with its bun, half behind the curtain. */}
      <path d="M10 58 C 7 96, 4 140, 2 180 L 40 180 L 40 62 C 34 56, 26 54, 20 54 Z" fill="url(#kathak-wings-body)" />
      <path d="M10 58 C 7 96, 4 140, 2 180" fill="none" stroke={rim} strokeWidth="1.4" opacity="0.95" />
      <path d="M8 46 C 16 40, 30 40, 40 46 L 40 84 C 32 76, 20 74, 12 80 Z" fill={P.vermilion} opacity="0.4" />
      <path d="M9 47 C 13 40, 20 36, 26 36" fill="none" stroke={rim} strokeWidth="1.3" opacity="0.95" />
      {/* One hand resting on the curtain's edge. */}
      <path d="M12 62 C 8 74, 9 86, 14 92" fill="none" stroke="#2a0a10" strokeWidth="5.5" strokeLinecap="round" />
      <circle cx="15" cy="93" r="2.6" fill={P.sandstone} opacity="0.8" />
      <rect x="22" y="27" width="7" height="10" fill="#2a0a10" />
      <circle cx="24" cy="19" r="9.5" fill="#2a0a10" />
      <circle cx="32" cy="13" r="4.3" fill="#2a0a10" />
      <path d="M15 21 A 9.5 9.5 0 0 1 22 9.7" fill="none" stroke={rim} strokeWidth="1.4" opacity="0.95" />
    </svg>
  );
}

/** The tabla player and the harmonium player, seated at the right side of the stage, warm-lit. */
function StageMusicians({ playing }: { playing: boolean }): React.ReactElement {
  const rim = P.lampGold;
  return (
    <svg className="absolute" style={{ right: 26, bottom: 90, width: 64, height: 92, overflow: 'visible' }} viewBox="0 0 64 92" aria-hidden="true">
      <defs>
        <radialGradient id="kathak-mus-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={P.lampGold} stopOpacity="0.22" />
          <stop offset="1" stopColor={P.lampGold} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="kathak-mus-brass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={P.brass} />
          <stop offset="0.45" stopColor={P.lampGold} />
          <stop offset="1" stopColor={P.brass} />
        </linearGradient>
        <linearGradient id="kathak-mus-wood" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={P.maroon} />
          <stop offset="0.5" stopColor={P.vermilion} stopOpacity="0.85" />
          <stop offset="1" stopColor={P.maroon} />
        </linearGradient>
      </defs>
      <ellipse cx="30" cy="70" rx="40" ry="34" fill="url(#kathak-mus-glow)" />
      {/* The harmonium player, a little behind, hands on the keys. */}
      <g>
        <path d="M34 84 C 34 64, 40 52, 48 50 C 57 52, 62 64, 62 84 Z" fill={P.indigo} />
        <path d="M34 84 C 34 64, 40 52, 48 50" fill="none" stroke={rim} strokeWidth="1.1" opacity="0.8" />
        <circle cx="48" cy="42" r="6.5" fill={P.indigo} />
        <path d="M41.5 42 A 6.5 6.5 0 0 1 48 35.5" fill="none" stroke={rim} strokeWidth="1" opacity="0.85" />
        <rect x="28" y="72" width="26" height="12" rx="1.5" fill={P.maroon} />
        <rect x="28" y="72" width="26" height="2.6" fill={P.ivory} opacity="0.85" />
        {[0, 1, 2, 3, 4, 5].map(i => (
          <rect key={i} x={30 + i * 4} y={72} width={1.5} height={1.8} fill={P.indigo} opacity="0.8" />
        ))}
        <path d="M28 78 H 54 M 28 81 H 54" stroke={rim} strokeWidth="0.6" opacity="0.55" />
        <path d="M40 60 C 36 66, 34 70, 34 73" fill="none" stroke={P.indigo} strokeWidth="4" strokeLinecap="round" />
      </g>
      {/* The tabla player in front, turned toward the dancer. */}
      <g>
        <ellipse cx="22" cy="90" rx="20" ry="5" fill="#2a0f14" />
        <path d="M7 90 C 7 70, 13 57, 22 55 C 31 57, 37 70, 37 90 Z" fill="#2a0f14" />
        <path d="M7 90 C 7 70, 13 57, 22 55" fill="none" stroke={rim} strokeWidth="1.3" opacity="0.95" />
        <path d="M10 66 C 16 72, 28 72, 34 66" fill="none" stroke={P.teal} strokeWidth="2" opacity="0.5" />
        <circle cx="22" cy="46" r="7" fill="#2a0f14" />
        <path d="M15 46 A 7 7 0 0 1 22 39" fill="none" stroke={rim} strokeWidth="1.3" opacity="0.95" />
        <g className={playing ? 'kathak-hands' : undefined}>
          <path d="M13 64 C 9 70, 7 74, 6 78" fill="none" stroke="#2a0f14" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M29 64 C 27 72, 24 76, 21 80" fill="none" stroke="#2a0f14" strokeWidth="4.2" strokeLinecap="round" />
          <circle cx="6" cy="78" r="2.1" fill={P.sandstone} opacity="0.8" />
          <circle cx="21" cy="80" r="2.1" fill={P.sandstone} opacity="0.8" />
        </g>
        <path d="M0 80 L 12 80 L 11 92 L 1 92 Z" fill="url(#kathak-mus-wood)" />
        <ellipse cx="6" cy="80" rx="6" ry="2.1" fill={P.ivory} />
        <ellipse cx="6" cy="80" rx="2.2" ry="0.8" fill={P.indigo} />
        <path d="M13 83 C 12 88, 14 92, 21 92 C 28 92, 30 88, 29 83 Z" fill="url(#kathak-mus-brass)" />
        <ellipse cx="21" cy="83" rx="8" ry="2.6" fill={P.ivory} />
        <ellipse cx="20" cy="83" rx="2.8" ry="1" fill={P.indigo} />
        {playing ? (
          <>
            <ellipse className="kathak-pulse" cx="6" cy="80" rx="6" ry="2.1" fill="none" stroke={P.lampGold} strokeWidth="1.1" />
            <ellipse className="kathak-pulse" style={{ animationDelay: `${BEAT_S / 2}s` }} cx="21" cy="83" rx="8" ry="2.6" fill="none" stroke={P.lampGold} strokeWidth="1.1" />
          </>
        ) : null}
      </g>
    </svg>
  );
}

/** A row of small warm stage lights along the front edge, glowing upwards. */
function Footlights(): React.ReactElement {
  const n = 17;
  return (
    <div className="absolute" style={{ left: 0, right: 0, bottom: 54, height: 8 }} aria-hidden="true">
      <div style={{
        position: 'absolute', inset: 0,
        background: 'linear-gradient(180deg, #2a1012 0%, #120709 100%)',
        boxShadow: `0 -1px 0 ${A(P.lampGold, 0.85)}`,
      }} />
      {Array.from({ length: n }, (_, i) => (
        <div key={i} style={{ position: 'absolute', left: `${((i + 0.5) / n) * 100}%`, top: 0, width: 0, height: 0 }}>
          <div style={{
            position: 'absolute', left: -12, top: -26, width: 24, height: 28,
            background: `radial-gradient(ellipse 50% 100% at 50% 100%, ${A(P.lampGold, 0.42)} 0%, ${A(P.marigold, 0.12)} 50%, ${A(P.marigold, 0)} 100%)`,
          }} />
          <div style={{
            position: 'absolute', left: -4, top: 1.5, width: 8, height: 4, borderRadius: '50%',
            background: `radial-gradient(circle at 50% 30%, ${P.ivory} 0%, ${P.lampGold} 60%, ${P.marigold} 100%)`,
            boxShadow: `0 -2px 6px ${A(P.lampGold, 0.9)}`,
          }} />
        </div>
      ))}
    </div>
  );
}

/** A newly lit lamp sends a soft glow across the stage floor. */
function LampFloorGlow({ lampsLit }: { lampsLit: number }): React.ReactElement | null {
  if (lampsLit <= 0 || lampsLit > LAMPS) return null;
  const dx = 17 + (lampsLit - 1) * 29.8 - 91.5;
  return (
    <div
      key={lampsLit}
      className="kathak-floor-glow absolute"
      style={{
        left: `calc(50% + ${dx.toFixed(1)}px - 110px)`, bottom: 56, width: 220, height: 80,
        background: `radial-gradient(ellipse 50% 100% at 50% 100%, ${A(P.lampGold, 0.38)} 0%, ${A(P.marigold, 0.12)} 45%, ${A(P.marigold, 0)} 72%)`,
      }}
      aria-hidden="true"
    />
  );
}

interface Seat { x: number; glint: 'none' | 'saree' | 'phone'; tone: string }
interface HallRow { base: number; r: number; fill: string; rim: number; seats: Seat[] }

const GLINT_TONES = [P.lampGold, P.rose, P.teal, P.marigold];

function hallRow(n: number, base: number, r: number, fill: string, rim: number, salt: number): HallRow {
  const step = 375 / n;
  const seats: Seat[] = Array.from({ length: n + 1 }, (_, i) => {
    const s = seed(i * 7 + salt);
    return {
      x: (i + (salt % 2 ? 0.5 : 0)) * step + (s - 0.5) * step * 0.35,
      glint: s > 0.9 ? 'phone' : s < 0.16 ? 'saree' : 'none',
      tone: GLINT_TONES[Math.floor(seed(i + salt * 3) * GLINT_TONES.length)],
    };
  });
  return { base, r, fill, rim, seats };
}

/** Front row (nearest the stage, lit faintly) to back row (nearest the camera, almost black). */
const HALL: readonly HallRow[] = [
  hallRow(22, 27, 4.4, '#272b52', 0.5, 11),
  hallRow(18, 40, 5.4, '#151731', 0.2, 23),
  hallRow(14, 54, 6.6, '#0a0b18', 0.08, 37),
];

type Clapping = 'none' | 'ripple' | 'applause' | 'ovation';

/** The full hall: three rows of head-and-shoulder silhouettes across the whole bottom band. */
function FullHall({ clapping, clapKey, standing, houseLit }: {
  clapping: Clapping; clapKey: number; standing: boolean; houseLit: boolean;
}): React.ReactElement {
  const claps = clapping === 'ripple' ? 4 : clapping === 'applause' ? 12 : 'infinite';
  return (
    <svg
      className="absolute"
      style={{ left: 0, bottom: 0, width: '100%', height: 54, overflow: 'visible' }}
      viewBox="0 0 375 54"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="kathak-hall-dark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={P.indigo} stopOpacity="0" />
          <stop offset="0.35" stopColor={P.indigo} stopOpacity="0.7" />
          <stop offset="1" stopColor="#07080f" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <rect x="-200" y="-4" width="775" height="70" fill="url(#kathak-hall-dark)" />
      {HALL.map((row, ri) => {
        const r = row.r;
        // The back row rises first for the ovation.
        const riseDelay = (HALL.length - 1 - ri) * 350;
        return (
          <g
            key={ri}
            style={{
              transform: standing ? `translateY(${-(5 + ri * 1.5)}px)` : 'translateY(0)',
              transition: `transform 700ms ease-out ${riseDelay}ms`,
            }}
          >
            {row.seats.map((s, si) => {
              const headY = row.base - 1.5 * r - 0.85 * r;
              const shoulders = `M ${(s.x - 1.9 * r).toFixed(1)} ${row.base + 18} L ${(s.x - 1.9 * r).toFixed(1)} ${row.base + 1}`
                + ` Q ${(s.x - 1.8 * r).toFixed(1)} ${(row.base - 1.5 * r).toFixed(1)} ${s.x.toFixed(1)} ${(row.base - 1.55 * r).toFixed(1)}`
                + ` Q ${(s.x + 1.8 * r).toFixed(1)} ${(row.base - 1.5 * r).toFixed(1)} ${(s.x + 1.9 * r).toFixed(1)} ${row.base + 1}`
                + ` L ${(s.x + 1.9 * r).toFixed(1)} ${row.base + 18} Z`;
              const delay = (s.x / 375) * 0.7 + ri * 0.12;
              return (
                <g key={si} className="kathak-hall-sway" style={{ animationDelay: `${(seed(si + ri * 50) * 5).toFixed(2)}s` }}>
                  <path d={shoulders} fill={row.fill} />
                  <circle cx={s.x} cy={headY} r={r} fill={row.fill} />
                  {/* The stage light catching the top of the head and shoulders. */}
                  <g style={{ opacity: row.rim * (houseLit ? 1.5 : 1), transition: 'opacity 1500ms ease' }}>
                    <path d={`M ${(s.x - 0.8 * r).toFixed(1)} ${(headY - 0.55 * r).toFixed(1)} A ${r} ${r} 0 0 1 ${(s.x + 0.8 * r).toFixed(1)} ${(headY - 0.55 * r).toFixed(1)}`}
                      fill="none" stroke={P.sandstone} strokeWidth="0.8" />
                    <path d={`M ${(s.x - 1.5 * r).toFixed(1)} ${(row.base - 0.9 * r).toFixed(1)} Q ${s.x.toFixed(1)} ${(row.base - 1.75 * r).toFixed(1)} ${(s.x + 1.5 * r).toFixed(1)} ${(row.base - 0.9 * r).toFixed(1)}`}
                      fill="none" stroke={P.sandstone} strokeWidth="0.6" />
                  </g>
                  {s.glint === 'saree' ? (
                    <path d={`M ${(s.x - 1.6 * r).toFixed(1)} ${(row.base - 0.3 * r).toFixed(1)} Q ${s.x.toFixed(1)} ${(row.base - 1.1 * r).toFixed(1)} ${(s.x + 0.4 * r).toFixed(1)} ${(row.base + 0.6 * r).toFixed(1)}`}
                      fill="none" stroke={s.tone} strokeWidth="0.9" opacity={ri === 0 ? 0.7 : 0.4} />
                  ) : null}
                  {s.glint === 'phone' && clapping === 'none' ? (
                    <rect x={s.x + 0.6 * r} y={row.base - 0.6 * r} width={0.7 * r} height={1.1 * r} rx="0.4" fill="#a9d8ff" opacity={ri === 0 ? 0.55 : 0.35} />
                  ) : null}
                  {clapping !== 'none' ? (
                    <g key={`hands-${clapKey}`} className="kathak-hall-hands" style={{ animationDelay: `${delay.toFixed(2)}s` }}>
                      <g className="kathak-hall-clap" style={{ animationDelay: `${delay.toFixed(2)}s`, animationIterationCount: claps }}>
                        <circle cx={s.x - 0.55 * r} cy={row.base - 1.15 * r} r={0.42 * r} fill={P.sandstone} opacity={ri === 0 ? 0.7 : 0.4} />
                        <circle cx={s.x + 0.55 * r} cy={row.base - 1.15 * r} r={0.42 * r} fill={P.sandstone} opacity={ri === 0 ? 0.7 : 0.4} />
                      </g>
                    </g>
                  ) : null}
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

/** A few petals of the shower that settle on the stage edge and stay. */
const SETTLED = Array.from({ length: 9 }, (_, i) => ({
  left: `${(8 + seed(i + 700) * 84).toFixed(1)}%`,
  delay: (0.4 + seed(i + 710) * 1.2).toFixed(2),
  spin: `${Math.round((seed(i + 720) - 0.5) * 300)}deg`,
  rose: i % 2 === 0,
  size: 7 + Math.round(seed(i + 730) * 3),
}));

function SettledPetals({ showerKey }: { showerKey: number }): React.ReactElement | null {
  if (showerKey <= 0) return null;
  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
      {SETTLED.map((p, i) => (
        <div
          key={i}
          className="kathak-settle"
          style={{ left: p.left, bottom: 59, animationDelay: `${p.delay}s`, ['--kathak-spin' as string]: p.spin } as React.CSSProperties}
        >
          <svg width={p.size} height={p.size * 0.6} viewBox="0 0 12 7">
            <ellipse cx="6" cy="3.5" rx="5.5" ry="3" fill={p.rose ? P.rose : P.marigold} opacity="0.9" />
            {p.rose ? null : <ellipse cx="6" cy="3.5" rx="3" ry="1.6" fill={P.lampGold} />}
          </svg>
        </div>
      ))}
    </div>
  );
}

/** How long the ripple of applause for the first lamp lasts. */
const RIPPLE_MS = 2500;

function StageNight(props: KathakStageProps): React.ReactElement {
  const [curtainUp, setCurtainUp] = useState(false);
  const [warm, setWarm] = useState(false);
  const [ripple, setRipple] = useState(0);
  const [rippling, setRippling] = useState(false);
  useEffect(() => {
    if (props.beat === 'lesson-begins') setCurtainUp(true);
    if (props.beat === 'halfway') setWarm(true);
    if (props.beat === 'first-stillness') setRipple(k => k + 1);
  }, [props.beat]);
  useEffect(() => {
    if (ripple <= 0) return;
    setRippling(true);
    const id = setTimeout(() => setRippling(false), RIPPLE_MS);
    return () => clearTimeout(id);
  }, [ripple]);
  // The curtain stays up for anything after the opening beat, even if the stage mounted late.
  const open = curtainUp || props.lampsLit > 0 || props.applauseKey > 0 || (props.beat != null && props.beat !== 'lesson-begins');
  const ovation = props.applauseKey > 0 && props.lampsLit >= LAMPS;
  const clapping: Clapping = ovation ? 'ovation' : props.applauseKey > 0 ? 'applause' : rippling ? 'ripple' : 'none';
  return (
    <>
      <Spotlight open={open} warm={warm} />
      <StageCurtains open={open} />
      {/* In front of the curtain's edge, so the silhouette reads as stepping out of the wing. */}
      <TeacherInWings show={props.beat === 'from-the-wings'} />
      <Proscenium />
      <StageMusicians playing={props.tablaPlaying} />
      <LampFloorGlow lampsLit={props.lampsLit} />
      <LampRow lampsLit={props.lampsLit} bottom={53} diyaScale={0.82} plank={false} />
      <Footlights />
      <FullHall clapping={clapping} clapKey={props.applauseKey * 100 + ripple} standing={ovation} houseLit={!open} />
      <SettledPetals showerKey={props.showerKey} />
    </>
  );
}

// ---------------------------------------------------------------------------
// The stage
// ---------------------------------------------------------------------------

function Classroom(props: KathakStageProps): React.ReactElement {
  return (
    <>
      <MorningLight />
      <LatticeArch />
      <Toran />
      <Classmates applauseKey={props.applauseKey} />
      <TeacherAndTabla playing={props.tablaPlaying} reactionKey={props.reactionKey} />
      <FloorLine />
      <LampRow lampsLit={props.lampsLit} />
    </>
  );
}

export default function KathakStage(props: KathakStageProps): React.ReactElement {
  const { shown, leaving, key } = useCaption(props.caption);
  const stage = props.scene === 'stage';
  const scene = props.scene === 'rehearsal' ? <Rehearsal {...props} />
    : stage ? <StageNight {...props} /> : <Classroom {...props} />;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" data-kathak-scene={props.scene} aria-hidden={shown ? undefined : true}>
      <style>{STYLES}</style>
      <div style={{ position: 'absolute', inset: 0, opacity: props.dizzy ? 0.5 : 1, transition: 'opacity 600ms ease' }}>
        {scene}
      </div>
      {shown ? <CaptionCard key={key} caption={shown} leaving={leaving} /> : null}
      {stage
        ? <FlowerShower showerKey={props.showerKey} petals={STAGE_PETALS} ms={4000} />
        : <FlowerShower showerKey={props.showerKey} />}
    </div>
  );
}
