'use client';

/**
 * mango-heavy-bough.tsx — Level 2's orchard, The Heavy Bough: the best branch
 * in Grandfather's orchard, bent low with ripe Alphonsos, on a fresh morning a
 * few days before the monsoon. And the monkeys have noticed. Above the video,
 * below the canvas; not mirrored; never interactive.
 *
 * Only the edges are painted. The middle of the screen, where the player
 * jumps and squats, stays clear (the hanging mango itself is drawn on the
 * canvas, exactly above their head):
 *
 *   top      the heavy bough: a thick old limb sweeping in from the top
 *            right, sagging under its load, with drooping twigs of fruit in
 *            twos and threes and a forked bamboo prop holding up the
 *            heaviest one. A macaque sits on the limb; another creeps along
 *            it, a little closer with every mango. A rose-ringed parakeet
 *            pecks at a fruit. Morning sun and soft cloud behind.
 *   left     the laterite wall, and the troop gathering on it: the old one
 *            eating a stolen mango, a mother with her baby, a youngster, one
 *            peeking over the coping. More arrive as the round goes on.
 *   right    Grandfather with his picking pole and the straw-lined basket.
 *   all      morning rays from the right, drifting motes and a falling leaf,
 *            dew glinting on the fruit, a fine grain.
 *
 * The scene answers the round like Level 1's: a mango dropping into the
 * basket, a golden glow and Grandfather's raised hand for a steady landing,
 * a monkey dashing in on a stumble (and Grandfather shaking his pole at it),
 * the creeping monkey jumping back from a golden landing, and the bough
 * lifting a little as the basket fills.
 *
 * Pure SVG and CSS, drawn once; only cheap transforms animate. Every motion
 * stops under prefers-reduced-motion.
 */
import React from 'react';
import {
  Basket, CaptionCard, Canopy, FarTrees, Fruit, Grandfather, LEAF_D, Macaque, Mango, MonkeyThief, ORCHARD_CSS, OrchardDefs,
  WallScene, WhorlView, buildCanopy, fruitBunch, rand, useMoment, whorl,
  type FruitSpec, type MangoOrchardProps, type Whorl,
} from './mango-orchard';
import { BARK, BARK_LIGHT, LEAF, LEAF_LIGHT } from '@/lib/mango-season/mango-palette';

// ---------------------------------------------------------------------------
// The limb's geometry (viewBox 0 0 400 300, anchored to the top right)
// ---------------------------------------------------------------------------

type P = readonly [number, number];
type Seg = readonly [P, P, P, P];

/** The limb, trunk end first: thick, then thinner, then a whip of a tip. */
const SEG_A: Seg = [[436, -30], [384, 8], [332, 40], [270, 48]];
const SEG_B: Seg = [[270, 48], [206, 57], [140, 52], [78, 42]];
const SEG_C: Seg = [[78, 42], [50, 38], [24, 36], [-12, 40]];

/** The whole bough sits this far down the frame, so the monkeys on it clear the top edge. */
const BOUGH_DROP = 24;

/** The pivot the bough lifts about (where it leaves the trunk). */
const PIVOT: P = SEG_A[0];

function bez(s: Seg, t: number): P {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return [a * s[0][0] + b * s[1][0] + c * s[2][0] + d * s[3][0], a * s[0][1] + b * s[1][1] + c * s[2][1] + d * s[3][1]];
}

function segD(s: Seg): string {
  return `M${s[0][0]} ${s[0][1]} C ${s[1][0]} ${s[1][1]}, ${s[2][0]} ${s[2][1]}, ${s[3][0]} ${s[3][1]}`;
}

/** The point on the limb's centre line at a given x, and the slope there (degrees). */
export function limbAt(x: number): { x: number; y: number; deg: number } {
  const seg = x >= SEG_A[3][0] ? SEG_A : x >= SEG_B[3][0] ? SEG_B : SEG_C;
  // x falls as t rises along each segment: bisect.
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (bez(seg, mid)[0] > x) lo = mid;
    else hi = mid;
  }
  const t = (lo + hi) / 2;
  const p = bez(seg, t);
  const q = bez(seg, Math.min(1, t + 0.01));
  const r = bez(seg, Math.max(0, t - 0.01));
  const deg = (Math.atan2(r[1] - q[1], r[0] - q[0]) * 180) / Math.PI;
  return { x: p[0], y: p[1], deg };
}

/** Where the creeping monkey sits along the limb: from the tip, toward the fruit. */
const CREEP_FROM_X = 112;
const CREEP_TO_X = 232;
/** The limb's half thickness under the creeping monkey, units. */
const CREEP_LIFT = 6;

/** Drooping fruit twigs off the thick part of the limb. */
const TWIGS: { d: string; w: number }[] = [
  { d: 'M372 10 C 362 58, 336 108, 306 150', w: 9 },
  { d: 'M330 34 C 312 66, 298 96, 268 120', w: 6 },
  { d: 'M404 52 C 398 104, 388 150, 378 196', w: 8 },
  { d: 'M352 104 C 342 128, 340 146, 344 170', w: 4.5 },
  { d: 'M236 52 C 232 70, 226 84, 216 96', w: 3.5 },
];

interface BoughModel {
  back: Whorl[];
  front: Whorl[];
  fruit: FruitSpec[];
  /** Where dew glints, on fruit. */
  glints: P[];
}

function buildBough(seed: number): BoughModel {
  const r = rand(seed);
  const back: Whorl[] = [];
  const front: Whorl[] = [];
  // x, y, leaves, size, copper, angle
  const tips: [number, number, number, number, boolean, number][] = [
    [8, 40, 8, 52, false, 100], [40, 36, 8, 56, false, 95], [84, 44, 9, 58, false, 92], [124, 50, 9, 56, true, 96],
    [168, 54, 8, 54, false, 94], [214, 98, 8, 52, false, 100], [210, 54, 7, 50, false, 90],
    [268, 120, 9, 58, false, 105], [306, 150, 10, 62, false, 100], [300, 54, 7, 50, true, 96],
[344, 170, 8, 52, false, 96], [378, 196, 10, 62, false, 104],
    [392, 70, 9, 60, false, 98], [372, 118, 8, 56, true, 100], [326, 92, 8, 54, false, 96],
  ];
  for (const [x, y, n, size, copper, a] of tips) {
    back.push(whorl(r, x + 6, y - 6, Math.max(5, n - 3), a + 6, 220, size * 0.92, false));
    front.push(whorl(r, x, y, n, a, 200, size, copper));
  }
  const fruit: FruitSpec[] = [
    ...fruitBunch(r, 306, 150, 3, 1.45),
    ...fruitBunch(r, 268, 120, 2, 1.3),
    ...fruitBunch(r, 378, 196, 3, 1.5),
    ...fruitBunch(r, 344, 170, 2, 1.3),
    ...fruitBunch(r, 326, 92, 2, 1.25),
    ...fruitBunch(r, 372, 118, 3, 1.35),
    ...fruitBunch(r, 300, 50, 2, 1.15),
    ...fruitBunch(r, 216, 96, 2, 1.1),
    ...fruitBunch(r, 392, 70, 2, 1.3),
  ].map(f => ({ ...f, ripe: f.ripe || r() < 0.6 }));
  const glints: P[] = fruit.filter((_, i) => i % 3 === 0).map(f => [f.x - 3.8 * f.s, f.y - 5 * f.s] as P);
  return { back, front, fruit, glints };
}

const BOUGH = buildBough(211);
const LEFT_CANOPY = buildCanopy(29, false);

// ---------------------------------------------------------------------------
// Animals
// ---------------------------------------------------------------------------

/** A bonnet macaque creeping on all fours along a branch, facing +x, looking down at the player. */
function CreepingMacaque() {
  return (
    <g>
      {/* The tail, curled up behind. */}
      <path d="M-24 -14 C -40 -18, -46 -38, -36 -50 C -30 -56, -24 -52, -26 -46" stroke="#7A6448" strokeWidth={4.2} fill="none" strokeLinecap="round" />
      {/* Far legs, in shade. */}
      <path d="M-14 -10 C -18 -4, -20 -2, -22 0 M 16 -12 C 18 -6, 20 -2, 22 0" stroke="#5E4A34" strokeWidth={5.5} fill="none" strokeLinecap="round" />
      {/* The body, low and forward. */}
      <path d="M-28 -16 C -26 -30, -6 -34, 12 -30 C 24 -28, 30 -22, 28 -14 C 20 -8, -18 -6, -28 -16 Z" fill="url(#mo-fur)" />
      <path d="M-20 -28 C -6 -33, 10 -32, 22 -26" stroke="rgba(255, 226, 180, 0.42)" strokeWidth={1.6} fill="none" />
      {/* Near legs, gripping the bark. */}
      <path d="M-18 -12 C -22 -6, -16 -2, -12 0 M 10 -12 C 8 -6, 12 -2, 14 0" stroke="#7A6448" strokeWidth={6} fill="none" strokeLinecap="round" />
      <ellipse cx={-11} cy={0.5} rx={5} ry={2.4} fill="#5E4A34" />
      <ellipse cx={15} cy={0.5} rx={5} ry={2.4} fill="#5E4A34" />
      {/* The head, turned three-quarters to look down at the player. */}
      <g className="hb-creep-head" style={{ transformOrigin: '30px -24px' }}>
        <circle cx={32} cy={-26} r={11.5} fill="#8E7656" />
        <path d="M21 -30 C 23 -42, 40 -42, 43 -30 C 38 -35, 34 -37, 32 -32 C 30 -37, 25 -35, 21 -30 Z" fill="#6B5640" />
        <ellipse cx={22.5} cy={-25} rx={2.6} ry={3.6} fill="#D79C84" />
        <ellipse cx={35} cy={-21.5} rx={7.6} ry={8.4} fill="#E3AE92" />
        <ellipse cx={37} cy={-17} rx={4.8} ry={3.8} fill="#D49478" />
        <circle cx={33} cy={-23.5} r={1.35} fill="#2A1A10" />
        <circle cx={39} cy={-23} r={1.35} fill="#2A1A10" />
        <path d="M31.5 -27 L 34.5 -27.4 M 37.5 -27.2 L 40.5 -26.6" stroke="#9A6A52" strokeWidth={1} />
      </g>
    </g>
  );
}

/** A young macaque, only its head and two hands over the top of the wall. */
function PeekingMacaque() {
  return (
    <g>
      <circle cx={0} cy={-12} r={12} fill="#8E7656" />
      <path d="M-12 -16 C -9 -29, 11 -29, 13 -16 C 8 -21, 3 -22, 1 -18 C -1 -22, -7 -21, -12 -16 Z" fill="#6B5640" />
      <ellipse cx={1} cy={-8} rx={8} ry={8.5} fill="#E3AE92" />
      <ellipse cx={1.5} cy={-3.5} rx={5} ry={3.6} fill="#D49478" />
      <circle cx={-2} cy={-10} r={1.4} fill="#2A1A10" />
      <circle cx={4.5} cy={-10} r={1.4} fill="#2A1A10" />
      <ellipse cx={-15} cy={1} rx={5.5} ry={3.4} fill="#7A6448" />
      <ellipse cx={16} cy={1} rx={5.5} ry={3.4} fill="#7A6448" />
    </g>
  );
}

/** A rose-ringed parakeet perched on a twig, facing -x, pecking at the fruit. */
function Parakeet() {
  return (
    <g>
      <path d="M8 4 C 16 14, 22 26, 34 40" stroke="#3F8F3A" strokeWidth={3.4} fill="none" strokeLinecap="round" />
      <path d="M8 4 C 14 16, 18 26, 26 40" stroke="#2F6F2C" strokeWidth={2} fill="none" strokeLinecap="round" />
      <ellipse cx={4} cy={-2} rx={9} ry={6.5} fill="#5DBA48" transform="rotate(28 4 -2)" />
      <path d="M2 -6 C 8 -6, 12 0, 12 4" stroke="#3E9A36" strokeWidth={2.4} fill="none" />
      <path d="M-2 4 L -4 9 M 4 6 L 3 10" stroke="#8A6A4A" strokeWidth={1.4} strokeLinecap="round" />
      <g className="hb-peck" style={{ transformOrigin: '-2px -6px' }}>
        <circle cx={-5} cy={-9} r={5.4} fill="#6CC852" />
        <path d="M-8.6 -5.4 C -6 -2.6, -1 -3, 0.6 -6.4" stroke="#1E1E1E" strokeWidth={1.1} fill="none" />
        <path d="M-1 -5.8 C 1.2 -4.6, 2.2 -6.6, 2 -8.6" stroke="#E68AA0" strokeWidth={1.1} fill="none" />
        <path d="M-9.6 -10 C -13.6 -10, -14.4 -6.6, -12.2 -5.2 C -11.6 -7, -10.4 -7.8, -9.4 -7.6 Z" fill="#D8312A" />
        <circle cx={-6.6} cy={-10.6} r={1.1} fill="#1A1A1A" />
      </g>
    </g>
  );
}

// ---------------------------------------------------------------------------
// The bough
// ---------------------------------------------------------------------------

interface BoughProps {
  /** How far the creeping monkey has come, 0..1 (a little below 0 when it has backed off). */
  creep: number;
  startled: boolean;
  tense: boolean;
  /** Degrees the bough has lifted as the basket filled. */
  lift: number;
}

function Bough({ creep, startled, tense, lift }: BoughProps) {
  const cx = CREEP_FROM_X + (CREEP_TO_X - CREEP_FROM_X) * creep;
  const at = limbAt(cx);
  const sitter = limbAt(294);
  return (
    <svg className="hb-limb" viewBox="0 0 400 300" preserveAspectRatio="xMaxYMin meet" aria-hidden="true">
      <defs>
        <linearGradient id="hb-bamboo" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8A6A32" />
          <stop offset="0.45" stopColor="#D9B76A" />
          <stop offset="1" stopColor="#7A5A28" />
        </linearGradient>
      </defs>
      <g transform={`translate(0 ${BOUGH_DROP})`}>
      <g className="hb-bough" style={{ transformOrigin: `${PIVOT[0]}px ${PIVOT[1]}px`, transform: `rotate(${-lift}deg)` }}>
        {/* The forked bamboo prop under the heaviest twig, down to the ground off screen. */}
        <g>
          <path d="M386 158 L 398 1400" stroke="url(#hb-bamboo)" strokeWidth={7} strokeLinecap="round" />
          {[230, 330, 430, 530, 630].map(y => {
            const x = 386 + ((y - 158) / 1242) * 12;
            return <path key={y} d={`M${x - 4} ${y} L ${x + 4} ${y + 1}`} stroke="#6A4E22" strokeWidth={2.2} />;
          })}
          <path d="M386 162 L 378 146 M 386 162 L 394 144" stroke="#B8944C" strokeWidth={4.4} strokeLinecap="round" />
          <path d="M376 150 C 380 144, 392 142, 396 148" stroke="#8C6A34" strokeWidth={2} fill="none" />
        </g>

        <g opacity={0.92} filter="url(#mo-right-soft)">{BOUGH.back.map((w, i) => <WhorlView key={`b${i}`} w={w} />)}</g>

        {/* The limb: dark base, lit upper edge, bark cracks and knots. */}
        {[[SEG_A, 26], [SEG_B, 15], [SEG_C, 7.5]].map(([s, w], i) => (
          <g key={i}>
            <path d={segD(s as Seg)} stroke="#3E2A1A" strokeWidth={(w as number) + 2} fill="none" strokeLinecap="round" />
            <path d={segD(s as Seg)} stroke={BARK} strokeWidth={w as number} fill="none" strokeLinecap="round" />
            <path d={segD(s as Seg)} stroke={BARK_LIGHT} strokeWidth={(w as number) * 0.3} fill="none" strokeLinecap="round" opacity={0.6} transform={`translate(0 ${-(w as number) * 0.28})`} />
          </g>
        ))}
        {[[412, -8, 22], [380, 12, 18], [346, 30, 16], [312, 42, 14], [236, 52, 10]].map(([x, y, l], i) => (
          <path key={i} d={`M${x} ${y} q ${-l * 0.5} ${l * 0.12} ${-l} ${l * 0.05}`} stroke="rgba(30, 18, 10, 0.55)" strokeWidth={1.4} fill="none" strokeLinecap="round" />
        ))}
        <ellipse cx={298} cy={46} rx={4.5} ry={3} fill="#2E1E12" opacity={0.7} />
        <ellipse cx={298} cy={45} rx={2.4} ry={1.4} fill={BARK_LIGHT} opacity={0.5} />
        {/* Moss on the top of the limb, catching the light. */}
        <path d="M402 -4 C 380 8, 360 20, 334 32" stroke="rgba(150, 180, 80, 0.55)" strokeWidth={3} fill="none" strokeLinecap="round" transform="translate(0 -9)" />

        {TWIGS.map((t, i) => (
          <g key={i}>
            <path d={t.d} stroke={BARK} strokeWidth={t.w} fill="none" strokeLinecap="round" />
            <path d={t.d} stroke={BARK_LIGHT} strokeWidth={t.w * 0.3} fill="none" strokeLinecap="round" opacity={0.5} transform="translate(-1 -1)" />
          </g>
        ))}

        {BOUGH.fruit.map((f, i) => <Fruit key={`f${i}`} f={f} />)}
        {BOUGH.glints.map(([x, y], i) => (
          <path key={`g${i}`} className="hb-glint" style={{ animationDelay: `${-i * 1.3}s`, transformOrigin: `${x}px ${y}px` }}
            d={`M${x} ${y - 3.4} L ${x + 0.8} ${y - 0.8} L ${x + 3.4} ${y} L ${x + 0.8} ${y + 0.8} L ${x} ${y + 3.4} L ${x - 0.8} ${y + 0.8} L ${x - 3.4} ${y} L ${x - 0.8} ${y - 0.8} Z`}
            fill="#FFFFFF" />
        ))}

        <g>{BOUGH.front.map((w, i) => <WhorlView key={`w${i}`} w={w} />)}</g>

        {/* The parakeet on the twig by the second bunch. */}
        <g transform="translate(345 130) scale(1.15)"><Parakeet /></g>

        {/* The macaque that has already claimed a seat on the limb. */}
        <g className="mo-monkey-idle" style={{ transformOrigin: `${sitter.x}px ${sitter.y - 8}px` }}>
          <g transform={`translate(${sitter.x} ${sitter.y - 9}) scale(0.62)`}><Macaque dir={-1} look={14} /></g>
        </g>

        {/* The one creeping closer, mango by mango. */}
        <g className="hb-creeper" style={{ transform: `translate(${at.x}px, ${at.y - CREEP_LIFT}px) rotate(${at.deg}deg)` }} data-creep={creep.toFixed(2)}>
          <g className={startled ? 'hb-startle' : tense ? 'hb-tense' : 'hb-creep'}>
            <g transform="scale(0.95)"><CreepingMacaque /></g>
          </g>
        </g>
      </g>
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The troop on the wall
// ---------------------------------------------------------------------------

function Troop({ arrived }: { arrived: number }) {
  return (
    <>
      {arrived >= 1 && (
        <g className="hb-arrive">
          <g className="mo-monkey-idle mo-late" style={{ transformOrigin: '150px 122px' }}>
            <g transform="translate(150 122) scale(1.22)"><Macaque dir={1} look={10} /></g>
            {/* Her baby, clinging at her front. */}
            <g transform="translate(166 116) scale(0.52)"><Macaque dir={-1} look={-12} /></g>
          </g>
        </g>
      )}
      {arrived >= 2 && (
        <g className="hb-arrive">
          <g className="mo-monkey-idle" style={{ transformOrigin: '268px 126px' }}>
            <g transform="translate(268 126) scale(0.95)"><Macaque dir={-1} look={-16} /></g>
          </g>
        </g>
      )}
      {arrived >= 3 && (
        <g className="hb-peek-in">
          <g transform="translate(34 124) scale(1.15)"><PeekingMacaque /></g>
        </g>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Grandfather and the basket
// ---------------------------------------------------------------------------

function GrandfatherScene({ cheering, basket, dropKey, shooing }: { cheering: boolean; basket: number; dropKey: number; shooing: boolean }) {
  return (
    <svg className="mo-gf" viewBox="0 0 320 520" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
      <path d="M0 466 Q 160 448, 320 458 L 320 520 L 0 520 Z" fill="url(#mo-earth-fade-l)" />
      {/* Fallen leaves and a windfall mango on the earth. */}
      <path d="M40 486 l 30 -8 l -26 12 z M 250 494 l 24 -10 l -18 14 z M 170 500 l 22 -4 l -20 8 z" fill="#B88A4A" opacity={0.8} />
      <g transform="translate(184 492) rotate(80) scale(1.05)"><Mango x={0} y={0} /></g>
      <g transform="translate(236 484)">
        <g className={shooing ? 'hb-shoo' : undefined}><Grandfather cheering={cheering} /></g>
      </g>
      <g transform="translate(104 506) scale(1.3)"><Basket count={basket} dropKey={dropKey} /></g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Styles (on top of the shared orchard styles)
// ---------------------------------------------------------------------------

const HB_CSS = `
.hb-root { --hb-w: clamp(440px, 64vw, 1000px); }
.hb-grade { position: absolute; inset: 0; mix-blend-mode: soft-light;
  background: linear-gradient(200deg, rgba(255, 228, 170, 0.62) 0%, rgba(214, 232, 196, 0.34) 45%, rgba(96, 140, 84, 0.34) 100%); }
.hb-warm { position: absolute; inset: 0;
  background:
    radial-gradient(ellipse 70% 55% at 96% 0%, rgba(255, 238, 196, 0.34), rgba(255, 238, 196, 0) 70%),
    linear-gradient(to top, rgba(130, 64, 34, 0.18), rgba(130, 64, 34, 0) 22%),
    radial-gradient(ellipse 80% 74% at 50% 54%, rgba(0, 0, 0, 0) 56%, rgba(20, 28, 10, 0.2) 82%, rgba(14, 18, 6, 0.46) 100%); }
.hb-sky { position: absolute; left: 0; right: 0; top: 0; height: 30vh;
  background:
    radial-gradient(ellipse 34% 46% at 18% 6%, rgba(250, 252, 255, 0.55), rgba(250, 252, 255, 0) 70%),
    radial-gradient(ellipse 26% 34% at 42% 2%, rgba(240, 246, 252, 0.45), rgba(240, 246, 252, 0) 70%),
    radial-gradient(ellipse 40% 50% at 8% 18%, rgba(150, 162, 186, 0.32), rgba(150, 162, 186, 0) 70%),
    linear-gradient(to bottom, rgba(200, 224, 236, 0.55), rgba(236, 226, 196, 0.25) 60%, rgba(236, 226, 196, 0) 100%); }
.hb-cloud { position: absolute; top: 2vh; height: 9vh; width: 34vw; border-radius: 50%; filter: blur(14px);
  background: radial-gradient(ellipse at 50% 60%, rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0) 70%);
  animation: hb-cloud 60s linear infinite; }
.hb-sun { position: absolute; right: -12vmax; top: -14vmax; width: 48vmax; height: 48vmax; border-radius: 50%; mix-blend-mode: screen;
  background: radial-gradient(circle, rgba(255, 250, 226, 0.9) 0%, rgba(255, 228, 160, 0.42) 24%, rgba(255, 210, 130, 0.1) 48%, rgba(255, 210, 130, 0) 66%); }
.hb-rays { position: absolute; right: 0; top: 0; width: 84vw; height: 92vh; mix-blend-mode: screen; transform-origin: 100% 0; animation: mo-rays 11s ease-in-out infinite; }
.hb-ray { position: absolute; right: 0; top: 0; height: 7vh; width: 120%; transform-origin: 100% 0;
  background: linear-gradient(to left, rgba(255, 240, 196, 0.2), rgba(255, 240, 196, 0) 80%); filter: blur(7px); }
.hb-mist { position: absolute; left: 0; right: 0; top: 46vh; height: 20vh; opacity: 0.5; mix-blend-mode: screen;
  background: radial-gradient(ellipse 30% 50% at 8% 50%, rgba(236, 244, 240, 0.32), rgba(236, 244, 240, 0) 70%),
              radial-gradient(ellipse 30% 50% at 94% 46%, rgba(236, 244, 240, 0.3), rgba(236, 244, 240, 0) 70%);
  animation: mo-drift 16s ease-in-out infinite alternate; }
.hb-limb { position: absolute; right: -1vw; top: calc(-1.5vh + env(safe-area-inset-top, 0px)); width: var(--hb-w); height: auto; overflow: visible;
  filter: drop-shadow(0 16px 20px rgba(14, 24, 8, 0.42)); }
.hb-canopy-l { position: absolute; left: -2vw; top: calc(-2vh + env(safe-area-inset-top, 0px)); width: clamp(260px, 38vw, 600px); height: auto; overflow: visible;
  filter: drop-shadow(0 14px 18px rgba(14, 24, 8, 0.36)); }
.hb-bough { transition: transform 1600ms cubic-bezier(.3,.7,.3,1); }
.hb-creeper { transition: transform 2600ms cubic-bezier(.45,.05,.4,1); }
.hb-creep { animation: hb-creep 1.4s ease-in-out infinite; }
.hb-tense { transform: translateY(1.5px) scaleY(0.93); transition: transform 300ms ease-out; }
.hb-tense .hb-creep-head { animation: none; }
.hb-creep-head { animation: hb-look 6s ease-in-out infinite; }
.hb-startle { animation: hb-startle 1200ms cubic-bezier(.2,.8,.2,1) 1 both; }
.hb-peck { animation: hb-peck 3.4s ease-in-out infinite; }
.hb-glint { animation: hb-glint 4.2s ease-in-out infinite; opacity: 0; }
.hb-arrive { animation: hb-arrive 900ms cubic-bezier(.2,.8,.2,1) 1 both; }
.hb-peek-in { animation: hb-peek-in 1100ms cubic-bezier(.2,.8,.2,1) 1 both; }
.hb-shoo { animation: hb-shoo 1300ms ease-in-out 1; transform-origin: -20px 0px; }
.hb-leaf { position: absolute; width: 22px; height: 10px; animation: hb-fall 17s linear infinite; opacity: 0; }
.hb-leaf svg { width: 100%; height: 100%; overflow: visible; }
@keyframes hb-cloud { from { transform: translateX(-40vw); } to { transform: translateX(130vw); } }
@keyframes hb-creep { 0%, 100% { transform: translateY(0) rotate(0); } 50% { transform: translateY(-1.4px) rotate(-1.5deg); } }
@keyframes hb-look { 0%, 70%, 100% { transform: rotate(0); } 80%, 90% { transform: rotate(-14deg); } }
@keyframes hb-startle { 0% { transform: translate(0, 0); } 18% { transform: translate(-10px, -16px) rotate(-10deg); } 40% { transform: translate(-22px, 0) rotate(0); } 100% { transform: translate(0, 0); } }
@keyframes hb-peck { 0%, 62%, 100% { transform: rotate(0); } 70% { transform: rotate(-22deg); } 76% { transform: rotate(-4deg); } 82% { transform: rotate(-20deg); } 88% { transform: rotate(0); } }
@keyframes hb-glint { 0%, 70%, 100% { opacity: 0; transform: scale(0.4); } 80% { opacity: 0.95; transform: scale(1.1); } 88% { opacity: 0; transform: scale(0.6); } }
@keyframes hb-arrive { from { opacity: 0; transform: translateY(26px); } to { opacity: 1; transform: translateY(0); } }
@keyframes hb-peek-in { 0% { opacity: 0; transform: translateY(30px); } 60% { opacity: 1; transform: translateY(-4px); } 100% { opacity: 1; transform: translateY(0); } }
@keyframes hb-shoo { 0%, 100% { transform: rotate(0); } 20% { transform: rotate(-4deg); } 40% { transform: rotate(3deg); } 60% { transform: rotate(-3deg); } 80% { transform: rotate(2deg); } }
@keyframes hb-fall {
  0% { transform: translate(0, 0) rotate(0); opacity: 0; }
  6% { opacity: 0.9; }
  25% { transform: translate(-5vw, 18vh) rotate(160deg); }
  50% { transform: translate(2vw, 38vh) rotate(320deg); }
  75% { transform: translate(-4vw, 58vh) rotate(520deg); opacity: 0.85; }
  100% { transform: translate(1vw, 78vh) rotate(700deg); opacity: 0; } }
@media (max-aspect-ratio: 1/1) {
  .hb-root { --hb-w: 106vw; }
  .hb-canopy-l { width: 50vw; left: -14vw; top: calc(-4vh + env(safe-area-inset-top, 0px)); }
  .hb-cloud { width: 60vw; }
  .hb-rays { width: 110vw; height: 64vh; }
}
@media (prefers-reduced-motion: reduce) {
  .hb-creep, .hb-creep-head, .hb-peck, .hb-glint, .hb-cloud, .hb-leaf, .hb-mist, .hb-rays, .hb-shoo, .hb-startle { animation: none; }
  .hb-arrive, .hb-peek-in { animation-duration: 1ms; }
  .hb-bough, .hb-creeper { transition: none; }
  .hb-glint { opacity: 0; }
}
`;

const MOTES = Array.from({ length: 14 }, (_, i) => {
  const r = rand(700 + i);
  return { left: r() * 100, top: 18 + r() * 70, size: 2 + r() * 3, delay: -r() * 14, dur: 11 + r() * 10 };
});

const FALLING = [
  { right: '18vw', top: '20vh', delay: '-3s', color: LEAF_LIGHT },
  { right: '7vw', top: '26vh', delay: '-11s', color: '#C9874A' },
  { left: '30vw', top: '10vh', delay: '-7s', color: LEAF },
];

// ---------------------------------------------------------------------------
// The scene
// ---------------------------------------------------------------------------

export default function MangoHeavyBough({
  scene, caption, allGolden, ending, basket, snatchKey, snatchFrom, goldenKey, basketKey, held,
  mango = 1, total = 5, stage = 'intro',
}: MangoOrchardProps): React.ReactElement {
  const golden = useMoment(goldenKey, 1400);
  const snatching = useMoment(snatchKey, 1700);
  const cheering = golden || (ending && allGolden);

  // The monkeys have noticed: the creeper edges closer with each mango, and the
  // troop on the wall grows. A clean harvest sends the creeper back to the tip.
  const span = Math.max(1, total - 1);
  const progress = Math.min(1, Math.max(0, (mango - 1) / span));
  const creep = stage === 'intro' ? 0 : ending ? (allGolden ? -0.15 : 1) : progress;
  const arrived = stage === 'intro' ? 0 : ending ? 3 : Math.min(3, Math.ceil(progress * 3 - 0.01));
  // The bough lifts as its load goes into the basket.
  const lift = Math.min(2.4, basket * 0.48);

  return (
    <div className={`mo-root hb-root${golden ? ' mo-nod' : ''}`} aria-hidden="true" data-testid="mango-orchard" data-scene={scene}
      data-creep={creep.toFixed(2)} data-troop={arrived} style={{ opacity: held ? 0.6 : 1 }}>
      <style dangerouslySetInnerHTML={{ __html: ORCHARD_CSS + HB_CSS }} />
      <OrchardDefs />
      <div className="hb-grade" />
      <div className="hb-warm" />
      <div className="hb-sky" />
      <div className="hb-cloud" style={{ animationDelay: '-18s' }} />
      <div className="hb-cloud" style={{ top: '7vh', animationDelay: '-46s', animationDuration: '80s', opacity: 0.7 }} />
      <div className="hb-sun" />
      <div className="hb-rays">
        {[-14, -24, -34, -45].map((deg, i) => (
          <div key={i} className="hb-ray" style={{ transform: `rotate(${deg}deg)`, opacity: [0.9, 0.6, 0.75, 0.45][i] }} />
        ))}
      </div>
      <div className="mo-dapple" style={{ left: 0, animationDelay: '-4s' }} />
      <div className="mo-dapple" style={{ right: 0, animationDelay: '-9s' }} />

      <FarTrees side="left" />
      <FarTrees side="right" />
      <div className="hb-mist" />

      {MOTES.map((m, i) => (
        <span key={i} className="mo-mote" style={{ left: `${m.left}%`, top: `${m.top}%`, width: m.size, height: m.size, animationDelay: `${m.delay}s`, animationDuration: `${m.dur}s` }} />
      ))}
      {FALLING.map((f, i) => (
        <div key={i} className="hb-leaf" style={{ left: f.left, right: f.right, top: f.top, animationDelay: f.delay }}>
          <svg viewBox="0 -12 100 24" aria-hidden="true"><path d={LEAF_D} fill={f.color} /></svg>
        </div>
      ))}

      <svg className="hb-canopy-l" viewBox="-20 -20 440 200" aria-hidden="true">
        <Canopy model={LEFT_CANOPY} id="mo-left" />
      </svg>
      <Bough creep={creep} startled={golden} tense={stage === 'landing'} lift={lift} />

      <WallScene sitting={snatching ? 1 : 2}>
        <Troop arrived={arrived} />
      </WallScene>
      <GrandfatherScene cheering={cheering} basket={basket} dropKey={basketKey} shooing={snatching} />

      {snatching && <MonkeyThief key={`thief-${snatchKey}`} from={snatchFrom} />}
      {golden && <div key={`glow-${goldenKey}`} className="mo-golden-glow" />}
      {snatching && <div key={`tint-${snatchKey}`} className="mo-snatch-tint" />}

      <div className="mo-grain" />

      {caption && <CaptionCard key={caption.line} caption={caption} golden={ending && allGolden} />}
    </div>
  );
}
