'use client';

/**
 * chai-onam.tsx — Onam at Kozhikode, for Arm Curl Level 3 ("The Onam Rush"):
 * the festival things the platform, the stall and the finish wear.
 *
 *   KettleArt     the big festival kettle Chettan brings out, half as heavy
 *                 again as the usual jug: a round-bellied brass kettle with a
 *                 domed lid, a long spout, engraved bands and a string of
 *                 marigolds round its neck. Held by its handle at (0, 0), in
 *                 the same 100-unit box as the jug; its spout tip is
 *                 KETTLE_SPOUT.
 *   MarigoldSwag  a chendumalli garland, orange and yellow, sagging between
 *                 two points, with a tassel at each end.
 *   Thoranam      a string of kuruthola (tender coconut leaf) cut into a
 *                 fringe of pale strips and little woven stars.
 *   Pookalam      the flower carpet laid on the ground for Onam: rings of
 *                 green leaves, orange, yellow, white thumba, crimson and
 *                 purple petals round a lamp-gold centre.
 *   Nilavilakku   the tall brass oil lamp, its five wicks lit.
 *   Maveli        King Mahabali, who visits his people at Onam: a golden
 *                 crown, a great moustache, a round belly, a silk cloth and an
 *                 olakkuda (palm-leaf umbrella). Drawn like the rest of the
 *                 cast, 220 × 480, facing right.
 *   PetalShower   petals drifting down over the finish.
 *   PetalBurst    a handful of petals thrown up from a full glass.
 *
 * Only transform and opacity animate (CSS); nothing is filtered.
 */

import React, { useMemo } from 'react';
import { CHAI_BODY, CHAI_DISPLAY } from './chai-fonts';
import { BRASS, BRASS_DEEP, BRASS_LIGHT, FROTH, GOLD, GOLD_DEEP, GOLD_LIGHT, KASAVU, LEAF, TEAK_DEEP } from './chai-palette';

export const CHAI_ONAM_CSS = `
@keyframes co-flame { 0%, 100% { transform: scale(1, 1) rotate(-2deg); } 40% { transform: scale(0.92, 1.12) rotate(3deg); } 70% { transform: scale(1.05, 0.94) rotate(-1deg); } }
@keyframes co-glow { 0%, 100% { opacity: 0.75; } 50% { opacity: 1; } }
@keyframes co-fall { 0% { transform: translate(0, -12vh) rotate(0deg); opacity: 0; } 8% { opacity: 1; } 88% { opacity: 1; } 100% { transform: translate(var(--dx, 40px), 112vh) rotate(var(--rot, 540deg)); opacity: 0; } }
@keyframes co-flutter { 0%, 100% { transform: scaleX(1); } 50% { transform: scaleX(0.35); } }
@keyframes co-burst { 0% { transform: translate(0, 0) rotate(0deg) scale(0.4); opacity: 0; } 15% { opacity: 1; } 100% { transform: translate(var(--bx, 0px), var(--by, -80px)) rotate(var(--br, 220deg)) scale(1); opacity: 0; } }
@keyframes co-strip { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
@keyframes co-bless { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(-9deg); } }
@keyframes co-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-1.2%); } }
.co-flame { transform-box: fill-box; transform-origin: 50% 100%; animation: co-flame 0.9s ease-in-out infinite; }
.co-glow { animation: co-glow 1.8s ease-in-out infinite; }
.co-fall { animation: co-fall var(--dur, 7s) linear var(--delay, 0s) infinite both; }
.co-flutter { transform-box: fill-box; transform-origin: 50% 50%; animation: co-flutter var(--fl, 0.9s) ease-in-out infinite; }
.co-burst { animation: co-burst 1.3s cubic-bezier(.15,.7,.35,1) var(--bd, 0s) both; }
.co-strip { transform-box: fill-box; transform-origin: 50% 0%; animation: co-strip var(--sd, 4.6s) ease-in-out var(--sdl, 0s) infinite; }
.co-bless { transform-box: view-box; transform-origin: 160px 160px; animation: co-bless 1.6s ease-in-out infinite; }
.co-bob { animation: co-bob 3s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .co-flame, .co-glow, .co-flutter, .co-strip, .co-bless, .co-bob { animation: none !important; }
  .co-fall, .co-burst { animation: none !important; opacity: 0 !important; }
}
`;

/** Marigold orange, marigold yellow, and their deep shades. */
export const MARIGOLD = '#F28A1B';
export const MARIGOLD_DEEP = '#C9600E';
export const MARIGOLD_YELLOW = '#FFC21F';
export const MARIGOLD_YELLOW_DEEP = '#D99A0B';
export const KURUTHOLA = '#EFE4A2';
export const KURUTHOLA_DEEP = '#C9BD6A';
export const THUMBA = '#FBF8EE';
export const CRIMSON = '#B5173A';
export const PURPLE = '#7A3A9A';

/** A small seeded random source, so the festival looks the same every time. */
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

// ── the festival kettle ────────────────────────────────────────────────────

/** Where the kettle's spout ends, in its own units (the handle in the hand is at 0, 0). */
export const KETTLE_SPOUT = Object.freeze({ x: 94, y: -47 });
/** The jug's spout, for comparison (the layer's own jug). */
export const JUG_SPOUT = Object.freeze({ x: 68, y: -48 });
/** The kettle is drawn this much larger than the jug: it is half as heavy again. */
export const KETTLE_SCALE = 1.16;

/**
 * The big festival kettle, held by its handle at (0, 0), facing right, in the
 * jug's 100-unit box. `tag`: the weight on a brass tag ("5.4 kg"), or null.
 */
export function KettleArt({ tag = null, steamRef, id = 'co-kettle' }: { tag?: string | null; steamRef?: React.Ref<SVGGElement>; id?: string }) {
  const neck = [-24, -20, -16, -12, -8];
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-body`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={BRASS_DEEP} />
          <stop offset="0.22" stopColor={BRASS_LIGHT} />
          <stop offset="0.5" stopColor={BRASS} />
          <stop offset="0.85" stopColor={BRASS_DEEP} />
          <stop offset="1" stopColor="#6A4914" />
        </linearGradient>
        <radialGradient id={`${id}-shine`} cx="0.3" cy="0.3" r="0.6">
          <stop offset="0" stopColor="#FFF6D8" stopOpacity="0.85" />
          <stop offset="1" stopColor="#FFF6D8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={34} cy={50} rx={38} ry={6.5} fill="rgba(30, 14, 6, 0.2)" />
      {/* the handle in the hand */}
      <path d="M10 -32 C -22 -34 -24 30 8 32" stroke={BRASS_DEEP} strokeWidth={9.5} fill="none" strokeLinecap="round" />
      <path d="M10 -32 C -16 -32 -18 26 8 28" stroke={BRASS_LIGHT} strokeWidth={2.4} fill="none" strokeLinecap="round" opacity={0.7} />
      {/* the long spout, from low on the belly up and out */}
      <path d="M60 14 C 76 10 84 -10 90 -44 L 97 -48 L 98 -42 C 94 -14 86 14 64 28 Z" fill={`url(#${id}-body)`} stroke={BRASS_DEEP} strokeWidth={1.6} strokeLinejoin="round" />
      <path d="M68 12 C 78 4 84 -14 88 -36" stroke="rgba(255, 248, 220, 0.6)" strokeWidth={2.2} fill="none" strokeLinecap="round" />
      {/* the round belly */}
      <path d="M12 -22 C -8 -6 -8 30 8 46 L 62 46 C 78 30 78 -6 58 -22 C 46 -30 24 -30 12 -22 Z" fill={`url(#${id}-body)`} stroke={BRASS_DEEP} strokeWidth={1.8} strokeLinejoin="round" />
      <ellipse cx={22} cy={4} rx={24} ry={26} fill={`url(#${id}-shine)`} />
      {/* engraved bands with a row of beads between them */}
      <path d="M-2 4 C 20 12 50 12 74 4" stroke={BRASS_DEEP} strokeWidth={1.6} fill="none" opacity={0.7} />
      <path d="M0 16 C 22 24 48 24 72 16" stroke={BRASS_DEEP} strokeWidth={1.6} fill="none" opacity={0.7} />
      {[6, 16, 26, 36, 46, 56, 66].map((bx, i) => (
        <circle key={bx} cx={bx} cy={10 + Math.sin((i / 6) * Math.PI) * 6} r={1.8} fill={i % 2 ? GOLD_LIGHT : BRASS_DEEP} opacity={0.85} />
      ))}
      <path d="M6 40 L 64 40" stroke={BRASS_DEEP} strokeWidth={2} opacity={0.5} />
      {/* the neck ring and the domed lid with its knob */}
      <path d="M10 -24 C 22 -31 48 -31 60 -24 L 58 -20 C 46 -26 24 -26 12 -20 Z" fill={BRASS_LIGHT} stroke={BRASS_DEEP} strokeWidth={1.2} />
      <path d="M16 -28 C 18 -46 52 -46 54 -28 Z" fill={`url(#${id}-body)`} stroke={BRASS_DEEP} strokeWidth={1.4} />
      <path d="M22 -32 C 26 -42 38 -44 44 -40" stroke="rgba(255,250,225,0.7)" strokeWidth={2} fill="none" strokeLinecap="round" />
      <circle cx={35} cy={-47} r={5} fill={BRASS} stroke={BRASS_DEEP} strokeWidth={1.2} />
      <circle cx={33.6} cy={-48.4} r={1.6} fill="#FFF6D8" opacity={0.8} />
      {/* marigolds strung round the neck, a loop hanging at the front */}
      {neck.map((nx, i) => (
        <circle key={nx} cx={35 + nx * -1.1 + 6} cy={-22 + Math.abs(i - 2) * 0.6} r={3.4} fill={i % 2 ? MARIGOLD_YELLOW : MARIGOLD} stroke={i % 2 ? MARIGOLD_YELLOW_DEEP : MARIGOLD_DEEP} strokeWidth={0.6} />
      ))}
      {[0, 1, 2, 3].map(i => (
        <circle key={`l${i}`} cx={58 + i * 1.5} cy={-18 + i * 5.2} r={3} fill={i % 2 ? MARIGOLD : MARIGOLD_YELLOW} stroke={i % 2 ? MARIGOLD_DEEP : MARIGOLD_YELLOW_DEEP} strokeWidth={0.6} />
      ))}
      <path d="M62 2 L 60 8 L 65 6 Z" fill={LEAF} />
      {/* steam over the lid while it stands upright */}
      <g ref={steamRef}>
        {[0, 1, 2].map(i => (
          <ellipse key={i} className="st-steam" cx={30 + i * 6} cy={-60} rx={6} ry={8.4} fill="rgba(255, 252, 244, 0.55)"
            style={{ ['--delay' as string]: `${(i * 1.1).toFixed(2)}s`, ['--sx' as string]: `${(i - 1) * 9}px`, ['--sy' as string]: '-50px', ['--dur' as string]: `${(3.2 + i * 0.4).toFixed(1)}s` }} />
        ))}
      </g>
      {tag ? (
        <g>
          {/* the weight on a brass tag, tied to the handle */}
          <path d="M-10 -22 C -20 -14 -22 -2 -18 6" stroke={TEAK_DEEP} strokeWidth={1.4} fill="none" />
          <circle cx={-18} cy={17} r={13} fill={BRASS_LIGHT} stroke={BRASS_DEEP} strokeWidth={1.6} />
          <circle cx={-18} cy={6.4} r={1.6} fill={BRASS_DEEP} />
          <text x={-18} y={21.5} textAnchor="middle" fontFamily={CHAI_BODY} fontWeight={800} fontSize={8.4} fill={TEAK_DEEP}>{tag.replace(' kg', '')}</text>
          <text x={-18} y={12.6} textAnchor="middle" fontFamily={CHAI_BODY} fontWeight={800} fontSize={4.6} fill={TEAK_DEEP} letterSpacing={0.4}>KG</text>
        </g>
      ) : null}
    </g>
  );
}

// ── garlands and leaf fringes ─────────────────────────────────────────────

/** A point along a quadratic curve. */
function qp(p0: [number, number], c: [number, number], p1: [number, number], t: number): [number, number] {
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]];
}

/** A marigold garland sagging from (x0, y0) to (x1, y1) by `sag`, its flowers `r` across. */
export function MarigoldSwag({ x0, y0, x1, y1, sag, r, tassels = true }: { x0: number; y0: number; x1: number; y1: number; sag: number; r: number; tassels?: boolean }) {
  const p0: [number, number] = [x0, y0];
  const p1: [number, number] = [x1, y1];
  const c: [number, number] = [(x0 + x1) / 2, (y0 + y1) / 2 + sag * 2];
  const len = Math.hypot(x1 - x0, y1 - y0) + sag;
  const n = Math.max(3, Math.round(len / (r * 1.55)));
  return (
    <g>
      <path d={`M${x0} ${y0} Q ${c[0]} ${c[1]} ${x1} ${y1}`} stroke="rgba(70, 40, 10, 0.55)" strokeWidth={Math.max(1, r * 0.18)} fill="none" />
      {Array.from({ length: n + 1 }, (_, i) => {
        const [x, y] = qp(p0, c, p1, i / n);
        const yellow = i % 3 === 1;
        return (
          <g key={i}>
            <circle cx={x} cy={y + r * 0.12} r={r * 0.62} fill={yellow ? MARIGOLD_YELLOW_DEEP : MARIGOLD_DEEP} />
            <circle cx={x} cy={y} r={r * 0.58} fill={yellow ? MARIGOLD_YELLOW : MARIGOLD} />
            <circle cx={x - r * 0.16} cy={y - r * 0.16} r={r * 0.2} fill="rgba(255, 240, 190, 0.6)" />
          </g>
        );
      })}
      {tassels
        ? [p0, p1].map(([x, y], i) => (
          <g key={`t${i}`}>
            {[0, 1, 2].map(k => (
              <circle key={k} cx={x} cy={y + r * (0.9 + k * 0.95)} r={r * (0.5 - k * 0.06)} fill={k % 2 ? MARIGOLD_YELLOW : MARIGOLD} stroke={k % 2 ? MARIGOLD_YELLOW_DEEP : MARIGOLD_DEEP} strokeWidth={0.6} />
            ))}
            <path d={`M${x - r * 0.5} ${y + r * 3.4} L ${x} ${y + r * 4.4} L ${x + r * 0.5} ${y + r * 3.4} Z`} fill={LEAF} />
          </g>
        ))
        : null}
    </g>
  );
}

/** A string of kuruthola cut into a fringe, from x0 to x1 at y, strips about `len` long. */
export function Thoranam({ x0, x1, y, len, seed = 3, sway = true }: { x0: number; x1: number; y: number; len: number; seed?: number; sway?: boolean }) {
  const strips = useMemo(() => {
    const r = rng(seed);
    const step = Math.max(4, len * 0.28);
    const n = Math.max(2, Math.floor(Math.abs(x1 - x0) / step));
    return Array.from({ length: n }, (_, i) => ({ x: Math.min(x0, x1) + (i + 0.5) * step, l: len * (0.6 + r() * 0.5), w: step * (0.55 + r() * 0.2), star: i % 6 === 3 }));
  }, [x0, x1, len, seed]);
  return (
    <g>
      <path d={`M${x0} ${y} L ${x1} ${y}`} stroke={KURUTHOLA_DEEP} strokeWidth={Math.max(1.4, len * 0.07)} />
      {strips.map((s, i) => (
        <g key={i} className={sway ? 'co-strip' : undefined} style={sway ? { ['--sd' as string]: `${4 + (i % 4) * 0.6}s`, ['--sdl' as string]: `${-(i % 7) * 0.5}s` } as React.CSSProperties : undefined}>
          <path d={`M${s.x - s.w / 2} ${y} L ${s.x + s.w / 2} ${y} L ${s.x + s.w * 0.08} ${y + s.l} L ${s.x - s.w * 0.08} ${y + s.l * 0.92} Z`} fill={i % 2 ? KURUTHOLA : '#F6EDB8'} stroke={KURUTHOLA_DEEP} strokeWidth={0.5} />
          {s.star ? (
            <g transform={`translate(${s.x} ${y + s.l * 0.55})`}>
              <path d={`M0 ${-len * 0.22} L ${len * 0.07} ${-len * 0.07} L ${len * 0.22} 0 L ${len * 0.07} ${len * 0.07} L 0 ${len * 0.22} L ${-len * 0.07} ${len * 0.07} L ${-len * 0.22} 0 L ${-len * 0.07} ${-len * 0.07} Z`} fill="#F7EFC0" stroke={KURUTHOLA_DEEP} strokeWidth={0.6} />
              <circle r={len * 0.05} fill={MARIGOLD} />
            </g>
          ) : null}
        </g>
      ))}
    </g>
  );
}

// ── the pookalam ──────────────────────────────────────────────────────────

/** Petals round a ring: `n` pointed petals from radius r0 to r1. */
function petalRing(n: number, r0: number, r1: number, w: number, rot = 0): string {
  const parts: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + rot) / n) * Math.PI * 2;
    const b = a + (Math.PI / n) * w;
    const c = a - (Math.PI / n) * w;
    const tip = [Math.cos(a) * r1, Math.sin(a) * r1];
    const l = [Math.cos(c) * r0, Math.sin(c) * r0];
    const rr = [Math.cos(b) * r0, Math.sin(b) * r0];
    const mid = (r0 + r1) / 2;
    const cl = [Math.cos(c) * mid * 1.02, Math.sin(c) * mid * 1.02];
    const cr = [Math.cos(b) * mid * 1.02, Math.sin(b) * mid * 1.02];
    parts.push(`M${l[0].toFixed(1)} ${l[1].toFixed(1)} Q ${cl[0].toFixed(1)} ${cl[1].toFixed(1)} ${tip[0].toFixed(1)} ${tip[1].toFixed(1)} Q ${cr[0].toFixed(1)} ${cr[1].toFixed(1)} ${rr[0].toFixed(1)} ${rr[1].toFixed(1)} Z`);
  }
  return parts.join(' ');
}

/**
 * The flower carpet, centred at (0, 0), `r` across (radius), seen from above.
 * Squash it with a transform to lay it on the ground.
 */
export function PookalamArt({ r = 100, id = 'co-pk' }: { r?: number; id?: string }) {
  const s = r / 100;
  return (
    <g transform={`scale(${s})`}>
      <defs>
        <radialGradient id={`${id}-centre`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFF3B0" />
          <stop offset="1" stopColor={MARIGOLD_YELLOW} />
        </radialGradient>
      </defs>
      {/* the edge: green leaves (thumba and mango leaves) */}
      <circle r={100} fill="#2E6B3A" />
      <path d={petalRing(36, 88, 100, 0.8)} fill="#3F8A48" />
      {/* orange, with a scalloped edge */}
      <circle r={88} fill={MARIGOLD} />
      <path d={petalRing(24, 74, 88, 0.95)} fill={MARIGOLD_DEEP} />
      {/* yellow */}
      <circle r={74} fill={MARIGOLD_YELLOW} />
      <path d={petalRing(16, 52, 74, 0.7, 0.5)} fill={MARIGOLD} opacity={0.9} />
      {/* white thumba, with crimson petals laid on it */}
      <circle r={52} fill={THUMBA} />
      <path d={petalRing(16, 30, 52, 0.55)} fill={CRIMSON} />
      <path d={petalRing(16, 36, 52, 0.4, 0.5)} fill={PURPLE} opacity={0.9} />
      {/* the heart: yellow, a ring of orange dots, a crimson star */}
      <circle r={30} fill={`url(#${id}-centre)`} />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <circle key={i} cx={Math.cos(a) * 24} cy={Math.sin(a) * 24} r={3.4} fill={MARIGOLD} />;
      })}
      <path d={petalRing(8, 4, 18, 0.7)} fill={CRIMSON} />
      <circle r={5} fill={GOLD_LIGHT} stroke={MARIGOLD_DEEP} strokeWidth={1} />
      {/* a little shine on the petals */}
      <circle r={96} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={6} />
    </g>
  );
}

// ── the nilavilakku ────────────────────────────────────────────────────────

/** The tall brass oil lamp, standing at (x, y), `h` tall, its five wicks lit. */
export function Nilavilakku({ x, y, h, id = 'co-lamp' }: { x: number; y: number; h: number; id?: string }) {
  const s = h / 200;
  const wicks = [-30, -15, 0, 15, 30];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <defs>
        <linearGradient id={`${id}-brass`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={BRASS_DEEP} />
          <stop offset="0.35" stopColor={BRASS_LIGHT} />
          <stop offset="0.6" stopColor={BRASS} />
          <stop offset="1" stopColor={BRASS_DEEP} />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFF4C8" stopOpacity="0.9" />
          <stop offset="0.35" stopColor="#FFC860" stopOpacity="0.35" />
          <stop offset="1" stopColor="#FFB040" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={0} cy={-2} rx={44} ry={7} fill="rgba(30, 14, 6, 0.35)" />
      {/* the base, in tiers */}
      <path d="M-40 0 C -40 -10 -26 -16 -14 -18 L 14 -18 C 26 -16 40 -10 40 0 Z" fill={`url(#${id}-brass)`} stroke={BRASS_DEEP} strokeWidth={1.6} />
      <path d="M-22 -18 C -22 -26 -10 -30 -6 -32 L 6 -32 C 10 -30 22 -26 22 -18 Z" fill={`url(#${id}-brass)`} stroke={BRASS_DEEP} strokeWidth={1.4} />
      {/* the stem with its rings */}
      <rect x={-5} y={-142} width={10} height={112} fill={`url(#${id}-brass)`} stroke={BRASS_DEEP} strokeWidth={1.2} />
      {[-50, -84, -118].map(ry => <ellipse key={ry} cx={0} cy={ry} rx={11} ry={5} fill={`url(#${id}-brass)`} stroke={BRASS_DEEP} strokeWidth={1.2} />)}
      {/* the oil bowl */}
      <path d="M-44 -150 C -40 -136 -20 -128 0 -128 C 20 -128 40 -136 44 -150 Z" fill={`url(#${id}-brass)`} stroke={BRASS_DEEP} strokeWidth={1.6} />
      <ellipse cx={0} cy={-150} rx={44} ry={6} fill={BRASS_LIGHT} stroke={BRASS_DEEP} strokeWidth={1.2} />
      <ellipse cx={0} cy={-150} rx={36} ry={3.8} fill="#8A5A14" opacity={0.8} />
      {/* the finial: a little bird on top */}
      <path d="M-3 -150 L -3 -170 L 3 -170 L 3 -150 Z" fill={BRASS_DEEP} />
      <path d="M-8 -172 C -8 -184 6 -188 10 -180 L 16 -180 L 10 -176 C 8 -170 0 -168 -8 -172 Z" fill={`url(#${id}-brass)`} stroke={BRASS_DEEP} strokeWidth={1} />
      {/* five flames at the rim */}
      <circle className="co-glow" cx={0} cy={-162} r={74} fill={`url(#${id}-glow)`} />
      {wicks.map((wx, i) => (
        <g key={wx} transform={`translate(${wx} ${-150 - Math.abs(wx) * 0.05})`}>
          <path className="co-flame" style={{ animationDelay: `${-i * 0.17}s` }} d="M0 0 C -6 -6 -5 -14 0 -24 C 5 -14 6 -6 0 0 Z" fill="#FFB43A" />
          <path className="co-flame" style={{ animationDelay: `${-i * 0.17 - 0.1}s` }} d="M0 -1 C -3 -5 -2.5 -10 0 -16 C 2.5 -10 3 -5 0 -1 Z" fill="#FFF3C0" />
        </g>
      ))}
    </g>
  );
}

// ── Maveli ─────────────────────────────────────────────────────────────────

/**
 * King Mahabali at Onam, facing right, 220 × 480, feet at the bottom; the
 * palm-leaf umbrella rises above the box (draw with overflow visible).
 * `pose`: 'chai' holds up a glass of tea; 'wave' blesses with a raised palm.
 */
export function Maveli({ pose = 'chai', style, id = 'co-mv' }: { pose?: 'chai' | 'wave'; style?: React.CSSProperties; id?: string }) {
  const SKIN = '#B07A4E';
  const SKIN_SHADE = '#8C5A36';
  return (
    <svg viewBox="0 -70 220 550" preserveAspectRatio="xMidYMax meet" style={style} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={GOLD_DEEP} />
          <stop offset="0.4" stopColor={GOLD_LIGHT} />
          <stop offset="0.7" stopColor={GOLD} />
          <stop offset="1" stopColor={GOLD_DEEP} />
        </linearGradient>
        <linearGradient id={`${id}-mundu`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#E9DFC4" />
          <stop offset="0.5" stopColor="#FFF9EA" />
          <stop offset="1" stopColor="#E2D6B8" />
        </linearGradient>
        <radialGradient id={`${id}-belly`} cx="0.45" cy="0.4" r="0.6">
          <stop offset="0" stopColor="#C99366" />
          <stop offset="1" stopColor={SKIN_SHADE} />
        </radialGradient>
        <radialGradient id={`${id}-leaf`} cx="0.5" cy="0.2" r="0.8">
          <stop offset="0" stopColor="#F2DC9A" />
          <stop offset="1" stopColor="#C9A24E" />
        </radialGradient>
      </defs>
      <g className="co-bob">
        {/* the olakkuda: palm-leaf umbrella, its handle in the back hand */}
        <path d="M70 -40 L 64 236" stroke="#6E4A22" strokeWidth={6} strokeLinecap="round" />
        <path d="M-24 -6 C -10 -58 140 -66 162 -12 C 120 -20 30 -20 -24 -6 Z" fill={`url(#${id}-leaf)`} stroke="#9C7A32" strokeWidth={1.6} />
        {Array.from({ length: 11 }, (_, i) => {
          const t = i / 10;
          const ex = -24 + t * 186;
          const ey = -6 - Math.sin(t * Math.PI) * 8 + (t - 0.5) * -6;
          return <path key={i} d={`M70 -50 L ${ex.toFixed(1)} ${ey.toFixed(1)}`} stroke="#A9853A" strokeWidth={1.1} opacity={0.8} />;
        })}
        <path d="M-24 -6 C 30 -20 120 -20 162 -12" stroke={CRIMSON} strokeWidth={4} fill="none" />
        {Array.from({ length: 14 }, (_, i) => {
          const x = -20 + i * 13;
          return <path key={`f${i}`} d={`M${x} ${-8 - Math.sin((i / 13) * Math.PI) * 6} l 3 10 l 3 -10`} stroke={GOLD_DEEP} strokeWidth={1.4} fill="none" />;
        })}
        <circle cx={70} cy={-52} r={5} fill={GOLD} stroke={GOLD_DEEP} strokeWidth={1} />

        {/* the silk mundu, gold-bordered, to the feet */}
        <path d="M58 270 L 170 270 C 176 340 180 410 182 476 L 46 476 C 48 410 52 340 58 270 Z" fill={`url(#${id}-mundu)`} />
        <path d="M48 446 L 182 446 L 182 462 L 48 462 Z" fill={`url(#${id}-gold)`} />
        <path d="M134 272 C 138 340 141 410 143 476" stroke={GOLD} strokeWidth={6} fill="none" />
        {/* the waist sash, crimson with gold */}
        <path d="M54 258 C 90 270 140 270 174 258 L 176 282 C 140 292 90 292 56 282 Z" fill={CRIMSON} />
        <path d="M56 270 C 92 282 140 282 175 270" stroke={GOLD_LIGHT} strokeWidth={2.4} fill="none" />

        {/* the back arm, holding the umbrella */}
        <path d="M78 150 L 60 196 L 64 232" stroke={SKIN} strokeWidth={18} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx={64} cy={234} r={10} fill={SKIN} stroke={SKIN_SHADE} strokeWidth={1} />
        <rect x={64} y={176} width={18} height={9} rx={4} fill={`url(#${id}-gold)`} transform="rotate(-62 73 180)" />

        {/* chest and the great round belly */}
        <path d="M74 140 C 92 128 140 128 160 142 C 182 180 186 236 170 270 L 58 270 C 46 236 52 180 74 140 Z" fill={`url(#${id}-belly)`} />
        <ellipse cx={122} cy={236} rx={58} ry={44} fill="#C38A5C" opacity={0.45} />
        <path d="M124 240 C 126 244 126 248 123 250" stroke={SKIN_SHADE} strokeWidth={2} fill="none" />
        {/* the silk angavastram across the chest */}
        <path d="M78 136 C 100 170 140 214 172 236 L 164 252 C 132 228 96 186 72 148 Z" fill="#D63A63" />
        <path d="M78 136 C 100 170 140 214 172 236" stroke={GOLD_LIGHT} strokeWidth={3} fill="none" />
        {/* the necklaces: gold, with red stones */}
        <path d="M90 140 C 100 168 140 170 152 142" stroke={`url(#${id}-gold)`} strokeWidth={5} fill="none" />
        <path d="M86 144 C 96 192 146 194 158 146" stroke={`url(#${id}-gold)`} strokeWidth={4} fill="none" />
        {[0.2, 0.4, 0.6, 0.8].map(t => {
          const x = 86 + t * 72;
          const y = 146 + Math.sin(t * Math.PI) * 44;
          return <circle key={t} cx={x} cy={y} r={3.4} fill={CRIMSON} stroke={GOLD_DEEP} strokeWidth={1} />;
        })}
        <path d="M118 188 L 124 200 L 130 188 Z" fill={`url(#${id}-gold)`} stroke={GOLD_DEEP} strokeWidth={1} />

        {/* the head */}
        <path d="M106 108 L 108 136 L 132 136 L 132 108 Z" fill={SKIN_SHADE} />
        <ellipse cx={120} cy={86} rx={32} ry={34} fill={SKIN} />
        <ellipse cx={128} cy={72} rx={12} ry={8} fill="#C99366" opacity={0.6} />
        <path d="M90 92 C 86 76 90 64 98 60 C 94 74 96 86 100 98 Z" fill="#241812" />
        {/* the ear and its great gold ring */}
        <ellipse cx={102} cy={90} rx={7} ry={10} fill={SKIN_SHADE} />
        <circle cx={101} cy={106} r={7} fill="none" stroke={`url(#${id}-gold)`} strokeWidth={3.4} />
        {/* eye, brow, nose */}
        <path d="M128 74 C 134 70 142 70 146 74" stroke="#241812" strokeWidth={3.6} strokeLinecap="round" fill="none" />
        <ellipse cx={137} cy={81} rx={3.4} ry={3.8} fill="#1E140E" />
        <circle cx={138} cy={80} r={1} fill="#FFFFFF" />
        <path d="M145 80 C 153 90 154 96 148 99 C 145 100 142 99 142 99" fill={SKIN} stroke={SKIN_SHADE} strokeWidth={1.4} />
        {/* the great moustache, curled up at both ends */}
        <path d="M120 104 C 128 96 146 96 152 103 C 160 98 168 92 170 84 C 174 92 168 106 154 110 C 146 106 136 106 128 110 C 118 114 108 108 106 98 C 110 104 116 106 120 104 Z" fill="#1E140E" />
        <path d="M134 116 C 139 119 144 118 147 114" stroke="#5A2E1E" strokeWidth={2} strokeLinecap="round" fill="none" />
        {/* the sandal-paste mark */}
        <path d="M144 62 L 145 70" stroke="#F3E2A8" strokeWidth={3} strokeLinecap="round" />
        <circle cx={144.5} cy={66} r={1.6} fill={CRIMSON} />
        {/* the crown: a tall kireedam in tiers, gems, a peak */}
        <path d="M88 58 L 152 58 L 148 44 L 92 44 Z" fill={`url(#${id}-gold)`} stroke={GOLD_DEEP} strokeWidth={1.4} />
        <path d="M92 44 L 148 44 L 140 20 L 100 20 Z" fill={`url(#${id}-gold)`} stroke={GOLD_DEEP} strokeWidth={1.4} />
        <path d="M100 20 L 140 20 L 128 -4 L 112 -4 Z" fill={`url(#${id}-gold)`} stroke={GOLD_DEEP} strokeWidth={1.4} />
        <path d="M112 -4 L 128 -4 L 120 -22 Z" fill={`url(#${id}-gold)`} stroke={GOLD_DEEP} strokeWidth={1.4} />
        <circle cx={120} cy={-24} r={4} fill={CRIMSON} stroke={GOLD_DEEP} strokeWidth={1} />
        {[[104, 51], [120, 51], [136, 51]].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r={4} fill={i === 1 ? '#2E8A57' : CRIMSON} stroke={GOLD_DEEP} strokeWidth={1} />
        ))}
        {[[110, 32], [130, 32], [120, 8]].map(([cx, cy], i) => (
          <circle key={`g${i}`} cx={cx} cy={cy} r={3.2} fill={i === 2 ? '#2E8A57' : CRIMSON} stroke={GOLD_DEEP} strokeWidth={0.8} />
        ))}
        <path d="M86 58 C 76 64 74 76 80 84" stroke={`url(#${id}-gold)`} strokeWidth={4} fill="none" strokeLinecap="round" />

        {/* the front arm */}
        {pose === 'chai' ? (
          <g>
            <path d="M156 152 L 182 196 L 176 150" stroke={SKIN} strokeWidth={18} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <rect x={170} y={180} width={18} height={9} rx={4} fill={`url(#${id}-gold)`} transform="rotate(68 179 184)" />
            <circle cx={176} cy={146} r={10} fill={SKIN} stroke={SKIN_SHADE} strokeWidth={1} />
            {/* a glass of chai, raised */}
            <g transform="translate(178 140)">
              <path d="M-10 -30 L 10 -30 L 8 2 L -8 2 Z" fill="#C98B55" />
              <path d="M-10 -30 L 10 -30 L 9.4 -23 L -9.4 -23 Z" fill={FROTH} />
              <path d="M-11 -32 L 11 -32 L 9 3 L -9 3 Z" fill="rgba(235, 248, 250, 0.18)" stroke="rgba(255,255,255,0.95)" strokeWidth={1.8} strokeLinejoin="round" />
              <path d="M-6 -25 L -5 -3" stroke="rgba(255,255,255,0.6)" strokeWidth={1.8} strokeLinecap="round" />
              {[0, 1].map(i => (
                <ellipse key={i} className="st-steam" cx={-3 + i * 7} cy={-38} rx={4} ry={6} fill="rgba(255, 252, 244, 0.6)"
                  style={{ ['--delay' as string]: `${i * 1.2}s`, ['--sx' as string]: `${(i - 0.5) * 8}px`, ['--sy' as string]: '-36px', ['--dur' as string]: '3s' }} />
              ))}
            </g>
          </g>
        ) : (
          <g className="co-bless">
            <path d="M156 152 L 184 182 L 192 132" stroke={SKIN} strokeWidth={18} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <path d="M184 120 C 180 108 184 100 192 100 C 200 100 204 110 200 122 L 196 132 L 186 132 Z" fill={SKIN} stroke={SKIN_SHADE} strokeWidth={1} />
          </g>
        )}
      </g>
    </svg>
  );
}

// ── petals ─────────────────────────────────────────────────────────────────

const PETAL_TONES = [MARIGOLD, MARIGOLD_YELLOW, THUMBA, CRIMSON, MARIGOLD, '#F6A93B'];

/** Petals drifting down over the whole screen (the finish). */
export function PetalShower({ n = 36, seed = 11 }: { n?: number; seed?: number }) {
  const petals = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: n }, (_, i) => ({
      left: r() * 100,
      size: 10 + r() * 14,
      dur: 5.5 + r() * 4.5,
      delay: -r() * 9,
      dx: (r() - 0.5) * 180,
      rot: (r() < 0.5 ? -1 : 1) * (360 + r() * 540),
      fl: 0.6 + r() * 0.8,
      tone: PETAL_TONES[i % PETAL_TONES.length],
      round: r() < 0.35,
    }));
  }, [n, seed]);
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true" style={{ zIndex: 45 }}>
      {petals.map((p, i) => (
        <div
          key={i}
          className="co-fall"
          style={{ position: 'absolute', top: 0, left: `${p.left}%`, width: p.size, height: p.size, ['--dur' as string]: `${p.dur}s`, ['--delay' as string]: `${p.delay}s`, ['--dx' as string]: `${p.dx}px`, ['--rot' as string]: `${p.rot}deg` } as React.CSSProperties}
        >
          <svg viewBox="-10 -10 20 20" width={p.size} height={p.size} style={{ display: 'block', overflow: 'visible' }}>
            <g className="co-flutter" style={{ ['--fl' as string]: `${p.fl}s` } as React.CSSProperties}>
              {p.round ? (
                <circle r={6} fill={p.tone} stroke="rgba(120, 50, 0, 0.25)" strokeWidth={0.8} />
              ) : (
                <path d="M0 -9 C 6 -5 6 5 0 9 C -6 5 -6 -5 0 -9 Z" fill={p.tone} stroke="rgba(120, 50, 0, 0.22)" strokeWidth={0.8} />
              )}
            </g>
          </svg>
        </div>
      ))}
    </div>
  );
}

/** A handful of petals thrown up from (x, y) in screen pixels, once (key it per pour). */
export function PetalBurst({ x, y, size }: { x: number; y: number; size: number }) {
  const bits = useMemo(() => Array.from({ length: 9 }, (_, i) => {
    const a = -Math.PI * (0.12 + (0.76 * i) / 8);
    const v = size * (1.1 + (i % 3) * 0.35);
    return { bx: Math.cos(a) * v, by: Math.sin(a) * v, br: (i % 2 ? 1 : -1) * (160 + i * 30), tone: PETAL_TONES[i % PETAL_TONES.length], d: (i % 4) * 0.03 };
  }), [size]);
  const p = Math.max(8, size * 0.16);
  return (
    <div className="absolute pointer-events-none" aria-hidden="true" style={{ left: x, top: y, width: 0, height: 0, zIndex: 28 }}>
      {bits.map((b, i) => (
        <div key={i} className="co-burst" style={{ position: 'absolute', left: -p / 2, top: -p / 2, width: p, height: p, ['--bx' as string]: `${b.bx.toFixed(0)}px`, ['--by' as string]: `${b.by.toFixed(0)}px`, ['--br' as string]: `${b.br}deg`, ['--bd' as string]: `${b.d}s` } as React.CSSProperties}>
          <svg viewBox="-10 -10 20 20" width={p} height={p} style={{ display: 'block' }}>
            <path d="M0 -9 C 6 -5 6 5 0 9 C -6 5 -6 -5 0 -9 Z" fill={b.tone} />
          </svg>
        </div>
      ))}
    </div>
  );
}

// ── the greeting ──────────────────────────────────────────────────────────

/** A cloth banner, ഓണാശംസകൾ · HAPPY ONAM, hung by two cords from (x, y), `w` wide (SVG units). */
export function OnamBanner({ x, y, w, drop = 20 }: { x: number; y: number; w: number; drop?: number }) {
  const h = w * 0.34;
  const top = y + drop;
  const scallops = 9;
  return (
    <g>
      <path d={`M${x - w * 0.42} ${y} L ${x - w * 0.42} ${top} M${x + w * 0.42} ${y} L ${x + w * 0.42} ${top}`} stroke="#3A2A20" strokeWidth={2} />
      <rect x={x - w / 2} y={top} width={w} height={h} rx={4} fill={CRIMSON} />
      <rect x={x - w / 2 + 6} y={top + 6} width={w - 12} height={h - 12} rx={3} fill="none" stroke={GOLD_LIGHT} strokeWidth={2.4} />
      <rect x={x - w / 2 + 11} y={top + 11} width={w - 22} height={h - 22} rx={2} fill="none" stroke={GOLD} strokeWidth={1} opacity={0.8} />
      {Array.from({ length: scallops }, (_, i) => {
        const sx = x - w / 2 + (w / scallops) * (i + 0.5);
        return <path key={i} d={`M${sx - w / scallops / 2} ${top + h} Q ${sx} ${top + h + w * 0.05} ${sx + w / scallops / 2} ${top + h} Z`} fill={GOLD} />;
      })}
      <text x={x} y={top + h * 0.47} textAnchor="middle" fontFamily={CHAI_DISPLAY} fontWeight={800} fontSize={h * 0.36} fill={KASAVU}>ഓണാശംസകൾ</text>
      <text x={x} y={top + h * 0.8} textAnchor="middle" fontFamily={CHAI_DISPLAY} fontWeight={800} fontSize={h * 0.2} letterSpacing={h * 0.04} fill={GOLD_LIGHT}>HAPPY ONAM</text>
      <MarigoldSwag x0={x - w / 2} y0={top} x1={x + w / 2} y1={top} sag={h * 0.18} r={w * 0.028} />
    </g>
  );
}

/** The ending's art: Maveli in a ring of light over a pookalam. */
export function MaveliMedallion({ size }: { size: number }) {
  // The pookalam lies flat under him: squashed to 0.36 of its height, so its box is 220 × 80.
  const pkH = (size * 80) / 220;
  return (
    <div style={{ position: 'relative', width: size, height: size * 1.3 }}>
      <div className="co-glow" style={{ position: 'absolute', left: '-14%', right: '-14%', top: '2%', height: '84%', borderRadius: 999, background: 'radial-gradient(circle, rgba(255, 214, 120, 0.75), rgba(255, 214, 120, 0) 68%)' }} />
      <svg viewBox="-110 -40 220 80" width={size} height={pkH} style={{ position: 'absolute', left: 0, bottom: 0, overflow: 'visible' }} aria-hidden="true">
        <g transform="scale(1 0.36)">
          <PookalamArt r={104} id="co-end-pk" />
        </g>
      </svg>
      <Maveli pose="chai" id="co-end-mv" style={{ position: 'absolute', left: '-6%', bottom: pkH * 0.42, width: '112%', height: `calc(100% - ${(pkH * 0.42).toFixed(0)}px)`, overflow: 'visible' }} />
    </div>
  );
}

