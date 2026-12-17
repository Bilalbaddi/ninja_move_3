'use client';

/**
 * shikara-floating-market.tsx — the floating market of Dal Lake in the last
 * blue light before sunrise, painted round the player for the Floating Market
 * (Level 3). Above the video, below the boat and the canvas; not mirrored;
 * never interactive.
 *
 *   top    the blue hour: the sky deep indigo overhead, warming to rose and
 *          apricot behind the Zabarwan hills where the sun will come up; the
 *          last stars and a thin old moon; the snow of the Pir Panjal catching
 *          the first pink light; the old city on the far shore, its gabled
 *          roofs and the tiered roof and spire of a wooden shrine, a few
 *          windows lit; and out on the dark water the market itself, a crowd
 *          of sellers' boats each with its lantern, the lights doubled in the
 *          water, mist lying on the lake between them. It fades into the
 *          camera picture above the player's head.
 *   left   a vegetable seller's shikara drawn up close: lotus-stem bundles
 *          tied with red cord, heaps of haakh greens, pumpkins, turnips and
 *          radishes, a willow basket, a brass samovar steaming for the
 *          morning's tea, the seller in a pheran at the stern, and a hurricane
 *          lantern hanging from a bamboo pole over the bow
 *   right  a flower seller's boat heaped with marigolds, roses and lotus, a
 *          weathered mooring post with a lantern on a bracket, and willow
 *          fronds hanging down from above
 *   end    the sun comes up over the hills, the sky warms to gold, the
 *          lanterns pale in the daylight, and a line of birds crosses the
 *          lake: the market comes into view at sunrise (the source).
 *
 * The middle of the screen stays clear for the player. Two hand-set
 * compositions, one for a phone held upright and one for a wide screen. The
 * heavy painting is one static SVG; everything that moves (the lantern
 * flames, their reflections, the mist, the steam, the sunrise) lives in a
 * second, light SVG with the same view box laid exactly over it, with no SVG
 * filters. Every keyframe is prefixed `skm-` so nothing collides with the
 * other Shikara layers.
 */
import React from 'react';
import { LANDSCAPE, PORTRAIT, hills, rand, ridge, useBackdropLayout, type BackdropLayout } from './shikara-backdrop';

/** Where the market's pieces sit, per composition. */
interface MarketLayout {
  L: BackdropLayout;
  /** The sun when it has come up (the ending), and the old moon. */
  sunX: number;
  sunY: number;
  moonX: number;
  moonY: number;
  /** The wooden shrine on the far shore, and its size. */
  shrineX: number;
  shrineS: number;
  /** The vegetable seller's boat (left): its bow tip on the deck line, and its scale. */
  veg: { bowX: number; deckY: number; s: number };
  /** The flower seller's boat (right): its bow tip on the deck line, and its scale. */
  flower: { bowX: number; deckY: number; s: number };
  /** The mooring post (right) and the lantern hung from its bracket. */
  post: { x: number; topY: number; baseY: number };
  /** The willow's fronds hang from above the right edge. */
  willow: { x0: number; x1: number; reach: number };
}

const MARKET_PORTRAIT: MarketLayout = {
  L: PORTRAIT,
  // The sun comes up on the left, clear of the HUD on a phone; the thin old moon rises just ahead of it.
  sunX: 44, sunY: 134,
  moonX: 84, moonY: 46,
  shrineX: 132, shrineS: 1,
  veg: { bowX: 104, deckY: 470, s: 1 },
  flower: { bowX: 302, deckY: 488, s: 0.95 },
  post: { x: 372, topY: 268, baseY: 520 },
  willow: { x0: 318, x1: 430, reach: 300 },
};

const MARKET_LANDSCAPE: MarketLayout = {
  L: LANDSCAPE,
  // The sun comes up between the ending's caption and the basket tally; the old moon just ahead of it.
  sunX: 990, sunY: 106,
  moonX: 1080, moonY: 40,
  shrineX: 404, shrineS: 1.55,
  // The wing boats ride high enough that the near water (the boat layer) never covers them.
  veg: { bowX: 300, deckY: 352, s: 1.6 },
  flower: { bowX: 994, deckY: 366, s: 1.5 },
  post: { x: 1150, topY: 150, baseY: 420 },
  willow: { x0: 1040, x1: 1300, reach: 250 },
};

function marketLayoutFor(L: BackdropLayout): MarketLayout {
  return L.id === 'l' ? MARKET_LANDSCAPE : MARKET_PORTRAIT;
}

/** The vegetable boat's lantern, in view-box units. */
function vegLantern(O: MarketLayout): { x: number; y: number; s: number } {
  const { bowX, deckY, s } = O.veg;
  return { x: bowX - 14 * s, y: deckY - 128 * s, s };
}

/** The post's lantern, in view-box units. */
function postLantern(O: MarketLayout): { x: number; y: number; s: number } {
  const k = O.L.k;
  return { x: O.post.x - 26 * k, y: O.post.topY + 44 * k, s: k };
}

/** The far market's boats: x, y on the water, size, and whether each has a lantern lit. */
function farBoats(O: MarketLayout): { x: number; y: number; s: number; lamp: boolean; dir: 1 | -1; tone: number }[] {
  const L = O.L;
  const r = rand(L.id === 'l' ? 515 : 313);
  const out: { x: number; y: number; s: number; lamp: boolean; dir: 1 | -1; tone: number }[] = [];
  const rows = L.id === 'l' ? [[22, 0.62], [17, 0.85], [11, 1.1]] : [[11, 0.62], [8, 0.82], [5, 1.05]];
  rows.forEach(([n, sc], row) => {
    for (let i = 0; i < n; i++) {
      const u = (i + 0.2 + r() * 0.6) / n;
      out.push({
        x: -20 + (L.W + 40) * u,
        y: L.horizonY + 6 + row * 13 * L.k + r() * 6 * L.k,
        s: sc * L.k * (0.85 + r() * 0.3),
        lamp: r() < 0.62,
        dir: r() < 0.5 ? 1 : -1,
        tone: r(),
      });
    }
  });
  return out;
}

// ---------------------------------------------------------------------------
// The sky band (static)
// ---------------------------------------------------------------------------

function SkyBand({ O, id }: { O: MarketLayout; id: string }) {
  const L = O.L;
  const { W, horizonY: hz, k } = L;
  const far = ridge(-20, W + 20, hz - 8, hz - 84 * (L.id === 'l' ? 1.05 : 1), L.id === 'l' ? 7 : 4, 11 * k, 29);
  const mid = hills(-20, W + 20, hz - 1, hz - 42, L.id === 'l' ? 6 : 3, 31);
  const r = rand(77);
  const stars = Array.from({ length: L.id === 'l' ? 42 : 22 }, () => ({ x: r() * W, y: r() * hz * 0.55, s: 0.35 + r() * 0.9, o: 0.25 + r() * 0.55 }));
  // The old city along the far shore: gabled wooden houses, poplars between them, a few lit windows.
  const r2 = rand(91);
  const city: React.ReactNode[] = [];
  let x = -10;
  let i = 0;
  while (x < W + 10) {
    const pick = r2();
    if (pick < 0.62) {
      const w = (10 + r2() * 12) * k;
      const h = (8 + r2() * 9) * k;
      const roof = (4 + r2() * 4) * k;
      const lit = r2() < 0.42;
      city.push(
        <g key={`h${i}`}>
          <rect x={x} y={hz - h} width={w} height={h + 1} fill="#1A1E3A" />
          <path d={`M${x - 1.2 * k} ${hz - h} L${x + w / 2} ${hz - h - roof} L${x + w + 1.2 * k} ${hz - h} Z`} fill="#22274A" />
          <path d={`M${x + w / 2} ${hz - h - roof} L${x + w + 1.2 * k} ${hz - h}`} stroke="#5D5B86" strokeWidth={0.6 * k} opacity={0.6} />
          {lit && <rect x={x + w * (0.25 + r2() * 0.4)} y={hz - h * (0.45 + r2() * 0.3)} width={1.8 * k} height={2.2 * k} fill="#FFC46B" opacity={0.9} />}
        </g>,
      );
      x += w + (1 + r2() * 4) * k;
    } else {
      const h = (12 + r2() * 12) * k;
      city.push(<ellipse key={`p${i}`} cx={x + 1.5 * k} cy={hz - h / 2} rx={1.6 * k} ry={h / 2} fill="#171B33" />);
      x += (4 + r2() * 4) * k;
    }
    i++;
  }
  // The wooden shrine: a square hall under three tiers of pyramid roof, a tall spire, a gilt finial.
  const sx = O.shrineX;
  const ss = O.shrineS;
  const tiers = [0, 1, 2].map(t => ({ w: (30 - t * 8) * ss, y: hz - (22 + t * 9) * ss }));
  return (
    <g>
      <rect x={-20} y={-20} width={W + 40} height={L.fadeTo + 40} fill={`url(#${id}-sky)`} />
      <circle cx={O.sunX} cy={hz + 6 * k} r={W * 0.55} fill={`url(#${id}-dawnglow)`} />
      {stars.map((s, j) => <circle key={j} cx={s.x} cy={s.y} r={s.s * k} fill="#F4F0FF" opacity={s.o} />)}
      {/* The old moon, a thin crescent high in the west. */}
      <g transform={`translate(${O.moonX} ${O.moonY})`}>
        <circle r={14 * k} fill={`url(#${id}-moonhalo)`} />
        <path d={`M ${-1.2 * k} ${-6.4 * k} A ${6.5 * k} ${6.5 * k} 0 1 0 ${-1.2 * k} ${6.4 * k} A ${5.2 * k} ${5.2 * k} 0 1 1 ${-1.2 * k} ${-6.4 * k} Z`} fill="#FBF3DA" opacity={0.95} />
      </g>
      {/* The Pir Panjal far off, its snow catching the first pink light. */}
      <path d={far.d} fill={`url(#${id}-far)`} />
      {far.tops.map((p, j) => (
        <path key={j} d={`M${p.x - 12 * k} ${p.y + 12 * k} L${p.x} ${p.y} L${p.x + 10 * k} ${p.y + 10 * k} L${p.x + 4 * k} ${p.y + 7 * k} L${p.x + 1 * k} ${p.y + 11 * k} L${p.x - 4 * k} ${p.y + 7 * k} Z`}
          fill="#F6C9CF" opacity={0.85} />
      ))}
      <path d={far.d} fill={`url(#${id}-haze)`} />
      {/* The Zabarwan hills, dark against the glow. */}
      <path d={mid} fill={`url(#${id}-mid)`} />
      {/* The far shore: the old city, and the shrine among its roofs. */}
      <g>{city}</g>
      <g>
        <rect x={sx - 11 * ss} y={hz - 22 * ss} width={22 * ss} height={22 * ss} fill="#191C36" />
        {[-6, 0, 6].map(dx => <rect key={dx} x={sx + dx * ss - 1.4 * ss} y={hz - 15 * ss} width={2.8 * ss} height={5 * ss} rx={1.4 * ss} fill="#F7B65A" opacity={0.75} />)}
        {tiers.map((t, j) => (
          <g key={j}>
            <path d={`M${sx - t.w / 2} ${t.y + 2 * ss} L${sx} ${t.y - 6 * ss} L${sx + t.w / 2} ${t.y + 2 * ss} Z`} fill={j % 2 ? '#20244A' : '#1B1F3E'} />
            <path d={`M${sx} ${t.y - 6 * ss} L${sx + t.w / 2} ${t.y + 2 * ss}`} stroke="#6E6896" strokeWidth={0.6 * ss} opacity={0.6} />
            {j < 2 && <rect x={sx - t.w * 0.3} y={t.y + 2 * ss} width={t.w * 0.6} height={7 * ss} fill="#171A33" />}
          </g>
        ))}
        <path d={`M${sx - 1.6 * ss} ${hz - 46 * ss} L${sx} ${hz - 66 * ss} L${sx + 1.6 * ss} ${hz - 46 * ss} Z`} fill="#1B1F3E" />
        <circle cx={sx} cy={hz - 67 * ss} r={1.5 * ss} fill="#E9C46A" />
      </g>
      <rect x={-20} y={hz - 0.8} width={W + 40} height={2.2} fill="#14182E" />
      {/* The water before sunrise, holding the sky's glow. */}
      <rect x={-20} y={hz + 1} width={W + 40} height={L.fadeTo - hz + 30} fill={`url(#${id}-farwater)`} />
      <ellipse cx={O.sunX} cy={hz + 10 * k} rx={W * 0.28} ry={9 * k} fill={`url(#${id}-glowpath)`} />
      {/* The hills' long dark reflection. */}
      <g opacity={0.35} transform={`translate(0 ${2 * hz + 3}) scale(1 -0.42)`}>
        <path d={mid} fill="#141834" />
      </g>
    </g>
  );
}

/** The far market's boats, small with distance: each a dark hull, its cargo and its seller, many with a lantern. */
function FarMarket({ O }: { O: MarketLayout }) {
  const boats = React.useMemo(() => farBoats(O), [O]);
  const greens = ['#2D4A2E', '#3A5A2C', '#5A3A1E', '#6A2A1E'];
  return (
    <g>
      {boats.map((b, j) => (
        <g key={j} transform={`translate(${b.x} ${b.y}) scale(${b.s * b.dir} ${b.s})`}>
          <ellipse cx={0} cy={2.6} rx={15} ry={1.6} fill="#0B1024" opacity={0.6} />
          {/* Cargo heaped on the deck. */}
          <ellipse cx={-2} cy={-1.6} rx={6} ry={2.6} fill={greens[Math.floor(b.tone * 4)]} />
          <circle cx={3.5} cy={-1.4} r={1.9} fill={b.tone < 0.4 ? '#C2560E' : '#8A2A22'} opacity={0.85} />
          {/* The seller in a pheran at the stern. */}
          <path d="M-11 0 C -11.4 -5.6, -9.4 -8.4, -7.6 -8.6 C -5.8 -8.4, -4.4 -5.6, -4.6 0 Z" fill="#1B1626" />
          <circle cx={-7.8} cy={-10.2} r={1.9} fill="#211A28" />
          {/* The hull, ends swept up. */}
          <path d="M-15 -0.6 C -9 2.4, 9 2.4, 15 -2.4 L 14.4 0 C 8 3.6, -8 3.6, -14.4 1 Z" fill="#120E1A" />
          {b.lamp && (
            <g>
              <path d="M8 -1 L 8 -9" stroke="#2A2230" strokeWidth={0.7} />
              <rect x={7.1} y={-9.4} width={1.8} height={2.4} rx={0.6} fill="#FFD27A" />
            </g>
          )}
        </g>
      ))}
    </g>
  );
}

// ---------------------------------------------------------------------------
// The wings (static)
// ---------------------------------------------------------------------------

/** A hurricane lantern's still parts: the hook, the cap, the frame and the glass. Local units (about 20 tall). */
function LanternBody({ id }: { id: string }) {
  return (
    <g>
      <path d="M0 -14 L 0 -10" stroke="#3A2E22" strokeWidth={0.9} />
      <path d="M-3.2 -10.4 C -3.2 -13, 3.2 -13, 3.2 -10.4" stroke="#5A4630" strokeWidth={0.9} fill="none" />
      <path d="M-4.4 -8.4 L 4.4 -8.4 L 3.2 -10.4 L -3.2 -10.4 Z" fill="#6E5636" />
      <path d="M-4.6 6.4 L 4.6 6.4 L 3.6 9 L -3.6 9 Z" fill="#6E5636" />
      <ellipse cx={0} cy={-1} rx={4.2} ry={7.2} fill={`url(#${id}-glass)`} />
      <path d="M-4.6 -8.4 L -4.6 6.4 M 4.6 -8.4 L 4.6 6.4" stroke="#4A3A26" strokeWidth={0.8} />
      <ellipse cx={-1.6} cy={-3} rx={0.9} ry={3.6} fill="#FFFFFF" opacity={0.35} />
    </g>
  );
}

function VegBoatStatic({ O, id }: { O: MarketLayout; id: string }) {
  const { bowX, deckY, s } = O.veg;
  const lt = vegLantern(O);
  // Local units: the bow's tip at (0, 0) on the deck line; the boat runs back off to the left.
  const nadru = [-118, -104, -90];
  return (
    <g>
      {/* The hull's reflection, dark on the water. */}
      <path d={`M${bowX - 220 * s} ${deckY + 26 * s} C ${bowX - 120 * s} ${deckY + 62 * s}, ${bowX - 30 * s} ${deckY + 52 * s}, ${bowX + 4 * s} ${deckY + 22 * s} L ${bowX + 4 * s} ${deckY + 34 * s} C ${bowX - 40 * s} ${deckY + 74 * s}, ${bowX - 140 * s} ${deckY + 80 * s}, ${bowX - 220 * s} ${deckY + 52 * s} Z`}
        fill="#0A1028" opacity={0.55} />
      <g transform={`translate(${bowX} ${deckY}) scale(${s})`}>
        {/* The seller at the stern, in a brown pheran and a wool cap, the paddle across the knees. */}
        <g>
          <path d="M-178 6 C -182 -30, -170 -54, -150 -58 C -130 -54, -118 -30, -122 6 Z" fill={`url(#${id}-pheran)`} />
          <path d="M-168 -30 C -160 -24, -142 -24, -132 -30" stroke="#8A6A4E" strokeWidth={1.2} fill="none" opacity={0.7} />
          <path d="M-150 -58 C -146 -54, -146 -46, -150 -40" stroke="#C99A5A" strokeWidth={1} fill="none" opacity={0.45} />
          <ellipse cx={-150} cy={-70} rx={9.5} ry={11} fill="#B98A68" />
          <path d="M-144 -72 C -140 -70, -140 -64, -144 -62" stroke="#FFD79A" strokeWidth={1.6} fill="none" opacity={0.6} />
          <path d="M-160 -74 C -160 -88, -140 -88, -140 -74 Z" fill="#3E3448" />
          <path d="M-159 -61 C -155 -54, -145 -54, -141 -61 C -144 -58, -156 -58, -159 -61 Z" fill="#4A3A30" />
          <path d="M-174 -10 L -106 -26" stroke="#6E4A2C" strokeWidth={3.2} strokeLinecap="round" />
          <path d="M-106 -26 C -98 -32, -88 -30, -86 -24 C -90 -18, -100 -18, -106 -26 Z" fill="#5A3A22" />
        </g>
        {/* A brass samovar for the morning's tea, its chimney and its tap. */}
        <g transform="translate(-128 -6)">
          <path d="M-7 0 L 7 0 L 5 -4 L -5 -4 Z" fill="#7A5420" />
          <path d="M-8 -4 C -10 -16, -6 -24, 0 -24 C 6 -24, 10 -16, 8 -4 Z" fill={`url(#${id}-brass)`} />
          <path d="M-7 -12 C -3 -10, 3 -10, 7 -12" stroke="#5A3A12" strokeWidth={0.8} fill="none" />
          <path d="M-3 -24 L -2 -30 L 2 -30 L 3 -24 Z" fill="#B88A3A" />
          <path d="M8 -10 L 12 -9" stroke="#B88A3A" strokeWidth={1.4} />
          <ellipse cx={-3} cy={-16} rx={1.4} ry={4} fill="#FFF0C0" opacity={0.45} />
        </g>
        {/* Lotus-stem (nadru) bundles, tied with red cord. */}
        {nadru.map((nx, j) => (
          <g key={nx} transform={`translate(${nx} ${-4 - j * 2}) rotate(${-14 + j * 8})`}>
            {Array.from({ length: 7 }, (_, q) => (
              <rect key={q} x={-26} y={-6 + q * 1.7} width={52} height={1.6} rx={0.8} fill={q % 2 ? '#D9C79A' : '#C7B184'} />
            ))}
            <rect x={-8} y={-6.6} width={3} height={13.2} fill="#B2263A" />
            <rect x={10} y={-6.6} width={3} height={13.2} fill="#B2263A" />
          </g>
        ))}
        {/* Haakh greens, heaped. */}
        {[[-74, -14, 15], [-58, -20, 13], [-44, -12, 14], [-66, -6, 12]].map(([hx, hy, hr], j) => (
          <g key={j}>
            <ellipse cx={hx} cy={hy + hr * 0.3} rx={hr} ry={hr * 0.62} fill="#1E3A20" />
            <ellipse cx={hx - hr * 0.2} cy={hy} rx={hr * 0.9} ry={hr * 0.58} fill="#2E5A2E" />
            <path d={`M${hx - hr * 0.7} ${hy} C ${hx - hr * 0.3} ${hy - hr * 0.5}, ${hx + hr * 0.3} ${hy - hr * 0.5}, ${hx + hr * 0.6} ${hy}`} stroke="#5E8A44" strokeWidth={1.2} fill="none" />
            <path d={`M${hx} ${hy + hr * 0.3} L ${hx} ${hy - hr * 0.4}`} stroke="#9FC27A" strokeWidth={0.9} opacity={0.7} />
          </g>
        ))}
        {/* Pumpkins, turnips, radishes and red apples in a willow basket. */}
        {[[-30, -8, 8.5], [-18, -4, 7]].map(([px, py, pr], j) => (
          <g key={j}>
            <ellipse cx={px} cy={py} rx={pr * 1.15} ry={pr} fill={`url(#${id}-pumpkin)`} />
            {[-0.45, 0, 0.45].map(f => <path key={f} d={`M${px + f * pr} ${py - pr * 0.95} C ${px + f * pr * 1.4} ${py - pr * 0.3}, ${px + f * pr * 1.4} ${py + pr * 0.3}, ${px + f * pr} ${py + pr * 0.95}`} stroke="#8A3A0E" strokeWidth={0.8} fill="none" opacity={0.7} />)}
            <path d={`M${px} ${py - pr} l 1 -3`} stroke="#3A5A2A" strokeWidth={1.6} strokeLinecap="round" />
          </g>
        ))}
        <g transform="translate(-96 -8)">
          <path d="M-12 -6 L 12 -6 L 9 8 L -9 8 Z" fill={`url(#${id}-wicker)`} />
          {[-2, 2, 6].map(y => <path key={y} d={`M-11 ${y} L 11 ${y}`} stroke="#6E4A20" strokeWidth={0.7} opacity={0.7} />)}
          {[[-6, -8], [0, -10], [6, -8], [-3, -12], [3, -12]].map(([ax, ay], j) => (
            <g key={j}>
              <circle cx={ax} cy={ay} r={3.4} fill={j % 2 ? '#B32A2A' : '#D23C30'} />
              <circle cx={ax - 1} cy={ay - 1.2} r={1} fill="#FFFFFF" opacity={0.35} />
            </g>
          ))}
        </g>
        {[[-10, -6], [-4, -3], [-14, -2]].map(([tx, ty], j) => (
          <g key={j} transform={`translate(${tx} ${ty}) rotate(${-30 + j * 25})`}>
            <path d="M0 -4 C 3 -4, 4 0, 0 6 C -4 0, -3 -4, 0 -4 Z" fill={j === 1 ? '#F2EEE6' : '#E9D9F0'} />
            <path d="M0 -4 C -1 -9, -3 -11, -4 -12 M 0 -4 C 1 -9, 3 -11, 4 -12" stroke="#4E8A3A" strokeWidth={1.1} fill="none" />
          </g>
        ))}
        {/* The hull: long and low, the bow swept up; a carved band along the gunwale. */}
        <path d="M-240 0 L -2 0 C 4 -6, 8 -14, 10 -20 L 14 -19 C 12 -8, 8 4, 2 10 C -40 30, -180 30, -240 22 Z" fill={`url(#${id}-hull)`} />
        <path d="M-240 2 L -4 2 C 2 -4, 6 -12, 9 -18" stroke="#C99A4A" strokeWidth={1.4} fill="none" opacity={0.8} />
        <path d="M-240 8 L -6 8 C 0 6, 4 2, 6 -2" stroke="#7A1C26" strokeWidth={3} fill="none" opacity={0.85} />
        <path d="M-240 20 C -180 28, -40 28, 2 10" stroke="#FFC46B" strokeWidth={1.2} fill="none" opacity={0.3} />
        {/* The bamboo pole at the bow, the lantern's arm. */}
        <path d={`M-26 2 L -26 -152 M -26 -148 L -12 -148`} stroke={`url(#${id}-bamboo)`} strokeWidth={3} strokeLinecap="round" />
        {[-40, -80, -120].map(y => <path key={y} d={`M-27.6 ${y} L -24.4 ${y}`} stroke="#5A4A2A" strokeWidth={1.2} />)}
        <path d={`M-14 -148 L -14 ${(lt.y - deckY) / s - 14}`} stroke="#2E2418" strokeWidth={0.9} />
      </g>
      <g transform={`translate(${lt.x} ${lt.y}) scale(${lt.s})`}>
        <LanternBody id={id} />
      </g>
    </g>
  );
}

function FlowerBoatStatic({ O, id }: { O: MarketLayout; id: string }) {
  const { bowX, deckY, s } = O.flower;
  const r = React.useMemo(() => {
    const rr = rand(4141);
    return Array.from({ length: 34 }, () => ({
      x: 16 + rr() * 130, y: -4 - rr() * 18, r: 3.2 + rr() * 3, c: rr() < 0.55 ? 'm' : rr() < 0.8 ? 'r' : 'y',
    })).sort((a, b) => a.y - b.y);
  }, []);
  return (
    <g>
      <path d={`M${bowX - 4 * s} ${deckY + 22 * s} C ${bowX + 60 * s} ${deckY + 60 * s}, ${bowX + 180 * s} ${deckY + 56 * s}, ${bowX + 240 * s} ${deckY + 30 * s} L ${bowX + 240 * s} ${deckY + 52 * s} C ${bowX + 170 * s} ${deckY + 76 * s}, ${bowX + 40 * s} ${deckY + 70 * s}, ${bowX - 4 * s} ${deckY + 34 * s} Z`}
        fill="#0A1028" opacity={0.5} />
      <g transform={`translate(${bowX} ${deckY}) scale(${s})`}>
        {/* Flowers heaped for the market: marigolds, roses, a few lotus, on beds of leaves. */}
        <ellipse cx={80} cy={-4} rx={70} ry={12} fill="#22401F" />
        {r.map((f, j) => (
          <g key={j}>
            <circle cx={f.x} cy={f.y + 1} r={f.r} fill="#2A0A0A" opacity={0.3} />
            <circle cx={f.x} cy={f.y} r={f.r} fill={f.c === 'm' ? `url(#${id}-marigold)` : f.c === 'r' ? `url(#${id}-rose)` : '#F2D35A'} />
            <circle cx={f.x - f.r * 0.3} cy={f.y - f.r * 0.3} r={f.r * 0.32} fill="#FFFFFF" opacity={0.16} />
          </g>
        ))}
        {[[48, -24], [104, -26]].map(([lx, ly], j) => (
          <g key={j} transform={`translate(${lx} ${ly})`}>
            {[-50, -20, 20, 50].map(a => <ellipse key={a} cx={0} cy={-6} rx={3.6} ry={8} transform={`rotate(${a})`} fill="#F29BB4" stroke="#C2547A" strokeWidth={0.4} />)}
            <ellipse cx={0} cy={-7} rx={3.2} ry={8.4} fill="#FFD3E0" />
          </g>
        ))}
        {/* Marigold garlands hung over the side. */}
        {[30, 70, 112].map((gx, j) => (
          <path key={j} d={`M${gx} 0 C ${gx + 6} 16, ${gx + 22} 16, ${gx + 28} 0`} stroke={`url(#${id}-garland)`} strokeWidth={4} strokeDasharray="3.2 0.8" strokeLinecap="round" fill="none" />
        ))}
        {/* The hull, its bow toward the middle. */}
        <path d="M240 0 L 2 0 C -4 -6, -8 -14, -10 -20 L -14 -19 C -12 -8, -8 4, -2 10 C 40 30, 180 30, 240 22 Z" fill={`url(#${id}-hull)`} />
        <path d="M240 2 L 4 2 C -2 -4, -6 -12, -9 -18" stroke="#C99A4A" strokeWidth={1.4} fill="none" opacity={0.8} />
        <path d="M240 8 L 6 8 C 0 6, -4 2, -6 -2" stroke="#1E6F73" strokeWidth={3} fill="none" opacity={0.85} />
        <path d="M240 20 C 180 28, 40 28, -2 10" stroke="#FFC46B" strokeWidth={1.2} fill="none" opacity={0.28} />
      </g>
    </g>
  );
}

function PostStatic({ O, id }: { O: MarketLayout; id: string }) {
  const k = O.L.k;
  const { x, topY, baseY } = O.post;
  const lt = postLantern(O);
  return (
    <g>
      <rect x={x - 5 * k} y={topY} width={10 * k} height={baseY - topY} fill={`url(#${id}-postwood)`} />
      <ellipse cx={x} cy={topY} rx={5 * k} ry={1.8 * k} fill="#6E5A44" />
      {[0.55, 0.6].map(v => <path key={v} d={`M${x - 5.2 * k} ${topY + (baseY - topY) * v} l ${10.4 * k} ${3 * k}`} stroke="#A88A5A" strokeWidth={1.6 * k} />)}
      {/* The bracket, and the lantern on its chain. */}
      <path d={`M${x} ${topY + 18 * k} L ${lt.x} ${topY + 18 * k} M ${x} ${topY + 30 * k} L ${x - 14 * k} ${topY + 18 * k}`} stroke="#2E2620" strokeWidth={2 * k} strokeLinecap="round" />
      <path d={`M${lt.x} ${topY + 18 * k} L ${lt.x} ${lt.y - 14 * k}`} stroke="#2E2620" strokeWidth={0.9 * k} />
      <g transform={`translate(${lt.x} ${lt.y}) scale(${lt.s})`}>
        <LanternBody id={id} />
      </g>
    </g>
  );
}

/** Willow fronds hanging from above the right edge: long, thin, dark against the sky. */
function willowFronds(O: MarketLayout, seed: number, n: number): { d: string; c: string; w: number }[] {
  const { x0, x1, reach } = O.willow;
  const k = O.L.k;
  const r = rand(seed);
  return Array.from({ length: n }, () => {
    const x = x0 + (x1 - x0) * Math.pow(r(), 0.7);
    const len = reach * (0.45 + r() * 0.55);
    const sway = (6 + r() * 14) * k;
    const d = `M${x} -10 C ${x - sway * 0.3} ${len * 0.35}, ${x - sway} ${len * 0.7}, ${x - sway * 0.8} ${len}`;
    return { d, c: r() < 0.5 ? '#1E3A34' : r() < 0.75 ? '#2A4A3E' : '#3E5E48', w: (1.2 + r() * 1.4) * k };
  });
}

function Defs({ L, id }: { L: BackdropLayout; id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0E1330" />
        <stop offset="0.28" stopColor="#1C2654" />
        <stop offset="0.5" stopColor="#36427A" />
        <stop offset="0.66" stopColor="#6E6496" />
        <stop offset="0.76" stopColor="#B88496" />
        <stop offset="0.84" stopColor="#E7A08A" />
        <stop offset="1" stopColor="#3A4472" />
      </linearGradient>
      <radialGradient id={`${id}-dawnglow`} cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#FFC98E" stopOpacity={0.55} />
        <stop offset="0.25" stopColor="#F2A08A" stopOpacity={0.3} />
        <stop offset="0.6" stopColor="#B07A9E" stopOpacity={0.1} />
        <stop offset="1" stopColor="#B07A9E" stopOpacity={0} />
      </radialGradient>
      <radialGradient id={`${id}-moonhalo`} cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#FFF6DC" stopOpacity={0.35} />
        <stop offset="1" stopColor="#FFF6DC" stopOpacity={0} />
      </radialGradient>
      <linearGradient id={`${id}-far`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#7C7AA6" />
        <stop offset="1" stopColor="#4E4E7C" />
      </linearGradient>
      <linearGradient id={`${id}-haze`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0.4" stopColor="#E9B0A8" stopOpacity={0} />
        <stop offset="1" stopColor="#E9B0A8" stopOpacity={0.45} />
      </linearGradient>
      <linearGradient id={`${id}-mid`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2E3360" />
        <stop offset="1" stopColor="#1D2244" />
      </linearGradient>
      <linearGradient id={`${id}-farwater`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5E5C8C" />
        <stop offset="0.25" stopColor="#38447A" />
        <stop offset="1" stopColor="#1A2448" />
      </linearGradient>
      <radialGradient id={`${id}-glowpath`} cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#FFC08E" stopOpacity={0.55} />
        <stop offset="1" stopColor="#FFC08E" stopOpacity={0} />
      </radialGradient>
      <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2={L.H} gradientUnits="userSpaceOnUse">
        <stop offset={L.fadeFrom / L.H} stopColor="#FFFFFF" stopOpacity={1} />
        <stop offset={L.fadeTo / L.H} stopColor="#FFFFFF" stopOpacity={0} />
      </linearGradient>
      <mask id={`${id}-bandmask`} maskUnits="userSpaceOnUse" x={-20} y={-20} width={L.W + 40} height={L.H + 40}>
        <rect x={-20} y={-20} width={L.W + 40} height={L.H + 40} fill={`url(#${id}-fade)`} />
      </mask>
      <linearGradient id={`${id}-hull`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5A3826" />
        <stop offset="0.5" stopColor="#3A2216" />
        <stop offset="1" stopColor="#1C100C" />
      </linearGradient>
      <linearGradient id={`${id}-pheran`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#2E2420" />
        <stop offset="0.6" stopColor="#5A4434" />
        <stop offset="1" stopColor="#8A6644" />
      </linearGradient>
      <linearGradient id={`${id}-brass`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#7A5420" />
        <stop offset="0.55" stopColor="#E3B25A" />
        <stop offset="1" stopColor="#9A6A26" />
      </linearGradient>
      <radialGradient id={`${id}-pumpkin`} cx="0.4" cy="0.35" r="0.7">
        <stop offset="0" stopColor="#FFB45A" />
        <stop offset="1" stopColor="#B04A0E" />
      </radialGradient>
      <linearGradient id={`${id}-wicker`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#C99A5A" />
        <stop offset="1" stopColor="#7A5226" />
      </linearGradient>
      <linearGradient id={`${id}-bamboo`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#6E5A32" />
        <stop offset="0.5" stopColor="#B89A5A" />
        <stop offset="1" stopColor="#6E5A32" />
      </linearGradient>
      <radialGradient id={`${id}-glass`} cx="0.5" cy="0.55" r="0.55">
        <stop offset="0" stopColor="#FFF4C8" />
        <stop offset="0.45" stopColor="#FFC45A" />
        <stop offset="1" stopColor="#E0782A" />
      </radialGradient>
      <radialGradient id={`${id}-marigold`} cx="0.4" cy="0.35" r="0.7">
        <stop offset="0" stopColor="#FFD35A" />
        <stop offset="0.6" stopColor="#F7A41D" />
        <stop offset="1" stopColor="#B4560E" />
      </radialGradient>
      <radialGradient id={`${id}-rose`} cx="0.4" cy="0.35" r="0.7">
        <stop offset="0" stopColor="#F2687E" />
        <stop offset="0.6" stopColor="#C42A48" />
        <stop offset="1" stopColor="#6E0E22" />
      </radialGradient>
      <linearGradient id={`${id}-garland`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#F7A41D" />
        <stop offset="0.5" stopColor="#FFC93A" />
        <stop offset="1" stopColor="#E8820E" />
      </linearGradient>
      <linearGradient id={`${id}-postwood`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#2A2018" />
        <stop offset="0.45" stopColor="#6A5440" />
        <stop offset="1" stopColor="#2A2018" />
      </linearGradient>
    </defs>
  );
}

// ---------------------------------------------------------------------------
// The two layers
// ---------------------------------------------------------------------------

const MARKET_CSS = `
.skm-bd { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
@keyframes skm-flicker { 0%, 100% { opacity: 0.86; } 18% { opacity: 1; } 34% { opacity: 0.8; } 52% { opacity: 0.95; } 71% { opacity: 0.84; } 88% { opacity: 1; } }
@keyframes skm-flame { 0%, 100% { transform: scale(1, 1); } 30% { transform: scale(0.92, 1.1); } 60% { transform: scale(1.06, 0.94); } }
@keyframes skm-shimmer { 0%, 100% { transform: scaleX(1); opacity: 0.75; } 50% { transform: scaleX(1.5); opacity: 0.45; } }
@keyframes skm-mist { 0% { transform: translateX(-6%); } 100% { transform: translateX(6%); } }
@keyframes skm-steam { 0% { transform: translate(0, 0) scale(0.6); opacity: 0; } 15% { opacity: 0.55; } 100% { transform: translate(var(--sx), -36px) scale(1.6); opacity: 0; } }
@keyframes skm-twinkle { 0%, 100% { opacity: 0.25; } 50% { opacity: 0.85; } }
@keyframes skm-glide { 0% { transform: translateX(0); } 100% { transform: translateX(var(--gx)); } }
@keyframes skm-frond { 0%, 100% { transform: skewX(0deg); } 50% { transform: skewX(2.5deg); } }
@keyframes skm-rise { from { transform: translateY(var(--rise)); } to { transform: translateY(0); } }
@keyframes skm-warm { from { opacity: 0; } to { opacity: 1; } }
@keyframes skm-dim { from { opacity: 1; } to { opacity: 0.32; } }
@keyframes skm-fly { 0% { transform: translate(-12%, 0); } 100% { transform: translate(112%, -30px); } }
@keyframes skm-flap { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(-0.45); } }
.skm-flicker { animation: skm-flicker 2.3s ease-in-out infinite; }
.skm-flame { transform-box: fill-box; transform-origin: 50% 100%; animation: skm-flame 0.9s ease-in-out infinite; }
.skm-shimmer { transform-box: fill-box; transform-origin: 50% 0%; animation: skm-shimmer 2.6s ease-in-out infinite; }
.skm-mist { animation: skm-mist 22s ease-in-out infinite alternate; }
.skm-steam { transform-box: fill-box; transform-origin: 50% 100%; animation: skm-steam 4.2s ease-out infinite; }
.skm-twinkle { animation: skm-twinkle 3.4s ease-in-out infinite; }
.skm-glide { animation: skm-glide linear infinite alternate; }
.skm-frond-a { transform-box: fill-box; transform-origin: 50% 0%; animation: skm-frond 5.2s ease-in-out infinite; }
.skm-frond-b { transform-box: fill-box; transform-origin: 50% 0%; animation: skm-frond 6.4s ease-in-out -2.2s infinite reverse; }
.skm-rise { animation: skm-rise 6s cubic-bezier(.2,.6,.2,1) 1 both; }
.skm-warm { animation: skm-warm 5s ease-out 1 both; }
.skm-dim { animation: skm-dim 5s ease-out 1 both; }
.skm-flock { animation: skm-fly 18s linear 1.5s infinite; }
.skm-wing { transform-box: fill-box; transform-origin: 50% 50%; animation: skm-flap 0.6s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .skm-flicker, .skm-flame, .skm-shimmer, .skm-mist, .skm-steam, .skm-twinkle, .skm-glide, .skm-frond-a, .skm-frond-b,
  .skm-rise, .skm-warm, .skm-dim, .skm-flock, .skm-wing { animation: none; }
  .skm-steam, .skm-flock { display: none; }
}
`;

/** The heavy, still painting. Memoised: it never changes after the first render. */
const StaticMarket = React.memo(function StaticMarket({ O }: { O: MarketLayout }) {
  const L = O.L;
  const id = `skfm-${L.id}`;
  return (
    <svg className="skm-bd" viewBox={`0 0 ${L.W} ${L.H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <Defs L={L} id={id} />
      <g mask={`url(#${id}-bandmask)`}>
        <SkyBand O={O} id={id} />
        <FarMarket O={O} />
      </g>
      <FlowerBoatStatic O={O} id={id} />
      <PostStatic O={O} id={id} />
      <VegBoatStatic O={O} id={id} />
    </svg>
  );
});

/** A lantern's light: the halo, the flame in the glass, and its long broken reflection on the water below. */
function LanternLight({ x, y, s, waterY, id, delay }: { x: number; y: number; s: number; waterY: number; id: string; delay: number }) {
  return (
    <g>
      <circle className="skm-flicker" style={{ animationDelay: `${delay}s` }} cx={x} cy={y} r={46 * s} fill={`url(#${id}-halo)`} />
      <g className="skm-flame" style={{ animationDelay: `${delay * 0.7}s` }}>
        <path d={`M${x} ${y - 4.6 * s} C ${x + 2 * s} ${y - 1.6 * s}, ${x + 1.8 * s} ${y + 2 * s}, ${x} ${y + 2.6 * s} C ${x - 1.8 * s} ${y + 2 * s}, ${x - 2 * s} ${y - 1.6 * s}, ${x} ${y - 4.6 * s} Z`} fill="#FFFBE8" />
      </g>
      <g className="skm-shimmer" style={{ animationDelay: `${delay * 1.3}s` }}>
        {[0, 1, 2, 3, 4].map(j => (
          <rect key={j} x={x - (5 - j * 0.6) * s} y={waterY + j * 7 * s} width={(10 - j * 1.2) * s} height={2.2 * s} rx={1.1 * s} fill="#FFC46B" opacity={0.55 - j * 0.09} />
        ))}
      </g>
    </g>
  );
}

/** Everything that moves: lantern light and reflections, the far lamps, mist, the samovar's steam, the willow; the sunrise at the end. */
function MovingMarket({ O, ending }: { O: MarketLayout; ending: boolean }) {
  const L = O.L;
  const id = `skfmm-${L.id}`;
  const k = L.k;
  const hz = L.horizonY;
  const boats = React.useMemo(() => farBoats(O), [O]);
  const fronds = React.useMemo(() => willowFronds(O, 23, L.id === 'l' ? 34 : 22), [O, L.id]);
  const fh = Math.ceil(fronds.length / 2);
  const vl = vegLantern(O);
  const pl = postLantern(O);
  const far = React.useMemo(() => ridge(-20, L.W + 20, hz - 8, hz - 84 * (L.id === 'l' ? 1.05 : 1), L.id === 'l' ? 7 : 4, 11 * k, 29), [L.W, hz, k, L.id]);
  const mid = React.useMemo(() => hills(-20, L.W + 20, hz - 1, hz - 42, L.id === 'l' ? 6 : 3, 31), [L.W, hz, L.id]);
  const samovar = { x: O.veg.bowX - 128 * O.veg.s, y: O.veg.deckY - 36 * O.veg.s };
  const lampsClass = ending ? 'skm-dim' : undefined;
  return (
    <svg className="skm-bd" viewBox={`0 0 ${L.W} ${L.H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-halo`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFE2A0" stopOpacity={0.75} />
          <stop offset="0.18" stopColor="#FFB45A" stopOpacity={0.38} />
          <stop offset="0.5" stopColor="#F28A3A" stopOpacity={0.1} />
          <stop offset="1" stopColor="#F28A3A" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`${id}-dot`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFE8B0" stopOpacity={0.9} />
          <stop offset="0.35" stopColor="#FFB45A" stopOpacity={0.35} />
          <stop offset="1" stopColor="#FFB45A" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`${id}-mist`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#D9D4EE" stopOpacity={0.4} />
          <stop offset="1" stopColor="#D9D4EE" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`${id}-steam`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity={0.6} />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`${id}-sun`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFFDF0" />
          <stop offset="0.45" stopColor="#FFE9A8" />
          <stop offset="1" stopColor="#FFC060" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`${id}-sunglow`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFE2A0" stopOpacity={0.85} />
          <stop offset="0.3" stopColor="#FFB878" stopOpacity={0.4} />
          <stop offset="1" stopColor="#FF9A6A" stopOpacity={0} />
        </radialGradient>
        <linearGradient id={`${id}-warmsky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6FA0D6" stopOpacity={0.55} />
          <stop offset="0.55" stopColor="#F8C88E" stopOpacity={0.55} />
          <stop offset="1" stopColor="#FFD9A0" stopOpacity={0.6} />
        </linearGradient>
        <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2={L.H} gradientUnits="userSpaceOnUse">
          <stop offset={L.fadeFrom / L.H} stopColor="#FFFFFF" stopOpacity={1} />
          <stop offset={L.fadeTo / L.H} stopColor="#FFFFFF" stopOpacity={0} />
        </linearGradient>
        <mask id={`${id}-bandmask`} maskUnits="userSpaceOnUse" x={-20} y={-20} width={L.W + 40} height={L.H + 40}>
          <rect x={-20} y={-20} width={L.W + 40} height={L.H + 40} fill={`url(#${id}-fade)`} />
        </mask>
        {/* The sun shows only above the hills: it comes up from behind them. */}
        <mask id={`${id}-behindhills`} maskUnits="userSpaceOnUse" x={-20} y={-20} width={L.W + 40} height={L.H + 40}>
          <rect x={-20} y={-20} width={L.W + 40} height={L.H + 40} fill="#FFFFFF" />
          <path d={far.d} fill="#000000" />
          <path d={mid} fill="#000000" />
          <rect x={-20} y={hz - 1} width={L.W + 40} height={L.H} fill="#000000" />
        </mask>
      </defs>
      <g mask={`url(#${id}-bandmask)`}>
        {/* The sunrise: the sky warms, the sun comes up from behind the hills (they are drawn again over it). */}
        {ending && (
          <g>
            <rect className="skm-warm" x={-20} y={-20} width={L.W + 40} height={hz + 20} fill={`url(#${id}-warmsky)`} />
            <g mask={`url(#${id}-behindhills)`}>
              <g className="skm-rise" style={{ ['--rise' as string]: `${(hz - O.sunY + 14 * k)}px` } as React.CSSProperties}>
                <circle cx={O.sunX} cy={O.sunY} r={16 * k} fill={`url(#${id}-sun)`} />
                <circle cx={O.sunX} cy={O.sunY} r={8.5 * k} fill="#FFFBEA" />
              </g>
            </g>
            <g className="skm-warm">
              <circle cx={O.sunX} cy={O.sunY + 10 * k} r={L.W * 0.42} fill={`url(#${id}-sunglow)`} />
            </g>
            {/* The first light on the snow. */}
            <g className="skm-warm">
              {far.tops.map((p, j) => (
                <path key={j} d={`M${p.x - 12 * k} ${p.y + 12 * k} L${p.x} ${p.y} L${p.x + 10 * k} ${p.y + 10 * k} L${p.x + 4 * k} ${p.y + 7 * k} L${p.x + 1 * k} ${p.y + 11 * k} L${p.x - 4 * k} ${p.y + 7 * k} Z`}
                  fill="#FFE6C8" opacity={0.9} />
              ))}
            </g>
            {/* The sun's road on the water. */}
            <g className="skm-warm">
              {Array.from({ length: L.id === 'l' ? 9 : 6 }, (_, j) => (
                <rect key={j} x={O.sunX - (22 - j * 1.6) * k} y={hz + 4 * k + j * 6 * k} width={(44 - j * 3.2) * k} height={1.8 * k} rx={0.9 * k} fill="#FFE2A0" opacity={0.7 - j * 0.06} />
              ))}
            </g>
          </g>
        )}
        {/* The market's lamps far across the water, each doubled in it. */}
        <g className={lampsClass}>
          {boats.filter(b => b.lamp).map((b, j) => {
            const lx = b.x + 8 * b.s * b.dir;
            const ly = b.y - 8.2 * b.s;
            return (
              <g key={j} className="skm-twinkle" style={{ animationDelay: `${-(j % 7) * 0.45}s` }}>
                <circle cx={lx} cy={ly} r={7 * b.s} fill={`url(#${id}-dot)`} />
                <rect x={lx - 0.7 * b.s} y={b.y + 2 * b.s} width={1.4 * b.s} height={6 * b.s} rx={0.7 * b.s} fill="#FFC46B" opacity={0.5} />
              </g>
            );
          })}
        </g>
        {/* Mist lying on the water between the boats, drifting. */}
        <g className="skm-mist">
          {[0.18, 0.52, 0.86].map((u, j) => (
            <ellipse key={j} cx={L.W * u} cy={hz + (12 + j * 7) * k} rx={L.W * 0.26} ry={6 * k} fill={`url(#${id}-mist)`} />
          ))}
        </g>
        {/* One boat crossing slowly far out. */}
        <g className="skm-glide" style={{ ['--gx' as string]: `${L.W * 0.18}px`, animationDuration: '38s' } as React.CSSProperties}>
          <g transform={`translate(${L.W * 0.36} ${hz + 9 * k}) scale(${0.75 * k})`}>
            <path d="M-12 -0.4 C -7 2, 7 2, 12 -2 L 11.6 0 C 6 3, -6 3, -11.6 0.8 Z" fill="#100C18" />
            <path d="M-6 0 C -6.4 -4.6, -4.8 -7, -3.4 -7.2 C -2 -7, -0.8 -4.6, -1 0 Z" fill="#191422" />
            <path d="M3 -1 L 9 -9" stroke="#2A2030" strokeWidth={0.7} />
          </g>
        </g>
      </g>
      {/* The two near lanterns, and their light on the water. */}
      <g className={lampsClass}>
        <LanternLight x={vl.x} y={vl.y} s={vl.s} waterY={O.veg.deckY + 30 * O.veg.s} id={id} delay={0} />
        <LanternLight x={pl.x} y={pl.y} s={pl.s} waterY={O.flower.deckY + 32 * O.flower.s} id={id} delay={-0.9} />
      </g>
      {/* Steam off the samovar. */}
      {[0, 1, 2].map(j => (
        <circle key={j} className="skm-steam" cx={samovar.x} cy={samovar.y} r={5 * O.veg.s} fill={`url(#${id}-steam)`}
          style={{ animationDelay: `${-j * 1.4}s`, ['--sx' as string]: `${(j - 1) * 6}px` } as React.CSSProperties} />
      ))}
      {/* The willow's fronds, stirring. */}
      <g className="skm-frond-a">
        {fronds.slice(0, fh).map((f, j) => <path key={j} d={f.d} stroke={f.c} strokeWidth={f.w} fill="none" strokeLinecap="round" strokeDasharray={`${1.2 * k} ${0.5 * k}`} />)}
      </g>
      <g className="skm-frond-b">
        {fronds.slice(fh).map((f, j) => <path key={j} d={f.d} stroke={f.c} strokeWidth={f.w} fill="none" strokeLinecap="round" strokeDasharray={`${1.2 * k} ${0.5 * k}`} />)}
      </g>
      {/* At sunrise, a line of birds crosses the lake. */}
      {ending && (
        <g className="skm-flock">
          {[0, 1, 2, 3, 4, 5].map(j => (
            <g key={j} transform={`translate(${j * 10 * k} ${hz - (56 + Math.abs(j - 2.5) * 5) * k})`}>
              <g className="skm-wing" style={{ animationDelay: `${-j * 0.13}s` }}>
                <path d={`M${-5 * k} 0 Q ${-2.5 * k} ${-2.6 * k} 0 0 Q ${2.5 * k} ${-2.6 * k} ${5 * k} 0`} stroke="#2A2440" strokeWidth={1.1 * k} fill="none" strokeLinecap="round" />
              </g>
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}

export interface ShikaraFloatingMarketProps {
  ending: boolean;
}

export function ShikaraFloatingMarket({ ending }: ShikaraFloatingMarketProps) {
  const L = useBackdropLayout();
  const O = marketLayoutFor(L);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: MARKET_CSS }} />
      <StaticMarket O={O} />
      <MovingMarket O={O} ending={ending} />
    </>
  );
}
