'use client';

/**
 * stapu-lane-golden.tsx — the illustrated lane at golden hour
 * (Level 2, The Big Court: "the champion draws a bigger court").
 *
 * The same lane as Level 1, later in the day, and the story has moved on: the
 * champion is no longer leaning on the pole watching. They are down on one
 * knee with a stick of chalk, drawing the court out toward the player. Only the
 * edges are painted; the middle of the screen, the body and the floor court
 * stay clear:
 *
 *   top-L    a low evening sun with long rays slanting down to the right
 *   top      a marigold garland (genda) swagged across, mango leaves at the ties
 *   top-R    a bougainvillea spilling magenta over the wall
 *   right    an evening kite flying, its tail lifting in the breeze
 *   bottom-L the champion kneeling, chalk in hand, drawing the court line out
 *            toward the player; chalk dust puffs as the arm moves; the box of
 *            chalk beside them. They look up and nod when a box closes.
 *   bottom-R a friend with the kite's spool (charkhi) and a friend perched on a
 *            bicycle; both cheer, and lean in at a slip
 *   all      a deep amber grade, long shadows, gold dust drifting in the light,
 *            a fine film grain
 *
 * `storyKey` plays the story moment: a chalk banner, "The champion draws a
 * bigger court", while the champion's chalk sweeps out.
 *
 * Pure SVG and CSS, drawn once; only cheap transforms animate. Every motion
 * stops under prefers-reduced-motion.
 */
import React from 'react';
import { GRAIN, HAIR, Head, LEAF, RIM, SKIN, SKIN_SHADE, rand } from './stapu-lane-art';
import { STAPU_CHALK_FONT } from './stapu-fonts';
import {
  STAPU_CHALK, STAPU_DUSK_INDIGO, STAPU_KITE_BLUE, STAPU_KITE_GREEN, STAPU_KITE_PINK, STAPU_MARIGOLD, STAPU_TERRACOTTA,
} from '@/lib/stapu/stapu-palette';

const CHALK_HAND = `${STAPU_CHALK_FONT}, "Segoe Print", cursive`;
const MARIGOLD_DEEP = '#E8862A';
const MARIGOLD_DARK = '#C8641E';
const BOUGAIN = ['#C2185B', '#D63384', '#E05599', '#B0124E'];
const SHADOW = 'rgba(60, 24, 6, 0.32)';

// ---------------------------------------------------------------------------
// Marigold garland
// ---------------------------------------------------------------------------

/** One swag of marigold balls on a string, from (x0, y0) to (x1, y1), sagging by `sag`. */
function Swag({ x0, y0, x1, y1, sag, seed }: { x0: number; y0: number; x1: number; y1: number; sag: number; seed: number }) {
  const r = rand(seed);
  const cx = (x0 + x1) / 2;
  const cy = Math.max(y0, y1) + sag;
  const at = (u: number) => ({
    x: (1 - u) ** 2 * x0 + 2 * (1 - u) * u * cx + u * u * x1,
    y: (1 - u) ** 2 * y0 + 2 * (1 - u) * u * cy + u * u * y1,
  });
  const n = 16;
  return (
    <g className="slg-swag" style={{ transformOrigin: `${cx}px ${Math.min(y0, y1)}px`, animationDelay: `${-seed % 5}s` }}>
      {Array.from({ length: n }, (_, i) => {
        const p = at((i + 0.5) / n);
        const big = 7.6 + r() * 1.6;
        const deep = i % 3 === 1;
        return (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r={big} fill={deep ? MARIGOLD_DEEP : STAPU_MARIGOLD} />
            <circle cx={p.x + 1.5} cy={p.y + 1.8} r={big * 0.72} fill={deep ? MARIGOLD_DARK : MARIGOLD_DEEP} opacity={0.55} />
            {/* Petal ruffle and a highlight from the low sun on the left. */}
            <circle cx={p.x} cy={p.y} r={big * 0.86} fill="none" stroke="rgba(120, 50, 0, 0.28)" strokeWidth={1.1} strokeDasharray="1.6 1.4" />
            <circle cx={p.x - big * 0.38} cy={p.y - big * 0.36} r={big * 0.3} fill="rgba(255, 244, 200, 0.6)" />
          </g>
        );
      })}
      {/* Mango leaves at the tie points. */}
      {[{ x: x0, y: y0 }, { x: x1, y: y1 }].map((p, i) => (
        <g key={`l${i}`} transform={`translate(${p.x} ${p.y})`}>
          <path d="M0 0 C -5 9, -4 22, 0 30 C 4 22, 5 9, 0 0 Z" fill={LEAF[1]} transform="rotate(-18)" />
          <path d="M0 0 C -5 9, -4 22, 0 30 C 4 22, 5 9, 0 0 Z" fill={LEAF[2]} transform="rotate(16)" />
          <circle r={4} fill={MARIGOLD_DARK} />
        </g>
      ))}
    </g>
  );
}

function Garland() {
  return (
    <svg className="slg-garland" viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden="true">
      <Swag x0={0} y0={10} x1={250} y1={14} sag={62} seed={3} />
      <Swag x0={250} y0={14} x1={500} y1={8} sag={70} seed={11} />
      <Swag x0={500} y0={8} x1={750} y1={14} sag={64} seed={19} />
      <Swag x0={750} y0={14} x1={1000} y1={6} sag={58} seed={27} />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Bougainvillea over the wall
// ---------------------------------------------------------------------------

interface Bract { x: number; y: number; a: number; s: number; c: string }

/** Clusters of three-petalled bracts along a drooping vine. */
const BOUGAIN_BRACTS: Bract[] = (() => {
  const r = rand(41);
  const out: Bract[] = [];
  const vine: [number, number][] = [[372, 6], [300, 22], [230, 40], [168, 70], [120, 112], [96, 160]];
  for (let k = 0; k < 26; k++) {
    const u = k / 25;
    const t = u * (vine.length - 1);
    const i = Math.min(vine.length - 2, Math.floor(t));
    const f = t - i;
    const bx = vine[i][0] + (vine[i + 1][0] - vine[i][0]) * f;
    const by = vine[i][1] + (vine[i + 1][1] - vine[i][1]) * f;
    const cluster = 3 + Math.floor(r() * 4);
    for (let j = 0; j < cluster; j++) {
      out.push({
        x: bx + (r() - 0.5) * 46,
        y: by + (r() - 0.2) * 40,
        a: r() * 360,
        s: 0.75 + r() * 0.55,
        c: BOUGAIN[Math.floor(r() * BOUGAIN.length)],
      });
    }
  }
  return out;
})();

const BOUGAIN_LEAVES = (() => {
  const r = rand(77);
  return Array.from({ length: 40 }, () => ({ x: 70 + r() * 300, y: r() * 170, a: r() * 360, s: 0.7 + r() * 0.6, c: LEAF[Math.floor(r() * 3)] }));
})();

function Bougainvillea() {
  return (
    <svg className="slg-bougain" viewBox="0 0 380 240" aria-hidden="true">
      <path d="M380 4 C 300 18, 220 34, 168 70 C 130 98, 104 132, 96 170" stroke="#5A3A22" strokeWidth={4} fill="none" strokeLinecap="round" />
      <path d="M232 38 C 210 70, 214 100, 200 128 M 300 20 C 296 50, 304 74, 292 96" stroke="#5A3A22" strokeWidth={2.4} fill="none" strokeLinecap="round" />
      {BOUGAIN_LEAVES.map((l, i) => (
        <path key={`lf${i}`} d="M0 0 C 4 -5, 12 -5, 16 0 C 12 5, 4 5, 0 0 Z" fill={l.c} transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.a.toFixed(0)}) scale(${l.s.toFixed(2)})`} />
      ))}
      <g className="slg-bougain-sway" style={{ transformOrigin: '380px 0px' }}>
        {BOUGAIN_BRACTS.map((b, i) => (
          <g key={i} transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)}) rotate(${b.a.toFixed(0)}) scale(${b.s.toFixed(2)})`}>
            {[0, 120, 240].map(rot => (
              <path key={rot} d="M0 0 C 3 -4, 9 -5, 10 0 C 9 4, 3 4, 0 0 Z" fill={b.c} transform={`rotate(${rot})`} />
            ))}
            <circle r={1.3} fill="#FFF3C8" />
          </g>
        ))}
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The kite in the evening sky
// ---------------------------------------------------------------------------

function FlyingKite() {
  return (
    <svg className="slg-kite" viewBox="0 0 120 240" aria-hidden="true">
      <g transform="translate(60 56) rotate(14)">
        <g className="slg-kite-bob">
          <path d="M0 -40 L 30 0 L 0 40 L -30 0 Z" fill={STAPU_MARIGOLD} />
          <path d="M0 -40 L -30 0 L 0 0 Z" fill={STAPU_KITE_PINK} />
          <path d="M0 0 L 30 0 L 0 40 Z" fill="rgba(0, 0, 0, 0.12)" />
          <path d="M0 -40 L 0 40 M -30 0 Q 0 -9 30 0" stroke="rgba(90, 50, 30, 0.75)" strokeWidth={1.3} fill="none" />
          <path d="M0 -40 L -30 0" stroke="rgba(255, 244, 210, 0.7)" strokeWidth={1.2} />
          <path d="M0 40 L -6 52 L 6 52 Z" fill={STAPU_KITE_GREEN} />
          <path className="slg-kite-tail" d="M0 52 C -10 70, 12 84, 0 102 C -10 116, 8 128, -2 144" stroke={STAPU_KITE_BLUE} strokeWidth={2.2} fill="none" strokeLinecap="round" />
        </g>
      </g>
      {/* The string, bellying down to the spool far below. */}
      <path d="M62 66 C 74 120, 96 170, 120 236" stroke="rgba(255, 240, 210, 0.55)" strokeWidth={0.8} fill="none" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The champion, drawing the court
// ---------------------------------------------------------------------------

/** The lane champion down on one knee, drawing the court out to the right with a stick of chalk. */
function DrawingChampion({ nodding }: { nodding: boolean }) {
  const skin = SKIN.c;
  const shade = SKIN_SHADE.c;
  const shirt = '#B8402E';
  return (
    <g>
      {/* Long evening shadow, thrown down and to the right. */}
      <path d="M-40 2 L 40 2 L 150 22 L 30 26 Z" fill={SHADOW} />
      {/* Back leg: knee down, shin and foot behind. */}
      <path d="M-12 -44 L -14 -6" stroke={shade} strokeWidth={12} strokeLinecap="round" />
      <path d="M-14 -6 L -52 -4" stroke={shade} strokeWidth={10} strokeLinecap="round" />
      <path d="M-56 -2 L -66 -2" stroke="#2A2220" strokeWidth={6} strokeLinecap="round" />
      {/* Front leg: foot planted, knee up. */}
      <path d="M-6 -46 L 28 -42" stroke={skin} strokeWidth={12} strokeLinecap="round" />
      <path d="M28 -42 L 32 -4" stroke={skin} strokeWidth={10} strokeLinecap="round" />
      <path d="M31 -40 L 34 -8" stroke={RIM} strokeWidth={1.6} strokeLinecap="round" opacity={0.7} />
      <path d="M28 0 L 44 0" stroke="#2A2220" strokeWidth={5.5} strokeLinecap="round" />
      {/* Shorts. */}
      <path d="M-24 -56 L 8 -58 L 12 -38 L -4 -36 L -24 -40 Z" fill={STAPU_DUSK_INDIGO} />
      {/* Shirt with the number 1, leaning forward over the chalk. */}
      <path d="M-24 -52 C -26 -80, -14 -106, 8 -110 C 26 -112, 34 -96, 24 -58 Z" fill={shirt} />
      <path d="M-24 -52 C -26 -80, -16 -104, 0 -110 C -10 -92, -12 -72, -10 -54 Z" fill="rgba(0, 0, 0, 0.16)" />
      <path d="M-18 -98 C -24 -84, -24 -70, -22 -56" stroke={RIM} strokeWidth={1.8} fill="none" opacity={0.75} />
      <text x={6} y={-70} textAnchor="middle" fontSize={14} fontWeight={800} fill="rgba(244, 239, 230, 0.92)" fontFamily="var(--font-space-grotesk), sans-serif">1</text>
      {/* Resting arm on the knee. */}
      <path d="M2 -100 L 18 -66 L 28 -48" stroke={shirt} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx={29} cy={-46} r={5} fill={skin} />
      {/* The drawing arm: sweeps the chalk out along the floor. */}
      <g className="slg-draw-arm" style={{ transformOrigin: '18px -100px' }}>
        <path d="M18 -100 L 48 -70 L 76 -16" stroke={shirt} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M48 -70 L 76 -16" stroke={skin} strokeWidth={7.5} strokeLinecap="round" />
        <circle cx={78} cy={-12} r={5.4} fill={skin} />
        {/* The chalk stick, and its fresh dust. */}
        <path d="M80 -14 L 88 -2" stroke={STAPU_CHALK} strokeWidth={4.2} strokeLinecap="round" />
        <g className="slg-dust">
          <circle cx={92} cy={-2} r={3.2} fill="rgba(255, 255, 255, 0.7)" />
          <circle cx={98} cy={-6} r={2.2} fill="rgba(255, 255, 255, 0.55)" />
          <circle cx={86} cy={-7} r={1.8} fill="rgba(255, 255, 255, 0.5)" />
        </g>
      </g>
      {/* The head bends over the work; it lifts to nod when a box closes. */}
      <g className={nodding ? 'slg-nod' : undefined} style={{ transformOrigin: '14px -112px' }}>
        <Head
          x={22} y={-128} r={17} skin={skin} shade={shade} dir={1} smile="smirk"
          hair={(
            <g>
              <path d="M5 -134 C 6 -150, 26 -154, 38 -146 C 42 -142, 42 -136, 40 -133 Z" fill={STAPU_TERRACOTTA} />
              <path d="M8 -138 L -10 -134 Q -8 -130 4 -132 Z" fill="#9C4A2A" />
              <circle cx={22} cy={-149} r={2} fill="#9C4A2A" />
            </g>
          )}
        />
        <g transform="translate(0 12)">
          <g className="slg-crown">
            <path d="M8 -168 L 12 -182 L 19 -173 L 24 -186 L 29 -173 L 36 -182 L 38 -168 Z" fill={STAPU_MARIGOLD} stroke="#B9822A" strokeWidth={1} strokeLinejoin="round" />
            <circle cx={24} cy={-187} r={2.2} fill="#FFF3C8" />
          </g>
        </g>
      </g>
    </g>
  );
}

/** Bottom left: the champion and the chalk line they are drawing out toward the court. */
function ChampionDrawingScene({ nodding }: { nodding: boolean }) {
  const r = rand(5);
  const dust = Array.from({ length: 14 }, (_, i) => ({ x: 176 + i * 14 + r() * 8, y: 252 + (r() - 0.5) * 6, s: 1 + r() * 1.6 }));
  return (
    <svg className="slg-champ" viewBox="0 0 400 280" preserveAspectRatio="xMinYMax meet" aria-hidden="true">
      <defs>
        <linearGradient id="slg-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="rgba(255, 255, 255, 0.95)" />
          <stop offset="0.7" stopColor="rgba(255, 255, 255, 0.75)" />
          <stop offset="1" stopColor="rgba(255, 255, 255, 0)" />
        </linearGradient>
      </defs>
      {/* The fresh chalk line, running out toward the court, with tick marks every step. */}
      <path d="M170 254 L 400 250" stroke="url(#slg-line)" strokeWidth={4.2} strokeLinecap="round" />
      <path d="M172 257 L 396 254" stroke="rgba(255, 255, 255, 0.28)" strokeWidth={7} strokeLinecap="round" strokeDasharray="2 7" />
      {[218, 262, 306, 350].map((x, i) => (
        <path key={x} d={`M${x} ${246 - i * 0.2} L ${x + 1} ${259 - i * 0.2}`} stroke={`rgba(255, 255, 255, ${0.8 - i * 0.15})`} strokeWidth={2.6} strokeLinecap="round" />
      ))}
      {dust.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.s} fill="rgba(255, 255, 255, 0.4)" />)}
      {/* The box of chalk, its lid open. */}
      <g transform="translate(34 258)">
        <path d="M-6 0 L 54 0 L 72 18 L 12 18 Z" fill={SHADOW} />
        <path d="M0 -22 L 46 -22 L 46 0 L 0 0 Z" fill="#C9A06A" />
        <path d="M0 -22 L 46 -22 L 46 -16 L 0 -16 Z" fill="#B58A54" />
        <path d="M0 -22 L -10 -40 L 36 -40 L 46 -22 Z" fill="#D9B47E" />
        {[STAPU_CHALK, STAPU_KITE_PINK, STAPU_CHALK, STAPU_KITE_BLUE, STAPU_MARIGOLD].map((c, i) => (
          <path key={i} d={`M${7 + i * 8} -20 L ${9 + i * 8} -30`} stroke={c} strokeWidth={4} strokeLinecap="round" />
        ))}
        <path d="M0 -22 L 46 -22" stroke="rgba(255, 245, 225, 0.6)" strokeWidth={1.2} />
      </g>
      <g transform="translate(150 258) scale(1.08)">
        <DrawingChampion nodding={nodding} />
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The friends and the bicycle
// ---------------------------------------------------------------------------

function Wheel({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#222033" strokeWidth={4.5} />
      <circle cx={cx} cy={cy} r={r - 3} fill="none" stroke="rgba(255, 230, 180, 0.35)" strokeWidth={1} />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI;
        return <path key={i} d={`M${cx - Math.cos(a) * (r - 3)} ${cy - Math.sin(a) * (r - 3)} L ${cx + Math.cos(a) * (r - 3)} ${cy + Math.sin(a) * (r - 3)}`} stroke="rgba(220, 210, 190, 0.55)" strokeWidth={0.8} />;
      })}
      <circle cx={cx} cy={cy} r={2.6} fill="#BDB6A8" />
    </g>
  );
}

/** A boy perched on the bicycle's carrier, swinging his legs; arms up for a cheer. */
function BicycleBoy({ cheering }: { cheering: boolean }) {
  const skin = SKIN.a;
  const shade = SKIN_SHADE.a;
  return (
    <g>
      <path d="M-74 2 L 46 2 L 140 20 L -10 22 Z" fill={SHADOW} />
      <Wheel cx={-48} cy={-26} r={26} />
      <Wheel cx={36} cy={-26} r={26} />
      {/* Frame: a black roadster, chain guard and carrier. */}
      <path d="M-48 -26 L -16 -62 L 24 -62 L 36 -26 M -16 -62 L -6 -26 L 36 -26 M -6 -26 L -48 -26" stroke="#2B2A3E" strokeWidth={4} strokeLinejoin="round" fill="none" />
      <path d="M-14 -30 L 6 -22 L -10 -20 Z" fill="#3A384F" />
      <path d="M24 -62 L 30 -78 M 22 -80 L 40 -78" stroke="#2B2A3E" strokeWidth={3.5} strokeLinecap="round" />
      <path d="M-16 -62 L -22 -72 M -32 -74 L -14 -72" stroke="#2B2A3E" strokeWidth={4} strokeLinecap="round" />
      <path d="M-62 -62 L -30 -62" stroke="#2B2A3E" strokeWidth={3} />
      <path d="M-24 -62 L 22 -62" stroke="rgba(255, 220, 160, 0.4)" strokeWidth={1} />
      {/* The boy on the carrier. */}
      <g className={cheering ? 'slg-hop' : 'slg-idle'} style={{ transformOrigin: '-46px -64px' }}>
        <path d="M-42 -70 L -34 -48 L -40 -28" stroke={skin} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" className="slg-swing" style={{ transformOrigin: '-42px -70px' }} />
        <path d="M-56 -68 L -60 -44" stroke={shade} strokeWidth={9} strokeLinecap="round" />
        <path d="M-64 -66 Q -50 -76 -32 -70 L -34 -60 Q -50 -58 -64 -60 Z" fill={STAPU_DUSK_INDIGO} />
        <path d="M-62 -66 C -66 -94, -58 -112, -46 -114 C -32 -116, -28 -100, -32 -68 Z" fill="#2F8F8B" />
        <path d="M-36 -110 C -30 -100, -30 -84, -32 -70" stroke={RIM} strokeWidth={1.6} fill="none" opacity={0.6} />
        {cheering ? (
          <g>
            <path d="M-56 -106 L -66 -136" stroke="#2F8F8B" strokeWidth={8} strokeLinecap="round" />
            <circle cx={-67} cy={-139} r={4.6} fill={skin} />
            <path d="M-38 -106 L -26 -136" stroke="#2F8F8B" strokeWidth={8} strokeLinecap="round" />
            <circle cx={-25} cy={-139} r={4.6} fill={skin} />
          </g>
        ) : (
          <path d="M-38 -104 L -26 -84 L -16 -66" stroke="#2F8F8B" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        )}
        <Head
          x={-48} y={-130} r={15} skin={skin} shade={shade} dir={-1}
          hair={<path d="M-64 -134 C -64 -148, -50 -152, -38 -147 C -32 -144, -32 -138, -33 -134 C -42 -140, -54 -140, -60 -134 Z" fill={HAIR} />}
        />
      </g>
    </g>
  );
}

/** A girl holding the kite's spool (charkhi), the string rising out of frame; arms up for a cheer. */
function SpoolGirl({ cheering }: { cheering: boolean }) {
  const skin = SKIN.b;
  const shade = SKIN_SHADE.b;
  return (
    <g>
      <path d="M-20 2 L 20 2 L 100 18 L 0 20 Z" fill={SHADOW} />
      <path d="M-8 -48 L -10 -2 M 8 -48 L 10 -2" stroke={skin} strokeWidth={8} strokeLinecap="round" />
      <path d="M-16 0 L -6 0 M 6 0 L 16 0" stroke="#8C2F4E" strokeWidth={5} strokeLinecap="round" />
      {/* A pavadai skirt and blouse, the sun catching the hem. */}
      <path d="M-26 -40 L 26 -40 L 20 -84 L -20 -84 Z" fill={STAPU_KITE_GREEN} />
      <path d="M-26 -40 L 26 -40" stroke={STAPU_MARIGOLD} strokeWidth={4} />
      <path d="M-26 -40 L -20 -84 L -10 -84 L -14 -40 Z" fill="rgba(0, 0, 0, 0.14)" />
      <path d="M-18 -84 C -20 -106, -10 -120, 0 -120 C 12 -120, 20 -106, 18 -84 Z" fill={STAPU_KITE_PINK} />
      <path d="M-16 -110 C -20 -100, -20 -92, -18 -84" stroke={RIM} strokeWidth={1.5} fill="none" opacity={0.7} />
      {cheering ? (
        <g>
          <path d="M-12 -112 L -22 -142" stroke={skin} strokeWidth={6.5} strokeLinecap="round" />
          <path d="M12 -112 L 22 -142" stroke={skin} strokeWidth={6.5} strokeLinecap="round" />
          <g transform="translate(24 -150) rotate(20)">
            <ellipse rx={9} ry={6} fill="#B9822A" />
            <ellipse rx={5} ry={3.4} fill="#F3D9A0" />
          </g>
        </g>
      ) : (
        <g>
          <path d="M-12 -110 L -10 -92 L 0 -86" stroke={skin} strokeWidth={6.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M12 -110 L 12 -92 L 4 -86" stroke={skin} strokeWidth={6.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          {/* The spool: a wooden drum between two handles. */}
          <g transform="translate(2 -88)">
            <path d="M-12 -2 L -18 -2 M 12 -2 L 18 -2" stroke="#7A4A2A" strokeWidth={3} strokeLinecap="round" />
            <rect x={-11} y={-10} width={22} height={16} rx={3} fill="#B9822A" />
            <path d="M-9 -6 L 9 -6 M -9 -2 L 9 -2 M -9 2 L 9 2" stroke="#F3D9A0" strokeWidth={1.4} />
          </g>
          <path d="M2 -96 C 10 -150, 30 -200, 60 -280" stroke="rgba(255, 240, 210, 0.6)" strokeWidth={0.8} fill="none" />
        </g>
      )}
      <path d="M-8 -150 C -16 -136, -16 -124, -12 -112" stroke={HAIR} strokeWidth={6} strokeLinecap="round" fill="none" />
      <circle cx={-12} cy={-112} r={3.4} fill={STAPU_MARIGOLD} />
      <Head
        x={0} y={-138} r={15} skin={skin} shade={shade} dir={-1}
        hair={<path d="M-16 -140 C -16 -156, -2 -160, 10 -154 C 16 -150, 16 -144, 14 -140 C 6 -148, -6 -148, -12 -140 Z" fill={HAIR} />}
      />
    </g>
  );
}

function FriendsScene({ cheering, leaning }: { cheering: boolean; leaning: boolean }) {
  return (
    <svg className="slg-friends" viewBox="0 0 320 300" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
      <g className="slg-lean" style={{ transformOrigin: '160px 290px', transform: leaning ? 'rotate(-4deg)' : undefined }}>
        <g transform="translate(110 292)"><BicycleBoy cheering={cheering} /></g>
        <g className={cheering ? 'slg-hop slg-hop-late' : 'slg-idle slg-idle-late'} style={{ transformOrigin: '250px 292px' }}>
          <g transform="translate(250 292)"><SpoolGirl cheering={cheering} /></g>
        </g>
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The story banner
// ---------------------------------------------------------------------------

export const GOLDEN_STORY_LINE = 'The champion draws a bigger court';

function StoryBanner() {
  return (
    <div className="slg-story" data-testid="stapu-story">
      <svg viewBox="0 0 520 96" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}>
        {/* A sweep of chalk on dark slate, ragged at the ends. */}
        <path d="M14 18 C 120 8, 400 6, 506 16 L 512 78 C 400 90, 120 90, 8 80 Z" fill="rgba(30, 36, 34, 0.86)" />
        <path className="slg-story-rule" d="M44 74 C 160 66, 360 66, 476 72" stroke={STAPU_MARIGOLD} strokeWidth={3} fill="none" strokeLinecap="round" />
      </svg>
      <p className="slg-story-eyebrow">LEVEL 2 · THE BIG COURT</p>
      <p className="slg-story-text">{GOLDEN_STORY_LINE}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Light and styles
// ---------------------------------------------------------------------------

const MOTES = (() => {
  const r = rand(91);
  return Array.from({ length: 18 }, () => ({
    left: 4 + r() * 60, top: 18 + r() * 70, size: 2 + r() * 3.5, delay: -r() * 12, dur: 9 + r() * 8,
  }));
})();

const GOLDEN_CSS = `
.slg-root { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.slg-grade { position: absolute; inset: 0; mix-blend-mode: soft-light;
  background: linear-gradient(200deg, rgba(255, 150, 70, 0.55) 0%, rgba(255, 170, 80, 0.42) 40%, rgba(200, 80, 60, 0.5) 100%); }
.slg-warm { position: absolute; inset: 0;
  background:
    radial-gradient(ellipse 70% 60% at 0% 0%, rgba(255, 196, 120, 0.4), rgba(255, 196, 120, 0) 70%),
    linear-gradient(to top, rgba(232, 120, 50, 0.22), rgba(245, 185, 58, 0.08) 22%, rgba(245, 185, 58, 0) 40%),
    linear-gradient(to bottom, rgba(120, 50, 70, 0.28), rgba(120, 50, 70, 0) 22%),
    radial-gradient(ellipse 78% 72% at 50% 52%, rgba(0, 0, 0, 0) 56%, rgba(46, 16, 6, 0.24) 84%, rgba(46, 16, 6, 0.48) 100%); }
.slg-kerb { position: absolute; left: 0; right: 0; bottom: 0; height: 5%;
  background: linear-gradient(to top, rgba(200, 100, 60, 0.3), rgba(200, 100, 60, 0)); }
.slg-sun { position: absolute; left: -16vmax; top: -16vmax; width: 50vmax; height: 50vmax; border-radius: 50%; mix-blend-mode: screen;
  background: radial-gradient(circle, rgba(255, 240, 200, 0.95) 0%, rgba(255, 196, 110, 0.55) 20%, rgba(255, 150, 70, 0.18) 44%, rgba(255, 150, 70, 0) 66%); }
.slg-rays { position: absolute; left: 0; top: 0; width: 80vw; height: 90vh; mix-blend-mode: screen; animation: slg-rays 10s ease-in-out infinite; }
.slg-ray { position: absolute; left: 0; top: 0; height: 10vh; width: 120%; transform-origin: 0 0;
  background: linear-gradient(to right, rgba(255, 210, 140, 0.2), rgba(255, 210, 140, 0) 85%); filter: blur(7px); }
.slg-mote { position: absolute; border-radius: 50%; background: rgba(255, 226, 150, 0.85); box-shadow: 0 0 6px 2px rgba(255, 196, 90, 0.5);
  mix-blend-mode: screen; animation: slg-mote linear infinite; }
.slg-grain { position: absolute; inset: 0; background-image: ${GRAIN}; background-size: 160px 160px; opacity: 0.1; mix-blend-mode: overlay; }
.slg-garland { position: absolute; left: 26vw; right: 20vw; top: calc(4px + env(safe-area-inset-top, 0px)); height: 12vh; min-height: 70px; width: auto;
  filter: drop-shadow(0 6px 6px rgba(60, 20, 0, 0.3)); overflow: visible; }
.slg-bougain { position: absolute; right: 0; top: env(safe-area-inset-top, 0px); width: clamp(220px, 30vw, 480px); height: auto; overflow: visible;
  filter: drop-shadow(0 8px 10px rgba(40, 10, 10, 0.3)); }
.slg-kite { position: absolute; right: calc(18px + 262px + 3vw); top: calc(110px + env(safe-area-inset-top, 0px)); width: clamp(64px, 6vw, 100px); height: auto; overflow: visible;
  filter: drop-shadow(0 8px 10px rgba(40, 10, 4, 0.25)); }
.slg-champ { position: absolute; left: 0; bottom: env(safe-area-inset-bottom, 0px); width: clamp(240px, 32vw, 520px); height: auto; overflow: visible;
  filter: drop-shadow(0 6px 16px rgba(30, 10, 2, 0.35)); }
.slg-friends { position: absolute; right: 0; bottom: env(safe-area-inset-bottom, 0px); width: clamp(190px, 25vw, 420px); height: auto; overflow: visible;
  filter: drop-shadow(0 6px 16px rgba(30, 10, 2, 0.35)); }
.slg-story { position: absolute; left: 50%; top: 32%; width: min(520px, calc(100% - 28px)); aspect-ratio: 520 / 96; transform: translate(-50%, -50%);
  display: flex; flex-direction: column; align-items: center; justify-content: center; padding-bottom: 6px;
  animation: slg-story 3600ms ease-in-out 1 both; }
.slg-story-eyebrow { position: relative; font-family: var(--font-inter), Inter, system-ui, sans-serif; font-size: clamp(9px, 2.2vw, 11px); font-weight: 800; letter-spacing: 0.24em; color: ${STAPU_MARIGOLD}; }
.slg-story-text { position: relative; font-family: ${CHALK_HAND}; font-weight: 700; font-size: clamp(18px, 4.6vw, 27px); line-height: 1.1; color: ${STAPU_CHALK};
  text-shadow: 0 0 10px rgba(255, 255, 255, 0.35); margin-top: 2px; white-space: nowrap;
  clip-path: inset(0 100% 0 0); animation: slg-write 1400ms 250ms steps(28, end) 1 forwards; }
.slg-story-rule { stroke-dasharray: 440; stroke-dashoffset: 440; animation: slg-rule 900ms 1300ms ease-out 1 forwards; }
.slg-swag { animation: slg-swag 6s ease-in-out infinite; }
.slg-bougain-sway { animation: slg-bsway 7s ease-in-out infinite; }
.slg-kite-bob { animation: slg-kite 4.4s ease-in-out infinite; transform-origin: 0 0; }
.slg-kite-tail { animation: slg-tail 2.2s ease-in-out infinite; transform-origin: 0 52px; }
.slg-draw-arm { animation: slg-draw 2.6s ease-in-out infinite; }
.slg-dust { animation: slg-dust 2.6s ease-in-out infinite; transform-origin: 90px -4px; }
.slg-nod { animation: slg-nod 760ms ease-in-out 1; }
.slg-crown { animation: slg-crown 3.2s ease-in-out infinite; }
.slg-idle { animation: slg-idle 4.6s ease-in-out infinite; }
.slg-idle-late { animation-delay: -2s; }
.slg-hop { animation: slg-hop 520ms ease-out 2; }
.slg-hop-late { animation-delay: 120ms; }
.slg-swing { animation: slg-swing 1.8s ease-in-out infinite; }
.slg-lean { transition: transform 260ms ease-out; }
.slg-cheering .slg-swag { animation: slg-swag-cheer 1100ms ease-out 1; }
@keyframes slg-rays { 0%, 100% { opacity: 0.7; } 50% { opacity: 1; } }
@keyframes slg-mote { 0% { transform: translate(0, 0); opacity: 0; } 15% { opacity: 1; } 85% { opacity: 0.8; } 100% { transform: translate(40px, -90px); opacity: 0; } }
@keyframes slg-swag { 0%, 100% { transform: rotate(-0.8deg); } 50% { transform: rotate(0.8deg); } }
@keyframes slg-swag-cheer { 0%, 100% { transform: translateY(0); } 25% { transform: translateY(-6px); } 55% { transform: translateY(3px); } }
@keyframes slg-bsway { 0%, 100% { transform: rotate(-1.2deg); } 50% { transform: rotate(1.4deg); } }
@keyframes slg-kite { 0%, 100% { transform: translate(0, 0) rotate(-4deg); } 50% { transform: translate(-4px, 5px) rotate(5deg); } }
@keyframes slg-tail { 0%, 100% { transform: skewX(-10deg); } 50% { transform: skewX(12deg); } }
@keyframes slg-draw { 0%, 100% { transform: rotate(-5deg); } 50% { transform: rotate(6deg); } }
@keyframes slg-dust { 0%, 100% { opacity: 0.2; transform: scale(0.7); } 50% { opacity: 1; transform: scale(1.25); } }
@keyframes slg-nod { 0%, 100% { transform: rotate(0); } 30% { transform: rotate(-12deg); } 60% { transform: rotate(4deg); } }
@keyframes slg-crown { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
@keyframes slg-idle { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-1.5px); } }
@keyframes slg-hop { 0%, 100% { transform: translateY(0); } 40% { transform: translateY(-12px); } }
@keyframes slg-swing { 0%, 100% { transform: rotate(-8deg); } 50% { transform: rotate(10deg); } }
@keyframes slg-story { 0% { opacity: 0; transform: translate(-50%, -42%) scale(0.96); } 10% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  82% { opacity: 1; transform: translate(-50%, -50%) scale(1); } 100% { opacity: 0; transform: translate(-50%, -56%) scale(1); } }
@keyframes slg-write { to { clip-path: inset(0 0 0 0); } }
@keyframes slg-rule { to { stroke-dashoffset: 0; } }
@media (max-aspect-ratio: 1/1) {
  .slg-champ { width: 44vw; }
  .slg-friends { width: 36vw; }
  .slg-garland { display: none; }
  .slg-bougain { width: 46vw; }
  .slg-kite { right: 22px; top: calc(268px + env(safe-area-inset-top, 0px)); width: 58px; }
  .slg-rays { width: 100vw; height: 60vh; }
  .slg-story { top: 40%; }
}
@media (prefers-reduced-motion: reduce) {
  .slg-rays, .slg-mote, .slg-swag, .slg-bougain-sway, .slg-kite-bob, .slg-kite-tail, .slg-draw-arm, .slg-dust, .slg-nod, .slg-crown,
  .slg-idle, .slg-hop, .slg-swing, .slg-cheering .slg-swag { animation: none; }
  .slg-story { animation: slg-story 3600ms linear 1 both; }
  .slg-story-text { animation: none; clip-path: none; }
  .slg-story-rule { animation: none; stroke-dashoffset: 0; }
  .slg-lean { transition: none; }
}
`;

export interface StapuLaneGoldenProps {
  cheering: boolean;
  leaning: boolean;
  nodding: boolean;
  /** Bumps to play the story moment (a new leg); 0 shows nothing. */
  storyKey: number;
}

/** The whole illustrated lane for Level 2. */
export default function StapuLaneGolden({ cheering, leaning, nodding, storyKey }: StapuLaneGoldenProps): React.ReactElement {
  return (
    <div className={`slg-root${cheering ? ' slg-cheering' : ''}`} aria-hidden="true" data-testid="stapu-lane-golden">
      <style dangerouslySetInnerHTML={{ __html: GOLDEN_CSS }} />
      <div className="slg-grade" />
      <div className="slg-warm" />
      <div className="slg-kerb" />
      <div className="slg-sun" />
      <div className="slg-rays">
        {[14, 23, 33, 44].map((deg, i) => (
          <div key={i} className="slg-ray" style={{ transform: `rotate(${deg}deg)`, opacity: [0.95, 0.65, 0.8, 0.5][i] }} />
        ))}
      </div>
      {MOTES.map((m, i) => (
        <span
          key={i}
          className="slg-mote"
          style={{ left: `${m.left}%`, top: `${m.top}%`, width: m.size, height: m.size, animationDelay: `${m.delay}s`, animationDuration: `${m.dur}s` }}
        />
      ))}

      <Garland />
      <Bougainvillea />
      <FlyingKite />

      <ChampionDrawingScene nodding={nodding} />
      <FriendsScene cheering={cheering} leaning={leaning} />

      {storyKey > 0 && <StoryBanner key={storyKey} />}

      <div className="slg-grain" />
    </div>
  );
}
