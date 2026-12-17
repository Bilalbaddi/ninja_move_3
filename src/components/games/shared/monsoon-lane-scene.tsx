'use client';

/**
 * monsoon-lane-scene.tsx — a Mumbai chawl lane in the first big rain of the
 * monsoon, at dusk, painted round the player. Above the video, below the
 * canvas; not mirrored; never interactive.
 *
 * Only the edges are painted, like the wings and backdrop of a stage. The
 * middle of the screen, where the player steps over the puddles, stays
 * clear (the puddle and its bar are drawn on the canvas, at their real feet):
 *
 *   top      a band of monsoon sky breaking warm at the horizon, the far end
 *            of the lane (chawl roofs with their black water tanks, a lit
 *            tower block, a mobile mast), and the overhead wires beaded with
 *            rain, two crows and a kite caught in them; it fades into the
 *            camera picture above the player's head
 *   left     a lime-washed chawl, its windows lit, laundry on the balcony, a
 *            dish antenna; at street level a tea stall under a sagging blue
 *            tarpaulin, packet strips swinging, a steaming kettle
 *   right    the family's building: a lit window, and the home's green door
 *            under a marigold toran, rangoli on the step; the street lamp
 *   bottom   the gutter running with rain, where paper boats sail
 *   all      rain, a cool dusk grade, a fine grain
 *
 * The lane answers the round: a street light comes on with every pair of
 * crossings (the source: "street lights come on one by one as I get closer to
 * home"), a paper boat sails past after a soft, dry landing, rain splashes the
 * screen on a splash, and at the end the door opens and the family is there.
 *
 * Two hand-set compositions, one for a phone held upright and one for a wide
 * screen; the same pieces in each. The heavy painting is one static SVG on
 * its own layer; everything that moves lives in a second, light SVG with the
 * same view box laid exactly over it.
 */
import React, { useEffect, useRef, useState } from 'react';
import type { MonsoonCaption } from '@/lib/monsoon-lane/monsoon-round';
import type { MonsoonStage } from '@/lib/monsoon-lane/monsoon-hud';
import { CHAWL_GREEN, INK, MARIGOLD, PAPER, SODIUM, TARP_BLUE, monsoonRgba } from '@/lib/monsoon-lane/monsoon-palette';
import { MONSOON_DEVANAGARI, MONSOON_SERIF } from './monsoon-fonts';

/**
 * `first-showers` is this file's lane (Level 1); `flooded-lane` is
 * monsoon-flooded-lane.tsx (Level 2); `high-tide` is monsoon-high-tide.tsx
 * (Level 3).
 */
export type MonsoonScene = 'first-showers' | 'flooded-lane' | 'high-tide';

export interface MonsoonLaneProps {
  scene: MonsoonScene;
  /** The story card, or null. */
  caption: MonsoonCaption | null;
  stage: MonsoonStage;
  /** Crossings filed so far: the street lights come on as the player nears home. */
  filed: number;
  total: number;
  /** A dry, steady crossing: a paper boat sails past. */
  dryKey: number;
  /** A splash: rain on the glass. */
  splashKey: number;
  ending: boolean;
  allDry: boolean;
  /** Tracking is held: the lane steps back a little. */
  held: boolean;
  /** Level 3: a scooter goes by at the end of the lane and its wave rolls down it (bumps once a wait). */
  waveKey?: number;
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
// The two compositions
// ---------------------------------------------------------------------------

export type LampKind = 'far' | 'wall' | 'post';

export interface Layout {
  id: 'p' | 'l';
  W: number;
  H: number;
  /** The sky band fades into the camera picture between these. */
  fadeFrom: number;
  fadeTo: number;
  far: { x0: number; x1: number; base: number; vpX: number };
  left: { x: number; w: number; top: number };
  right: { x: number; w: number; top: number };
  floorH: number;
  stall: { x: number; w: number; awningY: number };
  door: { x: number; y: number; w: number; h: number };
  /** The home's street lamp on its own post (wide screens only: upright, it would stand where the player steps). */
  post: { x: number; top: number; headX: number; headY: number } | null;
  /** The six street lights, in the order they come on. */
  lamps: { x: number; y: number; s: number; kind: LampKind }[];
  wires: { x0: number; y0: number; x1: number; y1: number; sag: number }[];
  crows: { wire: number; u: number; s: number; flip: boolean }[];
  kite: { wire: number; u: number; s: number };
  gutterY: number;
  stroke: number;
}

/*
 * Upright phone: the player steps across roughly the middle 60% of the
 * width, so the buildings keep to the outer 18% on each side at body height,
 * and the sky band fades out above head height.
 */
export const PORTRAIT: Layout = {
  id: 'p',
  W: 400,
  H: 860,
  fadeFrom: 70,
  fadeTo: 205,
  far: { x0: 66, x1: 334, base: 196, vpX: 205 },
  left: { x: 0, w: 72, top: -20 },
  right: { x: 328, w: 72, top: 6 },
  floorH: 150,
  stall: { x: 0, w: 66, awningY: 700 },
  door: { x: 336, y: 690, w: 58, h: 170 },
  post: null,
  lamps: [
    { x: 112, y: 160, s: 0.5, kind: 'far' },
    { x: 292, y: 154, s: 0.5, kind: 'far' },
    { x: 238, y: 132, s: 0.42, kind: 'far' },
    { x: 82, y: 300, s: 0.8, kind: 'wall' },
    { x: 318, y: 236, s: 0.8, kind: 'wall' },
    { x: 315, y: 372, s: 1.05, kind: 'wall' },
  ],
  wires: [
    { x0: -10, y0: 60, x1: 410, y1: 44, sag: 30 },
    { x0: -10, y0: 98, x1: 410, y1: 86, sag: 22 },
    { x0: -10, y0: 34, x1: 410, y1: 118, sag: 14 },
  ],
  crows: [
    { wire: 0, u: 0.8, s: 0.85, flip: false },
    { wire: 0, u: 0.86, s: 0.75, flip: true },
  ],
  kite: { wire: 1, u: 0.16, s: 0.75 },
  gutterY: 840,
  stroke: 1.4,
};

/* A wide screen: the player stands in the middle third; there is room for more lane. */
export const LANDSCAPE: Layout = {
  id: 'l',
  W: 1280,
  H: 720,
  fadeFrom: 44,
  fadeTo: 172,
  far: { x0: 250, x1: 1030, base: 164, vpX: 640 },
  left: { x: 0, w: 236, top: -30 },
  right: { x: 1044, w: 236, top: -16 },
  floorH: 132,
  stall: { x: 0, w: 268, awningY: 516 },
  door: { x: 1082, y: 512, w: 116, h: 208 },
  post: { x: 1012, top: 232, headX: 962, headY: 238 },
  lamps: [
    { x: 420, y: 150, s: 0.85, kind: 'far' },
    { x: 868, y: 146, s: 0.85, kind: 'far' },
    { x: 744, y: 124, s: 0.7, kind: 'far' },
    { x: 252, y: 300, s: 1.25, kind: 'wall' },
    { x: 1028, y: 330, s: 1.25, kind: 'wall' },
    { x: 962, y: 242, s: 1.6, kind: 'post' },
  ],
  wires: [
    { x0: -10, y0: 46, x1: 1290, y1: 36, sag: 34 },
    { x0: -10, y0: 84, x1: 1290, y1: 74, sag: 26 },
    { x0: -10, y0: 24, x1: 1290, y1: 104, sag: 18 },
  ],
  crows: [
    { wire: 0, u: 0.74, s: 1.3, flip: false },
    { wire: 0, u: 0.77, s: 1.15, flip: true },
  ],
  kite: { wire: 1, u: 0.24, s: 1.2 },
  gutterY: 700,
  stroke: 2.2,
};

/** The stall's scale: its parts are drawn for the upright layout and grown for the wide one. */
export function stallK(L: Layout): number {
  return L.id === 'p' ? 0.62 : 1.7;
}

/** Where the left chawl's wall ends, above the tea stall's sign. */
export function leftBottom(L: Layout): number {
  return L.stall.awningY - 46 * stallK(L);
}

/** Where the right building's wall ends, above the home's door. */
export function rightBottom(L: Layout): number {
  return L.door.y - 12 * (L.door.w / 72);
}

/** The balcony on each building: on the second floor up, across the lower half of its windows. */
export function balconyY(L: Layout, side: 'left' | 'right'): number {
  const bottom = side === 'left' ? leftBottom(L) : rightBottom(L);
  return bottom - L.floorH * 2 + L.floorH * 0.62;
}

/** A point on a wire (a quadratic sagging between its ends), u 0..1. */
export function wirePt(w: Layout['wires'][number], u: number): [number, number] {
  const cx = (w.x0 + w.x1) / 2;
  const cy = (w.y0 + w.y1) / 2 + w.sag * 2;
  const a = (1 - u) * (1 - u);
  const b = 2 * (1 - u) * u;
  const c = u * u;
  return [a * w.x0 + b * cx + c * w.x1, a * w.y0 + b * cy + c * w.y1];
}

export function wireD(w: Layout['wires'][number]): string {
  const cx = (w.x0 + w.x1) / 2;
  const cy = (w.y0 + w.y1) / 2 + w.sag * 2;
  return `M${w.x0} ${w.y0} Q ${cx} ${cy} ${w.x1} ${w.y1}`;
}

// ---------------------------------------------------------------------------
// Shared paint (defined once, in an always-rendered hidden SVG)
// ---------------------------------------------------------------------------

export function LaneDefs() {
  return (
    <svg className="ml-defs" width={0} height={0} aria-hidden="true">
      <defs>
        <linearGradient id="ml-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#101A2B" />
          <stop offset="0.45" stopColor="#24344F" />
          <stop offset="0.8" stopColor="#47597A" />
          <stop offset="1" stopColor="#6E7C96" />
        </linearGradient>
        <radialGradient id="ml-break" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFC27A" stopOpacity={0.85} />
          <stop offset="0.45" stopColor="#E59A62" stopOpacity={0.4} />
          <stop offset="1" stopColor="#E59A62" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="ml-cloud" cx="0.45" cy="0.35" r="0.65">
          <stop offset="0" stopColor="#7D8AA3" />
          <stop offset="0.6" stopColor="#4A5872" />
          <stop offset="1" stopColor="#2C374D" />
        </radialGradient>
        <radialGradient id="ml-cloud-warm" cx="0.5" cy="0.8" r="0.7">
          <stop offset="0" stopColor="#C99278" />
          <stop offset="1" stopColor="#53607A" />
        </radialGradient>
        <linearGradient id="ml-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3B4966" />
          <stop offset="1" stopColor="#1E2839" />
        </linearGradient>
        <linearGradient id="ml-far-2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#52627F" />
          <stop offset="1" stopColor="#323F57" />
        </linearGradient>
        <linearGradient id="ml-haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8EA0BC" stopOpacity={0} />
          <stop offset="1" stopColor="#8EA0BC" stopOpacity={0.5} />
        </linearGradient>
        <linearGradient id="ml-wall-green" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#4D7D72" />
          <stop offset="0.55" stopColor={CHAWL_GREEN} />
          <stop offset="1" stopColor="#80B6A8" />
        </linearGradient>
        <linearGradient id="ml-wall-pink" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#A9705F" />
          <stop offset="0.55" stopColor="#CC9583" />
          <stop offset="1" stopColor="#E0AE98" />
        </linearGradient>
        <linearGradient id="ml-wall-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0B1220" stopOpacity={0.55} />
          <stop offset="0.25" stopColor="#0B1220" stopOpacity={0.12} />
          <stop offset="0.75" stopColor="#0B1220" stopOpacity={0.05} />
          <stop offset="1" stopColor="#0B1220" stopOpacity={0.45} />
        </linearGradient>
        <linearGradient id="ml-stain" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1B2A2A" stopOpacity={0.4} />
          <stop offset="1" stopColor="#1B2A2A" stopOpacity={0} />
        </linearGradient>
        <radialGradient id="ml-window-lit" cx="0.5" cy="0.45" r="0.7">
          <stop offset="0" stopColor="#FFF0C2" />
          <stop offset="0.5" stopColor="#F7C267" />
          <stop offset="1" stopColor="#B4712E" />
        </radialGradient>
        <linearGradient id="ml-window-dark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#334058" />
          <stop offset="1" stopColor="#151B27" />
        </linearGradient>
        <linearGradient id="ml-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7A4E2C" />
          <stop offset="1" stopColor="#47291A" />
        </linearGradient>
        <linearGradient id="ml-tarp" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4C93D6" />
          <stop offset="0.6" stopColor={TARP_BLUE} />
          <stop offset="1" stopColor="#1C4B7E" />
        </linearGradient>
        <linearGradient id="ml-door" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1E5C57" />
          <stop offset="0.5" stopColor="#2E827B" />
          <stop offset="1" stopColor="#1E5C57" />
        </linearGradient>
        <radialGradient id="ml-home-glow" cx="0.5" cy="0.6" r="0.7">
          <stop offset="0" stopColor="#FFE6B0" />
          <stop offset="0.6" stopColor="#F4B35C" />
          <stop offset="1" stopColor="#9C5A24" />
        </radialGradient>
        <linearGradient id="ml-iron" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#14181E" />
          <stop offset="0.45" stopColor="#3A414B" />
          <stop offset="1" stopColor="#14181E" />
        </linearGradient>
        <linearGradient id="ml-gutter" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2B3B4E" />
          <stop offset="1" stopColor="#101822" />
        </linearGradient>
        <radialGradient id="ml-lamp-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFF1CF" stopOpacity={1} />
          <stop offset="0.18" stopColor={SODIUM} stopOpacity={0.85} />
          <stop offset="0.5" stopColor={SODIUM} stopOpacity={0.22} />
          <stop offset="1" stopColor={SODIUM} stopOpacity={0} />
        </radialGradient>
        <linearGradient id="ml-cone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFD08A" stopOpacity={0.42} />
          <stop offset="1" stopColor="#FFD08A" stopOpacity={0} />
        </linearGradient>
        <linearGradient id="ml-skin" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6E4128" />
          <stop offset="1" stopColor="#9A643F" />
        </linearGradient>
        {[PORTRAIT, LANDSCAPE].map(L => (
          <React.Fragment key={L.id}>
            <linearGradient id={`ml-fade-${L.id}`} gradientUnits="userSpaceOnUse" x1="0" y1={L.fadeFrom} x2="0" y2={L.fadeTo}>
              <stop offset="0" stopColor="#FFFFFF" />
              <stop offset="1" stopColor="#000000" />
            </linearGradient>
            <mask id={`ml-sky-mask-${L.id}`} maskUnits="userSpaceOnUse" x={-50} y={-50} width={L.W + 100} height={L.fadeTo + 60}>
              <rect x={-50} y={-50} width={L.W + 100} height={L.fadeTo + 60} fill={`url(#ml-fade-${L.id})`} />
            </mask>
          </React.Fragment>
        ))}
        <radialGradient id="ml-spill" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFC873" stopOpacity={0.42} />
          <stop offset="1" stopColor="#FFC873" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="ml-drip-shadow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0B1418" stopOpacity={0.5} />
          <stop offset="1" stopColor="#0B1418" stopOpacity={0} />
        </linearGradient>
        <linearGradient id="ml-pipe" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6E767D" />
          <stop offset="0.4" stopColor="#B9C0C6" />
          <stop offset="1" stopColor="#5D646B" />
        </linearGradient>
        <filter id="ml-plaster" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035 0.06" numOctaves="4" seed="7" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.08  0 0 0 0 0.13  0 0 0 0 0.12  0 0 0 -1.4 0.95" result="mottle" />
          <feComposite in="mottle" in2="SourceGraphic" operator="in" />
        </filter>
        <filter id="ml-soft" x="-20%" y="-40%" width="140%" height="180%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <filter id="ml-softer" x="-10%" y="-30%" width="120%" height="160%">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
      </defs>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The top band: sky, the far end of the lane, the wires
// ---------------------------------------------------------------------------

function Sky({ L }: { L: Layout }) {
  const r = rand(L.id === 'p' ? 11 : 23);
  const bandH = L.fadeTo + 20;
  const clouds = Array.from({ length: L.id === 'p' ? 11 : 16 }, (_, i) => ({
    x: (i / (L.id === 'p' ? 10 : 15)) * L.W + (r() - 0.5) * 40,
    y: 10 + r() * (L.fadeFrom * 0.75),
    rx: (L.id === 'p' ? 55 : 120) * (0.7 + r() * 0.6),
    ry: (L.id === 'p' ? 20 : 30) * (0.7 + r() * 0.6),
    warm: r() < 0.35,
  }));
  return (
    <g mask={`url(#ml-sky-mask-${L.id})`}>
      <rect x={-10} y={-10} width={L.W + 20} height={bandH + 10} fill="url(#ml-sky)" />
      {/* The sunset breaking under the cloud, over the sea beyond the lane. */}
      <ellipse cx={L.W * 0.74} cy={L.fadeFrom + 40} rx={L.W * 0.45} ry={L.fadeFrom * 0.55} fill="url(#ml-break)" />
      <g filter="url(#ml-soft)" opacity={0.95}>
        {clouds.map((c, i) => (
          <ellipse key={i} cx={c.x} cy={c.y} rx={c.rx} ry={c.ry} fill={c.warm ? 'url(#ml-cloud-warm)' : 'url(#ml-cloud)'} />
        ))}
      </g>
      <FarLane L={L} />
    </g>
  );
}

/** The far end of the lane: roofs with water tanks, a tower block, a mobile mast, windows lit in the rain. */
export function FarLane({ L }: { L: Layout }) {
  const r = rand(L.id === 'p' ? 101 : 202);
  const { x0, x1, base, vpX } = L.far;
  const k = L.id === 'p' ? 1 : 1.6;
  const blocks: React.ReactElement[] = [];
  const windows: React.ReactElement[] = [];
  // A tower block, far behind, in the middle.
  const tw = 30 * k;
  const th = 150 * k;
  blocks.push(<rect key="tower" x={vpX - tw / 2 + 18 * k} y={base - th} width={tw} height={th} fill="url(#ml-far-2)" opacity={0.75} />);
  for (let row = 0; row < 14; row++) {
    for (let col = 0; col < 4; col++) {
      if (r() < 0.38) windows.push(<rect key={`tw${row}-${col}`} x={vpX - tw / 2 + 18 * k + 4 * k + col * 6.4 * k} y={base - th + 8 * k + row * 9.6 * k} width={3.2 * k} height={4.2 * k} fill="#FFD38A" opacity={0.75} />);
    }
  }
  // The mobile mast: a lattice and a red light.
  const mx = vpX - 70 * k;
  blocks.push(
    <g key="mast" stroke="#1B2333" strokeWidth={1.1 * k} opacity={0.8}>
      <path d={`M${mx - 6 * k} ${base - 60 * k} L ${mx} ${base - 150 * k} L ${mx + 6 * k} ${base - 60 * k}`} fill="none" />
      {[0, 1, 2, 3, 4, 5, 6].map(i => <path key={i} d={`M${mx - 6 * k + i * 0.4 * k} ${base - 60 * k - i * 13 * k} L ${mx + 6 * k - i * 0.4 * k} ${base - 72 * k - i * 13 * k}`} />)}
    </g>,
  );
  windows.push(<circle key="mast-light" cx={mx} cy={base - 151 * k} r={2 * k} fill="#FF4A3A" />);
  // Chawl roofs, near-far, stepping down toward the middle of the lane.
  let x = x0;
  let i = 0;
  while (x < x1) {
    const w = (18 + r() * 26) * k;
    const nearEdge = Math.min(Math.abs(x - x0), Math.abs(x1 - x)) / ((x1 - x0) / 2);
    const h = (45 + (1 - nearEdge) * 10 + r() * 50) * k;
    const top = base - h;
    blocks.push(<rect key={`b${i}`} x={x} y={top} width={w + 0.5} height={h + 20} fill="url(#ml-far)" />);
    // A black water tank on the roof, now and then.
    if (r() < 0.55) {
      const tx = x + w * (0.2 + r() * 0.5);
      blocks.push(
        <g key={`t${i}`}>
          <rect x={tx} y={top - 9 * k} width={7 * k} height={9 * k} fill="#121821" />
          <ellipse cx={tx + 3.5 * k} cy={top - 9 * k} rx={3.5 * k} ry={1.3 * k} fill="#262E3C" />
        </g>,
      );
    }
    // Lit windows in twos and threes.
    for (let wy = top + 8 * k; wy < base - 8 * k; wy += 12 * k) {
      for (let wx = x + 4 * k; wx < x + w - 6 * k; wx += 9 * k) {
        if (r() < 0.24) windows.push(<rect key={`w${i}-${wx}-${wy}`} x={wx} y={wy} width={4 * k} height={5 * k} fill={r() < 0.8 ? '#FFC46E' : '#BFE3FF'} opacity={0.82} />);
      }
    }
    x += w;
    i++;
  }
  // A coconut palm against the sky on each side.
  const palm = (px: number, s: number, key: string) => (
    <g key={key} transform={`translate(${px} ${base}) scale(${s})`} opacity={0.85}>
      <path d="M0 0 C 2 -30, -4 -60, 4 -92" stroke="#1A2230" strokeWidth={3} fill="none" />
      {[-150, -115, -80, -45, -10, 25].map((a, j) => {
        const rad = (a * Math.PI) / 180;
        return <path key={j} d={`M4 -92 Q ${4 + Math.cos(rad) * 20} ${-92 + Math.sin(rad) * 14 - 6} ${4 + Math.cos(rad) * 36} ${-92 + Math.sin(rad) * 22 + 10}`} stroke="#1A2230" strokeWidth={2.4} fill="none" strokeLinecap="round" />;
      })}
    </g>
  );
  return (
    <g>
      {palm(x0 + 30 * k, k, 'palm-a')}
      {palm(x1 - 40 * k, k * 0.85, 'palm-b')}
      {blocks}
      {windows}
      <rect x={x0 - 40} y={base - 140 * k} width={x1 - x0 + 80} height={160 * k} fill="url(#ml-haze)" />
    </g>
  );
}

export function Wires({ L }: { L: Layout }) {
  return (
    <g>
      {L.wires.map((w, i) => (
        <g key={i}>
          <path d={wireD(w)} stroke="#0B0F15" strokeWidth={L.stroke * (i === 2 ? 0.8 : 1)} fill="none" />
          {Array.from({ length: L.id === 'p' ? 14 : 30 }, (_, j) => {
            const [x, y] = wirePt(w, (j + 0.5 + (i * 0.3)) / (L.id === 'p' ? 14 : 30));
            return <circle key={j} cx={x} cy={y + L.stroke * 1.1} r={L.stroke * 0.85} fill="#D8E6F4" opacity={0.85} />;
          })}
        </g>
      ))}
    </g>
  );
}

/** A kite torn loose and caught in the wires, its tail hanging. */
export function Kite({ L }: { L: Layout }) {
  const [x, y] = wirePt(L.wires[L.kite.wire], L.kite.u);
  const s = L.kite.s * 10;
  return (
    <g transform={`translate(${x} ${y + s * 0.4}) rotate(18)`}>
      <path d={`M0 ${-s} L ${s * 0.8} 0 L 0 ${s * 1.2} L ${-s * 0.8} 0 Z`} fill="#E8467C" />
      <path d={`M0 ${-s} L ${s * 0.8} 0 L 0 0 Z`} fill="#F7C934" />
      <path d={`M0 ${-s} L 0 ${s * 1.2} M ${-s * 0.8} 0 L ${s * 0.8} 0`} stroke="rgba(40, 20, 30, 0.6)" strokeWidth={0.6} />
      <path d={`M0 ${s * 1.2} q ${s * 0.4} ${s * 0.8} ${-s * 0.1} ${s * 1.6} q ${-s * 0.4} ${s * 0.8} ${s * 0.2} ${s * 1.7}`} stroke="#F7C934" strokeWidth={0.9} fill="none" />
    </g>
  );
}

// ---------------------------------------------------------------------------
// The buildings
// ---------------------------------------------------------------------------

export type WindowKind = 'grill' | 'shutters' | 'person' | 'ac';

export function Window({ x, y, w, h, lit, seed, kind }: { x: number; y: number; w: number; h: number; lit: boolean; seed: number; kind: WindowKind }) {
  const r = rand(seed);
  const bars = Math.max(3, Math.round(w / 6));
  const frame = r() < 0.5 ? '#2C5A84' : r() < 0.5 ? '#2F6F5E' : '#7A3B2E';
  return (
    <g>
      {/* Lamplight from a lit window spilling onto the wet wall. */}
      {lit && <ellipse cx={x + w / 2} cy={y + h * 0.55} rx={w * 1.25} ry={h * 0.95} fill="url(#ml-spill)" />}
      {/* The chajja: a concrete sunshade over the window, its drip-shadow under it. */}
      <rect x={x - w * 0.28} y={y - h * 0.24} width={w * 1.56} height={h * 0.09} fill="#55625F" />
      <rect x={x - w * 0.28} y={y - h * 0.24} width={w * 1.56} height={0.9} fill="rgba(226, 238, 246, 0.55)" />
      <rect x={x - w * 0.22} y={y - h * 0.15} width={w * 1.44} height={h * 0.12} fill="url(#ml-drip-shadow)" />
      {/* The painted wooden frame. */}
      <rect x={x - w * 0.08} y={y - h * 0.06} width={w * 1.16} height={h * 1.12} fill={frame} />
      <rect x={x} y={y} width={w} height={h} fill={lit ? 'url(#ml-window-lit)' : 'url(#ml-window-dark)'} />
      {lit && kind === 'person' && (
        // Someone at the window, watching the rain.
        <g fill="rgba(46, 26, 16, 0.78)">
          <ellipse cx={x + w * 0.58} cy={y + h * 0.42} rx={w * 0.12} ry={h * 0.11} />
          <path d={`M${x + w * 0.34} ${y + h} C ${x + w * 0.36} ${y + h * 0.62}, ${x + w * 0.8} ${y + h * 0.62}, ${x + w * 0.82} ${y + h} Z`} />
        </g>
      )}
      {lit && kind !== 'person' && r() < 0.6 && (
        // A curtain pulled half across.
        <path d={`M${x} ${y} L ${x + w * 0.42} ${y} Q ${x + w * 0.3} ${y + h * 0.5} ${x + w * 0.38} ${y + h} L ${x} ${y + h} Z`} fill={r() < 0.5 ? '#C44A3C' : '#5C7FB8'} opacity={0.85} />
      )}
      {!lit && (
        // The sky, reflected in dark glass.
        <path d={`M${x} ${y + h * 0.15} L ${x + w} ${y} L ${x + w} ${y + h * 0.18} L ${x} ${y + h * 0.36} Z`} fill="rgba(160, 182, 210, 0.16)" />
      )}
      {/* The iron grill. */}
      {Array.from({ length: bars }, (_, i) => (
        <rect key={i} x={x + ((i + 1) * w) / (bars + 1) - 0.4} y={y} width={0.9} height={h} fill="#1A222C" opacity={0.85} />
      ))}
      <rect x={x} y={y + h * 0.48} width={w} height={0.9} fill="#1A222C" opacity={0.85} />
      {kind === 'shutters' && (
        // Wooden louvred shutters, opened back against the wall.
        <g>
          {[-1, 1].map(side => {
            const sx = side < 0 ? x - w * 0.5 : x + w * 1.08;
            return (
              <g key={side}>
                <rect x={sx} y={y - h * 0.04} width={w * 0.42} height={h * 1.08} fill={frame} />
                {Array.from({ length: 7 }, (_, i) => (
                  <rect key={i} x={sx + w * 0.04} y={y + h * (0.05 + i * 0.14)} width={w * 0.34} height={h * 0.05} fill="rgba(0, 0, 0, 0.28)" />
                ))}
                <rect x={side < 0 ? sx : sx + w * 0.4} y={y - h * 0.04} width={1} height={h * 1.08} fill="rgba(255, 240, 220, 0.25)" />
              </g>
            );
          })}
        </g>
      )}
      {/* The sill, wet. */}
      <rect x={x - w * 0.14} y={y + h * 1.06} width={w * 1.28} height={Math.max(2, h * 0.07)} fill="#3E5E57" />
      <rect x={x - w * 0.14} y={y + h * 1.06} width={w * 1.28} height={0.8} fill="rgba(220, 236, 248, 0.6)" />
      {kind === 'ac' ? (
        // An old window air-conditioner box, dripping.
        <g>
          <rect x={x + w * 0.08} y={y + h * 1.14} width={w * 0.84} height={h * 0.34} rx={1.2} fill="#C9CCCF" />
          <rect x={x + w * 0.08} y={y + h * 1.14} width={w * 0.84} height={h * 0.05} fill="#E9ECEF" />
          {Array.from({ length: 6 }, (_, i) => (
            <rect key={i} x={x + w * (0.14 + i * 0.12)} y={y + h * 1.22} width={w * 0.06} height={h * 0.22} fill="#8E9398" />
          ))}
          <path d={`M${x + w * 0.85} ${y + h * 1.48} l 0 ${h * 0.5}`} stroke="rgba(30, 40, 50, 0.5)" strokeWidth={0.8} />
        </g>
      ) : r() < 0.45 ? (
        // A money plant spilling over the sill.
        <g>
          <path d={`M${x + w * 0.6} ${y + h * 1.06} L ${x + w * 0.64} ${y + h * 0.9} L ${x + w * 0.86} ${y + h * 0.9} L ${x + w * 0.9} ${y + h * 1.06} Z`} fill="#B5643E" />
          {[0, 1, 2, 3, 4].map(i => (
            <ellipse key={i} cx={x + w * (0.66 + (i % 3) * 0.09)} cy={y + h * (0.84 + (i % 2) * 0.06 + (i > 2 ? 0.34 + i * 0.05 : 0))} rx={w * 0.06} ry={w * 0.045} fill={i % 2 ? '#4E8F57' : '#3F7A4A'} />
          ))}
          <path d={`M${x + w * 0.88} ${y + h * 1.06} q ${w * 0.08} ${h * 0.25} ${-w * 0.02} ${h * 0.5}`} stroke="#3F7A4A" strokeWidth={0.9} fill="none" />
        </g>
      ) : null}
      {/* Rain stain running down from the sill. */}
      <rect x={x + w * 0.2} y={y + h * 1.13} width={w * 0.6} height={h * 0.8} fill="url(#ml-stain)" />
    </g>
  );
}

/** A grey drain pipe down the wall, with its collars and a swan-neck at the top. */
export function DrainPipe({ x, top, bottom, k }: { x: number; top: number; bottom: number; k: number }) {
  const pw = 4.2 * k;
  const collars: number[] = [];
  for (let y = top + 40 * k; y < bottom; y += 70 * k) collars.push(y);
  return (
    <g>
      <rect x={x - pw / 2 + 1.4 * k} y={top} width={pw} height={bottom - top} fill="rgba(10, 16, 20, 0.35)" />
      <rect x={x - pw / 2} y={top} width={pw} height={bottom - top} fill="url(#ml-pipe)" />
      {collars.map(y => <rect key={y} x={x - pw * 0.7} y={y} width={pw * 1.4} height={2.6 * k} fill="#9AA2A8" />)}
      <path d={`M${x} ${top} q 0 ${-8 * k} ${8 * k} ${-10 * k}`} stroke="#9AA2A8" strokeWidth={pw} fill="none" />
    </g>
  );
}

/** A chawl's facade: lime-washed, damp with the monsoon, its windows under their sunshades, a drain pipe. */
export function Facade({ x, w, top, bottom, floorH, wall, seed, inner, bare = 0 }: {
  x: number; w: number; top: number; bottom: number; floorH: number; wall: string; seed: number; inner: 'left' | 'right';
  /** Floors at the bottom left without windows (a lit window of the home goes there instead). */
  bare?: number;
}) {
  const r = rand(seed);
  const floors: number[] = [];
  for (let y = bottom - floorH; y > top - floorH; y -= floorH) floors.push(y);
  const innerX = inner === 'right' ? x + w : x;
  const winW = Math.min(46, w * 0.36);
  const cols = Math.max(1, Math.floor((w - 14) / (winW * 1.6)));
  const k = floorH / 150;
  const kinds: WindowKind[] = ['grill', 'shutters', 'person', 'ac'];
  return (
    <g>
      <rect x={x} y={top} width={w} height={bottom - top} fill={wall} />
      {/* Old lime-wash: mottled, and damp patches the monsoon leaves every year. */}
      <rect x={x} y={top} width={w} height={bottom - top} fill={wall} filter="url(#ml-plaster)" opacity={0.9} />
      <g filter="url(#ml-soft)">
        {Array.from({ length: Math.round((bottom - top) / 70) }, (_, i) => (
          <ellipse key={`d${i}`} cx={x + r() * w} cy={top + r() * (bottom - top)} rx={8 + r() * 20} ry={12 + r() * 30} fill="rgba(24, 40, 36, 0.32)" />
        ))}
        <rect x={x} y={bottom - 40 * k} width={w} height={40 * k} fill="rgba(20, 34, 28, 0.35)" />
      </g>
      {/* Long rain stains from the roof and the ledges. */}
      {Array.from({ length: Math.round(w / 8) }, (_, i) => (
        <rect key={`s${i}`} x={x + r() * w} y={top} width={1.5 + r() * 5} height={(bottom - top) * (0.15 + r() * 0.55)} fill="url(#ml-stain)" opacity={0.75} />
      ))}
      {/* Each floor: a band at the slab, the windows. */}
      {floors.map((fy, fi) => (
        <g key={fy}>
          <rect x={x - 2} y={fy} width={w + 4} height={floorH * 0.05} fill="rgba(20, 40, 40, 0.42)" />
          <rect x={x - 2} y={fy} width={w + 4} height={1} fill="rgba(230, 244, 250, 0.45)" />
          {Array.from({ length: 4 }, (_, j) => (
            <rect key={j} x={x + r() * w} y={fy + floorH * 0.05} width={1.2 + r() * 2.2} height={floorH * (0.1 + r() * 0.25)} fill="url(#ml-stain)" />
          ))}
          {fi >= bare && Array.from({ length: cols }, (_, ci) => {
            const wx = inner === 'right'
              ? x + 10 + ci * winW * 1.6
              : x + w - 10 - winW - ci * winW * 1.6;
            const kind = kinds[Math.floor(r() * kinds.length)];
            return <Window key={ci} x={wx} y={fy + floorH * 0.24} w={winW} h={floorH * 0.48} lit={r() < 0.55} seed={seed * 31 + fi * 7 + ci} kind={kind} />;
          })}
        </g>
      ))}
      <DrainPipe x={inner === 'right' ? innerX - 12 * k : innerX + 12 * k} top={top + 20} bottom={bottom} k={k} />
      {/* The corner toward the lane, lit by the street lights. */}
      <rect x={inner === 'right' ? innerX - 7 : innerX} y={top} width={7} height={bottom - top} fill="rgba(255, 220, 170, 0.18)" />
      <rect x={inner === 'right' ? innerX - 1 : innerX} y={top} width={1.2} height={bottom - top} fill="rgba(255, 230, 190, 0.45)" />
      <rect x={x} y={top} width={w} height={bottom - top} fill="url(#ml-wall-shade)" />
    </g>
  );
}

/** A balcony railing in cast iron. */
export function Balcony({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const n = Math.round(w / 5);
  return (
    <g>
      <rect x={x} y={y + h} width={w} height={h * 0.16} fill="#2B3138" />
      <rect x={x} y={y} width={w} height={h * 0.08} fill="#2B3138" />
      {Array.from({ length: n }, (_, i) => (
        <rect key={i} x={x + (i * w) / n} y={y} width={0.9} height={h} fill="#20252B" />
      ))}
      <path d={`M${x} ${y + h * 0.55} ${Array.from({ length: n }, (_, i) => `Q ${x + ((i + 0.5) * w) / n} ${y + h * 0.3} ${x + ((i + 1) * w) / n} ${y + h * 0.55}`).join(' ')}`} stroke="#20252B" strokeWidth={0.9} fill="none" />
    </g>
  );
}

/** A dish antenna on the wall. */
export function Dish({ x, y, s, flip }: { x: number; y: number; s: number; flip: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <path d="M0 0 L 8 6" stroke="#2A2E33" strokeWidth={1.4} />
      <ellipse cx={-2} cy={-4} rx={8} ry={10} fill="#C9CED6" transform="rotate(-20 -2 -4)" />
      <ellipse cx={-1} cy={-3.6} rx={6} ry={8} fill="#E8ECF1" transform="rotate(-20 -1 -3.6)" />
      <path d="M-2 -4 L 6 -10" stroke="#2A2E33" strokeWidth={0.9} />
    </g>
  );
}

/** The tea stall under the blue tarpaulin, at the foot of the left chawl. */
function TeaStall({ L }: { L: Layout }) {
  const { x, w, awningY } = L.stall;
  const g = L.H;
  const k = stallK(L);
  const back = awningY + 12 * k;
  const counterY = g - 56 * k;
  const r = rand(77);
  const colours = ['#F7D046', '#E8463C', '#3DAA5C', '#F28C28', '#8E5BD6', '#2FA3D6'];
  return (
    <g>
      {/* The shop's dim inside. */}
      <rect x={x} y={back} width={w - 10 * k} height={g - back} fill="#241B15" />
      <rect x={x} y={back} width={w - 10 * k} height={g - back} fill="url(#ml-wall-shade)" opacity={0.6} />
      {/* Shelves with glass jars of sweets and biscuits. */}
      {(L.id === 'p' ? [0] : [0, 1]).map(row => (
        <g key={row}>
          <rect x={x} y={back + (24 + row * 30) * k} width={w - 16 * k} height={2.4 * k} fill="#6B4426" />
          {Array.from({ length: Math.floor((w - 24 * k) / (14 * k)) }, (_, i) => (
            <g key={i} transform={`translate(${x + 6 * k + i * 14 * k} ${back + (24 + row * 30) * k})`}>
              <rect x={0} y={-15 * k} width={10 * k} height={15 * k} rx={2 * k} fill="rgba(200, 230, 240, 0.25)" stroke="rgba(220, 240, 250, 0.4)" strokeWidth={0.6} />
              <rect x={1.4 * k} y={-9 * k} width={7.2 * k} height={8 * k} rx={1.4 * k} fill={colours[(i + row * 2) % colours.length]} opacity={0.9} />
              <rect x={2 * k} y={-17 * k} width={6 * k} height={2.4 * k} fill="#B83A2E" />
            </g>
          ))}
        </g>
      ))}
      {/* The counter, wet wood, with cutting-chai glasses and the big kettle. */}
      <rect x={x} y={counterY} width={w - 6 * k} height={g - counterY} fill="url(#ml-wood)" />
      <rect x={x} y={counterY} width={w - 6 * k} height={2 * k} fill="rgba(255, 220, 170, 0.35)" />
      {[0, 1, 2].map(i => (
        <g key={i} transform={`translate(${x + 10 * k + i * 9 * k} ${counterY})`}>
          <path d={`M0 0 L ${1 * k} ${-9 * k} L ${6 * k} ${-9 * k} L ${7 * k} 0 Z`} fill="rgba(230, 240, 250, 0.35)" />
          <path d={`M${0.5 * k} ${-1 * k} L ${1.2 * k} ${-6 * k} L ${5.8 * k} ${-6 * k} L ${6.5 * k} ${-1 * k} Z`} fill="#C7792E" />
        </g>
      ))}
      <g transform={`translate(${x + w * 0.62} ${counterY})`}>
        <ellipse cx={0} cy={-1 * k} rx={13 * k} ry={3 * k} fill="#2A2420" />
        <path d={`M${-12 * k} 0 C ${-14 * k} ${-14 * k}, ${-9 * k} ${-24 * k}, 0 ${-24 * k} C ${9 * k} ${-24 * k}, ${14 * k} ${-14 * k}, ${12 * k} 0 Z`} fill="#A9B0B8" />
        <path d={`M${-8 * k} ${-20 * k} C ${-4 * k} ${-23 * k}, ${4 * k} ${-23 * k}, ${8 * k} ${-20 * k}`} stroke="#E4E8EC" strokeWidth={1.2 * k} fill="none" />
        <path d={`M${12 * k} ${-12 * k} L ${22 * k} ${-20 * k}`} stroke="#A9B0B8" strokeWidth={3 * k} strokeLinecap="round" />
        <rect x={-3 * k} y={-28 * k} width={6 * k} height={4 * k} rx={1.5 * k} fill="#2A2420" />
      </g>
      {/* The signboard over the tarpaulin: चहा · वडा पाव (tea, and vada pav). */}
      <g>
        <rect x={x + 4 * k} y={awningY - 44 * k} width={w - 18 * k} height={30 * k} rx={2 * k} fill="#F2C230" />
        <rect x={x + 4 * k} y={awningY - 44 * k} width={w - 18 * k} height={30 * k} rx={2 * k} fill="none" stroke="#B5361F" strokeWidth={1.6 * k} />
        <text x={x + 4 * k + (w - 18 * k) / 2} y={awningY - 23 * k} textAnchor="middle" fontFamily={MONSOON_DEVANAGARI}
          fontWeight={800} fontSize={L.id === 'p' ? 13 : 24} fill="#B5361F">{L.id === 'p' ? 'चहा' : 'चहा · वडा पाव'}</text>
        {/* Rust running from its bolts. */}
        <rect x={x + 10 * k} y={awningY - 15 * k} width={2 * k} height={6 * k} fill="rgba(140, 70, 30, 0.6)" />
        <rect x={x + w - 22 * k} y={awningY - 15 * k} width={2 * k} height={8 * k} fill="rgba(140, 70, 30, 0.6)" />
      </g>
      {/* Foil packet strips hanging from the tarpaulin's frame. */}
      {Array.from({ length: 6 }, (_, i) => {
        const sx = x + 8 * k + i * ((w - 30 * k) / 6);
        const c = colours[i % colours.length];
        return (
          <g key={`strip${i}`}>
            {Array.from({ length: 5 }, (__, j) => (
              <rect key={j} x={sx} y={back + 2 * k + j * 7.4 * k} width={7 * k} height={6.6 * k} rx={0.8 * k} fill={c} opacity={0.92 - j * 0.06} />
            ))}
            <rect x={sx + 2.6 * k} y={back} width={1.8 * k} height={38 * k} fill="rgba(255, 255, 255, 0.22)" />
          </g>
        );
      })}
      {/* The tarpaulin, sagging with rainwater. */}
      <path d={`M${x - 4} ${awningY} L ${x + w} ${awningY + 6 * k} L ${x + w + 4 * k} ${awningY + 20 * k}
        Q ${x + w * 0.75} ${awningY + 26 * k} ${x + w * 0.5} ${awningY + 22 * k} Q ${x + w * 0.25} ${awningY + 28 * k} ${x - 4} ${awningY + 20 * k} Z`} fill="url(#ml-tarp)" />
      <path d={`M${x + w * 0.2} ${awningY + 6 * k} Q ${x + w * 0.45} ${awningY + 20 * k} ${x + w * 0.7} ${awningY + 8 * k}`} stroke="rgba(10, 30, 60, 0.5)" strokeWidth={2 * k} fill="none" />
      <path d={`M${x - 4} ${awningY + 1} L ${x + w} ${awningY + 7 * k}`} stroke="rgba(190, 225, 255, 0.7)" strokeWidth={1.2 * k} />
      {Array.from({ length: 9 }, (_, i) => (
        <path key={`rope${i}`} d={`M${x + (i * w) / 8} ${awningY + 20 * k + r() * 4 * k} l 0 ${3 * k}`} stroke="rgba(240, 240, 220, 0.55)" strokeWidth={0.8 * k} />
      ))}
      {/* A bamboo pole holding the tarpaulin up at the lane corner. */}
      <rect x={x + w - 2 * k} y={awningY + 10 * k} width={4.5 * k} height={g - awningY} fill="#B48A4A" />
      <rect x={x + w - 2 * k} y={awningY + 10 * k} width={1.2 * k} height={g - awningY} fill="rgba(255, 230, 180, 0.5)" />
    </g>
  );
}

/** The family's building: its own façade colour, a lit window, and the home's door. */
export function Home({ L }: { L: Layout }) {
  const { x, y, w, h } = L.door;
  const k = w / 72;
  return (
    <g>
      {/* A lit window above the door, curtain drawn back. */}
      <g transform={`translate(${x + w * 0.18} ${y - 82 * k})`}>
        <rect x={-4 * k} y={-4 * k} width={w * 0.64 + 8 * k} height={48 * k} fill="#2C5A84" />
        <rect x={0} y={0} width={w * 0.64} height={40 * k} fill="url(#ml-window-lit)" />
        <path d={`M0 0 L ${w * 0.22} 0 Q ${w * 0.12} ${20 * k} ${w * 0.2} ${40 * k} L 0 ${40 * k} Z`} fill="#D2485B" opacity={0.9} />
        {[1, 2, 3, 4].map(i => <rect key={i} x={(i * w * 0.64) / 5} y={0} width={0.9} height={40 * k} fill="#1A222C" opacity={0.8} />)}
        <rect x={-6 * k} y={42 * k} width={w * 0.64 + 12 * k} height={3 * k} fill="#5B4436" />
      </g>
      {/* The stone door frame and lintel. */}
      <rect x={x - 7 * k} y={y - 12 * k} width={w + 14 * k} height={h + 12 * k} fill="#8E8676" />
      <rect x={x - 7 * k} y={y - 12 * k} width={w + 14 * k} height={7 * k} fill="#A79F8E" />
      <rect x={x - 7 * k} y={y - 12 * k} width={w + 14 * k} height={1.2} fill="rgba(255, 240, 220, 0.6)" />
      {/* Inside: warm lamplight (seen when the door opens). */}
      <rect x={x} y={y} width={w} height={h} fill="url(#ml-home-glow)" />
      <rect x={x} y={y + h * 0.82} width={w} height={h * 0.18} fill="#B06A3A" opacity={0.6} />
      {/* The brass nameplate: देसाई. */}
      <g transform={`translate(${x + w + 9 * k} ${y + 34 * k})`}>
        <rect x={-1} y={0} width={17 * k} height={9 * k} rx={1} fill="#C9A44A" />
        <text x={7.5 * k} y={6.6 * k} textAnchor="middle" fontFamily={MONSOON_DEVANAGARI} fontWeight={800} fontSize={5.4 * k} fill="#4A3410">देसाई</text>
      </g>
      {/* The step, and a rangoli the rain has half washed away. */}
      <rect x={x - 14 * k} y={L.H - 10 * k} width={w + 28 * k} height={10 * k} fill="#6F7177" />
      <rect x={x - 14 * k} y={L.H - 10 * k} width={w + 28 * k} height={1.2} fill="rgba(230, 240, 250, 0.55)" />
      <g transform={`translate(${x + w / 2} ${L.H - 5 * k})`} opacity={0.75}>
        {Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2;
          return <circle key={i} cx={Math.cos(a) * 9 * k} cy={Math.sin(a) * 2.6 * k} r={0.9 * k} fill="#F4F1EA" />;
        })}
        <ellipse cx={0} cy={0} rx={4 * k} ry={1.2 * k} fill="none" stroke="#E2475E" strokeWidth={0.8 * k} />
      </g>
      {/* A tulsi in its little shrine beside the door. */}
      <g transform={`translate(${x - 16 * k} ${L.H - 10 * k})`}>
        <path d={`M${-7 * k} 0 L ${-6 * k} ${-18 * k} L ${6 * k} ${-18 * k} L ${7 * k} 0 Z`} fill="#D6C9B2" />
        <path d={`M${-7 * k} ${-18 * k} L ${7 * k} ${-18 * k} L ${5 * k} ${-21 * k} L ${-5 * k} ${-21 * k} Z`} fill="#BFB09A" />
        <rect x={-2 * k} y={-12 * k} width={4 * k} height={4 * k} fill="#E46A3B" />
        {[-3, 0, 3].map(dx => <circle key={dx} cx={dx * k} cy={-25 * k + Math.abs(dx) * 0.6 * k} r={3.2 * k} fill="#3F7A4A" />)}
      </g>
    </g>
  );
}

/** The marigold toran over the door: strings of flowers and mango leaves. */
export function Toran({ L }: { L: Layout }) {
  const { x, y, w } = L.door;
  const k = w / 72;
  const n = 11;
  return (
    <g>
      <path d={`M${x - 6 * k} ${y - 8 * k} Q ${x + w / 2} ${y + 2 * k} ${x + w + 6 * k} ${y - 8 * k}`} stroke="#5B3A1E" strokeWidth={0.8 * k} fill="none" />
      {Array.from({ length: n }, (_, i) => {
        const u = i / (n - 1);
        const px = x - 6 * k + u * (w + 12 * k);
        const py = y - 8 * k + Math.sin(u * Math.PI) * 5 * k;
        const leaf = i % 2 === 1;
        return leaf ? (
          <path key={i} d={`M${px} ${py} q ${2.4 * k} ${6 * k} 0 ${11 * k} q ${-2.4 * k} ${-5 * k} 0 ${-11 * k} Z`} fill="#3E7D3A" />
        ) : (
          <g key={i}>
            <circle cx={px} cy={py + 3 * k} r={2.6 * k} fill={MARIGOLD} />
            <circle cx={px} cy={py + 8.4 * k} r={2.3 * k} fill={i % 4 === 0 ? '#F25C1F' : MARIGOLD} />
            <circle cx={px - 0.8 * k} cy={py + 2.4 * k} r={0.9 * k} fill="#FFE08A" />
          </g>
        );
      })}
    </g>
  );
}

/** The street lamp's iron post and arm (its light is in the moving layer). */
export function LampPost({ L }: { L: Layout }) {
  if (!L.post) return null;
  const { x, top, headX, headY } = L.post;
  const k = L.id === 'p' ? 1 : 1.5;
  return (
    <g>
      <rect x={x - 3 * k} y={top} width={6 * k} height={L.H - top} fill="url(#ml-iron)" />
      <path d={`M${x - 7 * k} ${L.H} L ${x - 5 * k} ${L.H - 26 * k} L ${x + 5 * k} ${L.H - 26 * k} L ${x + 7 * k} ${L.H} Z`} fill="#1F242B" />
      <rect x={x - 5 * k} y={L.H - 30 * k} width={10 * k} height={4 * k} fill="#2C333C" />
      <path d={`M${x} ${top + 4 * k} C ${x} ${top - 14 * k}, ${headX + 10 * k} ${headY - 18 * k}, ${headX} ${headY - 6 * k}`} stroke="#22272E" strokeWidth={3.6 * k} fill="none" strokeLinecap="round" />
      <path d={`M${headX - 9 * k} ${headY - 7 * k} L ${headX + 9 * k} ${headY - 7 * k} L ${headX + 6 * k} ${headY + 2 * k} L ${headX - 6 * k} ${headY + 2 * k} Z`} fill="#2A3038" />
      <rect x={x - 1 * k} y={top} width={1.4 * k} height={L.H - top} fill="rgba(255, 220, 170, 0.28)" />
      {/* A municipal sign on the post. */}
      <rect x={x - 9 * k} y={top + 120 * k} width={18 * k} height={11 * k} rx={1.4} fill="#14427A" />
      <rect x={x - 7.5 * k} y={top + 121.5 * k} width={15 * k} height={8 * k} rx={1} fill="none" stroke="#E8EEF6" strokeWidth={0.6} />
    </g>
  );
}

/** The gutter along the bottom edge, running with rain, and the kerb above it. */
function Gutter({ L }: { L: Layout }) {
  const y = L.gutterY;
  return (
    <g>
      <rect x={0} y={y - 4} width={L.W} height={4} fill="#5C6169" />
      <rect x={0} y={y - 4} width={L.W} height={1} fill="rgba(230, 240, 250, 0.5)" />
      <rect x={0} y={y} width={L.W} height={L.H - y} fill="url(#ml-gutter)" />
    </g>
  );
}

export function Crow({ x, y, s, flip }: { x: number; y: number; s: number; flip: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <path d="M-1 0 L -1 4 M 2 0 L 2 4" stroke="#0A0C10" strokeWidth={0.8} />
      <path d="M-8 -5 C -6 -11, 4 -12, 6 -7 L 10 -9 L 8 -5 C 6 -1, -2 1, -8 -5 Z" fill="#14171C" />
      <path d="M-8 -5 L -14 -2 L -8 -3 Z" fill="#14171C" />
      <g>
        <circle cx={5} cy={-9} r={3.2} fill="#14171C" />
        <path d="M7.5 -9.5 L 11.5 -8.6 L 7.5 -8 Z" fill="#2A2E35" />
        <circle cx={6} cy={-9.6} r={0.6} fill="#C8CDD4" />
      </g>
      <path d="M-4 -7 C -1 -9, 3 -9, 5 -7" stroke="rgba(160, 175, 200, 0.5)" strokeWidth={0.6} fill="none" />
    </g>
  );
}

// ---------------------------------------------------------------------------
// The static painting of one composition
// ---------------------------------------------------------------------------

function StaticLane({ L }: { L: Layout }) {
  const lb = leftBottom(L);
  const rb = rightBottom(L);
  return (
    <svg className={`ml-comp ml-static ml-${L.id === 'p' ? 'portrait' : 'landscape'}`} viewBox={`0 0 ${L.W} ${L.H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <Sky L={L} />
      {/* The left chawl, from the top of the picture down to the tea stall. */}
      <Facade x={L.left.x} w={L.left.w} top={L.left.top} bottom={lb} floorH={L.floorH} wall="url(#ml-wall-green)" seed={5} inner="right" />
      <Balcony x={L.left.x} y={balconyY(L, 'left')} w={L.left.w} h={L.floorH * 0.22} />
      <Dish x={L.left.x + L.left.w * 0.3} y={lb - L.floorH * 3 + L.floorH * 0.5} s={L.id === 'p' ? 0.9 : 1.6} flip={false} />
      {/* The wall strip behind the stall's sign, down to the street. */}
      <rect x={L.stall.x} y={lb} width={Math.max(L.stall.w - 6, L.left.w)} height={L.H - lb} fill="#4F7E73" />
      <rect x={L.stall.x} y={lb} width={Math.max(L.stall.w - 6, L.left.w)} height={L.H - lb} fill="url(#ml-wall-shade)" />
      <TeaStall L={L} />
      {/* The family's building, then the home's door. */}
      <Facade x={L.right.x} w={L.right.w} top={L.right.top} bottom={rb} floorH={L.floorH} wall="url(#ml-wall-pink)" seed={9} inner="left" bare={1} />
      <Balcony x={L.right.x} y={balconyY(L, 'right') - L.floorH} w={L.right.w} h={L.floorH * 0.22} />
      <Dish x={L.right.x + L.right.w * 0.72} y={rb - L.floorH * 2 + L.floorH * 0.45} s={L.id === 'p' ? 0.8 : 1.5} flip />
      <rect x={L.right.x} y={rb} width={L.right.w} height={L.H - rb} fill="#B07F6E" />
      <rect x={L.right.x} y={rb} width={L.right.w} height={L.H - rb} fill="url(#ml-wall-shade)" />
      <Home L={L} />
      <Toran L={L} />
      <LampPost L={L} />
      <Wires L={L} />
      <Kite L={L} />
      {L.crows.map((c, i) => {
        const [x, y] = wirePt(L.wires[c.wire], c.u);
        return <Crow key={i} x={x} y={y - 0.5} s={c.s} flip={c.flip} />;
      })}
      <Gutter L={L} />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The moving layer of one composition
// ---------------------------------------------------------------------------

/** One street light, dark or lit. */
export function Lamp({ x, y, s, kind, lit, justLit, dir }: {
  x: number; y: number; s: number; kind: LampKind; lit: boolean; justLit: boolean;
  /** Which way the bracket reaches out from its wall: +1 to the right, -1 to the left. */
  dir: 1 | -1;
}) {
  const r = (kind === 'far' ? 5 : kind === 'wall' ? 7 : 9) * s;
  return (
    <g>
      {kind === 'wall' && (
        <g>
          {/* An iron bracket from the wall, curling over the shade. */}
          <path d={`M${x - dir * r * 1.7} ${y - r * 2.6} C ${x - dir * r * 0.6} ${y - r * 2.9}, ${x} ${y - r * 2.6}, ${x} ${y - r * 1.5}`} stroke="#1E2329" strokeWidth={r * 0.3} fill="none" strokeLinecap="round" />
          <path d={`M${x - dir * r * 1.7} ${y - r * 1.2} L ${x - dir * r * 1.7} ${y - r * 3.2}`} stroke="#1E2329" strokeWidth={r * 0.36} />
          <path d={`M${x - r * 0.9} ${y - r * 0.7} L ${x + r * 0.9} ${y - r * 0.7} L ${x + r * 0.6} ${y - r * 1.5} L ${x - r * 0.6} ${y - r * 1.5} Z`} fill="#272C33" />
        </g>
      )}
      <g className={lit ? `ml-lamp ml-lamp-on${justLit ? ' ml-lamp-flick' : ''}` : 'ml-lamp'}>
        <circle cx={x} cy={y} r={r * (kind === 'post' ? 9 : 6.5)} fill="url(#ml-lamp-glow)" />
        <circle cx={x} cy={y} r={r * 0.75} fill="#FFF6DC" />
      </g>
      {!lit && <circle cx={x} cy={y} r={r * 0.7} fill="#5A6170" opacity={0.85} />}
    </g>
  );
}

/** The family at the open door: Aai waving, and the little sister in her yellow raincoat. */
export function Family({ L }: { L: Layout }) {
  const { x, y, w, h } = L.door;
  const k = w / 72;
  return (
    <g transform={`translate(${x + w / 2} ${y + h}) scale(${k})`}>
    <g className="ml-family">
      {/* Aai, in a green saree with a red border, the pallu over her shoulder. */}
      <g transform="translate(-8 0)">
        <path d="M-15 0 C -15 -30, -12 -60, -9 -86 L 9 -86 C 12 -60, 15 -30, 15 0 Z" fill="#2F8A5A" />
        <path d="M-15 0 L 15 0 L 14.6 -6 L -14.6 -6 Z" fill="#C2342A" />
        <path d="M-9 -86 L 9 -86 L 13 -50 L 2 -58 Z" fill="#257049" />
        <path d="M6 -86 C 12 -70, 14 -50, 13 -38" stroke="#C2342A" strokeWidth={2.4} fill="none" />
        <path d="M-9 -86 C -14 -84, -15 -76, -14 -64" stroke="url(#ml-skin)" strokeWidth={4.6} fill="none" strokeLinecap="round" />
        <g className="ml-wave" style={{ transformOrigin: '9px -84px' }}>
          <path d="M9 -84 C 16 -90, 20 -100, 21 -112" stroke="url(#ml-skin)" strokeWidth={4.4} fill="none" strokeLinecap="round" />
          <circle cx={21} cy={-114} r={3.2} fill="#9A643F" />
          {[0, 1, 2].map(i => <circle key={i} cx={20.5} cy={-104 + i * 2.6} r={1.1} fill={i % 2 ? '#F2C14E' : '#2F8A5A'} />)}
        </g>
        <rect x={-3} y={-92} width={6} height={7} fill="#7A4A2E" />
        <ellipse cx={0} cy={-100} rx={9} ry={10.5} fill="#8D5A3B" />
        <path d="M-9 -104 C -9 -114, 9 -114, 9 -104 C 6 -108, -6 -108, -9 -104 Z" fill="#1A1210" />
        <circle cx={-6} cy={-96} r={4.2} fill="#1A1210" />
        <circle cx={0} cy={-104.4} r={0.9} fill="#D3233A" />
        <path d="M-3.5 -100 Q -2.5 -101.6 -1.5 -100 M 1.5 -100 Q 2.5 -101.6 3.5 -100" stroke="#2A1A10" strokeWidth={0.8} fill="none" />
        <path d="M-2.5 -95.4 Q 0 -93.4 2.5 -95.4" stroke="#5A2A1A" strokeWidth={0.9} fill="none" strokeLinecap="round" />
        <path d="M-6 -86 Q 0 -80 6 -86" stroke="#F2C14E" strokeWidth={0.8} fill="none" />
      </g>
      {/* The little sister, hood up, jumping for joy. */}
      <g className="ml-hop" transform="translate(16 0)">
        <rect x={-6} y={-7} width={4.4} height={7} rx={1} fill="#C2342A" />
        <rect x={1.6} y={-7} width={4.4} height={7} rx={1} fill="#C2342A" />
        <path d="M-9 -8 C -10 -24, -8 -36, -6 -42 L 6 -42 C 8 -36, 10 -24, 9 -8 Z" fill="#F5C518" />
        <path d="M0 -42 L 0 -10" stroke="#C99E10" strokeWidth={0.8} />
        {[-34, -27, -20].map(cy => <circle key={cy} cx={1.6} cy={cy} r={0.8} fill="#2A2A2A" />)}
        <path d="M-6 -40 C -12 -46, -13 -54, -11 -60" stroke="#F5C518" strokeWidth={3.6} fill="none" strokeLinecap="round" />
        <path d="M6 -40 C 12 -46, 13 -54, 11 -60" stroke="#F5C518" strokeWidth={3.6} fill="none" strokeLinecap="round" />
        <circle cx={-11} cy={-62} r={2.2} fill="#8D5A3B" />
        <circle cx={11} cy={-62} r={2.2} fill="#8D5A3B" />
        <path d="M-8.6 -48 C -9.6 -62, 9.6 -62, 8.6 -48 C 7 -44, -7 -44, -8.6 -48 Z" fill="#F5C518" />
        <ellipse cx={0} cy={-50} rx={6} ry={6.6} fill="#8D5A3B" />
        <path d="M-6 -53 C -4 -58, 4 -58, 6 -53" fill="#1A1210" />
        <path d="M-3 -50 Q -2 -51.4 -1 -50 M 1 -50 Q 2 -51.4 3 -50" stroke="#2A1A10" strokeWidth={0.7} fill="none" />
        <path d="M-2.4 -46.6 Q 0 -43.8 2.4 -46.6" fill="#5A1A14" />
      </g>
      {/* Warm rim light from the house behind them. */}
      <path d="M-23 -60 C -24 -40, -24 -20, -23 0" stroke="rgba(255, 220, 160, 0.5)" strokeWidth={1.4} fill="none" />
    </g>
    </g>
  );
}

/** A paper boat, folded from a newspaper. */
export function PaperBoat({ s }: { s: number }) {
  return (
    <g transform={`scale(${s})`}>
      <ellipse cx={0} cy={2} rx={14} ry={2.2} fill="rgba(10, 20, 30, 0.45)" />
      <path d="M-14 -2 L 14 -2 L 9 4 L -9 4 Z" fill={PAPER} />
      <path d="M-14 -2 L 0 -14 L 14 -2 Z" fill="#E6DCC6" />
      <path d="M-6 -2 L 0 -14 L 6 -2 Z" fill="#F8F2E4" />
      {[-8, -4, 4, 8].map(x => <path key={x} d={`M${x - 2} 0.6 L ${x + 2} 0.6`} stroke="rgba(60, 60, 70, 0.45)" strokeWidth={0.7} />)}
      <path d="M-14 -2 L 14 -2" stroke="rgba(120, 110, 90, 0.5)" strokeWidth={0.6} />
    </g>
  );
}

function MovingLane({ L, lit, justLit, open, boatKey, ending }: {
  L: Layout; lit: number; justLit: number; open: boolean; boatKey: number; ending: boolean;
}) {
  const kS = stallK(L);
  const kW = L.id === 'p' ? 1 : 1.7;
  const { x: sx, w: sw, awningY } = L.stall;
  const doorK = L.door.w / 72;
  const post = L.lamps[5];
  return (
    <svg className={`ml-comp ml-moving ml-${L.id === 'p' ? 'portrait' : 'landscape'}`} viewBox={`0 0 ${L.W} ${L.H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {/* The home lamp's light pouring down through the rain, once it is lit. */}
      <path className={lit >= 6 ? 'ml-cone ml-cone-on' : 'ml-cone'} d={`M${post.x - 8 * kW} ${post.y + 4} L ${post.x + 8 * kW} ${post.y + 4} L ${post.x + 70 * kW} ${L.gutterY} L ${post.x - 120 * kW} ${L.gutterY} Z`} fill="url(#ml-cone)" />
      {L.lamps.map((p, i) => <Lamp key={i} {...p} lit={i < lit} justLit={i === justLit} dir={p.x < L.W / 2 ? 1 : -1} />)}
      {/* The stall's own bulb, always on, swinging a little in the wind. */}
      <g className="ml-swing" style={{ transformOrigin: `${sx + sw * 0.32}px ${awningY + 10 * kS}px` }}>
        <path d={`M${sx + sw * 0.32} ${awningY + 10 * kS} l 0 ${16 * kS}`} stroke="#1A1D22" strokeWidth={0.8 * kS} />
        <circle cx={sx + sw * 0.32} cy={awningY + 30 * kS} r={34 * kS} fill="url(#ml-lamp-glow)" opacity={0.75} />
        <circle cx={sx + sw * 0.32} cy={awningY + 30 * kS} r={3.4 * kS} fill="#FFF3D2" />
      </g>
      {/* Steam off the kettle. */}
      {[0, 1, 2].map(i => (
        <path key={`steam${i}`} className="ml-steam" style={{ animationDelay: `${-i * 1.1}s` }}
          d={`M${sx + sw * 0.62} ${L.H - 56 * kS - 30 * kS} c ${-4 * kS} ${-8 * kS}, ${5 * kS} ${-14 * kS}, 0 ${-24 * kS}`} stroke="rgba(240, 244, 250, 0.55)" strokeWidth={2.4 * kS} fill="none" strokeLinecap="round" />
      ))}
      {/* Rain running off the tarpaulin's low point. */}
      {[0, 1, 2, 3, 4].map(i => (
        <circle key={`drip${i}`} className="ml-drip" style={{ animationDelay: `${-i * 0.27}s`, ['--ml-fall' as string]: `${L.H - awningY - 40 * kS}px` }}
          cx={sx + sw * (i % 2 ? 0.5 : 0.52)} cy={awningY + 24 * kS} r={1.3 * kS} fill="#CFE3F5" />
      ))}
      <path className="ml-stream" d={`M${sx + sw * 0.5} ${awningY + 24 * kS} L ${sx + sw * 0.5} ${L.H - 58 * kS}`} stroke="rgba(200, 225, 245, 0.35)" strokeWidth={1.2 * kS} strokeDasharray={`${3 * kS} ${6 * kS}`} />
      {/* Laundry on the left balcony, heavy with rain, stirring. */}
      <g>
        {(() => {
          const by = balconyY(L, 'left');
          const items = [
            { dx: 0.08, w: 0.26, h: 0.9, c: '#C2342A', b: '#F2C14E' },
            { dx: 0.4, w: 0.18, h: 0.55, c: '#F3F0E8', b: '#D8D2C2' },
            { dx: 0.64, w: 0.22, h: 0.7, c: '#3D6FB8', b: '#2B4F86' },
          ];
          return (
            <g>
              <path d={`M${L.left.x} ${by - L.floorH * 0.3} L ${L.left.x + L.left.w} ${by - L.floorH * 0.32}`} stroke="#1A1D22" strokeWidth={0.8 * kW} />
              {items.map((it, i) => {
                const ix = L.left.x + L.left.w * it.dx;
                const iw = L.left.w * it.w;
                const ih = L.floorH * 0.36 * it.h;
                const top = by - L.floorH * 0.3;
                return (
                  <g key={i} className="ml-cloth" style={{ transformOrigin: `${ix + iw / 2}px ${top}px`, animationDelay: `${-i * 1.3}s` }}>
                    <path d={`M${ix} ${top} L ${ix + iw} ${top} L ${ix + iw * 0.94} ${top + ih} Q ${ix + iw / 2} ${top + ih * 1.08} ${ix + iw * 0.06} ${top + ih} Z`} fill={it.c} />
                    <rect x={ix} y={top + ih * 0.82} width={iw} height={ih * 0.12} fill={it.b} opacity={0.9} />
                    <rect x={ix + iw * 0.15} y={top} width={iw * 0.14} height={ih} fill="rgba(0, 0, 0, 0.12)" />
                  </g>
                );
              })}
            </g>
          );
        })()}
      </g>
      {/* The door: two green panels that swing open at the end. */}
      <g>
        {ending && <Family L={L} />}
        <g className={open ? 'ml-door-l ml-open' : 'ml-door-l'} style={{ transformOrigin: `${L.door.x}px ${L.door.y}px` }}>
          <rect x={L.door.x} y={L.door.y} width={L.door.w / 2} height={L.door.h} fill="url(#ml-door)" />
          <rect x={L.door.x + 5 * doorK} y={L.door.y + 10 * doorK} width={L.door.w / 2 - 10 * doorK} height={L.door.h * 0.36} fill="none" stroke="rgba(10, 40, 36, 0.55)" strokeWidth={1.4 * doorK} />
          <rect x={L.door.x + 5 * doorK} y={L.door.y + L.door.h * 0.5} width={L.door.w / 2 - 10 * doorK} height={L.door.h * 0.4} fill="none" stroke="rgba(10, 40, 36, 0.55)" strokeWidth={1.4 * doorK} />
          <circle cx={L.door.x + L.door.w / 2 - 5 * doorK} cy={L.door.y + L.door.h * 0.46} r={2.2 * doorK} fill="#D7B34E" />
        </g>
        <g className={open ? 'ml-door-r ml-open' : 'ml-door-r'} style={{ transformOrigin: `${L.door.x + L.door.w}px ${L.door.y}px` }}>
          <rect x={L.door.x + L.door.w / 2} y={L.door.y} width={L.door.w / 2} height={L.door.h} fill="url(#ml-door)" />
          <rect x={L.door.x + L.door.w / 2 + 5 * doorK} y={L.door.y + 10 * doorK} width={L.door.w / 2 - 10 * doorK} height={L.door.h * 0.36} fill="none" stroke="rgba(10, 40, 36, 0.55)" strokeWidth={1.4 * doorK} />
          <rect x={L.door.x + L.door.w / 2 + 5 * doorK} y={L.door.y + L.door.h * 0.5} width={L.door.w / 2 - 10 * doorK} height={L.door.h * 0.4} fill="none" stroke="rgba(10, 40, 36, 0.55)" strokeWidth={1.4 * doorK} />
          <circle cx={L.door.x + L.door.w / 2 + 5 * doorK} cy={L.door.y + L.door.h * 0.46} r={2.2 * doorK} fill="#D7B34E" />
        </g>
        {/* Light leaking round the closed door. */}
        {!open && <rect x={L.door.x + L.door.w / 2 - 0.8 * doorK} y={L.door.y + 4} width={1.6 * doorK} height={L.door.h - 8} fill="#FFD58A" opacity={0.85} />}
      </g>
      {/* The gutter: water running, light glancing off it, and the paper boats. */}
      <g>
        {Array.from({ length: L.id === 'p' ? 6 : 12 }, (_, i) => (
          <path key={`flow${i}`} className="ml-flow" style={{ animationDelay: `${-i * 0.6}s` }}
            d={`M${(i / (L.id === 'p' ? 6 : 12)) * L.W} ${L.gutterY + 5 + (i % 3) * 4 * kW} l ${24 * kW} 0`} stroke="rgba(190, 215, 240, 0.4)" strokeWidth={1.1 * kW} strokeLinecap="round" />
        ))}
        {/* One boat always resting in the corner puddle by the door. */}
        <g transform={`translate(${L.door.x - 18 * doorK} ${L.gutterY + 9 * kW})`}>
          <g className="ml-bob"><PaperBoat s={0.7 * kW} /></g>
        </g>
        {boatKey > 0 && (
          <g key={`boat-${boatKey}`} className="ml-sail" style={{ ['--ml-run' as string]: `${L.W + 120}px` }}>
            <g transform={`translate(-60 ${L.gutterY + 10 * kW})`}>
              <g className="ml-bob"><PaperBoat s={0.9 * kW} /></g>
            </g>
          </g>
        )}
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The story card
// ---------------------------------------------------------------------------

export function CaptionCard({ caption, golden, top }: { caption: MonsoonCaption; golden: boolean; top: boolean }) {
  return (
    <div className={top ? 'ml-caption ml-caption-top' : 'ml-caption'} role="status" aria-live="polite" data-testid="monsoon-caption">
      <div className="ml-caption-card" style={golden ? { boxShadow: `0 0 0 2px ${monsoonRgba('#FFD27A', 0.85)}, 0 24px 48px rgba(6, 12, 24, 0.55), 0 0 60px ${monsoonRgba('#FFD27A', 0.4)}` } : undefined}>
        <svg className="ml-caption-boat" viewBox="-18 -18 36 26" aria-hidden="true"><PaperBoat s={1.1} /></svg>
        {caption.eyebrow && <p className="ml-caption-eyebrow">{caption.eyebrow}</p>}
        <p className="ml-caption-line" style={{ fontFamily: MONSOON_SERIF }}>{caption.line}</p>
        {caption.sub && <p className="ml-caption-sub" style={{ fontFamily: MONSOON_SERIF }}>{caption.sub}</p>}
        {/* Raindrops on the paper. */}
        <span className="ml-spot" style={{ left: '12%', top: '18%' }} />
        <span className="ml-spot" style={{ right: '9%', bottom: '22%', width: 9, height: 9 }} />
        <span className="ml-spot" style={{ right: '28%', top: '10%', width: 5, height: 5 }} />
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

/** Drops of rain on the screen's glass after a splash. */
export const LENS = Array.from({ length: 14 }, (_, i) => {
  const r = rand(900 + i);
  const edge = r();
  // Mostly round the edges, so the player is never hidden.
  const left = edge < 0.5 ? r() * 22 : 78 + r() * 22;
  return { left, top: 6 + r() * 84, size: 10 + r() * 26, delay: r() * 180 };
});

export const RIPPLES = Array.from({ length: 8 }, (_, i) => {
  const r = rand(700 + i);
  const left = i % 2 === 0 ? 2 + r() * 20 : 78 + r() * 20;
  return { left, delay: -r() * 1.6, dur: 1.2 + r() * 0.8 };
});

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

/** A tile of rain streaks at random (deterministic), as an SVG data URI. */
export function rainTile(seed: number, size: number, n: number, len: number, alpha: number, width: number): string {
  const r = rand(seed);
  let lines = '';
  for (let i = 0; i < n; i++) {
    const x = (r() * size).toFixed(1);
    const y = (r() * size).toFixed(1);
    const l = (len * (0.6 + r() * 0.8)).toFixed(1);
    const a = (alpha * (0.5 + r() * 0.5)).toFixed(2);
    lines += `<path d="M${x} ${y} l 0 ${l}" stroke="rgba(214,228,246,${a})" stroke-width="${width}" stroke-linecap="round"/>`;
    // Streaks that run off the bottom continue at the top, so the tile repeats seamlessly.
    lines += `<path d="M${x} ${(Number(y) - size).toFixed(1)} l 0 ${l}" stroke="rgba(214,228,246,${a})" stroke-width="${width}" stroke-linecap="round"/>`;
  }
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${lines}</svg>`)}")`;
}

const RAIN_NEAR = rainTile(501, 240, 14, 34, 0.5, 1.2);
const RAIN_FAR = rainTile(733, 160, 22, 16, 0.38, 0.9);

export const GRAIN = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0.45  0 0 0 0 0.5  0 0 0 0 0.6  0 0 0 0.55 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>',
)}")`;

export const LANE_CSS = `
.ml-root { position: absolute; inset: 0; overflow: hidden; pointer-events: none; transition: opacity 250ms ease-out; }
.ml-defs { position: absolute; width: 0; height: 0; overflow: hidden; }
.ml-comp { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.ml-static { will-change: transform; }
.ml-portrait { display: none; }
@media (max-aspect-ratio: 1/1) {
  .ml-portrait { display: block; }
  .ml-landscape { display: none; }
}
.ml-grade { position: absolute; inset: 0; mix-blend-mode: soft-light;
  background: linear-gradient(180deg, rgba(40, 62, 110, 0.7) 0%, rgba(54, 84, 120, 0.45) 55%, rgba(30, 50, 70, 0.6) 100%); }
.ml-cool { position: absolute; inset: 0;
  background:
    radial-gradient(ellipse 80% 70% at 50% 55%, rgba(0, 0, 0, 0) 55%, rgba(6, 12, 24, 0.28) 82%, rgba(4, 8, 18, 0.55) 100%),
    linear-gradient(to top, rgba(10, 22, 40, 0.3), rgba(10, 22, 40, 0) 18%); }
.ml-warmth { position: absolute; inset: 0; mix-blend-mode: screen; transition: opacity 1.6s ease;
  background: radial-gradient(ellipse 34% 40% at 82% 74%, rgba(255, 190, 110, 0.22), rgba(255, 190, 110, 0) 70%); }
.ml-grain { position: absolute; inset: 0; background-image: ${GRAIN}; background-size: 160px 160px; opacity: 0.09; mix-blend-mode: overlay; }
.ml-rain { position: absolute; inset: -20vh -20vw; pointer-events: none; transition: opacity 2s ease; }
.ml-rain-sheet { position: absolute; inset: 0; transform: rotate(9deg); }
.ml-rain-layer { position: absolute; left: 0; right: 0; top: -100%; height: 300%; will-change: transform;
  background-image: ${RAIN_NEAR}; background-size: 240px 240px; animation: ml-fall 620ms linear infinite; }
.ml-rain-layer.ml-far { opacity: 0.7; background-image: ${RAIN_FAR}; background-size: 160px 160px; animation-name: ml-fall-far; animation-duration: 900ms; }
.ml-ripple { position: absolute; bottom: calc(1.4vh + env(safe-area-inset-bottom, 0px)); width: 30px; height: 7px; border-radius: 50%;
  border: 1.3px solid rgba(214, 228, 246, 0.55); opacity: 0; animation: ml-ripple 1.4s ease-out infinite; }
.ml-lamp { opacity: 0; transition: opacity 900ms ease; }
.ml-lamp-on { opacity: 1; }
.ml-lamp-flick { animation: ml-flick 1300ms linear 1 both; }
.ml-cone { opacity: 0; transition: opacity 1.4s ease; }
.ml-cone-on { opacity: 1; }
.ml-swing { animation: ml-swing 3.6s ease-in-out infinite; }
.ml-steam { opacity: 0; transform-box: fill-box; transform-origin: 50% 100%; animation: ml-steam 3.3s ease-out infinite; }
.ml-drip { opacity: 0; animation: ml-drip 1.35s cubic-bezier(.5, 0, .9, .5) infinite; }
.ml-stream { animation: ml-stream 500ms linear infinite; }
.ml-cloth { animation: ml-cloth 5.5s ease-in-out infinite; }
.ml-flow { animation: ml-flow 2.4s linear infinite; }
.ml-bob { animation: ml-bob 1.9s ease-in-out infinite; }
.ml-sail { animation: ml-sail 6.5s cubic-bezier(.35, .1, .45, 1) 1 both; }
.ml-door-l, .ml-door-r { transition: transform 1100ms cubic-bezier(.3, .8, .3, 1); }
.ml-door-l.ml-open { transform: scaleX(0.12); }
.ml-door-r.ml-open { transform: scaleX(0.12); }
.ml-family { animation: ml-arrive 900ms cubic-bezier(.2, .8, .2, 1) 500ms 1 both; }
.ml-wave { animation: ml-wave 900ms ease-in-out infinite; }
.ml-hop { animation: ml-hop 700ms ease-in-out infinite; }
.ml-lens { position: absolute; border-radius: 50%; opacity: 0; animation: ml-lens 2000ms ease-out 1 both;
  background: radial-gradient(circle at 35% 30%, rgba(255, 255, 255, 0.75) 0%, rgba(255, 255, 255, 0.12) 22%, rgba(180, 210, 240, 0.08) 55%, rgba(255, 255, 255, 0.35) 80%, rgba(255, 255, 255, 0) 82%);
  box-shadow: inset 0 -2px 4px rgba(0, 20, 50, 0.25); }
.ml-splash-tint { position: absolute; inset: 0; animation: ml-glow 900ms ease-out 1 forwards;
  background: radial-gradient(ellipse 90% 80% at 50% 50%, rgba(0, 0, 0, 0) 58%, rgba(120, 170, 220, 0.3) 100%); }
.ml-dry-glow { position: absolute; inset: 0; mix-blend-mode: screen; animation: ml-glow 1300ms ease-out 1 forwards;
  background: radial-gradient(ellipse 50% 30% at 50% 88%, rgba(255, 210, 130, 0.35), rgba(255, 210, 130, 0) 70%); }
.ml-home-light { position: absolute; inset: 0; mix-blend-mode: screen; opacity: 0; animation: ml-home 2.6s ease-out 600ms 1 forwards;
  background: radial-gradient(ellipse 45% 55% at 88% 80%, rgba(255, 200, 120, 0.42), rgba(255, 200, 120, 0) 70%); }
.ml-caption { position: absolute; left: 50%; bottom: calc(12vh + env(safe-area-inset-bottom, 0px)); width: min(560px, calc(100% - 32px));
  transform: translateX(-50%); animation: ml-caption-in 520ms cubic-bezier(.2,.8,.2,1) 1 both; z-index: 5; }
.ml-caption-card { position: relative; padding: 22px 26px 20px 96px; border-radius: 6px; text-align: left; overflow: hidden;
  background:
    radial-gradient(120% 90% at 0% 0%, rgba(255, 255, 255, 0.4), rgba(255, 255, 255, 0) 60%),
    linear-gradient(176deg, #FBF6EA 0%, #F2EAD8 70%, #E8DDC6 100%);
  box-shadow: 0 24px 48px rgba(6, 12, 24, 0.55), inset 0 0 0 1px rgba(120, 110, 90, 0.25), inset 0 -3px 0 rgba(120, 110, 90, 0.18); }
.ml-caption-card::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 6px; background: linear-gradient(180deg, ${TARP_BLUE}, #1C4B7E); }
.ml-caption-boat { position: absolute; left: 22px; top: 50%; width: 60px; height: 46px; transform: translateY(-50%);
  filter: drop-shadow(0 6px 8px rgba(20, 30, 50, 0.3)); }
.ml-caption-eyebrow { font: 800 11px/1 var(--font-inter), Inter, system-ui, sans-serif; letter-spacing: 0.24em; text-transform: uppercase; color: ${TARP_BLUE}; }
.ml-caption-line { margin-top: 8px; font-size: clamp(21px, 3.2vw, 30px); font-weight: 700; line-height: 1.18; color: ${INK}; text-wrap: balance; }
.ml-caption-sub { margin-top: 6px; font-size: clamp(14px, 1.8vw, 17px); font-style: italic; font-weight: 500; line-height: 1.35; color: rgba(31, 36, 48, 0.78); text-wrap: balance; }
.ml-spot { position: absolute; width: 7px; height: 7px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, rgba(255, 255, 255, 0.6), rgba(120, 140, 170, 0.18) 60%, rgba(120, 140, 170, 0) 70%); }
@keyframes ml-fall { from { transform: translateY(0); } to { transform: translateY(240px); } }
@keyframes ml-fall-far { from { transform: translateY(0); } to { transform: translateY(160px); } }
@keyframes ml-ripple { 0% { transform: scale(0.2); opacity: 0.9; } 100% { transform: scale(1.4); opacity: 0; } }
@keyframes ml-flick { 0% { opacity: 0; } 8% { opacity: 0.9; } 14% { opacity: 0.15; } 24% { opacity: 1; } 30% { opacity: 0.4; } 44% { opacity: 1; } 100% { opacity: 1; } }
@keyframes ml-swing { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } }
@keyframes ml-steam { 0% { opacity: 0; transform: translateY(0) scaleX(1); } 25% { opacity: 0.7; } 100% { opacity: 0; transform: translateY(-14px) scaleX(1.6); } }
@keyframes ml-drip { 0% { opacity: 0; transform: translateY(0); } 10% { opacity: 0.95; } 90% { opacity: 0.8; } 100% { opacity: 0; transform: translateY(var(--ml-fall, 120px)); } }
@keyframes ml-stream { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -9; } }
@keyframes ml-cloth { 0%, 100% { transform: rotate(-1.6deg); } 50% { transform: rotate(1.8deg); } }
@keyframes ml-flow { 0% { transform: translateX(-30px); opacity: 0; } 20% { opacity: 1; } 80% { opacity: 1; } 100% { transform: translateX(60px); opacity: 0; } }
@keyframes ml-bob { 0%, 100% { transform: translateY(0) rotate(-3deg); } 50% { transform: translateY(-2.4px) rotate(3deg); } }
@keyframes ml-sail { from { transform: translateX(0); } to { transform: translateX(var(--ml-run, 600px)); } }
@keyframes ml-arrive { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
@keyframes ml-wave { 0%, 100% { transform: rotate(-14deg); } 50% { transform: rotate(16deg); } }
@keyframes ml-hop { 0%, 100% { transform: translate(16px, 0); } 50% { transform: translate(16px, -7px); } }
@keyframes ml-lens { 0% { opacity: 0; transform: scale(0.6) translateY(0); } 10% { opacity: 1; transform: scale(1) translateY(0); } 70% { opacity: 0.9; } 100% { opacity: 0; transform: scale(1) translateY(26px); } }
@keyframes ml-glow { 0% { opacity: 0; } 20% { opacity: 1; } 100% { opacity: 0; } }
@keyframes ml-home { from { opacity: 0; } to { opacity: 1; } }
@keyframes ml-caption-in { from { opacity: 0; transform: translate(-50%, -18px) rotate(-1.5deg); } to { opacity: 1; transform: translate(-50%, 0) rotate(0); } }
@media (max-aspect-ratio: 1/1) {
  .ml-caption { bottom: calc(14vh + env(safe-area-inset-bottom, 0px)); }
  /* At the end the family is at the door, low on the right: the card goes up, out of their way. */
  .ml-caption-top { bottom: auto; top: calc(16vh + env(safe-area-inset-top, 0px)); }
  .ml-caption-card { padding: 18px 18px 16px 80px; }
  .ml-caption-boat { left: 14px; width: 50px; height: 40px; }
}
@media (prefers-reduced-motion: reduce) {
  .ml-rain-layer, .ml-ripple, .ml-swing, .ml-steam, .ml-drip, .ml-stream, .ml-cloth, .ml-flow, .ml-bob, .ml-wave, .ml-hop, .ml-lamp-flick { animation: none; }
  .ml-sail, .ml-family, .ml-caption, .ml-lens, .ml-home-light { animation-duration: 1ms; }
  .ml-door-l, .ml-door-r, .ml-lamp, .ml-cone { transition: none; }
}
`;

// ---------------------------------------------------------------------------
// The lane
// ---------------------------------------------------------------------------

export default function MonsoonLane({
  scene, caption, filed, total, dryKey, splashKey, ending, allDry, held,
}: MonsoonLaneProps): React.ReactElement {
  const splashing = useMoment(splashKey, 2100);
  const dryNow = useMoment(dryKey, 1300);
  // Six street lights, coming on as the crossings are filed; all of them, and the home lamp, at the end.
  const lit = ending ? 6 : Math.max(0, Math.min(6, Math.floor((filed * 6) / Math.max(1, total))));
  const prevLit = useRef(lit);
  const [justLit, setJustLit] = useState(-1);
  useEffect(() => {
    if (lit > prevLit.current) {
      setJustLit(lit - 1);
      const id = setTimeout(() => setJustLit(-1), 1400);
      prevLit.current = lit;
      return () => clearTimeout(id);
    }
    prevLit.current = lit;
    return undefined;
  }, [lit]);

  return (
    <div className="ml-root" aria-hidden="true" data-testid="monsoon-lane" data-scene={scene} data-lit={lit} style={{ opacity: held ? 0.6 : 1 }}>
      <style dangerouslySetInnerHTML={{ __html: LANE_CSS }} />
      <LaneDefs />
      <div className="ml-grade" />
      <div className="ml-cool" />
      <div className="ml-warmth" style={{ opacity: 0.6 + lit * 0.07 }} />

      <StaticLane L={PORTRAIT} />
      <StaticLane L={LANDSCAPE} />
      <MovingLane L={PORTRAIT} lit={lit} justLit={justLit} open={ending} boatKey={dryKey} ending={ending} />
      <MovingLane L={LANDSCAPE} lit={lit} justLit={justLit} open={ending} boatKey={dryKey} ending={ending} />

      <div className="ml-rain" style={{ opacity: ending ? 0.45 : 1 }}>
        <div className="ml-rain-sheet">
          <div className="ml-rain-layer ml-far" />
          <div className="ml-rain-layer" />
        </div>
      </div>
      {RIPPLES.map((r, i) => (
        <span key={i} className="ml-ripple" style={{ left: `${r.left}%`, animationDelay: `${r.delay}s`, animationDuration: `${r.dur}s` }} />
      ))}

      {dryNow && <div key={`dry-${dryKey}`} className="ml-dry-glow" />}
      {splashing && <div key={`tint-${splashKey}`} className="ml-splash-tint" />}
      {splashing && LENS.map((d, i) => (
        <span key={`lens-${splashKey}-${i}`} className="ml-lens" style={{ left: `${d.left}%`, top: `${d.top}%`, width: d.size, height: d.size * 1.08, animationDelay: `${d.delay}ms` }} />
      ))}
      {ending && <div className="ml-home-light" />}

      <div className="ml-grain" />

      {caption && <CaptionCard key={caption.line} caption={caption} golden={ending && allDry} top={ending} />}
    </div>
  );
}
