'use client';

/**
 * ShikaraLevelGate — the lock in front of a gated Shikara on Dal Lake level.
 * The Open Lake opens only when this device holds a clean Quiet Canals record
 * (all eighteen strokes made, the boat never rocked), and the Floating Market
 * only after a clean Open Lake; outside production `?unlock=1` opens either
 * for testing. While locked the shell is not mounted, so no camera is
 * requested.
 *
 * The lock screen is the mouth of the canal at sunrise: two carved walnut
 * posts stand in the water with a chain slung between them, a papier-mâché
 * tag padlocked to it, swinging; beyond, the open lake under a wind-swept
 * morning sky, Char Chinari far out on the water. A lacquered card says what
 * opens it. For the Floating Market it is the same canal mouth in the blue
 * hour before sunrise: lanterns hung on the posts, the market's lamps out on
 * the dark water, and the snow on the hills catching the first pink light.
 */
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { IsotropyFlowShell } from '@/components/games/isotropy-flow/isotropy-flow-shell';
import type { GameConfig } from '@/config/games/types';
import { hasShikaraCleanRun, resolveShikaraLock, shikaraLockCopy } from '@/lib/shikara/shikara-lock';
import {
  CANOPY_RED, CARVED_GOLD, CREAM, FRINGE_GOLD, INK, PAPIER_TEAL, PAPIER_TEAL_DEEP, STEADY_GOLD, WALNUT, WALNUT_DEEP, WALNUT_LIGHT, shikaraRgba,
} from '@/lib/shikara/shikara-palette';
import { CHINAR_LEAF } from './shikara-backdrop';
import { SHIKARA_NASTALIQ, SHIKARA_SERIF } from './shikara-fonts';

const CSS = `
.sg-lock { position: relative; min-height: 100dvh; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end;
  background: linear-gradient(180deg, #2C6BA6 0%, #6FA8D6 26%, #CFE6F0 44%, #5C98B6 52%, #1E5A73 74%, #0B2D3A 100%); }
.sg-hero { position: absolute; left: 0; top: 0; width: 100%; height: 62vh; }
.sg-tag { transform-box: view-box; transform-origin: 200px 150px; animation: sg-swing 4.4s ease-in-out infinite; }
.sg-cloud { animation: sg-cloud 26s ease-in-out infinite; }
.sg-crest { animation: sg-crest 4.2s linear infinite; }
.sg-glint { animation: sg-glint 2s ease-in-out infinite; }
.sg-leaf { position: absolute; width: 18px; height: 18px; animation: sg-leaf linear infinite; pointer-events: none; }
.sg-card { position: relative; margin: 0 16px; padding: 22px 22px 20px; border-radius: 16px;
  background: radial-gradient(140% 120% at 15% 0%, rgba(255, 255, 255, 0.14), rgba(255, 255, 255, 0) 50%), linear-gradient(175deg, ${PAPIER_TEAL} 0%, ${PAPIER_TEAL_DEEP} 100%);
  box-shadow: 0 0 0 1.5px ${FRINGE_GOLD}, 0 0 0 5px ${PAPIER_TEAL_DEEP}, 0 0 0 6px rgba(240, 194, 90, 0.5), 0 26px 52px rgba(2, 8, 16, 0.6); }
.sg-btn { width: 100%; border-radius: 999px; padding: 15px 20px; font: 800 15px/1 var(--font-inter), Inter, system-ui, sans-serif; letter-spacing: 0.02em; cursor: pointer; }
@keyframes sg-swing { 0%, 100% { transform: rotate(-5deg); } 50% { transform: rotate(5deg); } }
@keyframes sg-cloud { 0%, 100% { transform: translateX(3%); } 50% { transform: translateX(-3%); } }
@keyframes sg-crest { from { transform: translateX(0); } to { transform: translateX(-40px); } }
@keyframes sg-glint { 0%, 100% { opacity: 0.1; } 50% { opacity: 0.9; } }
@keyframes sg-leaf { 0% { transform: translate(0, 0) rotate(0deg); opacity: 0; } 10% { opacity: 1; } 90% { opacity: 1; } 100% { transform: translate(-115vw, 14vh) rotate(-540deg); opacity: 0; } }
.sg-lock[data-level="3"] { background: linear-gradient(180deg, #0E1330 0%, #26306A 22%, #9A7896 38%, #E7A08A 44%, #3A4472 50%, #1A2448 70%, #0A1028 100%); }
.sg-flicker { animation: sg-flicker 2.2s ease-in-out infinite; }
.sg-twinkle { animation: sg-twinkle 3.2s ease-in-out infinite; }
@keyframes sg-flicker { 0%, 100% { opacity: 0.82; } 25% { opacity: 1; } 50% { opacity: 0.76; } 75% { opacity: 0.95; } }
@keyframes sg-twinkle { 0%, 100% { opacity: 0.35; } 50% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .sg-tag, .sg-cloud, .sg-crest, .sg-glint, .sg-leaf, .sg-flicker, .sg-twinkle { animation: none; } .sg-leaf { display: none; } }
@media (min-aspect-ratio: 1/1) { .sg-card { max-width: 560px; margin: 0 auto; } .sg-hero { height: 70vh; } }
`;

/** The canal's mouth: the posts and the chain, the padlocked tag, and the open lake beyond. */
function Hero({ level }: { level: number }) {
  const caps = Array.from({ length: 22 }, (_, i) => {
    const v = Math.sin((i + 1) * 12.9898) * 43758.5453;
    const f = v - Math.floor(v);
    const w = Math.sin((i + 3) * 78.233) * 43758.5453;
    const g = w - Math.floor(w);
    return { x: f * 420, y: 166 + g * 120, w: 4 + g * 10 };
  });
  const post = (x: number, key: string) => (
    <g key={key}>
      <ellipse cx={x} cy={276} rx={22} ry={4} fill="rgba(4, 20, 28, 0.55)" />
      <rect x={x - 9} y={92} width={18} height={186} fill="url(#sg-post)" />
      {[110, 150, 214].map(y => (
        <g key={y}>
          <ellipse cx={x} cy={y} rx={11.5} ry={3.4} fill={WALNUT_DEEP} />
          <ellipse cx={x} cy={y - 1} rx={9.5} ry={1.6} fill={CARVED_GOLD} opacity={0.7} />
        </g>
      ))}
      <path d={`M${x - 11} 92 L ${x + 11} 92 L ${x + 6} 80 L ${x} 70 L ${x - 6} 80 Z`} fill={WALNUT_LIGHT} />
      <circle cx={x} cy={68} r={4.2} fill="#E9C46A" stroke="#8A6420" strokeWidth={0.8} />
      <ellipse cx={x} cy={278} rx={26} ry={4.6} fill="none" stroke="rgba(230, 246, 250, 0.55)" strokeWidth={1.2} />
    </g>
  );
  return (
    <svg className="sg-hero" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <radialGradient id="sg-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFFBEA" stopOpacity={0.95} />
          <stop offset="0.2" stopColor="#FFF0C2" stopOpacity={0.5} />
          <stop offset="1" stopColor="#FFE6B0" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="sg-cloud" cx="0.42" cy="0.32" r="0.7">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#D8E2EE" />
        </radialGradient>
        <linearGradient id="sg-post" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={WALNUT_DEEP} />
          <stop offset="0.45" stopColor="#A87346" />
          <stop offset="1" stopColor={WALNUT_DEEP} />
        </linearGradient>
        <linearGradient id="sg-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8FC2D8" />
          <stop offset="0.4" stopColor="#3C7E9E" />
          <stop offset="1" stopColor="#0E3A4E" />
        </linearGradient>
      </defs>
      <circle cx={128} cy={62} r={120} fill="url(#sg-sun)" />
      <circle cx={128} cy={62} r={12} fill="#FFFDF2" />
      <g className="sg-cloud">
        {[[226, 66, 20], [248, 56, 25], [272, 62, 20], [290, 72, 14], [206, 76, 14], [254, 78, 17]].map(([x, y, r], i) => (
          <g key={i}>
            <circle cx={x + 2} cy={y + 4} r={r} fill="#A9B6CB" opacity={0.8} />
            <circle cx={x} cy={y} r={r * 0.95} fill="url(#sg-cloud)" />
          </g>
        ))}
      </g>
      {/* The snow range and the hills. */}
      <path d="M-10 160 L 30 128 L 52 140 L 90 110 L 122 136 L 160 116 L 196 140 L 236 112 L 270 134 L 312 108 L 350 132 L 410 118 L 410 162 Z" fill="#B7C9DC" />
      <path d="M78 116 L 90 110 L 100 118 L 94 117 L 90 121 Z M224 118 L 236 112 L 246 120 Z M300 114 L 312 108 L 322 116 Z" fill="#FFFFFF" />
      <path d="M-10 164 C 40 146, 90 150, 140 156 C 200 142, 260 148, 310 152 C 350 144, 390 148, 410 152 L 410 166 L -10 166 Z" fill="#4F7E72" />
      {/* Char Chinari, far out on the open water. */}
      <ellipse cx={172} cy={165} rx={26} ry={2.6} fill="#4F5B3A" />
      {[156, 166, 177, 188].map((x, i) => (
        <g key={x}>
          <rect x={x - 0.7} y={152} width={1.4} height={12} fill="#3A2E24" />
          <circle cx={x} cy={150 - (i % 2) * 2} r={6} fill="#2F5A33" />
          <circle cx={x - 2} cy={148 - (i % 2) * 2} r={3} fill="#7FA453" opacity={0.7} />
        </g>
      ))}
      {/* The open water, choppy, glittering. */}
      <rect x={0} y={166} width={400} height={134} fill="url(#sg-water)" />
      <g className="sg-crest">
        {[180, 198, 220, 246, 276].map((y, i) => (
          <path key={y} d={Array.from({ length: 14 }, (_, j) => `${j === 0 ? 'M' : ''}${-20 + j * 40} ${y} q 10 ${-3 - i} 20 -1 q 10 ${2 + i * 0.6} 20 1`).join(' ')}
            stroke="#E9F7FA" strokeOpacity={0.25 + i * 0.08} strokeWidth={1 + i * 0.35} fill="none" />
        ))}
      </g>
      {caps.map((c, i) => (
        <path key={i} className="sg-glint" style={{ animationDelay: `${-(i % 7) * 0.3}s` }} d={`M${c.x - c.w} ${c.y} q ${c.w} ${-c.w * 0.4} ${c.w * 2} 0`}
          stroke="#FFFFFF" strokeWidth={1.1} fill="none" strokeLinecap="round" />
      ))}
      {/* The posts and the chain slung between them. */}
      {post(112, 'a')}
      {post(288, 'b')}
      <path d="M116 120 C 150 166, 250 166, 284 120" stroke="#2A2622" strokeWidth={5.5} fill="none" strokeDasharray="7 3" strokeLinecap="round" />
      <path d="M116 120 C 150 166, 250 166, 284 120" stroke="#8C8478" strokeWidth={2} fill="none" strokeDasharray="7 3" strokeLinecap="round" />
      {/* The padlocked tag, papier-mâché lacquer with a gold rim. */}
      <g className="sg-tag">
        <path d="M194 153 L 190 168 M 206 153 L 210 168" stroke="#8C8478" strokeWidth={1.6} />
        <rect x={168} y={166} width={64} height={80} rx={10} fill={PAPIER_TEAL_DEEP} />
        <rect x={171} y={169} width={58} height={74} rx={8} fill={PAPIER_TEAL} stroke={FRINGE_GOLD} strokeWidth={1.6} />
        {[0, 72, 144, 216, 288].map(a => <ellipse key={a} cx={200} cy={180} rx={2.2} ry={4.4} transform={`rotate(${a} 200 184)`} fill="#F28C9E" />)}
        <circle cx={200} cy={184} r={2} fill={FRINGE_GOLD} />
        <path d="M191 205 L 191 198 C 191 190, 209 190, 209 198 L 209 205" stroke={STEADY_GOLD} strokeWidth={4} fill="none" strokeLinecap="round" />
        <rect x={185} y={204} width={30} height={23} rx={4} fill={STEADY_GOLD} />
        <circle cx={200} cy={214} r={3} fill={INK} />
        <path d="M200 215 L 200 221" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
        <text x={200} y={238} textAnchor="middle" style={{ font: '800 7.5px var(--font-inter), Inter, sans-serif', letterSpacing: '0.18em' }} fill={CREAM}>LEVEL {level}</text>
      </g>
    </svg>
  );
}

/** The Floating Market's canal mouth in the blue hour: lanterns on the posts, the market's lamps beyond. */
function MarketHero({ level }: { level: number }) {
  const lamps = Array.from({ length: 16 }, (_, i) => {
    const v = Math.sin((i + 1) * 12.9898) * 43758.5453;
    const f = v - Math.floor(v);
    const w = Math.sin((i + 5) * 78.233) * 43758.5453;
    const g = w - Math.floor(w);
    return { x: 10 + f * 380, y: 170 + g * 26, s: 0.7 + g * 0.6 };
  });
  const stars = Array.from({ length: 18 }, (_, i) => {
    const v = Math.sin((i + 2) * 91.7) * 43758.5453;
    const f = v - Math.floor(v);
    const w = Math.sin((i + 9) * 31.3) * 43758.5453;
    return { x: f * 400, y: (w - Math.floor(w)) * 90, r: 0.5 + f * 0.8 };
  });
  const post = (x: number, key: string) => (
    <g key={key}>
      <ellipse cx={x} cy={276} rx={22} ry={4} fill="rgba(4, 8, 24, 0.6)" />
      <rect x={x - 9} y={92} width={18} height={186} fill="url(#sgm-post)" />
      {[110, 150, 214].map(y => (
        <g key={y}>
          <ellipse cx={x} cy={y} rx={11.5} ry={3.4} fill={WALNUT_DEEP} />
          <ellipse cx={x} cy={y - 1} rx={9.5} ry={1.6} fill={CARVED_GOLD} opacity={0.55} />
        </g>
      ))}
      <path d={`M${x - 11} 92 L ${x + 11} 92 L ${x + 6} 80 L ${x} 70 L ${x - 6} 80 Z`} fill={WALNUT_LIGHT} />
      <circle cx={x} cy={68} r={4.2} fill="#E9C46A" stroke="#8A6420" strokeWidth={0.8} />
      {/* A hurricane lantern hung from the post, and its light on the water. */}
      <circle className="sg-flicker" cx={x + (x < 200 ? -18 : 18)} cy={112} r={34} fill="url(#sgm-halo)" />
      <path d={`M${x} 98 L ${x + (x < 200 ? -18 : 18)} 98 L ${x + (x < 200 ? -18 : 18)} 104`} stroke="#2E2620" strokeWidth={1.6} fill="none" />
      <g transform={`translate(${x + (x < 200 ? -18 : 18)} 112)`}>
        <path d="M-4.4 -8.4 L 4.4 -8.4 L 3.2 -10.4 L -3.2 -10.4 Z" fill="#7A6040" />
        <path d="M-4.6 6.4 L 4.6 6.4 L 3.6 9 L -3.6 9 Z" fill="#7A6040" />
        <ellipse cx={0} cy={-1} rx={4.2} ry={7.2} fill="url(#sgm-glass)" />
        <path d="M0 -4.6 C 2 -1.6, 1.8 2, 0 2.6 C -1.8 2, -2 -1.6, 0 -4.6 Z" fill="#FFFBE8" />
      </g>
      {[0, 1, 2, 3].map(j => (
        <rect key={j} className="sg-flicker" x={x + (x < 200 ? -18 : 18) - (5 - j)} y={282 + j * 6} width={(5 - j) * 2} height={1.8} rx={0.9} fill="#FFC46B" opacity={0.6 - j * 0.12} />
      ))}
      <ellipse cx={x} cy={278} rx={26} ry={4.6} fill="none" stroke="rgba(255, 196, 107, 0.35)" strokeWidth={1.2} />
    </g>
  );
  return (
    <svg className="sg-hero" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <radialGradient id="sgm-dawn" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFC98E" stopOpacity={0.6} />
          <stop offset="0.4" stopColor="#E99A8E" stopOpacity={0.22} />
          <stop offset="1" stopColor="#B07A9E" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="sgm-halo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFE2A0" stopOpacity={0.7} />
          <stop offset="0.3" stopColor="#FFB45A" stopOpacity={0.25} />
          <stop offset="1" stopColor="#F28A3A" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="sgm-dot" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFE8B0" stopOpacity={0.95} />
          <stop offset="0.4" stopColor="#FFB45A" stopOpacity={0.35} />
          <stop offset="1" stopColor="#FFB45A" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="sgm-glass" cx="0.5" cy="0.55" r="0.55">
          <stop offset="0" stopColor="#FFF4C8" />
          <stop offset="0.45" stopColor="#FFC45A" />
          <stop offset="1" stopColor="#E0782A" />
        </radialGradient>
        <linearGradient id="sgm-post" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1C100C" />
          <stop offset="0.45" stopColor="#6E4A30" />
          <stop offset="1" stopColor="#1C100C" />
        </linearGradient>
        <linearGradient id="sgm-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5E5C8C" />
          <stop offset="0.35" stopColor="#2C3866" />
          <stop offset="1" stopColor="#0A1028" />
        </linearGradient>
      </defs>
      {stars.map((st, i) => <circle key={i} className="sg-twinkle" style={{ animationDelay: `${-i * 0.37}s` }} cx={st.x} cy={st.y} r={st.r} fill="#F4F0FF" />)}
      <path d="M 62 34 A 7 7 0 1 0 62 48 A 5.6 5.6 0 1 1 62 34 Z" fill="#FBF3DA" opacity={0.9} />
      <circle cx={290} cy={166} r={170} fill="url(#sgm-dawn)" />
      {/* The snow range catching the first pink light, the dark hills, the old city on the shore. */}
      <path d="M-10 160 L 30 128 L 52 140 L 90 110 L 122 136 L 160 116 L 196 140 L 236 112 L 270 134 L 312 108 L 350 132 L 410 118 L 410 162 Z" fill="#5E5C8A" />
      <path d="M78 116 L 90 110 L 100 118 L 94 117 L 90 121 Z M224 118 L 236 112 L 246 120 Z M300 114 L 312 108 L 322 116 Z" fill="#F6C9CF" />
      <path d="M-10 164 C 40 146, 90 150, 140 156 C 200 142, 260 148, 310 152 C 350 144, 390 148, 410 152 L 410 166 L -10 166 Z" fill="#232850" />
      {[[20, 12], [44, 9], [150, 11], [176, 13], [232, 10], [330, 12], [356, 9]].map(([hx, hh], i) => (
        <g key={i}>
          <rect x={hx} y={166 - hh} width={14} height={hh} fill="#1A1E3A" />
          <path d={`M${hx - 1} ${166 - hh} L ${hx + 7} ${166 - hh - 6} L ${hx + 15} ${166 - hh} Z`} fill="#20244A" />
          {i % 2 === 0 && <rect x={hx + 5} y={166 - hh * 0.6} width={2} height={2.4} fill="#FFC46B" />}
        </g>
      ))}
      {/* The water before sunrise, and the market's lamps out on it. */}
      <rect x={0} y={166} width={400} height={134} fill="url(#sgm-water)" />
      <ellipse cx={290} cy={172} rx={110} ry={6} fill="#FFC08E" opacity={0.3} />
      {lamps.map((l, i) => (
        <g key={i} className="sg-twinkle" style={{ animationDelay: `${-(i % 6) * 0.5}s` }}>
          <path d={`M${l.x - 12 * l.s} ${l.y} C ${l.x - 6 * l.s} ${l.y + 2.4 * l.s}, ${l.x + 6 * l.s} ${l.y + 2.4 * l.s}, ${l.x + 12 * l.s} ${l.y - 1.6 * l.s} L ${l.x + 11 * l.s} ${l.y + 0.6 * l.s} C ${l.x + 5 * l.s} ${l.y + 3 * l.s}, ${l.x - 5 * l.s} ${l.y + 3 * l.s}, ${l.x - 11 * l.s} ${l.y + 1 * l.s} Z`} fill="#0E0A16" />
          <circle cx={l.x + 6 * l.s} cy={l.y - 6 * l.s} r={6 * l.s} fill="url(#sgm-dot)" />
          <rect x={l.x + 5.4 * l.s} y={l.y + 2.6 * l.s} width={1.2 * l.s} height={6 * l.s} fill="#FFC46B" opacity={0.45} />
        </g>
      ))}
      {/* The posts and the chain slung between them. */}
      {post(112, 'a')}
      {post(288, 'b')}
      <path d="M116 120 C 150 166, 250 166, 284 120" stroke="#141018" strokeWidth={5.5} fill="none" strokeDasharray="7 3" strokeLinecap="round" />
      <path d="M116 120 C 150 166, 250 166, 284 120" stroke="#6E665E" strokeWidth={2} fill="none" strokeDasharray="7 3" strokeLinecap="round" />
      {/* The padlocked tag, papier-mâché lacquer with a gold rim, lit by the lanterns. */}
      <g className="sg-tag">
        <path d="M194 153 L 190 168 M 206 153 L 210 168" stroke="#6E665E" strokeWidth={1.6} />
        <rect x={168} y={166} width={64} height={80} rx={10} fill={PAPIER_TEAL_DEEP} />
        <rect x={171} y={169} width={58} height={74} rx={8} fill={PAPIER_TEAL} stroke={FRINGE_GOLD} strokeWidth={1.6} />
        {[0, 72, 144, 216, 288].map(a => <ellipse key={a} cx={200} cy={180} rx={2.2} ry={4.4} transform={`rotate(${a} 200 184)`} fill="#F7A41D" />)}
        <circle cx={200} cy={184} r={2} fill={FRINGE_GOLD} />
        <path d="M191 205 L 191 198 C 191 190, 209 190, 209 198 L 209 205" stroke={STEADY_GOLD} strokeWidth={4} fill="none" strokeLinecap="round" />
        <rect x={185} y={204} width={30} height={23} rx={4} fill={STEADY_GOLD} />
        <circle cx={200} cy={214} r={3} fill={INK} />
        <path d="M200 215 L 200 221" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
        <text x={200} y={238} textAnchor="middle" style={{ font: '800 7.5px var(--font-inter), Inter, sans-serif', letterSpacing: '0.18em' }} fill={CREAM}>LEVEL {level}</text>
      </g>
    </svg>
  );
}

export interface ShikaraLevelGateProps {
  config: GameConfig;
}

export function ShikaraLevelGate({ config }: ShikaraLevelGateProps) {
  const router = useRouter();
  const [state, setState] = useState<'checking' | 'open' | 'locked'>('checking');

  useEffect(() => {
    setState(resolveShikaraLock(
      config.id,
      hasShikaraCleanRun,
      new URLSearchParams(window.location.search).get('unlock'),
      process.env.NODE_ENV === 'production',
    ));
  }, [config.id]);

  if (state === 'checking') return <div className="min-h-screen" style={{ background: '#0B2D3A' }} />;
  if (state === 'open') return <IsotropyFlowShell key={config.id} config={config} />;

  const copy = shikaraLockCopy(config.id);
  return (
    <div className="sg-lock" data-testid="shikara-lock" data-level={copy.level}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {copy.level === 3 ? <MarketHero level={copy.level} /> : <Hero level={copy.level} />}
      {copy.level !== 3 && [0, 1, 2, 3].map(i => (
        <svg key={i} className="sg-leaf" viewBox="-11 -11 22 22" aria-hidden="true"
          style={{ right: -20, top: `${10 + i * 11}%`, animationDuration: `${8 + i * 2.5}s`, animationDelay: `${-i * 3.1}s` }}>
          <path d={CHINAR_LEAF} fill={i % 2 ? '#D98A2B' : '#6E9A44'} />
        </svg>
      ))}
      <div style={{ position: 'relative', paddingBottom: 'calc(24px + env(safe-area-inset-bottom))', paddingTop: '52vh' }}>
        <div className="sg-card">
          <p style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span style={{ fontFamily: `${SHIKARA_NASTALIQ}, serif`, fontSize: 20, color: FRINGE_GOLD, lineHeight: 1.4 }}>شکارا</span>
            <span style={{ font: '800 10.5px/1 var(--font-inter), Inter, sans-serif', letterSpacing: '0.2em', textTransform: 'uppercase', color: FRINGE_GOLD }}>
              {copy.eyebrow}
            </span>
          </p>
          <h1 style={{ fontFamily: `${SHIKARA_SERIF}, Georgia, serif`, fontSize: 'clamp(26px, 7.2vw, 34px)', fontWeight: 700, fontStyle: 'italic', lineHeight: 1.1, color: CREAM, marginTop: 8, textWrap: 'balance' }}>
            {copy.title}
          </h1>
          <p style={{ fontSize: 14.5, lineHeight: 1.5, color: 'rgba(255, 246, 229, 0.86)', marginTop: 10 }}>{copy.line}</p>
          <p style={{ fontSize: 12, lineHeight: 1.5, color: 'rgba(255, 246, 229, 0.62)', marginTop: 10 }}>{copy.safety}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 18 }}>
            <button type="button" className="sg-btn" onClick={() => router.push(copy.ctaHref)}
              style={{ background: STEADY_GOLD, color: INK, border: 'none', boxShadow: `0 3px 0 ${WALNUT}, 0 10px 22px ${shikaraRgba(STEADY_GOLD, 0.35)}` }}>
              {copy.cta}
            </button>
            <button type="button" className="sg-btn" onClick={() => router.push('/')}
              style={{ background: 'transparent', color: CREAM, border: `1.5px solid ${shikaraRgba(FRINGE_GOLD, 0.55)}` }}>
              {copy.back}
            </button>
          </div>
          <span aria-hidden="true" style={{ position: 'absolute', right: 18, top: 18, width: 34, height: 4, borderRadius: 2, background: CANOPY_RED, boxShadow: `0 6px 0 ${FRINGE_GOLD}` }} />
        </div>
      </div>
    </div>
  );
}

export default ShikaraLevelGate;
