'use client';

/**
 * shikara-backdrop.tsx — Dal Lake at first light, painted round the player
 * like the wings and backdrop of a stage. Above the video, below the boat and
 * the canvas; not mirrored; never interactive.
 *
 *   top    the sky before sunrise, indigo into rose and apricot; the snow-dusted
 *          Pir Panjal far off and the Zabarwan hills nearer, the old temple
 *          on Shankaracharya hill; the far shore's poplars and the long row of
 *          houseboats with their lamps still lit; the glassy far water holding
 *          the hills' reflection; ribbons of mist; it fades into the camera
 *          picture above the player's head
 *   left   a carved deodar houseboat: its fretwork verandah, lattice windows
 *          glowing, a papier-mâché lantern, geraniums on the rail, its painted
 *          name board
 *   right  a weeping willow leaning out over a wooden ghat, its fronds
 *          stirring; a lamp on a post; a chinar's leaves at the corner
 *
 * The middle of the screen stays clear for the player. Two hand-set
 * compositions, one for a phone held upright and one for a wide screen. The
 * heavy painting is one static SVG; everything that moves lives in a second,
 * light SVG with the same view box laid exactly over it.
 */
import React, { useEffect, useState } from 'react';
import {
  CHINAR, DAWN_APRICOT, DAWN_GOLD, DAWN_INDIGO, DAWN_ROSE, DAWN_VIOLET, HILL_FAR, HILL_MID, HILL_NEAR, LAKE_GLINT, WILLOW,
} from '@/lib/shikara/shikara-palette';

export function rand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface BackdropLayout {
  id: 'p' | 'l';
  W: number;
  H: number;
  /** The far shore's line. */
  horizonY: number;
  /** The band fades into the camera picture between these. */
  fadeFrom: number;
  fadeTo: number;
  sunX: number;
  /** The houseboat (left) and the willow (right). */
  hb: { x0: number; x1: number; roofY: number; deckY: number };
  willow: { x0: number; x1: number; baseY: number };
  /** Detail scale. */
  k: number;
}

export const PORTRAIT: BackdropLayout = {
  id: 'p', W: 400, H: 860, horizonY: 170, fadeFrom: 186, fadeTo: 262, sunX: 290,
  hb: { x0: -34, x1: 82, roofY: 262, deckY: 560 },
  willow: { x0: 316, x1: 410, baseY: 640 },
  k: 1,
};

export const LANDSCAPE: BackdropLayout = {
  id: 'l', W: 1280, H: 720, horizonY: 148, fadeFrom: 168, fadeTo: 238, sunX: 880,
  hb: { x0: -30, x1: 262, roofY: 196, deckY: 470 },
  willow: { x0: 1012, x1: 1300, baseY: 560 },
  k: 1.7,
};

/** The layout for a screen's shape. */
export function useBackdropLayout(): BackdropLayout {
  const [layout, setLayout] = useState<BackdropLayout>(PORTRAIT);
  useEffect(() => {
    const pick = () => setLayout(window.innerWidth > window.innerHeight * 1.05 ? LANDSCAPE : PORTRAIT);
    pick();
    window.addEventListener('resize', pick);
    return () => window.removeEventListener('resize', pick);
  }, []);
  return layout;
}

// ---------------------------------------------------------------------------
// Path helpers
// ---------------------------------------------------------------------------

/** A mountain range: a jagged ridge across [x0, x1] with peaks, closed down to `base`. */
export function ridge(x0: number, x1: number, base: number, top: number, peaks: number, jag: number, seed: number): { d: string; tops: { x: number; y: number }[] } {
  const r = rand(seed);
  const pts: { x: number; y: number }[] = [];
  const n = peaks * 6;
  const tops: { x: number; y: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = x0 + (x1 - x0) * u;
    const wave = Math.sin(u * Math.PI * peaks + seed) * 0.5 + 0.5;
    const y = top + (base - top) * (0.15 + 0.6 * (1 - wave)) + (r() - 0.5) * jag;
    pts.push({ x, y });
  }
  for (let i = 1; i < pts.length - 1; i++) {
    if (pts[i].y < pts[i - 1].y && pts[i].y < pts[i + 1].y && pts[i].y < top + (base - top) * 0.45) tops.push(pts[i]);
  }
  const d = `M${x0} ${base} ` + pts.map(p => `L${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ` L${x1} ${base} Z`;
  return { d, tops };
}

/** Rolling hills: a smooth ridge. */
export function hills(x0: number, x1: number, base: number, top: number, humps: number, seed: number): string {
  const r = rand(seed);
  let d = `M${x0} ${base} L${x0} ${top + (base - top) * 0.5}`;
  const seg = (x1 - x0) / humps;
  for (let i = 0; i < humps; i++) {
    const xa = x0 + seg * i;
    const xb = xa + seg;
    const peak = top + (base - top) * (0.05 + r() * 0.45);
    const end = top + (base - top) * (0.35 + r() * 0.35);
    d += ` C${(xa + seg * 0.3).toFixed(1)} ${peak.toFixed(1)}, ${(xa + seg * 0.6).toFixed(1)} ${peak.toFixed(1)}, ${xb.toFixed(1)} ${end.toFixed(1)}`;
  }
  return `${d} L${x1} ${base} Z`;
}

// ---------------------------------------------------------------------------
// The sky band
// ---------------------------------------------------------------------------

function SkyBand({ L, id }: { L: BackdropLayout; id: string }) {
  const { W, horizonY: hz, k } = L;
  const far = ridge(-20, W + 20, hz - 6, hz - 78 * (L.id === 'l' ? 1.05 : 1), L.id === 'l' ? 7 : 4, 10 * k, 3);
  const mid = hills(-20, W + 20, hz - 2, hz - 46, L.id === 'l' ? 6 : 3, 9);
  const r = rand(21);
  const stars = Array.from({ length: L.id === 'l' ? 26 : 14 }, () => ({ x: r() * W, y: r() * hz * 0.45, s: 0.4 + r() * 0.9, o: 0.25 + r() * 0.5 }));
  // Shankaracharya hill and its temple, on the left third.
  const thX = L.id === 'l' ? W * 0.3 : W * 0.26;
  const thW = 70 * k;
  const thTop = hz - 64 * (L.id === 'l' ? 1.1 : 1);
  // The far shore: poplars, chinar crowns, and the houseboats with their lamps.
  const r2 = rand(44);
  const shore: React.ReactNode[] = [];
  let x = -10;
  let i = 0;
  while (x < W + 10) {
    const tall = r2() < 0.55;
    if (tall) {
      const h = (10 + r2() * 12) * k;
      shore.push(<ellipse key={`p${i}`} cx={x} cy={hz - h / 2 + 1} rx={1.6 * k} ry={h / 2} fill="#2B2A47" />);
      x += (4 + r2() * 5) * k;
    } else {
      const rr = (5 + r2() * 6) * k;
      shore.push(<ellipse key={`c${i}`} cx={x} cy={hz - rr * 0.6} rx={rr} ry={rr * 0.7} fill="#2F2E4C" />);
      x += rr * 1.4;
    }
    i++;
  }
  const boats: React.ReactNode[] = [];
  const nb = L.id === 'l' ? 9 : 5;
  for (let b = 0; b < nb; b++) {
    const bx = W * (0.1 + 0.8 * (b / (nb - 1))) + (r2() - 0.5) * 20;
    const bw = (16 + r2() * 10) * k;
    const bh = 4.2 * k;
    boats.push(
      <g key={`b${b}`}>
        <rect x={bx - bw / 2} y={hz - bh} width={bw} height={bh} fill="#3A3150" />
        <path d={`M${bx - bw / 2 - 1} ${hz - bh} L${bx} ${hz - bh - 3.2 * k} L${bx + bw / 2 + 1} ${hz - bh} Z`} fill="#2E2842" />
        {[0.25, 0.5, 0.75].map(f => (
          <rect key={f} x={bx - bw / 2 + bw * f - 0.8 * k} y={hz - bh + 1.2 * k} width={1.6 * k} height={1.5 * k} fill={DAWN_GOLD} opacity={r2() < 0.7 ? 0.9 : 0.3} />
        ))}
      </g>,
    );
  }
  return (
    <g>
      <rect x={-20} y={-20} width={W + 40} height={L.fadeTo + 40} fill={`url(#${id}-sky)`} />
      {stars.map((s, j) => <circle key={j} cx={s.x} cy={s.y} r={s.s} fill="#FFFFFF" opacity={s.o} />)}
      <circle cx={L.sunX} cy={hz - 4} r={W * 0.42} fill={`url(#${id}-sunglow)`} />
      {/* The far range, snow on its peaks, catching the first pink light. */}
      <path d={far.d} fill={`url(#${id}-far)`} />
      {far.tops.map((p, j) => (
        <path key={j} d={`M${p.x - 9 * k} ${p.y + 9 * k} L${p.x} ${p.y} L${p.x + 7 * k} ${p.y + 7 * k} L${p.x + 3 * k} ${p.y + 6 * k} L${p.x} ${p.y + 9 * k} L${p.x - 4 * k} ${p.y + 6 * k} Z`}
          fill="#FBE7EE" opacity={0.78} />
      ))}
      <path d={far.d} fill={`url(#${id}-haze)`} />
      {/* The Zabarwan hills. */}
      <path d={mid} fill={`url(#${id}-mid)`} />
      {/* Shankaracharya hill, and the temple at its top. */}
      <path d={`M${thX - thW} ${hz} C${thX - thW * 0.45} ${hz - 10 * k}, ${thX - thW * 0.25} ${thTop}, ${thX} ${thTop} C${thX + thW * 0.25} ${thTop}, ${thX + thW * 0.5} ${hz - 14 * k}, ${thX + thW} ${hz} Z`}
        fill={HILL_NEAR} />
      <g transform={`translate(${thX} ${thTop}) scale(${k})`}>
        <rect x={-3.2} y={-5} width={6.4} height={5} fill="#2A2944" />
        <path d="M-2.6 -5 C -2.6 -9, -0.8 -12, 0 -13.5 C 0.8 -12, 2.6 -9, 2.6 -5 Z" fill="#2A2944" />
        <path d="M0 -13.5 L 0 -17" stroke="#2A2944" strokeWidth={0.6} />
        <path d="M0 -17 L 2.6 -16.2 L 0 -15.4 Z" fill="#E06A3A" />
      </g>
      {/* The far shore and its houseboats. */}
      <g>{shore}</g>
      <rect x={-20} y={hz - 1.5} width={W + 40} height={3} fill="#28263F" />
      <g>{boats}</g>
      {/* The far water, holding the hills and the dawn. */}
      <rect x={-20} y={hz + 1} width={W + 40} height={L.fadeTo - hz + 20} fill={`url(#${id}-farwater)`} />
      <g opacity={0.28} transform={`translate(0 ${2 * hz + 2}) scale(1 -0.55) translate(0 ${-hz * 0.18})`}>
        <path d={mid} fill={HILL_MID} />
      </g>
      {Array.from({ length: L.id === 'l' ? 14 : 8 }, (_, j) => {
        const rr = rand(90 + j);
        const gy = hz + 5 + rr() * (L.fadeFrom - hz);
        const gx = L.sunX + (rr() - 0.5) * W * 0.5;
        return <rect key={j} x={gx - (8 + rr() * 26) * k} y={gy} width={(16 + rr() * 52) * k} height={0.9 * k} rx={0.45 * k} fill={LAKE_GLINT} opacity={0.25 + rr() * 0.35} />;
      })}
      {/* Mist lying on the water. */}
      <ellipse cx={W * 0.3} cy={hz + 3} rx={W * 0.42} ry={7 * k} fill={`url(#${id}-mist)`} />
      <ellipse cx={W * 0.78} cy={hz - 3} rx={W * 0.36} ry={6 * k} fill={`url(#${id}-mist)`} />
    </g>
  );
}

// ---------------------------------------------------------------------------
// The houseboat (left)
// ---------------------------------------------------------------------------

function Houseboat({ L, id }: { L: BackdropLayout; id: string }) {
  const { x0, x1, roofY, deckY } = L.hb;
  const k = L.k;
  const w = x1 - x0;
  const eave = roofY + 22 * k;
  const winTop = eave + 16 * k;
  const winBot = deckY - 70 * k;
  const railTop = deckY - 34 * k;
  const posts = L.id === 'l' ? [0.08, 0.36, 0.64, 0.92] : [0.28, 0.86];
  return (
    <g>
      {/* Hull, low and dark, running down into the lake. */}
      <rect x={x0 - 10} y={deckY} width={w + 20} height={L.H - deckY + 10} fill={`url(#${id}-hbhull)`} />
      <rect x={x0 - 10} y={deckY + 6 * k} width={w + 20} height={3 * k} fill="#C8963E" opacity={0.75} />
      <rect x={x0 - 10} y={deckY + 14 * k} width={w + 20} height={1.4 * k} fill="#8E2A2A" opacity={0.8} />
      {/* The house: deodar panels. */}
      <rect x={x0} y={eave} width={w} height={deckY - eave} fill={`url(#${id}-deodar)`} />
      {/* Lattice windows, lamplit behind the fretwork. */}
      <rect x={x0 + 8 * k} y={winTop} width={w - 16 * k} height={winBot - winTop} fill={`url(#${id}-lamplight)`} />
      <rect x={x0 + 8 * k} y={winTop} width={w - 16 * k} height={winBot - winTop} fill={`url(#${id}-lattice)`} />
      <rect x={x0 + 8 * k} y={winTop} width={w - 16 * k} height={winBot - winTop} fill="none" stroke="#3B2112" strokeWidth={3 * k} />
      {/* The carved name board. */}
      <g transform={`translate(${x0 + w * 0.55} ${winBot + 14 * k})`}>
        <rect x={-w * 0.38} y={-9 * k} width={w * 0.76} height={18 * k} rx={2 * k} fill="#6E1C24" stroke="#D9A548" strokeWidth={1.2 * k} />
        <text x={0} y={4 * k} textAnchor="middle" fontFamily="Georgia, serif" fontWeight={700} fontSize={(L.id === 'l' ? 8.5 : 8) * k} fill="#F6E3B4" letterSpacing={0.6 * k}>
          {L.id === 'l' ? 'H.B. GULSHAN · DAL' : 'GULSHAN'}
        </text>
      </g>
      {/* The verandah: carved posts and its lattice rail, geraniums along it. */}
      <rect x={x0} y={railTop} width={w} height={deckY - railTop} fill={`url(#${id}-lattice-rail)`} />
      <rect x={x0} y={railTop - 3 * k} width={w} height={4 * k} fill="#4A2A16" />
      {posts.map((f, j) => {
        const px = x0 + w * f;
        return (
          <g key={j}>
            <rect x={px - 3.2 * k} y={eave} width={6.4 * k} height={deckY - eave} fill={`url(#${id}-post)`} />
            {[0.18, 0.5, 0.82].map(v => (
              <ellipse key={v} cx={px} cy={eave + (deckY - eave) * v} rx={4.6 * k} ry={2.4 * k} fill="#6A3D20" />
            ))}
          </g>
        );
      })}
      {Array.from({ length: L.id === 'l' ? 7 : 3 }, (_, j) => {
        const gx = x0 + w * (0.12 + j * (L.id === 'l' ? 0.13 : 0.3));
        return (
          <g key={j} transform={`translate(${gx} ${railTop - 3 * k})`}>
            <path d={`M${-5 * k} 0 L ${5 * k} 0 L ${4 * k} ${-6 * k} L ${-4 * k} ${-6 * k} Z`} fill="#A0502A" />
            {[-3.5, 0, 3.5].map((dx, q) => (
              <circle key={q} cx={dx * k} cy={(-9 - (q % 2) * 2) * k} r={2.6 * k} fill={q === 1 ? '#E2364E' : '#C21E3A'} />
            ))}
            <circle cx={-6 * k} cy={-6.5 * k} r={2.2 * k} fill="#3E7A4A" />
            <circle cx={6 * k} cy={-6.5 * k} r={2.2 * k} fill="#3E7A4A" />
          </g>
        );
      })}
      {/* The roof and its carved fringe. */}
      <path d={`M${x0 - 14 * k} ${eave} L${x0 + w * 0.15} ${roofY} L${x1 + 20 * k} ${roofY} L${x1 + 20 * k} ${eave} Z`} fill={`url(#${id}-roof)`} />
      <path
        d={Array.from({ length: Math.ceil((w + 34 * k) / (7 * k)) }, (_, j) => {
          const sx = x0 - 14 * k + j * 7 * k;
          return `M${sx} ${eave} q ${3.5 * k} ${7 * k} ${7 * k} 0`;
        }).join(' ')}
        fill="#5B3219" stroke="#C8963E" strokeWidth={0.7 * k} />
      <rect x={x0 - 14 * k} y={eave - 3 * k} width={w + 34 * k} height={3 * k} fill="#C8963E" opacity={0.85} />
      {/* The papier-mâché lantern hanging from the eave. */}
      <g transform={`translate(${x0 + w * (L.id === 'l' ? 0.5 : 0.6)} ${eave + 8 * k})`}>
        <path d={`M0 0 L0 ${8 * k}`} stroke="#2A170C" strokeWidth={0.8 * k} />
        <circle cx={0} cy={18 * k} r={20 * k} fill={`url(#${id}-lanternglow)`} />
        <path d={`M${-5 * k} ${10 * k} C ${-7 * k} ${15 * k}, ${-7 * k} ${21 * k}, ${-4 * k} ${26 * k} L ${4 * k} ${26 * k} C ${7 * k} ${21 * k}, ${7 * k} ${15 * k}, ${5 * k} ${10 * k} Z`} fill="#F28C28" />
        <path d={`M${-5 * k} ${10 * k} L ${5 * k} ${10 * k} L ${3 * k} ${8 * k} L ${-3 * k} ${8 * k} Z`} fill="#7A2E10" />
        <path d={`M${-4 * k} ${26 * k} L ${4 * k} ${26 * k} L ${2 * k} ${28.5 * k} L ${-2 * k} ${28.5 * k} Z`} fill="#7A2E10" />
        <path d={`M0 ${11 * k} L 0 ${25 * k} M ${-3 * k} ${13 * k} C ${-1 * k} ${17 * k}, ${-1 * k} ${20 * k}, ${-3 * k} ${24 * k} M ${3 * k} ${13 * k} C ${1 * k} ${17 * k}, ${1 * k} ${20 * k}, ${3 * k} ${24 * k}`}
          stroke="#B8401A" strokeWidth={0.6 * k} fill="none" />
      </g>
      {/* Its own little shikara, moored at the steps (wide screens). */}
      {L.id === 'l' && (
        <g transform={`translate(${x0 + w * 0.62} ${deckY + 52 * k})`}>
          <path d={`M${-70 * k} 0 C ${-40 * k} ${10 * k}, ${40 * k} ${10 * k}, ${78 * k} ${-10 * k} L ${74 * k} ${-4 * k} C ${40 * k} ${4 * k}, ${-40 * k} ${4 * k}, ${-66 * k} ${-6 * k} Z`} fill="#3A2214" />
          <rect x={-36 * k} y={-32 * k} width={56 * k} height={4 * k} fill="#9E1F2E" />
          <path d={Array.from({ length: 8 }, (_, j) => `M${(-36 + j * 7) * k} ${-28 * k} q ${3.5 * k} ${5 * k} ${7 * k} 0`).join(' ')} fill="#F0C25A" />
          <path d={`M${-34 * k} ${-28 * k} L ${-34 * k} ${2 * k} M ${18 * k} ${-28 * k} L ${18 * k} ${3 * k}`} stroke="#5A3420" strokeWidth={2 * k} />
          <rect x={-30 * k} y={-6 * k} width={44 * k} height={6 * k} rx={2 * k} fill="#1E6F73" />
        </g>
      )}
    </g>
  );
}

// ---------------------------------------------------------------------------
// The willow and the ghat (right)
// ---------------------------------------------------------------------------

function Ghat({ L, id }: { L: BackdropLayout; id: string }) {
  const { x0, x1, baseY } = L.willow;
  const k = L.k;
  const w = x1 - x0;
  const steps = 5;
  return (
    <g>
      {/* Stone steps of the ghat, going down into the lake. */}
      {Array.from({ length: steps }, (_, j) => {
        const y = baseY - 40 * k + j * 14 * k;
        const sx = x0 + w * 0.18 - j * 6 * k;
        return (
          <g key={j}>
            <rect x={sx} y={y} width={x1 - sx + 20} height={14 * k} fill={`url(#${id}-stone)`} />
            <rect x={sx} y={y} width={x1 - sx + 20} height={2 * k} fill="#D8C7B0" opacity={0.6} />
          </g>
        );
      })}
      {/* The lamp on its post. */}
      <g transform={`translate(${x0 + w * 0.42} ${baseY - 40 * k})`}>
        <rect x={-1.8 * k} y={-92 * k} width={3.6 * k} height={92 * k} fill="#2C2622" />
        <path d={`M${-7 * k} ${-92 * k} L ${7 * k} ${-92 * k} L ${4 * k} ${-100 * k} L ${-4 * k} ${-100 * k} Z`} fill="#2C2622" />
        <circle cx={0} cy={-86 * k} r={22 * k} fill={`url(#${id}-lanternglow)`} />
        <rect x={-4.5 * k} y={-91 * k} width={9 * k} height={10 * k} rx={1.5 * k} fill="#FFD27A" />
        <path d={`M${-6 * k} ${-81 * k} L ${6 * k} ${-81 * k}`} stroke="#2C2622" strokeWidth={1.6 * k} />
      </g>
    </g>
  );
}

/** A five-lobed chinar leaf, centred, about 20 units across. */
export const CHINAR_LEAF = 'M0 -10 C 1 -7, 2 -6, 3 -7 L 6 -8 C 5 -5, 5 -4, 7 -3 L 10 -2 C 7 0, 6 1, 6 2 L 7 5 C 4 4, 3 4, 2 6 L 0 10 L -2 6 C -3 4, -4 4, -7 5 L -6 2 C -6 1, -7 0, -10 -2 L -7 -3 C -5 -4, -5 -5, -6 -8 L -3 -7 C -2 -6, -1 -7, 0 -10 Z';

/** The willow's trunk and boughs (static); its fronds move in the light layer. A chinar bough hangs over the corner. */
function WillowTrunk({ L, id }: { L: BackdropLayout; id: string }) {
  const { x0, x1, baseY } = L.willow;
  const k = L.k;
  const w = x1 - x0;
  const tx = x1 - 6 * k;
  const top = L.horizonY - 30 * k;
  const crownX = x0 + w * 0.22;
  // The chinar bough: a curved branch from beyond the corner, its broad leaves in two greens.
  const r = rand(301);
  const boughX0 = L.W + 10;
  const boughY0 = L.id === 'l' ? 30 : 60;
  const boughX1 = L.W - (L.id === 'l' ? 230 : 120);
  const boughY1 = L.id === 'l' ? 80 : 120;
  const leaves = Array.from({ length: L.id === 'l' ? 22 : 13 }, (_, j) => {
    const u = j / (L.id === 'l' ? 21 : 12);
    const bx = boughX0 + (boughX1 - boughX0) * u;
    const by = boughY0 + (boughY1 - boughY0) * u + Math.sin(u * Math.PI) * 18 * k;
    return { x: bx + (r() - 0.5) * 26 * k, y: by + (r() - 0.2) * 24 * k, s: (1.1 + r() * 0.8) * k, rot: -30 + r() * 120, c: r() < 0.35 ? '#6E9A44' : r() < 0.7 ? CHINAR : '#2F5A2E' };
  });
  return (
    <g>
      <path d={`M${tx + 10 * k} ${baseY + 20 * k}
               C ${tx - 2 * k} ${baseY - 110 * k}, ${tx - 14 * k} ${top + 140 * k}, ${crownX} ${top + 28 * k}
               L ${crownX + 7 * k} ${top + 36 * k}
               C ${tx - 2 * k} ${top + 150 * k}, ${tx + 18 * k} ${baseY - 100 * k}, ${tx + 34 * k} ${baseY + 20 * k} Z`}
        fill={`url(#${id}-bark)`} />
      <path d={`M${tx - 4 * k} ${top + 168 * k} C ${tx - 20 * k} ${top + 140 * k}, ${tx - 40 * k} ${top + 104 * k}, ${x0 + 2 * k} ${top + 92 * k}`}
        stroke="#3A2A1E" strokeWidth={5 * k} fill="none" strokeLinecap="round" />
      <path d={`M${tx - 8 * k} ${top + 110 * k} C ${tx - 18 * k} ${top + 80 * k}, ${tx - 26 * k} ${top + 60 * k}, ${tx - 30 * k} ${top + 40 * k}`}
        stroke="#3A2A1E" strokeWidth={3.5 * k} fill="none" strokeLinecap="round" />
      {/* Bark texture. */}
      <path d={`M${tx + 14 * k} ${baseY} C ${tx + 6 * k} ${baseY - 90 * k}, ${tx - 2 * k} ${top + 170 * k}, ${crownX + 20 * k} ${top + 60 * k}`}
        stroke="#7A6450" strokeWidth={1.2 * k} fill="none" opacity={0.6} />
      {L.id === 'l' && <path d={`M${boughX0} ${boughY0} C ${boughX0 - 40 * k} ${boughY0 + 10 * k}, ${boughX1 + 40 * k} ${boughY1 + 4 * k}, ${boughX1} ${boughY1 + 10 * k}`}
        stroke="#3A2A1E" strokeWidth={3 * k} fill="none" strokeLinecap="round" />}
      {L.id === 'l' && leaves.map((lf, j) => (
        <g key={j} transform={`translate(${lf.x} ${lf.y}) rotate(${lf.rot}) scale(${lf.s})`}>
          <path d={CHINAR_LEAF} fill={lf.c} />
          <path d="M0 9 L 0 -7 M 0 2 L 6 -6 M 0 2 L -6 -6 M 0 4 L 7 3 M 0 4 L -7 3" stroke="#1E3A1E" strokeWidth={0.5} opacity={0.5} />
        </g>
      ))}
    </g>
  );
}

/** One fringe of willow fronds hanging from a bough, for the light layer. */
function willowFronds(L: BackdropLayout): { d: string; o: number; c: string }[] {
  const { x0, x1, baseY } = L.willow;
  const k = L.k;
  const top = L.horizonY - 30 * k;
  const r = rand(77);
  const out: { d: string; o: number; c: string }[] = [];
  const n = L.id === 'l' ? 70 : 46;
  for (let j = 0; j < n; j++) {
    const u = r();
    const sx = x0 + (x1 - x0) * (0.05 + u * 0.95);
    const sy = top + 20 * k + r() * 90 * k;
    const len = (90 + r() * 170) * k * (L.id === 'l' ? 1 : 1.15);
    const sway = (r() - 0.6) * 18 * k;
    const ey = Math.min(baseY + 30 * k, sy + len);
    out.push({
      d: `M${sx.toFixed(1)} ${sy.toFixed(1)} C ${(sx - 6 * k).toFixed(1)} ${(sy + len * 0.3).toFixed(1)}, ${(sx + sway).toFixed(1)} ${(sy + len * 0.7).toFixed(1)}, ${(sx + sway * 1.2).toFixed(1)} ${ey.toFixed(1)}`,
      o: 0.5 + r() * 0.45,
      c: r() < 0.25 ? '#A9C46A' : r() < 0.6 ? WILLOW : '#3F6E3A',
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Definitions
// ---------------------------------------------------------------------------

function Defs({ L, id }: { L: BackdropLayout; id: string }) {
  const k = L.k;
  return (
    <defs>
      <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={DAWN_INDIGO} />
        <stop offset="0.36" stopColor={DAWN_VIOLET} />
        <stop offset="0.62" stopColor={DAWN_ROSE} />
        <stop offset="0.8" stopColor={DAWN_APRICOT} />
        <stop offset="1" stopColor="#F3D3A8" />
      </linearGradient>
      <radialGradient id={`${id}-sunglow`} cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#FFF0C8" stopOpacity={0.95} />
        <stop offset="0.18" stopColor={DAWN_GOLD} stopOpacity={0.55} />
        <stop offset="0.55" stopColor={DAWN_APRICOT} stopOpacity={0.18} />
        <stop offset="1" stopColor={DAWN_APRICOT} stopOpacity={0} />
      </radialGradient>
      <linearGradient id={`${id}-far`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#B7A7C9" />
        <stop offset="1" stopColor={HILL_FAR} />
      </linearGradient>
      <linearGradient id={`${id}-haze`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0.4" stopColor="#F2C7B8" stopOpacity={0} />
        <stop offset="1" stopColor="#F2C7B8" stopOpacity={0.55} />
      </linearGradient>
      <linearGradient id={`${id}-mid`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={HILL_MID} />
        <stop offset="1" stopColor="#4C4A72" />
      </linearGradient>
      <linearGradient id={`${id}-farwater`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#E6B3A6" />
        <stop offset="0.35" stopColor="#B88E9E" />
        <stop offset="1" stopColor="#5E6F86" />
      </linearGradient>
      <radialGradient id={`${id}-mist`} cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#FFF4F2" stopOpacity={0.6} />
        <stop offset="1" stopColor="#FFF4F2" stopOpacity={0} />
      </radialGradient>
      <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2={L.H} gradientUnits="userSpaceOnUse">
        <stop offset={L.fadeFrom / L.H} stopColor="#FFFFFF" stopOpacity={1} />
        <stop offset={L.fadeTo / L.H} stopColor="#FFFFFF" stopOpacity={0} />
      </linearGradient>
      <mask id={`${id}-bandmask`} maskUnits="userSpaceOnUse" x={-20} y={-20} width={L.W + 40} height={L.H + 40}>
        <rect x={-20} y={-20} width={L.W + 40} height={L.H + 40} fill={`url(#${id}-fade)`} />
      </mask>
      {/* The houseboat's woods. */}
      <linearGradient id={`${id}-deodar`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#8A5A36" />
        <stop offset="0.5" stopColor="#6E4426" />
        <stop offset="1" stopColor="#4A2A16" />
      </linearGradient>
      <linearGradient id={`${id}-roof`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5E3A22" />
        <stop offset="1" stopColor="#2E1A0E" />
      </linearGradient>
      <linearGradient id={`${id}-post`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#3A2214" />
        <stop offset="0.45" stopColor="#9A6A40" />
        <stop offset="1" stopColor="#3A2214" />
      </linearGradient>
      <linearGradient id={`${id}-hbhull`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#4A2A16" />
        <stop offset="1" stopColor="#1E110A" />
      </linearGradient>
      <radialGradient id={`${id}-lamplight`} cx="0.5" cy="0.55" r="0.75">
        <stop offset="0" stopColor="#F7CF8A" />
        <stop offset="0.55" stopColor="#C9783A" />
        <stop offset="1" stopColor="#5E2C12" />
      </radialGradient>
      <pattern id={`${id}-lattice`} width={9 * k} height={9 * k} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width={9 * k} height={9 * k} fill="none" />
        <path d={`M0 0 L ${9 * k} 0 M 0 0 L 0 ${9 * k}`} stroke="#3B2112" strokeWidth={2.4 * k} />
        <circle cx={4.5 * k} cy={4.5 * k} r={1.2 * k} fill="#3B2112" />
      </pattern>
      <pattern id={`${id}-lattice-rail`} width={8 * k} height={8 * k} patternUnits="userSpaceOnUse">
        <rect width={8 * k} height={8 * k} fill="#5B3219" />
        <path d={`M0 0 L ${8 * k} ${8 * k} M ${8 * k} 0 L 0 ${8 * k}`} stroke="#9A6A40" strokeWidth={1.4 * k} />
      </pattern>
      <radialGradient id={`${id}-lanternglow`} cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#FFD08A" stopOpacity={0.75} />
        <stop offset="1" stopColor="#FFB04A" stopOpacity={0} />
      </radialGradient>
      <linearGradient id={`${id}-stone`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#A89580" />
        <stop offset="1" stopColor="#6E5E4E" />
      </linearGradient>
      <linearGradient id={`${id}-bark`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#2A1E16" />
        <stop offset="0.5" stopColor="#5A4636" />
        <stop offset="1" stopColor="#2A1E16" />
      </linearGradient>
      <linearGradient id={`${id}-sidefade`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1A1830" stopOpacity={0.5} />
        <stop offset="1" stopColor="#1A1830" stopOpacity={0} />
      </linearGradient>
    </defs>
  );
}

// ---------------------------------------------------------------------------
// The two layers
// ---------------------------------------------------------------------------

const BACKDROP_CSS = `
.sk-bd { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
@keyframes sk-drift { 0% { transform: translateX(-6%); } 50% { transform: translateX(6%); } 100% { transform: translateX(-6%); } }
@keyframes sk-sway { 0%, 100% { transform: skewX(0deg); } 50% { transform: skewX(2.6deg); } }
@keyframes sk-flicker { 0%, 100% { opacity: 0.9; } 40% { opacity: 0.7; } 60% { opacity: 1; } 80% { opacity: 0.78; } }
@keyframes sk-fly { 0% { transform: translate(-12%, 0); } 100% { transform: translate(112%, -18px); } }
@keyframes sk-flap { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(-0.6); } }
@keyframes sk-twinkle { 0%, 100% { opacity: 0.15; } 50% { opacity: 0.85; } }
@keyframes sk-rise { from { transform: translateY(40px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
.sk-mist-a { animation: sk-drift 38s ease-in-out infinite; }
.sk-mist-b { animation: sk-drift 52s ease-in-out infinite reverse; }
.sk-fronds { transform-box: fill-box; transform-origin: 50% 0%; animation: sk-sway 7s ease-in-out infinite; }
.sk-fronds-b { transform-box: fill-box; transform-origin: 50% 0%; animation: sk-sway 9s ease-in-out -3s infinite reverse; }
.sk-flicker { animation: sk-flicker 2.8s ease-in-out infinite; }
.sk-bird { animation: sk-fly 46s linear infinite; }
.sk-wing { transform-box: fill-box; transform-origin: 50% 50%; animation: sk-flap 0.9s ease-in-out infinite; }
.sk-twinkle { animation: sk-twinkle 3.2s ease-in-out infinite; }
.sk-sun { animation: sk-rise 5s cubic-bezier(.2,.7,.2,1) 1 both; }
@media (prefers-reduced-motion: reduce) {
  .sk-mist-a, .sk-mist-b, .sk-fronds, .sk-fronds-b, .sk-flicker, .sk-bird, .sk-wing, .sk-twinkle, .sk-sun { animation: none; }
}
`;

/** The heavy, still painting. Memoised: it never changes after the first render. */
const StaticBackdrop = React.memo(function StaticBackdrop({ L }: { L: BackdropLayout }) {
  const id = `skbd-${L.id}`;
  return (
    <svg className="sk-bd" viewBox={`0 0 ${L.W} ${L.H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <Defs L={L} id={id} />
      <g mask={`url(#${id}-bandmask)`}>
        <SkyBand L={L} id={id} />
      </g>
      <Houseboat L={L} id={id} />
      <Ghat L={L} id={id} />
      <WillowTrunk L={L} id={id} />
    </svg>
  );
});

/** Everything that moves: mist, birds, the willow, the lamps, glints, and the sun at the end. */
function MovingBackdrop({ L, ending }: { L: BackdropLayout; ending: boolean }) {
  const id = `skmv-${L.id}`;
  const k = L.k;
  const fronds = React.useMemo(() => willowFronds(L), [L]);
  const half = Math.ceil(fronds.length / 2);
  const hz = L.horizonY;
  return (
    <svg className="sk-bd" viewBox={`0 0 ${L.W} ${L.H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-mist`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFF4F2" stopOpacity={0.55} />
          <stop offset="1" stopColor="#FFF4F2" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`${id}-sun`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFF7DC" />
          <stop offset="0.55" stopColor="#FFD98A" />
          <stop offset="1" stopColor="#FFB24A" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`${id}-glow`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFD08A" stopOpacity={0.6} />
          <stop offset="1" stopColor="#FFB04A" stopOpacity={0} />
        </radialGradient>
      </defs>
      {/* The sun lifting over the hills at the end. */}
      {ending && (
        <g className="sk-sun">
          <circle cx={L.sunX} cy={hz - 26 * k} r={70 * k} fill={`url(#${id}-glow)`} />
          <circle cx={L.sunX} cy={hz - 26 * k} r={15 * k} fill={`url(#${id}-sun)`} />
        </g>
      )}
      {/* Ribbons of mist drifting over the water. */}
      <g className="sk-mist-a">
        <ellipse cx={L.W * 0.45} cy={hz + 14 * k} rx={L.W * 0.5} ry={10 * k} fill={`url(#${id}-mist)`} />
      </g>
      <g className="sk-mist-b">
        <ellipse cx={L.W * 0.6} cy={hz + 34 * k} rx={L.W * 0.44} ry={13 * k} fill={`url(#${id}-mist)`} />
      </g>
      {/* Glints on the far water. */}
      {Array.from({ length: L.id === 'l' ? 10 : 6 }, (_, j) => {
        const r = rand(500 + j);
        return (
          <circle key={j} className="sk-twinkle" style={{ animationDelay: `${-r() * 3}s` }}
            cx={L.sunX + (r() - 0.5) * L.W * 0.45} cy={hz + 6 + r() * (L.fadeFrom - hz - 6)} r={(0.8 + r()) * k} fill="#FFF3D6" />
        );
      })}
      {/* Egrets flying low across the dawn. */}
      {[0, 1, 2].map(j => (
        <g key={j} className="sk-bird" style={{ animationDelay: `${-j * 15 - 4}s` }}>
          <g transform={`translate(0 ${hz - (30 + j * 14) * k})`}>
            <g className="sk-wing" style={{ animationDelay: `${-j * 0.3}s` }}>
              <path d={`M${-6 * k} 0 Q ${-3 * k} ${-3 * k} 0 0 Q ${3 * k} ${-3 * k} ${6 * k} 0`} stroke="#FFF6F0" strokeWidth={1.2 * k} fill="none" strokeLinecap="round" />
            </g>
          </g>
        </g>
      ))}
      {/* The willow's fronds, stirring. */}
      <g className="sk-fronds">
        {fronds.slice(0, half).map((f, j) => <path key={j} d={f.d} stroke={f.c} strokeOpacity={f.o} strokeWidth={2.2 * k} strokeDasharray={`${4 * k} ${1.6 * k}`} fill="none" strokeLinecap="round" />)}
      </g>
      <g className="sk-fronds-b">
        {fronds.slice(half).map((f, j) => <path key={j} d={f.d} stroke={f.c} strokeOpacity={f.o} strokeWidth={1.8 * k} strokeDasharray={`${3 * k} ${1.4 * k}`} fill="none" strokeLinecap="round" />)}
      </g>
      {/* The lamps flicker. */}
      <g className="sk-flicker">
        <circle cx={L.hb.x0 + (L.hb.x1 - L.hb.x0) * (L.id === 'l' ? 0.5 : 0.6)} cy={L.hb.roofY + 22 * k + 26 * k} r={14 * k} fill={`url(#${id}-glow)`} />
        <circle cx={L.willow.x0 + (L.willow.x1 - L.willow.x0) * 0.42} cy={L.willow.baseY - 126 * k} r={16 * k} fill={`url(#${id}-glow)`} />
      </g>
    </svg>
  );
}

export interface ShikaraBackdropProps {
  ending: boolean;
}

export function ShikaraBackdrop({ ending }: ShikaraBackdropProps) {
  const L = useBackdropLayout();
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: BACKDROP_CSS }} />
      <StaticBackdrop L={L} />
      <MovingBackdrop L={L} ending={ending} />
    </>
  );
}
