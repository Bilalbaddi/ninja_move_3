'use client';

/**
 * akhada-world.tsx — the old akhada at Kolhapur before sunrise, painted round
 * the player for every Push-up Test level.
 *
 * Back to front: the sky going from indigo to rose and then, as the dands add
 * up, to the gold of sunrise (`dawn`, 0..1), the last stars and a setting
 * moon; the ridge of the hills with a temple's spire and a fort's bastion on
 * it; a peepal tree and coconut palms; the akhada's long lime-washed back
 * wall with "तालीम" painted over its arch, a lamp burning in its niche, a
 * pair of gadas against it, the saffron flag on its bamboo pole, and the
 * young wrestlers sitting on its top, who throw their fists up at every dand;
 * then the red earth of the pit, raked into furrows that run towards the
 * player, with a few marigold petals on it. Mist drifts low; dust hangs in the
 * lamplight.
 *
 * Level 3 ("Full Dands") plays at sunrise (`mood = 'sunrise'`): the sun is
 * already clearing the ridge, and its first light comes into the akhada in
 * long gold shafts slanting through the dust raised by the morning's
 * training, with motes drifting slowly up in them. A marigold-and-mango-leaf
 * toran is strung across the top of the screen (`Toran`, painted by the
 * layer over the camera picture).
 *
 * Everything is placed from the player's own picture: `groundY` is the foot
 * line, `horizonY` the camera's eye level (the stage's centre) and `backSide`
 * the side of the screen behind the player, away from the wall. The static
 * painting is one memoised SVG; the moving parts are a second, filter-free
 * SVG and a few HTML figures.
 */

import React, { useMemo } from 'react';
import { Gadas, Wrestler, WRESTLER_LOOKS } from './akhada-cast';
import { AKHADA_DEVANAGARI, AKHADA_DISPLAY } from './akhada-fonts';
import {
  BRASS_LIGHT, EARTH, EARTH_DARK, EARTH_DEEP, EARTH_DUST, EARTH_LIGHT, INK, LEAF_DEEP, LIME, LIME_SHADE, MARIGOLD, MARIGOLD_LIGHT,
  MAROON, MUD, MUD_DARK, MUD_DEEP, SAFFRON, SAFFRON_DEEP, SAFFRON_LIGHT, SKY_GLOW, SKY_INDIGO, SKY_NIGHT, SKY_PLUM, SKY_ROSE, SKY_SUN,
  TEAK_DEEP, rgba,
} from './akhada-palette';

export const AKHADA_WORLD_CSS = `
@keyframes akw-twinkle { 0%, 100% { opacity: 0.25; } 50% { opacity: 0.95; } }
@keyframes akw-flag { 0%, 100% { transform: skewY(0deg) scaleX(1); } 30% { transform: skewY(-5deg) scaleX(0.94); } 65% { transform: skewY(4deg) scaleX(1.02); } }
@keyframes akw-flame { 0%, 100% { transform: scale(1, 1); opacity: 0.95; } 30% { transform: scale(0.92, 1.08); opacity: 1; } 60% { transform: scale(1.06, 0.94); opacity: 0.88; } }
@keyframes akw-mist { from { transform: translateX(-6%); } to { transform: translateX(6%); } }
@keyframes akw-mote { 0% { transform: translate(0, 0); opacity: 0; } 20% { opacity: 0.8; } 100% { transform: translate(var(--dx, 12px), -70px); opacity: 0; } }
@keyframes akw-bird { 0% { transform: translate(var(--x0), var(--y0)) scale(var(--s)); opacity: 0; } 8% { opacity: 0.85; } 92% { opacity: 0.85; } 100% { transform: translate(var(--x1), var(--y1)) scale(var(--s)); opacity: 0; } }
@keyframes akw-wing { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(-0.6); } }
@keyframes akw-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes akw-beam { 0%, 100% { opacity: var(--o0, 0.45); transform: translateX(0); } 50% { opacity: var(--o1, 0.8); transform: translateX(var(--bx, 10px)); } }
@keyframes akw-dust { 0% { transform: translate(0, 0); opacity: 0; } 15% { opacity: var(--o, 0.8); } 85% { opacity: var(--o, 0.8); } 100% { transform: translate(var(--dx, 20px), var(--dy, -60px)); opacity: 0; } }
@keyframes akw-toran { 0%, 100% { transform: rotate(-1.2deg); } 50% { transform: rotate(1.2deg); } }
@keyframes akw-leaf { 0%, 100% { transform: rotate(-5deg); } 50% { transform: rotate(5deg); } }
@keyframes akw-bubble { 0% { opacity: 0; transform: translate(-50%, 6px) scale(0.6); } 20% { opacity: 1; transform: translate(-50%, -4px) scale(1.08); } 75% { opacity: 1; transform: translate(-50%, -10px) scale(1); } 100% { opacity: 0; transform: translate(-50%, -22px) scale(0.95); } }
.akw-twinkle { animation: akw-twinkle var(--t, 3s) ease-in-out var(--d, 0s) infinite; }
.akw-flag { transform-box: fill-box; transform-origin: 0% 50%; animation: akw-flag 2.4s ease-in-out infinite; }
.akw-flame { transform-box: fill-box; transform-origin: 50% 100%; animation: akw-flame 0.7s ease-in-out infinite; }
.akw-mist { animation: akw-mist 26s ease-in-out infinite alternate; }
.akw-mote { transform-box: fill-box; animation: akw-mote var(--t, 6s) linear var(--d, 0s) infinite; }
.akw-bird { animation: akw-bird var(--t, 18s) linear var(--d, 0s) infinite; }
.akw-wing { transform-box: fill-box; transform-origin: 50% 50%; animation: akw-wing 0.45s ease-in-out infinite; }
.akw-in { animation: akw-in 1.2s ease-out both; }
.akw-bubble { animation: akw-bubble 1.3s ease-out both; }
.akw-beam { animation: akw-beam var(--t, 9s) ease-in-out var(--d, 0s) infinite; }
.akw-dust { animation: akw-dust var(--t, 9s) linear var(--d, 0s) infinite; }
.akw-toran { transform-box: fill-box; transform-origin: 50% 0%; animation: akw-toran 6s ease-in-out infinite; }
.akw-leaf { transform-box: fill-box; transform-origin: 50% 0%; animation: akw-leaf var(--t, 3s) ease-in-out var(--d, 0s) infinite; }
@media (prefers-reduced-motion: reduce) {
  .akw-twinkle, .akw-flag, .akw-flame, .akw-mist, .akw-mote, .akw-bird, .akw-wing, .akw-bubble, .akw-beam, .akw-dust, .akw-toran, .akw-leaf { animation: none !important; }
}
`;

/** A small seeded random, so the painting is the same every time. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface AkhadaWorldProps {
  W: number;
  H: number;
  /** The player's foot line, px. */
  groundY: number;
  /** The camera's eye level (the stage's centre), px. */
  horizonY: number;
  /** The camera's centre across, px (the furrows run to it). */
  vanishX: number;
  /** The player's height on screen, px (sets the far wall's size). */
  bodyPx: number;
  /** The side of the screen behind the player. */
  backSide: 'left' | 'right';
  /** 0 before dawn .. 1 the sun up. */
  dawn: number;
  /** Bumped on each dand: the wrestlers cheer and one calls the count. */
  cheerKey: number;
  /** The cheer is on (for a moment after each dand, and through the finish). */
  cheering: boolean;
  /** The count, shouted from the wall on each dand. */
  count: number;
  /** A bigger cheer (every fifth, and the finish). */
  bigCheer?: boolean;
  /** Before sunrise (Levels 1 and 2, the default) or at sunrise, the light coming in (Level 3). */
  mood?: 'dawn' | 'sunrise';
}

interface Layout {
  wallTop: number;
  wallBase: number;
  wallH: number;
  ridgeY: number;
  wrestlerH: number;
  /** Wrestlers' centres across, px. */
  seats: number[];
  flagX: number;
  nicheX: number;
  treeX: number;
  backEdge: number;
  inward: 1 | -1;
}

function layoutFor(p: AkhadaWorldProps): Layout {
  const { W, groundY, horizonY, bodyPx, backSide } = p;
  // The far wall stands about three times further away than the player: a
  // third of the size, its foot a third of the way from the eye line to the feet.
  const far = 1 / 3;
  const wallBase = horizonY + Math.max(12, (groundY - horizonY) * far);
  const wallH = Math.max(40, bodyPx * far * 1.2);
  const wallTop = wallBase - wallH;
  const ridgeY = wallTop - Math.max(14, wallH * 0.35);
  const wrestlerH = Math.max(46, bodyPx * far * 0.62);
  const inward: 1 | -1 = backSide === 'left' ? 1 : -1;
  const backEdge = backSide === 'left' ? 0 : W;
  // The wrestlers sit on the back side, from near the edge inwards.
  const seats: number[] = [];
  const step = wrestlerH * 0.62;
  for (let i = 0; i < 5; i++) seats.push(backEdge + inward * (wrestlerH * 0.55 + i * step + (i > 2 ? step * 0.4 : 0)));
  return {
    wallTop, wallBase, wallH, ridgeY, wrestlerH, seats,
    flagX: backEdge + inward * Math.min(W * 0.36, wrestlerH * 4.1),
    nicheX: backEdge + inward * Math.min(W * 0.27, wrestlerH * 2.55),
    treeX: backEdge + inward * Math.max(30, W * 0.06),
    backEdge, inward,
  };
}

/** The static painting: sky, hills, trees, the back wall and the pit. */
function StaticPainting(p: AkhadaWorldProps & { L: Layout }) {
  const { W, H, groundY, horizonY, vanishX, L } = p;
  const r = rng(7);
  const stars = Array.from({ length: 46 }, () => ({ x: r() * W, y: r() * Math.max(40, L.ridgeY - 30), s: 0.6 + r() * 1.5 }));
  // The ridge of the hills, with a spire and a bastion on it.
  const ridge: string[] = [`M0 ${L.ridgeY + 30}`];
  for (let x = 0; x <= W; x += W / 18) ridge.push(`L ${x.toFixed(0)} ${(L.ridgeY + 8 - Math.sin(x / W * 5.2) * 12 - Math.sin(x / W * 13) * 6).toFixed(0)}`);
  ridge.push(`L ${W} ${L.wallBase} L 0 ${L.wallBase} Z`);
  const spireX = L.inward > 0 ? W * 0.78 : W * 0.22;
  const sp = Math.max(18, L.wallH * 0.5);
  // Furrows raked in the red earth, running to the camera's centre.
  const furrows: string[] = [];
  const pitTop = L.wallBase;
  for (let i = -14; i <= 14; i++) {
    const xb = vanishX + i * W * 0.11;
    const t0 = 0.04;
    const x0 = vanishX + (xb - vanishX) * t0 + (r() - 0.5) * 4;
    const y0 = pitTop + (H - pitTop) * t0;
    furrows.push(`M${x0.toFixed(1)} ${y0.toFixed(1)} L ${xb.toFixed(1)} ${(H + 4).toFixed(0)}`);
  }
  const clods = Array.from({ length: 70 }, () => {
    const t = r();
    const y = pitTop + (H - pitTop) * (0.08 + t * 0.92);
    return { x: r() * W, y, rx: 1.2 + t * 5 * r(), ry: 0.6 + t * 2 * r(), c: r() < 0.5 ? EARTH_DEEP : EARTH_DUST };
  });
  const petals = Array.from({ length: 14 }, () => {
    const t = 0.35 + r() * 0.6;
    return { x: r() * W, y: pitTop + (H - pitTop) * t, s: 2 + t * 5, a: r() * 180, c: r() < 0.5 ? MARIGOLD : MARIGOLD_LIGHT };
  });
  const archW = L.wallH * 1.0;
  const archX = L.nicheX + L.inward * L.wallH * 1.3;
  return (
    <svg className="absolute inset-0" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" style={{ pointerEvents: 'none' }}>
      <defs>
        <linearGradient id="akw-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={SKY_NIGHT} />
          <stop offset="0.38" stopColor={SKY_INDIGO} />
          <stop offset="0.7" stopColor={SKY_PLUM} />
          <stop offset="0.9" stopColor={SKY_ROSE} />
          <stop offset="1" stopColor={SKY_GLOW} />
        </linearGradient>
        <radialGradient id="akw-horizon" cx="0.5" cy="1" r="0.75">
          <stop offset="0" stopColor={rgba(SKY_GLOW, 0.75)} />
          <stop offset="0.5" stopColor={rgba(SKY_ROSE, 0.25)} />
          <stop offset="1" stopColor={rgba(SKY_ROSE, 0)} />
        </radialGradient>
        <linearGradient id="akw-ridge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3A2440" />
          <stop offset="1" stopColor="#24162C" />
        </linearGradient>
        <linearGradient id="akw-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={LIME} />
          <stop offset="0.7" stopColor={LIME_SHADE} />
          <stop offset="1" stopColor={MUD} />
        </linearGradient>
        <linearGradient id="akw-pit" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={EARTH_LIGHT} />
          <stop offset="0.3" stopColor={EARTH} />
          <stop offset="1" stopColor={EARTH_DARK} />
        </linearGradient>
        <radialGradient id="akw-lamp" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={rgba('#FFD27A', 0.85)} />
          <stop offset="0.4" stopColor={rgba('#FFB14A', 0.35)} />
          <stop offset="1" stopColor={rgba('#FFB14A', 0)} />
        </radialGradient>
        <radialGradient id="akw-niche" cx="0.5" cy="0.78" r="0.8">
          <stop offset="0" stopColor="#FFC867" />
          <stop offset="0.45" stopColor="#B4602A" />
          <stop offset="1" stopColor={MUD_DARK} />
        </radialGradient>
        <linearGradient id="akw-shadow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={rgba(EARTH_DARK, 0.55)} />
          <stop offset="1" stopColor={rgba(EARTH_DARK, 0)} />
        </linearGradient>
      </defs>

      {/* the sky before the sun */}
      <rect x={0} y={0} width={W} height={L.wallBase + 2} fill="url(#akw-sky)" />
      <rect x={0} y={L.ridgeY - H * 0.5} width={W} height={H * 0.5 + 40} fill="url(#akw-horizon)" />
      {stars.map((s, i) => (
        <circle key={i} className="akw-twinkle" cx={s.x} cy={s.y} r={s.s} fill="#FFF6E0"
          style={{ ['--t' as string]: `${2 + (i % 5) * 0.7}s`, ['--d' as string]: `${(i % 7) * 0.4}s` } as React.CSSProperties} />
      ))}
      {/* the moon going down on the back side */}
      <g transform={`translate(${L.backEdge + L.inward * W * 0.12} ${Math.max(40, L.ridgeY * 0.32)})`}>
        <circle r={Math.max(10, L.wallH * 0.22)} fill="#FFF3D6" opacity={0.92} />
        <circle r={Math.max(10, L.wallH * 0.22)} cx={L.inward * -Math.max(4, L.wallH * 0.08)} cy={-2} fill={SKY_INDIGO} opacity={0.9} />
      </g>

      {/* the hills, a temple spire and a fort's bastion on the ridge */}
      <path d={ridge.join(' ')} fill="url(#akw-ridge)" />
      <g transform={`translate(${spireX} ${L.ridgeY + 2})`} fill="#24162C">
        <path d={`M${-sp * 0.5} 6 L ${-sp * 0.42} ${-sp * 0.5} C ${-sp * 0.3} ${-sp * 1.2} ${-sp * 0.1} ${-sp * 1.6} 0 ${-sp * 1.9} C ${sp * 0.1} ${-sp * 1.6} ${sp * 0.3} ${-sp * 1.2} ${sp * 0.42} ${-sp * 0.5} L ${sp * 0.5} 6 Z`} />
        <path d={`M-1 ${-sp * 1.9} L -1 ${-sp * 2.3} L ${sp * 0.3} ${-sp * 2.18} L -1 ${-sp * 2.08}`} />
        <rect x={-sp * 1.2} y={-sp * 0.3} width={sp * 0.6} height={sp * 0.4} />
        <rect x={sp * 0.6} y={-sp * 0.3} width={sp * 0.6} height={sp * 0.4} />
      </g>
      <g transform={`translate(${L.backEdge + L.inward * W * 0.48} ${L.ridgeY + 4})`} fill="#24162C">
        <path d={`M0 0 L 0 ${-sp * 0.7} L ${sp * 2.4} ${-sp * 0.7} L ${sp * 2.4} 0 Z`} />
        {[0, 1, 2, 3, 4].map(i => <rect key={i} x={i * sp * 0.52} y={-sp * 0.92} width={sp * 0.3} height={sp * 0.3} />)}
      </g>

      {/* coconut palms beyond the wall, and the peepal tree on the back side */}
      {[0.62, 0.74, 0.86].map((u, i) => {
        const x = L.inward > 0 ? W * u : W * (1 - u);
        const top = L.wallTop - L.wallH * (1.5 + i * 0.25);
        return (
          <g key={i} fill="#1E1428" stroke="#1E1428">
            <path d={`M${x} ${L.wallTop + 4} C ${x + 6} ${(top + L.wallTop) / 2} ${x - 4} ${top + 20} ${x + 2} ${top}`} strokeWidth={Math.max(3, L.wallH * 0.06)} fill="none" />
            {[-150, -115, -70, -30, 10, 40].map(a => {
              const rad = (a * Math.PI) / 180;
              const len = L.wallH * 0.75;
              return <path key={a} d={`M${x + 2} ${top} Q ${x + 2 + Math.cos(rad) * len * 0.5} ${top + Math.sin(rad) * len * 0.5 - 10} ${x + 2 + Math.cos(rad) * len} ${top + Math.sin(rad) * len + len * 0.35}`} strokeWidth={Math.max(2, L.wallH * 0.05)} fill="none" />;
            })}
          </g>
        );
      })}
      <g fill={LEAF_DEEP} opacity={0.96}>
        <path d={`M${L.treeX - L.inward * 6} ${L.wallBase} C ${L.treeX} ${L.wallTop} ${L.treeX + L.inward * 10} ${L.wallTop - L.wallH} ${L.treeX + L.inward * 4} ${L.wallTop - L.wallH * 1.6}`} stroke="#1A1410" strokeWidth={Math.max(8, L.wallH * 0.2)} fill="none" />
        {Array.from({ length: 16 }, (_, i) => {
          const a = (i / 16) * Math.PI * 2;
          const cx = L.treeX + L.inward * L.wallH * 0.3 + Math.cos(a) * L.wallH * (1.0 + (i % 3) * 0.25);
          const cy = L.wallTop - L.wallH * 1.9 + Math.sin(a) * L.wallH * 0.9;
          return <ellipse key={i} cx={cx} cy={cy} rx={L.wallH * 0.75} ry={L.wallH * 0.55} fill={i % 2 ? '#1D3524' : LEAF_DEEP} />;
        })}
      </g>

      {/* the akhada's back wall: lime-washed mud, a coping of tiles, an arch, a lamp niche */}
      <rect x={-4} y={L.wallTop} width={W + 8} height={L.wallH} fill="url(#akw-wall)" />
      <rect x={-4} y={L.wallTop - L.wallH * 0.06} width={W + 8} height={L.wallH * 0.1} fill={MUD_DEEP} />
      {Array.from({ length: Math.ceil(W / 16) + 1 }, (_, i) => (
        <path key={i} d={`M${i * 16} ${L.wallTop - L.wallH * 0.06} q 8 -6 16 0`} fill={MAROON} opacity={0.85} />
      ))}
      {Array.from({ length: 18 }, (_, i) => {
        const x = r() * W;
        const y = L.wallTop + r() * L.wallH * 0.8;
        return <ellipse key={i} cx={x} cy={y} rx={6 + r() * 22} ry={2 + r() * 6} fill={rgba(MUD, 0.22 + r() * 0.2)} />;
      })}
      {/* the arch with the painted word तालीम ("talim", the akhada) */}
      <g transform={`translate(${archX} ${L.wallTop})`}>
        <path d={`M${-archW / 2} ${L.wallH} L ${-archW / 2} ${L.wallH * 0.42} Q 0 ${-L.wallH * 0.18} ${archW / 2} ${L.wallH * 0.42} L ${archW / 2} ${L.wallH} Z`} fill={MUD_DARK} />
        <path d={`M${-archW / 2} ${L.wallH} L ${-archW / 2} ${L.wallH * 0.42} Q 0 ${-L.wallH * 0.18} ${archW / 2} ${L.wallH * 0.42} L ${archW / 2} ${L.wallH}`} fill="none" stroke={SAFFRON} strokeWidth={Math.max(2, L.wallH * 0.05)} />
        <text x={0} y={L.wallH * 0.12} textAnchor="middle" fontFamily={AKHADA_DEVANAGARI} fontSize={Math.max(11, L.wallH * 0.22)} fill={MAROON}>तालीम</text>
      </g>
      <g transform={`translate(${L.nicheX} ${L.wallTop + L.wallH * 0.32})`}>
        <circle r={L.wallH * 0.75} fill="url(#akw-lamp)" />
        <path d={`M${-L.wallH * 0.16} ${L.wallH * 0.28} L ${-L.wallH * 0.16} ${-L.wallH * 0.02} Q 0 ${-L.wallH * 0.24} ${L.wallH * 0.16} ${-L.wallH * 0.02} L ${L.wallH * 0.16} ${L.wallH * 0.28} Z`} fill="url(#akw-niche)" stroke={SAFFRON_DEEP} strokeWidth={1.4} />
        <path d={`M${-L.wallH * 0.09} ${L.wallH * 0.24} q ${L.wallH * 0.09} ${L.wallH * 0.06} ${L.wallH * 0.18} 0 l -${L.wallH * 0.03} -${L.wallH * 0.03} h -${L.wallH * 0.12} z`} fill={BRASS_LIGHT} />
        {/* a string of marigolds over the niche */}
        {Array.from({ length: 9 }, (_, i) => {
          const t = i / 8;
          return <circle key={i} cx={(t - 0.5) * L.wallH * 0.62} cy={-L.wallH * 0.2 + Math.sin(t * Math.PI) * L.wallH * 0.1} r={Math.max(2, L.wallH * 0.045)} fill={i % 2 ? MARIGOLD : MARIGOLD_LIGHT} />;
        })}
      </g>
      {/* the bamboo pole of the flag */}
      <path d={`M${L.flagX} ${L.wallBase} L ${L.flagX} ${L.wallTop - L.wallH * 1.7}`} stroke="#5A3A1A" strokeWidth={Math.max(3, L.wallH * 0.06)} strokeLinecap="round" />
      {/* the wall's foot, where the pit begins */}
      <rect x={-4} y={L.wallBase - 2} width={W + 8} height={6} fill={MUD_DEEP} />

      {/* the red earth of the pit */}
      <rect x={0} y={pitTop} width={W} height={H - pitTop + 2} fill="url(#akw-pit)" />
      <rect x={0} y={pitTop} width={W} height={Math.max(10, (groundY - pitTop) * 0.4)} fill="url(#akw-shadow)" />
      {furrows.map((d, i) => <path key={i} d={d} stroke={rgba(EARTH_DARK, 0.28)} strokeWidth={1.4 + (i % 3)} fill="none" />)}
      {furrows.map((d, i) => <path key={`h${i}`} d={d} stroke={rgba(EARTH_DUST, 0.18)} strokeWidth={1} fill="none" transform="translate(3 0)" />)}
      {clods.map((c, i) => <ellipse key={i} cx={c.x} cy={c.y} rx={c.rx} ry={c.ry} fill={c.c} opacity={0.5} />)}
      {petals.map((pt, i) => <ellipse key={i} cx={pt.x} cy={pt.y} rx={pt.s} ry={pt.s * 0.55} fill={pt.c} transform={`rotate(${pt.a} ${pt.x} ${pt.y})`} opacity={0.9} />)}
      {/* the horizon line's soft haze over the pit */}
      <rect x={0} y={horizonY - 4} width={W} height={2} fill="transparent" />
    </svg>
  );
}

/** The sunrise layer: warmer sky, the sun coming up behind the ridge, faded in with `dawn`. */
function Sunrise({ W, L, dawn }: { W: number; L: Layout; dawn: number }) {
  const sunX = L.backEdge + L.inward * W * 0.7;
  const sunR = Math.max(26, L.wallH * 0.7);
  const sunY = L.ridgeY + sunR * 0.8 - dawn * sunR * 2.2;
  return (
    <svg className="absolute inset-0" width={W} height={L.wallBase} viewBox={`0 0 ${W} ${L.wallBase}`} aria-hidden="true"
      style={{ pointerEvents: 'none', opacity: Math.min(1, dawn * 1.15), transition: 'opacity 1.4s ease-out' }}>
      <defs>
        <linearGradient id="akw-sky-day" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3D4B7C" />
          <stop offset="0.45" stopColor="#B86A74" />
          <stop offset="0.8" stopColor={SKY_GLOW} />
          <stop offset="1" stopColor={SKY_SUN} />
        </linearGradient>
        <radialGradient id="akw-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFF6DC" />
          <stop offset="0.45" stopColor={SKY_SUN} />
          <stop offset="1" stopColor={rgba(SKY_GLOW, 0)} />
        </radialGradient>
      </defs>
      <rect x={0} y={0} width={W} height={L.ridgeY + 30} fill="url(#akw-sky-day)" />
      <circle cx={sunX} cy={sunY} r={sunR * 3.2} fill="url(#akw-sun)" opacity={0.55} />
      <circle cx={sunX} cy={sunY} r={sunR} fill="#FFE7A8" style={{ transition: 'cy 1.4s ease-out' }} />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <path key={i} d={`M${sunX + Math.cos(a) * sunR * 1.25} ${sunY + Math.sin(a) * sunR * 1.25} L ${sunX + Math.cos(a) * sunR * (2.4 + (i % 2) * 0.8)} ${sunY + Math.sin(a) * sunR * (2.4 + (i % 2) * 0.8)}`} stroke={rgba('#FFE7A8', 0.35)} strokeWidth={sunR * 0.12} strokeLinecap="round" />;
      })}
    </svg>
  );
}

/**
 * Sunrise (Level 3): the first light coming into the akhada in long gold
 * shafts from the sun over the ridge, slanting down across the pit, with the
 * dust of the morning's training drifting up in them. No filters: gradients
 * only, so it stays cheap on a phone.
 */
function SunBeams({ W, H, L, groundY }: { W: number; H: number; L: Layout; groundY: number }) {
  const sunX = L.backEdge + L.inward * W * 0.7;
  const sunY = Math.max(10, L.ridgeY - Math.max(26, L.wallH * 0.7) * 1.2);
  const beams = useMemo(() => {
    const r = rng(41);
    // Fanning down and away from the sun, towards the back side of the pit.
    return Array.from({ length: 6 }, (_, i) => {
      const spread = -0.5 + i * 0.2 + (r() - 0.5) * 0.06;
      const len = Math.hypot(W, H) * (1.05 + r() * 0.2);
      const ang = Math.PI / 2 + L.inward * -0.62 + spread * 0.9;
      const half = 0.022 + r() * 0.03;
      const p1 = { x: sunX + Math.cos(ang - half) * len, y: sunY + Math.sin(ang - half) * len };
      const p2 = { x: sunX + Math.cos(ang + half) * len, y: sunY + Math.sin(ang + half) * len };
      return { d: `M${sunX.toFixed(1)} ${sunY.toFixed(1)} L ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} L ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} Z`, t: 7 + r() * 6, d0: r() * 4, o0: 0.25 + r() * 0.15, o1: 0.55 + r() * 0.25, bx: (r() - 0.5) * 24 };
    });
  }, [W, H, sunX, sunY, L.inward]);
  const dust = useMemo(() => {
    const r = rng(53);
    return Array.from({ length: 34 }, () => {
      const y = L.wallTop + r() * Math.max(40, groundY - L.wallTop);
      return { x: r() * W, y, s: 0.8 + r() * 1.9, t: 7 + r() * 8, d: r() * 9, dx: (r() - 0.5) * 50, dy: -(30 + r() * 70), o: 0.45 + r() * 0.45 };
    });
  }, [W, L.wallTop, groundY]);
  return (
    <svg className="absolute inset-0" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" style={{ pointerEvents: 'none', mixBlendMode: 'screen' }}>
      <defs>
        <radialGradient id="akw-beam" gradientUnits="userSpaceOnUse" cx={sunX} cy={sunY} r={Math.hypot(W, H)}>
          <stop offset="0" stopColor="#FFF1C9" stopOpacity={0.85} />
          <stop offset="0.35" stopColor="#FFD488" stopOpacity={0.42} />
          <stop offset="0.75" stopColor="#FFB561" stopOpacity={0.14} />
          <stop offset="1" stopColor="#FFB561" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="akw-sunhaze" gradientUnits="userSpaceOnUse" cx={sunX} cy={sunY} r={Math.max(W, H) * 0.55}>
          <stop offset="0" stopColor="#FFE9B0" stopOpacity={0.55} />
          <stop offset="1" stopColor="#FFB561" stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect x={0} y={0} width={W} height={H} fill="url(#akw-sunhaze)" />
      {beams.map((b, i) => (
        <path key={i} className="akw-beam" d={b.d} fill="url(#akw-beam)"
          style={{ ['--t' as string]: `${b.t}s`, ['--d' as string]: `${b.d0}s`, ['--o0' as string]: b.o0, ['--o1' as string]: b.o1, ['--bx' as string]: `${b.bx}px` } as React.CSSProperties} />
      ))}
      {dust.map((m, i) => (
        <circle key={i} className="akw-dust" cx={m.x} cy={m.y} r={m.s} fill="#FFE8B8"
          style={{ ['--t' as string]: `${m.t}s`, ['--d' as string]: `${m.d}s`, ['--dx' as string]: `${m.dx}px`, ['--dy' as string]: `${m.dy}px`, ['--o' as string]: m.o } as React.CSSProperties} />
      ))}
    </svg>
  );
}

/**
 * A toran strung across the top of the screen for the full dand: swags of
 * marigold beads between brass hooks, mango leaves hanging from them, a
 * tassel at every hook. In a box `W` wide; `h` is the deepest swag.
 */
export function Toran({ W, h = 46 }: { W: number; h?: number }) {
  const art = useMemo(() => {
    const swags = Math.max(3, Math.round(W / 300));
    const span = W / swags;
    const beads: { x: number; y: number; r: number; c: string }[] = [];
    const leaves: { x: number; y: number; a: number; s: number; t: number; d: number }[] = [];
    const hooks: number[] = [];
    const rr = rng(71);
    for (let i = 0; i < swags; i++) {
      const x0 = i * span;
      hooks.push(x0);
      const n = Math.max(14, Math.round(span / 13));
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const x = x0 + t * span;
        const y = 4 + Math.sin(t * Math.PI) * h * 0.72;
        beads.push({ x, y, r: 5.6 + (k % 3 === 0 ? 1.2 : 0), c: k % 4 === 0 ? '#E8452A' : k % 2 ? MARIGOLD : MARIGOLD_LIGHT });
      }
      for (let k = 1; k < 6; k++) {
        const t = k / 6;
        leaves.push({ x: x0 + t * span, y: 6 + Math.sin(t * Math.PI) * h * 0.72, a: (rr() - 0.5) * 14, s: 0.85 + rr() * 0.3, t: 2.6 + rr() * 1.6, d: rr() * 2 });
      }
    }
    hooks.push(W);
    return { beads, leaves, hooks };
  }, [W, h]);
  return (
    <svg width={W} height={h * 1.7} viewBox={`0 0 ${W} ${h * 1.7}`} aria-hidden="true" style={{ display: 'block', overflow: 'visible', filter: 'drop-shadow(0 4px 6px rgba(30, 10, 4, 0.35))' }}>
      <defs>
        <linearGradient id="akw-mango" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5E9A3A" />
          <stop offset="1" stopColor="#24502A" />
        </linearGradient>
      </defs>
      <g className="akw-toran">
        {art.leaves.map((l, i) => (
          <g key={`l${i}`} transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.a.toFixed(1)}) scale(${l.s.toFixed(2)})`}>
            <g className="akw-leaf" style={{ ['--t' as string]: `${l.t}s`, ['--d' as string]: `${l.d}s` } as React.CSSProperties}>
              <path d="M0 0 C 9 8 9 26 0 36 C -9 26 -9 8 0 0 Z" fill="url(#akw-mango)" />
              <path d="M0 2 L 0 33" stroke="#A9D07A" strokeWidth={1} opacity={0.7} />
            </g>
          </g>
        ))}
        {art.beads.map((b, i) => (
          <g key={`b${i}`}>
            <circle cx={b.x} cy={b.y} r={b.r} fill={b.c} />
            <circle cx={b.x - b.r * 0.3} cy={b.y - b.r * 0.3} r={b.r * 0.35} fill="#FFE7A0" opacity={0.75} />
          </g>
        ))}
        {art.hooks.map((x, i) => (
          <g key={`h${i}`} transform={`translate(${x} 4)`}>
            <circle r={6} fill={BRASS_LIGHT} stroke="#8A6220" strokeWidth={1.4} />
            <path d="M0 6 L 0 22" stroke={SAFFRON_DEEP} strokeWidth={2} />
            <path d="M-4 22 L 0 38 L 4 22 Z" fill={MAROON} />
            <circle cy={20} r={3.6} fill={MARIGOLD} />
          </g>
        ))}
      </g>
    </svg>
  );
}

/** The moving parts: the flag, the lamp's flame, mist, dust in the lamplight and birds. No filters. */
function Moving({ W, H, L, groundY }: { W: number; H: number; L: Layout; groundY: number }) {
  const fl = Math.max(28, L.wallH * 0.95);
  const flagTop = L.wallTop - L.wallH * 1.7;
  const motes = useMemo(() => {
    const r = rng(19);
    return Array.from({ length: 10 }, () => ({ x: (r() - 0.5) * L.wallH * 1.4, y: (r() - 0.2) * L.wallH * 0.6, t: 4 + r() * 4, d: r() * 5, dx: (r() - 0.5) * 30 }));
  }, [L.wallH]);
  return (
    <svg className="absolute inset-0" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" style={{ pointerEvents: 'none' }}>
      {/* the saffron flag, a double pennant, fluttering away from the pole */}
      <g transform={`translate(${L.flagX} ${flagTop}) scale(${L.inward} 1)`}>
        <g className="akw-flag">
          <path d={`M0 0 L ${fl} ${fl * 0.28} L ${fl * 0.42} ${fl * 0.4} L ${fl * 0.9} ${fl * 0.66} L 0 ${fl * 0.78} Z`} fill={SAFFRON} />
          <path d={`M0 0 L ${fl} ${fl * 0.28} L ${fl * 0.42} ${fl * 0.4}`} fill={SAFFRON_LIGHT} opacity={0.6} />
        </g>
      </g>
      {/* the lamp's flame in its niche */}
      <g transform={`translate(${L.nicheX} ${L.wallTop + L.wallH * 0.32 + L.wallH * 0.18})`}>
        <path className="akw-flame" d={`M0 0 C ${-L.wallH * 0.05} ${-L.wallH * 0.06} ${-L.wallH * 0.02} ${-L.wallH * 0.14} 0 ${-L.wallH * 0.19} C ${L.wallH * 0.02} ${-L.wallH * 0.14} ${L.wallH * 0.05} ${-L.wallH * 0.06} 0 0 Z`} fill="#FFD27A" />
        {motes.map((m, i) => (
          <circle key={i} className="akw-mote" cx={m.x} cy={m.y} r={1.3} fill="#FFE2A6"
            style={{ ['--t' as string]: `${m.t}s`, ['--d' as string]: `${m.d}s`, ['--dx' as string]: `${m.dx}px` } as React.CSSProperties} />
        ))}
      </g>
      {/* birds crossing high up */}
      {[0, 1, 2].map(i => (
        <g key={i} className="akw-bird" style={{
          ['--x0' as string]: `${L.inward > 0 ? -40 : W + 40}px`, ['--x1' as string]: `${L.inward > 0 ? W + 40 : -40}px`,
          ['--y0' as string]: `${H * (0.08 + i * 0.05)}px`, ['--y1' as string]: `${H * (0.04 + i * 0.06)}px`, ['--s' as string]: `${0.8 + i * 0.25}`,
          ['--t' as string]: `${20 + i * 5}s`, ['--d' as string]: `${i * 6 + 3}s`,
        } as React.CSSProperties}>
          <path className="akw-wing" d="M-8 0 Q -4 -5 0 0 Q 4 -5 8 0" stroke="#22182C" strokeWidth={1.8} fill="none" />
        </g>
      ))}
      {/* low mist along the far wall's foot and over the pit */}
      <g className="akw-mist" opacity={0.55}>
        <ellipse cx={W * 0.3} cy={L.wallBase} rx={W * 0.4} ry={L.wallH * 0.22} fill={rgba('#F4D8C8', 0.28)} />
        <ellipse cx={W * 0.78} cy={L.wallBase + 4} rx={W * 0.36} ry={L.wallH * 0.18} fill={rgba('#F4D8C8', 0.22)} />
        <ellipse cx={W * 0.5} cy={(L.wallBase + groundY) / 2} rx={W * 0.6} ry={L.wallH * 0.2} fill={rgba('#F6DCCB', 0.12)} />
      </g>
    </svg>
  );
}

/** The wrestlers on top of the back wall; each dand they throw their fists up and one calls the count. */
function WrestlersOnWall({ L, cheerKey, cheering: on, count, bigCheer }: { L: Layout; cheerKey: number; cheering: boolean; count: number; bigCheer: boolean }) {
  const h = L.wrestlerH;
  const w = h * (80 / 120);
  // Who cheers: everyone on a big one, otherwise two of them in turn.
  const cheering = (i: number) => on && cheerKey > 0 && (bigCheer || i === cheerKey % 5 || i === (cheerKey + 2) % 5);
  const caller = cheerKey % 5;
  return (
    <>
      {L.seats.map((x, i) => (
        <div key={i} className="absolute pointer-events-none" style={{ left: x - w / 2, top: L.wallTop - h * (74 / 120), width: w, height: h }}>
          <div key={cheering(i) ? `c${cheerKey}` : 'idle'} className={cheering(i) ? 'ak-cheer' : undefined} style={{ width: '100%', height: '100%', animationDelay: `${(i % 3) * 0.05}s` }}>
            <Wrestler look={WRESTLER_LOOKS[i % WRESTLER_LOOKS.length]} cheer={cheering(i)} />
          </div>
          {on && count > 0 && i === caller ? (
            <div key={`b${cheerKey}`} className="akw-bubble" style={{
              position: 'absolute', left: '50%', top: -h * 0.42, padding: `${Math.max(2, h * 0.04)}px ${Math.max(6, h * 0.1)}px`, borderRadius: 999,
              background: '#FFF4DE', color: MAROON, fontFamily: AKHADA_DISPLAY, fontWeight: 700, fontSize: Math.max(16, h * 0.3), lineHeight: 1,
              boxShadow: `0 4px 10px rgba(30, 10, 4, 0.4), 0 0 0 2px ${rgba(SAFFRON, 0.8)}`, whiteSpace: 'nowrap',
            }}>
              {count}!
            </div>
          ) : null}
        </div>
      ))}
    </>
  );
}

export default function AkhadaWorld(props: AkhadaWorldProps) {
  const { W, H, dawn, cheerKey, cheering, count, bigCheer = false, mood = 'dawn' } = props;
  const sunrise = mood === 'sunrise';
  const L = useMemo(() => layoutFor(props),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [props.W, props.H, props.groundY, props.horizonY, props.bodyPx, props.backSide]);
  const painting = useMemo(() => <StaticPainting {...props} L={L} />,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [L, props.W, props.H, props.groundY, props.horizonY, props.vanishX]);
  if (!W || !H) return null;
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none akw-in" style={{ background: EARTH_DARK }}>
      {painting}
      <Sunrise W={W} L={L} dawn={dawn} />
      <Moving W={W} H={H} L={L} groundY={props.groundY} />
      <div className="absolute pointer-events-none" style={{ left: L.backEdge + L.inward * L.wrestlerH * 2.2 - L.wrestlerH * 0.5, top: L.wallBase - L.wrestlerH * 0.9, width: L.wrestlerH * 0.5, height: L.wrestlerH }}>
        <Gadas style={{ width: '100%', height: '100%' }} />
      </div>
      <WrestlersOnWall L={L} cheerKey={cheerKey} cheering={cheering} count={count} bigCheer={bigCheer} />
      {/* at sunrise, the first light in long shafts through the dust */}
      {sunrise ? <SunBeams W={W} H={H} L={L} groundY={props.groundY} /> : null}
      {/* the dawn light falling warm across everything */}
      <div className="absolute inset-0 pointer-events-none" style={{ background: `linear-gradient(180deg, ${rgba(SKY_ROSE, 0.0)} 0%, ${rgba('#FFB070', (sunrise ? 0.16 : 0.10) + dawn * 0.12)} 60%, ${rgba(TEAK_DEEP, 0.18)} 100%)`, mixBlendMode: 'soft-light' }} />
      <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(120% 90% at 50% 40%, rgba(0,0,0,0) 55%, ${rgba(INK, 0.45)} 100%)` }} />
    </div>
  );
}
