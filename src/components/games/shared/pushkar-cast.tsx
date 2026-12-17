'use client';

/**
 * pushkar-cast.tsx — the people of The Rope Walkers of Pushkar, painted as
 * SVG: Dadi Nat, the rope-walking family's grandmother and the player's
 * teacher, with the master's bamboo pole; the drummer at his pair of nagaras,
 * whose sticks fall on every beat of a hold; and the red safa she ties on an
 * apprentice who holds every stance.
 *
 *   DadiNat   pose 'idle' | 'show' (she gestures to the player) | 'cheer' |
 *             'rest' (she waves the player down for a rest) | 'tie'.
 *   Drummer   `beat` (0–10) restarts the strike on each new beat; `rolling`
 *             for the little roll before a hold; idle otherwise.
 *   RedSafa   the turban, drawn round (0, 0) = the middle of the head.
 */

import React from 'react';
import { MARIGOLD, TURBAN_RED, rgba } from './pushkar-palette';

export const PUSHKAR_CAST_CSS = `
@keyframes pkc-breathe { 0%, 100% { transform: translateY(0) scaleY(1); } 50% { transform: translateY(-1.2px) scaleY(1.006); } }
@keyframes pkc-wave { 0%, 100% { transform: rotate(-58deg); } 50% { transform: rotate(-22deg); } }
@keyframes pkc-cheer { 0%, 100% { transform: rotate(-158deg); } 50% { transform: rotate(-142deg); } }
@keyframes pkc-show { 0% { transform: rotate(-10deg); } 100% { transform: rotate(-74deg); } }
@keyframes pkc-strike-l { 0% { transform: rotate(-34deg); } 35% { transform: rotate(8deg); } 100% { transform: rotate(-20deg); } }
@keyframes pkc-strike-r { 0% { transform: rotate(34deg); } 35% { transform: rotate(-8deg); } 100% { transform: rotate(20deg); } }
@keyframes pkc-roll-l { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(4deg); } }
@keyframes pkc-roll-r { 0%, 100% { transform: rotate(6deg); } 50% { transform: rotate(-4deg); } }
@keyframes pkc-skin { 0% { transform: scale(1); } 30% { transform: scale(1.06, 0.9); } 100% { transform: scale(1); } }
@keyframes pkc-ring { 0% { transform: scale(0.6); opacity: 0.8; } 100% { transform: scale(1.8); opacity: 0; } }
@keyframes pkc-tail { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(5deg); } }
.pkc-breathe { transform-box: fill-box; transform-origin: 50% 100%; animation: pkc-breathe 3.6s ease-in-out infinite; }
.pkc-arm { transform-box: view-box; }
.pkc-arm-wave { animation: pkc-wave 0.9s ease-in-out infinite; }
.pkc-arm-cheer { animation: pkc-cheer 0.7s ease-in-out infinite; }
.pkc-arm-show { animation: pkc-show 0.9s cubic-bezier(.3,.7,.3,1) both; }
.pkc-stick { transform-box: view-box; }
.pkc-strike-l { animation: pkc-strike-l 0.42s cubic-bezier(.4,0,.3,1) both; }
.pkc-strike-r { animation: pkc-strike-r 0.42s cubic-bezier(.4,0,.3,1) both; }
.pkc-roll-l { animation: pkc-roll-l 0.12s linear infinite; }
.pkc-roll-r { animation: pkc-roll-r 0.12s linear -0.06s infinite; }
.pkc-skin { transform-box: fill-box; transform-origin: 50% 50%; animation: pkc-skin 0.35s ease-out both; }
.pkc-ring { transform-box: fill-box; transform-origin: 50% 50%; animation: pkc-ring 0.6s ease-out both; }
.pkc-tail { transform-box: fill-box; transform-origin: 50% 0%; animation: pkc-tail 2.8s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .pkc-breathe, .pkc-arm-wave, .pkc-arm-cheer, .pkc-roll-l, .pkc-roll-r, .pkc-tail { animation: none !important; }
}
`;

const SKIN = '#8E5B3D';
const SKIN_SHADE = '#6E4129';
const SKIN_LIGHT = '#B0785A';

export type DadiPose = 'idle' | 'show' | 'cheer' | 'rest' | 'tie';

/** Ivory bangles (chuda) along a straight stretch of arm, from a to b. */
function Bangles({ ax, ay, bx, by, n, w }: { ax: number; ay: number; bx: number; by: number; n: number; w: number }) {
  const out = [];
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const cx = ax + dx * t;
    const cy = ay + dy * t;
    out.push(
      <path
        key={i}
        d={`M${(cx - nx * w).toFixed(1)} ${(cy - ny * w).toFixed(1)} Q ${(cx + (dx / len) * 2.4).toFixed(1)} ${(cy + (dy / len) * 2.4).toFixed(1)} ${(cx + nx * w).toFixed(1)} ${(cy + ny * w).toFixed(1)}`}
        stroke={i % 5 === 2 ? '#C8281E' : '#F6EEDC'}
        strokeWidth={2.6}
        fill="none"
        strokeLinecap="round"
      />,
    );
  }
  return <g>{out}</g>;
}

/**
 * Dadi Nat, about 220 × 520, feet at the bottom. Drawn facing to the right
 * (towards a player on her right); `facing="left"` mirrors her.
 */
export function DadiNat({ pose, facing = 'right', height, style }: { pose: DadiPose; facing?: 'left' | 'right'; height: number; style?: React.CSSProperties }) {
  const width = (height * 230) / 520;
  const armClass = pose === 'rest' ? 'pkc-arm pkc-arm-wave' : pose === 'cheer' || pose === 'tie' ? 'pkc-arm pkc-arm-cheer' : pose === 'show' ? 'pkc-arm pkc-arm-show' : 'pkc-arm';
  const armStatic = pose === 'idle' ? 'rotate(-8deg)' : undefined;
  return (
    <svg viewBox="0 0 230 520" width={width} height={height} style={{ overflow: 'visible', ...style }} aria-hidden="true">
      <defs>
        <linearGradient id="dn-ghagra" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6E0F22" />
          <stop offset="0.45" stopColor="#A3172E" />
          <stop offset="0.8" stopColor="#C42B3A" />
          <stop offset="1" stopColor="#8A1428" />
        </linearGradient>
        <linearGradient id="dn-odhni" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F49A2C" />
          <stop offset="0.6" stopColor="#E8771F" />
          <stop offset="1" stopColor="#B9530F" />
        </linearGradient>
        <linearGradient id="dn-bamboo" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8A6A2E" />
          <stop offset="0.45" stopColor="#E3C27A" />
          <stop offset="1" stopColor="#9A7432" />
        </linearGradient>
        <pattern id="dn-bandhani" x="0" y="0" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
          <circle cx="3" cy="3" r="1.5" fill="#FFF3D6" opacity="0.9" />
          <circle cx="9" cy="9" r="1.2" fill="#FFE07A" opacity="0.85" />
        </pattern>
        <pattern id="dn-hem" x="0" y="0" width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill="#1F5A3A" />
          <path d="M0 8 L8 2 L16 8 L8 14 Z" fill="#E9B44C" />
          <circle cx="8" cy="8" r="2" fill="#F4F8FF" />
        </pattern>
        <radialGradient id="dn-face" cx="0.62" cy="0.4" r="0.7">
          <stop offset="0" stopColor={SKIN_LIGHT} />
          <stop offset="0.7" stopColor={SKIN} />
          <stop offset="1" stopColor={SKIN_SHADE} />
        </radialGradient>
      </defs>
      <g transform={facing === 'left' ? 'translate(230 0) scale(-1 1)' : undefined}>
        {/* ground shadow */}
        <ellipse cx={118} cy={512} rx={100} ry={9} fill="#3A1A10" opacity={0.28} />
        {/* the master's bamboo pole, with a red ribbon */}
        <rect x={34} y={8} width={11} height={506} rx={5} fill="url(#dn-bamboo)" />
        {[70, 150, 232, 314, 396, 470].map(y => (
          <rect key={y} x={33} y={y} width={13} height={4} rx={2} fill="#6E5220" opacity={0.8} />
        ))}
        <path d="M40 16 C 26 24 22 40 30 52 C 36 44 40 36 40 26 C 44 38 52 46 60 48 C 58 34 50 22 40 16 Z" fill={TURBAN_RED} />
        <g className="pkc-breathe">
          {/* feet with silver anklets */}
          <path d="M84 496 C 80 506 84 512 96 512 L 112 512 C 114 506 108 500 104 494 Z" fill={SKIN_SHADE} />
          <path d="M126 494 C 124 502 126 512 140 512 L 154 512 C 156 506 150 500 144 494 Z" fill={SKIN} />
          <path d="M84 496 Q 96 502 106 494 M 126 496 Q 136 502 146 494" stroke="#E8ECF2" strokeWidth={2.4} fill="none" />
          {/* ghagra */}
          <path d="M74 268 C 62 330 44 420 26 496 Q 116 516 206 496 C 190 420 170 330 156 268 Z" fill="url(#dn-ghagra)" />
          {[60, 84, 108, 132, 156, 180].map((x, i) => (
            <path key={x} d={`M${115 + (x - 115) * 0.32} 276 Q ${x + (i % 2 ? 6 : -6)} 400 ${x - 4 + (x - 115) * 0.36} 502`} stroke="#5A0A1A" strokeWidth={2} fill="none" opacity={0.35} />
          ))}
          <path d="M34 470 Q 116 488 198 470 L 204 492 Q 116 512 28 492 Z" fill="url(#dn-hem)" />
          <path d="M34 470 Q 116 488 198 470" stroke="#E9B44C" strokeWidth={2.4} fill="none" />
          <path d="M28 492 Q 116 512 204 492" stroke="#E9B44C" strokeWidth={2.4} fill="none" />
          <path d="M52 384 Q 116 398 180 384" stroke="#E9B44C" strokeWidth={3} fill="none" opacity={0.85} />
          {/* choli */}
          <path d="M82 196 C 80 230 78 252 76 272 L 154 272 C 152 250 150 228 148 196 Z" fill="#2F6B3A" />
          <path d="M84 258 L 152 258 L 154 272 L 76 272 Z" fill={SKIN} opacity={0.9} />
          {/* the hasli at the neck */}
          <path d="M92 176 Q 116 204 140 176" stroke="#E6E9EE" strokeWidth={6} fill="none" strokeLinecap="round" />
          <path d="M92 176 Q 116 204 140 176" stroke="#9AA3AE" strokeWidth={1.2} fill="none" opacity={0.6} />
          {/* the arm on the pole */}
          <path d="M84 196 C 70 210 58 228 48 246" stroke={SKIN} strokeWidth={17} strokeLinecap="round" fill="none" />
          <Bangles ax={78} ay={204} bx={52} by={242} n={11} w={9} />
          <ellipse cx={43} cy={250} rx={10} ry={8} fill={SKIN_SHADE} />
          {/* odhni: over the head, the shoulders and down the back */}
          <path
            d="M116 62 C 86 62 68 86 66 118 C 64 150 60 176 56 204 C 48 262 44 330 52 392 L 80 386 C 76 320 80 260 92 214 C 100 186 104 160 104 140 L 128 140 C 132 170 140 192 156 210 C 168 224 170 250 162 284 L 186 280 C 194 240 186 200 170 176 C 162 160 162 134 160 114 C 156 84 140 62 116 62 Z"
            fill="url(#dn-odhni)"
          />
          <path
            d="M116 62 C 86 62 68 86 66 118 C 64 150 60 176 56 204 C 48 262 44 330 52 392 L 80 386 C 76 320 80 260 92 214 C 100 186 104 160 104 140 L 128 140 C 132 170 140 192 156 210 C 168 224 170 250 162 284 L 186 280 C 194 240 186 200 170 176 C 162 160 162 134 160 114 C 156 84 140 62 116 62 Z"
            fill="url(#dn-bandhani)"
            opacity={0.75}
          />
          <path d="M56 204 C 48 262 44 330 52 392 L 80 386" stroke="#E9B44C" strokeWidth={3.4} fill="none" />
          <path d="M162 284 L 186 280 C 194 240 186 200 170 176" stroke="#E9B44C" strokeWidth={3.4} fill="none" />
          {/* the drape across the front */}
          <path d="M150 204 C 128 226 106 250 84 286 L 98 296 C 120 262 144 240 164 222 Z" fill="url(#dn-odhni)" />
          <path d="M150 204 C 128 226 106 250 84 286 L 98 296 C 120 262 144 240 164 222 Z" fill="url(#dn-bandhani)" opacity={0.7} />
          <path d="M84 286 L 98 296" stroke="#E9B44C" strokeWidth={3} />
          {/* face */}
          <path d="M96 112 C 96 88 136 86 138 112 C 140 134 132 156 116 158 C 100 156 94 134 96 112 Z" fill="url(#dn-face)" />
          <path d="M98 100 C 106 90 128 90 136 100 C 128 96 106 96 98 100 Z" fill="#C9C3BC" />
          <path d="M100 102 C 108 97 126 97 134 102" stroke="#A9A39C" strokeWidth={1.4} fill="none" />
          {/* eyes smiling, brows, bindi, nose, nath, mouth, lines */}
          <path d="M104 118 q 5 -4 10 0 M 122 118 q 5 -4 10 0" stroke="#2A160E" strokeWidth={2} fill="none" strokeLinecap="round" />
          <path d="M103 111 q 6 -3 11 0 M 122 111 q 6 -3 11 0" stroke="#D9D2CA" strokeWidth={1.8} fill="none" strokeLinecap="round" />
          <circle cx={117.5} cy={106} r={2.4} fill={TURBAN_RED} />
          <path d="M117 120 q -4 12 -1 16 q 3 2 6 0" stroke={SKIN_SHADE} strokeWidth={1.8} fill="none" strokeLinecap="round" />
          <circle cx={113} cy={137} r={7.5} stroke="#E9B44C" strokeWidth={2.2} fill="none" />
          <circle cx={108} cy={142} r={1.8} fill={TURBAN_RED} />
          <path d="M110 131 Q 104 118 98 120" stroke="#E9B44C" strokeWidth={0.9} fill="none" />
          <path d="M108 146 q 9 6 18 0" stroke="#5A1E14" strokeWidth={2.2} fill="none" strokeLinecap="round" />
          <path d="M101 128 q 2 4 0 8 M 133 128 q -2 4 0 8 M 106 150 q 2 3 5 4" stroke={SKIN_SHADE} strokeWidth={1} fill="none" opacity={0.7} />
          <circle cx={97} cy={126} r={4} fill="#E9B44C" />
          <circle cx={97} cy={133} r={2.4} fill="#E9B44C" />
          {/* the free arm: the one that shows, cheers and waves */}
          <g className={armClass} style={{ transformOrigin: '150px 196px', transform: armStatic }}>
            <path d="M150 196 C 160 222 164 250 162 276" stroke={SKIN} strokeWidth={17} strokeLinecap="round" fill="none" />
            <path d="M162 276 C 162 292 160 306 158 318" stroke={SKIN} strokeWidth={14} strokeLinecap="round" fill="none" />
            <Bangles ax={160} ay={262} bx={158} by={312} n={10} w={8.5} />
            <Bangles ax={154} ay={212} bx={161} by={250} n={7} w={9.5} />
            <path d="M152 316 C 150 330 158 340 166 336 C 172 334 170 322 166 314 Z" fill={SKIN} />
            <path d="M162 334 l 2 8 M 167 332 l 4 7" stroke={SKIN_SHADE} strokeWidth={2.4} strokeLinecap="round" />
            <path d="M150 196 C 162 196 170 206 170 222" stroke="url(#dn-odhni)" strokeWidth={20} strokeLinecap="round" fill="none" />
          </g>
        </g>
      </g>
    </svg>
  );
}

/**
 * The drummer at his nagaras, about 300 × 330, sitting on a dhurrie. Each new
 * `beat` restarts a strike (left stick on odd beats, right on even); the drum
 * skin jumps and a ring goes out.
 */
export function Drummer({ beat, rolling, height, style }: { beat: number; rolling: boolean; height: number; style?: React.CSSProperties }) {
  const width = (height * 300) / 330;
  const left = beat % 2 === 1;
  const strikeL = rolling ? 'pkc-stick pkc-roll-l' : beat > 0 && left ? 'pkc-stick pkc-strike-l' : 'pkc-stick';
  const strikeR = rolling ? 'pkc-stick pkc-roll-r' : beat > 0 && !left ? 'pkc-stick pkc-strike-r' : 'pkc-stick';
  return (
    <svg viewBox="0 0 300 330" width={width} height={height} style={{ overflow: 'visible', ...style }} aria-hidden="true">
      <defs>
        <linearGradient id="dr-copper" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6E3418" />
          <stop offset="0.38" stopColor="#D88A55" />
          <stop offset="0.6" stopColor="#B5653A" />
          <stop offset="1" stopColor="#5A2A14" />
        </linearGradient>
        <radialGradient id="dr-skin" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#FBF1D8" />
          <stop offset="1" stopColor="#D9BE8C" />
        </radialGradient>
        <linearGradient id="dr-turban" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F6A21E" />
          <stop offset="0.5" stopColor="#E2402A" />
          <stop offset="1" stopColor="#B81D2A" />
        </linearGradient>
        <pattern id="dr-leheriya" x="0" y="0" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
          <rect width="10" height="10" fill="#E2402A" />
          <rect width="10" height="3.4" fill="#F6C23E" />
        </pattern>
        <pattern id="dr-rug" x="0" y="0" width="22" height="22" patternUnits="userSpaceOnUse">
          <rect width="22" height="22" fill="#2A3A78" />
          <path d="M0 11 L11 0 L22 11 L11 22 Z" fill="#B3223A" />
          <circle cx="11" cy="11" r="3" fill="#F3E2BE" />
        </pattern>
      </defs>
      {/* dhurrie */}
      <path d="M8 304 L 292 304 L 280 326 L 20 326 Z" fill="url(#dr-rug)" />
      <path d="M8 304 L 292 304" stroke="#F3E2BE" strokeWidth={3} />
      <ellipse cx={150} cy={306} rx={140} ry={8} fill="#2A120A" opacity={0.3} />
      {/* the drummer, behind his drums */}
      <g className="pkc-breathe">
        <path d="M86 300 C 70 270 90 236 150 234 C 210 236 230 270 214 300 Z" fill="#F2EAD8" />
        <path d="M104 236 C 100 200 108 150 150 144 C 192 150 200 200 196 236 Z" fill="#F7F1E4" />
        <path d="M150 150 L 150 236" stroke="#D9CBB0" strokeWidth={1.4} />
        <path d="M104 236 C 100 200 108 150 150 144 L 150 236 Z" fill="#C9B998" opacity={0.25} />
        {/* a marigold garland */}
        {Array.from({ length: 11 }, (_, i) => {
          const t = i / 10;
          const x = 120 + t * 60;
          const y = 158 + Math.sin(t * Math.PI) * 34;
          return <circle key={i} cx={x} cy={y} r={5.4} fill={i % 2 ? MARIGOLD : '#E2572A'} />;
        })}
        {/* head */}
        <path d="M134 128 L 166 128 L 164 146 L 136 146 Z" fill={SKIN_SHADE} />
        <ellipse cx={150} cy={108} rx={21} ry={25} fill={SKIN} />
        <path d="M168 104 C 172 114 168 124 160 130" stroke={SKIN_SHADE} strokeWidth={4} fill="none" opacity={0.5} />
        <path d="M140 104 q 4 -3 8 0 M 154 104 q 4 -3 8 0" stroke="#1E0E08" strokeWidth={2} fill="none" strokeLinecap="round" />
        {/* the moustache */}
        <path d="M150 120 C 140 116 128 118 122 112 C 120 120 128 128 140 126 C 145 125 148 124 150 123 C 152 124 155 125 160 126 C 172 128 180 120 178 112 C 172 118 160 116 150 120 Z" fill="#2A1A14" />
        <path d="M144 130 q 6 3 12 0" stroke="#5A1E14" strokeWidth={1.8} fill="none" />
        {/* the safa, leheriya-dyed, with its tail */}
        <path d="M124 98 C 120 74 138 62 152 62 C 168 62 184 72 178 98 C 168 92 136 92 124 98 Z" fill="url(#dr-leheriya)" />
        <path d="M122 98 C 132 86 172 86 180 98 C 178 104 124 104 122 98 Z" fill="url(#dr-turban)" />
        <path d="M130 78 C 146 70 164 72 176 84" stroke="#F6C23E" strokeWidth={3} fill="none" />
        <path d="M134 88 C 148 80 166 82 178 92" stroke="#B81D2A" strokeWidth={3} fill="none" />
        <g className="pkc-tail">
          <path d="M176 94 C 196 104 200 130 194 160 C 190 150 186 130 174 104 Z" fill="url(#dr-leheriya)" />
        </g>
        <circle cx={152} cy={66} r={3.4} fill="#F3D58D" />
      </g>
      {/* the two nagaras: copper bowls with laced leather */}
      <g>
        <path d="M30 236 C 30 296 168 296 168 236 Z" fill="url(#dr-copper)" />
        {Array.from({ length: 9 }, (_, i) => {
          const x = 40 + i * 15;
          return <path key={i} d={`M${x} 238 Q ${x + 4} 270 ${99 + (x - 99) * 0.35} 292`} stroke="#3A1A0C" strokeWidth={1.6} fill="none" opacity={0.6} />;
        })}
        <g key={`L${left ? beat : 0}`} className={beat > 0 && left && !rolling ? 'pkc-skin' : undefined}>
          <ellipse cx={99} cy={236} rx={70} ry={15} fill="url(#dr-skin)" />
          <ellipse cx={99} cy={236} rx={70} ry={15} fill="none" stroke="#5A2A14" strokeWidth={3} />
        </g>
        {beat > 0 && left && !rolling ? <ellipse key={`rl${beat}`} className="pkc-ring" cx={99} cy={236} rx={64} ry={13} fill="none" stroke={rgba('#FFE7B0', 0.9)} strokeWidth={3} /> : null}
        <path d="M168 252 C 168 300 270 300 270 252 Z" fill="url(#dr-copper)" />
        {Array.from({ length: 7 }, (_, i) => {
          const x = 176 + i * 14;
          return <path key={i} d={`M${x} 254 Q ${x + 3} 280 ${219 + (x - 219) * 0.35} 296`} stroke="#3A1A0C" strokeWidth={1.4} fill="none" opacity={0.6} />;
        })}
        <g key={`R${!left ? beat : 0}`} className={beat > 0 && !left && !rolling ? 'pkc-skin' : undefined}>
          <ellipse cx={219} cy={252} rx={51} ry={11} fill="url(#dr-skin)" />
          <ellipse cx={219} cy={252} rx={51} ry={11} fill="none" stroke="#5A2A14" strokeWidth={3} />
        </g>
        {beat > 0 && !left && !rolling ? <ellipse key={`rr${beat}`} className="pkc-ring" cx={219} cy={252} rx={46} ry={10} fill="none" stroke={rgba('#FFE7B0', 0.9)} strokeWidth={3} /> : null}
      </g>
      {/* arms and sticks */}
      <g key={`al${left ? beat : 'x'}${rolling ? 'r' : ''}`} className={strikeL} style={{ transformOrigin: '118px 176px', transform: !rolling && !(beat > 0 && left) ? 'rotate(-20deg)' : undefined }}>
        <path d="M118 176 C 104 196 96 210 92 222" stroke="#F2EAD8" strokeWidth={16} strokeLinecap="round" fill="none" />
        <circle cx={91} cy={224} r={8} fill={SKIN} />
        <path d="M92 222 C 82 214 70 214 60 220" stroke="#5A3324" strokeWidth={5} strokeLinecap="round" fill="none" />
      </g>
      <g key={`ar${!left ? beat : 'x'}${rolling ? 'r' : ''}`} className={strikeR} style={{ transformOrigin: '184px 176px', transform: !rolling && !(beat > 0 && !left) ? 'rotate(20deg)' : undefined }}>
        <path d="M184 176 C 198 196 206 214 210 230" stroke="#F2EAD8" strokeWidth={16} strokeLinecap="round" fill="none" />
        <circle cx={211} cy={232} r={8} fill={SKIN} />
        <path d="M210 230 C 222 224 234 226 242 234" stroke="#5A3324" strokeWidth={5} strokeLinecap="round" fill="none" />
      </g>
    </svg>
  );
}

/**
 * The red safa, drawn round (0, 0) = the middle of the head, sized for a head
 * radius of 50: a crown of wrapped folds, bandhani-dotted, a gold band, a
 * marigold kalgi and the tail falling behind one shoulder.
 */
export function RedSafa() {
  return (
    <g>
      <defs>
        <linearGradient id="rs-cloth" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F0423A" />
          <stop offset="0.55" stopColor={TURBAN_RED} />
          <stop offset="1" stopColor="#8E0F1E" />
        </linearGradient>
        <pattern id="rs-dots" x="0" y="0" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(20)">
          <circle cx="2.5" cy="2.5" r="1.3" fill="#FFE4A0" opacity="0.95" />
        </pattern>
      </defs>
      {/* the tail, behind */}
      <g className="pkc-tail">
        <path d="M44 -6 C 70 10 78 60 70 120 C 62 100 56 70 40 22 Z" fill="url(#rs-cloth)" />
        <path d="M44 -6 C 70 10 78 60 70 120 C 62 100 56 70 40 22 Z" fill="url(#rs-dots)" opacity={0.7} />
        <path d="M70 120 l -4 10 M 66 118 l -6 8" stroke="#E9B44C" strokeWidth={2.4} />
      </g>
      {/* the crown */}
      <path d="M-62 -6 C -70 -54 -34 -92 4 -92 C 44 -92 74 -58 64 -6 C 40 -18 -38 -18 -62 -6 Z" fill="url(#rs-cloth)" />
      <path d="M-62 -6 C -70 -54 -34 -92 4 -92 C 44 -92 74 -58 64 -6 C 40 -18 -38 -18 -62 -6 Z" fill="url(#rs-dots)" opacity={0.8} />
      {/* the wrapped folds */}
      {[-70, -54, -38].map((y, i) => (
        <path key={y} d={`M${-58 + i * 4} ${y + 40} C ${-30} ${y + 18 - i * 2} ${30} ${y + 14 - i * 2} ${60 - i * 4} ${y + 36}`} stroke="#7A0C18" strokeWidth={3} fill="none" opacity={0.45} />
      ))}
      <path d="M-50 -60 C -20 -84 30 -84 54 -56" stroke="#FF8A70" strokeWidth={3} fill="none" opacity={0.6} />
      {/* the gold band over the brow */}
      <path d="M-64 -4 C -40 -22 40 -22 66 -4 C 64 6 60 10 56 10 C 30 -6 -30 -6 -58 10 C -62 8 -64 4 -64 -4 Z" fill="#E9B44C" />
      <path d="M-58 4 C -30 -10 30 -10 60 4" stroke="#FFF1C2" strokeWidth={1.6} fill="none" />
      {/* the kalgi: a marigold and a plume */}
      <path d="M8 -86 C 4 -112 16 -128 30 -132 C 22 -116 20 -100 18 -86 Z" fill="#FFF3D6" opacity={0.95} />
      <circle cx={10} cy={-84} r={10} fill={MARIGOLD} />
      <circle cx={10} cy={-84} r={5} fill="#E2572A" />
    </g>
  );
}
