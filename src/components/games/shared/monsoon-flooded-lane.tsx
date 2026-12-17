'use client';

/**
 * monsoon-flooded-lane.tsx — Level 2, the Flooded Lane: "The water rises and
 * the potholes hide." The same Mumbai chawl lane as the First Showers, later
 * and wilder: night has come down, the rain is driven slantwise by the wind,
 * lightning opens the clouds over the sea, and the lane is under water.
 * Above the video, below the canvas; not mirrored; never interactive.
 *
 * As at Level 1, only the edges are painted and the middle stays clear for
 * the player (the floodwater and its line, halfway from the kneecap to the
 * hip, are drawn on the canvas, at their real legs):
 *
 *   top      a storm sky with lightning, the far end of the lane in a flood
 *            haze, the overhead wires beaded with rain, crows huddled on them
 *   left     the lime-washed chawl; at street level the kirana shop with its
 *            rolling shutter pulled half down against the water, its bulb
 *            swinging, and a kaali-peeli taxi stranded in the flood up to its
 *            wheel arches, headlamps on
 *   right    the family's building: a municipal "सावधान ! खड्डा" (caution:
 *            pothole) board bolted to the wall, the lit window, and the home's
 *            green door behind a wall of sandbags
 *   bottom   floodwater: the street lights lying on it, a lost chappal, a
 *            bottle and marigolds drifting by, and the paper boats
 *   all      slanting rain, gusts, a cold night grade, a fine grain
 *
 * The lane answers the round as at Level 1: a street light comes on with every
 * twenty seconds of marching (and lays its light on the water), a paper boat
 * sails past after a dry stretch of marching, rain hits the screen on a
 * splash, and at the end
 * the door opens: Aai and the little sister on the raised doorstep behind the
 * sandbags, the hurricane lantern lit.
 *
 * The art reuses Level 1's pieces (facades, windows, lamps, the family) from
 * monsoon-lane-scene.tsx; what is new is drawn here.
 */
import React, { useEffect, useRef, useState } from 'react';
import { INK, MARIGOLD, TAXI_YELLOW } from '@/lib/monsoon-lane/monsoon-palette';
import {
  Balcony, CaptionCard, Crow, Dish, Facade, Family, FarLane, Home, Kite, LANDSCAPE, LANE_CSS, LENS, Lamp, LampPost, LaneDefs,
  PORTRAIT, PaperBoat, Toran, Wires, balconyY, leftBottom, rainTile, rand, rightBottom, stallK, useMoment, wirePt,
  type Layout, type MonsoonLaneProps,
} from './monsoon-lane-scene';
import { MONSOON_DEVANAGARI } from './monsoon-fonts';

// ---------------------------------------------------------------------------
// What the flood adds to each composition
// ---------------------------------------------------------------------------

interface FloodLayout {
  /** The floodwater's surface along the bottom edge. */
  floodY: number;
  /** The stranded taxi: its front bumper's x, the ground under its wheels (the flood reaches 24 units up it), its scale. */
  taxi: { x: number; y: number; s: number };
  /** The municipal warning board on the right wall: top-left corner and scale. */
  sign: { x: number; y: number; s: number };
  /** The sandbag wall before the door: its top. */
  bagsTop: number;
  /** The family on the raised doorstep: how much smaller than the door's own scale. */
  familyScale: number;
  /** Where the lightning forks, inside the sky band. */
  bolt: { x: number; y: number; s: number };
}

/* Upright phone: the flood keeps to the bottom 7%, under the player's feet. */
const FLOOD_P: FloodLayout = {
  floodY: 800,
  taxi: { x: 70, y: 815, s: 0.62 },
  sign: { x: 334, y: 540, s: 0.82 },
  bagsTop: 776,
  familyScale: 0.85,
  bolt: { x: 300, y: -6, s: 0.8 },
};

/* A wide screen. */
const FLOOD_L: FloodLayout = {
  floodY: 660,
  taxi: { x: 300, y: 690, s: 1.25 },
  sign: { x: 1192, y: 372, s: 1.05 },
  bagsTop: 638,
  familyScale: 0.85,
  bolt: { x: 1000, y: -10, s: 1.4 },
};

const FL = (L: Layout): FloodLayout => (L.id === 'p' ? FLOOD_P : FLOOD_L);

/** The flood's surface and the sandbag wall's top in a composition (Level 3 shares them). */
export function floodLevels(L: Layout): { floodY: number; bagsTop: number; familyScale: number } {
  const f = FL(L);
  return { floodY: f.floodY, bagsTop: f.bagsTop, familyScale: f.familyScale };
}

// ---------------------------------------------------------------------------
// The flood's own paint
// ---------------------------------------------------------------------------

export function FloodDefs() {
  return (
    <svg className="ml-defs" width={0} height={0} aria-hidden="true">
      <defs>
        <linearGradient id="mf-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#070C16" />
          <stop offset="0.45" stopColor="#131D30" />
          <stop offset="0.8" stopColor="#27344C" />
          <stop offset="1" stopColor="#3D4A62" />
        </linearGradient>
        <radialGradient id="mf-cloud" cx="0.45" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#4C5770" />
          <stop offset="0.6" stopColor="#2C3549" />
          <stop offset="1" stopColor="#171E2D" />
        </radialGradient>
        <radialGradient id="mf-cloud-lit" cx="0.5" cy="0.75" r="0.7">
          <stop offset="0" stopColor="#8C95B4" />
          <stop offset="1" stopColor="#323B52" />
        </radialGradient>
        <linearGradient id="mf-haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6C7E9A" stopOpacity={0} />
          <stop offset="1" stopColor="#6C7E9A" stopOpacity={0.55} />
        </linearGradient>
        <linearGradient id="mf-flood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3C5868" stopOpacity={0.62} />
          <stop offset="0.25" stopColor="#24394A" stopOpacity={0.78} />
          <stop offset="1" stopColor="#0B141C" stopOpacity={0.92} />
        </linearGradient>
        {/* The flood is see-through in the middle, where the player's feet may reach the bottom edge. */}
        <linearGradient id="mf-flood-fade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.2" stopColor="#FFFFFF" />
          <stop offset="0.32" stopColor="#6A6A6A" />
          <stop offset="0.68" stopColor="#6A6A6A" />
          <stop offset="0.8" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#FFFFFF" />
        </linearGradient>
        {[PORTRAIT, LANDSCAPE].map(L => (
          <mask key={L.id} id={`mf-flood-mask-${L.id}`} maskUnits="userSpaceOnUse" x={-20} y={FL(L).floodY - 30} width={L.W + 40} height={L.H - FL(L).floodY + 60}>
            <rect x={-20} y={FL(L).floodY - 30} width={L.W + 40} height={L.H - FL(L).floodY + 60} fill="url(#mf-flood-fade)" />
          </mask>
        ))}
        <linearGradient id="mf-shutter" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#4E5B5A" />
          <stop offset="0.5" stopColor="#7C8A86" />
          <stop offset="1" stopColor="#46524F" />
        </linearGradient>
        <linearGradient id="mf-shop-glow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFD58A" />
          <stop offset="1" stopColor="#B4652A" />
        </linearGradient>
        <linearGradient id="mf-awning" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3E8F64" />
          <stop offset="1" stopColor="#1F5A3C" />
        </linearGradient>
        <linearGradient id="mf-taxi-black" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3A3F48" />
          <stop offset="0.35" stopColor="#15181D" />
          <stop offset="1" stopColor="#07080A" />
        </linearGradient>
        <linearGradient id="mf-taxi-yellow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE36A" />
          <stop offset="0.5" stopColor={TAXI_YELLOW} />
          <stop offset="1" stopColor="#B88F00" />
        </linearGradient>
        <linearGradient id="mf-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5E7088" />
          <stop offset="0.5" stopColor="#1B2534" />
          <stop offset="1" stopColor="#0E141E" />
        </linearGradient>
        <radialGradient id="mf-headlamp" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFF6D8" stopOpacity={1} />
          <stop offset="0.25" stopColor="#FFE2A0" stopOpacity={0.6} />
          <stop offset="1" stopColor="#FFE2A0" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="mf-beam" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFE8B0" stopOpacity={0.5} />
          <stop offset="1" stopColor="#FFE8B0" stopOpacity={0} />
        </linearGradient>
        <linearGradient id="mf-jute" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#C9AE7C" />
          <stop offset="1" stopColor="#7E6540" />
        </linearGradient>
        <linearGradient id="mf-yellow-board" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFD84A" />
          <stop offset="1" stopColor="#E3A912" />
        </linearGradient>
        <radialGradient id="mf-lantern" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFF4D0" stopOpacity={1} />
          <stop offset="0.2" stopColor="#FFC764" stopOpacity={0.75} />
          <stop offset="1" stopColor="#FFB547" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="mf-reflect" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFC873" stopOpacity={0.55} />
          <stop offset="1" stopColor="#FFC873" stopOpacity={0} />
        </linearGradient>
      </defs>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The top band: storm sky, lightning, the far end of the lane in the flood haze
// ---------------------------------------------------------------------------

function StormSky({ L }: { L: Layout }) {
  const r = rand(L.id === 'p' ? 41 : 83);
  const bandH = L.fadeTo + 20;
  const n = L.id === 'p' ? 15 : 22;
  const clouds = Array.from({ length: n }, (_, i) => ({
    x: (i / (n - 1)) * L.W + (r() - 0.5) * 50,
    y: 4 + r() * (L.fadeFrom * 0.95),
    rx: (L.id === 'p' ? 62 : 132) * (0.7 + r() * 0.6),
    ry: (L.id === 'p' ? 24 : 34) * (0.7 + r() * 0.6),
    lit: r() < 0.3,
  }));
  const b = FL(L).bolt;
  return (
    <g mask={`url(#ml-sky-mask-${L.id})`}>
      <rect x={-10} y={-10} width={L.W + 20} height={bandH + 10} fill="url(#mf-sky)" />
      {/* The last cold light over the sea, low under the storm. */}
      <ellipse cx={L.W * 0.3} cy={L.fadeFrom + 52} rx={L.W * 0.5} ry={L.fadeFrom * 0.4} fill="#56647E" opacity={0.45} />
      <g filter="url(#ml-soft)">
        {clouds.map((c, i) => (
          <ellipse key={i} cx={c.x} cy={c.y} rx={c.rx} ry={c.ry} fill={c.lit ? 'url(#mf-cloud-lit)' : 'url(#mf-cloud)'} />
        ))}
      </g>
      {/* Lightning inside the cloud, then the fork (both flash together, see FLOOD_CSS). */}
      <g className="mf-bolt">
        <ellipse cx={b.x} cy={L.fadeFrom * 0.45} rx={L.W * 0.22} ry={L.fadeFrom * 0.5} fill="#C9D6F5" opacity={0.35} filter="url(#ml-soft)" />
        <g transform={`translate(${b.x} ${b.y}) scale(${b.s})`} filter="url(#ml-softer)">
          <path d="M0 0 L -9 34 L 3 36 L -12 78 L 6 46 L -5 44 L 8 10 Z" fill="#F2F6FF" />
        </g>
        <g transform={`translate(${b.x} ${b.y}) scale(${b.s})`}>
          <path d="M0 0 L -9 34 L 3 36 L -12 78 L 6 46 L -5 44 L 8 10 Z" fill="#FFFFFF" />
          <path d="M-9 34 L -26 52 L -14 50" stroke="#E8EEFF" strokeWidth={1.4} fill="none" />
        </g>
      </g>
      <FarLane L={L} />
      {/* The far end of the lane already under water: a pale haze, and the lights lying on it. */}
      <rect x={L.far.x0 - 40} y={L.far.base - 60 * (L.id === 'p' ? 1 : 1.6)} width={L.far.x1 - L.far.x0 + 80} height={80 * (L.id === 'p' ? 1 : 1.6)} fill="url(#mf-haze)" />
      {Array.from({ length: L.id === 'p' ? 9 : 16 }, (_, i) => {
        const x = L.far.x0 + ((i + 0.5) / (L.id === 'p' ? 9 : 16)) * (L.far.x1 - L.far.x0);
        return <rect key={i} x={x - 1} y={L.far.base - 4} width={2 + r() * 2} height={6 + r() * 8} fill="#FFC46E" opacity={0.35} />;
      })}
    </g>
  );
}

// ---------------------------------------------------------------------------
// Street level: the kirana shop, the taxi, the board, the sandbags
// ---------------------------------------------------------------------------

/** The kirana shop at the foot of the left chawl: shutter half down against the water. */
function KiranaShop({ L }: { L: Layout }) {
  const { x, w, awningY } = L.stall;
  const g = L.H;
  const k = stallK(L);
  const back = awningY + 12 * k;
  const shutterBottom = back + (g - back) * 0.4;
  const r = rand(131);
  const sacks = ['#E7DCC2', '#D9C9A3', '#EFE6D2', '#CBB98F'];
  return (
    <g>
      {/* The shop's lit inside, below the shutter. */}
      <rect x={x} y={back} width={w - 10 * k} height={g - back} fill="url(#mf-shop-glow)" />
      <rect x={x} y={back} width={w - 10 * k} height={g - back} fill="url(#ml-wall-shade)" opacity={0.45} />
      {/* Sacks of rice and dal, lifted onto a plank out of the water's way. */}
      <rect x={x} y={shutterBottom + 30 * k} width={w - 14 * k} height={3 * k} fill="#6B4426" />
      {Array.from({ length: Math.max(2, Math.floor((w - 20 * k) / (16 * k))) }, (_, i) => (
        <g key={i} transform={`translate(${x + 8 * k + i * 16 * k} ${shutterBottom + 30 * k})`}>
          <path d={`M${-6 * k} 0 C ${-8 * k} ${-14 * k}, ${-5 * k} ${-20 * k}, 0 ${-21 * k} C ${5 * k} ${-20 * k}, ${8 * k} ${-14 * k}, ${6 * k} 0 Z`} fill={sacks[i % sacks.length]} />
          <path d={`M${-3 * k} ${-19 * k} L ${3 * k} ${-19 * k}`} stroke="#8C6A3C" strokeWidth={1.2 * k} />
          <path d={`M${-5 * k} ${-9 * k} L ${5 * k} ${-9 * k}`} stroke="rgba(140, 100, 50, 0.4)" strokeWidth={0.8 * k} />
        </g>
      ))}
      {/* Plastic jars on a higher shelf. */}
      <rect x={x} y={shutterBottom + 6 * k} width={w - 14 * k} height={2 * k} fill="#5A3A20" />
      {Array.from({ length: Math.max(2, Math.floor((w - 20 * k) / (12 * k))) }, (_, i) => (
        <rect key={i} x={x + 6 * k + i * 12 * k} y={shutterBottom - 4 * k} width={8 * k} height={10 * k} rx={1.5 * k}
          fill={['#E8463C', '#F7D046', '#3DAA5C', '#2FA3D6'][i % 4]} opacity={0.85} />
      ))}
      {/* The rolling shutter, pulled half down. */}
      <rect x={x} y={awningY + 4 * k} width={w - 6 * k} height={shutterBottom - awningY - 4 * k} fill="url(#mf-shutter)" />
      {Array.from({ length: Math.floor((shutterBottom - awningY) / (3.4 * k)) }, (_, i) => (
        <rect key={i} x={x} y={awningY + 6 * k + i * 3.4 * k} width={w - 6 * k} height={0.9 * k} fill="rgba(20, 28, 28, 0.45)" />
      ))}
      <rect x={x} y={shutterBottom - 4 * k} width={w - 6 * k} height={4 * k} fill="#38423F" />
      <rect x={x} y={shutterBottom - 4 * k} width={w - 6 * k} height={0.9} fill="rgba(230, 240, 236, 0.5)" />
      <path d={`M${x + (w - 6 * k) / 2 - 4 * k} ${shutterBottom} q ${4 * k} ${6 * k} ${8 * k} 0`} stroke="#2A2F2E" strokeWidth={1.4 * k} fill="none" />
      {/* Rust and rain streaks down the shutter. */}
      {Array.from({ length: 5 }, (_, i) => (
        <rect key={`rust${i}`} x={x + r() * (w - 12 * k)} y={awningY + 6 * k} width={1.2 * k + r() * 1.6 * k} height={(shutterBottom - awningY) * (0.3 + r() * 0.5)} fill="rgba(120, 66, 30, 0.35)" />
      ))}
      {/* The green tin awning over the shop front. */}
      <path d={`M${x - 4} ${awningY - 2 * k} L ${x + w + 2 * k} ${awningY + 4 * k} L ${x + w + 4 * k} ${awningY + 14 * k} L ${x - 4} ${awningY + 9 * k} Z`} fill="url(#mf-awning)" />
      {Array.from({ length: Math.ceil(w / (8 * k)) }, (_, i) => (
        <path key={`rib${i}`} d={`M${x + i * 8 * k} ${awningY - 1 * k + (i * 8 * k * 6) / w} l ${1 * k} ${10 * k}`} stroke="rgba(220, 240, 226, 0.35)" strokeWidth={1.4 * k} />
      ))}
      {/* Water pouring off the awning's lip in a line of drops (the moving layer adds the streams). */}
      <path d={`M${x - 4} ${awningY + 9 * k} L ${x + w + 4 * k} ${awningY + 14 * k}`} stroke="rgba(190, 225, 255, 0.6)" strokeWidth={1 * k} />
      {/* The signboard: किराणा · जनरल स्टोअर्स (groceries · general stores). */}
      <g>
        <rect x={x + 4 * k} y={awningY - 44 * k} width={w - 18 * k} height={30 * k} rx={2 * k} fill="#F2C230" />
        <rect x={x + 4 * k} y={awningY - 44 * k} width={w - 18 * k} height={30 * k} rx={2 * k} fill="none" stroke="#1F5A3C" strokeWidth={1.6 * k} />
        <text x={x + 4 * k + (w - 18 * k) / 2} y={awningY - 23 * k} textAnchor="middle" fontFamily={MONSOON_DEVANAGARI}
          fontWeight={800} fontSize={L.id === 'p' ? 12 : 22} fill="#1F5A3C">{L.id === 'p' ? 'किराणा' : 'किराणा · जनरल स्टोअर्स'}</text>
        <rect x={x + 10 * k} y={awningY - 15 * k} width={2 * k} height={7 * k} fill="rgba(140, 70, 30, 0.6)" />
      </g>
    </g>
  );
}

/** A kaali-peeli Premier Padmini taxi stranded in the flood, facing up the lane, headlamps on. */
function Taxi({ L }: { L: Layout }) {
  const { x, y, s } = FL(L).taxi;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {/* The headlamps' beams lying across the water. */}
      <path d="M2 -32 L 110 -42 L 124 2 L 2 -20 Z" fill="url(#mf-beam)" opacity={0.5} />
      {/* Wheels (the flood hides most of them). */}
      {[-160, -40].map(wx => (
        <g key={wx}>
          <circle cx={wx} cy={-12} r={14} fill="#0B0C0E" />
          <circle cx={wx} cy={-12} r={7} fill="#7C838C" />
        </g>
      ))}
      {/* The black body: rounded Padmini lines. */}
      <path d="M-200 -14 C -203 -30, -200 -44, -186 -47 L -150 -48 L -22 -48 C -6 -47, 4 -42, 6 -32 L 6 -18 C 6 -12, 2 -10, -6 -10 L -26 -10 A 15 15 0 0 0 -54 -10 L -146 -10 A 15 15 0 0 0 -174 -10 L -194 -10 C -198 -10, -200 -12, -200 -14 Z" fill="url(#mf-taxi-black)" />
      {/* The yellow roof and pillars. */}
      <path d="M-170 -47 L -150 -74 C -147 -78, -143 -80, -137 -80 L -70 -80 C -63 -80, -58 -78, -54 -74 L -32 -47 Z" fill="url(#mf-taxi-yellow)" />
      {/* The windows. */}
      <path d="M-162 -49 L -146 -72 C -144 -75, -142 -76, -139 -76 L -106 -76 L -106 -49 Z" fill="url(#mf-glass)" />
      <path d="M-101 -49 L -101 -76 L -72 -76 C -67 -76, -63 -74, -60 -71 L -40 -49 Z" fill="url(#mf-glass)" />
      <path d="M-150 -60 L -120 -74 L -116 -74 L -148 -55 Z" fill="rgba(220, 232, 248, 0.28)" />
      <path d="M-95 -58 L -80 -74 L -76 -74 L -92 -54 Z" fill="rgba(220, 232, 248, 0.22)" />
      {/* The roof carrier. */}
      <path d="M-148 -86 L -60 -86" stroke="#1C1F24" strokeWidth={2.4} />
      {[-142, -104, -66].map(cx => <path key={cx} d={`M${cx} -86 L ${cx} -80`} stroke="#1C1F24" strokeWidth={2} />)}
      {/* Doors, handles, the side mirror, chrome strip. */}
      <path d="M-104 -46 L -104 -14 M -150 -46 C -152 -32, -150 -20, -146 -14" stroke="rgba(0, 0, 0, 0.6)" strokeWidth={1.4} fill="none" />
      <rect x={-98} y={-40} width={8} height={2} rx={1} fill="#9AA2AA" />
      <rect x={-146} y={-40} width={8} height={2} rx={1} fill="#9AA2AA" />
      <path d="M-196 -30 L 2 -30" stroke="rgba(200, 210, 220, 0.5)" strokeWidth={1} />
      <path d="M-40 -52 L -32 -58 L -27 -56 L -33 -50 Z" fill="#1C1F24" />
      {/* The chrome bumper, the headlamp lit, the number plate. */}
      <rect x={-2} y={-24} width={10} height={6} rx={2} fill="#C9CED4" />
      <circle cx={2} cy={-34} r={10} fill="url(#mf-headlamp)" />
      <circle cx={2} cy={-34} r={4.2} fill="#FFF8E4" />
      <rect x={-14} y={-22} width={12} height={7} fill="#111" />
      <text x={-8} y={-16.6} textAnchor="middle" fontSize={4.6} fontWeight={800} fill={TAXI_YELLOW} fontFamily="var(--font-inter), Inter, sans-serif">MH 01</text>
      {/* Rain beading and running on the roof and bonnet. */}
      {Array.from({ length: 10 }, (_, i) => (
        <circle key={i} cx={-160 + i * 16} cy={-79 + (i % 3) * 0.6} r={0.9} fill="rgba(240, 248, 255, 0.85)" />
      ))}
      <path d="M-196 -46 C -150 -50, -60 -50, 2 -44" stroke="rgba(230, 240, 255, 0.35)" strokeWidth={1.2} fill="none" />
    </g>
  );
}

/** The municipal warning board on the right wall: सावधान ! खड्डा (caution: pothole). */
function WarningBoard({ L }: { L: Layout }) {
  const { x, y, s } = FL(L).sign;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {/* Rust from the bolts, run down the wet wall. */}
      <rect x={6} y={44} width={1.6} height={22} fill="rgba(120, 60, 24, 0.45)" />
      <rect x={60} y={44} width={1.6} height={30} fill="rgba(120, 60, 24, 0.45)" />
      <rect x={0} y={0} width={68} height={46} rx={3} fill="url(#mf-yellow-board)" />
      <rect x={2.5} y={2.5} width={63} height={41} rx={2} fill="none" stroke="#C2342A" strokeWidth={2.6} />
      <circle cx={7} cy={7} r={1.4} fill="#6E5A2A" />
      <circle cx={61} cy={7} r={1.4} fill="#6E5A2A" />
      <circle cx={7} cy={39} r={1.4} fill="#6E5A2A" />
      <circle cx={61} cy={39} r={1.4} fill="#6E5A2A" />
      <text x={34} y={20} textAnchor="middle" fontFamily={MONSOON_DEVANAGARI} fontWeight={800} fontSize={13} fill="#C2342A">सावधान !</text>
      <text x={34} y={36} textAnchor="middle" fontFamily={MONSOON_DEVANAGARI} fontWeight={800} fontSize={13} fill={INK}>खड्डा</text>
      {/* Wet: a sheen and drops along the top edge. */}
      <path d="M2 3 L 66 3" stroke="rgba(255, 255, 255, 0.55)" strokeWidth={1} />
      {[12, 30, 47, 58].map(dx => <circle key={dx} cx={dx} cy={46.5} r={1.1} fill="rgba(220, 236, 250, 0.85)" />)}
      <text x={34} y={56} textAnchor="middle" fontSize={4.6} fontWeight={800} letterSpacing="0.12em" fill="rgba(240, 240, 230, 0.75)" fontFamily="var(--font-inter), Inter, sans-serif">B.M.C.</text>
    </g>
  );
}

/** Jute sandbags stacked in two rows across the home's door. */
export function Sandbags({ L }: { L: Layout }) {
  const { x, w } = L.door;
  const top = FL(L).bagsTop;
  const k = w / 72;
  const bw = 17 * k;
  const bh = 11 * k;
  const left = x - 10 * k;
  const span = w + 20 * k;
  const n = Math.ceil(span / bw);
  const rows = [0, 1];
  return (
    <g>
      {/* The raised doorstep behind them. */}
      <rect x={x - 6 * k} y={top - 4 * k} width={w + 12 * k} height={6 * k} fill="#7D7F86" />
      <rect x={x - 6 * k} y={top - 4 * k} width={w + 12 * k} height={1.2} fill="rgba(230, 240, 250, 0.55)" />
      {rows.map(row => (
        <g key={row}>
          {Array.from({ length: n + row }, (_, i) => {
            const cx = left + (i + (row === 1 ? 0 : 0.5)) * bw;
            const cy = top + bh * 0.5 + row * bh * 0.82;
            return (
              <g key={i}>
                <ellipse cx={cx} cy={cy} rx={bw * 0.56} ry={bh * 0.55} fill="url(#mf-jute)" />
                <path d={`M${cx - bw * 0.42} ${cy - bh * 0.1} Q ${cx} ${cy - bh * 0.32} ${cx + bw * 0.42} ${cy - bh * 0.1}`} stroke="rgba(90, 64, 30, 0.6)" strokeWidth={0.8 * k} fill="none" strokeDasharray={`${1.4 * k} ${1.2 * k}`} />
                <path d={`M${cx - bw * 0.4} ${cy - bh * 0.32} Q ${cx} ${cy - bh * 0.5} ${cx + bw * 0.4} ${cy - bh * 0.32}`} stroke="rgba(240, 230, 210, 0.45)" strokeWidth={0.8} fill="none" />
              </g>
            );
          })}
        </g>
      ))}
    </g>
  );
}

/** The floodwater along the bottom edge, its waterline, and the colours lying on it. */
function FloodWater({ L }: { L: Layout }) {
  const { floodY } = FL(L);
  const k = L.id === 'p' ? 1 : 1.7;
  const taxi = FL(L).taxi;
  const waves = 24;
  let d = `M-10 ${floodY}`;
  for (let i = 0; i <= waves; i++) {
    const xx = -10 + ((L.W + 20) * i) / waves;
    d += ` Q ${xx - (L.W + 20) / waves / 2} ${floodY + (i % 2 ? 2.4 : -2.4) * k} ${xx} ${floodY}`;
  }
  return (
    <g>
      {/* A dark tide line on the walls, where the water has already been. */}
      <rect x={0} y={floodY - 14 * k} width={L.left.w + 10} height={14 * k} fill="rgba(10, 22, 26, 0.32)" />
      <rect x={L.right.x - 10} y={floodY - 14 * k} width={L.W - L.right.x + 10} height={14 * k} fill="rgba(10, 22, 26, 0.32)" />
      <g mask={`url(#mf-flood-mask-${L.id})`}>
        <rect x={-10} y={floodY} width={L.W + 20} height={L.H - floodY + 10} fill="url(#mf-flood)" />
        {/* What the water mirrors, smeared by the ripples: the taxi, the shop's light, the home's door. */}
        <g filter="url(#ml-soft)">
          <rect x={taxi.x - 200 * taxi.s} y={floodY + 2} width={200 * taxi.s} height={(L.H - floodY) * 0.6} fill="#E6B800" opacity={0.28} />
          <rect x={L.stall.x} y={floodY + 2} width={L.stall.w * 0.7} height={(L.H - floodY) * 0.8} fill="url(#mf-reflect)" />
          <rect x={L.door.x} y={floodY + 2} width={L.door.w} height={(L.H - floodY) * 0.8} fill="url(#mf-reflect)" opacity={0.7} />
          <rect x={taxi.x - 4} y={floodY + 2} width={22 * k} height={(L.H - floodY) * 0.9} fill="#FFF0C8" opacity={0.35} />
        </g>
        <path d={d} stroke="rgba(214, 230, 244, 0.65)" strokeWidth={1.3 * k} fill="none" />
        <path d={`M-10 ${floodY + 4 * k} L ${L.W + 10} ${floodY + 4 * k}`} stroke="rgba(6, 12, 18, 0.35)" strokeWidth={3 * k} />
      </g>
    </g>
  );
}

// ---------------------------------------------------------------------------
// The static painting of one composition
// ---------------------------------------------------------------------------

function StaticFlood({ L }: { L: Layout }) {
  const lb = leftBottom(L);
  const rb = rightBottom(L);
  return (
    <svg className={`ml-comp ml-static ml-${L.id === 'p' ? 'portrait' : 'landscape'}`} viewBox={`0 0 ${L.W} ${L.H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <StormSky L={L} />
      {/* The left chawl, down to the kirana shop. */}
      <Facade x={L.left.x} w={L.left.w} top={L.left.top} bottom={lb} floorH={L.floorH} wall="url(#ml-wall-green)" seed={5} inner="right" />
      <Balcony x={L.left.x} y={balconyY(L, 'left')} w={L.left.w} h={L.floorH * 0.22} />
      <Dish x={L.left.x + L.left.w * 0.3} y={lb - L.floorH * 3 + L.floorH * 0.5} s={L.id === 'p' ? 0.9 : 1.6} flip={false} />
      <rect x={L.stall.x} y={lb} width={Math.max(L.stall.w - 6, L.left.w)} height={L.H - lb} fill="#4F7E73" />
      <rect x={L.stall.x} y={lb} width={Math.max(L.stall.w - 6, L.left.w)} height={L.H - lb} fill="url(#ml-wall-shade)" />
      <KiranaShop L={L} />
      {/* The family's building, the board, the door behind its sandbags. */}
      <Facade x={L.right.x} w={L.right.w} top={L.right.top} bottom={rb} floorH={L.floorH} wall="url(#ml-wall-pink)" seed={9} inner="left" bare={1} />
      <Balcony x={L.right.x} y={balconyY(L, 'right') - L.floorH} w={L.right.w} h={L.floorH * 0.22} />
      <Dish x={L.right.x + L.right.w * 0.72} y={rb - L.floorH * 2 + L.floorH * 0.45} s={L.id === 'p' ? 0.8 : 1.5} flip />
      <rect x={L.right.x} y={rb} width={L.right.w} height={L.H - rb} fill="#B07F6E" />
      <rect x={L.right.x} y={rb} width={L.right.w} height={L.H - rb} fill="url(#ml-wall-shade)" />
      <WarningBoard L={L} />
      <Home L={L} />
      <Toran L={L} />
      <LampPost L={L} />
      <Wires L={L} />
      <Kite L={L} />
      {L.crows.map((c, i) => {
        const [x, y] = wirePt(L.wires[c.wire], c.u);
        // Huddled close together in the downpour.
        return <Crow key={i} x={x + (i === 0 ? 3 : -3) * (L.id === 'p' ? 1 : 1.6)} y={y - 0.5} s={c.s} flip={c.flip} />;
      })}
      <Taxi L={L} />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The moving layer of one composition
// ---------------------------------------------------------------------------

/** Things the flood carries past, along the bottom edge. */
function Debris({ L }: { L: Layout }) {
  const { floodY } = FL(L);
  const k = L.id === 'p' ? 1 : 1.7;
  const run = `${L.W + 160 * k}px`;
  const y = (f: number) => floodY + (L.H - floodY) * f;
  return (
    <g>
      {/* A lost blue-strapped chappal. */}
      <g className="mf-drift" style={{ animationDuration: '34s', animationDelay: '-6s', ['--mf-run' as string]: run }}>
        <g transform={`translate(${-80 * k} ${y(0.42)}) scale(${k})`}>
          <g className="ml-bob">
            <ellipse cx={0} cy={0} rx={11} ry={3.4} fill="#E9E4D8" />
            <ellipse cx={0} cy={-0.6} rx={10} ry={2.6} fill="#F7F3EA" />
            <path d="M-3 -1 L 2 -4 L 6 -1" stroke="#2E66C8" strokeWidth={1.8} fill="none" strokeLinecap="round" />
          </g>
        </g>
      </g>
      {/* A plastic bottle, bobbing. */}
      <g className="mf-drift" style={{ animationDuration: '41s', animationDelay: '-24s', ['--mf-run' as string]: run }}>
        <g transform={`translate(${-80 * k} ${y(0.62)}) scale(${k}) rotate(-12)`}>
          <g className="ml-bob" style={{ animationDuration: '2.3s' }}>
            <rect x={-10} y={-3} width={17} height={6} rx={3} fill="rgba(170, 220, 240, 0.7)" />
            <rect x={-6} y={-3} width={8} height={6} fill="rgba(40, 120, 200, 0.75)" />
            <rect x={7} y={-1.8} width={4} height={3.6} rx={0.8} fill="#2E66C8" />
          </g>
        </g>
      </g>
      {/* Marigolds from somebody's toran. */}
      <g className="mf-drift" style={{ animationDuration: '28s', animationDelay: '-15s', ['--mf-run' as string]: run }}>
        <g transform={`translate(${-80 * k} ${y(0.3)}) scale(${k})`}>
          <g className="ml-bob" style={{ animationDuration: '1.7s' }}>
            {[0, 7, 13].map((dx, i) => (
              <g key={dx}>
                <circle cx={dx} cy={i === 1 ? 1 : 0} r={3.2} fill={i === 1 ? '#F25C1F' : MARIGOLD} />
                <circle cx={dx - 0.8} cy={(i === 1 ? 1 : 0) - 0.8} r={1} fill="#FFE08A" />
              </g>
            ))}
            <path d="M-4 0 C 2 -2, 9 2, 17 0" stroke="#3E7D3A" strokeWidth={0.9} fill="none" />
          </g>
        </g>
      </g>
      {/* Half a coconut shell, turning slowly. */}
      <g className="mf-drift" style={{ animationDuration: '47s', animationDelay: '-38s', ['--mf-run' as string]: run }}>
        <g transform={`translate(${-80 * k} ${y(0.78)}) scale(${k})`}>
          <g className="ml-bob" style={{ animationDuration: '2.6s' }}>
            <path d="M-8 0 C -8 -6, 8 -6, 8 0 Z" fill="#6E4428" />
            <path d="M-8 0 L 8 0" stroke="#F1E6CF" strokeWidth={1.3} />
          </g>
        </g>
      </g>
    </g>
  );
}

function MovingFlood({ L, lit, justLit, open, boatKey, ending }: {
  L: Layout; lit: number; justLit: number; open: boolean; boatKey: number; ending: boolean;
}) {
  const kS = stallK(L);
  const kW = L.id === 'p' ? 1 : 1.7;
  const { x: sx, w: sw, awningY } = L.stall;
  const { floodY } = FL(L);
  const doorK = L.door.w / 72;
  const post = L.lamps[5];
  // The family stands on the raised doorstep, behind the sandbags.
  const fam = FL(L).familyScale;
  const famW = L.door.w * fam;
  const famDoor = { ...L.door, x: L.door.x + (L.door.w - famW) / 2, w: famW, y: FL(L).bagsTop - 4 * doorK - L.door.h };
  const famL: Layout = { ...L, door: famDoor };
  const lantern = { x: L.door.x - 6 * doorK, y: L.door.y + 26 * doorK };
  return (
    <svg className={`ml-comp ml-moving ml-${L.id === 'p' ? 'portrait' : 'landscape'}`} viewBox={`0 0 ${L.W} ${L.H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {/* The home lamp's light pouring down through the rain, once it is lit. */}
      <path className={lit >= 6 ? 'ml-cone ml-cone-on' : 'ml-cone'} d={`M${post.x - 8 * kW} ${post.y + 4} L ${post.x + 8 * kW} ${post.y + 4} L ${post.x + 70 * kW} ${floodY} L ${post.x - 120 * kW} ${floodY} Z`} fill="url(#ml-cone)" />
      {L.lamps.map((p, i) => <Lamp key={i} {...p} lit={i < lit} justLit={i === justLit} dir={p.x < L.W / 2 ? 1 : -1} />)}
      {/* Each near street light, once lit, lays a wavering column of light on the flood. */}
      {L.lamps.map((p, i) => (p.kind === 'far' ? null : (
        <g key={`refl${i}`} className={i < lit ? 'ml-lamp ml-lamp-on' : 'ml-lamp'}>
          {Array.from({ length: 6 }, (_, j) => (
            <rect key={j} className="mf-shimmer" style={{ animationDelay: `${-j * 0.37 - i * 0.2}s` }}
              x={p.x - (10 - j) * kW} y={floodY + (6 + j * ((L.H - floodY - 10) / 6))} width={(20 - j * 1.6) * kW} height={1.6 * kW} rx={0.8 * kW}
              fill="#FFC873" opacity={0.75 - j * 0.09} />
          ))}
        </g>
      )))}
      {/* The shop's bulb, swinging in the wind. */}
      <g className="ml-swing" style={{ transformOrigin: `${sx + sw * 0.4}px ${awningY + 12 * kS}px` }}>
        <path d={`M${sx + sw * 0.4} ${awningY + 12 * kS} l 0 ${18 * kS}`} stroke="#1A1D22" strokeWidth={0.8 * kS} />
        <circle cx={sx + sw * 0.4} cy={awningY + 32 * kS} r={30 * kS} fill="url(#ml-lamp-glow)" opacity={0.7} />
        <circle cx={sx + sw * 0.4} cy={awningY + 32 * kS} r={3.2 * kS} fill="#FFF3D2" />
      </g>
      {/* Rain streaming off the awning's low corner. */}
      {[0.2, 0.55, 0.9].map((f, i) => (
        <path key={`stream${i}`} className="ml-stream" d={`M${sx + sw * f} ${awningY + (9 + f * 5) * kS} L ${sx + sw * f} ${floodY}`}
          stroke="rgba(200, 225, 245, 0.32)" strokeWidth={1.2 * kS} strokeDasharray={`${3 * kS} ${6 * kS}`} style={{ animationDelay: `${-i * 0.15}s` }} />
      ))}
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
        {!open && <rect x={L.door.x + L.door.w / 2 - 0.8 * doorK} y={L.door.y + 4} width={1.6 * doorK} height={FL(L).bagsTop - L.door.y - 6} fill="#FFD58A" opacity={0.85} />}
        {ending && <Family L={famL} />}
      </g>
      {/* The sandbags stand in front of the door and the family. */}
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
      {/* The flood: currents running along it, things drifting past, the paper boats. */}
      <g>
        {Array.from({ length: L.id === 'p' ? 8 : 14 }, (_, i) => (
          <path key={`flow${i}`} className="ml-flow" style={{ animationDelay: `${-i * 0.5}s`, animationDuration: `${2 + (i % 3) * 0.6}s` }}
            d={`M${(i / (L.id === 'p' ? 8 : 14)) * L.W} ${floodY + (8 + (i % 4) * ((L.H - floodY - 14) / 4)) * 1} l ${30 * kW} 0`}
            stroke="rgba(190, 215, 240, 0.32)" strokeWidth={1.1 * kW} strokeLinecap="round" />
        ))}
        <Debris L={L} />
        {/* One boat caught against the sandbags, bobbing. */}
        <g transform={`translate(${L.door.x - 10 * doorK} ${floodY + 6 * kW})`}>
          <g className="ml-bob"><PaperBoat s={0.7 * kW} /></g>
        </g>
        {boatKey > 0 && (
          <g key={`boat-${boatKey}`} className="ml-sail" style={{ ['--ml-run' as string]: `${L.W + 120}px` }}>
            <g transform={`translate(-60 ${floodY + (L.H - floodY) * 0.45})`}>
              <g className="ml-bob"><PaperBoat s={0.9 * kW} /></g>
            </g>
          </g>
        )}
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const RAIN_HEAVY = rainTile(911, 220, 26, 42, 0.55, 1.3);
const RAIN_HEAVY_FAR = rainTile(377, 150, 36, 18, 0.42, 0.9);

export const FLOOD_CSS = `
.mf-night { position: absolute; inset: 0;
  background:
    linear-gradient(180deg, rgba(4, 8, 18, 0.42) 0%, rgba(4, 8, 18, 0.1) 30%, rgba(4, 8, 18, 0) 55%, rgba(6, 14, 22, 0.28) 100%),
    radial-gradient(ellipse 80% 70% at 50% 55%, rgba(0, 0, 0, 0) 52%, rgba(4, 8, 18, 0.34) 82%, rgba(2, 6, 14, 0.6) 100%); }
.mf-rain-sheet { position: absolute; inset: 0; transform: rotate(14deg); }
.mf-rain-layer { position: absolute; left: 0; right: 0; top: -100%; height: 300%; will-change: transform;
  background-image: ${RAIN_HEAVY}; background-size: 220px 220px; animation: mf-fall 470ms linear infinite; }
.mf-rain-layer.mf-far { opacity: 0.75; background-image: ${RAIN_HEAVY_FAR}; background-size: 150px 150px; animation-name: mf-fall-far; animation-duration: 680ms; }
.mf-gust { position: absolute; inset: 0; opacity: 0.9;
  background: linear-gradient(104deg, rgba(200, 216, 236, 0) 38%, rgba(200, 216, 236, 0.07) 47%, rgba(200, 216, 236, 0.11) 50%, rgba(200, 216, 236, 0) 60%);
  background-size: 260% 100%; animation: mf-gust 7.5s linear infinite; }
.mf-flash { position: absolute; inset: 0; opacity: 0; mix-blend-mode: screen;
  background: radial-gradient(ellipse 70% 45% at 72% 0%, rgba(214, 226, 255, 0.55), rgba(214, 226, 255, 0) 70%);
  animation: mf-flash 11s linear infinite; }
.mf-bolt { opacity: 0; animation: mf-flash 11s linear infinite; }
.mf-shimmer { transform-box: fill-box; transform-origin: 50% 50%; animation: mf-shimmer 1.9s ease-in-out infinite; }
.mf-drift { animation: mf-drift 34s linear infinite; }
.mf-lantern { opacity: 0; transition: opacity 1.2s ease 700ms; }
.mf-lantern-on { opacity: 1; animation: mf-flicker 2.4s ease-in-out 1.9s infinite; }
@keyframes mf-fall { from { transform: translateY(0); } to { transform: translateY(220px); } }
@keyframes mf-fall-far { from { transform: translateY(0); } to { transform: translateY(150px); } }
@keyframes mf-gust { from { background-position: 130% 0; } to { background-position: -130% 0; } }
@keyframes mf-flash { 0%, 87% { opacity: 0; } 88% { opacity: 0.85; } 89.2% { opacity: 0.12; } 90.4% { opacity: 1; } 94% { opacity: 0; } 100% { opacity: 0; } }
@keyframes mf-shimmer { 0%, 100% { transform: translateX(-3px) scaleX(0.85); } 50% { transform: translateX(3px) scaleX(1.12); } }
@keyframes mf-drift { from { transform: translateX(0); } to { transform: translateX(var(--mf-run, 600px)); } }
@keyframes mf-flicker { 0%, 100% { opacity: 1; } 40% { opacity: 0.82; } 55% { opacity: 0.95; } 70% { opacity: 0.86; } }
@media (prefers-reduced-motion: reduce) {
  .mf-rain-layer, .mf-gust, .mf-shimmer, .mf-drift, .mf-lantern-on { animation: none; }
  /* No lightning at all for anyone who has asked for less motion. */
  .mf-flash, .mf-bolt { animation: none; opacity: 0; }
}
`;

// ---------------------------------------------------------------------------
// The lane in flood
// ---------------------------------------------------------------------------

export default function MonsoonFloodedLane({
  scene, caption, filed, total, dryKey, splashKey, ending, allDry, held,
}: MonsoonLaneProps): React.ReactElement {
  const splashing = useMoment(splashKey, 2100);
  const dryNow = useMoment(dryKey, 1300);
  // Six street lights, coming on as the march's stretches are filed; all of them, and the home lamp, at the end.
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
      <style dangerouslySetInnerHTML={{ __html: LANE_CSS + FLOOD_CSS }} />
      <LaneDefs />
      <FloodDefs />
      <div className="ml-grade" />
      <div className="mf-night" />
      <div className="ml-warmth" style={{ opacity: 0.45 + lit * 0.08 }} />

      <StaticFlood L={PORTRAIT} />
      <StaticFlood L={LANDSCAPE} />
      <FloodWaterLayer />
      <MovingFlood L={PORTRAIT} lit={lit} justLit={justLit} open={ending} boatKey={dryKey} ending={ending} />
      <MovingFlood L={LANDSCAPE} lit={lit} justLit={justLit} open={ending} boatKey={dryKey} ending={ending} />

      <div className="mf-flash" />
      <div className="ml-rain" style={{ opacity: ending ? 0.55 : 1 }}>
        <div className="mf-rain-sheet">
          <div className="mf-rain-layer mf-far" />
          <div className="mf-rain-layer" />
        </div>
      </div>
      <div className="mf-gust" />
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

/** The flood band in both compositions, on its own layer between the painting and the moving pieces. */
function FloodWaterLayer() {
  return (
    <>
      {[PORTRAIT, LANDSCAPE].map(L => (
        <svg key={L.id} className={`ml-comp ml-${L.id === 'p' ? 'portrait' : 'landscape'}`} viewBox={`0 0 ${L.W} ${L.H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <FloodWater L={L} />
        </svg>
      ))}
    </>
  );
}

/** Rain rings on the flood, along the edges only. */
const RIPPLE_SPOTS = Array.from({ length: 12 }, (_, i) => {
  const r = rand(1300 + i);
  const left = i % 2 === 0 ? 1 + r() * 22 : 77 + r() * 22;
  return { left, delay: -r() * 1.6, dur: 1.0 + r() * 0.7 };
});
