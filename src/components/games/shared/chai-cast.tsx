'use client';

/**
 * chai-cast.tsx — Raman Chettan, who keeps the best chai stall on the
 * platform at Kozhikode ("The Chai Stall", every Arm Curl level).
 *
 * An older Malayali man in a cream half-sleeve shirt and a white mundu with
 * its gold kasavu border, a red-and-white checked thorthu over his shoulder, a
 * grey moustache, and a bandage on his wrist: it is sore today, which is why
 * the player is pouring. Drawn facing right, 220 × 480, feet at the bottom;
 * the layer mirrors him to face the player.
 *
 * Poses:
 *   watch  arms folded, nodding along: he is watching your elbow;
 *   show   he shows the pour with his good arm: knee to shoulder and back;
 *   cheer  a thumbs up for a full glass, and at the end;
 *   point  he points at your elbow: keep it by your side;
 *   rest   arms by his sides.
 *
 * Only transform/opacity animate (CSS), nothing is filtered.
 */

import React from 'react';
import { BRASS, BRASS_DEEP, BRASS_LIGHT, GOLD, GOLD_LIGHT, KASAVU, KASAVU_DEEP } from './chai-palette';

export type ChettanPose = 'watch' | 'show' | 'cheer' | 'point' | 'rest';

export const CHAI_CAST_CSS = `
@keyframes cc-curl { 0%, 12% { transform: rotate(0deg); } 46%, 58% { transform: rotate(-142deg); } 92%, 100% { transform: rotate(0deg); } }
@keyframes cc-jug { 0%, 12% { transform: rotate(0deg); } 46% { transform: rotate(118deg); } 52% { transform: rotate(150deg); } 58% { transform: rotate(118deg); } 92%, 100% { transform: rotate(0deg); } }
@keyframes cc-nod { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(4deg); } }
@keyframes cc-breathe { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(1.012); } }
@keyframes cc-pump { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
@keyframes cc-wag { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(-7deg); } }
.cc-curl { transform-box: view-box; transform-origin: 158px 214px; animation: cc-curl 2.6s ease-in-out infinite; }
.cc-jug { transform-box: view-box; transform-origin: 164px 272px; animation: cc-jug 2.6s ease-in-out infinite; }
.cc-nod { transform-box: view-box; transform-origin: 116px 118px; animation: cc-nod 2.4s ease-in-out infinite; }
.cc-breathe { transform-box: view-box; transform-origin: 110px 250px; animation: cc-breathe 3.6s ease-in-out infinite; }
.cc-pump { animation: cc-pump 0.9s ease-in-out infinite; }
.cc-wag { transform-box: view-box; transform-origin: 154px 160px; animation: cc-wag 0.8s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .cc-curl, .cc-jug, .cc-nod, .cc-breathe, .cc-pump, .cc-wag { animation: none !important; }
}
`;

const SKIN = '#8C5A3B';
const SKIN_SHADE = '#6E4329';
const SKIN_LIGHT = '#A8714C';
const HAIR = '#D9D4CB';
const SHIRT = '#F1EAD8';
const SHIRT_SHADE = '#D8CDB3';
const CHECK_RED = '#B8322B';

/** The thorthu's check, as a pattern. */
function Defs() {
  return (
    <defs>
      <pattern id="cc-kasavu" x="0" y="0" width="16" height="16" patternUnits="userSpaceOnUse">
        <rect width="16" height="16" fill="#FBF6E8" />
        <rect x="11" width="3" height="16" fill={GOLD} />
        <rect x="9" width="1" height="16" fill={GOLD_LIGHT} />
      </pattern>
      <pattern id="cc-check" x="0" y="0" width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill="#F3EEE4" />
        <rect width="8" height="3" fill={CHECK_RED} opacity={0.85} />
        <rect width="3" height="8" fill={CHECK_RED} opacity={0.6} />
      </pattern>
      <linearGradient id="cc-mundu" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#E6DFCD" />
        <stop offset="0.45" stopColor="#FBF7EC" />
        <stop offset="1" stopColor="#DDD4BF" />
      </linearGradient>
      <linearGradient id="cc-shirt" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor={SHIRT_SHADE} />
        <stop offset="0.5" stopColor={SHIRT} />
        <stop offset="1" stopColor="#E4DAC3" />
      </linearGradient>
      <linearGradient id="cc-steel" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor={BRASS_DEEP} />
        <stop offset="0.5" stopColor={BRASS_LIGHT} />
        <stop offset="1" stopColor={BRASS} />
      </linearGradient>
    </defs>
  );
}

/** A small brass tea jug, held by its handle at (0, 0). */
function SmallJug() {
  return (
    <g>
      <path d="M-4 -6 C -14 -6 -16 10 -6 12" stroke={BRASS_DEEP} strokeWidth={3.4} fill="none" strokeLinecap="round" />
      <path d="M-4 -14 L 22 -14 L 26 -18 L 30 -14 C 28 -2 26 12 22 20 L 0 20 C -3 10 -5 -2 -4 -14 Z" fill="url(#cc-steel)" stroke={BRASS_DEEP} strokeWidth={1} />
      <path d="M2 -10 L 4 16" stroke="rgba(255,248,220,0.7)" strokeWidth={2.2} strokeLinecap="round" />
    </g>
  );
}

function Hand({ x, y, r = 8 }: { x: number; y: number; r?: number }) {
  return <circle cx={x} cy={y} r={r} fill={SKIN} stroke={SKIN_SHADE} strokeWidth={1} />;
}

/** An arm as two rounded segments: a sleeve on the upper arm. */
function Arm({ s, e, h, sleeve = true }: { s: [number, number]; e: [number, number]; h: [number, number]; sleeve?: boolean }) {
  const mid: [number, number] = [s[0] + (e[0] - s[0]) * 0.55, s[1] + (e[1] - s[1]) * 0.55];
  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={`M${s[0]} ${s[1]} L ${e[0]} ${e[1]} L ${h[0]} ${h[1]}`} stroke={SKIN} strokeWidth={17} />
      {sleeve ? <path d={`M${s[0]} ${s[1]} L ${mid[0]} ${mid[1]}`} stroke={SHIRT} strokeWidth={24} /> : null}
    </g>
  );
}

/** The head, facing right. */
function Head() {
  return (
    <g>
      {/* neck */}
      <path d="M102 104 L 104 132 L 128 132 L 128 104 Z" fill={SKIN_SHADE} />
      {/* skull */}
      <ellipse cx={116} cy={78} rx={31} ry={35} fill={SKIN} />
      <ellipse cx={124} cy={60} rx={14} ry={9} fill={SKIN_LIGHT} opacity={0.55} />
      {/* grey hair round the back and the side */}
      <path d="M86 86 C 82 64 88 50 98 46 C 92 60 92 74 96 90 C 94 98 90 100 86 86 Z" fill={HAIR} />
      <path d="M96 52 C 104 46 112 44 118 44 C 110 48 104 52 100 58 Z" fill={HAIR} opacity={0.8} />
      {/* ear */}
      <ellipse cx={100} cy={82} rx={7} ry={10} fill={SKIN_SHADE} />
      <path d="M100 76 C 104 78 104 86 100 88" stroke="#5A3420" strokeWidth={1.4} fill="none" />
      {/* brow, eye, nose */}
      <path d="M124 66 C 130 62 138 62 142 66" stroke={HAIR} strokeWidth={3.4} strokeLinecap="round" fill="none" />
      <ellipse cx={134} cy={74} rx={3.2} ry={3.6} fill="#2A1A12" />
      <circle cx={135} cy={73} r={1} fill="#FFFFFF" />
      <path d="M128 80 C 126 82 126 84 128 85" stroke={SKIN_SHADE} strokeWidth={1.2} fill="none" />
      <path d="M142 72 C 150 82 152 88 146 92 C 143 93 140 92 140 92" fill={SKIN} stroke={SKIN_SHADE} strokeWidth={1.4} />
      {/* the moustache, grey and generous */}
      <path d="M126 96 C 132 90 142 90 148 95 C 152 98 152 103 148 104 C 144 100 138 99 132 102 C 128 104 124 102 126 96 Z" fill={HAIR} stroke="#B7B0A4" strokeWidth={0.8} />
      {/* a kind mouth */}
      <path d="M134 108 C 138 110 142 110 144 107" stroke="#5A2E1E" strokeWidth={2} strokeLinecap="round" fill="none" />
      {/* chin and jaw */}
      <path d="M100 100 C 108 116 124 120 140 112" stroke={SKIN_SHADE} strokeWidth={1.4} fill="none" opacity={0.6} />
      {/* sandal-paste mark on the forehead */}
      <path d="M140 58 L 141 64" stroke="#E9C77A" strokeWidth={2.4} strokeLinecap="round" />
    </g>
  );
}

export interface ChettanProps {
  pose: ChettanPose;
  /** Crop to the head and shoulders (for the guide card's portrait). */
  portrait?: boolean;
  /** Onam (Level 3): a kasavu shawl in place of the checked thorthu, a gold-bordered collar. */
  festive?: boolean;
  style?: React.CSSProperties;
  className?: string;
}

export function Chettan({ pose, portrait = false, festive = false, style, className }: ChettanProps) {
  const cloth = festive ? 'url(#cc-kasavu)' : 'url(#cc-check)';
  const viewBox = portrait ? '56 26 128 128' : '0 0 220 480';
  const back: [number, number] = [82, 150];
  const front: [number, number] = [150, 152];
  return (
    <svg viewBox={viewBox} preserveAspectRatio={portrait ? 'xMidYMid slice' : 'xMidYMax meet'} style={style} className={className} aria-hidden="true">
      <Defs />
      <g className={portrait ? undefined : 'cc-breathe'}>
        {/* the mundu, with its gold kasavu border */}
        <path d="M66 246 L 158 246 C 164 320 168 400 170 476 L 52 476 C 54 400 58 320 66 246 Z" fill="url(#cc-mundu)" />
        <path d="M54 452 L 170 452 L 170 464 L 54 464 Z" fill={GOLD} opacity={0.9} />
        <path d="M54 458 L 170 458" stroke={GOLD_LIGHT} strokeWidth={1.4} />
        <path d="M126 248 C 128 320 132 400 134 476" stroke={GOLD} strokeWidth={5} fill="none" />
        <path d="M66 246 L 158 246 L 158 256 L 66 256 Z" fill={KASAVU_DEEP} />

        {/* the back arm, behind the body */}
        {pose === 'cheer' ? (
          <Arm s={back} e={[66, 200]} h={[84, 240]} />
        ) : pose === 'watch' ? null : (
          <Arm s={back} e={[72, 204]} h={[74, 256]} />
        )}
        {pose !== 'watch' ? (
          <g>
            <Hand x={pose === 'cheer' ? 84 : 74} y={pose === 'cheer' ? 242 : 258} />
            <rect x={pose === 'cheer' ? 74 : 64} y={pose === 'cheer' ? 228 : 242} width={20} height={9} rx={3} fill="#F4F1EA" stroke="#CFC8BA" strokeWidth={0.8} />
          </g>
        ) : null}

        {/* the shirt, a little round at the belly */}
        <path d="M78 136 C 92 128 134 128 152 138 C 162 168 166 214 160 252 L 64 252 C 60 214 64 166 78 136 Z" fill="url(#cc-shirt)" />
        <path d="M112 136 L 120 166 L 128 136" stroke={SHIRT_SHADE} strokeWidth={2} fill="none" />
        {[178, 200, 222].map(by => <circle key={by} cx={124 + (by - 178) * 0.04} cy={by} r={2} fill="#BDB09A" />)}
        <path d="M64 236 C 92 244 132 244 160 236" stroke={SHIRT_SHADE} strokeWidth={1.4} fill="none" opacity={0.7} />
        {/* the thorthu over the shoulder */}
        <path d="M80 132 C 92 128 100 130 104 136 L 96 236 L 80 238 C 76 200 76 160 80 132 Z" fill={cloth} />
        <path d="M80 238 L 96 236 L 97 246 L 79 248 Z" fill={cloth} />
        <path d="M80 248 L 81 254 M85 248 L 85 255 M90 247 L 90 254 M95 247 L 95 253" stroke={festive ? GOLD : CHECK_RED} strokeWidth={1.2} />
        {festive ? <path d="M104 134 C 110 146 126 146 132 134" stroke={GOLD} strokeWidth={3} fill="none" strokeLinecap="round" /> : null}

        {/* the head */}
        <g className={pose === 'watch' && !portrait ? 'cc-nod' : undefined}>
          <Head />
        </g>

        {/* the front arm */}
        {pose === 'watch' ? (
          <g>
            <path d="M84 156 L 82 204 L 150 210" stroke={SKIN} strokeWidth={17} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <path d="M84 156 L 83 182" stroke={SHIRT} strokeWidth={24} strokeLinecap="round" />
            <path d="M150 154 L 154 198 L 92 206" stroke={SKIN} strokeWidth={17} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <path d="M150 154 L 152 180" stroke={SHIRT} strokeWidth={24} strokeLinecap="round" />
            <Hand x={92} y={205} r={8.5} />
            <Hand x={150} y={210} r={8.5} />
            <rect x={140} y={203} width={9} height={16} rx={3} fill="#F4F1EA" stroke="#CFC8BA" strokeWidth={0.8} />
          </g>
        ) : pose === 'show' ? (
          <g>
            <path d="M150 152 L 158 214" stroke={SKIN} strokeWidth={17} strokeLinecap="round" />
            <path d="M150 152 L 154 186" stroke={SHIRT} strokeWidth={24} strokeLinecap="round" />
            <g className={portrait ? undefined : 'cc-curl'}>
              <path d="M158 214 L 163 268" stroke={SKIN} strokeWidth={16} strokeLinecap="round" />
              <Hand x={164} y={272} r={8.5} />
              <g className={portrait ? undefined : 'cc-jug'}>
                <g transform="translate(168 274)">
                  <SmallJug />
                </g>
              </g>
            </g>
          </g>
        ) : pose === 'cheer' ? (
          <g className={portrait ? undefined : 'cc-pump'}>
            <Arm s={front} e={[172, 200]} h={[176, 150]} />
            <Hand x={176} y={146} r={9} />
            <path d="M176 138 L 176 124" stroke={SKIN} strokeWidth={7} strokeLinecap="round" />
          </g>
        ) : pose === 'point' ? (
          <g className={portrait ? undefined : 'cc-wag'}>
            <Arm s={front} e={[184, 176]} h={[214, 170]} />
            <Hand x={214} y={170} r={8} />
            <path d="M218 168 L 232 164" stroke={SKIN} strokeWidth={5} strokeLinecap="round" />
          </g>
        ) : (
          <g>
            <Arm s={front} e={[154, 206]} h={[156, 258]} />
            <Hand x={156} y={260} />
          </g>
        )}
      </g>
      {/* a kasavu gleam along the border */}
      {!portrait ? <path d="M58 452 L 166 452" stroke={KASAVU} strokeWidth={0.8} opacity={0.6} /> : null}
    </svg>
  );
}
