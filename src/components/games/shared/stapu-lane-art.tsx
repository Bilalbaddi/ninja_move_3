'use client';

/**
 * stapu-lane-art.tsx — the illustrated summer lane around the player
 * (Level 1, Lane Practice: "a small court to warm up").
 *
 * The player's room becomes the lane on a summer-holiday afternoon. Only the
 * edges are painted; the middle of the screen, the body and the floor court
 * stay clear:
 *
 *   top      a neem branch with drooping leaves (left), a smaller one with a
 *            paper kite caught in it (right), a string of paper bunting
 *            between them, warm sun breaking through at the top right
 *   bottom-L two friends on a house step (otla), watching; they cheer on a
 *            clean round and lean in on a slip
 *   bottom-R the lane champion leaning on the electric pole, arms folded,
 *            a little gold crown; the champion nods at a clean round
 *   all      a warm golden-hour grade over the feed, dappled leaf light at
 *            the bottom corners, a fine film grain
 *
 * Pure SVG and CSS, drawn once; only cheap transforms animate. Every motion
 * stops under prefers-reduced-motion.
 */
import React from 'react';
import {
  STAPU_CHALK, STAPU_DUSK_INDIGO, STAPU_KITE_BLUE, STAPU_KITE_GREEN, STAPU_KITE_PINK, STAPU_MARIGOLD,
  STAPU_TERRACOTTA,
} from '@/lib/stapu/stapu-palette';

// ---------------------------------------------------------------------------
// Palette for the illustration (story art only)
// ---------------------------------------------------------------------------

export const LEAF = ['#2E6B3A', '#3D8546', '#56A04E', '#78B85A'];
const BARK_DARK = '#4A3020';
const BARK = '#6B4630';
const BARK_LIGHT = '#9A6B45';
export const HAIR = '#1F1A24';
export const SKIN = { a: '#B97A52', b: '#C98B5E', c: '#A86B45' };
export const SKIN_SHADE = { a: '#9A6140', b: '#A9714A', c: '#8A5435' };
const BLUSH = 'rgba(224, 112, 90, 0.35)';
export const RIM = 'rgba(255, 226, 170, 0.75)';
const WALL = '#78B9B2';
const WALL_SHADE = '#5E9F99';
const STEP_TOP = '#E6D7B8';
const STEP_FRONT = '#C9B48F';
const POLE = '#B9B3A6';
const POLE_SHADE = '#938C7E';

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
// Neem leaves
// ---------------------------------------------------------------------------

interface Leaflet { x: number; y: number; a: number; s: number; c: string }
interface Frond { bx: number; by: number; ex: number; ey: number; leaflets: Leaflet[]; delay: number; dur: number }

/** A neem frond: a drooping stalk with alternating pointed leaflets. */
function makeFrond(r: () => number, bx: number, by: number, angleDeg: number, len: number, light: number): Frond {
  const a = (angleDeg * Math.PI) / 180;
  const ex = bx + Math.cos(a) * len;
  const ey = by + Math.sin(a) * len;
  const n = 12 + Math.floor(r() * 5);
  const leaflets: Leaflet[] = [];
  for (let i = 1; i <= n; i++) {
    const u = i / (n + 1);
    // A slight droop along the stalk.
    const x = bx + (ex - bx) * u + Math.sin(u * Math.PI) * 6;
    const y = by + (ey - by) * u + Math.sin(u * Math.PI) * 4;
    const side = i % 2 === 0 ? 1 : -1;
    const spread = (48 + r() * 18) * side;
    const s = (0.95 + 0.7 * Math.sin(u * Math.PI)) * (0.95 + r() * 0.3);
    const ci = Math.min(LEAF.length - 1, Math.max(0, Math.floor(light + r() * 2 - 0.5)));
    leaflets.push({ x, y, a: angleDeg + spread, s, c: LEAF[ci] });
  }
  // The tip leaflet.
  leaflets.push({ x: ex, y: ey, a: angleDeg, s: 1.15, c: LEAF[Math.min(3, Math.floor(light))] });
  return { bx, by, ex, ey, leaflets, delay: -r() * 6, dur: 5 + r() * 3 };
}

/** One leaflet: a pointed, slightly serrated blade with a midrib, pointing along +x. */
const LEAFLET_PATH = 'M0 0 C 5 -5.2, 14 -5.6, 22 -0.6 C 14 4.6, 5 4.4, 0 0 Z';

function FrondView({ f }: { f: Frond }) {
  return (
    <g className="sla-sway" style={{ transformOrigin: `${f.bx}px ${f.by}px`, animationDelay: `${f.delay}s`, animationDuration: `${f.dur}s` }}>
      <path d={`M${f.bx} ${f.by} Q ${(f.bx + f.ex) / 2 + 6} ${(f.by + f.ey) / 2 + 4} ${f.ex} ${f.ey}`} stroke="#3B5A2A" strokeWidth={1.4} fill="none" />
      {f.leaflets.map((l, i) => (
        <g key={i} transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.a.toFixed(1)}) scale(${l.s.toFixed(2)})`}>
          <path d={LEAFLET_PATH} fill={l.c} />
          <path d="M1 0 L 19 -0.4" stroke="rgba(20, 50, 20, 0.35)" strokeWidth={0.6} />
          <path d="M3 -2.2 C 9 -4.4, 15 -4, 20 -1" stroke="rgba(230, 255, 190, 0.22)" strokeWidth={0.8} fill="none" />
        </g>
      ))}
    </g>
  );
}

interface CanopySpec {
  seed: number;
  /** The branch, as a list of points; leaves hang from it. */
  branch: [number, number][];
  fronds: number;
}

function buildCanopy(spec: CanopySpec): Frond[] {
  const r = rand(spec.seed);
  const out: Frond[] = [];
  const pts = spec.branch;
  for (let i = 0; i < spec.fronds; i++) {
    const u = (i + 0.5) / spec.fronds;
    const t = u * (pts.length - 1);
    const k = Math.min(pts.length - 2, Math.floor(t));
    const f = t - k;
    const bx = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f;
    const by = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f;
    // Fronds droop: mostly downward, fanning a little, longer toward the tip.
    const angle = 70 + (r() - 0.5) * 80;
    const len = 58 + r() * 46 + u * 22;
    out.push(makeFrond(r, bx, by, angle, len, 0.6 + u * 2.2 + r() * 0.6));
  }
  return out;
}

const LEFT_BRANCH: [number, number][] = [[-10, 22], [120, 40], [250, 62], [380, 70], [520, 54]];
const RIGHT_BRANCH: [number, number][] = [[-10, 18], [110, 36], [230, 44], [330, 30]];
const LEFT_FRONDS = buildCanopy({ seed: 7, branch: LEFT_BRANCH, fronds: 40 });
const RIGHT_FRONDS = buildCanopy({ seed: 31, branch: RIGHT_BRANCH, fronds: 26 });

function branchPath(pts: [number, number][], w0: number, w1: number): string {
  // A tapering branch: the top edge forward, the bottom edge back.
  const top: string[] = [];
  const bot: string[] = [];
  pts.forEach(([x, y], i) => {
    const w = w0 + (w1 - w0) * (i / (pts.length - 1));
    top.push(`${x} ${y - w / 2}`);
    bot.unshift(`${x} ${y + w / 2}`);
  });
  return `M${top.join(' L ')} L ${bot.join(' L ')} Z`;
}

function Canopy({ fronds, branch, w0, w1, id }: { fronds: Frond[]; branch: [number, number][]; w0: number; w1: number; id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-bark`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={BARK_LIGHT} />
          <stop offset="0.45" stopColor={BARK} />
          <stop offset="1" stopColor={BARK_DARK} />
        </linearGradient>
      </defs>
      {/* Back fronds (deeper green) sit behind the branch. */}
      <g opacity={0.85}>{fronds.filter((_, i) => i % 3 === 0).map((f, i) => <FrondView key={`b${i}`} f={f} />)}</g>
      <path d={branchPath(branch, w0, w1)} fill={`url(#${id}-bark)`} />
      <path d={`M${branch.map(([x, y], i) => `${x} ${y - (w0 + (w1 - w0) * (i / (branch.length - 1))) / 2 + 1.5}`).join(' L ')}`} stroke="rgba(255, 220, 170, 0.35)" strokeWidth={1.2} fill="none" />
      <g>{fronds.filter((_, i) => i % 3 !== 0).map((f, i) => <FrondView key={`f${i}`} f={f} />)}</g>
    </>
  );
}

// ---------------------------------------------------------------------------
// Bunting and the kite
// ---------------------------------------------------------------------------

const BUNTING_COLORS = [STAPU_MARIGOLD, STAPU_KITE_PINK, STAPU_CHALK, STAPU_KITE_GREEN, STAPU_KITE_BLUE, STAPU_TERRACOTTA];

/** A paper flag on the string: two-tone, with the fold catching the light. */
function PaperFlag({ x, y, color, i }: { x: number; y: number; color: string; i: number }) {
  return (
    <g className="sla-flag" style={{ transformOrigin: `${x}px ${y}px`, animationDelay: `${-(i % 5) * 0.8}s` }}>
      <path d={`M${x - 11} ${y} L ${x + 11} ${y} L ${x + 1} ${y + 24} Z`} fill={color} opacity={0.94} />
      <path d={`M${x} ${y} L ${x + 11} ${y} L ${x + 1} ${y + 24} Z`} fill="rgba(0, 0, 0, 0.12)" />
      <path d={`M${x - 11} ${y + 0.6} L ${x + 11} ${y + 0.6}`} stroke="rgba(255, 255, 255, 0.35)" strokeWidth={1.2} />
    </g>
  );
}

function Bunting() {
  // One sagging string across the gap between the two branches (1000 x 120 box).
  const p0 = [0, 18];
  const c = [500, 92];
  const p1 = [1000, 12];
  const at = (u: number) => [
    (1 - u) ** 2 * p0[0] + 2 * (1 - u) * u * c[0] + u * u * p1[0],
    (1 - u) ** 2 * p0[1] + 2 * (1 - u) * u * c[1] + u * u * p1[1],
  ];
  const n = 13;
  return (
    <div className="sla-bunting">
      <svg viewBox="0 0 1000 130" preserveAspectRatio="none" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        <path d={`M${p0.join(' ')} Q ${c.join(' ')} ${p1.join(' ')}`} stroke="rgba(244, 239, 230, 0.75)" strokeWidth={1.3} fill="none" vectorEffect="non-scaling-stroke" />
      </svg>
      {Array.from({ length: n }, (_, i) => {
        const [x, y] = at((i + 0.7) / (n + 0.4));
        return (
          <svg
            key={i}
            viewBox="-12 0 24 26"
            width={24}
            height={26}
            aria-hidden="true"
            style={{ position: 'absolute', left: `calc(${x / 10}% - 12px)`, top: `calc(${(y / 130) * 100}% - 1px)`, overflow: 'visible' }}
          >
            <PaperFlag x={0} y={0} color={BUNTING_COLORS[i % BUNTING_COLORS.length]} i={i} />
          </svg>
        );
      })}
    </div>
  );
}

/** A paper patang caught in the leaves, its tail lifting in the breeze. */
function Kite() {
  return (
    <g transform="translate(60 52) rotate(-18)">
      <g className="sla-kite">
        <path d="M0 -46 L 34 0 L 0 46 L -34 0 Z" fill={STAPU_KITE_PINK} />
        <path d="M0 -46 L 34 0 L 0 0 Z" fill={STAPU_MARIGOLD} />
        <path d="M0 0 L 34 0 L 0 46 Z" fill="rgba(0, 0, 0, 0.1)" />
        <path d="M0 -46 L 0 46 M -34 0 Q 0 -10 34 0" stroke="rgba(90, 50, 30, 0.7)" strokeWidth={1.4} fill="none" />
        <path d="M0 46 L -6 58 L 6 58 Z" fill={STAPU_KITE_GREEN} />
        <path className="sla-tail" d="M0 58 C -10 76, 12 90, 0 108 C -10 122, 8 134, -2 150" stroke={STAPU_KITE_BLUE} strokeWidth={2.2} fill="none" strokeLinecap="round" />
        <path d="M0 -46 C 10 -70, 40 -82, 60 -96" stroke="rgba(244, 239, 230, 0.55)" strokeWidth={0.8} fill="none" />
      </g>
    </g>
  );
}

// ---------------------------------------------------------------------------
// People (flat illustration, lit from the top right)
// ---------------------------------------------------------------------------

/** A head turned three-quarters toward `dir` (+1 right, -1 left). */
export function Head({ x, y, r, skin, shade, dir, hair, smile = 'soft' }: {
  x: number; y: number; r: number; skin: string; shade: string; dir: 1 | -1;
  hair: React.ReactNode; smile?: 'soft' | 'smirk';
}) {
  const ex = x + dir * r * 0.32;
  return (
    <g>
      <circle cx={x - dir * r * 0.82} cy={y + r * 0.08} r={r * 0.22} fill={shade} />
      <circle cx={x} cy={y} r={r} fill={skin} />
      <path d={`M${x - dir * r} ${y} A ${r} ${r} 0 0 ${dir === 1 ? 0 : 1} ${x - dir * r * 0.15} ${y + r * 0.99}`} fill="none" stroke={shade} strokeWidth={r * 0.32} opacity={0.55} />
      {hair}
      <ellipse cx={ex - dir * r * 0.26} cy={y + r * 0.05} rx={r * 0.075} ry={r * 0.11} fill={HAIR} />
      <ellipse cx={ex + dir * r * 0.22} cy={y + r * 0.03} rx={r * 0.07} ry={r * 0.1} fill={HAIR} />
      <ellipse cx={ex + dir * r * 0.05} cy={y + r * 0.36} rx={r * 0.16} ry={r * 0.08} fill={BLUSH} />
      {smile === 'soft' ? (
        <path d={`M${ex - dir * r * 0.18} ${y + r * 0.42} Q ${ex} ${y + r * 0.56} ${ex + dir * r * 0.18} ${y + r * 0.4}`} stroke="#5A2A1E" strokeWidth={r * 0.07} fill="none" strokeLinecap="round" />
      ) : (
        <path d={`M${ex - dir * r * 0.16} ${y + r * 0.46} Q ${ex + dir * r * 0.04} ${y + r * 0.5} ${ex + dir * r * 0.22} ${y + r * 0.36}`} stroke="#5A2A1E" strokeWidth={r * 0.07} fill="none" strokeLinecap="round" />
      )}
      <path d={`M${x + r * 0.5} ${y - r * 0.82} A ${r} ${r} 0 0 1 ${x + r * 0.98} ${y - r * 0.1}`} stroke={RIM} strokeWidth={r * 0.09} fill="none" strokeLinecap="round" />
    </g>
  );
}

/** Friend one: a boy on the step, knees up, arms round his knees (or both up for a cheer). */
function FriendBoy({ cheering }: { cheering: boolean }) {
  const skin = SKIN.a;
  const shade = SKIN_SHADE.a;
  return (
    <g>
      <ellipse cx={18} cy={2} rx={36} ry={5} fill="rgba(40, 24, 10, 0.25)" />
      {/* Legs: thigh up to the knee, shin down to the step. */}
      <path d="M0 -6 L 30 -32" stroke={skin} strokeWidth={13} strokeLinecap="round" />
      <path d="M30 -32 L 40 -2" stroke={skin} strokeWidth={11} strokeLinecap="round" />
      <path d="M33 -30 L 41 -6" stroke={RIM} strokeWidth={1.6} strokeLinecap="round" opacity={0.6} />
      <path d="M33 0 L 50 0" stroke="#3A2A20" strokeWidth={5} strokeLinecap="round" />
      {/* Shorts. */}
      <path d="M-14 -2 Q -14 -20 4 -22 L 22 -24 L 20 -8 Q 6 2 -14 -2 Z" fill={STAPU_DUSK_INDIGO} />
      {/* Shirt. */}
      <path d="M-12 -12 C -16 -40, -10 -58, 6 -62 C 20 -64, 26 -52, 24 -18 Z" fill="#2F8F8B" />
      <path d="M-12 -12 C -16 -40, -10 -58, 2 -62 C -4 -50, -6 -30, -2 -14 Z" fill="rgba(0, 0, 0, 0.14)" />
      <path d="M18 -60 C 24 -54, 25 -40, 24 -20" stroke={RIM} strokeWidth={1.6} fill="none" opacity={0.7} />
      {cheering ? (
        <g>
          <path d="M2 -54 L -6 -86 L -2 -104" stroke="#2F8F8B" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx={-2} cy={-106} r={5} fill={skin} />
          <path d="M16 -56 L 30 -84 L 38 -100" stroke="#2F8F8B" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx={39} cy={-102} r={5} fill={skin} />
        </g>
      ) : (
        <g>
          <path d="M14 -54 L 24 -38 L 31 -30" stroke="#2F8F8B" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx={32} cy={-29} r={5} fill={skin} />
        </g>
      )}
      <Head
        x={10} y={-80} r={17} skin={skin} shade={shade} dir={1}
        hair={<path d="M-7 -84 C -8 -100, 6 -104, 18 -98 C 26 -94, 28 -88, 26 -82 C 18 -90, 6 -90, -1 -84 C -3 -78, -6 -76, -7 -84 Z" fill={HAIR} />}
      />
    </g>
  );
}

/** Friend two: a girl in a frock with two plaits, legs over the edge of the step. */
function FriendGirl({ cheering }: { cheering: boolean }) {
  const skin = SKIN.b;
  const shade = SKIN_SHADE.b;
  return (
    <g>
      {/* Legs over the step edge. */}
      <path d="M8 -4 L 30 -2 L 34 30" stroke={skin} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M34 30 L 44 31" stroke="#8C2F4E" strokeWidth={5} strokeLinecap="round" />
      {/* Frock. */}
      <path d="M-14 0 C -16 -26, -12 -50, 2 -56 C 16 -58, 22 -44, 22 -26 L 30 -2 Q 8 6 -14 0 Z" fill={STAPU_KITE_PINK} />
      <path d="M-14 0 C -16 -26, -12 -50, -2 -55 C -6 -36, -6 -16, 0 2 Z" fill="rgba(0, 0, 0, 0.13)" />
      <path d="M-10 -8 Q 8 -2 28 -6" stroke="rgba(255, 255, 255, 0.45)" strokeWidth={2} fill="none" strokeDasharray="1 4" strokeLinecap="round" />
      <path d="M16 -52 C 21 -44, 22 -34, 22 -26" stroke={RIM} strokeWidth={1.5} fill="none" opacity={0.7} />
      {cheering ? (
        <g>
          <path d="M14 -48 L 26 -76 L 30 -96" stroke={skin} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M0 -48 L -10 -74 L -8 -94" stroke={skin} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>
      ) : (
        <path d="M12 -46 L 20 -24 L 28 -10" stroke={skin} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      )}
      {/* Plaits with marigold ribbons. */}
      <path d="M-6 -80 C -14 -66, -14 -54, -10 -42" stroke={HAIR} strokeWidth={6} strokeLinecap="round" fill="none" />
      <circle cx={-10} cy={-42} r={3.4} fill={STAPU_MARIGOLD} />
      <Head
        x={6} y={-72} r={16} skin={skin} shade={shade} dir={1}
        hair={<path d="M-10 -74 C -12 -92, 4 -96, 16 -90 C 24 -86, 24 -78, 22 -74 C 14 -82, 2 -84, -6 -76 Z" fill={HAIR} />}
      />
    </g>
  );
}

/** The lane champion: leaning on the pole, arms folded, cap on backwards, a gold crown. */
function Champion({ nodding }: { nodding: boolean }) {
  const skin = SKIN.c;
  const shade = SKIN_SHADE.c;
  const shirt = '#B8402E';
  return (
    <g>
      <ellipse cx={4} cy={2} rx={30} ry={5} fill="rgba(40, 24, 10, 0.28)" />
      {/* Crossed legs. */}
      <path d="M-6 -44 L 8 -2" stroke={skin} strokeWidth={10} strokeLinecap="round" />
      <path d="M8 -44 L -6 -2" stroke={shade} strokeWidth={10} strokeLinecap="round" />
      <path d="M-12 0 L 0 0 M 4 0 L 16 0" stroke="#2A2220" strokeWidth={5} strokeLinecap="round" />
      {/* Shorts. */}
      <path d="M-14 -66 L 16 -66 L 18 -40 L 2 -38 L -2 -46 L -6 -38 L -16 -40 Z" fill="#2B2F55" />
      {/* Shirt with the number 1. */}
      <path d="M-18 -64 C -20 -96, -14 -112, 0 -114 C 16 -114, 22 -98, 20 -64 Z" fill={shirt} />
      <path d="M-18 -64 C -20 -96, -14 -112, -4 -114 C -10 -96, -10 -80, -8 -64 Z" fill="rgba(0, 0, 0, 0.16)" />
      <path d="M14 -110 C 20 -100, 21 -84, 20 -66" stroke={RIM} strokeWidth={1.6} fill="none" opacity={0.75} />
      <text x={2} y={-74} textAnchor="middle" fontSize={13} fontWeight={800} fill="rgba(244, 239, 230, 0.9)" fontFamily="var(--font-space-grotesk), sans-serif">1</text>
      {/* Folded arms. */}
      <path d="M-16 -98 C -24 -88, -16 -84, 0 -86 L 16 -88" stroke={shirt} strokeWidth={10} strokeLinecap="round" fill="none" />
      <path d="M-14 -90 L 14 -92" stroke={skin} strokeWidth={8} strokeLinecap="round" />
      <path d="M18 -98 C 24 -92, 20 -88, 12 -88" stroke={shirt} strokeWidth={9} strokeLinecap="round" fill="none" />
      <g className={nodding ? 'sla-nod' : undefined} style={{ transformOrigin: '0px -116px' }}>
        <Head
          x={-2} y={-132} r={17} skin={skin} shade={shade} dir={-1} smile="smirk"
          hair={(
            <g>
              {/* A cap worn backwards. */}
              <path d="M-19 -138 C -18 -154, 2 -158, 14 -150 C 18 -146, 18 -140, 16 -137 Z" fill="#C8643C" />
              <path d="M10 -142 L 28 -138 Q 26 -134 14 -136 Z" fill="#9C4A2A" />
              <circle cx={-2} cy={-153} r={2} fill="#9C4A2A" />
            </g>
          )}
        />
        <g className="sla-crown">
          <path d="M-14 -172 L -10 -186 L -3 -177 L 2 -190 L 7 -177 L 14 -186 L 16 -172 Z" fill={STAPU_MARIGOLD} stroke="#B9822A" strokeWidth={1} strokeLinejoin="round" />
          <circle cx={2} cy={-191} r={2.2} fill="#FFF3C8" />
          <path d="M-12 -174 L 14 -174" stroke="#FFF3C8" strokeWidth={1.2} opacity={0.8} />
        </g>
      </g>
    </g>
  );
}

// ---------------------------------------------------------------------------
// The corner scenes
// ---------------------------------------------------------------------------

/** Bottom left: a lime-washed house front with its step, a tulsi pot and two friends. */
function StepScene({ cheering, leaning }: { cheering: boolean; leaning: boolean }) {
  return (
    <svg className="sla-step" viewBox="0 0 420 300" preserveAspectRatio="xMinYMax meet" aria-hidden="true">
      <defs>
        <linearGradient id="sla-wall" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={WALL_SHADE} />
          <stop offset="1" stopColor={WALL} />
        </linearGradient>
        <linearGradient id="sla-steptop" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#D6C6A6" />
          <stop offset="1" stopColor={STEP_TOP} />
        </linearGradient>
      </defs>
      {/* The house front, under its concrete sunshade (chajja). */}
      <path d="M0 18 L 136 18 L 136 236 L 0 236 Z" fill="url(#sla-wall)" />
      <ellipse cx={46} cy={130} rx={30} ry={18} fill="rgba(255, 255, 255, 0.08)" />
      <ellipse cx={100} cy={196} rx={26} ry={12} fill="rgba(0, 0, 0, 0.06)" />
      <path d="M0 26 L 136 26 L 136 44 L 0 44 Z" fill="rgba(0, 0, 0, 0.16)" />
      <path d="M0 4 L 152 4 L 158 18 L 0 18 Z" fill="#D9D1C1" />
      <path d="M0 18 L 158 18 L 158 26 L 0 26 Z" fill="#B3AA98" />
      <path d="M0 4 L 152 4" stroke="rgba(255, 245, 225, 0.8)" strokeWidth={1.5} />
      <path d="M136 26 L 136 236" stroke="rgba(0, 0, 0, 0.12)" strokeWidth={3} />
      {/* The doorway, its wooden frame and a toran of mango leaves and marigolds. */}
      <path d="M8 70 L 88 76 L 88 236 L 8 236 Z" fill="#3A2418" />
      <path d="M8 70 L 88 76 L 88 236 M 8 70 L 8 236" stroke="#7A4A2A" strokeWidth={7} fill="none" />
      <path d="M12 236 L 12 90 L 50 93 L 50 236" fill="#5C3A26" opacity={0.75} />
      {Array.from({ length: 7 }, (_, i) => {
        const x = 14 + i * 11.5;
        const y = 76 + i * 0.8;
        return (
          <g key={i}>
            <path d={`M${x} ${y} Q ${x + 2} ${y + 10} ${x} ${y + 18} Q ${x - 2} ${y + 10} ${x} ${y}`} fill={i % 2 ? LEAF[1] : LEAF[2]} />
            <circle cx={x + 5.5} cy={y + 4} r={3.4} fill={i % 2 ? STAPU_MARIGOLD : '#E8862A'} />
          </g>
        );
      })}
      {/* The step (otla). */}
      <path d="M0 236 L 330 236 L 346 250 L 0 250 Z" fill="url(#sla-steptop)" />
      <path d="M0 250 L 346 250 L 346 300 L 0 300 Z" fill={STEP_FRONT} />
      <path d="M0 250 L 346 250" stroke="rgba(255, 245, 225, 0.65)" strokeWidth={1.5} />
      {/* Stone joints and wear on the step. */}
      <path d="M86 250 L 86 300 M 182 250 L 182 300 M 270 250 L 270 300 M 0 275 L 346 275" stroke="rgba(120, 96, 60, 0.28)" strokeWidth={1.2} />
      <ellipse cx={140} cy={288} rx={26} ry={6} fill="rgba(90, 70, 40, 0.1)" />
      <ellipse cx={300} cy={262} rx={18} ry={4} fill="rgba(255, 250, 235, 0.25)" />
      <path d="M346 250 L 346 300" stroke="rgba(90, 70, 40, 0.4)" strokeWidth={2} />
      <path d="M346 300 L 420 300 L 420 296 Q 380 286 346 290 Z" fill="rgba(40, 24, 10, 0.22)" />
      {/* Chalk dots of a small rangoli on the step. */}
      {[0, 1, 2, 3, 4].map(i => <circle key={i} cx={120 + i * 9} cy={243} r={1.4} fill="rgba(255, 255, 255, 0.85)" />)}
      {/* A tulsi pot. */}
      <path d="M20 236 L 52 236 L 48 206 L 24 206 Z" fill={STAPU_TERRACOTTA} />
      <path d="M22 206 L 50 206 L 50 200 L 22 200 Z" fill="#A9502C" />
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M36 200 Q ${28 + i * 2} ${186 - (i % 3) * 6} ${22 + i * 3} ${174 - (i % 4) * 4}`} stroke={LEAF[(i % 3) + 1]} strokeWidth={4} strokeLinecap="round" fill="none" />
      ))}
      {/* The two friends. */}
      <g className="sla-lean" style={{ transformOrigin: '220px 236px', transform: leaning ? 'rotate(4deg)' : undefined }}>
        <g className={cheering ? 'sla-hop' : 'sla-idle'} style={{ transformOrigin: '196px 236px' }}>
          <g transform="translate(184 236)"><FriendBoy cheering={cheering} /></g>
        </g>
        <g className={cheering ? 'sla-hop sla-hop-late' : 'sla-idle sla-idle-late'} style={{ transformOrigin: '274px 236px' }}>
          <g transform="translate(262 238)"><FriendGirl cheering={cheering} /></g>
        </g>
      </g>
    </svg>
  );
}

/** Bottom right: the electric pole and the lane champion leaning on it. */
function ChampionScene({ nodding }: { nodding: boolean }) {
  return (
    <svg className="sla-champ" viewBox="0 0 300 340" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
      <defs>
        <linearGradient id="sla-pole" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={POLE_SHADE} />
          <stop offset="0.55" stopColor={POLE} />
          <stop offset="1" stopColor="#D8D2C4" />
        </linearGradient>
      </defs>
      {/* The pole, tapering up out of frame, with a faded poster and a bolt or two. */}
      <path d="M214 340 L 246 340 L 240 0 L 222 0 Z" fill="url(#sla-pole)" />
      <rect x={220} y={150} width={24} height={34} rx={2} fill={STAPU_KITE_BLUE} opacity={0.55} transform="rotate(-2 232 167)" />
      <path d="M223 160 L 241 159 M 223 167 L 238 166 M 223 174 L 240 173" stroke="rgba(255, 255, 255, 0.6)" strokeWidth={1.4} />
      <circle cx={231} cy={96} r={2.4} fill={POLE_SHADE} />
      <circle cx={232} cy={230} r={2.4} fill={POLE_SHADE} />
      <path d="M214 340 L 300 340 L 300 334 Q 260 326 214 330 Z" fill="rgba(40, 24, 10, 0.2)" />
      {/* The champion, leaning in toward the pole. */}
      <g transform="translate(176 334) rotate(5) scale(1.2)">
        <Champion nodding={nodding} />
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Light: grade, sun, rays, dapple, grain
// ---------------------------------------------------------------------------

/** A fine film grain, as a tiny SVG noise tile. */
export const GRAIN = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.45  0 0 0 0 0.4  0 0 0 0.55 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>',
)}")`;

const ART_CSS = `
.sla-root { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.sla-grade { position: absolute; inset: 0; mix-blend-mode: soft-light;
  background: linear-gradient(160deg, rgba(255, 196, 120, 0.55) 0%, rgba(255, 170, 90, 0.35) 45%, rgba(214, 120, 90, 0.4) 100%); }
.sla-warm { position: absolute; inset: 0;
  background:
    radial-gradient(ellipse 60% 55% at 100% 0%, rgba(255, 214, 150, 0.32), rgba(255, 214, 150, 0) 70%),
    linear-gradient(to top, rgba(245, 185, 58, 0.16), rgba(245, 185, 58, 0) 32%),
    radial-gradient(ellipse 78% 72% at 50% 52%, rgba(0, 0, 0, 0) 58%, rgba(26, 14, 6, 0.2) 84%, rgba(26, 14, 6, 0.42) 100%); }
.sla-sun { position: absolute; right: -14vmax; top: -14vmax; width: 44vmax; height: 44vmax; border-radius: 50%; mix-blend-mode: screen;
  background: radial-gradient(circle, rgba(255, 246, 220, 0.85) 0%, rgba(255, 214, 140, 0.45) 22%, rgba(255, 190, 110, 0.12) 46%, rgba(255, 190, 110, 0) 66%); }
.sla-rays { position: absolute; right: 0; top: 0; width: 70vw; height: 80vh; mix-blend-mode: screen; transform-origin: 100% 0;
  animation: sla-rays 9s ease-in-out infinite; }
.sla-ray { position: absolute; right: 0; top: 0; height: 9vh; width: 110%; transform-origin: 100% 0;
  background: linear-gradient(to left, rgba(255, 228, 170, 0.16), rgba(255, 228, 170, 0) 85%); filter: blur(6px); }
.sla-dapple { position: absolute; bottom: 0; width: 34vw; height: 30vh; mix-blend-mode: soft-light; opacity: 0.7;
  background:
    radial-gradient(ellipse 9% 12% at 20% 40%, rgba(255, 236, 190, 0.9), transparent 70%),
    radial-gradient(ellipse 7% 9% at 46% 62%, rgba(255, 236, 190, 0.8), transparent 70%),
    radial-gradient(ellipse 11% 10% at 70% 30%, rgba(255, 236, 190, 0.85), transparent 70%),
    radial-gradient(ellipse 6% 8% at 84% 70%, rgba(255, 236, 190, 0.7), transparent 70%),
    radial-gradient(ellipse 8% 7% at 32% 82%, rgba(255, 236, 190, 0.7), transparent 70%);
  filter: blur(3px); animation: sla-drift 12s ease-in-out infinite alternate; }
.sla-grain { position: absolute; inset: 0; background-image: ${GRAIN}; background-size: 160px 160px; opacity: 0.09; mix-blend-mode: overlay; }
.sla-canopy-l { position: absolute; left: 0; top: env(safe-area-inset-top, 0px); width: clamp(300px, 40vw, 640px); height: auto; overflow: visible;
  filter: drop-shadow(0 10px 14px rgba(20, 30, 10, 0.25)); }
.sla-canopy-r { position: absolute; right: 0; top: env(safe-area-inset-top, 0px); width: clamp(200px, 26vw, 420px); height: auto; overflow: visible;
  filter: drop-shadow(0 10px 14px rgba(20, 30, 10, 0.25)); }
.sla-kite-pos { position: absolute; right: calc(18px + 252px + 2vw); top: calc(96px + env(safe-area-inset-top, 0px)); width: clamp(70px, 6.5vw, 110px); height: auto; overflow: visible;
  filter: drop-shadow(0 8px 10px rgba(20, 10, 4, 0.25)); }
.sla-bunting { position: absolute; left: 30vw; right: 20vw; top: calc(26px + env(safe-area-inset-top, 0px)); height: 13vh; min-height: 70px; }
.sla-step { position: absolute; left: 0; bottom: env(safe-area-inset-bottom, 0px); width: clamp(220px, 30vw, 480px); height: auto; overflow: visible;
  filter: drop-shadow(0 6px 18px rgba(20, 12, 4, 0.35)); }
.sla-champ { position: absolute; right: 0; bottom: env(safe-area-inset-bottom, 0px); width: clamp(170px, 21vw, 350px); height: auto; overflow: visible;
  filter: drop-shadow(0 6px 18px rgba(20, 12, 4, 0.35)); }
.sla-sway { animation: sla-sway 6s ease-in-out infinite; }
.sla-flag { animation: sla-flag 4.6s ease-in-out infinite; }
.sla-kite { transform-origin: 0 -46px; animation: sla-kite 5s ease-in-out infinite; }
.sla-tail { animation: sla-tail 2.4s ease-in-out infinite; transform-origin: 0 58px; }
.sla-idle { animation: sla-idle 4.8s ease-in-out infinite; }
.sla-idle-late { animation-delay: -2.2s; }
.sla-hop { animation: sla-hop 520ms ease-out 2; }
.sla-hop-late { animation-delay: 120ms; }
.sla-lean { transition: transform 260ms ease-out; }
.sla-nod { animation: sla-nod 700ms ease-in-out 1; }
.sla-crown { animation: sla-crown 3.2s ease-in-out infinite; }
.sla-cheering .sla-flag { animation: sla-flag-cheer 1100ms ease-out 1; }
@keyframes sla-sway { 0%, 100% { transform: rotate(-1.6deg); } 50% { transform: rotate(1.8deg); } }
@keyframes sla-flag { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } }
@keyframes sla-flag-cheer { 0%, 100% { transform: rotate(0); } 20% { transform: rotate(-16deg); } 45% { transform: rotate(12deg); } 70% { transform: rotate(-6deg); } }
@keyframes sla-kite { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(4deg); } }
@keyframes sla-tail { 0%, 100% { transform: skewX(-8deg); } 50% { transform: skewX(10deg); } }
@keyframes sla-idle { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-1.5px); } }
@keyframes sla-hop { 0%, 100% { transform: translateY(0); } 40% { transform: translateY(-12px); } }
@keyframes sla-nod { 0%, 100% { transform: rotate(0); } 30% { transform: rotate(-8deg); } 60% { transform: rotate(3deg); } }
@keyframes sla-crown { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
@keyframes sla-rays { 0%, 100% { opacity: 0.75; } 50% { opacity: 1; } }
@keyframes sla-drift { from { transform: translate(0, 0); } to { transform: translate(12px, -6px); } }
@media (max-aspect-ratio: 1/1) {
  .sla-step { width: 40vw; }
  .sla-champ { width: 30vw; }
  .sla-bunting { left: 46vw; right: 6vw; top: calc(150px + env(safe-area-inset-top, 0px)); height: 60px; min-height: 0; }
  .sla-canopy-r { width: 34vw; }
  .sla-kite-pos { display: none; }
  .sla-rays { width: 100vw; height: 50vh; }
}
@media (prefers-reduced-motion: reduce) {
  .sla-sway, .sla-flag, .sla-kite, .sla-tail, .sla-idle, .sla-hop, .sla-nod, .sla-crown, .sla-rays, .sla-dapple,
  .sla-cheering .sla-flag { animation: none; }
  .sla-lean { transition: none; }
}
`;

export interface StapuLaneArtProps {
  cheering: boolean;
  leaning: boolean;
  nodding: boolean;
}

/** The whole illustrated lane for Level 1. */
export default function StapuLaneArt({ cheering, leaning, nodding }: StapuLaneArtProps): React.ReactElement {
  return (
    <div className={`sla-root${cheering ? ' sla-cheering' : ''}`} aria-hidden="true" data-testid="stapu-lane-art">
      <style dangerouslySetInnerHTML={{ __html: ART_CSS }} />
      <div className="sla-grade" />
      <div className="sla-warm" />
      <div className="sla-sun" />
      <div className="sla-rays">
        {[12, 21, 30, 41].map((deg, i) => (
          <div key={i} className="sla-ray" style={{ transform: `rotate(${deg}deg)`, opacity: [0.9, 0.6, 0.75, 0.45][i] }} />
        ))}
      </div>
      <div className="sla-dapple" style={{ left: 0 }} />
      <div className="sla-dapple" style={{ right: 0, animationDelay: '-6s' }} />

      <Bunting />

      <svg className="sla-canopy-l" viewBox="0 0 560 240" aria-hidden="true">
        <Canopy fronds={LEFT_FRONDS} branch={LEFT_BRANCH} w0={18} w1={5} id="sla-cl" />
      </svg>
      <svg className="sla-kite-pos" viewBox="0 0 120 220" aria-hidden="true">
        <Kite />
      </svg>
      <svg className="sla-canopy-r" viewBox="0 0 340 240" aria-hidden="true" style={{ transform: 'scaleX(-1)' }}>
        <Canopy fronds={RIGHT_FRONDS} branch={RIGHT_BRANCH} w0={14} w1={4} id="sla-cr" />
      </svg>

      <StepScene cheering={cheering} leaning={leaning} />
      <ChampionScene nodding={nodding} />

      <div className="sla-grain" />
    </div>
  );
}
