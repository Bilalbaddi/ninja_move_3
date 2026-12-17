'use client';

/**
 * mango-orchard.tsx — Grandfather's mango orchard in Ratnagiri, in May, a few
 * days before the monsoon, painted round the player. Above the video, below
 * the canvas; not mirrored; never interactive.
 *
 * Only the edges are painted. The middle of the screen, where the player
 * jumps and squats, stays clear (the hanging mango itself is drawn on the
 * canvas, exactly above their head):
 *
 *   top      the canopy of an old Alphonso tree: long glossy leaves in
 *            drooping whorls, a flush of copper-red new leaves, ripe fruit
 *            hanging in twos and threes; heavy pre-monsoon cloud behind it
 *   left     other trees in the warm haze; a red laterite compound wall with
 *            two bonnet macaques on it, one eating a stolen mango
 *   right    a coconut palm in the haze; Grandfather in his white kurta and
 *            cap, a red gamcha on his shoulder, holding the long bamboo
 *            picking pole; the straw-lined bamboo basket at his feet
 *   all      warm late-afternoon light through the leaves, drifting pollen,
 *            a butterfly, a fine grain
 *
 * The orchard answers the round: a mango dropping into the basket, a golden
 * glow and Grandfather's raised hand for a steady landing, a monkey dashing
 * in to snatch a mango on a stumble, and the story cards.
 *
 * Pure SVG and CSS, drawn once; only cheap transforms animate. Every motion
 * stops under prefers-reduced-motion.
 */
import React, { useEffect, useRef, useState } from 'react';
import type { MangoCaption } from '@/lib/mango-season/mango-round';
import type { MangoStage } from '@/lib/mango-season/mango-hud';
import {
  BAMBOO, BAMBOO_DARK, BARK, BARK_LIGHT, COTTON, CORAL, INK, LATERITE, LATERITE_DARK, LATERITE_LIGHT, LEAF, LEAF_COPPER,
  LEAF_DEEP, LEAF_LIGHT, MANGO_BLUSH, MANGO_GOLD, MANGO_SAFFRON, STRAW, mangoRgba,
} from '@/lib/mango-season/mango-palette';
import { MANGO_SERIF } from './mango-fonts';

export type MangoScene = 'low-branches' | 'heavy-bough' | 'before-rain';

export interface MangoOrchardProps {
  scene: MangoScene;
  /** The story card, or null. */
  caption: MangoCaption | null;
  /** The ending, every mango golden: Grandfather's blessing. */
  allGolden: boolean;
  ending: boolean;
  basket: number;
  snatchKey: number;
  snatchFrom: 'hands' | 'basket';
  goldenKey: number;
  basketKey: number;
  /** Tracking is held: the orchard steps back a little. */
  held: boolean;
  /** The mango being gathered (1-based) and how many in all; scenes that change as the round goes on read them. */
  mango?: number;
  total?: number;
  /** Mangoes the monkeys have taken so far. */
  snatched?: number;
  /** The round's stage ('intro' before play). */
  stage?: MangoStage;
}

// ---------------------------------------------------------------------------
// Deterministic randomness, so the art never changes between renders
// ---------------------------------------------------------------------------

export function rand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Leaves and fruit
// ---------------------------------------------------------------------------

/** A mango leaf: long, narrow, pointed, pointing along +x, 100 units long. */
export const LEAF_D = 'M0 0 C 22 -11.5, 66 -12, 100 0 C 68 10, 24 11, 0 0 Z';
export const LEAF_FILLS = ['url(#mo-leaf-a)', 'url(#mo-leaf-b)', 'url(#mo-leaf-c)', 'url(#mo-leaf-d)'];

export interface LeafSpec { x: number; y: number; a: number; s: number; fill: string }
export interface Whorl { x: number; y: number; leaves: LeafSpec[]; delay: number; dur: number }

/** A whorl of leaves at a twig tip, drooping round `baseAngle` (degrees, 90 = straight down). */
export function whorl(r: () => number, x: number, y: number, n: number, baseAngle: number, spread: number, size: number, copper: boolean): Whorl {
  const leaves: LeafSpec[] = [];
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0.5 : i / (n - 1);
    const a = baseAngle + (u - 0.5) * spread + (r() - 0.5) * 18;
    const s = size * (0.75 + r() * 0.45) / 100;
    const fill = copper && r() < 0.75 ? 'url(#mo-leaf-copper)' : LEAF_FILLS[Math.floor(r() * LEAF_FILLS.length)];
    leaves.push({ x: x + (r() - 0.5) * 6, y: y + (r() - 0.5) * 6, a, s, fill });
  }
  // Back to front: the ones pointing most downward drawn last.
  leaves.sort((p, q) => Math.abs(90 - q.a) - Math.abs(90 - p.a));
  return { x, y, leaves, delay: -r() * 7, dur: 5.5 + r() * 3.5 };
}

export function WhorlView({ w }: { w: Whorl }) {
  return (
    <g className="mo-sway" style={{ transformOrigin: `${w.x}px ${w.y}px`, animationDelay: `${w.delay}s`, animationDuration: `${w.dur}s` }}>
      {w.leaves.map((l, i) => (
        <g key={i} transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.a.toFixed(1)}) scale(${l.s.toFixed(3)})`}>
          <path d={LEAF_D} fill={l.fill} />
          <path d="M2 0 C 30 -1.2, 70 -1.4, 97 0" stroke="rgba(236, 248, 214, 0.42)" strokeWidth={1.4} fill="none" />
          <path d="M8 -4 C 34 -10, 66 -9.5, 92 -1.5" stroke="rgba(255, 255, 240, 0.16)" strokeWidth={2.2} fill="none" />
        </g>
      ))}
    </g>
  );
}

/** One Alphonso in SVG, radius 10 units, stalk end up. */
export const MANGO_D = 'M0 -11.2 C 7.8 -11.4, 10.2 -4.2, 9.2 2.2 C 8.4 8.2, 3.8 11.2, -0.6 10.8 C -4.2 10.6, -6.2 9, -7 6.2 C -8.6 6.2, -9.8 4, -9.2 1 C -9 -6.2, -6.2 -11, 0 -11.2 Z';

export function Mango({ x, y, s = 1, rot = 0, ripe = true }: { x: number; y: number; s?: number; rot?: number; ripe?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <ellipse cx={1.5} cy={2.5} rx={9.5} ry={11} fill="rgba(20, 30, 10, 0.25)" />
      <path d={MANGO_D} fill={ripe ? 'url(#mo-mango)' : 'url(#mo-mango-green)'} />
      <path d={MANGO_D} fill={ripe ? 'url(#mo-blush)' : 'url(#mo-blush-soft)'} />
      <path d={MANGO_D} fill="url(#mo-shoulder)" />
      <ellipse cx={-3.6} cy={-5} rx={2} ry={3.3} fill="rgba(255, 255, 240, 0.6)" transform="rotate(-28 -3.6 -5)" />
      <path d="M0 -11 L 0.4 -13.4" stroke="#5A4A22" strokeWidth={1.2} strokeLinecap="round" />
    </g>
  );
}

export interface FruitSpec { x: number; y: number; s: number; rot: number; ripe: boolean; stalkX: number; stalkY: number }

/** Two or three mangoes hanging on thin stalks from one point. */
export function fruitBunch(r: () => number, x: number, y: number, n: number, s: number): FruitSpec[] {
  const out: FruitSpec[] = [];
  for (let i = 0; i < n; i++) {
    const dx = (i - (n - 1) / 2) * 15 * s + (r() - 0.5) * 6;
    const len = (26 + r() * 22) * s;
    out.push({ x: x + dx, y: y + len, s: s * (0.95 + r() * 0.25), rot: (r() - 0.5) * 24, ripe: r() < 0.82, stalkX: x, stalkY: y });
  }
  return out;
}

export function Fruit({ f }: { f: FruitSpec }) {
  return (
    <g className="mo-fruit" style={{ transformOrigin: `${f.stalkX}px ${f.stalkY}px` }}>
      <path d={`M${f.stalkX} ${f.stalkY} Q ${(f.stalkX + f.x) / 2 + 3} ${(f.stalkY + f.y) / 2} ${f.x} ${f.y - 11 * f.s}`} stroke="#4C5A24" strokeWidth={1.3} fill="none" />
      <Mango x={f.x} y={f.y} s={f.s} rot={f.rot} ripe={f.ripe} />
    </g>
  );
}

// ---------------------------------------------------------------------------
// The canopy (built once)
// ---------------------------------------------------------------------------

export interface CanopyModel {
  branches: { d: string; w: number }[];
  back: Whorl[];
  front: Whorl[];
  fruit: FruitSpec[];
}

export function buildCanopy(seed: number, wide: boolean): CanopyModel {
  const r = rand(seed);
  // Main limbs: from the top-left corner out across the top.
  const branches = [
    { d: 'M-20 -10 C 60 30, 150 40, 250 52 S 420 70, 520 40', w: 16 },
    { d: 'M140 38 C 180 70, 220 96, 270 112', w: 7 },
    { d: 'M300 58 C 330 80, 350 104, 372 128', w: 6 },
    { d: 'M60 18 C 70 50, 64 84, 54 120', w: 8 },
    { d: 'M420 60 C 450 64, 490 82, 520 104', w: 5 },
  ];
  const back: Whorl[] = [];
  const front: Whorl[] = [];
  const tips: [number, number, number, number, boolean][] = [
    // x, y, leaves, size, copper
    [10, 40, 11, 92, false], [44, 110, 12, 96, false], [70, 30, 9, 84, false], [118, 58, 10, 90, false],
    [168, 70, 11, 92, true], [214, 104, 12, 88, false], [262, 116, 11, 86, false], [250, 56, 9, 80, false],
    [312, 80, 10, 84, true], [356, 124, 11, 80, false], [380, 64, 9, 74, false], [430, 70, 9, 72, false],
    [470, 92, 9, 70, true], [512, 104, 8, 64, false], [520, 38, 8, 62, false], [0, 150, 10, 88, false],
    [96, 140, 10, 84, false], [150, 120, 8, 76, false],
  ];
  const used = wide ? tips : tips.filter(t => t[0] < 400);
  for (const [x, y, n, size, copper] of used) {
    back.push(whorl(r, x + 8, y - 6, Math.max(5, n - 4), 100, 230, size * 0.9, false));
    front.push(whorl(r, x, y, n, 95, 210, size, copper));
  }
  const fruit: FruitSpec[] = [
    ...fruitBunch(r, 206, 104, 3, 1.15),
    ...fruitBunch(r, 66, 118, 2, 1.1),
    ...fruitBunch(r, 352, 120, 2, 1.0),
    ...fruitBunch(r, 132, 64, 2, 0.95),
    ...(wide ? fruitBunch(r, 466, 92, 3, 0.9) : []),
  ];
  return { branches, back, front, fruit };
}

const LEFT_CANOPY = buildCanopy(17, true);
const RIGHT_CANOPY = buildCanopy(53, false);

export function Canopy({ model, id }: { model: CanopyModel; id: string }) {
  return (
    <>
      <g opacity={0.9} filter={`url(#${id}-soft)`}>{model.back.map((w, i) => <WhorlView key={`b${i}`} w={w} />)}</g>
      {model.branches.map((b, i) => (
        <g key={i}>
          <path d={b.d} stroke={BARK} strokeWidth={b.w} fill="none" strokeLinecap="round" />
          <path d={b.d} stroke={BARK_LIGHT} strokeWidth={b.w * 0.28} fill="none" strokeLinecap="round" opacity={0.55} transform="translate(0 -2)" />
        </g>
      ))}
      {model.fruit.map((f, i) => <Fruit key={`f${i}`} f={f} />)}
      <g>{model.front.map((w, i) => <WhorlView key={`f${i}`} w={w} />)}</g>
    </>
  );
}

/** The shared gradients, defined once in a hidden SVG and used by every piece of the orchard. */
export function OrchardDefs() {
  return (
    <svg width={0} height={0} style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <linearGradient id="mo-leaf-a" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={LEAF_LIGHT} />
          <stop offset="1" stopColor={LEAF_DEEP} />
        </linearGradient>
        <linearGradient id="mo-leaf-b" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={LEAF} />
          <stop offset="1" stopColor="#173A21" />
        </linearGradient>
        <linearGradient id="mo-leaf-c" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6FA34F" />
          <stop offset="1" stopColor={LEAF} />
        </linearGradient>
        <linearGradient id="mo-leaf-d" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3D7A3F" />
          <stop offset="1" stopColor="#12301A" />
        </linearGradient>
        <linearGradient id="mo-leaf-copper" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#C96A3C" />
          <stop offset="1" stopColor={LEAF_COPPER} />
        </linearGradient>
        <radialGradient id="mo-mango" cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#FFF1A8" />
          <stop offset="0.35" stopColor={MANGO_SAFFRON} />
          <stop offset="1" stopColor="#C9741A" />
        </radialGradient>
        <radialGradient id="mo-mango-green" cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#E6EC9A" />
          <stop offset="0.4" stopColor="#B4C04A" />
          <stop offset="1" stopColor="#6E8A2A" />
        </radialGradient>
        <radialGradient id="mo-blush" cx="0.78" cy="0.42" r="0.55">
          <stop offset="0" stopColor={MANGO_BLUSH} stopOpacity={0.85} />
          <stop offset="1" stopColor={MANGO_BLUSH} stopOpacity={0} />
        </radialGradient>
        <radialGradient id="mo-blush-soft" cx="0.78" cy="0.42" r="0.5">
          <stop offset="0" stopColor="#D9A23A" stopOpacity={0.6} />
          <stop offset="1" stopColor="#D9A23A" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="mo-shoulder" cx="0.5" cy="0" r="0.45">
          <stop offset="0" stopColor="#7E9A2E" stopOpacity={0.55} />
          <stop offset="1" stopColor="#7E9A2E" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="mo-laterite" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={LATERITE_LIGHT} />
          <stop offset="1" stopColor={LATERITE_DARK} />
        </linearGradient>
        <linearGradient id="mo-bamboo" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={BAMBOO_DARK} />
          <stop offset="0.45" stopColor={BAMBOO} />
          <stop offset="1" stopColor={BAMBOO_DARK} />
        </linearGradient>
        <linearGradient id="mo-fur" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#A58A68" />
          <stop offset="1" stopColor="#6E5940" />
        </linearGradient>
        <linearGradient id="mo-kurta" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#D9D2C2" />
          <stop offset="0.6" stopColor={COTTON} />
          <stop offset="1" stopColor="#FFFDF6" />
        </linearGradient>
        <linearGradient id="mo-earth" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#A9563A" />
          <stop offset="1" stopColor="#6E3420" />
        </linearGradient>
        <linearGradient id="mo-earth-fade-l" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8E4430" stopOpacity={0} />
          <stop offset="0.35" stopColor="#8E4430" stopOpacity={0.95} />
          <stop offset="1" stopColor="#7A3A24" stopOpacity={1} />
        </linearGradient>
        <linearGradient id="mo-earth-fade-r" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7A3A24" stopOpacity={1} />
          <stop offset="0.65" stopColor="#8E4430" stopOpacity={0.95} />
          <stop offset="1" stopColor="#8E4430" stopOpacity={0} />
        </linearGradient>
        <filter id="mo-left-soft"><feGaussianBlur stdDeviation="0.6" /></filter>
        <filter id="mo-right-soft"><feGaussianBlur stdDeviation="0.6" /></filter>
        <filter id="mo-haze"><feGaussianBlur stdDeviation="2.2" /></filter>
      </defs>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The far orchard in the haze
// ---------------------------------------------------------------------------

/** A crown of foliage as overlapping lit clumps (deterministic). */
export function crownClumps(seed: number, cx: number, cy: number, rx: number, ry: number, n: number): { x: number; y: number; r: number; tone: number }[] {
  const r = rand(seed);
  const out: { x: number; y: number; r: number; tone: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    out.push({ x: cx + Math.cos(a) * rx * d, y: cy + Math.sin(a) * ry * d, r: 18 + r() * 26, tone: r() });
  }
  // Lower clumps first, so the lit upper ones sit in front.
  return out.sort((p, q) => q.y - p.y);
}

const FAR_CROWN = crownClumps(5, 120, 170, 120, 70, 34);
const FAR_CROWN_2 = crownClumps(8, 40, 230, 70, 45, 18);

/** A coconut palm frond: a curved rib with leaflets hanging from it. */
export function Frond({ x, y, angle, len, seed }: { x: number; y: number; angle: number; len: number; seed: number }) {
  const r = rand(seed);
  const a = (angle * Math.PI) / 180;
  const ex = x + Math.cos(a) * len;
  const ey = y + Math.sin(a) * len + len * 0.35;
  const mx = x + Math.cos(a) * len * 0.5;
  const my = y + Math.sin(a) * len * 0.5 - len * 0.12;
  const leaflets: React.ReactElement[] = [];
  for (let i = 2; i < 18; i++) {
    const u = i / 18;
    const px = (1 - u) * (1 - u) * x + 2 * (1 - u) * u * mx + u * u * ex;
    const py = (1 - u) * (1 - u) * y + 2 * (1 - u) * u * my + u * u * ey;
    const l = (1 - Math.abs(u - 0.45)) * len * 0.32 * (0.8 + r() * 0.3);
    leaflets.push(<path key={'a' + i} d={'M' + px + ' ' + py + ' l ' + (-l * 0.35) + ' ' + l} stroke="#3F6A3A" strokeWidth={2} strokeLinecap="round" />);
    leaflets.push(<path key={'b' + i} d={'M' + px + ' ' + py + ' l ' + (l * 0.35) + ' ' + l} stroke="#4C7A42" strokeWidth={2} strokeLinecap="round" />);
  }
  return (
    <g>
      {leaflets}
      <path d={'M' + x + ' ' + y + ' Q ' + mx + ' ' + my + ' ' + ex + ' ' + ey} stroke="#55703F" strokeWidth={2.4} fill="none" strokeLinecap="round" />
    </g>
  );
}

/** The far orchard in the warm haze, feathered into the picture on its inner side. */
export function FarTrees({ side }: { side: 'left' | 'right' }) {
  const id = 'mo-far-' + side;
  return (
    <svg className={'mo-far mo-far-' + side} viewBox="0 0 300 380" preserveAspectRatio={side === 'left' ? 'xMinYMid meet' : 'xMaxYMid meet'} aria-hidden="true"
      style={side === 'right' ? { transform: 'scaleX(-1)' } : undefined}>
      <defs>
        <radialGradient id={id + '-clump'} cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#7FA85C" />
          <stop offset="0.55" stopColor="#4C7A45" />
          <stop offset="1" stopColor="#2E5233" />
        </radialGradient>
        <radialGradient id={id + '-clump-d'} cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#5E8A4E" />
          <stop offset="1" stopColor="#24432A" />
        </radialGradient>
      </defs>
      <g>
        <g filter="url(#mo-haze)" opacity={0.9}>
          {/* A second, farther tree. */}
          <g opacity={0.7}>
            {FAR_CROWN_2.map((c, i) => <circle key={i} cx={c.x} cy={c.y} r={c.r * 0.9} fill={'url(#' + id + '-clump-d)'} />)}
          </g>
          {/* The near-far mango tree: trunk, then a dense crown of lit clumps. */}
          <path d="M108 380 C 112 330, 104 290, 118 230 L 132 232 C 124 290, 134 330, 136 380 Z" fill="#4A3828" />
          <path d="M118 262 C 96 240, 84 226, 70 214 M 128 250 C 150 230, 168 220, 186 214" stroke="#4A3828" strokeWidth={6} fill="none" strokeLinecap="round" />
          {FAR_CROWN.map((c, i) => (
            <circle key={i} cx={c.x} cy={c.y} r={c.r} fill={c.tone < 0.35 ? 'url(#' + id + '-clump-d)' : 'url(#' + id + '-clump)'} />
          ))}
          {side === 'right' && (
            <g>
              {/* A coconut palm, Konkan's other tree. */}
              <path d="M236 380 C 232 300, 240 210, 262 120" stroke="#6B5A44" strokeWidth={8} fill="none" strokeLinecap="round" />
              {[-160, -125, -90, -55, -20, 15, 45].map((a, i) => <Frond key={i} x={262} y={120} angle={a} len={86} seed={70 + i} />)}
            </g>
          )}
        </g>
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Monkeys
// ---------------------------------------------------------------------------

/** A bonnet macaque sitting, facing `dir`. `eating` holds a mango to its mouth. */
export function Macaque({ dir = 1, eating = false, look = 0 }: { dir?: 1 | -1; eating?: boolean; look?: number }) {
  return (
    <g transform={`scale(${dir} 1)`}>
      {/* Tail hanging down the wall. */}
      <path d="M-14 -6 C -30 10, -26 46, -36 74" stroke="#7A6448" strokeWidth={4.5} fill="none" strokeLinecap="round" />
      {/* Haunches and body. */}
      <ellipse cx={0} cy={-8} rx={20} ry={11} fill="#7A6448" />
      <path d="M-16 -8 C -20 -34, -8 -52, 4 -52 C 16 -52, 22 -36, 18 -10 Z" fill="url(#mo-fur)" />
      <path d="M4 -50 C 14 -46, 19 -34, 17 -14" stroke="rgba(255, 226, 180, 0.4)" strokeWidth={1.6} fill="none" />
      {/* Feet. */}
      <ellipse cx={-10} cy={2} rx={7} ry={3} fill="#5E4A34" />
      <ellipse cx={11} cy={2} rx={7} ry={3} fill="#5E4A34" />
      {eating ? (
        <g>
          <path d="M8 -34 C 18 -32, 20 -44, 14 -52" stroke="#7A6448" strokeWidth={5} fill="none" strokeLinecap="round" />
          <Mango x={13} y={-55} s={0.62} rot={-30} />
        </g>
      ) : (
        <path d="M10 -30 C 16 -18, 14 -8, 10 -2" stroke="#7A6448" strokeWidth={5} fill="none" strokeLinecap="round" />
      )}
      <g transform={`rotate(${look} 4 -64)`}>
        {/* Head with the "bonnet", the cap of hair parted in the middle. */}
        <circle cx={4} cy={-64} r={13} fill="#8E7656" />
        <path d="M-9 -68 C -6 -82, 14 -82, 17 -68 C 12 -74, 6 -76, 4 -70 C 2 -76, -4 -74, -9 -68 Z" fill="#6B5640" />
        <ellipse cx={-8} cy={-63} rx={3} ry={4} fill="#D79C84" />
        <ellipse cx={8} cy={-60} rx={8.5} ry={9.5} fill="#E3AE92" />
        <ellipse cx={10} cy={-55} rx={5.5} ry={4.5} fill="#D49478" />
        <circle cx={6.5} cy={-63} r={1.4} fill="#2A1A10" />
        <circle cx={12.5} cy={-63} r={1.4} fill="#2A1A10" />
        <path d="M5 -66 L 8 -66.6 M 11 -66.6 L 14 -66" stroke="#9A6A52" strokeWidth={1.1} />
        {eating && <ellipse cx={11} cy={-53.5} rx={2} ry={1.2} fill="#8A4A3A" />}
      </g>
    </g>
  );
}

/** Bottom left: the red laterite wall of the orchard, with its monkeys. */
export function WallScene({ sitting, children }: { sitting: number; children?: React.ReactNode }) {
  const r = rand(91);
  const rows = [0, 1, 2, 3, 4];
  return (
    <svg className="mo-wall" viewBox="0 0 420 300" preserveAspectRatio="xMinYMax meet" aria-hidden="true">
      {/* Earth at its foot. */}
      <path d="M0 262 Q 220 252, 420 278 L 420 300 L 0 300 Z" fill="url(#mo-earth-fade-r)" />
      {/* The wall, block by block. */}
      <path d="M0 126 L 300 132 L 300 276 L 0 280 Z" fill="url(#mo-laterite)" />
      {rows.map(row => {
        const y = 134 + row * 29;
        const off = row % 2 ? 0 : 36;
        return (
          <g key={row}>
            <path d={`M0 ${y + 28} L 300 ${y + 28}`} stroke="rgba(60, 24, 12, 0.55)" strokeWidth={2.4} />
            {Array.from({ length: 5 }, (_, i) => {
              const x = off + i * 72;
              return x < 300 ? <path key={i} d={`M${x} ${y} L ${x + 1} ${y + 28}`} stroke="rgba(60, 24, 12, 0.5)" strokeWidth={2.2} /> : null;
            })}
          </g>
        );
      })}
      {/* Laterite is pitted: a scatter of small hollows, each with a lit lip. */}
      {Array.from({ length: 70 }, (_, i) => {
        const x = r() * 296;
        const y = 136 + r() * 138;
        const s = 1 + r() * 2.4;
        return (
          <g key={i}>
            <ellipse cx={x} cy={y} rx={s} ry={s * 0.75} fill="rgba(55, 20, 10, 0.55)" />
            <path d={`M${x - s} ${y + s * 0.6} Q ${x} ${y + s * 1.3} ${x + s} ${y + s * 0.6}`} stroke="rgba(240, 170, 120, 0.35)" strokeWidth={0.8} fill="none" />
          </g>
        );
      })}
      {/* The coping along the top, lit by the low sun. */}
      <path d="M-4 116 L 306 122 L 306 134 L -4 130 Z" fill={LATERITE_LIGHT} />
      <path d="M-4 116 L 306 122" stroke="rgba(255, 214, 170, 0.75)" strokeWidth={2} />
      <path d="M306 122 L 306 276" stroke="rgba(40, 16, 8, 0.45)" strokeWidth={4} />
      {/* Moss and a fern in the joints. */}
      <path d="M40 278 q 8 -18 18 -2 q 6 -14 14 2" stroke={LEAF_LIGHT} strokeWidth={3} fill="none" strokeLinecap="round" />
      <path d="M262 276 q 4 -26 -8 -40 M 262 276 q 10 -22 22 -30 M 262 276 q -12 -16 -26 -18" stroke={LEAF} strokeWidth={3} fill="none" strokeLinecap="round" />
      <ellipse cx={120} cy={131} rx={22} ry={3} fill="rgba(110, 150, 60, 0.6)" />
      {/* A fallen mango and a few dry leaves on the earth. */}
      <Mango x={344} y={282} s={1.1} rot={70} />
      <path d="M370 290 l 26 -6 l -24 10 z" fill="#B88A4A" opacity={0.8} />
      <path d="M318 294 l 20 -10 l -14 14 z" fill="#9A6B3A" opacity={0.8} />
      {/* The monkeys on the wall. */}
      {sitting >= 1 && <g className="mo-monkey-idle" style={{ transformOrigin: '86px 120px' }}><g transform="translate(86 120) scale(1.35)"><Macaque dir={1} eating /></g></g>}
      {sitting >= 2 && <g className="mo-monkey-idle mo-late" style={{ transformOrigin: '214px 124px' }}><g transform="translate(214 124) scale(1.35)"><Macaque dir={-1} look={-8} /></g></g>}
      {children}
    </svg>
  );
}

/** The thief: a macaque bounding in to snatch a mango, and away with it. */
export function MonkeyThief({ from }: { from: 'hands' | 'basket' }) {
  return (
    <div className={`mo-thief mo-thief-${from}`} aria-hidden="true">
      <svg viewBox="-60 -110 120 130" width="100%" height="100%" style={{ overflow: 'visible' }}>
        <g className="mo-thief-body">
          <path d="M-20 -30 C -50 -40, -60 -70, -48 -96" stroke="#7A6448" strokeWidth={5} fill="none" strokeLinecap="round" />
          <ellipse cx={0} cy={-34} rx={26} ry={15} fill="url(#mo-fur)" transform="rotate(-12 0 -34)" />
          <path d="M-14 -24 L -30 -4 M 14 -26 L 26 -6 M -8 -40 L -26 -58 M 16 -42 L 34 -62" stroke="#6E5940" strokeWidth={6} strokeLinecap="round" />
          <circle cx={26} cy={-50} r={12} fill="#8E7656" />
          <ellipse cx={30} cy={-47} rx={7.5} ry={8.5} fill="#E3AE92" />
          <circle cx={28} cy={-50} r={1.3} fill="#2A1A10" />
          <circle cx={33} cy={-50} r={1.3} fill="#2A1A10" />
          <ellipse cx={32} cy={-43} rx={2.6} ry={2} fill="#7A3A2A" />
          <g className="mo-thief-mango"><Mango x={40} y={-66} s={0.8} rot={20} /></g>
        </g>
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Grandfather and the basket
// ---------------------------------------------------------------------------

export function Grandfather({ cheering }: { cheering: boolean }) {
  const skin = '#8A5A3C';
  const shade = '#6E4428';
  return (
    <g>
      <ellipse cx={0} cy={4} rx={46} ry={8} fill="rgba(30, 14, 6, 0.35)" />
      {/* The long bamboo picking pole (zela), up into the canopy. */}
      <g>
        <path d="M-30 -10 L -96 -470" stroke="url(#mo-bamboo)" strokeWidth={8} strokeLinecap="round" />
        {[-60, -140, -220, -300, -380].map((y, i) => {
          const x = -30 + ((y + 10) / -460) * -66;
          return <path key={i} d={`M${x - 5} ${y} L ${x + 5} ${y + 1}`} stroke={BAMBOO_DARK} strokeWidth={2.4} />;
        })}
      </g>
      {/* Legs in a white dhoti, and chappals. */}
      <path d="M-16 -104 L -20 -6 L -4 -6 L -2 -100 Z" fill="url(#mo-kurta)" />
      <path d="M2 -100 L 6 -6 L 22 -6 L 18 -104 Z" fill="url(#mo-kurta)" />
      <path d="M-24 -2 L -2 -2 M 4 -2 L 26 -2" stroke="#5A3A22" strokeWidth={5} strokeLinecap="round" />
      <path d="M-20 -8 L -6 -8 M 6 -8 L 20 -8" stroke={skin} strokeWidth={5} strokeLinecap="round" />
      {/* The kurta, long, with its folds. */}
      <path d="M-30 -208 C -40 -170, -42 -120, -36 -88 L 38 -88 C 42 -120, 40 -170, 32 -208 C 16 -218, -14 -218, -30 -208 Z" fill="url(#mo-kurta)" />
      <path d="M-12 -206 L -8 -150 M 10 -206 L 6 -150" stroke="rgba(120, 110, 90, 0.35)" strokeWidth={1.6} fill="none" />
      <path d="M-30 -150 C -24 -130, -26 -110, -34 -92 M 30 -146 C 24 -126, 28 -108, 34 -92" stroke="rgba(120, 110, 90, 0.3)" strokeWidth={2} fill="none" />
      <path d="M-2 -208 L -2 -176" stroke="rgba(120, 110, 90, 0.5)" strokeWidth={1.4} />
      {[-200, -190, -180].map(y => <circle key={y} cx={-2} cy={y} r={1.6} fill="#C9C0AA" />)}
      {/* The red-checked gamcha over the shoulder. */}
      <path d="M-30 -208 C -18 -196, -14 -170, -22 -140 L -34 -144 C -28 -168, -30 -190, -38 -202 Z" fill="#B8382E" />
      <path d="M-34 -196 L -22 -192 M -32 -180 L -20 -176 M -30 -164 L -20 -160 M -29 -150 L -22 -148" stroke="rgba(255, 230, 210, 0.7)" strokeWidth={1.4} />
      {/* The arm holding the pole. */}
      <path d="M-26 -200 C -40 -170, -42 -130, -32 -104" stroke="url(#mo-kurta)" strokeWidth={14} fill="none" strokeLinecap="round" />
      <circle cx={-31} cy={-100} r={7} fill={skin} />
      {/* The other arm: at his side, or raised in blessing for a golden mango. */}
      <g className="mo-gf-arm" style={{ transformOrigin: '26px -200px', transform: cheering ? 'rotate(-150deg)' : undefined }}>
        <path d="M26 -200 C 36 -170, 38 -136, 32 -112" stroke="url(#mo-kurta)" strokeWidth={14} fill="none" strokeLinecap="round" />
        <circle cx={32} cy={-106} r={7} fill={skin} />
      </g>
      {/* Neck and head. */}
      <path d="M-6 -214 L -6 -226 L 8 -226 L 8 -214 Z" fill={shade} />
      <g className="mo-gf-head" style={{ transformOrigin: '2px -230px' }}>
        <ellipse cx={2} cy={-246} rx={19} ry={22} fill={skin} />
        <path d="M-17 -246 A 19 22 0 0 0 0 -224" stroke={shade} strokeWidth={6} fill="none" opacity={0.5} />
        <ellipse cx={-17} cy={-244} rx={3.5} ry={6} fill={shade} />
        {/* The white Gandhi cap. */}
        <path d="M-19 -258 C -18 -276, 22 -278, 22 -258 L 20 -254 L -18 -254 Z" fill={COTTON} />
        <path d="M-18 -256 L 21 -256" stroke="rgba(150, 140, 120, 0.6)" strokeWidth={1.4} />
        <path d="M2 -277 L 2 -257" stroke="rgba(150, 140, 120, 0.5)" strokeWidth={1.2} />
        {/* Round spectacles, the eyes smiling behind them. */}
        <circle cx={-5} cy={-246} r={5.5} fill="rgba(255, 255, 255, 0.12)" stroke="#2E2418" strokeWidth={1.3} />
        <circle cx={10} cy={-246} r={5.5} fill="rgba(255, 255, 255, 0.12)" stroke="#2E2418" strokeWidth={1.3} />
        <path d="M0.5 -246 L 4.5 -246" stroke="#2E2418" strokeWidth={1.3} />
        <path d="M-8 -246 Q -5 -249 -2 -246 M 7 -246 Q 10 -249 13 -246" stroke="#2A1A10" strokeWidth={1.4} fill="none" strokeLinecap="round" />
        {/* White moustache and a gentle smile. */}
        <path d="M-6 -235 C -2 -238, 6 -238, 11 -235 C 8 -232, 6 -233, 2.5 -234 C -1 -233, -3 -232, -6 -235 Z" fill="#F2EEE6" />
        <path d="M-2 -230 Q 3 -227 8 -230" stroke="#4A2A1A" strokeWidth={1.2} fill="none" strokeLinecap="round" />
        <path d="M14 -262 A 19 22 0 0 1 20 -240" stroke="rgba(255, 214, 160, 0.55)" strokeWidth={2.2} fill="none" />
      </g>
      {/* Rim light from the low sun. */}
      <path d="M30 -204 C 38 -170, 40 -130, 36 -92" stroke="rgba(255, 220, 160, 0.55)" strokeWidth={2.2} fill="none" />
    </g>
  );
}

/** The bamboo basket, lined with straw, the mangoes in it. */
export function Basket({ count, dropKey }: { count: number; dropKey: number }) {
  const slots: [number, number, number][] = [
    [-22, -40, -20], [4, -44, 10], [28, -38, 30], [-10, -54, -6], [16, -56, 16], [-32, -50, -34], [36, -50, 40], [2, -64, 2],
  ];
  const shown = Math.min(count, slots.length);
  return (
    <g>
      <ellipse cx={0} cy={6} rx={70} ry={10} fill="rgba(30, 14, 6, 0.4)" />
      {/* The back of the rim. */}
      <ellipse cx={0} cy={-40} rx={62} ry={14} fill="#7A5428" />
      {/* Straw. */}
      <ellipse cx={0} cy={-38} rx={56} ry={11} fill={STRAW} />
      {Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2;
        return <path key={i} d={`M${Math.cos(a) * 46} ${-38 + Math.sin(a) * 8} l ${Math.cos(a) * 16} ${Math.sin(a) * 4 - 6}`} stroke="#D9B45E" strokeWidth={1.6} strokeLinecap="round" />;
      })}
      {/* The mangoes, the newest one dropping in. */}
      {slots.slice(0, shown).map(([x, y, rot], i) => (
        <g key={i === shown - 1 ? `drop-${dropKey}` : `m${i}`} className={i === shown - 1 && dropKey > 0 ? 'mo-drop' : undefined}>
          <Mango x={x} y={y} s={1.45} rot={rot} />
        </g>
      ))}
      {/* The woven body, in front. */}
      <path d="M-62 -40 C -60 -10, -48 4, -30 6 L 30 6 C 48 4, 60 -10, 62 -40 C 40 -30, -40 -30, -62 -40 Z" fill="url(#mo-bamboo)" />
      {Array.from({ length: 12 }, (_, i) => {
        const x = -56 + i * 10.2;
        return <path key={`v${i}`} d={`M${x} ${-34 + Math.abs(x) * 0.02} Q ${x * 0.86} -12 ${x * 0.6} 4`} stroke="rgba(90, 60, 24, 0.55)" strokeWidth={1.6} fill="none" />;
      })}
      {[-28, -18, -8].map(y => (
        <path key={`h${y}`} d={`M${-58 + (y + 40) * 0.25} ${y} Q 0 ${y + 10} ${58 - (y + 40) * 0.25} ${y}`} stroke="rgba(255, 226, 170, 0.45)" strokeWidth={1.4} fill="none" />
      ))}
      {/* The front of the rim. */}
      <path d="M-62 -40 C -40 -28, 40 -28, 62 -40" stroke="#A97A3A" strokeWidth={5} fill="none" strokeLinecap="round" />
      <path d="M-60 -42 C -40 -30, 40 -30, 60 -42" stroke="rgba(255, 230, 180, 0.5)" strokeWidth={1.4} fill="none" />
    </g>
  );
}

function GrandfatherScene({ cheering, basket, dropKey }: { cheering: boolean; basket: number; dropKey: number }) {
  return (
    <svg className="mo-gf" viewBox="0 0 320 520" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
      <path d="M0 466 Q 160 448, 320 458 L 320 520 L 0 520 Z" fill="url(#mo-earth-fade-l)" />
      <path d="M40 486 l 30 -8 l -26 12 z M 250 494 l 24 -10 l -18 14 z" fill="#B88A4A" opacity={0.8} />
      <g transform="translate(236 484)"><Grandfather cheering={cheering} /></g>
      <g transform="translate(104 506) scale(1.3)"><Basket count={basket} dropKey={dropKey} /></g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The story card
// ---------------------------------------------------------------------------

export function CaptionCard({ caption, golden }: { caption: MangoCaption; golden: boolean }) {
  return (
    <div className="mo-caption" role="status" aria-live="polite" data-testid="mango-caption">
      <svg className="mo-twine" viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true">
        <path d="M30 0 L 60 60 M 170 0 L 140 60" stroke="#B9935A" strokeWidth={2.4} strokeDasharray="5 2.5" />
      </svg>
      <div className="mo-caption-card" style={golden ? { boxShadow: `0 0 0 2px ${mangoRgba(MANGO_GOLD, 0.8)}, 0 24px 48px rgba(30, 14, 4, 0.5), 0 0 60px ${mangoRgba(MANGO_GOLD, 0.45)}` } : undefined}>
        <svg className="mo-caption-mango" viewBox="-14 -16 28 30" aria-hidden="true"><Mango x={0} y={0} s={1.1} rot={-18} /></svg>
        {caption.eyebrow && <p className="mo-caption-eyebrow">{caption.eyebrow}</p>}
        <p className="mo-caption-line" style={{ fontFamily: MANGO_SERIF }}>{caption.line}</p>
        {caption.sub && <p className="mo-caption-sub" style={{ fontFamily: MANGO_SERIF }}>{caption.sub}</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Moments
// ---------------------------------------------------------------------------

/** True for `ms` after `key` changes (never on the first render). */
export function useMoment(key: number, ms: number): boolean {
  const [on, setOn] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (key <= 0) return;
    setOn(true);
    const id = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(id);
  }, [key, ms]);
  return on;
}

const MOTES = Array.from({ length: 16 }, (_, i) => {
  const r = rand(400 + i);
  return { left: r() * 100, top: 20 + r() * 70, size: 2 + r() * 3, delay: -r() * 14, dur: 10 + r() * 10 };
});

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

export const GRAIN = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.45  0 0 0 0 0.35  0 0 0 0.55 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>',
)}")`;

export const ORCHARD_CSS = `
.mo-root { position: absolute; inset: 0; overflow: hidden; pointer-events: none; transition: opacity 250ms ease-out; }
.mo-grade { position: absolute; inset: 0; mix-blend-mode: soft-light;
  background: linear-gradient(165deg, rgba(255, 200, 120, 0.6) 0%, rgba(240, 190, 110, 0.35) 40%, rgba(120, 150, 80, 0.32) 100%); }
.mo-warm { position: absolute; inset: 0;
  background:
    radial-gradient(ellipse 70% 55% at 8% 0%, rgba(255, 220, 150, 0.30), rgba(255, 220, 150, 0) 70%),
    linear-gradient(to top, rgba(140, 60, 30, 0.18), rgba(140, 60, 30, 0) 22%),
    radial-gradient(ellipse 80% 74% at 50% 54%, rgba(0, 0, 0, 0) 56%, rgba(28, 18, 6, 0.22) 82%, rgba(20, 12, 4, 0.5) 100%); }
.mo-sky { position: absolute; left: 0; right: 0; top: 0; height: 26vh;
  background:
    radial-gradient(ellipse 40% 60% at 85% 10%, rgba(92, 104, 128, 0.55), rgba(92, 104, 128, 0) 70%),
    radial-gradient(ellipse 30% 50% at 60% 0%, rgba(120, 130, 150, 0.45), rgba(120, 130, 150, 0) 70%),
    linear-gradient(to bottom, rgba(246, 215, 160, 0.55), rgba(246, 215, 160, 0) 100%); }
.mo-sun { position: absolute; left: -12vmax; top: -14vmax; width: 46vmax; height: 46vmax; border-radius: 50%; mix-blend-mode: screen;
  background: radial-gradient(circle, rgba(255, 244, 214, 0.85) 0%, rgba(255, 210, 140, 0.4) 24%, rgba(255, 190, 110, 0.1) 48%, rgba(255, 190, 110, 0) 66%); }
.mo-rays { position: absolute; left: 0; top: 0; width: 80vw; height: 90vh; mix-blend-mode: screen; transform-origin: 0 0; animation: mo-rays 10s ease-in-out infinite; }
.mo-ray { position: absolute; left: 0; top: 0; height: 8vh; width: 120%; transform-origin: 0 0;
  background: linear-gradient(to right, rgba(255, 230, 170, 0.18), rgba(255, 230, 170, 0) 80%); filter: blur(7px); }
.mo-dapple { position: absolute; bottom: 0; width: 40vw; height: 26vh; mix-blend-mode: soft-light; opacity: 0.75;
  background:
    radial-gradient(ellipse 9% 12% at 20% 40%, rgba(255, 236, 190, 0.9), transparent 70%),
    radial-gradient(ellipse 7% 9% at 48% 64%, rgba(255, 236, 190, 0.8), transparent 70%),
    radial-gradient(ellipse 11% 10% at 72% 30%, rgba(255, 236, 190, 0.85), transparent 70%),
    radial-gradient(ellipse 6% 8% at 86% 72%, rgba(255, 236, 190, 0.7), transparent 70%);
  filter: blur(3px); animation: mo-drift 13s ease-in-out infinite alternate; }
.mo-grain { position: absolute; inset: 0; background-image: ${GRAIN}; background-size: 160px 160px; opacity: 0.08; mix-blend-mode: overlay; }
/* Both canopies are lifted by half their own height so the hanging leaves stay clear of the player's face. */
.mo-canopy-l { position: absolute; left: -2vw; top: calc(-1vh + env(safe-area-inset-top, 0px)); width: clamp(330px, 58vw, 900px); height: auto; overflow: visible;
  translate: 0 -50%; filter: drop-shadow(0 14px 18px rgba(14, 24, 8, 0.38)); }
.mo-canopy-r { position: absolute; right: -2vw; top: calc(-2vh + env(safe-area-inset-top, 0px)); width: clamp(240px, 40vw, 640px); height: auto; overflow: visible;
  translate: 0 -50%; transform: scaleX(-1); filter: drop-shadow(0 14px 18px rgba(14, 24, 8, 0.38)); }
.mo-far { position: absolute; top: 30vh; width: clamp(140px, 22vw, 340px); height: auto; opacity: 0.88; overflow: visible;
  filter: saturate(0.8) brightness(1.08) sepia(0.12);
  -webkit-mask-image: radial-gradient(ellipse 85% 70% at 22% 55%, #000 45%, rgba(0, 0, 0, 0.6) 70%, rgba(0, 0, 0, 0) 100%);
  mask-image: radial-gradient(ellipse 85% 70% at 22% 55%, #000 45%, rgba(0, 0, 0, 0.6) 70%, rgba(0, 0, 0, 0) 100%); }
.mo-far-left { left: 0; }
.mo-far-right { right: 0; }
.mo-wall { position: absolute; left: 0; bottom: env(safe-area-inset-bottom, 0px); width: clamp(190px, 34vw, 470px); height: auto; overflow: visible;
  filter: drop-shadow(0 8px 20px rgba(20, 10, 4, 0.4)); }
.mo-gf { position: absolute; right: 0; bottom: env(safe-area-inset-bottom, 0px); width: clamp(170px, 27vw, 360px); height: auto; overflow: visible;
  filter: drop-shadow(0 8px 20px rgba(20, 10, 4, 0.4)); }
.mo-mote { position: absolute; border-radius: 50%; background: rgba(255, 240, 200, 0.85); box-shadow: 0 0 6px rgba(255, 220, 150, 0.9);
  animation: mo-mote 14s ease-in-out infinite; }
.mo-fly { position: absolute; width: 26px; height: 22px; animation: mo-fly-path 22s ease-in-out infinite; }
.mo-fly svg { width: 100%; height: 100%; }
.mo-wing { transform-origin: 13px 11px; animation: mo-flap 220ms ease-in-out infinite alternate; }
.mo-sway { animation: mo-sway 7s ease-in-out infinite; }
.mo-fruit { animation: mo-fruit 6s ease-in-out infinite; }
.mo-monkey-idle { animation: mo-breathe 4.2s ease-in-out infinite; }
.mo-late { animation-delay: -2s; }
.mo-gf-arm { transition: transform 420ms cubic-bezier(.2,.8,.2,1); }
.mo-gf-head { animation: mo-breathe 5s ease-in-out infinite; }
.mo-nod .mo-gf-head { animation: mo-nod 700ms ease-in-out 1; }
.mo-drop { animation: mo-drop 620ms cubic-bezier(.3,.0,.4,1) 1 both; }
.mo-golden-glow { position: absolute; inset: 0; mix-blend-mode: screen; animation: mo-glow 1100ms ease-out 1 forwards;
  background: radial-gradient(ellipse 60% 50% at 50% 50%, rgba(255, 214, 90, 0.38), rgba(255, 214, 90, 0) 70%); }
.mo-snatch-tint { position: absolute; inset: 0; animation: mo-glow 900ms ease-out 1 forwards;
  background: radial-gradient(ellipse 90% 80% at 50% 50%, rgba(0, 0, 0, 0) 60%, ${mangoRgba(CORAL, 0.28)} 100%); }
.mo-thief { position: absolute; width: clamp(90px, 16vw, 170px); height: clamp(90px, 16vw, 170px); left: 6vw; bottom: 24vh; }
.mo-thief-hands { animation: mo-thief-hands 1500ms cubic-bezier(.4,.0,.3,1) 1 forwards; }
.mo-thief-basket { animation: mo-thief-basket 1600ms cubic-bezier(.4,.0,.3,1) 1 forwards; }
.mo-thief-mango { opacity: 0; animation: mo-grab 1500ms steps(1, end) 1 forwards; }
.mo-thief-body { animation: mo-bound 300ms ease-in-out infinite alternate; }
.mo-caption { position: absolute; left: 50%; bottom: calc(10vh + env(safe-area-inset-bottom, 0px)); width: min(560px, calc(100% - 32px));
  transform: translateX(-50%); animation: mo-caption-in 520ms cubic-bezier(.2,.8,.2,1) 1 both; z-index: 5; }
.mo-twine { position: absolute; left: 0; right: 0; top: -54px; height: 56px; width: 100%; }
.mo-caption-card { position: relative; padding: 22px 26px 20px 92px; border-radius: 6px; text-align: left;
  background:
    radial-gradient(120% 90% at 0% 0%, rgba(255, 255, 255, 0.35), rgba(255, 255, 255, 0) 60%),
    linear-gradient(176deg, #FBF1DA 0%, #F6E6C4 70%, #EED8AA 100%);
  box-shadow: 0 24px 48px rgba(30, 14, 4, 0.5), inset 0 0 0 1px rgba(160, 110, 50, 0.25), inset 0 -3px 0 rgba(160, 110, 50, 0.18); }
.mo-caption-mango { position: absolute; left: 20px; top: 50%; width: 56px; height: 60px; transform: translateY(-50%);
  filter: drop-shadow(0 6px 8px rgba(80, 40, 10, 0.35)); }
.mo-caption-eyebrow { font: 800 11px/1 var(--font-inter), Inter, system-ui, sans-serif; letter-spacing: 0.24em; text-transform: uppercase; color: ${LATERITE}; }
.mo-caption-line { margin-top: 8px; font-size: clamp(21px, 3.2vw, 30px); font-weight: 700; line-height: 1.18; color: ${INK}; text-wrap: balance; }
.mo-caption-sub { margin-top: 6px; font-size: clamp(14px, 1.8vw, 17px); font-style: italic; font-weight: 500; line-height: 1.35; color: rgba(46, 36, 24, 0.78); text-wrap: balance; }
@keyframes mo-sway { 0%, 100% { transform: rotate(-1.4deg); } 50% { transform: rotate(1.6deg); } }
@keyframes mo-fruit { 0%, 100% { transform: rotate(-2.2deg); } 50% { transform: rotate(2.4deg); } }
@keyframes mo-breathe { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-1.2px); } }
@keyframes mo-nod { 0%, 100% { transform: rotate(0); } 30% { transform: rotate(7deg); } 60% { transform: rotate(-2deg); } }
@keyframes mo-rays { 0%, 100% { opacity: 0.7; } 50% { opacity: 1; } }
@keyframes mo-drift { from { transform: translate(0, 0); } to { transform: translate(14px, -6px); } }
@keyframes mo-mote { 0% { transform: translate(0, 0); opacity: 0; } 15% { opacity: 0.9; } 50% { transform: translate(24px, -40px); opacity: 0.6; } 85% { opacity: 0.9; } 100% { transform: translate(-10px, -90px); opacity: 0; } }
@keyframes mo-flap { from { transform: scaleX(1); } to { transform: scaleX(0.25); } }
@keyframes mo-fly-path { 0% { left: 4vw; top: 46vh; } 25% { left: 12vw; top: 38vh; } 50% { left: 6vw; top: 30vh; } 75% { left: 16vw; top: 42vh; } 100% { left: 4vw; top: 46vh; } }
@keyframes mo-drop { 0% { transform: translateY(-150px) rotate(-40deg); opacity: 0; } 15% { opacity: 1; } 70% { transform: translateY(4px) rotate(4deg); } 85% { transform: translateY(-8px) rotate(-2deg); } 100% { transform: translateY(0) rotate(0); } }
@keyframes mo-glow { 0% { opacity: 0; } 20% { opacity: 1; } 100% { opacity: 0; } }
@keyframes mo-thief-hands { 0% { transform: translate(0, 0); opacity: 0; } 8% { opacity: 1; } 45% { transform: translate(30vw, -16vh) scale(1.05); } 55% { transform: translate(30vw, -16vh) scale(1.05); } 92% { transform: translate(-6vw, 2vh) scaleX(-1); opacity: 1; } 100% { transform: translate(-10vw, 2vh) scaleX(-1); opacity: 0; } }
@keyframes mo-thief-basket { 0% { transform: translate(0, 0); opacity: 0; } 8% { opacity: 1; } 45% { transform: translate(56vw, 18vh); } 58% { transform: translate(56vw, 18vh); } 92% { transform: translate(-4vw, 2vh) scaleX(-1); opacity: 1; } 100% { transform: translate(-10vw, 2vh) scaleX(-1); opacity: 0; } }
@keyframes mo-grab { 0% { opacity: 0; } 50% { opacity: 1; } 100% { opacity: 1; } }
@keyframes mo-bound { from { transform: translateY(0) rotate(-3deg); } to { transform: translateY(-10px) rotate(4deg); } }
@keyframes mo-caption-in { from { opacity: 0; transform: translate(-50%, -18px) rotate(-1.5deg); } to { opacity: 1; transform: translate(-50%, 0) rotate(0); } }
@media (max-aspect-ratio: 1/1) {
  .mo-canopy-l { width: 92vw; left: -12vw; }
  .mo-canopy-r { width: 60vw; right: -14vw; }
  .mo-far { top: 34vh; width: 30vw; }
  .mo-wall { width: 44vw; }
  .mo-gf { width: 40vw; }
  .mo-thief { left: 2vw; bottom: 18vh; }
  .mo-caption-card { padding: 18px 18px 16px 76px; }
  .mo-caption-mango { left: 14px; width: 46px; height: 50px; }
  .mo-rays { width: 100vw; height: 60vh; }
}
@media (prefers-reduced-motion: reduce) {
  .mo-sway, .mo-fruit, .mo-monkey-idle, .mo-gf-head, .mo-mote, .mo-fly, .mo-wing, .mo-rays, .mo-dapple, .mo-thief-body, .mo-nod .mo-gf-head { animation: none; }
  .mo-drop, .mo-caption, .mo-thief-hands, .mo-thief-basket { animation-duration: 1ms; }
  .mo-gf-arm { transition: none; }
}
`;

export function Butterfly() {
  return (
    <div className="mo-fly" aria-hidden="true">
      <svg viewBox="0 0 26 22">
        <g className="mo-wing">
          <path d="M13 11 C 4 0, -2 6, 4 12 C 0 18, 8 22, 13 13 Z" fill="#2B2B2B" />
          <path d="M13 11 C 22 0, 28 6, 22 12 C 26 18, 18 22, 13 13 Z" fill="#2B2B2B" />
          <circle cx={6} cy={8} r={1.6} fill="#F2E6C9" />
          <circle cx={20} cy={8} r={1.6} fill="#F2E6C9" />
          <path d="M5 15 C 7 14, 9 15, 10 16 M 21 15 C 19 14, 17 15, 16 16" stroke="#D9473A" strokeWidth={1.6} fill="none" />
        </g>
        <path d="M13 6 L 13 17" stroke="#1A1A1A" strokeWidth={1.6} strokeLinecap="round" />
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The orchard
// ---------------------------------------------------------------------------

export default function MangoOrchard({
  scene, caption, allGolden, ending, basket, snatchKey, snatchFrom, goldenKey, basketKey, held,
}: MangoOrchardProps): React.ReactElement {
  const golden = useMoment(goldenKey, 1400);
  const snatching = useMoment(snatchKey, 1700);
  const cheering = golden || (ending && allGolden);

  return (
    <div className={`mo-root${golden ? ' mo-nod' : ''}`} aria-hidden="true" data-testid="mango-orchard" data-scene={scene} style={{ opacity: held ? 0.6 : 1 }}>
      <style dangerouslySetInnerHTML={{ __html: ORCHARD_CSS }} />
      <OrchardDefs />
      <div className="mo-grade" />
      <div className="mo-warm" />
      <div className="mo-sky" />
      <div className="mo-sun" />
      <div className="mo-rays">
        {[14, 24, 33, 44].map((deg, i) => (
          <div key={i} className="mo-ray" style={{ transform: `rotate(${deg}deg)`, opacity: [0.9, 0.55, 0.75, 0.45][i] }} />
        ))}
      </div>
      <div className="mo-dapple" style={{ left: 0 }} />
      <div className="mo-dapple" style={{ right: 0, animationDelay: '-6s' }} />

      <FarTrees side="left" />
      <FarTrees side="right" />

      {MOTES.map((m, i) => (
        <span key={i} className="mo-mote" style={{ left: `${m.left}%`, top: `${m.top}%`, width: m.size, height: m.size, animationDelay: `${m.delay}s`, animationDuration: `${m.dur}s` }} />
      ))}
      <Butterfly />

      <svg className="mo-canopy-r" viewBox="-20 -20 440 200" aria-hidden="true">
        <Canopy model={RIGHT_CANOPY} id="mo-right" />
      </svg>
      <svg className="mo-canopy-l" viewBox="-20 -20 560 200" aria-hidden="true">
        <Canopy model={LEFT_CANOPY} id="mo-left" />
      </svg>

      <WallScene sitting={snatching ? 1 : 2} />
      <GrandfatherScene cheering={cheering} basket={basket} dropKey={basketKey} />

      {snatching && <MonkeyThief key={`thief-${snatchKey}`} from={snatchFrom} />}
      {golden && <div key={`glow-${goldenKey}`} className="mo-golden-glow" />}
      {snatching && <div key={`tint-${snatchKey}`} className="mo-snatch-tint" />}

      <div className="mo-grain" />

      {caption && <CaptionCard key={caption.line} caption={caption} golden={ending && allGolden} />}
    </div>
  );
}
