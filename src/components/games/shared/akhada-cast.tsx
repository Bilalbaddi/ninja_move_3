'use client';

/**
 * akhada-cast.tsx — the people and the drum of The Akhada.
 *
 *   Ustad         the old coach: white kurta and dhoti, a saffron Kolhapuri
 *                 pheta with its fan and long tail, a maroon uparna over one
 *                 shoulder, a white moustache and a teak lathi. Poses: watch,
 *                 show (palms out, pushing the air), point, cheer, rest, hold
 *                 (a hand up, counting the rest).
 *   UstadPortrait his head and shoulders, for the guide card.
 *   Wrestler      a young pehelwan sitting on the akhada's back wall, legs
 *                 dangling: idle, or both fists up when a dand lands.
 *   Dhol          the big barrel drum hanging from a peg: maroon shell, brass
 *                 bands, rope lacing, the count painted on its skin.
 *
 * All drawn facing right; the layer flips them with scaleX(-1).
 */

import React from 'react';
import {
  BRASS, BRASS_DEEP, BRASS_LIGHT, INK, KHADI, KHADI_SHADE, LIME, MAROON, MAROON_DEEP, SAFFRON, SAFFRON_DEEP, SAFFRON_LIGHT, SKIN,
  SKIN_DEEP, SKIN_LIGHT, TEAK, TEAK_DEEP, TEAK_LIGHT, TURMERIC, rgba,
} from './akhada-palette';
import { AKHADA_DISPLAY } from './akhada-fonts';

export type UstadPose = 'watch' | 'show' | 'point' | 'cheer' | 'rest' | 'hold';

export const AKHADA_CAST_CSS = `
@keyframes ak-breathe { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-1.2px); } }
@keyframes ak-tail { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(4deg); } }
@keyframes ak-cheer { 0% { transform: translateY(0); } 30% { transform: translateY(-7px); } 60% { transform: translateY(-2px); } 100% { transform: translateY(0); } }
@keyframes ak-drum { 0% { transform: scale(1); } 18% { transform: scale(1.09, 1.05); } 45% { transform: scale(0.98); } 100% { transform: scale(1); } }
@keyframes ak-ring { 0% { opacity: 0.85; transform: scale(0.9); } 100% { opacity: 0; transform: scale(1.9); } }
@keyframes ak-stick { 0%, 100% { transform: rotate(0deg); } 20% { transform: rotate(-34deg); } 40% { transform: rotate(6deg); } }
@keyframes ak-swing { 0%, 100% { transform: rotate(-1.2deg); } 50% { transform: rotate(1.2deg); } }
.ak-breathe { animation: ak-breathe 3.6s ease-in-out infinite; }
.ak-tail { transform-box: fill-box; transform-origin: 50% 0%; animation: ak-tail 4.2s ease-in-out infinite; }
.ak-cheer { animation: ak-cheer 0.9s cubic-bezier(.2,.8,.3,1.1) both; }
.ak-drum { transform-box: fill-box; transform-origin: 50% 50%; animation: ak-drum 0.5s cubic-bezier(.2,.8,.3,1.2) both; }
.ak-ring { transform-box: fill-box; transform-origin: 50% 50%; animation: ak-ring 0.9s ease-out both; }
.ak-stick { transform-box: view-box; animation: ak-stick 0.5s cubic-bezier(.2,.8,.3,1.2) both; }
.ak-swing { transform-origin: 50% 0%; animation: ak-swing 6s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .ak-breathe, .ak-tail, .ak-cheer, .ak-drum, .ak-ring, .ak-stick, .ak-swing { animation-duration: 0.01s !important; animation-iteration-count: 1 !important; }
}
`;

// ── Ustad ────────────────────────────────────────────────────────────────

/** An arm in a white kurta sleeve, from the shoulder through the elbow to the hand. */
function Sleeve({ s, e, h, fist = false, open = false }: { s: [number, number]; e: [number, number]; h: [number, number]; fist?: boolean; open?: boolean }) {
  const d = `M${s[0]} ${s[1]} L ${e[0]} ${e[1]} L ${h[0]} ${h[1]}`;
  return (
    <g>
      <path d={d} stroke={KHADI_SHADE} strokeWidth={21} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d={d} stroke={KHADI} strokeWidth={17} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {/* the forearm bare below the rolled sleeve */}
      <path d={`M${e[0] + (h[0] - e[0]) * 0.45} ${e[1] + (h[1] - e[1]) * 0.45} L ${h[0]} ${h[1]}`} stroke={SKIN} strokeWidth={11} strokeLinecap="round" />
      {open ? (
        <g>
          <ellipse cx={h[0]} cy={h[1]} rx={8} ry={10} fill={SKIN_LIGHT} stroke={SKIN_DEEP} strokeWidth={1.2} />
          <path d={`M${h[0] - 5} ${h[1] - 8} L ${h[0] - 6} ${h[1] - 17} M${h[0] - 1} ${h[1] - 9} L ${h[0] - 1} ${h[1] - 19} M${h[0] + 3} ${h[1] - 8} L ${h[0] + 4} ${h[1] - 18} M${h[0] + 6} ${h[1] - 5} L ${h[0] + 9} ${h[1] - 13}`} stroke={SKIN_LIGHT} strokeWidth={4} strokeLinecap="round" />
        </g>
      ) : (
        <circle cx={h[0]} cy={h[1]} r={fist ? 8.5 : 7.5} fill={SKIN_LIGHT} stroke={SKIN_DEEP} strokeWidth={1.2} />
      )}
    </g>
  );
}

/**
 * The old coach, standing, in a 240 × 480 box with his feet at the bottom,
 * facing right. The front arm (nearer the viewer) changes with the pose; the
 * back arm holds the lathi.
 */
export function Ustad({ pose = 'watch', style }: { pose?: UstadPose; style?: React.CSSProperties }) {
  // The front arm, by pose: shoulder at (138, 156).
  const S: [number, number] = [138, 156];
  const front: Record<UstadPose, { e: [number, number]; h: [number, number]; fist?: boolean; open?: boolean }> = {
    watch: { e: [150, 214], h: [128, 250] },
    show: { e: [186, 172], h: [222, 150], open: true },
    point: { e: [176, 150], h: [196, 104] },
    cheer: { e: [166, 108], h: [174, 58], fist: true },
    rest: { e: [150, 214], h: [128, 250] },
    hold: { e: [178, 150], h: [190, 100], open: true },
  };
  const f = front[pose];
  const staffBoth = pose === 'rest';
  return (
    <svg viewBox="0 0 240 480" style={style} aria-hidden="true">
      <defs>
        <linearGradient id="ak-kurta" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={KHADI_SHADE} />
          <stop offset="0.45" stopColor="#FFFDF6" />
          <stop offset="1" stopColor={KHADI_SHADE} />
        </linearGradient>
        <linearGradient id="ak-pheta" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={SAFFRON_LIGHT} />
          <stop offset="1" stopColor={SAFFRON_DEEP} />
        </linearGradient>
        <linearGradient id="ak-staff" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={TEAK_DEEP} />
          <stop offset="0.5" stopColor={TEAK_LIGHT} />
          <stop offset="1" stopColor={TEAK} />
        </linearGradient>
      </defs>
      <ellipse cx={120} cy={470} rx={74} ry={8} fill="rgba(30, 10, 4, 0.35)" />
      <g className="ak-breathe">
        {/* the lathi, held upright in the back hand */}
        <rect x={staffBoth ? 160 : 74} y={staffBoth ? 168 : 104} width={8} height={staffBoth ? 302 : 366} rx={4} fill="url(#ak-staff)" />
        <rect x={staffBoth ? 160 : 74} y={staffBoth ? 168 : 104} width={8} height={12} rx={3} fill={BRASS} />
        {/* the pheta's long tail down the back */}
        <path className="ak-tail" d="M96 92 C 82 140 78 200 86 262 L 100 262 C 96 206 100 148 108 96 Z" fill="url(#ak-pheta)" stroke={SAFFRON_DEEP} strokeWidth={1.2} />
        <path className="ak-tail" d="M92 150 L 104 150 M88 200 L 101 200 M87 236 L 100 236" stroke={MAROON} strokeWidth={2.4} opacity={0.75} />
        {/* the back arm, to the staff */}
        <Sleeve s={[112, 158]} e={staffBoth ? [140, 214] : [96, 210]} h={staffBoth ? [160, 200] : [80, 196]} />
        {/* dhoti: the legs and the folds between them */}
        <path d="M94 318 L 86 452 L 112 452 L 120 360 L 128 452 L 154 452 L 148 318 Z" fill="url(#ak-kurta)" stroke={KHADI_SHADE} strokeWidth={1.5} strokeLinejoin="round" />
        <path d="M120 330 L 120 360 M104 340 C 106 380 102 420 98 450 M138 340 C 136 380 140 420 144 450" stroke={rgba(INK, 0.12)} strokeWidth={2} fill="none" />
        {/* shins and Kolhapuri chappals */}
        <path d="M92 448 L 92 460 M146 448 L 146 460" stroke={SKIN} strokeWidth={11} strokeLinecap="round" />
        <path d="M78 462 C 82 456 104 456 114 462 L 112 468 L 80 468 Z" fill={TEAK} stroke={TEAK_DEEP} strokeWidth={1.2} />
        <path d="M132 462 C 136 456 158 456 170 462 L 168 468 L 134 468 Z" fill={TEAK} stroke={TEAK_DEEP} strokeWidth={1.2} />
        <path d="M86 460 L 100 456 M140 460 L 156 456" stroke={TURMERIC} strokeWidth={2} />
        {/* the kurta, to the knee, side slits */}
        <path d="M100 140 C 112 132 140 132 152 140 L 164 214 L 170 336 C 150 344 104 344 82 336 L 90 214 Z" fill="url(#ak-kurta)" stroke={KHADI_SHADE} strokeWidth={1.5} strokeLinejoin="round" />
        <path d="M126 140 L 126 196" stroke={rgba(INK, 0.18)} strokeWidth={1.4} />
        {[152, 166, 180].map(y => <circle key={y} cx={127} cy={y} r={1.8} fill={BRASS_DEEP} />)}
        <path d="M100 250 C 112 262 140 262 156 250" stroke={rgba(INK, 0.1)} strokeWidth={2} fill="none" />
        {/* the maroon uparna across one shoulder */}
        <path d="M104 142 C 120 150 150 190 166 240 L 156 248 C 140 202 116 166 98 156 Z" fill={MAROON} />
        <path d="M108 146 C 124 156 150 194 162 236" stroke={TURMERIC} strokeWidth={2} fill="none" opacity={0.85} />
        {/* the neck and the head */}
        <path d="M118 120 L 118 140 L 136 140 L 136 120 Z" fill={SKIN} />
        <ellipse cx={128} cy={100} rx={24} ry={27} fill={SKIN} />
        <path d="M104 92 C 104 76 116 70 128 70 C 142 70 152 78 152 92" fill={SKIN_DEEP} opacity={0.35} />
        {/* ear, eye, brow, nose */}
        <ellipse cx={109} cy={102} rx={5} ry={7} fill={SKIN_DEEP} />
        <path d="M134 94 C 139 92 144 92 147 95" stroke="#E8E2D6" strokeWidth={3} strokeLinecap="round" fill="none" />
        <ellipse cx={141} cy={100} rx={2.2} ry={1.8} fill={INK} />
        <path d="M150 100 C 156 108 156 112 150 114" fill={SKIN} stroke={SKIN_DEEP} strokeWidth={1.4} />
        {/* the white moustache, curled up at the ends, and the grey stubble */}
        <path d="M128 118 C 120 126 156 126 146 118 C 140 114 134 114 128 118 Z" fill={rgba('#BDB4A6', 0.55)} />
        <path d="M132 116 C 126 118 116 116 112 108 C 118 114 126 112 136 112 C 144 110 152 110 158 104 C 156 114 146 118 140 117 Z" fill="#F3EEE4" stroke="#CFC6B6" strokeWidth={1} />
        {/* the Kolhapuri pheta: wound bands, a turra fan at the back */}
        <path d="M100 86 C 98 62 116 52 132 54 C 150 56 158 70 156 88 C 140 82 118 82 100 86 Z" fill="url(#ak-pheta)" stroke={SAFFRON_DEEP} strokeWidth={1.4} />
        <path d="M102 80 C 120 74 140 74 156 82 M104 72 C 120 64 140 64 154 72 M110 62 C 122 56 138 56 148 62" stroke={rgba(MAROON, 0.6)} strokeWidth={2.2} fill="none" />
        <path d="M100 86 C 96 74 96 66 102 60" stroke={SAFFRON_DEEP} strokeWidth={1.4} fill="none" />
        <path d="M104 60 C 92 44 90 30 98 22 C 104 34 110 44 112 56 Z" fill={SAFFRON} stroke={SAFFRON_DEEP} strokeWidth={1.2} />
        <path d="M100 30 L 104 46 M96 38 L 104 50" stroke={TURMERIC} strokeWidth={1.4} />
        {/* the front arm */}
        <Sleeve s={S} e={f.e} h={f.h} fist={f.fist} open={f.open} />
      </g>
    </svg>
  );
}

/** Ustad's head and shoulders in a 100 × 100 box, for the guide card. */
export function UstadPortrait({ style }: { style?: React.CSSProperties }) {
  return (
    <svg viewBox="78 38 104 104" style={style} aria-hidden="true">
      <defs>
        <linearGradient id="ak-pheta-p" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={SAFFRON_LIGHT} />
          <stop offset="1" stopColor={SAFFRON_DEEP} />
        </linearGradient>
      </defs>
      <path d="M86 150 C 90 136 108 132 128 132 C 150 132 166 136 172 150 Z" fill={KHADI} />
      <path d="M100 140 C 120 146 150 150 168 150 L 168 142 C 150 142 124 138 104 134 Z" fill={MAROON} />
      <path d="M118 116 L 118 136 L 138 136 L 138 116 Z" fill={SKIN} />
      <ellipse cx={128} cy={100} rx={24} ry={27} fill={SKIN} />
      <ellipse cx={109} cy={102} rx={5} ry={7} fill={SKIN_DEEP} />
      <path d="M134 94 C 139 92 144 92 147 95" stroke="#E8E2D6" strokeWidth={3} strokeLinecap="round" fill="none" />
      <ellipse cx={141} cy={100} rx={2.2} ry={1.8} fill={INK} />
      <path d="M150 100 C 156 108 156 112 150 114" fill={SKIN} stroke={SKIN_DEEP} strokeWidth={1.4} />
      <path d="M128 118 C 120 126 156 126 146 118 C 140 114 134 114 128 118 Z" fill={rgba('#BDB4A6', 0.55)} />
      <path d="M132 116 C 126 118 116 116 112 108 C 118 114 126 112 136 112 C 144 110 152 110 158 104 C 156 114 146 118 140 117 Z" fill="#F3EEE4" stroke="#CFC6B6" strokeWidth={1} />
      <path d="M100 86 C 98 62 116 52 132 54 C 150 56 158 70 156 88 C 140 82 118 82 100 86 Z" fill="url(#ak-pheta-p)" stroke={SAFFRON_DEEP} strokeWidth={1.4} />
      <path d="M102 80 C 120 74 140 74 156 82 M104 72 C 120 64 140 64 154 72 M110 62 C 122 56 138 56 148 62" stroke={rgba(MAROON, 0.6)} strokeWidth={2.2} fill="none" />
      <path d="M104 60 C 92 44 90 30 98 22 C 104 34 110 44 112 56 Z" fill={SAFFRON} stroke={SAFFRON_DEEP} strokeWidth={1.2} />
    </svg>
  );
}

// ── the wrestlers on the wall ─────────────────────────────────────────────

export interface WrestlerLook {
  skin: string;
  vest: string;
  cloth: string;
  hair: string;
  towel?: string;
  pheta?: string;
}

export const WRESTLER_LOOKS: readonly WrestlerLook[] = Object.freeze([
  { skin: '#8A5232', vest: '#F2EEE4', cloth: '#B3202A', hair: '#1C120C', towel: TURMERIC },
  { skin: '#6E3E22', vest: SAFFRON, cloth: '#7E1D22', hair: '#120C08' },
  { skin: '#A0663E', vest: '#E8E2D4', cloth: '#2C4E8C', hair: '#24170E', pheta: '#F2EEE4' },
  { skin: '#7A4628', vest: '#C94A2A', cloth: '#F2EEE4', hair: '#140D08', towel: '#F2EEE4' },
  { skin: '#93583A', vest: '#F4E9D2', cloth: SAFFRON_DEEP, hair: '#1A110B' },
]);

/**
 * A young wrestler sitting on the wall, front-on, in an 80 × 120 box: the
 * wall's top at y = 74, his legs hanging over it. `cheer` throws both fists up.
 */
export function Wrestler({ look, cheer = false }: { look: WrestlerLook; cheer?: boolean }) {
  return (
    <svg viewBox="0 0 80 120" width="100%" height="100%" style={{ overflow: 'visible' }} aria-hidden="true">
      {/* the legs over the edge */}
      <path d="M30 74 L 28 108 M50 74 L 52 108" stroke={look.skin} strokeWidth={8} strokeLinecap="round" />
      <path d="M22 72 C 30 68 50 68 58 72 L 56 84 L 24 84 Z" fill={look.cloth} />
      {/* the trunk in a vest */}
      <path d="M24 40 C 30 34 50 34 56 40 L 58 74 L 22 74 Z" fill={look.vest} stroke={rgba(INK, 0.25)} strokeWidth={1} />
      <path d="M30 36 C 34 44 46 44 50 36" fill={look.skin} />
      {look.towel ? <path d="M26 38 C 32 48 34 60 32 72 L 26 72 C 26 60 24 48 22 42 Z" fill={look.towel} opacity={0.95} /> : null}
      {/* the arms */}
      {cheer ? (
        <g>
          <path d="M24 42 L 12 26 L 14 8" stroke={look.skin} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M56 42 L 68 26 L 66 8" stroke={look.skin} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx={14} cy={6} r={5} fill={look.skin} />
          <circle cx={66} cy={6} r={5} fill={look.skin} />
        </g>
      ) : (
        <g>
          <path d="M24 42 L 20 60 L 28 74" stroke={look.skin} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M56 42 L 60 60 L 52 74" stroke={look.skin} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>
      )}
      {/* the head */}
      <path d="M36 28 L 36 36 L 44 36 L 44 28 Z" fill={look.skin} />
      <ellipse cx={40} cy={21} rx={9} ry={10} fill={look.skin} />
      {look.pheta ? (
        <path d="M30 18 C 30 8 50 8 50 18 C 44 15 36 15 30 18 Z" fill={look.pheta} stroke={rgba(INK, 0.3)} strokeWidth={0.8} />
      ) : (
        <path d="M31 19 C 30 10 50 9 49 19 C 46 14 36 13 31 19 Z" fill={look.hair} />
      )}
      <path d="M36 25 C 38 27 42 27 44 25" stroke={rgba(INK, 0.6)} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      {cheer ? <ellipse cx={40} cy={26.5} rx={2.6} ry={2.2} fill={rgba(INK, 0.75)} /> : null}
    </svg>
  );
}

// ── the dhol ─────────────────────────────────────────────────────────────

/**
 * The big dhol hanging by its strap from a peg on the wall, in a 200 × 220
 * box: the peg at (100, 6), the drum's painted head facing out. The count is
 * painted on its skin; `beat` (bump it on each dand) makes it jump, ring and
 * swing its stick.
 */
export function Dhol({ count, beat, label = 'DAND', dim = false }: { count: number; beat: number; label?: string; dim?: boolean }) {
  const big = String(count);
  return (
    <svg viewBox="0 0 200 220" width="100%" height="100%" style={{ overflow: 'visible', filter: 'drop-shadow(0 12px 18px rgba(30, 10, 4, 0.5))' }} aria-hidden="true">
      <defs>
        <linearGradient id="ak-shell" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={MAROON_DEEP} />
          <stop offset="0.35" stopColor={MAROON} />
          <stop offset="0.6" stopColor="#A7323A" />
          <stop offset="1" stopColor={MAROON_DEEP} />
        </linearGradient>
        <radialGradient id="ak-skin" cx="0.42" cy="0.38" r="0.7">
          <stop offset="0" stopColor="#F7EBCF" />
          <stop offset="0.7" stopColor="#E3CFA2" />
          <stop offset="1" stopColor="#C4A574" />
        </radialGradient>
      </defs>
      {/* the peg and the strap */}
      <rect x={92} y={0} width={16} height={12} rx={4} fill={TEAK} stroke={TEAK_DEEP} strokeWidth={1.4} />
      <path d="M100 10 L 46 74 M100 10 L 154 74" stroke={MAROON_DEEP} strokeWidth={5} strokeLinecap="round" />
      <path d="M100 10 L 46 74 M100 10 L 154 74" stroke={SAFFRON} strokeWidth={2} strokeLinecap="round" strokeDasharray="4 5" />
      <g key={`d${beat}`} className={beat > 0 ? 'ak-drum' : undefined}>
        {/* the barrel behind the head */}
        <path d="M24 92 C 24 72 176 72 176 92 L 176 168 C 176 192 24 192 24 168 Z" fill="url(#ak-shell)" />
        <path d="M24 108 C 24 96 176 96 176 108 M24 156 C 24 168 176 168 176 156" stroke={BRASS} strokeWidth={6} fill="none" />
        <path d="M24 108 C 24 96 176 96 176 108 M24 156 C 24 168 176 168 176 156" stroke={BRASS_LIGHT} strokeWidth={1.6} fill="none" opacity={0.8} />
        {/* rope lacing in V's round the shell */}
        {Array.from({ length: 9 }, (_, i) => {
          const x = 34 + i * 16.5;
          return <path key={i} d={`M${x} 112 L ${x + 8} 152 L ${x + 16.5} 112`} stroke="#E9C98A" strokeWidth={2} fill="none" opacity={0.9} />;
        })}
        {/* the painted head, with a ring of turmeric and the count */}
        <ellipse cx={100} cy={130} rx={64} ry={64} fill="url(#ak-skin)" stroke={TEAK_DEEP} strokeWidth={4} />
        <ellipse cx={100} cy={130} rx={56} ry={56} fill="none" stroke={TURMERIC} strokeWidth={3} opacity={0.85} />
        <ellipse cx={100} cy={130} rx={50} ry={50} fill="none" stroke={rgba(MAROON, 0.45)} strokeWidth={1.4} strokeDasharray="2 4" />
        <text x={100} y={big.length > 1 ? 152 : 153} textAnchor="middle" fontFamily={AKHADA_DISPLAY} fontWeight={700}
          fontSize={big.length > 2 ? 58 : 72} fill={dim ? rgba(MAROON, 0.4) : MAROON} style={{ letterSpacing: '0.02em' }}>
          {big}
        </text>
        <text x={100} y={98} textAnchor="middle" fontFamily={AKHADA_DISPLAY} fontWeight={600} fontSize={15} fill={rgba(MAROON_DEEP, 0.75)} letterSpacing={4}>
          {label}
        </text>
        <path d="M58 106 C 66 92 82 84 96 82" stroke="rgba(255,255,255,0.55)" strokeWidth={5} strokeLinecap="round" fill="none" />
      </g>
      {/* the rings of a beat */}
      {beat > 0 ? (
        <g key={`r${beat}`}>
          <ellipse className="ak-ring" cx={100} cy={130} rx={64} ry={64} fill="none" stroke={SAFFRON_LIGHT} strokeWidth={4} />
          <ellipse className="ak-ring" cx={100} cy={130} rx={64} ry={64} fill="none" stroke={rgba(LIME, 0.8)} strokeWidth={2} style={{ animationDelay: '0.12s' }} />
        </g>
      ) : null}
      {/* the curved dagga stick */}
      <g key={`s${beat}`} className={beat > 0 ? 'ak-stick' : undefined} style={{ transformOrigin: '186px 210px' }}>
        <path d="M186 212 C 176 180 160 160 144 150" stroke={TEAK_DEEP} strokeWidth={7} strokeLinecap="round" fill="none" />
        <path d="M186 212 C 176 180 160 160 144 150" stroke={TEAK_LIGHT} strokeWidth={2.4} strokeLinecap="round" fill="none" opacity={0.7} />
        <circle cx={143} cy={149} r={5} fill={TEAK_DEEP} />
      </g>
    </svg>
  );
}

/** Small: a pair of wrestling gadas (maces) leaning against a wall, 60 × 120. */
export function Gadas({ style }: { style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 60 120" style={style} aria-hidden="true">
      {[[14, -8], [38, 6]].map(([x, r], i) => (
        <g key={i} transform={`rotate(${r} ${x} 116)`}>
          <rect x={x - 2.5} y={20} width={5} height={96} rx={2.5} fill={TEAK_DEEP} />
          <ellipse cx={x} cy={22} rx={13} ry={17} fill={i ? MAROON : TEAK} stroke={TEAK_DEEP} strokeWidth={1.2} />
          <ellipse cx={x - 4} cy={16} rx={4} ry={6} fill="rgba(255,255,255,0.18)" />
          <rect x={x - 4} y={36} width={8} height={4} fill={BRASS} />
        </g>
      ))}
    </svg>
  );
}
