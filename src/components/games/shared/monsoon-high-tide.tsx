'use client';

/**
 * monsoon-high-tide.tsx — Level 3, High Tide: "A scooter passes and sends a
 * wave, so I wait with my foot in the air." The same Mumbai chawl lane, late
 * on the same night: the storm has broken up, a full moon is tearing through
 * the clouds, and the sea at the end of the lane is coming over the wall.
 * Above the video, below the canvas; not mirrored; never interactive.
 *
 * As at Levels 1 and 2, only the edges are painted and the middle stays clear
 * for the player (the manhole and its pole are drawn on the canvas, at their
 * real feet):
 *
 *   top      the far end of the lane opens onto the sea front: the full moon
 *            breaking through billowing cloud and laying a path of light on
 *            the Arabian Sea, the Sea Link strung with lights on the horizon,
 *            breakers bursting over the sea wall, the promenade lamps (the
 *            Queen's Necklace), the wet sea road where the scooters pass
 *   left     the lime-washed chawl; at street level a fish shop shuttered
 *            against the tide, and a Koli fishing boat that has floated up the
 *            lane, moored to a ring in the wall, its flags snapping
 *   right    the family's building: Aai watching from the lit window, a
 *            lifebuoy on the wall, the home's green door behind its sandbags
 *   bottom   the tide in the lane: foam, a fish crate, a float, paper boats
 *   all      slanting rain, sea mist, a cold moonlit grade, a fine grain
 *
 * The lane answers the round (the march on the spot): each of the four waves
 * sends a scooter along the sea road (rider, and a pillion under a black
 * umbrella, headlamp on), its spray flying, and its wave rolls along the
 * water at the edges, rocks the boat and bursts on the sandbags. A promenade
 * lamp or a street light comes on with every pair of ten-second stretches, a
 * paper boat sails past after a dry stretch, rain hits the screen on a
 * splash. At the end the clouds slip off the moon, the
 * door opens, and the family is there with the lantern lit.
 *
 * The art reuses Level 1's pieces (facades, windows, lamps, the family) and
 * Level 2's sandbags and flood mask; what is new is drawn here. Nothing that
 * moves carries an SVG filter, so the moving layer stays cheap on a phone.
 */
import React, { useEffect, useRef, useState } from 'react';
import { MARIGOLD } from '@/lib/monsoon-lane/monsoon-palette';
import {
  Balcony, CaptionCard, Dish, Facade, Family, Home, LANDSCAPE, LANE_CSS, LENS, Lamp, LampPost, LaneDefs,
  PORTRAIT, PaperBoat, Toran, Wires, balconyY, leftBottom, rand, rightBottom, stallK, useMoment,
  type Layout, type MonsoonLaneProps,
} from './monsoon-lane-scene';
import { FLOOD_CSS, FloodDefs, Sandbags, floodLevels } from './monsoon-flooded-lane';
import { MONSOON_DEVANAGARI } from './monsoon-fonts';

// ---------------------------------------------------------------------------
// What the high tide adds to each composition
// ---------------------------------------------------------------------------

interface TideLayout {
  /** The sea's horizon, the sea wall's top and foot, and the line the scooters' wheels run along. */
  horizon: number;
  wallTop: number;
  wallBottom: number;
  roadY: number;
  moon: { x: number; y: number; r: number };
  /** The Sea Link on the horizon: its pylon, and the deck's two ends. */
  link: { x: number; h: number; x0: number; x1: number };
  /** Where the breakers burst over the wall, and how big. */
  plumes: { x: number; s: number; delay: number }[];
  /** The Koli boat: its bow's tip (the waterline under it), and its scale. */
  boat: { x: number; y: number; s: number };
  /** The mooring ring in the left wall. */
  ring: { x: number; y: number };
  /** The lifebuoy on the right wall. */
  buoy: { x: number; y: number; r: number };
  scooterS: number;
  /** When the wave along the bottom reaches the sandbags, after the scooter sets off, s. */
  burstAt: number;
}

/* Upright phone: the sea front sits in the sky band, above the player's head. */
const TIDE_P: TideLayout = {
  horizon: 84,
  wallTop: 104,
  wallBottom: 116,
  roadY: 130,
  moon: { x: 286, y: 38, r: 15 },
  link: { x: 132, h: 28, x0: 74, x1: 214 },
  plumes: [{ x: 128, s: 0.9, delay: 0 }, { x: 214, s: 0.75, delay: -2.6 }, { x: 292, s: 1, delay: -5.1 }],
  boat: { x: 60, y: 806, s: 0.42 },
  ring: { x: 52, y: 724 },
  buoy: { x: 365, y: 566, r: 13 },
  scooterS: 0.62,
  burstAt: 3.0,
};

/* A wide screen. */
const TIDE_L: TideLayout = {
  horizon: 68,
  wallTop: 90,
  wallBottom: 106,
  roadY: 124,
  moon: { x: 930, y: 32, r: 22 },
  link: { x: 470, h: 44, x0: 300, x1: 660 },
  plumes: [{ x: 360, s: 1.5, delay: 0 }, { x: 600, s: 1.2, delay: -2.6 }, { x: 860, s: 1.6, delay: -5.1 }],
  boat: { x: 256, y: 668, s: 0.95 },
  ring: { x: 238, y: 562 },
  buoy: { x: 1234, y: 430, r: 20 },
  scooterS: 1.05,
  burstAt: 3.1,
};

const TL = (L: Layout): TideLayout => (L.id === 'p' ? TIDE_P : TIDE_L);

/**
 * A burst of spray: a ragged crown of white water thrown up from (x, base),
 * `w` wide and `h` high, its fingers torn at the top, and fine droplets flung
 * off them. Deterministic for a seed.
 */
function Spray({ x, base, w, h, seed }: { x: number; base: number; w: number; h: number; seed: number }) {
  const r = rand(seed);
  const fingers = 7;
  let d = `M${x - w / 2} ${base}`;
  for (let i = 0; i < fingers; i++) {
    const f0 = i / fingers;
    const f1 = (i + 1) / fingers;
    const mid = (f0 + f1) / 2;
    // Taller in the middle, each finger leaning outward from the centre.
    const tall = h * (0.45 + 0.55 * Math.sin(Math.PI * mid)) * (0.75 + r() * 0.35);
    const lean = (mid - 0.5) * w * 0.5;
    const tipX = x - w / 2 + w * mid + lean;
    d += ` Q ${x - w / 2 + w * f0 + lean * 0.4} ${base - tall * 0.55} ${tipX} ${base - tall}`;
    d += ` Q ${x - w / 2 + w * f1 + lean * 0.2} ${base - tall * 0.35} ${x - w / 2 + w * f1} ${base - h * 0.08 * r()}`;
  }
  d += ' Z';
  const drops = Array.from({ length: 16 }, () => {
    const a = -Math.PI / 2 + (r() - 0.5) * 2.2;
    const dist = h * (0.7 + r() * 0.6);
    return { cx: x + Math.cos(a) * dist * 0.75, cy: base + Math.sin(a) * dist, rr: Math.max(0.5, h * (0.012 + r() * 0.018)) };
  });
  return (
    <g>
      <path d={d} fill="url(#mt-spray)" />
      <path d={d} fill="none" stroke="rgba(255, 255, 255, 0.35)" strokeWidth={Math.max(0.5, h * 0.012)} />
      {drops.map((q, i) => <circle key={i} cx={q.cx} cy={q.cy} r={q.rr} fill="rgba(240, 248, 255, 0.85)" />)}
    </g>
  );
}

/** The scooters' paint, one after another. */
const SCOOTER_PAINT = ['#F2C230', '#2FA3A0', '#C2342A', '#E9E2CF', '#3C6FC4'];

// ---------------------------------------------------------------------------
// The tide's own paint
// ---------------------------------------------------------------------------

function TideDefs() {
  return (
    <svg className="ml-defs" width={0} height={0} aria-hidden="true">
      <defs>
        <linearGradient id="mt-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#040914" />
          <stop offset="0.45" stopColor="#0C1830" />
          <stop offset="0.8" stopColor="#1C2F4E" />
          <stop offset="1" stopColor="#34496C" />
        </linearGradient>
        <radialGradient id="mt-moon" cx="0.42" cy="0.38" r="0.62">
          <stop offset="0" stopColor="#FFFEF6" />
          <stop offset="0.6" stopColor="#F3EEDA" />
          <stop offset="1" stopColor="#D6CFB4" />
        </radialGradient>
        <radialGradient id="mt-halo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#E4ECFF" stopOpacity={0.55} />
          <stop offset="0.3" stopColor="#B9C8EA" stopOpacity={0.22} />
          <stop offset="1" stopColor="#B9C8EA" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="mt-cloud" cx="0.5" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#36445E" />
          <stop offset="0.6" stopColor="#1F293C" />
          <stop offset="1" stopColor="#111826" />
        </radialGradient>
        <radialGradient id="mt-cloud-lit" cx="0.55" cy="0.8" r="0.75">
          <stop offset="0" stopColor="#C4D0E6" />
          <stop offset="0.45" stopColor="#7884A0" />
          <stop offset="1" stopColor="#2A3550" />
        </radialGradient>
        <linearGradient id="mt-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0A1424" />
          <stop offset="0.55" stopColor="#12233A" />
          <stop offset="1" stopColor="#1B3048" />
        </linearGradient>
        <linearGradient id="mt-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9EA3A6" />
          <stop offset="0.3" stopColor="#6C7175" />
          <stop offset="1" stopColor="#363A3E" />
        </linearGradient>
        <linearGradient id="mt-road" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#151B24" />
          <stop offset="1" stopColor="#28313C" />
        </linearGradient>
        <linearGradient id="mt-tide" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3D6266" stopOpacity={0.64} />
          <stop offset="0.25" stopColor="#21404A" stopOpacity={0.8} />
          <stop offset="1" stopColor="#09151B" stopOpacity={0.93} />
        </linearGradient>
        <radialGradient id="mt-foam" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} />
          <stop offset="0.45" stopColor="#E4F0F6" stopOpacity={0.6} />
          <stop offset="1" stopColor="#C8DCE8" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="mt-spray" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#F2F8FC" stopOpacity={0.9} />
          <stop offset="0.55" stopColor="#DDEBF4" stopOpacity={0.55} />
          <stop offset="1" stopColor="#DDEBF4" stopOpacity={0.05} />
        </linearGradient>
        <linearGradient id="mt-beam" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFF2CC" stopOpacity={0.6} />
          <stop offset="1" stopColor="#FFF2CC" stopOpacity={0} />
        </linearGradient>
        <linearGradient id="mt-hull" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7A4A2A" />
          <stop offset="1" stopColor="#3A2214" />
        </linearGradient>
        <linearGradient id="mt-shutter" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2E5E86" />
          <stop offset="0.5" stopColor="#4F86B2" />
          <stop offset="1" stopColor="#2A5478" />
        </linearGradient>
        <linearGradient id="mt-moonpath" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F2F6FF" stopOpacity={0.55} />
          <stop offset="1" stopColor="#F2F6FF" stopOpacity={0.05} />
        </linearGradient>
        {/* Billowing cloud: soft shapes torn at the edges by turbulence (the static layer only). */}
        <filter id="mt-billow" x="-25%" y="-60%" width="150%" height="220%">
          <feTurbulence type="fractalNoise" baseFrequency="0.022 0.045" numOctaves="3" seed="11" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="22" xChannelSelector="R" yChannelSelector="G" result="torn" />
          <feGaussianBlur in="torn" stdDeviation="2.4" />
        </filter>
        {[PORTRAIT, LANDSCAPE].map(L => (
          <React.Fragment key={L.id}>
            {/* The scooters fade more gently than the sky, so they read clearly against the sea wall. */}
            <linearGradient id={`mt-road-fade-${L.id}`} gradientUnits="userSpaceOnUse" x1="0" y1={TL(L).roadY - 8} x2="0" y2={L.fadeTo + 30}>
              <stop offset="0" stopColor="#FFFFFF" />
              <stop offset="1" stopColor="#000000" />
            </linearGradient>
            <mask id={`mt-road-mask-${L.id}`} maskUnits="userSpaceOnUse" x={-50} y={-50} width={L.W + 100} height={L.fadeTo + 120}>
              <rect x={-50} y={-50} width={L.W + 100} height={L.fadeTo + 120} fill={`url(#mt-road-fade-${L.id})`} />
            </mask>
            {/* Only the gap between the two buildings shows the sea road. */}
            <clipPath id={`mt-gap-${L.id}`}>
              <rect x={L.left.x + L.left.w} y={-50} width={L.right.x - (L.left.x + L.left.w)} height={L.fadeTo + 120} />
            </clipPath>
          </React.Fragment>
        ))}
      </defs>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The top band: the moon, the clouds, the sea, the wall, the sea road
// ---------------------------------------------------------------------------

/** A coconut palm by the sea wall, bent by the wind. */
function Palm({ x, y, s, lean }: { x: number; y: number; s: number; lean: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s}) rotate(${lean})`}>
      <path d="M0 0 C 3 -26, -2 -54, 8 -86" stroke="#0A0F18" strokeWidth={3.2} fill="none" strokeLinecap="round" />
      {[-170, -140, -110, -70, -35, -5, 20].map((a, j) => {
        const rad = (a * Math.PI) / 180;
        const len = 30 + (j % 3) * 6;
        return (
          <path key={j} d={`M8 -86 Q ${8 + Math.cos(rad) * len * 0.55 + 6} ${-86 + Math.sin(rad) * len * 0.4 - 6} ${8 + Math.cos(rad) * len + 10} ${-86 + Math.sin(rad) * len * 0.55 + 14}`}
            stroke="#0A0F18" strokeWidth={2.4} fill="none" strokeLinecap="round" />
        );
      })}
    </g>
  );
}

/** The Bandra-Worli Sea Link, far off on the horizon: its pylon, its fans of cables, the lights along its deck. */
function SeaLink({ L }: { L: Layout }) {
  const { link, horizon } = TL(L);
  const k = L.id === 'p' ? 1 : 1.5;
  const deck = horizon - 3 * k;
  const top = deck - link.h;
  const cables: React.ReactElement[] = [];
  for (let i = 1; i <= 7; i++) {
    const f = i / 8;
    cables.push(<path key={`a${i}`} d={`M${link.x} ${top + 4 * k + i * 1.2 * k} L ${link.x - (link.x - link.x0) * f} ${deck}`} />);
    cables.push(<path key={`b${i}`} d={`M${link.x} ${top + 4 * k + i * 1.2 * k} L ${link.x + (link.x1 - link.x) * f} ${deck}`} />);
  }
  return (
    <g opacity={0.9}>
      <g stroke="rgba(150, 168, 196, 0.45)" strokeWidth={0.45 * k}>{cables}</g>
      {/* The pylon, an inverted Y. */}
      <path d={`M${link.x - 4 * k} ${deck + 2 * k} L ${link.x - 0.8 * k} ${top + 12 * k} L ${link.x} ${top} L ${link.x + 0.8 * k} ${top + 12 * k} L ${link.x + 4 * k} ${deck + 2 * k}`}
        fill="none" stroke="#2A3650" strokeWidth={1.4 * k} />
      <circle cx={link.x} cy={top - 0.5 * k} r={0.9 * k} fill="#FF5A4A" />
      <rect x={link.x0} y={deck} width={link.x1 - link.x0} height={1.4 * k} fill="#1A2436" />
      {Array.from({ length: Math.round((link.x1 - link.x0) / (6 * k)) }, (_, i) => (
        <circle key={i} cx={link.x0 + 3 * k + i * 6 * k} cy={deck - 0.6 * k} r={0.55 * k} fill="#FFD9A0" opacity={0.85} />
      ))}
    </g>
  );
}

function TideSky({ L }: { L: Layout }) {
  const T = TL(L);
  const r = rand(L.id === 'p' ? 61 : 97);
  const k = L.id === 'p' ? 1 : 1.6;
  const bandH = L.fadeTo + 20;
  const gapX0 = L.left.x + L.left.w;
  const gapX1 = L.right.x;
  // Cloud banks across the sky, kept off the moon's face (the veil over it is in the moving layer).
  const n = L.id === 'p' ? 14 : 22;
  const clouds = Array.from({ length: n }, (_, i) => {
    const cx = (i / (n - 1)) * L.W + (r() - 0.5) * 50 * k;
    const cy = 6 * k + r() * (T.horizon - 26 * k);
    const rx = (L.id === 'p' ? 52 : 120) * (0.7 + r() * 0.6);
    const ry = (L.id === 'p' ? 15 : 24) * (0.7 + r() * 0.6);
    const d = Math.hypot((cx - T.moon.x) / rx, (cy - T.moon.y) / ry);
    return { cx: d < 1.25 ? cx + (cx < T.moon.x ? -1 : 1) * rx * 0.7 : cx, cy, rx, ry, lit: Math.abs(cx - T.moon.x) < L.W * 0.32 };
  });
  return (
    <g mask={`url(#ml-sky-mask-${L.id})`}>
      <rect x={-10} y={-10} width={L.W + 20} height={bandH + 10} fill="url(#mt-sky)" />
      {/* Moonlight on the haze over the sea. */}
      <ellipse cx={T.moon.x} cy={T.horizon} rx={L.W * 0.55} ry={T.horizon * 0.6} fill="#5D7096" opacity={0.35} />
      <circle cx={T.moon.x} cy={T.moon.y} r={T.moon.r * 6} fill="url(#mt-halo)" />
      <g filter="url(#mt-billow)">
        {clouds.map((c, i) => (
          <ellipse key={i} cx={c.cx} cy={c.cy} rx={c.rx} ry={c.ry} fill={c.lit ? 'url(#mt-cloud-lit)' : 'url(#mt-cloud)'} opacity={0.95} />
        ))}
      </g>
      {/* The moon, with its seas. */}
      <circle cx={T.moon.x} cy={T.moon.y} r={T.moon.r * 1.5} fill="#E8EEFF" opacity={0.18} />
      <circle cx={T.moon.x} cy={T.moon.y} r={T.moon.r} fill="url(#mt-moon)" />
      {[[-0.3, -0.25, 0.28], [0.22, -0.1, 0.2], [-0.05, 0.3, 0.24], [0.35, 0.32, 0.12]].map(([dx, dy, rr], i) => (
        <ellipse key={i} cx={T.moon.x + dx * T.moon.r} cy={T.moon.y + dy * T.moon.r} rx={rr * T.moon.r} ry={rr * T.moon.r * 0.8} fill="#B9B29A" opacity={0.35} />
      ))}
      {/* The sea, to the horizon. */}
      <rect x={-10} y={T.horizon} width={L.W + 20} height={T.wallTop - T.horizon + 4} fill="url(#mt-sea)" />
      <rect x={-10} y={T.horizon - 0.6} width={L.W + 20} height={1.2 * k} fill="#5C6F92" opacity={0.6} />
      {/* The moon's path on the water. */}
      <path d={`M${T.moon.x - 6 * k} ${T.horizon} L ${T.moon.x + 6 * k} ${T.horizon} L ${T.moon.x + 34 * k} ${T.wallTop} L ${T.moon.x - 34 * k} ${T.wallTop} Z`} fill="url(#mt-moonpath)" opacity={0.55} />
      {/* Long swells rolling in. */}
      {Array.from({ length: 5 }, (_, i) => {
        const y = T.horizon + (T.wallTop - T.horizon) * (0.18 + i * 0.17);
        return <path key={i} d={`M-10 ${y} Q ${L.W * 0.25} ${y - 1.5 * k} ${L.W * 0.5} ${y} T ${L.W + 10} ${y}`} stroke="rgba(170, 196, 226, 0.22)" strokeWidth={0.8 * k} fill="none" />;
      })}
      <SeaLink L={L} />
      {/* Two ships riding out the storm, far out. */}
      <circle cx={L.W * 0.62} cy={T.horizon - 1.2 * k} r={0.9 * k} fill="#FFE3A8" />
      <circle cx={L.W * 0.66} cy={T.horizon - 1 * k} r={0.6 * k} fill="#9FD0FF" />
      {/* Tetrapods heaped against the foot of the wall on the sea side. */}
      {Array.from({ length: Math.round((gapX1 - gapX0) / (9 * k)) + 2 }, (_, i) => {
        const x = gapX0 - 8 * k + i * 9 * k + (r() - 0.5) * 3 * k;
        const y = T.wallTop + 1;
        const s = (0.8 + r() * 0.4) * k;
        return (
          <path key={i} d={`M${x} ${y} l ${-3 * s} ${-5 * s} l ${3 * s} ${1 * s} l ${0.6 * s} ${-5 * s} l ${1.6 * s} ${5 * s} l ${4 * s} ${-2 * s} l ${-2.6 * s} ${6 * s} Z`} fill="#1B2230" />
        );
      })}
      {/* The sea wall: the promenade's stone parapet, wet and lit by the lamps. */}
      <rect x={-10} y={T.wallTop} width={L.W + 20} height={T.wallBottom - T.wallTop} fill="url(#mt-wall)" />
      <rect x={-10} y={T.wallTop} width={L.W + 20} height={1.1 * k} fill="rgba(230, 238, 248, 0.6)" />
      {Array.from({ length: Math.round(L.W / (16 * k)) + 1 }, (_, i) => (
        <rect key={i} x={i * 16 * k + (i % 2) * 8 * k} y={T.wallTop + 2 * k} width={0.8} height={T.wallBottom - T.wallTop - 2 * k} fill="rgba(20, 24, 30, 0.5)" />
      ))}
      {/* The sea road in front of it, running with water, the lamps lying on it. */}
      <rect x={-10} y={T.wallBottom} width={L.W + 20} height={L.far.base - T.wallBottom + 20} fill="url(#mt-road)" />
      <rect x={-10} y={T.roadY + 2 * k} width={L.W + 20} height={1.2 * k} fill="rgba(230, 236, 244, 0.25)" />
      {L.lamps.filter(p => p.kind === 'far').map((p, i) => (
        <rect key={i} x={p.x - 2 * k} y={T.wallBottom + 4 * k} width={4 * k} height={(T.roadY - T.wallBottom) * 1.4} fill="#FFC873" opacity={0.18} />
      ))}
      <Palm x={gapX0 + 18 * k} y={T.wallBottom} s={0.62 * k} lean={14} />
      <Palm x={gapX1 - 22 * k} y={T.wallBottom} s={0.52 * k} lean={18} />
    </g>
  );
}

// ---------------------------------------------------------------------------
// Street level: the fish shop, the lifebuoy, Aai at the window
// ---------------------------------------------------------------------------

/** The fish shop at the foot of the left chawl, its blue shutter pulled right down against the tide. */
function FishShop({ L }: { L: Layout }) {
  const { x, w, awningY } = L.stall;
  const k = stallK(L);
  const { floodY } = floodLevels(L);
  const r = rand(171);
  const sw = w - 8 * k;
  const top = awningY + 2 * k;
  return (
    <g>
      {/* The rolled-down shutter. */}
      <rect x={x} y={top} width={sw} height={floodY - top + 4} fill="url(#mt-shutter)" />
      {Array.from({ length: Math.floor((floodY - top) / (3.4 * k)) }, (_, i) => (
        <rect key={i} x={x} y={top + 2 * k + i * 3.4 * k} width={sw} height={0.9 * k} fill="rgba(10, 24, 40, 0.42)" />
      ))}
      {/* Where the tide has been: a dark line, and rust running down. */}
      <rect x={x} y={floodY - 24 * k} width={sw} height={24 * k} fill="rgba(10, 26, 30, 0.35)" />
      {Array.from({ length: 5 }, (_, i) => (
        <rect key={`r${i}`} x={x + r() * (sw - 4 * k)} y={top + 4 * k} width={1.2 * k + r() * 1.4 * k} height={(floodY - top) * (0.25 + r() * 0.5)} fill="rgba(120, 66, 30, 0.35)" />
      ))}
      {/* The padlock at its foot, and the box lintel over it. */}
      <rect x={x + sw / 2 - 3 * k} y={floodY - 34 * k} width={6 * k} height={6 * k} rx={1 * k} fill="#C9A44A" />
      <path d={`M${x + sw / 2 - 2 * k} ${floodY - 34 * k} q ${2 * k} ${-5 * k} ${4 * k} 0`} stroke="#8E8676" strokeWidth={1.2 * k} fill="none" />
      <rect x={x - 2} y={top - 4 * k} width={sw + 6 * k} height={6 * k} fill="#38423F" />
      <rect x={x - 2} y={top - 4 * k} width={sw + 6 * k} height={0.9} fill="rgba(230, 240, 236, 0.5)" />
      {/* The sign: ताजी मच्छी (fresh fish), with a pomfret painted on it. */}
      <g>
        <rect x={x + 3 * k} y={awningY - 42 * k} width={w - 14 * k} height={30 * k} rx={2 * k} fill="#F4EEDC" />
        <rect x={x + 3 * k} y={awningY - 42 * k} width={w - 14 * k} height={30 * k} rx={2 * k} fill="none" stroke="#1F5A8C" strokeWidth={1.6 * k} />
        <g transform={`translate(${x + 15 * k} ${awningY - 27 * k}) scale(${k})`}>
          <path d="M-8 0 C -4 -8, 6 -8, 9 0 C 6 8, -4 8, -8 0 Z" fill="#9FB4C4" />
          <path d="M9 0 L 14 -5 L 14 5 Z" fill="#7F96A8" />
          <circle cx={-4} cy={-1.4} r={1.1} fill="#1F2430" />
        </g>
        <text x={x + 3 * k + (w - 14 * k) / 2 + 8 * k} y={awningY - 21.5 * k} textAnchor="middle" fontFamily={MONSOON_DEVANAGARI}
          fontWeight={800} fontSize={L.id === 'p' ? 10 : 20} fill="#C2342A">{L.id === 'p' ? 'मच्छी' : 'ताजी मच्छी'}</text>
      </g>
      {/* The iron ring the boat is tied to. */}
      <circle cx={TL(L).ring.x} cy={TL(L).ring.y} r={3.4 * k} fill="none" stroke="#2A2D33" strokeWidth={1.6 * k} />
      <rect x={TL(L).ring.x - 1.6 * k} y={TL(L).ring.y - 6 * k} width={3.2 * k} height={3 * k} fill="#2A2D33" />
    </g>
  );
}

/** An orange-and-white lifebuoy hanging on the right wall, a coil of rope through it. */
function Lifebuoy({ L }: { L: Layout }) {
  const { x, y, r } = TL(L).buoy;
  const segs = 8;
  return (
    <g>
      <path d={`M${x} ${y - r - 6} l 0 ${-6}`} stroke="#2A2D33" strokeWidth={1.4} />
      <circle cx={x + 1.5} cy={y + 2} r={r} fill="rgba(10, 14, 20, 0.35)" />
      {Array.from({ length: segs }, (_, i) => {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        const ro = r;
        const ri = r * 0.56;
        const p = (a: number, rr: number) => `${x + Math.cos(a) * rr} ${y + Math.sin(a) * rr}`;
        return (
          <path key={i} d={`M${p(a0, ro)} A ${ro} ${ro} 0 0 1 ${p(a1, ro)} L ${p(a1, ri)} A ${ri} ${ri} 0 0 0 ${p(a0, ri)} Z`}
            fill={i % 2 === 0 ? '#F2672A' : '#F4F1EA'} />
        );
      })}
      <circle cx={x} cy={y} r={r} fill="none" stroke="rgba(0, 0, 0, 0.25)" strokeWidth={0.8} />
      <path d={`M${x - r * 0.9} ${y - r * 0.4} A ${r} ${r} 0 0 1 ${x + r * 0.3} ${y - r * 0.95}`} stroke="rgba(255, 255, 255, 0.55)" strokeWidth={1.2} fill="none" />
      {/* The grab line, looped round it. */}
      {[0.6, 1.4, 2.2, 3, 3.8, 4.6, 5.4].map(a => (
        <circle key={a} cx={x + Math.cos(a) * r * 1.06} cy={y + Math.sin(a) * r * 1.06} r={r * 0.09} fill="#C9B88A" />
      ))}
    </g>
  );
}

// ---------------------------------------------------------------------------
// The static painting of one composition
// ---------------------------------------------------------------------------

function StaticTide({ L }: { L: Layout }) {
  const lb = leftBottom(L);
  const rb = rightBottom(L);
  return (
    <svg className={`ml-comp ml-static ml-${L.id === 'p' ? 'portrait' : 'landscape'}`} viewBox={`0 0 ${L.W} ${L.H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <TideSky L={L} />
      {/* The left chawl, down to the fish shop. */}
      <Facade x={L.left.x} w={L.left.w} top={L.left.top} bottom={lb} floorH={L.floorH} wall="url(#ml-wall-green)" seed={5} inner="right" />
      <Balcony x={L.left.x} y={balconyY(L, 'left')} w={L.left.w} h={L.floorH * 0.22} />
      <Dish x={L.left.x + L.left.w * 0.3} y={lb - L.floorH * 3 + L.floorH * 0.5} s={L.id === 'p' ? 0.9 : 1.6} flip={false} />
      <rect x={L.stall.x} y={lb} width={Math.max(L.stall.w - 6, L.left.w)} height={L.H - lb} fill="#4F7E73" />
      <rect x={L.stall.x} y={lb} width={Math.max(L.stall.w - 6, L.left.w)} height={L.H - lb} fill="url(#ml-wall-shade)" />
      <FishShop L={L} />
      {/* The family's building, the lifebuoy, the door behind its sandbags. */}
      <Facade x={L.right.x} w={L.right.w} top={L.right.top} bottom={rb} floorH={L.floorH} wall="url(#ml-wall-pink)" seed={9} inner="left" bare={1} />
      <Balcony x={L.right.x} y={balconyY(L, 'right') - L.floorH} w={L.right.w} h={L.floorH * 0.22} />
      <Dish x={L.right.x + L.right.w * 0.72} y={rb - L.floorH * 2 + L.floorH * 0.45} s={L.id === 'p' ? 0.8 : 1.5} flip />
      <rect x={L.right.x} y={rb} width={L.right.w} height={L.H - rb} fill="#B07F6E" />
      <rect x={L.right.x} y={rb} width={L.right.w} height={L.H - rb} fill="url(#ml-wall-shade)" />
      <Lifebuoy L={L} />
      <Home L={L} />
      <Toran L={L} />
      <LampPost L={L} />
      <Wires L={L} />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The moving layer of one composition
// ---------------------------------------------------------------------------

/** A Koli fishing boat floated up the lane: a painted wooden hull, flags on its mast, a tyre for a fender. Bow at (0, 0), facing right. */
function KoliBoat({ s }: { s: number }) {
  const flags = ['#F28C28', '#2F8A5A', '#F7D046', '#C2342A', '#2FA3D6', '#F28C28'];
  return (
    <g transform={`scale(${s})`}>
      {/* Its reflection in the tide. */}
      <path d="M2 4 L -220 4 L -216 16 C -150 20, -60 20, -10 12 Z" fill="rgba(194, 52, 42, 0.18)" />
      <path d="M-200 8 L -20 8" stroke="rgba(247, 208, 70, 0.22)" strokeWidth={3} />
      {/* The mast and the string of flags to the bow. */}
      <path d="M-70 -30 L -66 -118" stroke="#3A2214" strokeWidth={3.4} strokeLinecap="round" />
      <path d="M-66 -116 Q -34 -92 -2 -46" stroke="#2A2D33" strokeWidth={0.8} fill="none" />
      {flags.map((c, i) => {
        const u = (i + 0.5) / flags.length;
        const fx = -66 + 64 * u;
        const fy = -116 + 70 * u + Math.sin(u * Math.PI) * 10;
        return <path key={i} className="mt-flag" style={{ animationDelay: `${-i * 0.18}s`, transformOrigin: `${fx}px ${fy}px` }}
          d={`M${fx - 4} ${fy} L ${fx + 4} ${fy + 1.5} L ${fx} ${fy + 11} Z`} fill={c} />;
      })}
      <path d="M-66 -118 L -48 -112 L -66 -104 Z" fill="#C2342A" className="mt-flag" style={{ transformOrigin: '-66px -112px' }} />
      {/* The hull: a raised, curving bow, painted in bands. */}
      <path d="M0 -40 C -3 -24, -9 -8, -24 0 L -222 0 L -228 -30 C -150 -26, -70 -26, -6 -36 Z" fill="url(#mt-hull)" />
      <path d="M-4 -38 C -60 -28, -150 -27, -226 -30 L -226 -24 C -150 -21, -60 -22, -7 -31 Z" fill="#C2342A" />
      <path d="M-7 -31 C -60 -22, -150 -21, -226 -24 L -225 -19 C -150 -16, -60 -17, -10 -25 Z" fill="#F4F1EA" />
      <path d="M-10 -25 C -60 -17, -150 -16, -225 -19 L -224 -13 C -150 -10, -60 -11, -14 -18 Z" fill="#2E66C8" />
      <path d="M-14 -18 C -60 -11, -150 -10, -224 -13 L -223 -8 C -150 -5, -60 -6, -18 -11 Z" fill="#F7D046" />
      {/* The rubbing strake, a painted eye at the bow, an old tyre fender. */}
      <path d="M-2 -39 C -60 -29, -150 -28, -227 -31" stroke="#2A1A10" strokeWidth={1.6} fill="none" />
      <g transform="translate(-26 -30)">
        <ellipse cx={0} cy={0} rx={5} ry={2.6} fill="#F4F1EA" />
        <circle cx={0.8} cy={0} r={1.6} fill="#1A1210" />
      </g>
      <circle cx={-118} cy={-14} r={8} fill="none" stroke="#14161A" strokeWidth={4} />
      <path d="M-118 -30 L -118 -22" stroke="#C9B88A" strokeWidth={1} />
      {/* A tarpaulin bundle and a stack of crates in the boat. */}
      <path d="M-170 -30 C -168 -46, -132 -48, -126 -30 Z" fill="#2E66C8" />
      <path d="M-160 -38 L -134 -40" stroke="rgba(255, 255, 255, 0.35)" strokeWidth={1} />
      <rect x={-104} y={-44} width={18} height={14} fill="#E8463C" />
      <rect x={-104} y={-44} width={18} height={2.4} fill="rgba(255, 255, 255, 0.4)" />
      {/* Wet: a sheen along the sheer, rain beads. */}
      <path d="M-4 -40 C -60 -30, -150 -29, -227 -32" stroke="rgba(230, 240, 255, 0.45)" strokeWidth={0.9} fill="none" />
    </g>
  );
}

/** A scooter, side on, heading right along the sea road: rider in a yellow raincoat, a pillion under a black umbrella, headlamp on. Wheels on y = 0. */
function Scooter({ paint, s }: { paint: string; s: number }) {
  return (
    <g transform={`scale(${s})`}>
      {/* The headlamp's beam down the wet road, and its light lying on the water. */}
      <path d="M38 -28 L 132 -46 L 132 -2 Z" fill="url(#mt-beam)" />
      <ellipse cx={76} cy={3} rx={48} ry={3.2} fill="rgba(255, 232, 176, 0.28)" />
      {/* Spray thrown up from the wheels. */}
      {[[-6, -4, -30, -18], [-6, -3, -38, -8], [-6, -5, -24, -24], [30, -3, 10, -14], [30, -2, 4, -6]].map(([x0, y0, x1, y1], i) => (
        <path key={i} className="mt-spray" style={{ animationDelay: `${-i * 0.07}s` }} d={`M${x0} ${y0} Q ${(x0 + x1) / 2} ${y1 - 6} ${x1} ${y1 + 4}`}
          stroke="rgba(236, 246, 252, 0.7)" strokeWidth={1.6} fill="none" strokeLinecap="round" strokeDasharray="2 3" />
      ))}
      {/* Its reflection on the road. */}
      <path d="M-8 1 L 40 1 L 36 7 L -4 7 Z" fill={paint} opacity={0.18} />
      {/* Wheels. */}
      {[0, 34].map(wx => (
        <g key={wx}>
          <circle cx={wx} cy={-6} r={6.2} fill="#0B0C0E" />
          <circle cx={wx} cy={-6} r={2.6} fill="#8A9098" />
        </g>
      ))}
      {/* The rear cowl, the floorboard, the leg-shield and front mudguard: classic Mumbai scooter lines. */}
      <path d="M-8 -8 C -10 -18, -2 -26, 10 -25 L 18 -24 C 22 -20, 22 -12, 18 -9 Z" fill={paint} />
      <path d="M-6 -16 C -4 -22, 4 -24, 10 -23" stroke="rgba(255, 255, 255, 0.45)" strokeWidth={1} fill="none" />
      <rect x={14} y={-11} width={18} height={3.4} rx={1} fill="#1C1F24" />
      <path d="M28 -9 L 31 -34 C 33 -36, 37 -36, 38 -33 L 36 -9 Z" fill={paint} />
      <path d="M27 -10 C 28 -16, 40 -16, 41 -10 Z" fill={paint} />
      <path d="M32 -33 L 36 -36 L 40 -36" stroke="#1C1F24" strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <circle cx={39} cy={-31} r={3.4} fill="#FFF7DA" />
      <circle cx={39} cy={-31} r={7} fill="url(#mt-foam)" opacity={0.7} />
      <rect x={-10} y={-18} width={2.4} height={3.4} rx={0.6} fill="#FF3B30" />
      <circle cx={-9} cy={-16.3} r={4} fill="rgba(255, 70, 50, 0.3)" />
      <path d="M-2 -26 C 4 -28, 14 -28, 20 -26 L 19 -24 L -1 -24 Z" fill="#141518" />
      {/* The rider: hooded yellow raincoat, leaning into the rain, hands on the bars. */}
      <path d="M8 -26 C 9 -34, 13 -44, 20 -48 L 25 -45 C 23 -38, 19 -32, 16 -26 Z" fill="#F5C518" />
      <path d="M21 -42 C 26 -40, 31 -37, 35 -35" stroke="#F5C518" strokeWidth={3.2} fill="none" strokeLinecap="round" />
      <path d="M14 -26 L 22 -14 L 27 -11" stroke="#1F2A3A" strokeWidth={3.4} fill="none" strokeLinecap="round" />
      <path d="M17 -50 C 17 -57, 27 -57, 27 -50 C 27 -46, 17 -46, 17 -50 Z" fill="#F5C518" />
      <ellipse cx={24.6} cy={-50} rx={2.2} ry={2.8} fill="#8D5A3B" />
      {/* The pillion, holding the umbrella over them both, the wind pushing it back. */}
      <path d="M-4 -26 C -4 -34, 0 -42, 5 -44 L 9 -42 C 8 -36, 6 -30, 4 -26 Z" fill="#2B3E66" />
      <circle cx={6} cy={-48} r={4} fill="#5A3A26" />
      <path d="M5 -40 L 10 -58" stroke="#2A2D33" strokeWidth={0.9} />
      <g transform="rotate(-16 10 -58)">
        <path d="M-6 -58 C -4 -70, 24 -70, 26 -58 C 22 -60, 19 -59, 16 -58 C 13 -60, 7 -60, 4 -58 C 1 -60, -3 -60, -6 -58 Z" fill="#111317" />
        <path d="M-2 -63 C 4 -68, 16 -68, 22 -63" stroke="rgba(190, 210, 240, 0.35)" strokeWidth={0.8} fill="none" />
        <path d="M10 -69 L 10 -72" stroke="#111317" strokeWidth={1} />
      </g>
    </g>
  );
}

/** Things the tide carries along the bottom edge. */
function Drift({ L }: { L: Layout }) {
  const { floodY } = floodLevels(L);
  const k = L.id === 'p' ? 1 : 1.7;
  const run = `${L.W + 160 * k}px`;
  const y = (f: number) => floodY + (L.H - floodY) * f;
  return (
    <g>
      {/* A blue fish crate. */}
      <g className="mf-drift" style={{ animationDuration: '39s', animationDelay: '-8s', ['--mf-run' as string]: run }}>
        <g transform={`translate(${-80 * k} ${y(0.45)}) scale(${k})`}>
          <g className="ml-bob" style={{ animationDuration: '2.4s' }}>
            <path d="M-11 -5 L 11 -5 L 9 3 L -9 3 Z" fill="#2E66C8" />
            {[-7, -3, 1, 5].map(dx => <rect key={dx} x={dx} y={-4} width={2} height={5} fill="rgba(10, 30, 70, 0.55)" />)}
            <path d="M-11 -5 L 11 -5" stroke="rgba(200, 225, 255, 0.6)" strokeWidth={0.8} />
          </g>
        </g>
      </g>
      {/* An orange fishing float trailing a scrap of net. */}
      <g className="mf-drift" style={{ animationDuration: '31s', animationDelay: '-21s', ['--mf-run' as string]: run }}>
        <g transform={`translate(${-80 * k} ${y(0.68)}) scale(${k})`}>
          <g className="ml-bob" style={{ animationDuration: '1.8s' }}>
            <ellipse cx={0} cy={-1} rx={5} ry={4} fill="#F2672A" />
            <ellipse cx={-1.4} cy={-2.4} rx={1.6} ry={1} fill="rgba(255, 230, 200, 0.7)" />
            <path d="M-5 0 C -10 3, -16 1, -20 4 M -8 1 L -12 6 M -13 2 L -16 7" stroke="rgba(220, 220, 200, 0.55)" strokeWidth={0.6} fill="none" />
          </g>
        </g>
      </g>
      {/* Marigolds, still going. */}
      <g className="mf-drift" style={{ animationDuration: '27s', animationDelay: '-3s', ['--mf-run' as string]: run }}>
        <g transform={`translate(${-80 * k} ${y(0.3)}) scale(${k})`}>
          <g className="ml-bob" style={{ animationDuration: '1.6s' }}>
            {[0, 7].map((dx, i) => (
              <g key={dx}>
                <circle cx={dx} cy={i} r={3.2} fill={i ? '#F25C1F' : MARIGOLD} />
                <circle cx={dx - 0.8} cy={i - 0.8} r={1} fill="#FFE08A" />
              </g>
            ))}
          </g>
        </g>
      </g>
    </g>
  );
}

function MovingTide({ L, lit, justLit, open, boatKey, ending, waveKey, rocking }: {
  L: Layout; lit: number; justLit: number; open: boolean; boatKey: number; ending: boolean; waveKey: number; rocking: boolean;
}) {
  const T = TL(L);
  const kW = L.id === 'p' ? 1 : 1.7;
  const { floodY, bagsTop, familyScale } = floodLevels(L);
  const doorK = L.door.w / 72;
  const post = L.lamps[5];
  const gapX0 = L.left.x + L.left.w;
  const famW = L.door.w * familyScale;
  const famL: Layout = { ...L, door: { ...L.door, x: L.door.x + (L.door.w - famW) / 2, w: famW, y: bagsTop - 4 * doorK - L.door.h } };
  const lantern = { x: L.door.x - 6 * doorK, y: L.door.y + 26 * doorK };
  // Aai at the window above the door until she comes down to open it.
  const win = { x: L.door.x + L.door.w * 0.18, y: L.door.y - 82 * doorK, w: L.door.w * 0.64, h: 40 * doorK };
  const paint = SCOOTER_PAINT[(waveKey - 1 + SCOOTER_PAINT.length) % SCOOTER_PAINT.length];
  const doorX = L.door.x + L.door.w / 2;
  return (
    <svg className={`ml-comp ml-moving ml-${L.id === 'p' ? 'portrait' : 'landscape'}`} viewBox={`0 0 ${L.W} ${L.H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {/* The sea front: the moon on the water, the veil of cloud over the moon, the breakers on the wall. */}
      <g mask={`url(#ml-sky-mask-${L.id})`}>
        {Array.from({ length: L.id === 'p' ? 16 : 26 }, (_, i) => {
          const f = (i + 0.5) / (L.id === 'p' ? 16 : 26);
          const y = T.horizon + (T.wallTop - T.horizon) * f;
          const half = (6 + 28 * f) * kW;
          const x = T.moon.x + (((i * 37) % 11) / 11 - 0.5) * 2 * half;
          return <rect key={i} className="mt-glint" style={{ animationDelay: `${-((i * 0.53) % 2.2)}s` }} x={x - 2.5 * kW} y={y} width={(3 + (i % 3) * 2) * kW} height={0.9 * kW} fill="#F4F8FF" />;
        })}
        <g className={ending ? 'mt-veil mt-veil-off' : 'mt-veil'}>
          {[[-1.6, -0.2, 1.7, 0.42], [-0.2, 0.15, 1.5, 0.36], [1.2, -0.35, 1.3, 0.34]].map(([dx, dy, rx, ry], i) => (
            <ellipse key={i} cx={T.moon.x + dx * T.moon.r} cy={T.moon.y + dy * T.moon.r} rx={rx * T.moon.r} ry={ry * T.moon.r} fill="#8C9AB8" opacity={0.42} />
          ))}
        </g>
        {T.plumes.map((p, i) => (
          <g key={i} className="mt-plume" style={{ animationDelay: `${p.delay}s`, transformOrigin: `${p.x}px ${T.wallTop}px` }}>
            <Spray x={p.x} base={T.wallTop + 1} w={34 * p.s * kW * 0.7} h={34 * p.s * kW * 0.7} seed={300 + i * 7} />
          </g>
        ))}
      </g>
      {/* A scooter along the sea road with every wave: seen only between the buildings. */}
      {waveKey > 0 && (
        <g clipPath={`url(#mt-gap-${L.id})`} mask={`url(#mt-road-mask-${L.id})`}>
          <g key={`scooter-${waveKey}`} className="mt-ride" style={{ ['--mt-from' as string]: `${gapX0 - 70 * kW}px`, ['--mt-to' as string]: `${L.right.x + 60 * kW}px` }}>
            <g transform={`translate(0 ${T.roadY})`}>
              <Scooter paint={paint} s={T.scooterS} />
            </g>
          </g>
        </g>
      )}
      {/* The home lamp's light pouring down through the rain, once it is lit. */}
      <path className={lit >= 6 ? 'ml-cone ml-cone-on' : 'ml-cone'} d={`M${post.x - 8 * kW} ${post.y + 4} L ${post.x + 8 * kW} ${post.y + 4} L ${post.x + 70 * kW} ${floodY} L ${post.x - 120 * kW} ${floodY} Z`} fill="url(#ml-cone)" />
      {L.lamps.map((p, i) => <Lamp key={i} {...p} lit={i < lit} justLit={i === justLit} dir={p.x < L.W / 2 ? 1 : -1} />)}
      {/* Each near street light, once lit, lays a wavering column of light on the tide. */}
      {L.lamps.map((p, i) => (p.kind === 'far' ? null : (
        <g key={`refl${i}`} className={i < lit ? 'ml-lamp ml-lamp-on' : 'ml-lamp'}>
          {Array.from({ length: 6 }, (_, j) => (
            <rect key={j} className="mf-shimmer" style={{ animationDelay: `${-j * 0.37 - i * 0.2}s` }}
              x={p.x - (10 - j) * kW} y={floodY + (6 + j * ((L.H - floodY - 10) / 6))} width={(20 - j * 1.6) * kW} height={1.6 * kW} rx={0.8 * kW}
              fill="#FFC873" opacity={0.75 - j * 0.09} />
          ))}
        </g>
      )))}
      {/* Aai at the lit window, watching the lane. */}
      {!ending && (
        <g fill="rgba(40, 22, 14, 0.82)">
          <ellipse cx={win.x + win.w * 0.62} cy={win.y + win.h * 0.4} rx={win.w * 0.11} ry={win.h * 0.15} />
          <path d={`M${win.x + win.w * 0.4} ${win.y + win.h} C ${win.x + win.w * 0.42} ${win.y + win.h * 0.58}, ${win.x + win.w * 0.82} ${win.y + win.h * 0.58}, ${win.x + win.w * 0.86} ${win.y + win.h} Z`} />
          <circle cx={win.x + win.w * 0.62} cy={win.y + win.h * 0.24} r={win.w * 0.03} fill="#D3233A" />
        </g>
      )}
      {/* The door: two green panels that swing open at the end. */}
      <g>
        <g className={open ? 'ml-door-l ml-open' : 'ml-door-l'} style={{ transformOrigin: `${L.door.x}px ${L.door.y}px` }}>
          <rect x={L.door.x} y={L.door.y} width={L.door.w / 2} height={floodY - L.door.y} fill="url(#ml-door)" />
          <rect x={L.door.x + 5 * doorK} y={L.door.y + 10 * doorK} width={L.door.w / 2 - 10 * doorK} height={L.door.h * 0.36} fill="none" stroke="rgba(10, 40, 36, 0.55)" strokeWidth={1.4 * doorK} />
          <circle cx={L.door.x + L.door.w / 2 - 5 * doorK} cy={L.door.y + L.door.h * 0.4} r={2.2 * doorK} fill="#D7B34E" />
        </g>
        <g className={open ? 'ml-door-r ml-open' : 'ml-door-r'} style={{ transformOrigin: `${L.door.x + L.door.w}px ${L.door.y}px` }}>
          <rect x={L.door.x + L.door.w / 2} y={L.door.y} width={L.door.w / 2} height={floodY - L.door.y} fill="url(#ml-door)" />
          <rect x={L.door.x + L.door.w / 2 + 5 * doorK} y={L.door.y + 10 * doorK} width={L.door.w / 2 - 10 * doorK} height={L.door.h * 0.36} fill="none" stroke="rgba(10, 40, 36, 0.55)" strokeWidth={1.4 * doorK} />
          <circle cx={L.door.x + L.door.w / 2 + 5 * doorK} cy={L.door.y + L.door.h * 0.4} r={2.2 * doorK} fill="#D7B34E" />
        </g>
        {!open && <rect x={L.door.x + L.door.w / 2 - 0.8 * doorK} y={L.door.y + 4} width={1.6 * doorK} height={bagsTop - L.door.y - 6} fill="#FFD58A" opacity={0.85} />}
        {ending && <Family L={famL} />}
      </g>
      <Sandbags L={L} />
      {/* The hurricane lantern by the door: dark until the family opens it. */}
      <g transform={`translate(${lantern.x} ${lantern.y}) scale(${doorK})`}>
        <path d="M0 -14 L 0 -8" stroke="#2A2D33" strokeWidth={1} />
        <path d="M-4 -8 Q 0 -12 4 -8" stroke="#2A2D33" strokeWidth={1.2} fill="none" />
        <circle className={open ? 'mf-lantern mf-lantern-on' : 'mf-lantern'} cx={0} cy={0} r={22} fill="url(#mf-lantern)" />
        <rect x={-4.4} y={-7} width={8.8} height={2} rx={0.8} fill="#3A3E45" />
        <path d="M-4 -5 C -6 -1, -6 3, -4 6 L 4 6 C 6 3, 6 -1, 4 -5 Z" fill={open ? 'rgba(255, 230, 170, 0.95)' : 'rgba(150, 170, 190, 0.45)'} />
        <rect x={-5} y={6} width={10} height={2.4} rx={0.8} fill="#3A3E45" />
      </g>
      {/* The Koli boat, moored to the wall, rising and falling on the tide. */}
      <path d={`M${T.ring.x} ${T.ring.y} Q ${(T.ring.x + T.boat.x) / 2} ${T.ring.y + 30 * kW} ${T.boat.x - 6 * T.boat.s} ${T.boat.y - 34 * T.boat.s}`} stroke="#C9B88A" strokeWidth={1.1 * kW} fill="none" />
      <g transform={`translate(${T.boat.x} ${T.boat.y})`}>
        <g className={rocking ? 'mt-boat mt-boat-rock' : 'mt-boat'} key={rocking ? `rock-${waveKey}` : 'calm'}>
          <KoliBoat s={T.boat.s} />
        </g>
      </g>
      {/* The tide: currents along it, things drifting, the paper boats. */}
      <g>
        {Array.from({ length: L.id === 'p' ? 8 : 14 }, (_, i) => (
          <path key={`flow${i}`} className="ml-flow" style={{ animationDelay: `${-i * 0.5}s`, animationDuration: `${2 + (i % 3) * 0.6}s` }}
            d={`M${(i / (L.id === 'p' ? 8 : 14)) * L.W} ${floodY + 8 + (i % 4) * ((L.H - floodY - 14) / 4)} l ${30 * kW} 0`}
            stroke="rgba(196, 226, 232, 0.34)" strokeWidth={1.1 * kW} strokeLinecap="round" />
        ))}
        <Drift L={L} />
        {boatKey > 0 && (
          <g key={`boat-${boatKey}`} className="ml-sail" style={{ ['--ml-run' as string]: `${L.W + 120}px` }}>
            <g transform={`translate(-60 ${floodY + (L.H - floodY) * 0.45})`}>
              <g className="ml-bob"><PaperBoat s={0.9 * kW} /></g>
            </g>
          </g>
        )}
      </g>
      {/* The scooter's wave rolling along the lane, and bursting on the sandbags. */}
      {waveKey > 0 && (
        <g key={`wave-${waveKey}`} mask={`url(#mf-flood-mask-${L.id})`}>
          <g className="mt-wave" style={{ ['--mt-wrun' as string]: `${L.W + 140 * kW}px` }}>
            <g transform={`translate(${-70 * kW} ${floodY + 4 * kW}) scale(${kW})`}>
              <path d="M-90 2 C -60 -2, -30 -4, -6 -6 C 2 -13, 14 -16, 24 -10 C 18 -11, 14 -8, 13 -4 C 20 -3, 26 0, 30 4 Z" fill="rgba(226, 242, 248, 0.85)" />
              <path d="M-90 4 C -50 0, -20 -1, 28 4 L 28 10 L -90 10 Z" fill="rgba(120, 170, 182, 0.4)" />
              <path d="M-60 -2 C -40 -5, -22 -6, -10 -9" stroke="rgba(255, 255, 255, 0.55)" strokeWidth={0.9} fill="none" />
              {[[-6, -18, 1.1], [2, -22, 0.9], [10, -20, 1.2], [16, -24, 0.8], [22, -18, 1], [-12, -14, 0.8], [6, -27, 0.7]].map(([x, y, r], i) => (
                <circle key={i} cx={x} cy={y} r={r} fill="rgba(240, 248, 255, 0.9)" />
              ))}
            </g>
          </g>
        </g>
      )}
      {waveKey > 0 && (
        <g key={`burst-${waveKey}`} className="mt-burst" style={{ animationDelay: `${T.burstAt}s`, transformOrigin: `${doorX}px ${bagsTop}px` }}>
          <Spray x={doorX} base={bagsTop + 4 * doorK} w={L.door.w * 1.1} h={34 * doorK} seed={500 + (waveKey % 5)} />
        </g>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

export const TIDE_CSS = `
.mt-night { position: absolute; inset: 0;
  background:
    linear-gradient(180deg, rgba(4, 10, 22, 0.36) 0%, rgba(4, 10, 22, 0.08) 30%, rgba(4, 10, 22, 0) 55%, rgba(6, 16, 22, 0.3) 100%),
    radial-gradient(ellipse 80% 70% at 50% 55%, rgba(0, 0, 0, 0) 52%, rgba(4, 10, 20, 0.34) 82%, rgba(2, 6, 14, 0.58) 100%); }
.mt-moonlight { position: absolute; inset: 0; mix-blend-mode: screen; transition: opacity 3s ease;
  background: radial-gradient(ellipse 55% 35% at 72% 4%, rgba(200, 216, 255, 0.2), rgba(200, 216, 255, 0) 70%); }
.mt-mist { position: absolute; left: -30%; right: -30%; top: 6%; height: 22%; opacity: 0.55; pointer-events: none;
  background: radial-gradient(ellipse 30% 50% at 30% 50%, rgba(190, 206, 230, 0.16), rgba(190, 206, 230, 0) 70%),
    radial-gradient(ellipse 26% 45% at 72% 40%, rgba(190, 206, 230, 0.13), rgba(190, 206, 230, 0) 70%);
  animation: mt-mist 26s ease-in-out infinite alternate; }
.mt-flash { position: absolute; inset: 0; opacity: 0; mix-blend-mode: screen; pointer-events: none;
  background: radial-gradient(ellipse 50% 22% at 30% 6%, rgba(200, 214, 255, 0.4), rgba(200, 214, 255, 0) 70%);
  animation: mf-flash 13s linear infinite; animation-delay: -4s; }
.mt-glint { opacity: 0.2; animation: mt-glint 2.2s ease-in-out infinite; }
.mt-veil { transition: transform 6s cubic-bezier(.3, .1, .3, 1), opacity 5s ease; animation: mt-veil 18s ease-in-out infinite alternate; }
.mt-veil-off { animation: none; transform: translateX(-60px); opacity: 0; }
.mt-plume { opacity: 0; transform-box: view-box; animation: mt-plume 7.6s ease-out infinite; }
.mt-ride { animation: mt-ride 3s linear 1 both; }
.mt-spray { transform-box: fill-box; transform-origin: 50% 50%; animation: mt-spray 360ms ease-out infinite; }
.mt-flag { transform-box: view-box; animation: mt-flag 900ms ease-in-out infinite; }
.mt-boat { animation: mt-boat 4.2s ease-in-out infinite; transform-origin: -60px 0; }
.mt-boat-rock { animation: mt-boat-rock 3.2s ease-out 0.8s 1 both; }
.mt-wave { animation: mt-wave 2.6s cubic-bezier(.35, .05, .5, 1) 0.9s 1 both; }
.mt-burst { opacity: 0; transform-box: view-box; animation: mt-burst 1.1s ease-out 1 both; }
@keyframes mt-mist { from { transform: translateX(-6%); } to { transform: translateX(6%); } }
@keyframes mt-glint { 0%, 100% { opacity: 0.12; } 50% { opacity: 0.9; } }
@keyframes mt-veil { from { transform: translateX(-10px); } to { transform: translateX(12px); } }
@keyframes mt-plume {
  0% { opacity: 0; transform: scale(0.3, 0.1); }
  8% { opacity: 0.95; transform: scale(0.9, 0.75); }
  22% { opacity: 0.85; transform: scale(1.1, 1.1); }
  48% { opacity: 0; transform: scale(1.35, 1.25) translateY(-4px); }
  100% { opacity: 0; transform: scale(0.3, 0.1); }
}
@keyframes mt-ride { from { transform: translateX(var(--mt-from, -80px)); } to { transform: translateX(var(--mt-to, 480px)); } }
@keyframes mt-spray { 0% { transform: scale(0.4); opacity: 0.9; } 100% { transform: scale(1.4) translate(-4px, -3px); opacity: 0; } }
@keyframes mt-flag { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(8deg); } }
@keyframes mt-boat { 0%, 100% { transform: translateY(0) rotate(-0.8deg); } 50% { transform: translateY(-3px) rotate(1.2deg); } }
@keyframes mt-boat-rock { 0% { transform: translateY(0) rotate(0); } 18% { transform: translateY(-9px) rotate(-4deg); } 40% { transform: translateY(2px) rotate(3deg); }
  62% { transform: translateY(-4px) rotate(-1.6deg); } 100% { transform: translateY(0) rotate(0); } }
@keyframes mt-wave { from { transform: translateX(0); } to { transform: translateX(var(--mt-wrun, 600px)); } }
@keyframes mt-burst { 0% { opacity: 0; transform: scale(0.2); } 20% { opacity: 1; transform: scale(0.9); } 100% { opacity: 0; transform: scale(1.7) translateY(-6px); } }
@media (prefers-reduced-motion: reduce) {
  .mt-mist, .mt-glint, .mt-veil, .mt-spray, .mt-flag, .mt-boat, .mt-boat-rock { animation: none; }
  .mt-plume, .mt-burst { animation: none; opacity: 0; }
  .mt-ride, .mt-wave { animation-duration: 1ms; }
  /* No lightning at all for anyone who has asked for less motion. */
  .mt-flash { animation: none; opacity: 0; }
}
`;

// ---------------------------------------------------------------------------
// The lane at high tide
// ---------------------------------------------------------------------------

export default function MonsoonHighTide({
  scene, caption, filed, total, dryKey, splashKey, ending, allDry, held, waveKey = 0,
}: MonsoonLaneProps): React.ReactElement {
  const splashing = useMoment(splashKey, 2100);
  const dryNow = useMoment(dryKey, 1300);
  const rocking = useMoment(waveKey, 4200);
  // Six lamps, coming on as the march's stretches are filed; all of them, and the home lamp, at the end.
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
    <div className="ml-root" aria-hidden="true" data-testid="monsoon-lane" data-scene={scene} data-lit={lit} data-wave={waveKey} style={{ opacity: held ? 0.6 : 1 }}>
      <style dangerouslySetInnerHTML={{ __html: LANE_CSS + FLOOD_CSS + TIDE_CSS }} />
      <LaneDefs />
      <FloodDefs />
      <TideDefs />
      <div className="ml-grade" />
      <div className="mt-night" />
      <div className="ml-warmth" style={{ opacity: 0.45 + lit * 0.08 }} />

      <StaticTide L={PORTRAIT} />
      <StaticTide L={LANDSCAPE} />
      <TideWaterLayer />
      <MovingTide L={PORTRAIT} lit={lit} justLit={justLit} open={ending} boatKey={dryKey} ending={ending} waveKey={waveKey} rocking={rocking} />
      <MovingTide L={LANDSCAPE} lit={lit} justLit={justLit} open={ending} boatKey={dryKey} ending={ending} waveKey={waveKey} rocking={rocking} />

      <div className="mt-moonlight" style={{ opacity: ending ? 1.6 : 1 }} />
      <div className="mt-flash" />
      <div className="mt-mist" />
      <div className="ml-rain" style={{ opacity: ending ? 0.4 : 0.92 }}>
        <div className="mf-rain-sheet">
          <div className="mf-rain-layer mf-far" />
          <div className="mf-rain-layer" />
        </div>
      </div>
      {RIPPLE_SPOTS.map((r, i) => (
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

/** The tide along the bottom edge, its waterline, and the colours lying on it. */
function TideWater({ L }: { L: Layout }) {
  const { floodY } = floodLevels(L);
  const k = L.id === 'p' ? 1 : 1.7;
  const waves = 24;
  let d = `M-10 ${floodY}`;
  for (let i = 0; i <= waves; i++) {
    const xx = -10 + ((L.W + 20) * i) / waves;
    d += ` Q ${xx - (L.W + 20) / waves / 2} ${floodY + (i % 2 ? 2.6 : -2.6) * k} ${xx} ${floodY}`;
  }
  const boat = TL(L).boat;
  return (
    <g>
      {/* The tide line on the walls, where the sea has already been. */}
      <rect x={0} y={floodY - 16 * k} width={L.left.w + 10} height={16 * k} fill="rgba(10, 24, 26, 0.34)" />
      <rect x={L.right.x - 10} y={floodY - 16 * k} width={L.W - L.right.x + 10} height={16 * k} fill="rgba(10, 24, 26, 0.34)" />
      <g mask={`url(#mf-flood-mask-${L.id})`}>
        <rect x={-10} y={floodY} width={L.W + 20} height={L.H - floodY + 10} fill="url(#mt-tide)" />
        {/* What the water mirrors: the boat's paint, the home's light, the moon. */}
        <g filter="url(#ml-soft)">
          <rect x={boat.x - 200 * boat.s} y={floodY + 2} width={200 * boat.s} height={(L.H - floodY) * 0.6} fill="#C2342A" opacity={0.22} />
          <rect x={L.door.x} y={floodY + 2} width={L.door.w} height={(L.H - floodY) * 0.8} fill="url(#mf-reflect)" opacity={0.7} />
          <rect x={L.W * 0.62} y={floodY + 2} width={30 * k} height={(L.H - floodY) * 0.9} fill="#DCE6FF" opacity={0.18} />
        </g>
        <path d={d} stroke="rgba(220, 238, 244, 0.7)" strokeWidth={1.3 * k} fill="none" />
        <path d={`M-10 ${floodY + 4 * k} L ${L.W + 10} ${floodY + 4 * k}`} stroke="rgba(6, 14, 18, 0.35)" strokeWidth={3 * k} />
      </g>
    </g>
  );
}

function TideWaterLayer() {
  return (
    <>
      {[PORTRAIT, LANDSCAPE].map(L => (
        <svg key={L.id} className={`ml-comp ml-${L.id === 'p' ? 'portrait' : 'landscape'}`} viewBox={`0 0 ${L.W} ${L.H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <TideWater L={L} />
        </svg>
      ))}
    </>
  );
}

/** Rain rings on the tide, along the edges only. */
const RIPPLE_SPOTS = Array.from({ length: 12 }, (_, i) => {
  const r = rand(1700 + i);
  const left = i % 2 === 0 ? 1 + r() * 22 : 77 + r() * 22;
  return { left, delay: -r() * 1.6, dur: 1.0 + r() * 0.7 };
});
