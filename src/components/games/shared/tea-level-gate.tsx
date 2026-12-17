'use client';

/**
 * TeaLevelGate — the lock in front of a gated Tea Garden of Darjeeling
 * level. The Steep Terrace opens only when this device holds a clean Lower
 * Slope record (all ten plucks dropped in the basket, not one slip); outside
 * production `?unlock=1` opens it for testing. While locked the shell is not
 * mounted, so no camera is requested.
 *
 * The Steep Terrace's lock screen is the foot of the stone steps that climb
 * to it: a bamboo gate tied across them, an estate's tea label padlocked to
 * it and swinging; the steps zig-zag up between dry-stone walls and rows of
 * tea into the morning mist, prayer flags lifting over the slope, the snows
 * faint above the cloud. The Ridge's is the narrow path along the top of the
 * garden: the same gate across it, the path running on between the last
 * bushes to the knoll with its chorten and cedars, a sea of cloud on both
 * sides, a griffon wheeling below, the snows faint behind. A label card,
 * printed like the old estate's, says what opens it. The Ridge opens only
 * after a clean Steep Terrace.
 */
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { IsotropyFlowShell } from '@/components/games/isotropy-flow/isotropy-flow-shell';
import type { GameConfig } from '@/config/games/types';
import { hasTeaCleanRun, resolveTeaLock, teaLockCopy } from '@/lib/tea-garden/tea-lock';
import {
  CREAM, FLAG_BLUE, FLAG_GREEN, FLAG_RED, FLAG_WHITE, FLAG_YELLOW, FOIL_GOLD, FOIL_LIGHT, INK, LABEL_GREEN, LABEL_GREEN_DEEP, LEAF_GOLD, TERRACOTTA, teaRgba,
} from '@/lib/tea-garden/tea-palette';
import { TEA_DEVANAGARI, TEA_SERIF } from './tea-fonts';

const CSS = `
.tgg-lock { position: relative; min-height: 100dvh; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end;
  background: linear-gradient(180deg, #5E95C6 0%, #A9CBE2 24%, #EEE6CF 40%, #9FBCA2 50%, #2C5E3E 72%, #0A2A1F 100%); }
.tgg-lock[data-level="3"] { background: linear-gradient(180deg, #2C6AA8 0%, #79AED6 22%, #F2E6CC 38%, #E4E8EE 48%, #B8C6D4 60%, #2A5440 78%, #0A2A1F 100%); }
.tgg-cloud { animation: tgg-mist ease-in-out infinite; }
.tgg-griffon { animation: tgg-glide 26s ease-in-out infinite; }
@keyframes tgg-glide { 0%, 100% { transform: translate(0, 0) rotate(0deg); } 30% { transform: translate(-26px, -6px) rotate(-4deg); } 60% { transform: translate(-48px, 2px) rotate(3deg); } }
.tgg-stream { transform-box: fill-box; transform-origin: 0% 50%; animation: tgg-stream ease-in-out infinite; }
@keyframes tgg-stream { 0%, 100% { transform: skewY(0deg) scaleX(1); } 30% { transform: skewY(-7deg) scaleX(0.93); } 65% { transform: skewY(5deg) scaleX(1.03); } }
.tgg-hero { position: absolute; left: 0; top: 0; width: 100%; height: 66vh; }
.tgg-tag { transform-box: view-box; transform-origin: 200px 176px; animation: tgg-swing 4.6s ease-in-out infinite; }
.tgg-flag { transform-box: fill-box; transform-origin: 50% 0%; animation: tgg-flag ease-in-out infinite; }
.tgg-mist { animation: tgg-mist ease-in-out infinite; }
.tgg-kite { animation: tgg-kite 24s linear infinite; transform-box: view-box; transform-origin: 300px 120px; }
.tgg-leaf { position: absolute; width: 16px; height: 16px; animation: tgg-leaf linear infinite; pointer-events: none; }
.tgg-card { position: relative; margin: 0 16px; padding: 22px 22px 20px; border-radius: 14px;
  background: radial-gradient(140% 120% at 15% 0%, rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0) 50%), linear-gradient(175deg, ${LABEL_GREEN} 0%, ${LABEL_GREEN_DEEP} 100%);
  box-shadow: 0 0 0 1.5px ${FOIL_GOLD}, 0 0 0 5px ${LABEL_GREEN_DEEP}, 0 0 0 6px rgba(217, 180, 90, 0.5), 0 26px 52px rgba(2, 12, 8, 0.6); }
.tgg-btn { width: 100%; border-radius: 999px; padding: 15px 20px; font: 800 15px/1 var(--font-inter), Inter, system-ui, sans-serif; letter-spacing: 0.02em; cursor: pointer; }
@keyframes tgg-swing { 0%, 100% { transform: rotate(-5deg); } 50% { transform: rotate(5deg); } }
@keyframes tgg-flag { 0%, 100% { transform: skewY(0deg) rotate(0deg); } 30% { transform: skewY(8deg) rotate(-6deg); } 65% { transform: skewY(-4deg) rotate(3deg); } }
@keyframes tgg-mist { 0%, 100% { transform: translateX(-5%); } 50% { transform: translateX(5%); } }
@keyframes tgg-kite { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes tgg-leaf { 0% { transform: translate(0, 0) rotate(0deg); opacity: 0; } 10% { opacity: 1; } 90% { opacity: 1; } 100% { transform: translate(-112vw, 18vh) rotate(-480deg); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .tgg-tag, .tgg-flag, .tgg-mist, .tgg-kite, .tgg-leaf, .tgg-cloud, .tgg-griffon, .tgg-stream { animation: none; } .tgg-leaf { display: none; } }
@media (min-aspect-ratio: 1/1) { .tgg-card { max-width: 560px; margin: 0 auto; } .tgg-hero { height: 72vh; } }
`;

const FLAGS = [FLAG_BLUE, FLAG_WHITE, FLAG_RED, FLAG_GREEN, FLAG_YELLOW];

function hash(i: number, salt: number): number {
  const v = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** The bamboo gate tied across the way up, and the estate's label padlocked to it, swinging. Needs `tgg-bamboo` in the defs. */
function Gate({ level }: { level: number }) {
  return (
    <g>
      {/* The bamboo gate. */}
      {[132, 268].map(x => (
        <g key={x}>
          <rect x={x - 5} y={150} width={10} height={140} rx={3} fill="url(#tgg-bamboo)" />
          {[176, 214, 252].map(y => <rect key={y} x={x - 5.6} y={y} width={11.2} height={2.4} rx={1} fill="#7A5A2A" />)}
          <ellipse cx={x} cy={150} rx={5} ry={2} fill="#C9A464" />
        </g>
      ))}
      {[170, 206].map(y => (
        <g key={y}>
          <rect x={128} y={y} width={144} height={7} rx={3.5} fill="url(#tgg-bamboo)" />
          <path d={`M128 ${y + 3.5} h 144`} stroke="rgba(90, 60, 20, 0.35)" strokeWidth={0.8} strokeDasharray="1 22" />
          {[134, 266].map(x => <path key={x} d={`M${x - 4} ${y - 1} l 8 9 M ${x + 4} ${y - 1} l -8 9`} stroke="#6E4E22" strokeWidth={1.4} />)}
        </g>
      ))}
      {/* The padlocked label: deep green, a gold rim, a sprig and a lock. */}
      <g className="tgg-tag">
        <path d="M194 176 L 190 190 M 206 176 L 210 190" stroke="#6E4E22" strokeWidth={1.6} />
        <rect x={166} y={188} width={68} height={84} rx={9} fill={LABEL_GREEN_DEEP} />
        <rect x={169} y={191} width={62} height={78} rx={7} fill={LABEL_GREEN} stroke={FOIL_GOLD} strokeWidth={1.6} />
        <path d="M200 216 L 200 202" stroke="#5E9A3A" strokeWidth={1.4} />
        <path d="M200 211 C 194 211, 192 207, 193 204 C 197 204, 200 207, 200 211 Z" fill="#A8D65A" />
        <path d="M200 208 C 206 208, 208 204, 207 201 C 203 201, 200 204, 200 208 Z" fill="#7CC35A" />
        <path d="M200 202 C 201.6 200, 201.4 197.4, 200 196 C 198.6 197.4, 198.4 200, 200 202 Z" fill="#E3F4C2" />
        <path d="M191 232 L 191 225 C 191 217, 209 217, 209 225 L 209 232" stroke={LEAF_GOLD} strokeWidth={4} fill="none" strokeLinecap="round" />
        <rect x={185} y={231} width={30} height={23} rx={4} fill={LEAF_GOLD} />
        <circle cx={200} cy={241} r={3} fill={INK} />
        <path d="M200 242 L 200 248" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
        <text x={200} y={264} textAnchor="middle" style={{ font: '800 7.5px var(--font-inter), Inter, sans-serif', letterSpacing: '0.18em' }} fill={CREAM}>LEVEL {level}</text>
      </g>
    </g>
  );
}

/** A Japanese cedar for the ridge hero: a narrow spire of drooping tiers. */
function HeroCedar({ x, y, h, lit }: { x: number; y: number; h: number; lit: string }) {
  const tiers = 8;
  return (
    <g>
      <path d={`M${x} ${y} L ${x} ${y - h}`} stroke="#4A3226" strokeWidth={1.4} />
      {Array.from({ length: tiers }, (_, i) => {
        const u = i / (tiers - 1);
        const ty = y - h + h * (0.04 + u * 0.8);
        const w = h * (0.05 + 0.14 * u);
        const d = h * (0.05 + u * 0.05);
        return (
          <g key={i}>
            <path d={`M${x} ${ty - d * 0.5} Q ${x - w * 0.7} ${ty} ${x - w} ${ty + d} Q ${x} ${ty + d * 0.5} ${x + w} ${ty + d} Q ${x + w * 0.7} ${ty} ${x} ${ty - d * 0.5} Z`} fill="#17372A" />
            <path d={`M${x} ${ty - d * 0.4} Q ${x - w * 0.6} ${ty} ${x - w * 0.95} ${ty + d * 0.9} Q ${x - w * 0.4} ${ty + d * 0.55} ${x - w * 0.1} ${ty + d * 0.4} Z`} fill={lit} opacity={0.85} />
          </g>
        );
      })}
    </g>
  );
}

/**
 * The top of the garden: the narrow path along the ridge between the last
 * bushes, climbing to the knoll with its chorten and cedars, a sea of cloud
 * on both sides, the snows behind. Drawn for the middle of the view box
 * (x 95 to 305), which is all a phone shows of it.
 */
function RidgeHero({ level }: { level: number }) {
  // A seeded scatter, so the cloud and the bushes always fall the same way.
  const h = (i: number, salt: number) => hash(i, salt);
  // The sea of cloud: rows of soft billows, small and flat far off, big and round near.
  const billows = Array.from({ length: 64 }, (_, i) => {
    const row = Math.floor(i / 8);
    const u = row / 7;
    const ry = 4 + u * 14;
    const rx = ry * (1.9 + h(i, 3) * 0.6);
    const cx = -10 + (i % 8) * 60 + (row % 2) * 30 + (h(i, 4) - 0.5) * 18;
    const cy = 120 + Math.pow(u, 1.2) * 150 + (h(i, 5) - 0.5) * 6;
    return { cx, cy, rx, ry };
  });
  // The ridge's crest from the gate up to the knoll's foot, and the bushes along both sides of the path.
  const crest = (u: number) => ({ x: 200 - 58 * Math.pow(u, 0.9) + Math.sin(u * 3.2) * 6, y: 300 - 182 * Math.pow(u, 0.72) });
  const bushes = Array.from({ length: 22 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const u = Math.floor(i / 2) / 10.5;
    const c = crest(u);
    const half = 40 * (1 - u) + 4;
    const r = 15 * (1 - u) + 2.4;
    return { x: c.x + side * (half + r * 0.4), y: c.y + r * 0.2, r, o: 1 - u * 0.4, j: h(i, 9) };
  });
  const pathPts = Array.from({ length: 12 }, (_, i) => crest(i / 11));
  const pathL = pathPts.map((p, i) => `${i ? 'L' : 'M'} ${(p.x - 9 * (1 - i / 11) - 1).toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const pathR = [...pathPts].reverse().map((p, i) => `L ${(p.x + 9 * (i / 11) + 1).toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const flagPts = Array.from({ length: 11 }, (_, i) => {
    const u = (i + 0.7) / 11.4;
    const x = 150 + u * 140;
    const y = 50 + u * 30 + 22 * 4 * u * (1 - u) * 0.6;
    return { x, y, c: FLAGS[i % FLAGS.length], d: (i * 0.37) % 2, dur: 2.2 + (i % 4) * 0.3 };
  });
  return (
    <svg className="tgg-hero" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <radialGradient id="tgg-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFFBEA" stopOpacity={0.95} />
          <stop offset="0.25" stopColor="#FFF0C2" stopOpacity={0.45} />
          <stop offset="1" stopColor="#FFE6B0" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="tgg-snow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF2EA" />
          <stop offset="0.6" stopColor="#EEF1F4" />
          <stop offset="1" stopColor="#C9D5E2" />
        </linearGradient>
        <radialGradient id="tgg-billow" cx="0.38" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#FFFDF7" />
          <stop offset="0.5" stopColor="#F2F2F1" />
          <stop offset="0.85" stopColor="#C7D1DD" />
          <stop offset="1" stopColor="#AEBBCB" />
        </radialGradient>
        <radialGradient id="tgg-bushA" cx="0.4" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#A6D266" />
          <stop offset="0.45" stopColor="#3F8A46" />
          <stop offset="1" stopColor="#163F28" />
        </radialGradient>
        <radialGradient id="tgg-bushB" cx="0.4" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#8DC05C" />
          <stop offset="0.5" stopColor="#2C6C3D" />
          <stop offset="1" stopColor="#10331F" />
        </radialGradient>
        <linearGradient id="tgg-knoll" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6A9E66" />
          <stop offset="0.5" stopColor="#2D6242" />
          <stop offset="1" stopColor="#1A3E2A" />
        </linearGradient>
        <linearGradient id="tgg-ridge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3C7148" />
          <stop offset="1" stopColor="#0E2C1C" />
        </linearGradient>
        <linearGradient id="tgg-path" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#C8AA80" />
          <stop offset="1" stopColor="#7A5C3E" />
        </linearGradient>
        <linearGradient id="tgg-bamboo" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8C6A34" />
          <stop offset="0.5" stopColor="#E0C27E" />
          <stop offset="1" stopColor="#8C6A34" />
        </linearGradient>
        <filter id="tgg-soft" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="0.9" /></filter>
        <filter id="tgg-haze" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="2.2" /></filter>
      </defs>
      {/* The low sun over the knoll. */}
      <circle cx={128} cy={34} r={130} fill="url(#tgg-sun)" />
      <circle cx={128} cy={34} r={8} fill="#FFFDF2" />
      {/* Kanchenjunga, faint behind the cloud: a ragged massif, shadowed faces to the right, pink light on the tops. */}
      <g opacity={0.62}>
        <path d="M150 112 L 168 92 L 176 96 L 190 78 L 198 82 L 214 56 L 222 62 L 232 48 L 240 58 L 250 54 L 262 72 L 272 70 L 288 90 L 300 88 L 318 112 Z" fill="url(#tgg-snow)" />
        <path d="M232 48 L 238 70 L 234 82 L 246 100 L 240 112 L 262 112 L 252 88 L 250 70 L 240 58 Z" fill="#AFC0D6" opacity={0.7} />
        <path d="M214 56 L 216 74 L 208 92 L 220 112 L 230 112 L 222 86 L 222 62 Z" fill="#B9C8DC" opacity={0.6} />
        <path d="M262 72 L 266 90 L 278 112 L 290 112 L 276 86 L 272 70 Z" fill="#B9C8DC" opacity={0.6} />
        <path d="M214 56 L 222 62 L 232 48 L 240 58 L 250 54" stroke="#FFD9C4" strokeWidth={1.2} fill="none" />
      </g>
      {/* The far ranges sinking into the cloud. */}
      <path d="M-10 116 L 40 104 L 90 110 L 140 100 L 190 112 L 250 104 L 310 112 L 360 102 L 410 110 L 410 126 L -10 126 Z" fill="#9FB4C6" />
      {/* The sea of cloud. */}
      <rect x={-10} y={118} width={420} height={190} fill="#DDE4EB" />
      <g className="tgg-cloud" style={{ animationDuration: '30s' }} filter="url(#tgg-soft)">
        {billows.map((b, i) => <ellipse key={i} cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry} fill="url(#tgg-billow)" />)}
      </g>
      {/* A griffon wheeling below the ridge. */}
      <g className="tgg-griffon">
        <path d="M282 170 C 276 168, 268 168, 260 170 L 258 169 L 259 171 L 257 171 L 260 172 C 268 173, 276 173, 282 173 Z M286 170 C 292 168, 300 168, 308 170 L 310 169 L 309 171 L 311 171 L 308 172 C 300 173, 292 173, 286 173 Z M282 168 L 286 168 L 286 175 L 284 177 L 282 175 Z" fill="#3A2E26" />
        <path d="M268 170.6 C 274 169.6, 279 169.8, 282 170.6 M 286 170.6 C 290 169.8, 296 169.6, 300 170.6" stroke="#C9B08A" strokeWidth={0.9} />
      </g>
      {/* The knoll the path climbs to, standing out of the cloud, its cedars, chorten and flags. */}
      <path d="M60 140 C 80 96, 108 70, 138 66 C 160 64, 178 80, 190 104 C 196 116, 200 128, 204 140 Z" fill="url(#tgg-knoll)" />
      <path d="M78 116 C 100 90, 120 76, 138 72 C 156 70, 172 82, 184 102" stroke="rgba(255, 226, 150, 0.6)" strokeWidth={1} fill="none" />
      <HeroCedar x={108} y={80} h={52} lit="#5E8A5E" />
      <HeroCedar x={120} y={74} h={40} lit="#5E8A5E" />
      <HeroCedar x={172} y={88} h={40} lit="#6E9A64" />
      <g>
        <rect x={134} y={60} width={22} height={6} fill="#F4F0E6" />
        <rect x={137} y={55} width={16} height={5} fill="#ECE6DA" />
        <rect x={137} y={54} width={16} height={1.4} fill="#8E2F28" />
        <path d="M138 54 C 138 45, 152 45, 152 54 Z" fill="#FAF6EE" />
        <path d="M146 54 C 146 47, 152 47, 152 54 Z" fill="#D6D0C4" />
        <rect x={143} y={41} width={4} height={4} fill="#ECE6DA" />
        <path d="M143 41 L 145 29 L 147 41 Z" fill="#D9A83A" />
        <circle cx={145} cy={27.5} r={1.4} fill="#F6D67A" />
      </g>
      {[160, 166].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 68 L ${x} ${26 + i * 6}`} stroke="#E8E2D2" strokeWidth={1.1} />
          {Array.from({ length: 4 }, (_, j) => (
            <path key={j} className="tgg-stream" d={`M${x} ${30 + i * 6 + j * 7} q 7 -2 14 1 l -1 5 q -7 -2 -13 0 Z`} fill={i ? '#F3EFE6' : FLAGS[j % FLAGS.length]}
              style={{ animationDuration: `${2 + j * 0.3}s`, animationDelay: `-${j * 0.4 + i}s` }} />
          ))}
        </g>
      ))}
      {/* Prayer flags from the chorten across the sky to a pole on the ridge. */}
      <path d="M290 74 L 288 150" stroke="#C9A464" strokeWidth={2.2} />
      <path d={`M150 50 Q 222 ${50 + 40} 290 80`} stroke="#5E4C3A" strokeWidth={0.8} fill="none" opacity={0.85} />
      {flagPts.map((f, i) => (
        <rect key={i} className="tgg-flag" x={f.x - 4} y={f.y} width={8} height={10.5} fill={f.c} opacity={0.94}
          style={{ animationDuration: `${f.dur}s`, animationDelay: `-${f.d}s` }} />
      ))}
      {/* Cloud lapping round the knoll's foot and the far side of the ridge. */}
      <g className="tgg-cloud" style={{ animationDuration: '21s', animationDirection: 'reverse' }} filter="url(#tgg-haze)">
        <ellipse cx={110} cy={140} rx={70} ry={11} fill="#F6F6F4" opacity={0.95} />
        <ellipse cx={268} cy={150} rx={70} ry={12} fill="#F4F5F6" opacity={0.9} />
      </g>
      {/* The ridge we stand on, climbing to the knoll: a narrow crest, the path along its top, the last bushes on both sides. */}
      <path d={`M120 300 C 130 240, 136 180, 140 118 L 150 118 C 168 180, 214 240, 290 300 Z`} fill="url(#tgg-ridge)" />
      {bushes.map((b, i) => (
        <g key={i} opacity={b.o}>
          <circle cx={b.x - b.r * 0.55} cy={b.y + b.r * 0.12} r={b.r * 0.72} fill={b.j < 0.5 ? 'url(#tgg-bushB)' : 'url(#tgg-bushA)'} />
          <circle cx={b.x + b.r * 0.5} cy={b.y + b.r * 0.1} r={b.r * 0.68} fill="url(#tgg-bushB)" />
          <circle cx={b.x} cy={b.y - b.r * 0.15} r={b.r * 0.82} fill={b.j < 0.5 ? 'url(#tgg-bushA)' : 'url(#tgg-bushB)'} />
          <circle cx={b.x - b.r * 0.25} cy={b.y - b.r * 0.62} r={Math.max(0.6, b.r * 0.12)} fill="#D6F28A" opacity={0.9} />
          <circle cx={b.x + b.r * 0.2} cy={b.y - b.r * 0.7} r={Math.max(0.5, b.r * 0.1)} fill="#C6E87A" opacity={0.9} />
        </g>
      ))}
      <path d={`${pathL} ${pathR} Z`} fill="url(#tgg-path)" opacity={0.95} />
      <Gate level={level} />
    </svg>
  );
}

function Hero({ level }: { level: number }) {
  if (level === 3) return <RidgeHero level={level} />;
  return <TerraceHero level={level} />;
}

/** The foot of the steps to the steep terrace: the bamboo gate, its padlocked label, the terraces climbing into the mist. */
function TerraceHero({ level }: { level: number }) {
  // Rows of tea combed across the steep slope either side of the steps, smaller and hazier up the hill.
  const rows = Array.from({ length: 13 }, (_, i) => {
    const u = i / 12;
    return { y: 120 + Math.pow(u, 1.25) * 170, h: 3 + u * 12, haze: 1 - u };
  });
  const bushes = (y: number, h: number, x0: number, x1: number, salt: number) => {
    const out: React.ReactElement[] = [];
    const w = h * 1.6;
    for (let x = x0; x < x1; x += w * 0.82) {
      const j = hash(Math.round(x), salt);
      out.push(<ellipse key={`${salt}-${Math.round(x)}`} cx={x + j * 2} cy={y - h * 0.2} rx={w * 0.55} ry={h * 0.55} fill={j < 0.5 ? 'url(#tgg-bushA)' : 'url(#tgg-bushB)'} />);
    }
    return out;
  };
  const flagPts = Array.from({ length: 14 }, (_, i) => {
    const u = (i + 0.7) / 14.4;
    const x = 30 + u * 340;
    const y = 54 + u * 26 + 34 * 4 * u * (1 - u) * 0.6;
    return { x, y, c: FLAGS[i % FLAGS.length], d: (i * 0.37) % 2, dur: 2.2 + (i % 4) * 0.3 };
  });
  return (
    <svg className="tgg-hero" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <radialGradient id="tgg-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFFBEA" stopOpacity={0.95} />
          <stop offset="0.25" stopColor="#FFF0C2" stopOpacity={0.45} />
          <stop offset="1" stopColor="#FFE6B0" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="tgg-mistg" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#F6F8F5" stopOpacity={0.95} />
          <stop offset="1" stopColor="#F6F8F5" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="tgg-bushA" cx="0.4" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#9CCB62" />
          <stop offset="0.5" stopColor="#3F8A46" />
          <stop offset="1" stopColor="#1B4A30" />
        </radialGradient>
        <radialGradient id="tgg-bushB" cx="0.4" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#86BC5A" />
          <stop offset="0.5" stopColor="#2C6C3D" />
          <stop offset="1" stopColor="#123726" />
        </radialGradient>
        <linearGradient id="tgg-slope" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7FA488" />
          <stop offset="0.4" stopColor="#2F6442" />
          <stop offset="1" stopColor="#0C2A1A" />
        </linearGradient>
        <linearGradient id="tgg-bamboo" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8C6A34" />
          <stop offset="0.5" stopColor="#E0C27E" />
          <stop offset="1" stopColor="#8C6A34" />
        </linearGradient>
        <linearGradient id="tgg-step" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D7CFBC" />
          <stop offset="1" stopColor="#8E8676" />
        </linearGradient>
      </defs>
      {/* The sun, the snows faint above the cloud, the far blue ranges. */}
      <circle cx={300} cy={40} r={130} fill="url(#tgg-sun)" />
      <circle cx={300} cy={40} r={11} fill="#FFFDF2" />
      <path d="M110 92 L 150 62 L 170 72 L 196 48 L 222 70 L 252 58 L 290 92 Z" fill="#F4F1EC" opacity={0.55} />
      <path d="M196 48 L 206 62 L 200 60 L 192 66 L 186 58 Z" fill="#B9C7DA" opacity={0.6} />
      <ellipse cx={200} cy={90} rx={150} ry={12} fill="url(#tgg-mistg)" />
      <path d="M-10 108 L 30 92 L 70 100 L 120 86 L 170 98 L 220 88 L 280 100 L 330 86 L 410 98 L 410 120 L -10 120 Z" fill="#9DB4C4" />
      <path d="M-10 116 L 50 104 L 110 110 L 160 102 L 230 112 L 300 102 L 360 110 L 410 106 L 410 124 L -10 124 Z" fill="#7F9DAE" />
      {/* The steep slope, combed with tea, the steps climbing it. */}
      <path d="M-10 300 L -10 112 C 90 106, 150 108, 200 116 C 260 108, 320 104, 410 110 L 410 300 Z" fill="url(#tgg-slope)" />
      {rows.map((r, i) => (
        <g key={i} opacity={0.55 + 0.45 * (1 - r.haze)}>
          <path d={`M-10 ${r.y + r.h * 0.45} L 410 ${r.y + r.h * 0.45}`} stroke={i % 3 === 2 ? '#8E8878' : 'rgba(8, 30, 18, 0.55)'} strokeWidth={Math.max(1, r.h * 0.35)} />
          {bushes(r.y, r.h, -10, 176 - r.h * 2, i * 3)}
          {bushes(r.y, r.h, 224 + r.h * 2, 412, i * 3 + 1)}
        </g>
      ))}
      {/* The stone steps, narrowing up the hill. */}
      {Array.from({ length: 14 }, (_, i) => {
        const u = i / 13;
        const y = 290 - Math.pow(u, 0.8) * 172;
        const half = 38 - u * 30;
        const sx = 200 + Math.sin(u * 5) * 10 * u;
        return (
          <g key={i}>
            <path d={`M${sx - half} ${y} L ${sx + half} ${y} L ${sx + half * 0.96} ${y - 7 + u * 4} L ${sx - half * 0.96} ${y - 7 + u * 4} Z`} fill="url(#tgg-step)" opacity={0.6 + 0.4 * (1 - u)} />
            <path d={`M${sx - half} ${y} L ${sx + half} ${y}`} stroke="rgba(40, 34, 26, 0.55)" strokeWidth={1.2 - u * 0.8} />
          </g>
        );
      })}
      {/* Mist drifting across the slope. */}
      <g className="tgg-mist" style={{ animationDuration: '22s' }}>
        <ellipse cx={120} cy={150} rx={140} ry={14} fill="url(#tgg-mistg)" opacity={0.7} />
        <ellipse cx={320} cy={176} rx={120} ry={12} fill="url(#tgg-mistg)" opacity={0.55} />
      </g>
      {/* A kite wheeling over the valley. */}
      <g className="tgg-kite">
        <path d="M340 120 C 335 118, 329 118, 323 121 C 328 121, 333 122, 337 123 Z M340 120 C 345 118, 351 118, 357 121 C 352 121, 347 122, 343 123 Z M339 119 L 341 119 L 341 125 L 342 128 L 340 127 L 338 128 L 339 125 Z" fill="#2B2520" />
      </g>
      {/* Prayer flags lifting over the slope. */}
      <path d={`M30 54 Q 200 ${54 + 50} 370 80`} stroke="#5E4C3A" strokeWidth={0.9} fill="none" opacity={0.85} />
      {flagPts.map((f, i) => (
        <rect key={i} className="tgg-flag" x={f.x - 5} y={f.y} width={10} height={13} fill={f.c} opacity={0.94}
          style={{ animationDuration: `${f.dur}s`, animationDelay: `-${f.d}s` }} />
      ))}
      <Gate level={level} />
    </svg>
  );
}

export interface TeaLevelGateProps {
  config: GameConfig;
}

export function TeaLevelGate({ config }: TeaLevelGateProps) {
  const router = useRouter();
  const [state, setState] = useState<'checking' | 'open' | 'locked'>('checking');

  useEffect(() => {
    setState(resolveTeaLock(
      config.id,
      hasTeaCleanRun,
      new URLSearchParams(window.location.search).get('unlock'),
      process.env.NODE_ENV === 'production',
    ));
  }, [config.id]);

  if (state === 'checking') return <div className="min-h-screen" style={{ background: LABEL_GREEN_DEEP }} />;
  if (state === 'open') return <IsotropyFlowShell key={config.id} config={config} />;

  const copy = teaLockCopy(config.id);
  return (
    <div className="tgg-lock" data-testid="tea-lock" data-level={copy.level}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <Hero level={copy.level} />
      {[0, 1, 2, 3].map(i => (
        <svg key={i} className="tgg-leaf" viewBox="-8 -8 16 16" aria-hidden="true"
          style={{ right: -20, top: `${12 + i * 11}%`, animationDuration: `${9 + i * 2.5}s`, animationDelay: `${-i * 3.3}s` }}>
          <path d="M0 6 C 5 3, 5 -3, 0 -7 C -5 -3, -5 3, 0 6 Z" fill={i % 2 ? '#7CC35A' : '#A8D65A'} />
          <path d="M0 6 L 0 -6" stroke="#3E7F35" strokeWidth={0.8} />
        </svg>
      ))}
      <div style={{ position: 'relative', paddingBottom: 'calc(24px + env(safe-area-inset-bottom))', paddingTop: '54vh' }}>
        <div className="tgg-card">
          <p style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span style={{ fontFamily: `${TEA_DEVANAGARI}, serif`, fontSize: 20, color: FOIL_LIGHT, lineHeight: 1.4 }}>चिया बगान</span>
            <span style={{ font: '800 10.5px/1 var(--font-inter), Inter, sans-serif', letterSpacing: '0.2em', textTransform: 'uppercase', color: FOIL_GOLD }}>
              {copy.eyebrow}
            </span>
          </p>
          <h1 style={{ fontFamily: `${TEA_SERIF}, Georgia, serif`, fontSize: 'clamp(26px, 7.2vw, 34px)', fontWeight: 600, fontStyle: 'italic', lineHeight: 1.1, color: CREAM, marginTop: 8, textWrap: 'balance' }}>
            {copy.title}
          </h1>
          <p style={{ fontSize: 14.5, lineHeight: 1.5, color: 'rgba(251, 245, 230, 0.86)', marginTop: 10 }}>{copy.line}</p>
          <p style={{ fontSize: 12, lineHeight: 1.5, color: 'rgba(251, 245, 230, 0.62)', marginTop: 10 }}>{copy.safety}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 18 }}>
            <button type="button" className="tgg-btn" onClick={() => router.push(copy.ctaHref)}
              style={{ background: LEAF_GOLD, color: INK, border: 'none', boxShadow: `0 3px 0 #8A6414, 0 10px 22px ${teaRgba(LEAF_GOLD, 0.35)}` }}>
              {copy.cta}
            </button>
            <button type="button" className="tgg-btn" onClick={() => router.push('/')}
              style={{ background: 'transparent', color: CREAM, border: `1.5px solid ${teaRgba(FOIL_GOLD, 0.55)}` }}>
              {copy.back}
            </button>
          </div>
          <span aria-hidden="true" style={{ position: 'absolute', right: 18, top: 18, width: 34, height: 4, borderRadius: 2, background: TERRACOTTA, boxShadow: `0 6px 0 ${FOIL_GOLD}` }} />
        </div>
      </div>
    </div>
  );
}

export default TeaLevelGate;
