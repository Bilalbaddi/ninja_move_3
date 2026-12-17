'use client';

/**
 * chai-travellers.tsx — the travellers off the seven o'clock train, queuing
 * at Raman Chettan's counter for their glass of chai ("The Chai Stall",
 * Level 2: "Each full curl pours one glass, and the queue of travellers gets
 * shorter").
 *
 * Six of them, drawn in Chettan's hand (220 × 480, facing right, feet at the
 * bottom), each from a different corner of a Kerala morning:
 *   amma     a grandmother in a cream set-mundu with a gold border, a cloth
 *            bag on her arm;
 *   office   a clerk in a pressed blue shirt, a laptop bag across his chest;
 *   student  a college girl in a yellow churidar and a green dupatta, a
 *            backpack;
 *   lungi    a fish-market man in a checked lungi, a towel on his shoulder;
 *   grandpa  a retired teacher in white, round spectacles, a black umbrella
 *            hooked on his arm;
 *   teen     a boy in a red T-shirt with headphones round his neck.
 *
 * Poses: `wait` (in the queue), `reach` (the one at the counter, as the glass
 * is poured), `sip` (walking away with the glass at the lips).
 *
 * The queue stands on the platform beyond the counter: the one at the front
 * by the glass, the rest along the platform towards the front of the stall,
 * each a little further back. Only transform/opacity animate.
 */

import React from 'react';
import { CHAI, CHAI_DEEP, FROTH, GOLD, GOLD_LIGHT } from './chai-palette';

export const CHAI_TRAVELLER_CSS = `
@keyframes tq-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-1.5%); } }
@keyframes tq-join { from { opacity: 0; transform: translateX(var(--jx, 30px)); } to { opacity: 1; transform: translateX(0); } }
@keyframes tq-leave { 0% { transform: translateX(0); opacity: 1; } 12% { transform: translateX(0); opacity: 1; } 80% { opacity: 1; } 100% { transform: translateX(var(--lx, 300px)); opacity: 0; } }
@keyframes tq-step { 0%, 100% { transform: translateY(0) rotate(0deg); } 50% { transform: translateY(-2.2%) rotate(-1deg); } }
@keyframes tq-reach { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(-4deg); } }
.tq-bob { animation: tq-bob var(--bob, 3.4s) ease-in-out var(--bd, 0s) infinite; }
.tq-join { animation: tq-join 0.7s cubic-bezier(.2,.8,.3,1) both; }
.tq-leave { animation: tq-leave 2.6s cubic-bezier(.4,0,.6,1) both; }
.tq-step { animation: tq-step 0.5s ease-in-out infinite; }
.tq-reach { transform-box: view-box; transform-origin: 140px 150px; animation: tq-reach 1.2s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .tq-bob, .tq-step, .tq-reach { animation: none !important; }
  .tq-join, .tq-leave { animation-duration: 0.01s !important; }
}
`;

export type TravellerKind = 'amma' | 'office' | 'student' | 'lungi' | 'grandpa' | 'teen' | 'onamAmma' | 'onamMan' | 'dhavani' | 'nri';
export type TravellerPose = 'wait' | 'reach' | 'sip';

export const TRAVELLER_KINDS: readonly TravellerKind[] = Object.freeze(['office', 'amma', 'teen', 'student', 'lungi', 'grandpa']);

/**
 * The Onam rush (Level 3): travellers going home for the festival in their
 * Onam clothes, each carrying something for it.
 *   onamAmma  a grandmother in a kasavu saree, jasmine in her hair, a gift bag;
 *   onamMan   a man in a kasavu mundu and a cream silk shirt, a bunch of
 *             nendran bananas for the sadya;
 *   dhavani   a girl in a green pattu pavada and a gold half-saree, jasmine in
 *             her braid, a basket of marigolds for the pookalam;
 *   nri       a son home from the Gulf, sunglasses up on his head, a suitcase.
 */
export const FESTIVAL_KINDS: readonly TravellerKind[] = Object.freeze(['onamMan', 'onamAmma', 'nri', 'dhavani', 'grandpa', 'teen']);

interface Look {
  skin: string;
  skinShade: string;
  hair: string;
  hairStyle: 'bun' | 'side' | 'braid' | 'curly' | 'bald' | 'crop';
  top: string;
  topShade: string;
  sleeve: 'short' | 'long' | 'elbow';
  lower: 'mundu' | 'trousers' | 'lungi' | 'salwar' | 'pavada';
  lowerFill: string;
  lowerShade: string;
  drape?: string;
  border?: string;
  extra: 'clothBag' | 'laptopBag' | 'backpack' | 'towel' | 'umbrella' | 'headphones' | 'giftBag' | 'bananaBunch' | 'flowerBasket' | 'suitcase';
  moustache?: string;
  specs?: boolean;
  bindi?: boolean;
  slim?: boolean;
  /** A string of jasmine in the hair. */
  jasmine?: boolean;
  /** Sunglasses pushed up on the head. */
  shades?: boolean;
}

const LOOKS: Readonly<Record<TravellerKind, Look>> = Object.freeze({
  amma: {
    skin: '#8C5A3B', skinShade: '#6E4329', hair: '#9A948C', hairStyle: 'bun', top: '#8E2B3A', topShade: '#6E1F2C', sleeve: 'elbow',
    lower: 'mundu', lowerFill: '#F6F0E0', lowerShade: '#E2D8C0', drape: '#F8F1DF', border: GOLD, extra: 'clothBag', bindi: true,
  },
  office: {
    skin: '#7A4A30', skinShade: '#5E3420', hair: '#1E1612', hairStyle: 'side', top: '#9CC3E4', topShade: '#7FA6C8', sleeve: 'long',
    lower: 'trousers', lowerFill: '#3B3F4A', lowerShade: '#2C2F38', extra: 'laptopBag', moustache: '#1E1612', slim: true,
  },
  student: {
    skin: '#A8714C', skinShade: '#86553A', hair: '#1A1210', hairStyle: 'braid', top: '#F0C23A', topShade: '#D9A923', sleeve: 'elbow',
    lower: 'salwar', lowerFill: '#F5EFDF', lowerShade: '#E2D9C2', drape: '#2F8A57', extra: 'backpack', bindi: true, slim: true,
  },
  lungi: {
    skin: '#6E4329', skinShade: '#53311E', hair: '#141010', hairStyle: 'curly', top: '#5FAE8C', topShade: '#468E70', sleeve: 'short',
    lower: 'lungi', lowerFill: '#2E6F8F', lowerShade: '#215670', extra: 'towel', moustache: '#141010',
  },
  grandpa: {
    skin: '#9A6A48', skinShade: '#7A5034', hair: '#E4DFD6', hairStyle: 'bald', top: '#C9B8E2', topShade: '#A894C8', sleeve: 'long',
    lower: 'mundu', lowerFill: '#FAF6EA', lowerShade: '#E5DEC9', border: '#C9A43A', extra: 'umbrella', specs: true, moustache: '#E4DFD6',
  },
  teen: {
    skin: '#B98A64', skinShade: '#956A48', hair: '#2A1E18', hairStyle: 'crop', top: '#C9433A', topShade: '#A3332C', sleeve: 'short',
    lower: 'trousers', lowerFill: '#3D5C8A', lowerShade: '#2E4870', extra: 'headphones', slim: true,
  },
  onamAmma: {
    skin: '#9A6A48', skinShade: '#7A5034', hair: '#B9B3AA', hairStyle: 'bun', top: '#2F7D4F', topShade: '#1F5E39', sleeve: 'elbow',
    lower: 'mundu', lowerFill: '#FBF5E4', lowerShade: '#E8DCBC', drape: '#FBF4E2', border: GOLD, extra: 'giftBag', bindi: true, jasmine: true,
  },
  onamMan: {
    skin: '#7A4A30', skinShade: '#5E3420', hair: '#1E1612', hairStyle: 'side', top: '#F4E9CC', topShade: '#DCCDA6', sleeve: 'long',
    lower: 'mundu', lowerFill: '#FBF7EC', lowerShade: '#E5DEC9', border: GOLD, extra: 'bananaBunch', moustache: '#1E1612',
  },
  dhavani: {
    skin: '#A8714C', skinShade: '#86553A', hair: '#1A1210', hairStyle: 'braid', top: '#B5173A', topShade: '#8E1230', sleeve: 'elbow',
    lower: 'pavada', lowerFill: '#2E8A57', lowerShade: '#1F6B42', drape: '#F3D488', border: GOLD, extra: 'flowerBasket', bindi: true, jasmine: true, slim: true,
  },
  nri: {
    skin: '#8C5A3B', skinShade: '#6E4329', hair: '#141010', hairStyle: 'crop', top: '#2F6FA8', topShade: '#24588A', sleeve: 'short',
    lower: 'trousers', lowerFill: '#C9B88E', lowerShade: '#A8986E', extra: 'suitcase', moustache: '#141010', shades: true,
  },
});

/** A tea glass held in a hand at (0, 0). */
function HeldGlass({ tilt = 0 }: { tilt?: number }) {
  return (
    <g transform={`rotate(${tilt})`}>
      <path d="M-9 -26 L 9 -26 L 7 2 L -7 2 Z" fill={CHAI} />
      <path d="M-9 -26 L 9 -26 L 8.6 -20 L -8.6 -20 Z" fill={FROTH} />
      <path d="M-10 -28 L 10 -28 L 8 3 L -8 3 Z" fill="rgba(235, 248, 250, 0.18)" stroke="rgba(255,255,255,0.9)" strokeWidth={1.6} strokeLinejoin="round" />
      <path d="M-6 -22 L -5 -2" stroke="rgba(255,255,255,0.6)" strokeWidth={1.6} strokeLinecap="round" />
      <path d="M-3 -32 C -6 -38 0 -40 -2 -46 M4 -32 C 1 -38 7 -40 5 -46" stroke="rgba(255,255,255,0.55)" strokeWidth={2} strokeLinecap="round" fill="none" />
    </g>
  );
}

function Hair({ lk }: { lk: Look }) {
  const h = lk.hair;
  switch (lk.hairStyle) {
    case 'bun':
      return (
        <g fill={h}>
          <path d="M86 84 C 80 58 94 40 116 40 C 132 40 142 48 146 60 C 136 52 116 50 104 58 C 96 64 92 74 92 88 Z" />
          <circle cx={84} cy={66} r={14} />
          <path d="M92 54 C 100 48 112 46 124 48" stroke="rgba(255,255,255,0.25)" strokeWidth={2} fill="none" />
        </g>
      );
    case 'side':
      return (
        <g fill={h}>
          <path d="M86 86 C 80 56 96 40 118 40 C 136 40 146 50 148 62 C 138 54 126 54 116 58 C 106 56 96 62 94 74 C 93 80 92 86 90 90 Z" />
        </g>
      );
    case 'braid':
      return (
        <g fill={h}>
          <path d="M86 90 C 78 58 94 40 116 40 C 134 40 146 50 148 64 C 136 52 116 50 104 58 C 96 64 92 76 92 92 Z" />
          {[0, 1, 2, 3, 4, 5].map(i => <ellipse key={i} cx={82 - i * 1.2} cy={102 + i * 18} rx={8 - i * 0.6} ry={10} />)}
          <path d="M80 200 L 76 214 L 86 212 Z" fill="#E8402E" />
        </g>
      );
    case 'curly':
      return (
        <g fill={h}>
          {[[92, 60], [104, 48], [118, 44], [132, 48], [142, 58], [88, 76], [96, 54]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={12} />)}
          <path d="M86 86 C 82 70 86 56 96 50 L 100 80 Z" />
        </g>
      );
    case 'bald':
      return (
        <g fill={h}>
          <path d="M86 88 C 82 72 86 62 92 58 C 92 70 94 80 98 92 Z" />
          <path d="M92 58 C 96 54 100 52 104 52 C 100 56 98 60 96 66 Z" opacity={0.8} />
        </g>
      );
    case 'crop':
      return (
        <g fill={h}>
          <path d="M86 84 C 82 56 98 42 118 42 C 136 42 146 52 146 64 C 140 58 132 56 124 58 L 120 54 L 114 60 C 104 58 96 64 94 76 L 92 88 Z" />
        </g>
      );
  }
}

/** The head, facing right, at the same place as Chettan's. */
function Head({ lk, sipping }: { lk: Look; sipping: boolean }) {
  return (
    <g>
      <path d="M104 104 L 106 132 L 128 132 L 128 104 Z" fill={lk.skinShade} />
      <ellipse cx={117} cy={80} rx={29} ry={33} fill={lk.skin} />
      <ellipse cx={126} cy={62} rx={12} ry={8} fill="rgba(255,255,255,0.12)" />
      <Hair lk={lk} />
      {lk.jasmine ? (
        <g>
          {Array.from({ length: 9 }, (_, i) => {
            const t = i / 8;
            const x = lk.hairStyle === 'braid' ? 90 - t * 10 : 70 + t * 20 - Math.sin(t * Math.PI) * 8;
            const y = lk.hairStyle === 'braid' ? 52 + t * 70 : 52 + t * 28;
            return <circle key={i} cx={x} cy={y} r={3.6} fill="#FFFDF4" stroke="#DCD6C2" strokeWidth={0.8} />;
          })}
        </g>
      ) : null}
      {lk.shades ? (
        <g>
          <path d="M96 52 C 108 44 130 44 144 52" stroke="#1A1A1E" strokeWidth={2.4} fill="none" />
          <rect x={120} y={45} width={18} height={9} rx={4} fill="#1A1A1E" />
          <rect x={123} y={47} width={6} height={3} rx={1.5} fill="rgba(255,255,255,0.35)" />
        </g>
      ) : null}
      <ellipse cx={101} cy={84} rx={6.5} ry={9.5} fill={lk.skinShade} />
      {lk.bindi ? null : <path d="M101 79 C 104 81 104 87 101 89" stroke="rgba(40,20,10,0.5)" strokeWidth={1.2} fill="none" />}
      {lk.bindi ? <circle cx={101} cy={94} r={2.2} fill={GOLD_LIGHT} /> : null}
      <path d="M126 68 C 131 65 138 65 142 68" stroke={lk.hair === '#E4DFD6' || lk.hair === '#9A948C' ? '#6E6860' : '#1E1612'} strokeWidth={2.6} strokeLinecap="round" fill="none" />
      {sipping ? (
        <path d="M130 76 C 133 78 137 78 140 76" stroke="#2A1A12" strokeWidth={2} strokeLinecap="round" fill="none" />
      ) : (
        <g>
          <ellipse cx={135} cy={76} rx={3} ry={3.4} fill="#2A1A12" />
          <circle cx={136} cy={75} r={0.9} fill="#FFFFFF" />
        </g>
      )}
      <path d="M142 74 C 149 83 150 88 145 91 C 142 92 140 91 140 91" fill={lk.skin} stroke={lk.skinShade} strokeWidth={1.3} />
      {lk.moustache ? (
        <path d="M128 97 C 133 93 141 93 146 97 C 148 100 147 102 145 102 C 141 99 136 99 131 101 C 128 102 126 100 128 97 Z" fill={lk.moustache} />
      ) : null}
      <path d="M134 107 C 138 109 141 109 143 106" stroke="#5A2E1E" strokeWidth={1.8} strokeLinecap="round" fill="none" />
      {lk.bindi ? <circle cx={138} cy={60} r={2.6} fill="#C42D25" /> : null}
      {lk.specs ? (
        <g fill="none" stroke="#2A2420" strokeWidth={1.8}>
          <circle cx={134} cy={76} r={7.5} />
          <path d="M126 75 L 104 78" />
        </g>
      ) : null}
    </g>
  );
}

function ArmPath({ s, e, h, lk }: { s: [number, number]; e: [number, number]; h: [number, number]; lk: Look }) {
  const sleeveTo: [number, number] = lk.sleeve === 'long'
    ? h
    : lk.sleeve === 'elbow'
      ? e
      : [s[0] + (e[0] - s[0]) * 0.5, s[1] + (e[1] - s[1]) * 0.5];
  const sleevePts = lk.sleeve === 'long' ? `M${s[0]} ${s[1]} L ${e[0]} ${e[1]} L ${h[0]} ${h[1]}` : `M${s[0]} ${s[1]} L ${sleeveTo[0]} ${sleeveTo[1]}`;
  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={`M${s[0]} ${s[1]} L ${e[0]} ${e[1]} L ${h[0]} ${h[1]}`} stroke={lk.skin} strokeWidth={15} />
      <path d={sleevePts} stroke={lk.top} strokeWidth={lk.sleeve === 'long' ? 18 : 21} />
      <circle cx={h[0]} cy={h[1]} r={7.5} fill={lk.skin} stroke={lk.skinShade} strokeWidth={1} />
    </g>
  );
}

export function Traveller({ kind, pose, style }: { kind: TravellerKind; pose: TravellerPose; style?: React.CSSProperties }) {
  const lk = LOOKS[kind];
  const w0 = lk.slim ? 80 : 74;
  const w1 = lk.slim ? 144 : 150;
  const gid = `tv-${kind}`;
  return (
    <svg viewBox="0 0 220 480" preserveAspectRatio="xMidYMax meet" style={style} aria-hidden="true">
      <defs>
        <linearGradient id={`${gid}-top`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={lk.topShade} />
          <stop offset="0.55" stopColor={lk.top} />
          <stop offset="1" stopColor={lk.topShade} />
        </linearGradient>
        <linearGradient id={`${gid}-low`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={lk.lowerShade} />
          <stop offset="0.5" stopColor={lk.lowerFill} />
          <stop offset="1" stopColor={lk.lowerShade} />
        </linearGradient>
        {lk.lower === 'lungi' ? (
          <pattern id={`${gid}-check`} x="0" y="0" width="14" height="14" patternUnits="userSpaceOnUse">
            <rect width="14" height="14" fill={lk.lowerFill} />
            <rect width="14" height="4" fill="#1C4A60" />
            <rect width="3" height="14" fill="#7FB6CF" opacity={0.6} />
          </pattern>
        ) : null}
      </defs>

      {/* behind the body: the backpack, the umbrella, the back arm */}
      {lk.extra === 'backpack' ? <rect x={52} y={146} width={40} height={88} rx={12} fill="#2B4A6E" stroke="#1D3450" strokeWidth={2} /> : null}
      {lk.extra === 'umbrella' ? (
        <g>
          <path d="M70 160 L 64 340" stroke="#1A1A1E" strokeWidth={9} strokeLinecap="round" />
          <path d="M58 170 C 52 230 54 300 64 344 C 74 300 78 230 72 170 Z" fill="#1A1A1E" />
        </g>
      ) : null}
      {lk.extra === 'bananaBunch' ? (
        <g>
          {/* a bunch of nendran bananas for the sadya, carried by its stalk */}
          <path d="M80 246 L 72 270" stroke="#6E8A3A" strokeWidth={7} strokeLinecap="round" />
          {[0, 1, 2, 3].map(r => (
            <g key={r}>
              {[-1, 1].map(side => [0, 1].map(k => (
                <path key={`${side}-${k}`} d={`M${72 + side * 3} ${276 + r * 18 + k * 3} C ${72 + side * 14} ${272 + r * 18} ${72 + side * 22} ${260 + r * 18} ${72 + side * 20} ${246 + r * 18 + k * 3}`}
                  stroke={r < 2 ? '#C9D24A' : '#E8C83C'} strokeWidth={8} strokeLinecap="round" fill="none" />
              )))}
            </g>
          ))}
          <path d="M72 338 C 66 348 76 354 70 362" stroke="#5E2A3A" strokeWidth={6} strokeLinecap="round" fill="none" />
        </g>
      ) : null}
      {lk.extra === 'giftBag' ? (
        <g>
          {/* a festival gift bag: crimson with a gold kasavu band */}
          <path d="M62 248 C 64 236 82 236 84 248" stroke="#8E1230" strokeWidth={3} fill="none" />
          <rect x={50} y={248} width={46} height={50} rx={4} fill="#B5173A" stroke="#8E1230" strokeWidth={1.6} />
          <rect x={50} y={282} width={46} height={7} fill={GOLD} />
          <circle cx={73} cy={266} r={8} fill="none" stroke={GOLD_LIGHT} strokeWidth={2} />
          <circle cx={73} cy={266} r={3} fill={GOLD_LIGHT} />
        </g>
      ) : null}
      <path d="M86 156 L 80 206 L 82 252" stroke={lk.skin} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d={lk.sleeve === 'long' ? 'M86 156 L 80 206 L 82 252' : 'M86 156 L 83 186'} stroke={lk.topShade} strokeWidth={lk.sleeve === 'long' ? 17 : 20} strokeLinecap="round" strokeLinejoin="round" fill="none" />

      {/* the lower garment */}
      {lk.lower === 'trousers' ? (
        <g>
          <path d={`M${w0} 246 L ${w1} 246 L 146 474 L 120 474 L 112 300 L 104 474 L 78 474 Z`} fill={`url(#${gid}-low)`} />
          <path d="M70 470 L 104 470 L 104 480 L 66 480 Z M118 470 L 152 470 L 156 480 L 118 480 Z" fill="#2A1E18" />
        </g>
      ) : lk.lower === 'pavada' ? (
        <g>
          {/* a pattu pavada: a long, full silk skirt with a wide gold border */}
          <path d={`M${w0 - 4} 246 L ${w1 + 4} 246 C 162 330 170 404 174 476 L 50 476 C 54 404 62 330 ${w0 - 4} 246 Z`} fill={`url(#${gid}-low)`} />
          {[92, 112, 132].map(px => <path key={px} d={`M${px} 252 C ${px + (px - 112) * 0.2} 340 ${px + (px - 112) * 0.45} 410 ${px + (px - 112) * 0.6} 444`} stroke={lk.lowerShade} strokeWidth={2.4} fill="none" opacity={0.8} />)}
          <path d="M51 440 L 174 440 L 174 466 L 50 466 Z" fill={lk.border ?? GOLD} />
          <path d="M51 446 L 174 446 M51 460 L 174 460" stroke={GOLD_LIGHT} strokeWidth={1.4} />
          <path d="M80 476 L 102 476 L 102 480 L 78 480 Z M122 476 L 144 476 L 146 480 L 122 480 Z" fill="#8A5A3A" />
        </g>
      ) : lk.lower === 'salwar' ? (
        <g>
          <path d={`M${w0 + 2} 246 L ${w1 - 2} 246 C 152 330 150 400 148 474 L 76 474 C 74 400 72 330 ${w0 + 2} 246 Z`} fill={`url(#${gid}-low)`} />
          <path d="M72 470 L 104 470 L 104 480 L 70 480 Z M118 470 L 150 470 L 152 480 L 118 480 Z" fill="#8A5A3A" />
        </g>
      ) : (
        <g>
          <path d={`M${w0 - 4} 246 L ${w1 + 4} 246 C 156 320 160 400 162 476 L 60 476 C 62 400 66 320 ${w0 - 4} 246 Z`} fill={lk.lower === 'lungi' ? `url(#${gid}-check)` : `url(#${gid}-low)`} />
          {lk.border ? <path d="M62 452 L 162 452 L 162 462 L 62 462 Z" fill={lk.border} /> : null}
          {lk.border ? <path d={`M126 248 C 128 320 131 400 133 476`} stroke={lk.border} strokeWidth={4} fill="none" /> : null}
          <path d="M74 476 L 100 476 L 100 480 L 72 480 Z M120 476 L 146 476 L 148 480 L 120 480 Z" fill={lk.skinShade} />
        </g>
      )}

      {/* the top */}
      <path d={`M${w0 + 8} 136 C 96 128 132 128 ${w1 - 4} 138 C ${w1 + 4} 168 ${w1 + 6} 214 ${w1 + 2} 252 L ${w0 - 4} 252 C ${w0 - 8} 214 ${w0 - 4} 166 ${w0 + 8} 136 Z`} fill={`url(#${gid}-top)`} />
      {lk.lower === 'salwar' ? (
        <path d={`M${w0 - 4} 246 L ${w1 + 2} 246 L ${w1 + 8} 330 L ${w0 - 10} 330 Z`} fill={`url(#${gid}-top)`} />
      ) : null}
      {lk.extra === 'headphones' ? null : <path d="M112 136 L 118 160 L 124 136" stroke={lk.topShade} strokeWidth={2} fill="none" />}
      {lk.lower === 'trousers' && lk.extra !== 'headphones' ? <path d={`M${w0 - 2} 244 L ${w1 + 2} 244`} stroke="#2A1E18" strokeWidth={5} /> : null}

      {/* the drape: a set-mundu's upper cloth, or a dupatta */}
      {lk.drape && (lk.lower === 'mundu' || lk.lower === 'pavada') ? (
        <g>
          <path d="M140 140 C 128 176 106 214 84 248 L 74 236 C 90 206 110 170 122 134 Z" fill={lk.drape} />
          <path d="M140 140 C 128 176 106 214 84 248" stroke={lk.border ?? GOLD} strokeWidth={4} fill="none" />
        </g>
      ) : null}
      {lk.drape && lk.lower === 'salwar' ? (
        <g>
          <path d="M86 132 C 96 128 132 128 146 136 C 140 146 134 150 126 150 C 112 146 98 146 90 152 Z" fill={lk.drape} />
          <path d="M86 140 C 80 180 78 230 82 290 L 94 288 C 92 230 92 180 96 146 Z" fill={lk.drape} />
        </g>
      ) : null}
      {lk.extra === 'towel' ? (
        <g>
          <path d="M92 132 C 102 128 110 130 114 136 L 108 224 L 92 226 C 88 190 88 160 92 132 Z" fill="#F4F1EA" />
          <path d="M92 214 L 108 212 M92 220 L 108 218" stroke="#C9433A" strokeWidth={2.4} />
        </g>
      ) : null}
      {lk.extra === 'laptopBag' ? (
        <g>
          <path d="M98 134 L 150 240" stroke="#2C2420" strokeWidth={6} strokeLinecap="round" />
          <rect x={136} y={226} width={46} height={40} rx={5} fill="#3A2C24" stroke="#241A14" strokeWidth={2} />
        </g>
      ) : null}
      {lk.extra === 'backpack' ? <path d="M98 136 C 104 160 106 190 104 220" stroke="#1D3450" strokeWidth={6} strokeLinecap="round" fill="none" /> : null}

      {/* the head */}
      <Head lk={lk} sipping={pose === 'sip'} />
      {lk.extra === 'headphones' ? (
        <g>
          <path d="M98 126 C 104 144 128 146 138 128" stroke="#1E1E22" strokeWidth={5} fill="none" strokeLinecap="round" />
          <ellipse cx={98} cy={124} rx={7} ry={9} fill="#1E1E22" />
          <ellipse cx={138} cy={126} rx={7} ry={9} fill="#1E1E22" />
        </g>
      ) : null}

      {lk.extra === 'suitcase' ? (
        <g>
          {/* a trolley suitcase standing beside them, home from the Gulf */}
          <path d="M168 300 L 160 258 M178 300 L 170 258" stroke="#5E646A" strokeWidth={3} />
          <path d="M156 256 L 174 256" stroke="#2A2E33" strokeWidth={6} strokeLinecap="round" />
          <rect x={146} y={298} width={60} height={160} rx={10} fill="#6B2C3A" stroke="#4A1D28" strokeWidth={2} />
          {[318, 348, 378, 408, 438].map(ry => <path key={ry} d={`M150 ${ry} L 202 ${ry}`} stroke="#4A1D28" strokeWidth={2} opacity={0.6} />)}
          <rect x={146} y={330} width={60} height={10} fill={GOLD} opacity={0.85} />
          <circle cx={156} cy={466} r={7} fill="#1E1E22" />
          <circle cx={196} cy={466} r={7} fill="#1E1E22" />
        </g>
      ) : null}

      {/* the front arm */}
      {pose === 'reach' ? (
        <g className="tq-reach">
          <ArmPath s={[140, 152]} e={[172, 196]} h={[204, 208]} lk={lk} />
        </g>
      ) : pose === 'sip' ? (
        <g>
          <ArmPath s={[140, 152]} e={[160, 206]} h={[150, 132]} lk={lk} />
          <g transform="translate(152 132)">
            <HeldGlass tilt={-24} />
          </g>
        </g>
      ) : lk.extra === 'clothBag' ? (
        <g>
          <ArmPath s={[140, 152]} e={[150, 206]} h={[132, 232]} lk={lk} />
          <path d="M122 232 C 120 252 124 262 130 266 L 162 266 C 168 262 170 252 168 232 Z" fill="#C9A86A" stroke="#9A7A44" strokeWidth={2} />
          <path d="M130 232 C 134 220 156 220 160 232" stroke="#9A7A44" strokeWidth={3} fill="none" />
          <path d="M132 248 L 160 248" stroke={CHAI_DEEP} strokeWidth={2} opacity={0.5} />
        </g>
      ) : lk.extra === 'umbrella' ? (
        <ArmPath s={[140, 152]} e={[150, 204]} h={[146, 248]} lk={lk} />
      ) : lk.extra === 'suitcase' ? (
        <ArmPath s={[140, 152]} e={[154, 206]} h={[164, 254]} lk={lk} />
      ) : lk.extra === 'flowerBasket' ? (
        <g>
          <ArmPath s={[140, 152]} e={[152, 204]} h={[138, 236]} lk={lk} />
          {/* a basket of marigolds and thumba for the pookalam, on the hip */}
          <path d="M112 236 L 176 236 L 168 274 L 120 274 Z" fill="#B88A4A" stroke="#8A5E2A" strokeWidth={2} />
          {[244, 254, 264].map(by => <path key={by} d={`M${114 + (by - 236) * 0.2} ${by} L ${174 - (by - 236) * 0.2} ${by}`} stroke="#8A5E2A" strokeWidth={1.4} opacity={0.7} />)}
          {[[122, 230], [134, 226], [146, 228], [158, 225], [168, 231], [140, 234], [128, 236], [154, 236]].map(([fx, fy], i) => (
            <circle key={i} cx={fx} cy={fy} r={6.5} fill={i % 3 === 2 ? '#FBF8EE' : i % 2 ? '#FFC21F' : '#F28A1B'} stroke="rgba(120,60,0,0.3)" strokeWidth={0.8} />
          ))}
        </g>
      ) : (
        <ArmPath s={[140, 152]} e={[148, 206]} h={[146, 252]} lk={lk} />
      )}
    </svg>
  );
}

/** One of the line: who, and when they joined. */
export interface QueuePerson {
  id: number;
  kind: TravellerKind;
}

/** The kind of the traveller with this number, so neighbours differ and each side of the platform has its own order. */
export function travellerKind(id: number, side: number, kinds: readonly TravellerKind[] = TRAVELLER_KINDS): TravellerKind {
  const k = kinds;
  return k[(id + side * 3) % k.length];
}

/** How many wait in the line after `served` glasses (it starts at `start` and gets shorter, never empty). */
export function queueLength(served: number, start = 6): number {
  return Math.max(1, start - Math.ceil(served / 2));
}

export interface QueueLayout {
  /** The front of the line: x of the one at the counter, px. */
  x0: number;
  /** The counter's top edge, px. */
  counterY: number;
  /** +1: the line runs towards screen right; -1: left. */
  dir: 1 | -1;
  /** The height of the one at the front, px. */
  h: number;
  /** The screen's width (people past it are not drawn). */
  W: number;
}

/**
 * The line of travellers at the counter, in screen pixels. `served` glasses
 * have gone (each to the one at the front, who then walks away sipping);
 * `reaching` while the next glass is being poured.
 */
export function TravellerQueue({ layout, served, side, reaching, kinds = TRAVELLER_KINDS }: {
  layout: QueueLayout; served: number; side: number; reaching: boolean;
  /** Who queues (the Onam rush has its own travellers). */
  kinds?: readonly TravellerKind[];
}) {
  const { x0, counterY, dir, h, W } = layout;
  const len = queueLength(served);
  const people: QueuePerson[] = Array.from({ length: len }, (_, i) => {
    const id = served + i;
    return { id, kind: travellerKind(id, side, kinds) };
  });
  const gap = h * 0.27;
  const spot = (i: number) => {
    const s = 1 - Math.min(i, 6) * 0.075;
    const fh = h * s;
    const x = x0 + dir * (i * gap * (1 - i * 0.035));
    const top = counterY - fh * 0.53 - i * h * 0.022;
    return { x, top, fh, s };
  };
  const leaving = served > 0 ? { id: served - 1, kind: travellerKind(served - 1, side, kinds) } : null;
  const faceFlip = dir > 0 ? -1 : 1; // the line faces the counter
  return (
    <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
      {people.map((p, i) => {
        const sp = spot(i);
        const fw = sp.fh * (220 / 480);
        if (sp.x - fw > W + 40 || sp.x + fw < -40) return null;
        return (
          <div
            key={`${side}-${p.id}`}
            className={i === len - 1 && served > 0 ? 'tq-join' : undefined}
            style={{
              position: 'absolute', left: sp.x - fw / 2, top: sp.top, width: fw, height: sp.fh, zIndex: 20 - i,
              transition: 'left 0.7s cubic-bezier(.3,.7,.3,1), top 0.7s cubic-bezier(.3,.7,.3,1), width 0.7s cubic-bezier(.3,.7,.3,1), height 0.7s cubic-bezier(.3,.7,.3,1)',
              ['--jx' as string]: `${dir * 40}px`,
            } as React.CSSProperties}
          >
            <div className="tq-bob" style={{ width: '100%', height: '100%', ['--bd' as string]: `${(p.id % 5) * -0.7}s`, ['--bob' as string]: `${3 + (p.id % 3) * 0.5}s` } as React.CSSProperties}>
              <div style={{ width: '100%', height: '100%', transform: `scaleX(${faceFlip})` }}>
                <Traveller kind={p.kind} pose={i === 0 && reaching ? 'reach' : 'wait'} style={{ width: '100%', height: '100%', overflow: 'visible' }} />
              </div>
            </div>
          </div>
        );
      })}
      {/* The one just served walks off along the platform, sipping. */}
      {leaving ? (() => {
        const sp = spot(0);
        const fw = sp.fh * (220 / 480);
        return (
          <div
            key={`leave-${side}-${leaving.id}`}
            className="tq-leave"
            style={{
              position: 'absolute', left: sp.x - fw / 2 + dir * fw * 0.15, top: sp.top + h * 0.02, width: fw, height: sp.fh, zIndex: 25,
              ['--lx' as string]: `${(dir * Math.max(W * 0.5, fw * 4)).toFixed(0)}px`,
            } as React.CSSProperties}
          >
            <div className="tq-step" style={{ width: '100%', height: '100%' }}>
              <div style={{ width: '100%', height: '100%', transform: `scaleX(${-faceFlip})` }}>
                <Traveller kind={leaving.kind} pose="sip" style={{ width: '100%', height: '100%', overflow: 'visible' }} />
              </div>
            </div>
          </div>
        );
      })() : null}
    </div>
  );
}
