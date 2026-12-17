'use client';

/**
 * shikara-open-lake.tsx — the open lake in the wind, painted round the player
 * for the Open Lake (Level 2). Above the video, below the boat and the
 * canvas; not mirrored; never interactive.
 *
 * The morning after the quiet canals: the sun is up over the Zabarwan hills,
 * and the wind has come down off the mountains onto the open water.
 *
 *   top    a clear, wind-swept sky, great cumulus racing over the snow of
 *          the Pir Panjal, light falling in rays through a gap in the clouds;
 *          Hari Parbat and its fort walls on the right, Char Chinari (the
 *          island of the four chinars) out on the water, choppy blue water
 *          flecked with whitecaps and the sun's glitter, far shikaras riding
 *          the chop; it fades into the camera picture above the player's head
 *   left   tall reeds and bulrushes bending in the wind, a weathered mooring
 *          pole with a red pennant streaming from it
 *   right  a great chinar leaning out over the water, its leaves fluttering
 *          (the scene sends a few of them blowing across the lake)
 *   end    the wind drops, and a rainbow stands over the spray
 *
 * The middle of the screen stays clear for the player. Two hand-set
 * compositions, one for a phone held upright and one for a wide screen. The
 * heavy painting is one static SVG; everything that moves lives in a second,
 * light SVG with the same view box laid exactly over it. Every keyframe is
 * prefixed `sko-` so nothing collides with the other Shikara layers.
 */
import React from 'react';
import { CHINAR } from '@/lib/shikara/shikara-palette';
import { CHINAR_LEAF, LANDSCAPE, PORTRAIT, hills, rand, ridge, useBackdropLayout, type BackdropLayout } from './shikara-backdrop';

/** Where the open lake's pieces sit, per composition. */
interface OpenLayout {
  L: BackdropLayout;
  sunX: number;
  sunY: number;
  /** Hari Parbat and its fort. */
  fortX: number;
  fortW: number;
  /** Char Chinari, out on the water. */
  isleX: number;
  isleW: number;
  /** The reeds and the mooring pole (left). */
  reeds: { x0: number; x1: number; baseY: number; topY: number };
  pole: { x: number; topY: number; baseY: number };
  /** The great chinar (right): where its trunk rises, and its crown. */
  chinar: { rootX: number; rootY: number; crownX: number; crownY: number; crownR: number };
}

const OPEN_PORTRAIT: OpenLayout = {
  L: PORTRAIT,
  sunX: 196, sunY: 96,
  fortX: 40, fortW: 100,
  isleX: 136, isleW: 70,
  reeds: { x0: -24, x1: 96, baseY: 690, topY: 300 },
  pole: { x: 30, topY: 292, baseY: 720 },
  chinar: { rootX: 440, rootY: 760, crownX: 396, crownY: 262, crownR: 92 },
};

const OPEN_LANDSCAPE: OpenLayout = {
  L: LANDSCAPE,
  sunX: 470, sunY: 66,
  fortX: 960, fortW: 230,
  isleX: 392, isleW: 130,
  reeds: { x0: -30, x1: 250, baseY: 600, topY: 196 },
  pole: { x: 214, topY: 176, baseY: 640 },
  chinar: { rootX: 1330, rootY: 740, crownX: 1210, crownY: 206, crownR: 190 },
};

function openLayoutFor(L: BackdropLayout): OpenLayout {
  return L.id === 'l' ? OPEN_LANDSCAPE : OPEN_PORTRAIT;
}

// ---------------------------------------------------------------------------
// Clouds
// ---------------------------------------------------------------------------

interface Puff { x: number; y: number; r: number }

/** A cumulus: a flat-bottomed heap of puffs, bigger in the middle. */
function cumulus(cx: number, baseY: number, w: number, h: number, seed: number): Puff[] {
  const r = rand(seed);
  const out: Puff[] = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const hump = Math.sin(u * Math.PI);
    const rad = (h * 0.32) * (0.55 + hump * 0.75) * (0.85 + r() * 0.3);
    out.push({ x: cx - w / 2 + w * u + (r() - 0.5) * w * 0.05, y: baseY - rad * 0.55 - hump * h * 0.28, r: rad });
  }
  for (let i = 0; i < 4; i++) {
    const u = 0.25 + r() * 0.5;
    out.push({ x: cx - w / 2 + w * u, y: baseY - h * (0.62 + r() * 0.18), r: h * (0.2 + r() * 0.12) });
  }
  return out;
}

function Cloud({ puffs, id, shade = 1 }: { puffs: Puff[]; id: string; shade?: number }) {
  return (
    <g>
      {/* The grey, flat underside, then the sunlit tops. */}
      {puffs.map((p, i) => <circle key={`s${i}`} cx={p.x + p.r * 0.08} cy={p.y + p.r * 0.14} r={p.r} fill={`url(#${id}-cloudshade)`} opacity={0.9 * shade} />)}
      {puffs.map((p, i) => <circle key={`l${i}`} cx={p.x} cy={p.y} r={p.r * 0.94} fill={`url(#${id}-cloud)`} />)}
    </g>
  );
}

// ---------------------------------------------------------------------------
// The sky band
// ---------------------------------------------------------------------------

function SkyBand({ O, id }: { O: OpenLayout; id: string }) {
  const L = O.L;
  const { W, horizonY: hz, k } = L;
  const far = ridge(-20, W + 20, hz - 8, hz - 86 * (L.id === 'l' ? 1.05 : 1), L.id === 'l' ? 8 : 4, 12 * k, 11);
  const mid = hills(-20, W + 20, hz - 2, hz - 44, L.id === 'l' ? 6 : 3, 17);
  // Hari Parbat: a rounded hill and the fort walls along its crest.
  const fx = O.fortX;
  const fw = O.fortW;
  const fTop = hz - 52 * (L.id === 'l' ? 1.15 : 1);
  const hill = `M${fx - fw} ${hz} C${fx - fw * 0.55} ${hz - 8 * k}, ${fx - fw * 0.35} ${fTop}, ${fx} ${fTop} C${fx + fw * 0.35} ${fTop}, ${fx + fw * 0.6} ${hz - 10 * k}, ${fx + fw} ${hz} Z`;
  const wallY = fTop + 2 * k;
  const merlons = Array.from({ length: L.id === 'l' ? 22 : 12 }, (_, j) => fx - fw * 0.36 + j * ((fw * 0.72) / (L.id === 'l' ? 21 : 11)));
  // Char Chinari: the island of the four chinars.
  const ix = O.isleX;
  const iw = O.isleW;
  const trees = [-0.36, -0.12, 0.12, 0.36].map((u, j) => {
    const rr = rand(70 + j);
    return { x: ix + u * iw, h: (18 + rr() * 6) * k, r: (8 + rr() * 2.5) * k, seed: 80 + j };
  });
  // The far shore: poplars and willows, small with distance.
  const r2 = rand(46);
  const shore: React.ReactNode[] = [];
  let x = -10;
  let i = 0;
  while (x < W + 10) {
    if (r2() < 0.5) {
      const h = (8 + r2() * 10) * k;
      shore.push(<ellipse key={`p${i}`} cx={x} cy={hz - h / 2 + 1} rx={1.4 * k} ry={h / 2} fill="#4A6E77" />);
      x += (4 + r2() * 6) * k;
    } else {
      const rr = (4 + r2() * 5) * k;
      shore.push(<ellipse key={`c${i}`} cx={x} cy={hz - rr * 0.55} rx={rr} ry={rr * 0.6} fill="#557A80" />);
      x += rr * 1.5;
    }
    i++;
  }
  const clouds = L.id === 'l'
    ? [cumulus(W * 0.14, hz - 70, 300, 110, 5), cumulus(W * 0.62, hz - 92, 360, 130, 9), cumulus(W * 0.93, hz - 60, 240, 90, 13)]
    : [cumulus(W * 0.08, hz - 96, 150, 72, 5), cumulus(W * 0.8, hz - 92, 190, 96, 9)];
  const r3 = rand(808);
  const caps = Array.from({ length: L.id === 'l' ? 70 : 34 }, () => {
    const y = hz + 4 + Math.pow(r3(), 0.8) * (L.fadeTo - hz);
    const depth = (y - hz) / Math.max(1, L.fadeTo - hz);
    return { x: r3() * W, y, w: (3 + r3() * 7) * k * (0.5 + depth), o: 0.35 + r3() * 0.45 };
  });
  return (
    <g>
      <rect x={-20} y={-20} width={W + 40} height={L.fadeTo + 40} fill={`url(#${id}-sky)`} />
      {/* High, wind-combed cirrus. */}
      {[0.12, 0.28, 0.4].map((f, j) => (
        <path key={j} d={`M${-20} ${hz * f + 6} C ${W * 0.3} ${hz * f - 8}, ${W * 0.6} ${hz * f + 14}, ${W + 20} ${hz * f - 2}`}
          stroke="#FFFFFF" strokeOpacity={0.22 - j * 0.04} strokeWidth={(5 - j) * k} fill="none" strokeLinecap="round" />
      ))}
      <circle cx={O.sunX} cy={O.sunY} r={W * 0.5} fill={`url(#${id}-sunglow)`} />
      {/* The snow range, sharp in the clear wind. */}
      <path d={far.d} fill={`url(#${id}-far)`} />
      {far.tops.map((p, j) => (
        <path key={j} d={`M${p.x - 11 * k} ${p.y + 11 * k} L${p.x} ${p.y} L${p.x + 9 * k} ${p.y + 9 * k} L${p.x + 4 * k} ${p.y + 7 * k} L${p.x + 1 * k} ${p.y + 11 * k} L${p.x - 4 * k} ${p.y + 7 * k} Z`}
          fill="#FFFFFF" opacity={0.92} />
      ))}
      <path d={far.d} fill={`url(#${id}-haze)`} />
      {/* The cumulus, lit from the sun's side. */}
      {clouds.map((c, j) => <Cloud key={j} puffs={c} id={id} shade={j === 1 ? 1 : 0.8} />)}
      {/* The Zabarwan hills, green in the morning. */}
      <path d={mid} fill={`url(#${id}-mid)`} />
      {/* Hari Parbat and its fort. */}
      <path d={hill} fill={`url(#${id}-fort-hill)`} />
      <g>
        <rect x={fx - fw * 0.37} y={wallY} width={fw * 0.74} height={5 * k} fill="#B9A27E" />
        <rect x={fx - fw * 0.37} y={wallY + 3.5 * k} width={fw * 0.74} height={1.6 * k} fill="#7E6A4E" />
        {merlons.map((mx, j) => <rect key={j} x={mx - 0.9 * k} y={wallY - 1.6 * k} width={1.8 * k} height={1.8 * k} fill="#B9A27E" />)}
        {[-0.37, 0.37].map(u => (
          <g key={u}>
            <rect x={fx + u * fw - 3.2 * k} y={wallY - 5 * k} width={6.4 * k} height={10 * k} fill="#C7B08A" />
            <rect x={fx + u * fw - 3.2 * k} y={wallY - 5 * k} width={2.2 * k} height={10 * k} fill="#9C8664" />
          </g>
        ))}
        <rect x={fx - 6 * k} y={wallY - 7 * k} width={12 * k} height={8 * k} fill="#CDB892" />
        <path d={`M${fx - 4 * k} ${wallY - 7 * k} C ${fx - 4 * k} ${wallY - 12 * k}, ${fx + 4 * k} ${wallY - 12 * k}, ${fx + 4 * k} ${wallY - 7 * k} Z`} fill="#E1CFA6" />
        <rect x={fx - 1.4 * k} y={wallY - 3 * k} width={2.8 * k} height={4 * k} rx={1.4 * k} fill="#5E4C36" />
      </g>
      {/* The far shore. */}
      <g>{shore}</g>
      <rect x={-20} y={hz - 1.2} width={W + 40} height={2.6} fill="#3E5E66" />
      {/* The far water: open, blue, combed by the wind. */}
      <rect x={-20} y={hz + 1} width={W + 40} height={L.fadeTo - hz + 30} fill={`url(#${id}-farwater)`} />
      {Array.from({ length: L.id === 'l' ? 9 : 5 }, (_, j) => {
        const rr = rand(300 + j);
        const y = hz + 8 + rr() * (L.fadeFrom - hz + 30);
        return <ellipse key={j} cx={rr() * W} cy={y} rx={(60 + rr() * 90) * k} ry={(1.6 + rr() * 2) * k} fill="#D6EEF6" opacity={0.18 + rr() * 0.12} />;
      })}
      {/* Char Chinari: the island's bank, its stone edge, the four chinars, and their broken reflection. */}
      <g>
        <g opacity={0.3} transform={`translate(0 ${2 * hz + 6}) scale(1 -0.5)`}>
          {trees.map((t, j) => <circle key={j} cx={t.x} cy={hz - t.h} r={t.r} fill="#2F5A3A" />)}
        </g>
        <ellipse cx={ix} cy={hz + 3.5 * k} rx={iw * 0.6} ry={3.4 * k} fill="#4F5B3A" />
        <rect x={ix - iw * 0.55} y={hz + 3.4 * k} width={iw * 1.1} height={1.8 * k} fill="#A49A84" />
        {trees.map((t, j) => {
          const rr = rand(t.seed);
          const lobes = Array.from({ length: 6 }, () => ({ dx: (rr() - 0.5) * t.r * 1.4, dy: (rr() - 0.7) * t.r, rad: t.r * (0.55 + rr() * 0.35) }));
          return (
            <g key={j}>
              <path d={`M${t.x - 0.9 * k} ${hz + 3 * k} L${t.x - 0.6 * k} ${hz - t.h + t.r * 0.4} L${t.x + 0.6 * k} ${hz - t.h + t.r * 0.4} L${t.x + 0.9 * k} ${hz + 3 * k} Z`} fill="#3A2E24" />
              {lobes.map((lb, q) => <circle key={q} cx={t.x + lb.dx} cy={hz - t.h + lb.dy} r={lb.rad} fill={q % 3 === 0 ? '#3E6B3C' : '#2F5A33'} />)}
              {lobes.slice(0, 3).map((lb, q) => <circle key={`h${q}`} cx={t.x + lb.dx - lb.rad * 0.3} cy={hz - t.h + lb.dy - lb.rad * 0.3} r={lb.rad * 0.5} fill="#7FA453" opacity={0.75} />)}
            </g>
          );
        })}
      </g>
      {/* Whitecaps. */}
      {caps.map((c, j) => <path key={j} d={`M${c.x - c.w} ${c.y} Q ${c.x} ${c.y - c.w * 0.35} ${c.x + c.w} ${c.y}`} stroke="#FFFFFF" strokeOpacity={c.o} strokeWidth={0.9 * k} fill="none" strokeLinecap="round" />)}
    </g>
  );
}

// ---------------------------------------------------------------------------
// The reeds and the pole (left), the chinar (right)
// ---------------------------------------------------------------------------

/** Reed blades and bulrush heads: each a tapering curve leaning with the wind (toward the screen's left). */
function reedBlades(O: OpenLayout, seed: number, n: number): { d: string; c: string; head: { x: number; y: number; a: number } | null }[] {
  const { x0, x1, baseY, topY } = O.reeds;
  const k = O.L.k;
  const r = rand(seed);
  return Array.from({ length: n }, () => {
    const bx = x0 + (x1 - x0) * Math.pow(r(), 0.85);
    const h = (baseY - topY) * (0.45 + r() * 0.55);
    const lean = (12 + r() * 26) * k;
    const w = (1.8 + r() * 2.2) * k;
    const tx = bx - lean;
    const ty = baseY - h;
    const d = `M${bx - w} ${baseY} C ${bx - w * 0.6} ${baseY - h * 0.45}, ${bx - lean * 0.35} ${baseY - h * 0.8}, ${tx} ${ty}
               C ${bx - lean * 0.3 + w * 0.5} ${baseY - h * 0.78}, ${bx + w * 0.4} ${baseY - h * 0.42}, ${bx + w} ${baseY} Z`;
    const c = r() < 0.3 ? '#9FB65A' : r() < 0.65 ? '#6E8F3E' : '#4D6B2E';
    const head = r() < 0.28 ? { x: bx - lean * 0.62, y: baseY - h * 0.86, a: -14 - r() * 12 } : null;
    return { d, c, head };
  });
}

function ReedsStatic({ O, id }: { O: OpenLayout; id: string }) {
  const k = O.L.k;
  const { x0, x1, baseY } = O.reeds;
  const back = React.useMemo(() => reedBlades(O, 41, O.L.id === 'l' ? 26 : 16), [O]);
  return (
    <g>
      {/* The water at their feet, darker in their shade. */}
      <ellipse cx={(x0 + x1) / 2} cy={baseY + 8 * k} rx={(x1 - x0) * 0.75} ry={18 * k} fill="#173E4C" opacity={0.45} />
      {back.map((b, j) => <path key={j} d={b.d} fill={b.c} opacity={0.75} />)}
      {/* The mooring pole, old and weathered, rope wound round it. */}
      <rect x={O.pole.x - 3.4 * k} y={O.pole.topY} width={6.8 * k} height={O.pole.baseY - O.pole.topY} fill={`url(#${id}-pole)`} />
      <ellipse cx={O.pole.x} cy={O.pole.topY} rx={3.4 * k} ry={1.4 * k} fill="#8A7458" />
      {[0.42, 0.46, 0.5].map(v => (
        <path key={v} d={`M${O.pole.x - 3.6 * k} ${O.pole.topY + (O.pole.baseY - O.pole.topY) * v} l ${7.2 * k} ${2.2 * k}`} stroke="#C9A86A" strokeWidth={1.4 * k} />
      ))}
    </g>
  );
}

function ChinarStatic({ O, id }: { O: OpenLayout; id: string }) {
  const k = O.L.k;
  const { rootX, rootY, crownX, crownY, crownR } = O.chinar;
  return (
    <g>
      {/* The trunk, leaning out over the water, its pale chinar bark peeling in patches. */}
      <path d={`M${rootX + 30 * k} ${rootY}
               C ${rootX - 10 * k} ${rootY - 160 * k}, ${crownX + 40 * k} ${crownY + crownR * 1.6}, ${crownX + 4 * k} ${crownY + crownR * 0.4}
               L ${crownX + 22 * k} ${crownY + crownR * 0.36}
               C ${crownX + 60 * k} ${crownY + crownR * 1.5}, ${rootX + 28 * k} ${rootY - 150 * k}, ${rootX + 70 * k} ${rootY} Z`}
        fill={`url(#${id}-bark)`} />
      {[0.3, 0.55, 0.75].map((v, j) => (
        <ellipse key={j} cx={rootX + 30 * k - v * (rootX - crownX) * 0.8} cy={rootY - v * (rootY - crownY) * 0.85} rx={6 * k} ry={10 * k} fill="#C9BBA0" opacity={0.35} />
      ))}
      <path d={`M${crownX + 14 * k} ${crownY + crownR * 0.6} C ${crownX - 20 * k} ${crownY + crownR * 0.3}, ${crownX - crownR * 0.6} ${crownY + crownR * 0.2}, ${crownX - crownR * 0.95} ${crownY + crownR * 0.32}`}
        stroke="#3A2C22" strokeWidth={5 * k} fill="none" strokeLinecap="round" />
      <circle cx={crownX} cy={crownY} r={crownR * 1.05} fill={`url(#${id}-crownshade)`} />
    </g>
  );
}

/** The chinar's leaves, in clumps that flutter (for the light layer). */
function chinarLeaves(O: OpenLayout, seed: number, n: number): { x: number; y: number; s: number; rot: number; c: string }[] {
  const { crownX, crownY, crownR } = O.chinar;
  const k = O.L.k;
  const r = rand(seed);
  return Array.from({ length: n }, () => {
    const a = Math.PI * (0.5 + r() * 1.25);
    const d = crownR * Math.sqrt(r()) * 1.05;
    const tone = r();
    return {
      x: crownX + Math.cos(a) * d,
      y: crownY + Math.sin(a) * d * 0.85,
      s: (1.2 + r() * 1.1) * k,
      rot: -40 + r() * 120,
      c: tone < 0.12 ? '#D98A2B' : tone < 0.2 ? '#B9532A' : tone < 0.45 ? '#6E9A44' : tone < 0.75 ? CHINAR : '#2F5A2E',
    };
  });
}

// ---------------------------------------------------------------------------
// Definitions
// ---------------------------------------------------------------------------

function Defs({ L, id }: { L: BackdropLayout; id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2C6BA6" />
        <stop offset="0.38" stopColor="#5D9DD0" />
        <stop offset="0.66" stopColor="#A9D2EC" />
        <stop offset="0.84" stopColor="#E4F0F2" />
        <stop offset="1" stopColor="#F8E7C6" />
      </linearGradient>
      <radialGradient id={`${id}-sunglow`} cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#FFFBEA" stopOpacity={0.95} />
        <stop offset="0.12" stopColor="#FFF0C2" stopOpacity={0.6} />
        <stop offset="0.45" stopColor="#FFE6B0" stopOpacity={0.16} />
        <stop offset="1" stopColor="#FFE6B0" stopOpacity={0} />
      </radialGradient>
      <radialGradient id={`${id}-cloud`} cx="0.42" cy="0.32" r="0.7">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset="0.6" stopColor="#F6F8FB" />
        <stop offset="1" stopColor="#DCE5EF" />
      </radialGradient>
      <radialGradient id={`${id}-cloudshade`} cx="0.5" cy="0.6" r="0.6">
        <stop offset="0" stopColor="#A9B6CB" />
        <stop offset="1" stopColor="#8E9CB4" />
      </radialGradient>
      <linearGradient id={`${id}-far`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#C4D3E4" />
        <stop offset="1" stopColor="#8DA6C2" />
      </linearGradient>
      <linearGradient id={`${id}-haze`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0.45" stopColor="#E8F2F6" stopOpacity={0} />
        <stop offset="1" stopColor="#E8F2F6" stopOpacity={0.6} />
      </linearGradient>
      <linearGradient id={`${id}-mid`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5E8A7E" />
        <stop offset="1" stopColor="#3F6A63" />
      </linearGradient>
      <linearGradient id={`${id}-fort-hill`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#7C9A74" />
        <stop offset="0.55" stopColor="#5C7E62" />
        <stop offset="1" stopColor="#456556" />
      </linearGradient>
      <linearGradient id={`${id}-farwater`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#A8CFE0" />
        <stop offset="0.3" stopColor="#6FA6C4" />
        <stop offset="1" stopColor="#2F6688" />
      </linearGradient>
      <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2={L.H} gradientUnits="userSpaceOnUse">
        <stop offset={L.fadeFrom / L.H} stopColor="#FFFFFF" stopOpacity={1} />
        <stop offset={L.fadeTo / L.H} stopColor="#FFFFFF" stopOpacity={0} />
      </linearGradient>
      <mask id={`${id}-bandmask`} maskUnits="userSpaceOnUse" x={-20} y={-20} width={L.W + 40} height={L.H + 40}>
        <rect x={-20} y={-20} width={L.W + 40} height={L.H + 40} fill={`url(#${id}-fade)`} />
      </mask>
      <linearGradient id={`${id}-pole`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#3A2A1C" />
        <stop offset="0.45" stopColor="#8A6E4E" />
        <stop offset="1" stopColor="#3A2A1C" />
      </linearGradient>
      <linearGradient id={`${id}-bark`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#4A3C30" />
        <stop offset="0.4" stopColor="#8E7C66" />
        <stop offset="0.7" stopColor="#6A5848" />
        <stop offset="1" stopColor="#3A2E24" />
      </linearGradient>
      <radialGradient id={`${id}-crownshade`} cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#1E3A22" stopOpacity={0.85} />
        <stop offset="0.7" stopColor="#24432A" stopOpacity={0.6} />
        <stop offset="1" stopColor="#24432A" stopOpacity={0} />
      </radialGradient>
    </defs>
  );
}

// ---------------------------------------------------------------------------
// The two layers
// ---------------------------------------------------------------------------

const OPEN_CSS = `
.sko-bd { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
@keyframes sko-cloud { 0%, 100% { transform: translateX(2.5%); } 50% { transform: translateX(-2.5%); } }
@keyframes sko-rays { 0%, 100% { opacity: 0.55; } 50% { opacity: 0.9; } }
@keyframes sko-reed { 0%, 100% { transform: skewX(0deg); } 40% { transform: skewX(5deg); } 70% { transform: skewX(1.5deg); } }
@keyframes sko-pennant { 0%, 100% { transform: skewY(-6deg) scaleX(1); } 25% { transform: skewY(4deg) scaleX(0.94); } 50% { transform: skewY(-3deg) scaleX(1.03); } 75% { transform: skewY(6deg) scaleX(0.96); } }
@keyframes sko-leaves { 0%, 100% { transform: rotate(0deg); } 30% { transform: rotate(-2.2deg); } 60% { transform: rotate(1.4deg); } }
@keyframes sko-glint { 0%, 100% { opacity: 0.1; } 50% { opacity: 0.95; } }
@keyframes sko-cap { 0%, 100% { opacity: 0; } 30%, 55% { opacity: 0.9; } }
@keyframes sko-ride { 0%, 100% { transform: translateY(0) rotate(0deg); } 50% { transform: translateY(1.6px) rotate(-1.4deg); } }
@keyframes sko-fly { 0% { transform: translate(108%, 0); } 100% { transform: translate(-14%, -26px); } }
@keyframes sko-flap { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(-0.5); } }
@keyframes sko-bow { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: scale(1); } }
.sko-cloud-a { animation: sko-cloud 30s ease-in-out infinite; }
.sko-cloud-b { animation: sko-cloud 42s ease-in-out -12s infinite reverse; }
.sko-rays { animation: sko-rays 7s ease-in-out infinite; }
.sko-reed-a { transform-box: fill-box; transform-origin: 50% 100%; animation: sko-reed 3.4s ease-in-out infinite; }
.sko-reed-b { transform-box: fill-box; transform-origin: 50% 100%; animation: sko-reed 2.7s ease-in-out -1.1s infinite; }
.sko-pennant { transform-box: fill-box; transform-origin: 100% 50%; animation: sko-pennant 1.1s ease-in-out infinite; }
.sko-leaves-a { transform-box: fill-box; transform-origin: 80% 70%; animation: sko-leaves 2.6s ease-in-out infinite; }
.sko-leaves-b { transform-box: fill-box; transform-origin: 80% 70%; animation: sko-leaves 3.3s ease-in-out -1.4s infinite reverse; }
.sko-glint { animation: sko-glint 1.9s ease-in-out infinite; }
.sko-cap { animation: sko-cap 2.4s ease-in-out infinite; }
.sko-ride { transform-box: fill-box; transform-origin: 50% 100%; animation: sko-ride 2.2s ease-in-out infinite; }
.sko-flock { animation: sko-fly 34s linear infinite; }
.sko-wing { transform-box: fill-box; transform-origin: 50% 50%; animation: sko-flap 0.7s ease-in-out infinite; }
.sko-bow { transform-box: view-box; transform-origin: 50% 30%; animation: sko-bow 3.6s cubic-bezier(.2,.7,.2,1) 1 both; }
@media (prefers-reduced-motion: reduce) {
  .sko-cloud-a, .sko-cloud-b, .sko-rays, .sko-reed-a, .sko-reed-b, .sko-pennant, .sko-leaves-a, .sko-leaves-b,
  .sko-glint, .sko-cap, .sko-ride, .sko-flock, .sko-wing, .sko-bow { animation: none; }
}
`;

/** The heavy, still painting. Memoised: it never changes after the first render. */
const StaticOpenLake = React.memo(function StaticOpenLake({ O }: { O: OpenLayout }) {
  const L = O.L;
  const id = `skol-${L.id}`;
  return (
    <svg className="sko-bd" viewBox={`0 0 ${L.W} ${L.H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <Defs L={L} id={id} />
      <g mask={`url(#${id}-bandmask)`}>
        <SkyBand O={O} id={id} />
      </g>
      <ReedsStatic O={O} id={id} />
      <ChinarStatic O={O} id={id} />
    </svg>
  );
});

/** Everything that moves: clouds, the sun's rays, glitter, whitecaps, far boats, geese, reeds, pennant, leaves; the rainbow at the end. */
function MovingOpenLake({ O, ending }: { O: OpenLayout; ending: boolean }) {
  const L = O.L;
  const id = `skom-${L.id}`;
  const k = L.k;
  const hz = L.horizonY;
  const front = React.useMemo(() => reedBlades(O, 97, L.id === 'l' ? 30 : 18), [O, L.id]);
  const half = Math.ceil(front.length / 2);
  const leaves = React.useMemo(() => chinarLeaves(O, 61, L.id === 'l' ? 70 : 44), [O, L.id]);
  const lh = Math.ceil(leaves.length / 2);
  const glints = React.useMemo(() => {
    const r = rand(909);
    return Array.from({ length: L.id === 'l' ? 16 : 9 }, () => ({
      x: O.sunX + (r() - 0.5) * L.W * 0.26, y: hz + 6 + r() * (L.fadeFrom - hz + 20), r: (0.7 + r() * 1.1) * k, d: -r() * 2,
    }));
  }, [O.sunX, L.W, L.fadeFrom, hz, k, L.id]);
  const caps = React.useMemo(() => {
    const r = rand(717);
    return Array.from({ length: L.id === 'l' ? 18 : 10 }, () => ({ x: r() * L.W, y: hz + 10 + r() * (L.fadeFrom - hz + 30), w: (5 + r() * 8) * k, d: -r() * 2.4 }));
  }, [L.W, L.fadeFrom, hz, k, L.id]);
  const boats = L.id === 'l' ? [0.2, 0.44, 0.84] : [0.3, 0.88];
  const { pole } = O;
  // The pennant streams from the pole's top toward the screen's left, with the wind.
  const pw = 40 * k;
  const ph = 13 * k;
  return (
    <svg className="sko-bd" viewBox={`0 0 ${L.W} ${L.H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-ray`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF6DA" stopOpacity={0.5} />
          <stop offset="1" stopColor="#FFF6DA" stopOpacity={0} />
        </linearGradient>
        <radialGradient id={`${id}-sun`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.5" stopColor="#FFF4CC" />
          <stop offset="1" stopColor="#FFE08A" stopOpacity={0} />
        </radialGradient>
        <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2={L.H} gradientUnits="userSpaceOnUse">
          <stop offset={L.fadeFrom / L.H} stopColor="#FFFFFF" stopOpacity={1} />
          <stop offset={L.fadeTo / L.H} stopColor="#FFFFFF" stopOpacity={0} />
        </linearGradient>
        <mask id={`${id}-bandmask`} maskUnits="userSpaceOnUse" x={-20} y={-20} width={L.W + 40} height={L.H + 40}>
          <rect x={-20} y={-20} width={L.W + 40} height={L.H + 40} fill={`url(#${id}-fade)`} />
        </mask>
        <linearGradient id={`${id}-pennant`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8E1424" />
          <stop offset="0.6" stopColor="#C8283A" />
          <stop offset="1" stopColor="#A11B2C" />
        </linearGradient>
      </defs>
      <g mask={`url(#${id}-bandmask)`}>
        {/* The sun, and light falling in rays through the gap in the clouds. */}
        <circle cx={O.sunX} cy={O.sunY} r={(ending ? 20 : 15) * k} fill={`url(#${id}-sun)`} />
        <g className="sko-rays">
          {[-0.5, -0.22, 0.05, 0.3, 0.58].map((a, j) => {
            const len = (hz - O.sunY) + (L.fadeTo - hz) * 0.9;
            const spread = (16 + j * 3) * k;
            const ang = a * 0.55;
            const ex = O.sunX + Math.sin(ang) * len;
            const ey = O.sunY + Math.cos(ang) * len;
            return <path key={j} d={`M${O.sunX} ${O.sunY} L${ex - spread} ${ey} L${ex + spread} ${ey} Z`} fill={`url(#${id}-ray)`} opacity={0.35 + (j % 2) * 0.15} />;
          })}
        </g>
        {/* Glitter on the water under the sun, whitecaps breaking and fading. */}
        {glints.map((g, j) => <circle key={j} className="sko-glint" style={{ animationDelay: `${g.d}s` }} cx={g.x} cy={g.y} r={g.r} fill="#FFFBEA" />)}
        {caps.map((c, j) => (
          <path key={j} className="sko-cap" style={{ animationDelay: `${c.d}s` }} d={`M${c.x - c.w} ${c.y} Q ${c.x} ${c.y - c.w * 0.4} ${c.x + c.w} ${c.y}`}
            stroke="#FFFFFF" strokeWidth={1.1 * k} fill="none" strokeLinecap="round" />
        ))}
        {/* Far shikaras riding the chop. */}
        {boats.map((u, j) => (
          <g key={j} className="sko-ride" style={{ animationDelay: `${-j * 0.7}s` }}>
            <g transform={`translate(${L.W * u} ${hz + (10 + j * 6) * k}) scale(${k * (0.85 + j * 0.1)})`}>
              <path d="M-13 0 C -7 3, 7 3, 14 -2 L 13 0.6 C 7 4.6, -7 4.6, -12.6 1.4 Z" fill="#3A2416" />
              <rect x={-6} y={-7} width={10} height={1.4} fill="#B62A3A" />
              <path d="M-5.6 -5.6 L -5.6 0.6 M 3.6 -5.6 L 3.6 0.8" stroke="#5A3A22" strokeWidth={0.8} />
              <circle cx={8} cy={-2.4} r={1.5} fill="#E6D2B4" />
              <path d="M8 -1 L 10 3.6" stroke="#5A3A22" strokeWidth={0.7} />
            </g>
          </g>
        ))}
        {/* The clouds, drifting on the wind. */}
        <g className="sko-cloud-a">
          <ellipse cx={L.W * 0.4} cy={hz - 36 * k} rx={L.W * 0.18} ry={6 * k} fill="#FFFFFF" opacity={0.55} />
        </g>
        <g className="sko-cloud-b">
          <ellipse cx={L.W * 0.7} cy={hz - 22 * k} rx={L.W * 0.14} ry={4.4 * k} fill="#FFFFFF" opacity={0.5} />
        </g>
      </g>
      {/* Geese flying across the wind, a loose line. */}
      <g className="sko-flock">
        {[0, 1, 2, 3, 4].map(j => (
          <g key={j} transform={`translate(${j * 9 * k} ${hz - (58 + Math.abs(j - 2) * 5) * k})`}>
            <g className="sko-wing" style={{ animationDelay: `${-j * 0.17}s` }}>
              <path d={`M${-5 * k} 0 Q ${-2.5 * k} ${-2.6 * k} 0 0 Q ${2.5 * k} ${-2.6 * k} ${5 * k} 0`} stroke="#3A4A5E" strokeWidth={1.1 * k} fill="none" strokeLinecap="round" />
            </g>
          </g>
        ))}
      </g>
      {/* The rainbow standing over the spray, as the wind drops. */}
      {ending && (
        <g className="sko-bow" style={{ mixBlendMode: 'screen' }}>
          {['#FF5C5C', '#FF9A3C', '#FFE55C', '#7EE07A', '#5CB8FF', '#7C7CFF', '#B57CFF'].map((c, j) => {
            const rad = L.W * (L.id === 'l' ? 0.42 : 0.62) - j * 4.2 * k;
            const cx = L.W * 0.56;
            const cy = L.fadeTo + 40 * k;
            return <path key={c} d={`M${cx - rad} ${cy} A ${rad} ${rad * 0.78} 0 0 1 ${cx + rad} ${cy}`} stroke={c} strokeWidth={4.4 * k} strokeOpacity={0.34} fill="none" />;
          })}
        </g>
      )}
      {/* The reeds in front, bending in the wind; bulrush heads among them. */}
      <g className="sko-reed-a">
        {front.slice(0, half).map((b, j) => (
          <g key={j}>
            <path d={b.d} fill={b.c} />
            {b.head && <rect x={b.head.x - 2.2 * k} y={b.head.y - 9 * k} width={4.4 * k} height={18 * k} rx={2.2 * k} fill="#6A4424" transform={`rotate(${b.head.a} ${b.head.x} ${b.head.y})`} />}
          </g>
        ))}
      </g>
      <g className="sko-reed-b">
        {front.slice(half).map((b, j) => (
          <g key={j}>
            <path d={b.d} fill={b.c} />
            {b.head && <rect x={b.head.x - 2.2 * k} y={b.head.y - 9 * k} width={4.4 * k} height={18 * k} rx={2.2 * k} fill="#5A3A1E" transform={`rotate(${b.head.a} ${b.head.x} ${b.head.y})`} />}
          </g>
        ))}
      </g>
      {/* The pennant on the mooring pole, streaming and snapping. */}
      <g className="sko-pennant">
        <path d={`M${pole.x} ${pole.topY + 3 * k} C ${pole.x - pw * 0.35} ${pole.topY - 1 * k}, ${pole.x - pw * 0.7} ${pole.topY + 6 * k}, ${pole.x - pw} ${pole.topY + ph * 0.45}
                 C ${pole.x - pw * 0.7} ${pole.topY + ph * 0.75}, ${pole.x - pw * 0.35} ${pole.topY + ph + 2 * k}, ${pole.x} ${pole.topY + ph} Z`}
          fill={`url(#${id}-pennant)`} />
        <path d={`M${pole.x} ${pole.topY + ph * 0.5} C ${pole.x - pw * 0.4} ${pole.topY + ph * 0.42}, ${pole.x - pw * 0.7} ${pole.topY + ph * 0.6}, ${pole.x - pw * 0.92} ${pole.topY + ph * 0.48}`}
          stroke="#F0C25A" strokeWidth={1.1 * k} fill="none" opacity={0.85} />
      </g>
      {/* The chinar's leaves, fluttering. */}
      <g className="sko-leaves-a">
        {leaves.slice(0, lh).map((lf, j) => (
          <g key={j} transform={`translate(${lf.x} ${lf.y}) rotate(${lf.rot}) scale(${lf.s})`}>
            <path d={CHINAR_LEAF} fill={lf.c} />
            <path d="M0 9 L 0 -7 M 0 2 L 6 -6 M 0 2 L -6 -6" stroke="#1E3A1E" strokeWidth={0.5} opacity={0.45} />
          </g>
        ))}
      </g>
      <g className="sko-leaves-b">
        {leaves.slice(lh).map((lf, j) => (
          <g key={j} transform={`translate(${lf.x} ${lf.y}) rotate(${lf.rot}) scale(${lf.s})`}>
            <path d={CHINAR_LEAF} fill={lf.c} />
          </g>
        ))}
      </g>
    </svg>
  );
}

export interface ShikaraOpenLakeProps {
  ending: boolean;
}

export function ShikaraOpenLake({ ending }: ShikaraOpenLakeProps) {
  const L = useBackdropLayout();
  const O = openLayoutFor(L);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: OPEN_CSS }} />
      <StaticOpenLake O={O} />
      <MovingOpenLake O={O} ending={ending} />
    </>
  );
}
