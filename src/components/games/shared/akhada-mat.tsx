'use client';

/**
 * akhada-mat.tsx — the mat of The Akhada (Push-up Test, Level 2 "Kneeling
 * Dands": "On the mat, Ustad teaches the kneeling dand", Build Spec B5).
 *
 * The phone lies on its side on the floor, so the camera looks along the red
 * earth of the pit from very low down. Painted round the player:
 *
 *   AkhadaMat      a hand-woven cotton dhurrie in maroon, saffron, turmeric
 *                  and khadi bands, laid on the red earth under the player in
 *                  perspective, with knotted fringes at both ends. Painted
 *                  twice: whole under the camera picture (seen outside the
 *                  window round the player), and its near edge over it, so
 *                  the real floor in front of the hands and knees becomes
 *                  the mat. Two clay diyas burn at its corners, a brass lota
 *                  and a folded angochha lie by the knees.
 *   DholStand      the big dhol hanging from a lashed teak tripod on the
 *                  earth by the player's head; the count on its skin.
 *   MarigoldTally  one marigold laid along the mat's edge for every clean
 *                  dand, every fifth a bigger one with a tassel.
 *   SpiritLevel    a carpenter's level of teak and brass over the player's
 *                  back ("straight as a plank of teak"): the bubble drifts
 *                  as the hips leave the line, green, then amber, then red.
 *   KneePushDiagram  the kneeling dand drawn, for Ustad's card.
 *   FullPushDiagram  the full dand on the toes drawn (Level 3).
 *
 * Level 3 ("Full Dands") lays the champions' dhurrie instead (`variant
 * 'full'`): indigo woven with saffron, khadi and crimson bands, the border's
 * zigzag in indigo.
 */

import React, { forwardRef, useMemo } from 'react';
import { Dhol } from './akhada-cast';
import { AKHADA_DISPLAY } from './akhada-fonts';
import {
  BRASS, BRASS_DEEP, BRASS_LIGHT, EARTH_DARK, GOOD, INK, KHADI, KHADI_SHADE, MARIGOLD, MARIGOLD_LIGHT, MAROON, MAROON_DEEP,
  SAFFRON, SAFFRON_DEEP, SAFFRON_LIGHT, TEAK, TEAK_DEEP, TEAK_LIGHT, TURMERIC, rgba,
} from './akhada-palette';

export const AKHADA_MAT_CSS = `
@keyframes akm-flame { 0%, 100% { transform: scale(1, 1); } 30% { transform: scale(0.9, 1.1); } 65% { transform: scale(1.08, 0.92); } }
@keyframes akm-halo { 0%, 100% { opacity: 0.75; } 50% { opacity: 1; } }
@keyframes akm-drop { 0% { opacity: 0; transform: translateY(-46px) scale(0.4) rotate(-40deg); } 60% { opacity: 1; transform: translateY(3px) scale(1.15) rotate(8deg); } 100% { opacity: 1; transform: translateY(0) scale(1) rotate(0deg); } }
@keyframes akm-burst { 0% { opacity: 0.95; transform: translate(0, 0) scale(0.6); } 100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(1); } }
@keyframes akm-kd-body { 0%, 16% { transform: rotate(0deg); } 48%, 58% { transform: rotate(14deg); } 90%, 100% { transform: rotate(0deg); } }
@keyframes akm-kd-upper { 0%, 16% { transform: rotate(0deg); } 48%, 58% { transform: rotate(49deg); } 90%, 100% { transform: rotate(0deg); } }
@keyframes akm-kd-fore { 0%, 16% { transform: rotate(0deg); } 48%, 58% { transform: rotate(-92deg); } 90%, 100% { transform: rotate(0deg); } }
.akm-flame { transform-box: fill-box; transform-origin: 50% 100%; animation: akm-flame 0.8s ease-in-out infinite; }
.akm-halo { animation: akm-halo 2.2s ease-in-out infinite; }
.akm-drop { transform-box: fill-box; transform-origin: 50% 50%; animation: akm-drop 0.55s cubic-bezier(.2,.8,.3,1.2) both; }
.akm-burst { transform-box: fill-box; transform-origin: 50% 50%; animation: akm-burst 0.8s ease-out both; }
.akm-kd-body { transform-box: view-box; transform-origin: 24px 86px; animation: akm-kd-body 2.8s ease-in-out infinite; }
.akm-kd-upper { transform-box: view-box; transform-origin: 70px 50px; animation: akm-kd-upper 2.8s ease-in-out infinite; }
.akm-kd-fore { transform-box: view-box; transform-origin: 70px 68px; animation: akm-kd-fore 2.8s ease-in-out infinite; }
@keyframes akm-fd-body { 0%, 16% { transform: rotate(0deg); } 48%, 58% { transform: rotate(11deg); } 90%, 100% { transform: rotate(0deg); } }
@keyframes akm-fd-upper { 0%, 16% { transform: rotate(0deg); } 48%, 58% { transform: rotate(52deg); } 90%, 100% { transform: rotate(0deg); } }
@keyframes akm-fd-fore { 0%, 16% { transform: rotate(0deg); } 48%, 58% { transform: rotate(-99deg); } 90%, 100% { transform: rotate(0deg); } }
.akm-fd-body { transform-box: view-box; transform-origin: 8px 88px; animation: akm-fd-body 2.8s ease-in-out infinite; }
.akm-fd-upper { transform-box: view-box; transform-origin: 74px 52px; animation: akm-fd-upper 2.8s ease-in-out infinite; }
.akm-fd-fore { transform-box: view-box; transform-origin: 74px 70px; animation: akm-fd-fore 2.8s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .akm-flame, .akm-halo, .akm-drop, .akm-burst, .akm-kd-body, .akm-kd-upper, .akm-kd-fore, .akm-fd-body, .akm-fd-upper, .akm-fd-fore { animation-duration: 0.01s !important; animation-iteration-count: 1 !important; }
}
`;

/** Where the mat lies, in screen pixels. */
export interface MatGeometry {
  W: number;
  H: number;
  /** The line where the hands and the knees meet the mat. */
  floorY: number;
  /** The mat's near edge (towards the camera), and its far edge behind the player. */
  nearY: number;
  farY: number;
  /** The mat's ends along the contact line: the knee end and the head end. */
  x0: number;
  x1: number;
  /** The vanishing point the mat's ends run towards. */
  vanishX: number;
  /** The level the mat's perspective is drawn from (above the floor line). */
  eyeY: number;
  /** The size of the player's trunk on screen. */
  trPx: number;
}

/** A point on the mat: `u` along it (0 knee end, 1 head end), `v` across (0 far edge, 1 near edge). */
function matPt(g: MatGeometry, u: number, v: number): { x: number; y: number } {
  const y = g.farY + (g.nearY - g.farY) * v;
  const xc = g.x0 + (g.x1 - g.x0) * u;
  const k = Math.max(0.2, (y - g.eyeY) / Math.max(1, g.floorY - g.eyeY));
  return { x: g.vanishX + (xc - g.vanishX) * k, y };
}

function quad(g: MatGeometry, u0: number, u1: number, v0: number, v1: number): string {
  const a = matPt(g, u0, v0);
  const b = matPt(g, u1, v0);
  const c = matPt(g, u1, v1);
  const d = matPt(g, u0, v1);
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${b.x.toFixed(1)} ${b.y.toFixed(1)} L ${c.x.toFixed(1)} ${c.y.toFixed(1)} L ${d.x.toFixed(1)} ${d.y.toFixed(1)} Z`;
}

const INDIGO = '#22306A';
const INDIGO_DEEP = '#141C45';
const CRIMSON = '#B5232F';

/** The dhurrie's bands across it, repeating from each end towards the middle. */
const BANDS: readonly { w: number; c: string }[] = Object.freeze([
  { w: 0.05, c: KHADI },
  { w: 0.012, c: MAROON_DEEP },
  { w: 0.03, c: SAFFRON },
  { w: 0.012, c: MAROON_DEEP },
  { w: 0.02, c: TURMERIC },
  { w: 0.07, c: MAROON },
  { w: 0.014, c: KHADI_SHADE },
  { w: 0.04, c: '#2C3E6B' },
  { w: 0.014, c: KHADI_SHADE },
]);

/** The champions' dhurrie (Level 3): indigo, with saffron, khadi and crimson bands. */
const BANDS_FULL: readonly { w: number; c: string }[] = Object.freeze([
  { w: 0.045, c: KHADI },
  { w: 0.012, c: INDIGO_DEEP },
  { w: 0.028, c: SAFFRON },
  { w: 0.012, c: INDIGO_DEEP },
  { w: 0.022, c: CRIMSON },
  { w: 0.06, c: INDIGO },
  { w: 0.014, c: TURMERIC },
  { w: 0.036, c: MAROON },
  { w: 0.014, c: TURMERIC },
]);

/** The colours of a mat: its ground, its near-edge thickness, the border's zigzag and the medallions. */
const MAT_LOOKS = {
  knee: { bands: BANDS, ground: MAROON, edge: MAROON_DEEP, zig: MAROON, diamonds: [SAFFRON_LIGHT, TURMERIC] },
  full: { bands: BANDS_FULL, ground: INDIGO, edge: INDIGO_DEEP, zig: INDIGO, diamonds: [MARIGOLD_LIGHT, SAFFRON] },
} as const;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** The woven mat. `part` 'under' paints all of it; 'over' only its near edge, in front of the hands and knees. */
export function AkhadaMat({ g, part, variant = 'knee' }: { g: MatGeometry; part: 'under' | 'over'; variant?: 'knee' | 'full' }) {
  const look = MAT_LOOKS[variant];
  const art = useMemo(() => {
    const id = `akm-${part}`;
    const tr = g.trPx;
    // The ground of the weave, then the bands from both ends.
    const bands: { d: string; c: string }[] = [];
    let u = 0;
    for (const b of look.bands) {
      bands.push({ d: quad(g, u, u + b.w, 0, 1), c: b.c });
      bands.push({ d: quad(g, 1 - u - b.w, 1 - u, 0, 1), c: b.c });
      u += b.w;
    }
    // A medallion field in the middle: small diamonds in turmeric on the maroon.
    const diamonds: string[] = [];
    const n = 9;
    for (let i = 0; i < n; i++) {
      const uc = u + 0.03 + ((1 - 2 * u - 0.06) * (i + 0.5)) / n;
      const c = matPt(g, uc, 0.5);
      const l = matPt(g, uc - 0.018, 0.5);
      const r = matPt(g, uc + 0.018, 0.5);
      const t = matPt(g, uc, 0.18);
      const bt = matPt(g, uc, 0.82);
      diamonds.push(`M${l.x.toFixed(1)} ${c.y.toFixed(1)} L ${t.x.toFixed(1)} ${t.y.toFixed(1)} L ${r.x.toFixed(1)} ${c.y.toFixed(1)} L ${bt.x.toFixed(1)} ${bt.y.toFixed(1)} Z`);
    }
    // The weave: fine threads along the mat.
    const threads: string[] = [];
    for (let i = 1; i < 14; i++) {
      const v = i / 14;
      const a = matPt(g, 0, v);
      const b = matPt(g, 1, v);
      threads.push(`M${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
    }
    // The border along the near edge: a khadi strip with a maroon zigzag.
    const border = quad(g, 0, 1, 0.84, 1);
    const zig: string[] = [];
    const zn = Math.max(12, Math.round(Math.abs(g.x1 - g.x0) / Math.max(10, tr * 0.12)));
    for (let i = 0; i <= zn; i++) {
      const p = matPt(g, i / zn, i % 2 ? 0.88 : 0.97);
      zig.push(`${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
    }
    const nearL = matPt(g, 0, 1);
    const nearR = matPt(g, 1, 1);
    const farL = matPt(g, 0, 0);
    const farR = matPt(g, 1, 0);
    const thick = Math.max(3, tr * 0.035);
    // Knotted fringes at both ends, fanning out onto the earth.
    const r = rng(23);
    const fringe: string[] = [];
    for (const end of [0, 1] as const) {
      const dir = end === 0 ? -1 : 1;
      for (let i = 0; i <= 16; i++) {
        const v = i / 16;
        const p = matPt(g, end, v);
        const len = tr * (0.1 + r() * 0.05) * (0.7 + v * 0.5);
        const sway = (r() - 0.5) * tr * 0.03;
        fringe.push(`M${p.x.toFixed(1)} ${p.y.toFixed(1)} q ${(dir * len * 0.5).toFixed(1)} ${(sway + 1).toFixed(1)} ${(dir * len).toFixed(1)} ${(sway * 2 + 2).toFixed(1)}`);
      }
    }
    return { id, bands, diamonds, threads, border, zig: zig.join(' '), nearL, nearR, farL, farR, thick, fringe, outline: quad(g, 0, 1, 0, 1) };
  }, [g, part, look]);

  const tr = g.trPx;
  const clipTop = g.floorY + tr * 0.035;
  const { id } = art;
  const lampSize = Math.max(14, tr * 0.2);
  return (
    <svg className="absolute inset-0" width={g.W} height={g.H} viewBox={`0 0 ${g.W} ${g.H}`} aria-hidden="true" style={{ pointerEvents: 'none', overflow: 'visible' }}>
      <defs>
        <linearGradient id={`${id}-shade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={rgba(INK, 0.4)} />
          <stop offset="0.45" stopColor={rgba(INK, 0.06)} />
          <stop offset="1" stopColor={rgba('#FFE2B8', 0.12)} />
        </linearGradient>
        <radialGradient id={`${id}-shadow`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={rgba(EARTH_DARK, 0.6)} />
          <stop offset="1" stopColor={rgba(EARTH_DARK, 0)} />
        </radialGradient>
        <radialGradient id={`${id}-lamp`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={rgba('#FFD27A', 0.7)} />
          <stop offset="0.45" stopColor={rgba('#FFB14A', 0.22)} />
          <stop offset="1" stopColor={rgba('#FFB14A', 0)} />
        </radialGradient>
        {part === 'over' ? (
          // In front of the hands and knees only, its top edge feathered so they rest on it.
          <mask id={`${id}-mask`} maskUnits="userSpaceOnUse" x={0} y={0} width={g.W} height={g.H}>
            <rect x={0} y={clipTop + 8} width={g.W} height={g.H} fill="#fff" />
            <rect x={0} y={clipTop + 4} width={g.W} height={4} fill="#fff" opacity={0.7} />
            <rect x={0} y={clipTop} width={g.W} height={4} fill="#fff" opacity={0.35} />
          </mask>
        ) : null}
      </defs>
      <g mask={part === 'over' ? `url(#${id}-mask)` : undefined}>
        {/* the soft shadow the mat throws on the earth, and its thickness at the near edge */}
        <ellipse cx={(art.nearL.x + art.nearR.x) / 2} cy={art.nearL.y + art.thick} rx={Math.abs(art.nearR.x - art.nearL.x) * 0.56} ry={tr * 0.09} fill={`url(#${id}-shadow)`} />
        <path d={`M${art.nearL.x} ${art.nearL.y} L ${art.nearR.x} ${art.nearR.y} L ${art.nearR.x} ${art.nearR.y + art.thick} L ${art.nearL.x} ${art.nearL.y + art.thick} Z`} fill={look.edge} />
        <path d={art.outline} fill={look.ground} />
        {art.bands.map((b, i) => <path key={i} d={b.d} fill={b.c} />)}
        {art.diamonds.map((d, i) => <path key={i} d={d} fill={look.diamonds[i % 2]} opacity={0.9} />)}
        {art.threads.map((d, i) => <path key={i} d={d} stroke={rgba(INK, 0.08)} strokeWidth={1} />)}
        <path d={art.border} fill={KHADI} />
        <path d={art.zig} fill="none" stroke={look.zig} strokeWidth={Math.max(1.4, tr * 0.016)} strokeLinejoin="round" />
        <path d={art.outline} fill={`url(#${id}-shade)`} />
        {art.fringe.map((d, i) => <path key={i} d={d} stroke={KHADI_SHADE} strokeWidth={Math.max(1.2, tr * 0.012)} strokeLinecap="round" fill="none" />)}
      </g>
      {part === 'over' ? (
        <>
          {/* two clay diyas burning at the mat's near corners */}
          {[art.nearL, art.nearR].map((p, i) => {
            const x = p.x + (i ? 1 : -1) * lampSize * 1.4;
            const y = p.y + lampSize * 0.7;
            return (
              <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
                <circle className="akm-halo" r={lampSize * 3.2} fill={`url(#${id}-lamp)`} />
                <ellipse cx={0} cy={lampSize * 0.32} rx={lampSize * 0.9} ry={lampSize * 0.18} fill={rgba(EARTH_DARK, 0.55)} />
                <path d={`M${-lampSize * 0.75} 0 Q 0 ${lampSize * 0.62} ${lampSize * 0.75} 0 Q ${lampSize * 0.5} ${-lampSize * 0.12} ${lampSize * 0.92} ${-lampSize * 0.2} L ${-lampSize * 0.75} 0 Z`} fill="#9A4A22" stroke="#5E2810" strokeWidth={1} />
                <ellipse cx={0} cy={-lampSize * 0.02} rx={lampSize * 0.7} ry={lampSize * 0.13} fill="#5E2810" />
                <path className="akm-flame" d={`M${lampSize * 0.62} ${-lampSize * 0.2} C ${lampSize * 0.42} ${-lampSize * 0.5} ${lampSize * 0.6} ${-lampSize * 0.85} ${lampSize * 0.68} ${-lampSize * 1.05} C ${lampSize * 0.8} ${-lampSize * 0.82} ${lampSize * 0.9} ${-lampSize * 0.5} ${lampSize * 0.62} ${-lampSize * 0.2} Z`} fill="#FFD27A" />
                <path className="akm-flame" d={`M${lampSize * 0.64} ${-lampSize * 0.24} C ${lampSize * 0.56} ${-lampSize * 0.42} ${lampSize * 0.64} ${-lampSize * 0.6} ${lampSize * 0.68} ${-lampSize * 0.7} C ${lampSize * 0.74} ${-lampSize * 0.56} ${lampSize * 0.76} ${-lampSize * 0.4} ${lampSize * 0.64} ${-lampSize * 0.24} Z`} fill="#FFF4D6" />
              </g>
            );
          })}
        </>
      ) : null}
    </svg>
  );
}

/** A brass lota and a folded angochha on the earth, by the knee end of the mat. Box 100 × 70, resting on y = 64. */
export function LotaAndTowel({ style }: { style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 100 70" style={style} aria-hidden="true">
      <defs>
        <linearGradient id="akm-brass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={BRASS_DEEP} />
          <stop offset="0.4" stopColor={BRASS_LIGHT} />
          <stop offset="1" stopColor={BRASS_DEEP} />
        </linearGradient>
      </defs>
      <ellipse cx={50} cy={65} rx={46} ry={5} fill={rgba(EARTH_DARK, 0.5)} />
      {/* the folded red-checked angochha */}
      <path d="M44 64 L 50 50 L 96 50 L 92 64 Z" fill="#C8332B" />
      <path d="M50 50 L 96 50 L 95 54 L 49 54 Z" fill="#E9DCC0" />
      {[56, 64, 72, 80, 88].map(x => <path key={x} d={`M${x} 50 L ${x - 3} 64`} stroke={rgba(KHADI, 0.55)} strokeWidth={1.4} />)}
      <path d="M46 59 L 93 59" stroke={rgba(KHADI, 0.5)} strokeWidth={1.2} />
      {/* the lota */}
      <path d="M12 64 C 4 58 4 42 14 36 L 14 30 C 12 28 12 25 16 24 L 32 24 C 36 25 36 28 34 30 L 34 36 C 44 42 44 58 36 64 Z" fill="url(#akm-brass)" stroke={BRASS_DEEP} strokeWidth={1} />
      <path d="M14 24 C 18 21 30 21 34 24" fill={BRASS_LIGHT} />
      <path d="M12 46 C 18 49 30 49 36 46" stroke={rgba(BRASS_DEEP, 0.6)} strokeWidth={1.5} fill="none" />
      <path d="M15 40 C 13 48 14 54 17 58" stroke="rgba(255,255,255,0.6)" strokeWidth={2.4} strokeLinecap="round" fill="none" />
    </svg>
  );
}

/**
 * The big dhol hanging from a lashed teak tripod, in a box `size` wide and
 * 1.55 × `size` tall, the feet at the bottom. The count on its skin; `beat`
 * makes it jump and its stick swing.
 */
export function DholStand({ count, beat, size }: { count: number; beat: number; size: number }) {
  return (
    <div style={{ position: 'relative', width: size, height: size * 1.55 }}>
      <svg viewBox="0 0 200 310" width="100%" height="100%" style={{ position: 'absolute', inset: 0, overflow: 'visible' }} aria-hidden="true">
        <defs>
          <linearGradient id="akm-leg" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={TEAK_DEEP} />
            <stop offset="0.5" stopColor={TEAK_LIGHT} />
            <stop offset="1" stopColor={TEAK} />
          </linearGradient>
        </defs>
        <ellipse cx={100} cy={306} rx={96} ry={7} fill={rgba(EARTH_DARK, 0.55)} />
        {/* the back leg, then the two front legs, lashed at the top */}
        <path d="M100 4 L 104 300" stroke={TEAK_DEEP} strokeWidth={9} strokeLinecap="round" />
        <path d="M100 4 L 18 304" stroke="url(#akm-leg)" strokeWidth={11} strokeLinecap="round" />
        <path d="M100 4 L 182 304" stroke="url(#akm-leg)" strokeWidth={11} strokeLinecap="round" />
        <path d="M48 196 L 152 196" stroke={TEAK} strokeWidth={6} strokeLinecap="round" />
        <path d="M86 -2 C 92 10 108 10 114 -2 M88 8 C 94 16 106 16 112 8" stroke="#E9C98A" strokeWidth={3} fill="none" />
        <path d="M100 -6 L 100 -16" stroke={TEAK_DEEP} strokeWidth={6} strokeLinecap="round" />
        {/* marigolds tied where the legs meet */}
        {[-12, 0, 12].map((dx, i) => <circle key={i} cx={100 + dx} cy={14 + Math.abs(dx) * 0.3} r={6} fill={i % 2 ? MARIGOLD_LIGHT : MARIGOLD} />)}
      </svg>
      <div style={{ position: 'absolute', left: 0, top: 0, width: size, height: size * 1.1 }}>
        <Dhol count={count} beat={beat} />
      </div>
    </div>
  );
}

/** One marigold flower head, seen from the side, in a 20 × 20 box. */
function Marigold({ big = false }: { big?: boolean }) {
  return (
    <g>
      <ellipse cx={10} cy={17.5} rx={8} ry={2} fill={rgba(EARTH_DARK, 0.45)} />
      {Array.from({ length: big ? 12 : 9 }, (_, i) => {
        const a = (i / (big ? 12 : 9)) * Math.PI * 2;
        return <ellipse key={i} cx={10 + Math.cos(a) * 4.6} cy={10 + Math.sin(a) * 4.2} rx={3.6} ry={3} fill={i % 2 ? MARIGOLD : SAFFRON} />;
      })}
      <circle cx={10} cy={10} r={4.6} fill={MARIGOLD_LIGHT} />
      <circle cx={9} cy={9} r={1.8} fill="#FFE7A0" />
      {big ? <path d="M10 15 L 9 22 M10 15 L 12 22" stroke={SAFFRON_DEEP} strokeWidth={1.4} strokeLinecap="round" /> : null}
    </g>
  );
}

/**
 * The marigolds along the mat's near edge: one for every clean dand, laid
 * from the knee end towards the head end, a second row nearer when the first
 * is full. Every fifth is bigger. The newest drops in with a burst of petals.
 */
export function MarigoldTally({ count, x0, x1, y, step, size }: { count: number; x0: number; x1: number; y: number; step: number; size: number }) {
  const dir = x1 >= x0 ? 1 : -1;
  const perRow = Math.max(4, Math.floor(Math.abs(x1 - x0) / Math.max(4, step)));
  const shown = Math.min(count, perRow * 2);
  const extra = count - shown;
  const items = Array.from({ length: shown }, (_, i) => {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    return { i, x: x0 + dir * (col * step + (row ? step * 0.5 : 0)), y: y + row * size * 0.62, big: (i + 1) % 5 === 0 };
  });
  const minX = Math.min(x0, x1) - size;
  const maxX = Math.max(x0, x1) + size * 2;
  const W = maxX - minX;
  const H = size * 2.4;
  return (
    <svg className="absolute pointer-events-none" style={{ left: minX, top: y - size * 0.7, overflow: 'visible' }} width={W} height={H} viewBox={`${minX} ${y - size * 0.7} ${W} ${H}`} aria-hidden="true">
      {items.map(it => {
        const s = (it.big ? 1.3 : 1) * size;
        const newest = it.i === shown - 1;
        return (
          <g key={it.i} transform={`translate(${(it.x - s / 2).toFixed(1)} ${(it.y - s / 2).toFixed(1)}) scale(${(s / 20).toFixed(3)})`}>
            <g key={newest ? `n${count}` : 'old'} className={newest ? 'akm-drop' : undefined}>
              <Marigold big={it.big} />
            </g>
            {newest ? Array.from({ length: 7 }, (_, k) => {
              const a = (k / 7) * Math.PI * 2;
              return (
                <ellipse key={`${count}-${k}`} className="akm-burst" cx={10} cy={10} rx={2.4} ry={1.5} fill={k % 2 ? MARIGOLD_LIGHT : SAFFRON}
                  style={{ ['--dx' as string]: `${(Math.cos(a) * 18).toFixed(1)}px`, ['--dy' as string]: `${(Math.sin(a) * 14 - 8).toFixed(1)}px` } as React.CSSProperties} />
              );
            }) : null}
          </g>
        );
      })}
      {extra > 0 ? (
        <text x={items.length ? items[items.length - 1].x + dir * size * 1.4 : x0} y={y + size * 0.4} textAnchor="middle" fontFamily={AKHADA_DISPLAY} fontWeight={700}
          fontSize={size * 0.9} fill={KHADI} stroke={rgba(MAROON_DEEP, 0.8)} strokeWidth={3} paintOrder="stroke">+{extra}</text>
      ) : null}
    </svg>
  );
}

/** The bubble's colour for how near the line is to breaking (0..1). */
export function levelColour(frac: number): string {
  if (frac >= 1) return '#E0533A';
  if (frac >= 0.56) return '#F2A33A';
  return '#7FD08A';
}

/**
 * A carpenter's level of teak with a brass-capped glass vial, `w` wide. The
 * layer moves the bubble (`bubbleRef`, a <g>) and recolours the vial
 * (`vialRef`) every frame; nothing here re-renders.
 */
export const SpiritLevel = forwardRef<SVGGElement, { w: number; vialRef?: React.Ref<SVGRectElement> }>(function SpiritLevel({ w, vialRef }, bubbleRef) {
  const h = w * 0.2;
  return (
    <svg width={w} height={h} viewBox="0 0 200 40" style={{ overflow: 'visible', filter: 'drop-shadow(0 6px 10px rgba(30, 10, 4, 0.45))' }} aria-hidden="true">
      <defs>
        <linearGradient id="akm-teak" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={TEAK_LIGHT} />
          <stop offset="0.55" stopColor={TEAK} />
          <stop offset="1" stopColor={TEAK_DEEP} />
        </linearGradient>
        <linearGradient id="akm-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="rgba(255,255,255,0.75)" />
          <stop offset="0.5" stopColor="rgba(255,255,255,0.1)" />
          <stop offset="1" stopColor="rgba(255,255,255,0.4)" />
        </linearGradient>
      </defs>
      <rect x={0} y={4} width={200} height={32} rx={7} fill="url(#akm-teak)" stroke={TEAK_DEEP} strokeWidth={1.5} />
      <path d="M10 12 C 60 9 140 15 190 11 M8 28 C 70 31 130 26 192 29" stroke={rgba(INK, 0.18)} strokeWidth={1.2} fill="none" />
      <rect x={4} y={6} width={14} height={28} rx={4} fill={BRASS} />
      <rect x={182} y={6} width={14} height={28} rx={4} fill={BRASS} />
      {/* the vial */}
      <rect x={52} y={11} width={96} height={18} rx={9} fill="#2A1A10" />
      <rect ref={vialRef} x={54} y={13} width={92} height={14} rx={7} fill="#7FD08A" />
      <path d="M90 11 L 90 29 M110 11 L 110 29" stroke={rgba(INK, 0.75)} strokeWidth={2} />
      <g ref={bubbleRef}>
        <ellipse cx={100} cy={20} rx={9} ry={5} fill="rgba(255,255,255,0.88)" />
        <ellipse cx={97} cy={18.5} rx={3.5} ry={1.6} fill="#fff" />
      </g>
      <rect x={52} y={11} width={96} height={18} rx={9} fill="url(#akm-glass)" />
    </svg>
  );
});

/** A figure on the knees, side-on on a mat: one straight line from knee to head, the elbows bending to a right angle and back. */
export function KneePushDiagram({ size = 110 }: { size?: number }) {
  return (
    <svg viewBox="0 0 120 100" width={size} height={size * (100 / 120)} aria-hidden="true">
      {/* the mat on the floor */}
      <path d="M4 92 L 116 92" stroke={TEAK} strokeWidth={3} strokeLinecap="round" />
      <rect x={8} y={88} width={104} height={4} rx={1.5} fill={MAROON} />
      {[16, 30, 90, 104].map(x => <rect key={x} x={x} y={88} width={4} height={4} fill={SAFFRON} />)}
      {/* the shins, the ankles crossed and lifted */}
      <path d="M24 86 L 8 76" stroke={TEAK_DEEP} strokeWidth={7} strokeLinecap="round" />
      <g className="akm-kd-body">
        {/* the body: one straight plank from knee to head */}
        <path d="M24 86 L 70 50" stroke={TEAK_DEEP} strokeWidth={8} strokeLinecap="round" />
        <circle cx={78} cy={42} r={8} fill={TEAK_DEEP} />
        <path d="M24 86 L 70 50" stroke={TURMERIC} strokeWidth={1.6} strokeDasharray="3 4" strokeLinecap="round" opacity={0.9} />
        <g className="akm-kd-upper">
          <path d="M70 50 L 70 68" stroke={SAFFRON_DEEP} strokeWidth={6} strokeLinecap="round" />
          <g className="akm-kd-fore">
            <path d="M70 68 L 70 86" stroke={SAFFRON} strokeWidth={5.5} strokeLinecap="round" />
            <circle cx={70} cy={68} r={3.4} fill={MARIGOLD_LIGHT} stroke={SAFFRON_DEEP} strokeWidth={1} />
          </g>
        </g>
      </g>
      {/* the right angle to reach */}
      <path d="M96 58 L 96 70 L 108 70" stroke={GOOD} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <text x={100} y={52} textAnchor="middle" fontFamily={AKHADA_DISPLAY} fontWeight={600} fontSize={13} fill={GOOD}>90°</text>
    </svg>
  );
}

/** A figure in a plank on the toes, side-on on a mat: one straight line from heel to head, the elbows bending to a right angle and back. */
export function FullPushDiagram({ size = 110 }: { size?: number }) {
  return (
    <svg viewBox="0 0 120 100" width={size} height={size * (100 / 120)} aria-hidden="true">
      {/* the champions' mat on the floor */}
      <path d="M2 92 L 118 92" stroke={TEAK} strokeWidth={3} strokeLinecap="round" />
      <rect x={4} y={88} width={112} height={4} rx={1.5} fill={INDIGO} />
      {[10, 22, 96, 108].map(x => <rect key={x} x={x} y={88} width={4} height={4} fill={SAFFRON} />)}
      <g className="akm-fd-body">
        {/* the foot on its toes, then one straight plank from heel to head */}
        <path d="M4 88 L 10 86" stroke={TEAK_DEEP} strokeWidth={4} strokeLinecap="round" />
        <path d="M8 88 L 74 52" stroke={TEAK_DEEP} strokeWidth={8} strokeLinecap="round" />
        <circle cx={82} cy={45} r={8} fill={TEAK_DEEP} />
        <path d="M8 88 L 74 52" stroke={TURMERIC} strokeWidth={1.6} strokeDasharray="3 4" strokeLinecap="round" opacity={0.9} />
        <g className="akm-fd-upper">
          <path d="M74 52 L 74 70" stroke={SAFFRON_DEEP} strokeWidth={6} strokeLinecap="round" />
          <g className="akm-fd-fore">
            <path d="M74 70 L 74 88" stroke={SAFFRON} strokeWidth={5.5} strokeLinecap="round" />
            <circle cx={74} cy={70} r={3.4} fill={MARIGOLD_LIGHT} stroke={SAFFRON_DEEP} strokeWidth={1} />
          </g>
        </g>
      </g>
      {/* the right angle to reach */}
      <path d="M98 56 L 98 68 L 110 68" stroke={GOOD} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <text x={102} y={50} textAnchor="middle" fontFamily={AKHADA_DISPLAY} fontWeight={600} fontSize={13} fill={GOOD}>90°</text>
    </svg>
  );
}

/** "Hips dropped" / "Hips rose", by the hips, when the line broke and Ustad called Bas. */
export function BreakTag({ text, x, y }: { text: string; x: number; y: number }) {
  return (
    <div className="absolute z-30 pointer-events-none ak-pop" style={{ left: x, top: y, transform: 'translate(-50%, -50%)' }}>
      <div style={{
        padding: '7px 16px 5px', borderRadius: 999, whiteSpace: 'nowrap', background: `linear-gradient(180deg, #F0A07E, #C8432B)`, color: KHADI,
        fontFamily: AKHADA_DISPLAY, fontWeight: 600, fontSize: 26, lineHeight: 1, boxShadow: `0 8px 18px rgba(30, 10, 4, 0.4), 0 0 0 2px ${rgba(KHADI, 0.85)}`,
      }}>
        {text}
      </div>
    </div>
  );
}
