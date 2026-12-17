'use client';

/**
 * PushkarWorld — the painted Pushkar fair at golden hour, behind the camera
 * window, for every Four-Stage Balance level ("The Rope Walkers of Pushkar").
 *
 * One SVG, painted back to front: a sky going from indigo to apricot, the low
 * sun and its glow, kites and pigeons, Ratnagiri hill with the Savitri temple
 * and its stair of steps, the white and blue town with the red spire of the
 * Brahma temple, the ghats and the holy lake, the fairground (striped tents,
 * a Ferris wheel against the sun, a crowd, a camel caravan crossing the far
 * dunes), the near dunes with their ripples and long shadows, and bunting
 * strung across the top. It is drawn for a 1600 × 1000 canvas and anchored
 * at the bottom, so a portrait phone sees the middle third and a laptop the
 * whole panorama. Everything here is static except a few CSS loops (the wheel,
 * the caravan, the kites, the bunting, drifting dust), all transform/opacity.
 */

import React, { useMemo } from 'react';
import { BRASS_LIGHT, INDIGO, MARIGOLD, RANI, TURQUOISE, rgba } from './pushkar-palette';

/** A small seeded random source, so the town is the same every time. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const PUSHKAR_WORLD_CSS = `
@keyframes pk-spin { to { transform: rotate(360deg); } }
@keyframes pk-unspin { to { transform: rotate(-360deg); } }
@keyframes pk-caravan { from { transform: translateX(-260px); } to { transform: translateX(1860px); } }
@keyframes pk-caravan-back { from { transform: translateX(1860px) scaleX(-1); } to { transform: translateX(-260px) scaleX(-1); } }
@keyframes pk-bob { 0%, 100% { transform: translate(0, 0) rotate(-3deg); } 50% { transform: translate(6px, -9px) rotate(4deg); } }
@keyframes pk-sway { 0%, 100% { transform: rotate(-0.6deg); } 50% { transform: rotate(0.7deg); } }
@keyframes pk-flutter { 0%, 100% { transform: skewX(0deg) scaleY(1); } 50% { transform: skewX(-6deg) scaleY(0.94); } }
@keyframes pk-drift { 0% { transform: translate(0, 0); opacity: 0; } 15% { opacity: 1; } 85% { opacity: 1; } 100% { transform: translate(-60px, -120px); opacity: 0; } }
@keyframes pk-cloud { from { transform: translateX(0); } to { transform: translateX(-90px); } }
@keyframes pk-glint { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
@keyframes pk-step { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-1.6px); } }
@keyframes pk-world-in { from { opacity: 0; transform: scale(1.04); } to { opacity: 1; transform: scale(1); } }
.pk-world { animation: pk-world-in 1.6s cubic-bezier(.2,.7,.2,1) both; }
.pk-wheel { transform-box: view-box; transform-origin: 1120px 392px; animation: pk-spin 80s linear infinite; }
.pk-gondola { transform-box: fill-box; transform-origin: 50% 0%; animation: pk-unspin 80s linear infinite; }
.pk-caravan { animation: pk-caravan 140s linear infinite; }
.pk-caravan-2 { animation: pk-caravan 140s linear -70s infinite; }
.pk-kite { transform-box: fill-box; transform-origin: 50% 0%; animation: pk-bob 6s ease-in-out infinite; }
.pk-kite-2 { transform-box: fill-box; transform-origin: 50% 0%; animation: pk-bob 7.5s ease-in-out -2s infinite; }
.pk-bunting { transform-box: view-box; transform-origin: 0 40px; animation: pk-sway 7s ease-in-out infinite; }
.pk-bunting-2 { transform-box: view-box; transform-origin: 1600px 70px; animation: pk-sway 8.5s ease-in-out -3s infinite; }
.pk-flag { transform-box: fill-box; transform-origin: 0% 50%; animation: pk-flutter 1.6s ease-in-out infinite; }
.pk-mote { animation: pk-drift 9s ease-in-out infinite; }
.pk-cloud-a { animation: pk-cloud 60s ease-in-out infinite alternate; }
.pk-glint { animation: pk-glint 2.2s ease-in-out infinite; }
.pk-walk { animation: pk-step 0.9s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .pk-wheel, .pk-gondola, .pk-caravan, .pk-caravan-2, .pk-kite, .pk-kite-2, .pk-bunting, .pk-bunting-2, .pk-flag, .pk-mote, .pk-cloud-a, .pk-glint, .pk-walk { animation: none !important; }
}
`;

const SKY_STOPS: [number, string][] = [
  [0, '#28295A'],
  [0.22, '#4B3C78'],
  [0.42, '#8C5487'],
  [0.6, '#D46A72'],
  [0.76, '#F38D5A'],
  [0.9, '#FDB866'],
  [1, '#FFE2A4'],
];

/** A camel walking right, feet at (0, 0), about 120 wide. A painted silhouette with a bright saddle cloth. */
function Camel({ x, y, s, rider = false, tone = '#4B2A26' }: { x: number; y: number; s: number; rider?: boolean; tone?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g stroke={tone} strokeWidth={5.5} strokeLinecap="round" fill="none">
        <path d="M-34 -46 Q -38 -24 -36 -12 L -38 0" />
        <path d="M-24 -46 Q -20 -24 -26 -12 L -24 0" />
        <path d="M22 -46 Q 18 -26 24 -12 L 22 0" />
        <path d="M32 -46 Q 36 -26 32 -12 L 34 0" />
      </g>
      <path
        d="M-50 -50 C -54 -64 -36 -94 -10 -92 C 4 -100 22 -86 30 -70 C 36 -60 44 -58 50 -62 C 56 -70 58 -84 66 -92 C 72 -98 84 -96 86 -90 C 88 -85 82 -82 78 -82 C 72 -80 70 -72 66 -62 C 60 -48 48 -42 34 -42 L -40 -42 C -48 -42 -52 -46 -50 -50 Z"
        fill={tone}
      />
      <path d="M-50 -52 C -60 -48 -62 -38 -58 -30" stroke={tone} strokeWidth={3} fill="none" strokeLinecap="round" />
      {/* the saddle cloth, block printed, with tassels */}
      <path d="M-30 -84 C -18 -92 4 -92 14 -82 L 18 -54 L -36 -54 Z" fill="#B3223A" />
      <path d="M-34 -60 L 16 -60 L 18 -54 L -36 -54 Z" fill={MARIGOLD} />
      {[-30, -20, -10, 0, 10].map(tx => (
        <circle key={tx} cx={tx} cy={-50} r={2.4} fill={tx % 20 === 0 ? TURQUOISE : MARIGOLD} />
      ))}
      <circle cx={-8} cy={-76} r={3} fill={BRASS_LIGHT} opacity={0.9} />
      {rider ? (
        <g>
          <path d="M-12 -92 C -14 -110 -6 -122 2 -122 C 8 -122 10 -112 8 -94 Z" fill="#F2EAD8" />
          <circle cx={-2} cy={-128} r={7} fill="#5A3324" />
          <path d="M-11 -131 C -10 -142 6 -142 8 -131 C 4 -128 -6 -127 -11 -131 Z" fill="#D7261E" />
          <path d="M8 -131 C 14 -128 16 -120 12 -114" stroke="#D7261E" strokeWidth={3} fill="none" />
        </g>
      ) : null}
      <path d="M72 -90 L 76 -86" stroke={BRASS_LIGHT} strokeWidth={1.4} />
    </g>
  );
}

/** A walking camel handler with a turban, feet at (0, 0), about 46 tall. */
function Handler({ x, y, s, turban = '#E2572A' }: { x: number; y: number; s: number; turban?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-5 0 L -2 -18 M 5 0 L 2 -18" stroke="#3B2420" strokeWidth={2.6} strokeLinecap="round" />
      <path d="M-7 -16 C -8 -30 -6 -38 0 -39 C 6 -38 8 -30 7 -16 Z" fill="#F4ECD9" />
      <circle cx={0} cy={-43} r={4.4} fill="#5A3324" />
      <path d="M-6 -45 C -5 -51 5 -51 6 -45 C 3 -43 -3 -43 -6 -45 Z" fill={turban} />
      <path d="M6 -24 L 18 -30" stroke="#3B2420" strokeWidth={1.4} />
    </g>
  );
}

/** A striped festival tent, base at (x, y). */
function Tent({ x, y, w, h, a, b, flag }: { x: number; y: number; w: number; h: number; a: string; b: string; flag: string }) {
  const n = 6;
  const stripes = [];
  for (let i = 0; i < n; i++) {
    const x0 = x - w / 2 + (w / n) * i;
    const x1 = x0 + w / n;
    stripes.push(<path key={i} d={`M${x} ${y - h} L ${x0} ${y - h * 0.32} L ${x1} ${y - h * 0.32} Z`} fill={i % 2 ? a : b} />);
  }
  const scallops = [];
  const sc = 8;
  for (let i = 0; i < sc; i++) {
    const sx = x - w / 2 + (w / sc) * i;
    scallops.push(<path key={i} d={`M${sx} ${y - h * 0.32} q ${w / sc / 2} ${h * 0.16} ${w / sc} 0 Z`} fill={i % 2 ? b : a} />);
  }
  return (
    <g>
      <rect x={x - w / 2 + 3} y={y - h * 0.32} width={w - 6} height={h * 0.32} fill="#6B3A2E" />
      <rect x={x - w * 0.12} y={y - h * 0.3} width={w * 0.24} height={h * 0.3} fill="#2B1612" opacity={0.85} />
      {stripes}
      {scallops}
      {/* sunlit right side */}
      <path d={`M${x} ${y - h} L ${x + w / 2} ${y - h * 0.32} L ${x + w * 0.16} ${y - h * 0.32} Z`} fill="#FFE6B0" opacity={0.2} />
      <path d={`M${x} ${y - h} L ${x - w / 2} ${y - h * 0.32} L ${x - w * 0.2} ${y - h * 0.32} Z`} fill="#2A1030" opacity={0.18} />
      <line x1={x} y1={y - h} x2={x} y2={y - h - 18} stroke="#5A3324" strokeWidth={2} />
      <path d={`M${x} ${y - h - 18} l 16 4 l -16 5 Z`} fill={flag} />
    </g>
  );
}

/** A diamond kite with a ribboned tail. */
function Kite({ x, y, s, a, b, cls }: { x: number; y: number; s: number; a: string; b: string; cls: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className={cls}>
        <path d="M0 -24 L 19 0 L 0 28 Z" fill={a} />
        <path d="M0 -24 L -19 0 L 0 28 Z" fill={b} />
        <path d="M0 -24 L 0 28 M -19 0 L 19 0" stroke="#3A1E2A" strokeWidth={1.2} opacity={0.6} />
        <path d="M0 28 C 8 40 -8 52 4 64 C 12 74 -4 84 6 96" stroke="#3A1E2A" strokeWidth={1} fill="none" opacity={0.7} />
        {[44, 66, 86].map((ty, i) => (
          <path key={ty} d={`M${i % 2 ? -5 : 7} ${ty} l -5 -4 l 0 8 Z M${i % 2 ? -5 : 7} ${ty} l 5 -4 l 0 8 Z`} fill={i % 2 ? a : b} />
        ))}
      </g>
      <path d="M0 28 Q 120 160 260 420" stroke="#FFF2DD" strokeWidth={0.6} fill="none" opacity={0.35} />
    </g>
  );
}

/** A string of bunting: triangles in the fair's colours, each with a mirror and a trim. */
function Bunting({ from, to, sag, n, cls, seed }: { from: [number, number]; to: [number, number]; sag: number; n: number; cls: string; seed: number }) {
  const colours = [RANI, MARIGOLD, TURQUOISE, '#F3E2BE', INDIGO, '#E2572A', '#8DBF3F'];
  const r = rng(seed);
  const pts: { x: number; y: number; a: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = from[0] + (to[0] - from[0]) * t;
    const y = from[1] + (to[1] - from[1]) * t + 4 * sag * t * (1 - t);
    const dy = (to[1] - from[1]) + 4 * sag * (1 - 2 * t);
    pts.push({ x, y, a: Math.atan2(dy, to[0] - from[0]) });
  }
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  return (
    <g className={cls}>
      <path d={line} stroke="#5A3324" strokeWidth={2} fill="none" />
      {pts.slice(0, -1).map((p, i) => {
        const c = colours[(i + seed) % colours.length];
        const deg = (p.a * 180) / Math.PI;
        const len = 30 + r() * 8;
        return (
          <g key={i} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${deg.toFixed(1)})`}>
            <path d={`M2 0 L 26 0 L 14 ${len.toFixed(1)} Z`} fill={c} />
            <path d={`M2 0 L 26 0 L 25 3 L 3 3 Z`} fill="#FFF3D6" opacity={0.75} />
            <path d={`M14 ${len.toFixed(1)} L 26 0 L 21 0 Z`} fill="#000" opacity={0.12} />
            <circle cx={14} cy={len * 0.38} r={3.2} fill="#FFFBEF" opacity={0.95} />
            <circle cx={14} cy={len * 0.38} r={1.4} fill="#BFD8E8" />
          </g>
        );
      })}
    </g>
  );
}

interface Building {
  x: number;
  w: number;
  h: number;
  face: string;
  dome: boolean;
  chhatri: boolean;
  rows: number;
}

function townOf(): Building[] {
  const r = rng(11);
  const faces = ['#F6EBDD', '#F2E3CF', '#DCE8EE', '#C9DCE6', '#F1D6C8', '#F4E7C4', '#EADFF0', '#FBF3E6'];
  const out: Building[] = [];
  let x = 150;
  while (x < 1480) {
    const w = 22 + r() * 34;
    const mid = Math.abs(x - 800) < 300;
    const h = (mid ? 34 : 24) + r() * (mid ? 58 : 46);
    out.push({ x, w, h, face: faces[Math.floor(r() * faces.length)], dome: r() < 0.22, chhatri: r() < 0.14, rows: h > 60 ? 3 : h > 40 ? 2 : 1 });
    x += w * (0.78 + r() * 0.3);
  }
  return out;
}

/** The town above the ghats, lit from the right by the low sun. */
function Town() {
  const blds = useMemo(townOf, []);
  const base = 588;
  return (
    <g>
      {blds.map((b, i) => {
        const top = base - b.h;
        const side = Math.min(8, b.w * 0.22);
        const wins = [];
        for (let row = 0; row < b.rows; row++) {
          const wy = top + 10 + row * 18;
          for (let c = 0; c < Math.max(1, Math.floor((b.w - side) / 13)); c++) {
            const wx = b.x + side + 5 + c * 13;
            wins.push(<path key={`${row}-${c}`} d={`M${wx} ${wy + 9} L ${wx} ${wy + 3} Q ${wx + 3} ${wy - 1} ${wx + 6} ${wy + 3} L ${wx + 6} ${wy + 9} Z`} fill="#6B4A5E" opacity={0.7} />);
          }
        }
        return (
          <g key={i}>
            <rect x={b.x} y={top} width={b.w} height={b.h} fill={b.face} />
            <rect x={b.x} y={top} width={side} height={b.h} fill="#7C5A78" opacity={0.42} />
            <rect x={b.x + b.w - 3} y={top} width={3} height={b.h} fill="#FFE9C0" opacity={0.5} />
            <rect x={b.x - 1} y={top - 3} width={b.w + 2} height={3} fill={b.face} />
            <rect x={b.x - 1} y={top - 3} width={b.w + 2} height={1.2} fill="#FFF4DD" opacity={0.6} />
            {wins}
            {b.dome ? (
              <g>
                <path d={`M${b.x + b.w * 0.25} ${top - 3} A ${b.w * 0.25} ${b.w * 0.28} 0 0 1 ${b.x + b.w * 0.75} ${top - 3} Z`} fill={b.face} />
                <path d={`M${b.x + b.w * 0.25} ${top - 3} A ${b.w * 0.25} ${b.w * 0.28} 0 0 1 ${b.x + b.w * 0.42} ${top - 3 - b.w * 0.27} L ${b.x + b.w * 0.42} ${top - 3} Z`} fill="#7C5A78" opacity={0.3} />
                <line x1={b.x + b.w / 2} y1={top - 3 - b.w * 0.28} x2={b.x + b.w / 2} y2={top - 10 - b.w * 0.28} stroke="#B58A3A" strokeWidth={1.5} />
              </g>
            ) : null}
            {b.chhatri && !b.dome ? (
              <g>
                <rect x={b.x + b.w * 0.3} y={top - 14} width={1.6} height={11} fill={b.face} />
                <rect x={b.x + b.w * 0.7 - 1.6} y={top - 14} width={1.6} height={11} fill={b.face} />
                <path d={`M${b.x + b.w * 0.24} ${top - 14} Q ${b.x + b.w / 2} ${top - 28} ${b.x + b.w * 0.76} ${top - 14} Z`} fill={b.face} />
              </g>
            ) : null}
          </g>
        );
      })}
      {/* The Brahma temple: its red spire with the hamsa flag. */}
      <g transform="translate(828 588)">
        <rect x={-34} y={-46} width={68} height={46} fill="#F4E5CF" />
        <rect x={-34} y={-46} width={10} height={46} fill="#7C5A78" opacity={0.35} />
        <path d="M-24 -46 C -22 -86 -10 -116 0 -132 C 10 -116 22 -86 24 -46 Z" fill="#C9333A" />
        <path d="M-24 -46 C -22 -86 -10 -116 0 -132 L 0 -46 Z" fill="#7A1A2C" opacity={0.35} />
        {[-56, -70, -84, -98].map(yy => (
          <path key={yy} d={`M${-22 + (yy + 46) * -0.06} ${yy} L ${22 + (yy + 46) * 0.06} ${yy}`} stroke="#F2C27A" strokeWidth={1.4} opacity={0.7} />
        ))}
        <circle cx={0} cy={-134} r={4} fill="#E9B44C" />
        <line x1={0} y1={-136} x2={0} y2={-162} stroke="#5A3324" strokeWidth={1.6} />
        <path d="M0 -162 l 22 5 l -22 6 Z" fill={MARIGOLD} />
        <path d="M-12 0 L -12 -18 Q 0 -30 12 -18 L 12 0 Z" fill="#6B4A5E" opacity={0.75} />
      </g>
      {/* Two white temple spires on the ghats. */}
      {[[520, 588, 0.8], [1190, 588, 0.7]].map(([tx, ty, s]) => (
        <g key={tx} transform={`translate(${tx} ${ty}) scale(${s})`}>
          <rect x={-22} y={-34} width={44} height={34} fill="#F7EEDF" />
          <path d="M-16 -34 C -14 -64 -6 -84 0 -96 C 6 -84 14 -64 16 -34 Z" fill="#F7EEDF" />
          <path d="M-16 -34 C -14 -64 -6 -84 0 -96 L 0 -34 Z" fill="#7C5A78" opacity={0.3} />
          <line x1={0} y1={-96} x2={0} y2={-114} stroke="#5A3324" strokeWidth={1.4} />
          <path d="M0 -114 l 16 4 l -16 4 Z" fill="#E2572A" />
        </g>
      ))}
    </g>
  );
}

function Ghats() {
  const steps = [];
  for (let i = 0; i < 6; i++) {
    const y = 588 + i * 3.2;
    steps.push(<rect key={i} x={140} y={y} width={1340} height={2} fill={i % 2 ? '#E9CFA8' : '#C9A27E'} />);
    steps.push(<rect key={`s${i}`} x={140} y={y + 2} width={1340} height={1.2} fill="#6E4A5A" opacity={0.35} />);
  }
  return <g>{steps}</g>;
}

function Lake({ moving }: { moving: boolean }) {
  const glints = [];
  const r = rng(5);
  for (let i = 0; i < 34; i++) {
    const y = 610 + r() * 26;
    const w = 8 + r() * 36 * (1 - (y - 610) / 40);
    const x = 1010 + (r() - 0.5) * (30 + (y - 606) * 2.6);
    glints.push(<rect key={i} className={i % 3 === 0 ? 'pk-glint' : undefined} x={x - w / 2} y={y} width={w} height={1.4} fill="#FFF3C9" opacity={0.75} style={{ animationDelay: `${(i % 7) * 0.3}s` }} />);
  }
  if (moving) return <g>{glints}</g>;
  return (
    <g>
      <rect x={0} y={607} width={1600} height={38} fill="url(#pk-lake)" />
      <rect x={0} y={607} width={1600} height={1.4} fill="#FFE8C0" opacity={0.6} />
      {/* Reflections of the town, broken by the water. */}
      <rect x={160} y={609} width={1300} height={8} fill="#F4E5CF" opacity={0.12} />
      <path d="M 820 609 L 836 609 L 830 640 Z" fill="#C9333A" opacity={0.25} />
    </g>
  );
}

/** The far fairground on the bank: tents, flags, the wheel, a crowd. `moving` draws only what moves (the wheel and the caravans). */
function Fair({ moving }: { moving: boolean }) {
  const r = rng(23);
  const people = [];
  for (let i = 0; i < 120; i++) {
    const side = r() < 0.5;
    const x = side ? 60 + r() * 600 : 960 + r() * 600;
    const y = 690 + r() * 26;
    const s = 0.6 + (y - 690) / 70;
    const clothes = ['#C8281E', '#F6A21E', '#1F2C5C', '#F3E6CF', '#D6266E', '#1FA6A0', '#6B3A2E', '#F2EAD8'];
    const c = clothes[Math.floor(r() * clothes.length)];
    const turban = r() < 0.5;
    people.push(
      <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(2)})`}>
        <path d="M-4 0 C -5 -10 -4 -16 0 -17 C 4 -16 5 -10 4 0 Z" fill={c} />
        <circle cx={0} cy={-20} r={2.8} fill="#4A2A22" />
        {turban ? <path d="M-3.4 -21.5 C -3 -25 3 -25 3.4 -21.5 Z" fill={clothes[Math.floor(r() * 4)]} /> : <path d="M-3.6 -19 C -4 -25 4 -25 3.6 -19 L 4.6 -12 L -4.6 -12 Z" fill={c} opacity={0.9} />}
      </g>,
    );
  }
  if (moving) {
    return (
      <g>
        {/* The Ferris wheel against the sun. */}
        <g opacity={0.92}>
          <g className="pk-wheel">
            <circle cx={1120} cy={392} r={146} fill="none" stroke="#4A2436" strokeWidth={5} />
            <circle cx={1120} cy={392} r={132} fill="none" stroke="#4A2436" strokeWidth={2} opacity={0.8} />
            {Array.from({ length: 16 }, (_, i) => {
              const a = (i / 16) * Math.PI * 2;
              return <line key={i} x1={1120} y1={392} x2={1120 + Math.cos(a) * 146} y2={392 + Math.sin(a) * 146} stroke="#4A2436" strokeWidth={1.6} />;
            })}
            {Array.from({ length: 16 }, (_, i) => {
              const a = (i / 16) * Math.PI * 2;
              const gx = 1120 + Math.cos(a) * 146;
              const gy = 392 + Math.sin(a) * 146;
              const cols = [RANI, MARIGOLD, TURQUOISE, '#E2572A'];
              return (
                <g key={`g${i}`} className="pk-gondola">
                  <path d={`M${gx.toFixed(1)} ${gy.toFixed(1)} l 0 8`} stroke="#4A2436" strokeWidth={1.4} />
                  <path d={`M${(gx - 9).toFixed(1)} ${(gy + 8).toFixed(1)} h 18 v 10 q -9 6 -18 0 Z`} fill={cols[i % 4]} />
                  <path d={`M${(gx - 10).toFixed(1)} ${(gy + 8).toFixed(1)} q 10 -7 20 0 Z`} fill="#4A2436" />
                </g>
              );
            })}
            <circle cx={1120} cy={392} r={10} fill="#4A2436" />
          </g>
        </g>
        {/* The caravans crossing the far dunes, above the heads of the crowd. */}
        <g className="pk-caravan">
          <g className="pk-walk">
            <Handler x={0} y={652} s={0.62} />
            <Camel x={-34} y={652} s={0.36} rider />
            <Camel x={-94} y={653} s={0.34} />
            <Camel x={-152} y={652} s={0.35} rider tone="#55302A" />
          </g>
        </g>
        <g className="pk-caravan-2">
          <g className="pk-walk" style={{ animationDelay: '-0.4s' }}>
            <Handler x={0} y={656} s={0.68} turban="#D6266E" />
            <Camel x={-38} y={657} s={0.38} />
            <Camel x={-102} y={657} s={0.37} rider />
          </g>
        </g>
      </g>
    );
  }
  return (
    <g>
      {/* The far dunes behind the fair. */}
      <path d="M0 660 C 160 628 330 640 470 650 C 620 662 720 636 860 642 C 1020 650 1140 630 1300 640 C 1430 648 1520 636 1600 642 L 1600 720 L 0 720 Z" fill="url(#pk-dune-far)" />
      <path d="M0 660 C 160 628 330 640 470 650 C 620 662 720 636 860 642 C 1020 650 1140 630 1300 640 C 1430 648 1520 636 1600 642" stroke="#FFE5B0" strokeWidth={1.5} fill="none" opacity={0.55} />
      {/* The Ferris wheel's legs (the wheel itself turns in the moving layer). */}
      <path d="M1120 392 L 1046 640 M 1120 392 L 1194 640 M 1074 560 L 1166 560" stroke="#4A2436" strokeWidth={6} opacity={0.92} />
      {/* Tents. */}
      <Tent x={120} y={694} w={130} h={108} a="#C8281E" b="#F3E2BE" flag={MARIGOLD} />
      <Tent x={290} y={688} w={104} h={88} a="#F6A21E" b="#7A1A2C" flag={RANI} />
      <Tent x={450} y={696} w={120} h={96} a={INDIGO} b="#F3E2BE" flag="#E2572A" />
      <Tent x={1290} y={692} w={118} h={100} a="#D6266E" b="#F6A21E" flag={TURQUOISE} />
      <Tent x={1440} y={698} w={136} h={112} a="#C8281E" b="#F3E2BE" flag={MARIGOLD} />
      <Tent x={1560} y={690} w={98} h={82} a="#1FA6A0" b="#F3E2BE" flag={RANI} />
      {/* Pennant poles. */}
      {[60, 380, 560, 1010, 1230, 1500].map((px, i) => (
        <g key={px}>
          <line x1={px} y1={700} x2={px} y2={612} stroke="#5A3324" strokeWidth={2} />
          <path d={`M${px} 612 l 26 7 l -26 7 Z`} fill={[RANI, MARIGOLD, TURQUOISE][i % 3]} />
        </g>
      ))}
      {people}
    </g>
  );
}

/** Long, low dunes in front, rippled by the wind, with the camels resting at the edge. */
function NearSand() {
  const ripples = [];
  const r = rng(41);
  for (let i = 0; i < 46; i++) {
    const y = 730 + i * 6 + r() * 4;
    const x = r() * 1500;
    const w = 120 + r() * 260;
    const lift = 3 + r() * 6;
    ripples.push(<path key={i} d={`M${x.toFixed(0)} ${y.toFixed(0)} q ${(w / 2).toFixed(0)} ${(-lift).toFixed(1)} ${w.toFixed(0)} 0`} stroke={i % 3 ? '#FFE3B0' : '#A9693B'} strokeWidth={i % 3 ? 1.6 : 1.1} fill="none" opacity={i % 3 ? 0.45 : 0.28} />);
  }
  const petals = [];
  const pr = rng(77);
  for (let i = 0; i < 60; i++) {
    const x = pr() * 1600;
    const y = 860 + pr() * 140;
    petals.push(<ellipse key={i} cx={x.toFixed(0)} cy={y.toFixed(0)} rx={3 + pr() * 3} ry={1.6 + pr() * 1.4} fill={pr() < 0.7 ? MARIGOLD : '#E2572A'} opacity={0.85} transform={`rotate(${(pr() * 180).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})`} />);
  }
  return (
    <g>
      <path d="M0 718 C 220 700 420 712 640 722 C 860 732 1060 706 1280 712 C 1420 716 1520 708 1600 712 L 1600 1000 L 0 1000 Z" fill="url(#pk-sand)" />
      <path d="M0 718 C 220 700 420 712 640 722 C 860 732 1060 706 1280 712 C 1420 716 1520 708 1600 712" stroke="#FFEBC0" strokeWidth={2.4} fill="none" opacity={0.7} />
      <path d="M0 820 C 260 790 520 830 760 812 C 1000 794 1250 830 1600 800 L 1600 1000 L 0 1000 Z" fill="url(#pk-sand-2)" opacity={0.85} />
      <path d="M0 820 C 260 790 520 830 760 812 C 1000 794 1250 830 1600 800" stroke="#FFE0A6" strokeWidth={2} fill="none" opacity={0.55} />
      {ripples}
      {/* Resting camels at the right edge, long shadows to the left. */}
      <ellipse cx={1380} cy={782} rx={150} ry={10} fill="#6B3A22" opacity={0.25} />
      <Camel x={1420} y={782} s={0.95} tone="#5A3227" />
      <Handler x={1500} y={786} s={1.7} turban="#C8281E" />
      <ellipse cx={240} cy={790} rx={120} ry={9} fill="#6B3A22" opacity={0.22} />
      <g transform="translate(220 790) scale(-1 1)">
        <Camel x={0} y={0} s={0.82} tone="#55302A" rider />
      </g>
      {/* Footprints across the sand. */}
      {Array.from({ length: 9 }, (_, i) => {
        const x = 610 + i * 46;
        const y = 948 - i * 9 + (i % 2) * 12;
        return <ellipse key={i} cx={x} cy={y} rx={9} ry={4} fill="#9C5E33" opacity={0.28} transform={`rotate(-12 ${x} ${y})`} />;
      })}
      {petals}
      {/* A brass lota and a basket of marigolds by the rug. */}
      <g transform="translate(640 938)">
        <ellipse cx={0} cy={18} rx={44} ry={7} fill="#5E3218" opacity={0.3} />
        <path d="M-16 -2 C -24 4 -22 16 -12 18 L 12 18 C 22 16 24 4 16 -2 C 10 -6 -10 -6 -16 -2 Z" fill="url(#pk-brass)" />
        <path d="M-7 -5 L -9 -14 L 9 -14 L 7 -5 Z" fill="url(#pk-brass)" />
        <ellipse cx={0} cy={-14} rx={10} ry={2.6} fill="#F9E2A0" />
        <path d="M30 4 C 30 18 62 18 62 4 Z" fill="#8B5A2B" />
        {[[36, 2], [44, -1], [52, 0], [58, 3], [40, 6], [50, 5]].map(([fx, fy], i) => (
          <circle key={i} cx={fx} cy={fy} r={5} fill={i % 2 ? MARIGOLD : '#E2572A'} />
        ))}
      </g>
    </g>
  );
}

/** Dust motes drifting in the low sun. */
function Motes() {
  const r = rng(91);
  return (
    <g>
      {Array.from({ length: 16 }, (_, i) => {
        const x = r() * 1600;
        const y = 380 + r() * 520;
        return <circle key={i} className="pk-mote" cx={x} cy={y} r={1.2 + r() * 2.2} fill="#FFEFC2" style={{ animationDelay: `${(-r() * 9).toFixed(1)}s`, animationDuration: `${(7 + r() * 6).toFixed(1)}s` }} />;
      })}
    </g>
  );
}

function PushkarWorldInner({ shown }: { shown: boolean }) {
  return (
    <div className={shown ? 'pk-world absolute inset-0 pointer-events-none' : 'absolute inset-0 pointer-events-none opacity-0'} aria-hidden="true">
      <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice" width="100%" height="100%" style={{ display: 'block', position: 'absolute', inset: 0, transform: 'translateZ(0)' }}>
        <defs>
          <linearGradient id="pk-sky" x1="0" y1="0" x2="0" y2="1">
            {SKY_STOPS.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
          </linearGradient>
          <radialGradient id="pk-sun-glow" cx="1010" cy="470" r="560" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#FFF4CE" stopOpacity="0.95" />
            <stop offset="0.12" stopColor="#FFD889" stopOpacity="0.6" />
            <stop offset="0.4" stopColor="#FFB067" stopOpacity="0.22" />
            <stop offset="1" stopColor="#FF9A5A" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="pk-sun" cx="0.45" cy="0.42" r="0.6">
            <stop offset="0" stopColor="#FFFDF2" />
            <stop offset="0.6" stopColor="#FFEBB0" />
            <stop offset="1" stopColor="#FFC66E" />
          </radialGradient>
          <linearGradient id="pk-hill" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#5E3E66" />
            <stop offset="0.55" stopColor="#7D4F70" />
            <stop offset="1" stopColor="#B1697A" />
          </linearGradient>
          <linearGradient id="pk-hill-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#A86E8A" />
            <stop offset="1" stopColor="#D88C82" />
          </linearGradient>
          <linearGradient id="pk-lake" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F8B577" />
            <stop offset="0.5" stopColor="#D97C77" />
            <stop offset="1" stopColor="#8C5A84" />
          </linearGradient>
          <linearGradient id="pk-dune-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F6C985" />
            <stop offset="1" stopColor="#E7A465" />
          </linearGradient>
          <linearGradient id="pk-sand" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F7CB86" />
            <stop offset="0.35" stopColor="#E9AE68" />
            <stop offset="1" stopColor="#B9733F" />
          </linearGradient>
          <linearGradient id="pk-sand-2" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#C98349" />
            <stop offset="0.55" stopColor="#E3A35D" />
            <stop offset="1" stopColor="#F0BA72" />
          </linearGradient>
          <linearGradient id="pk-brass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FCE7A8" />
            <stop offset="0.5" stopColor="#D9A84E" />
            <stop offset="1" stopColor="#8E5E22" />
          </linearGradient>
          <linearGradient id="pk-haze" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFD69A" stopOpacity="0" />
            <stop offset="0.5" stopColor="#FFD69A" stopOpacity="0.42" />
            <stop offset="1" stopColor="#FFD69A" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="pk-cloud" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F7B9A6" stopOpacity="0.15" />
            <stop offset="0.7" stopColor="#FFD7A0" stopOpacity="0.8" />
            <stop offset="1" stopColor="#FFE9C2" stopOpacity="0.9" />
          </linearGradient>
          <radialGradient id="pk-vignette" cx="0.5" cy="0.48" r="0.75">
            <stop offset="0.55" stopColor="#1A0B1C" stopOpacity="0" />
            <stop offset="1" stopColor="#1A0B1C" stopOpacity="0.55" />
          </radialGradient>
          <filter id="pk-soft" x="-20%" y="-50%" width="140%" height="200%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>

        {/* Sky, sun, light. */}
        <rect x={0} y={0} width={1600} height={720} fill="url(#pk-sky)" />
        <rect x={0} y={0} width={1600} height={720} fill="url(#pk-sun-glow)" />
        <g opacity={0.09} style={{ mixBlendMode: 'screen' }}>
          {[-62, -40, -18, 6, 28, 52, 74].map(a => {
            const rad = ((a - 90) * Math.PI) / 180;
            const x2 = 1010 + Math.cos(rad) * 900;
            const y2 = 470 + Math.sin(rad) * 900;
            const x3 = 1010 + Math.cos(rad + 0.05) * 900;
            const y3 = 470 + Math.sin(rad + 0.05) * 900;
            return <path key={a} d={`M1010 470 L ${x2.toFixed(0)} ${y2.toFixed(0)} L ${x3.toFixed(0)} ${y3.toFixed(0)} Z`} fill="#FFF6DA" />;
          })}
        </g>
        <g filter="url(#pk-soft)">
          <ellipse cx={300} cy={214} rx={230} ry={16} fill="url(#pk-cloud)" />
          <ellipse cx={520} cy={262} rx={170} ry={11} fill="url(#pk-cloud)" />
          <ellipse cx={1280} cy={196} rx={270} ry={18} fill="url(#pk-cloud)" />
          <ellipse cx={1400} cy={300} rx={190} ry={11} fill="url(#pk-cloud)" />
          <ellipse cx={850} cy={150} rx={210} ry={12} fill="url(#pk-cloud)" opacity={0.7} />
          <ellipse cx={700} cy={330} rx={150} ry={8} fill="url(#pk-cloud)" opacity={0.8} />
        </g>
        <circle cx={1010} cy={470} r={50} fill="url(#pk-sun)" />
        <circle cx={1010} cy={470} r={64} fill="#FFF0C4" opacity={0.25} />

        {/* Pigeons over the lake. */}
        <g stroke="#3C2340" strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.65}>
          {[[690, 250, 1], [720, 236, 0.8], [748, 262, 0.9], [905, 214, 0.7], [930, 226, 0.6], [612, 300, 0.7]].map(([bx, by, s], i) => (
            <path key={i} d={`M${bx - 9 * s} ${by - 3 * s} q ${5 * s} ${-4 * s} ${9 * s} ${3 * s} q ${4 * s} ${-7 * s} ${9 * s} ${-3 * s}`} />
          ))}
        </g>

        {/* Hills: the far range, then Ratnagiri with the Savitri temple. */}
        <path d="M0 560 C 120 520 220 500 330 512 C 420 522 470 490 560 470 C 660 450 720 486 820 496 C 930 506 1010 470 1110 478 C 1230 488 1330 456 1440 470 C 1520 480 1570 470 1600 474 L 1600 600 L 0 600 Z" fill="url(#pk-hill-far)" opacity={0.6} />
        <path d="M260 600 C 330 540 400 470 470 420 C 520 384 560 344 610 320 C 632 308 652 306 672 316 C 712 336 750 384 800 430 C 850 476 900 520 980 560 C 1000 570 1010 590 1010 600 Z" fill="url(#pk-hill)" />
        <path d="M672 316 C 712 336 750 384 800 430 C 850 476 900 520 980 560 L 1010 600 L 820 600 C 800 520 740 420 672 316 Z" fill="#E7887E" opacity={0.28} />
        <path d="M470 420 C 520 384 560 344 610 320" stroke="#F6B08A" strokeWidth={2} fill="none" opacity={0.35} />
        {/* The stair up to the temple. */}
        <path d="M560 596 L 600 560 L 570 530 L 620 494 L 590 462 L 632 428 L 608 396 L 646 366 L 628 340 L 642 322" stroke="#FFE7C7" strokeWidth={2.2} strokeDasharray="3 4" fill="none" opacity={0.55} />
        <g transform="translate(642 316)">
          <rect x={-16} y={-16} width={32} height={16} fill="#FBF3E6" />
          <rect x={-16} y={-16} width={6} height={16} fill="#7C5A78" opacity={0.35} />
          <path d="M-10 -16 C -9 -30 -4 -38 0 -44 C 4 -38 9 -30 10 -16 Z" fill="#FBF3E6" />
          <path d="M-10 -16 C -9 -30 -4 -38 0 -44 L 0 -16 Z" fill="#7C5A78" opacity={0.3} />
          <line x1={0} y1={-44} x2={0} y2={-56} stroke="#5A3324" strokeWidth={1.2} />
          <path d="M0 -56 l 12 3 l -12 3 Z" fill="#E2572A" />
        </g>
        {/* Gayatri hill across the lake. */}
        <path d="M1180 600 C 1250 560 1320 470 1390 446 C 1430 434 1460 446 1500 480 C 1540 514 1580 540 1600 548 L 1600 600 Z" fill="url(#pk-hill)" opacity={0.85} />
        <g transform="translate(1394 444) scale(0.6)">
          <rect x={-16} y={-16} width={32} height={16} fill="#FBF3E6" />
          <path d="M-10 -16 C -9 -30 -4 -38 0 -44 C 4 -38 9 -30 10 -16 Z" fill="#FBF3E6" />
        </g>

        {/* Haze at the foot of the hills, then the town and the lake. */}
        <rect x={0} y={480} width={1600} height={140} fill="url(#pk-haze)" />
        <Town />
        <Ghats />
        <Lake moving={false} />
        <Fair moving={false} />
        <rect x={0} y={600} width={1600} height={130} fill="url(#pk-haze)" opacity={0.75} />
        <NearSand />

        {/* Vignette: the look of a painted card, not a screen. */}
        <rect x={0} y={0} width={1600} height={1000} fill="url(#pk-vignette)" />
      </svg>
      {/* What moves: its own layer, so the painted world under it never has to be repainted. */}
      <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice" width="100%" height="100%" style={{ display: 'block', position: 'absolute', inset: 0, willChange: 'transform' }}>
        {/* Kites. */}
        <Kite x={640} y={140} s={1.05} a={RANI} b={MARIGOLD} cls="pk-kite" />
        <Kite x={985} y={96} s={0.85} a={TURQUOISE} b="#F3E2BE" cls="pk-kite-2" />
        <Kite x={1320} y={130} s={0.9} a="#E2572A" b={INDIGO} cls="pk-kite" />
        <Kite x={280} y={110} s={0.8} a={MARIGOLD} b={RANI} cls="pk-kite-2" />

        <Lake moving />
        <Fair moving />
        <Motes />
        {/* Bunting strung across the fair. */}
        <Bunting from={[-30, 14]} to={[1630, 26]} sag={44} n={44} cls="pk-bunting" seed={2} />

      </svg>
      {/* Warm light over everything. */}
      <div className="absolute inset-0" style={{ background: `radial-gradient(120% 80% at 62% 46%, ${rgba('#FFD18A', 0.16)}, transparent 60%)`, mixBlendMode: 'screen' }} />
      <div className="absolute inset-x-0 bottom-0" style={{ height: '22%', background: `linear-gradient(180deg, transparent, ${rgba('#5A2A1A', 0.28)})` }} />
    </div>
  );
}

const PushkarWorld = React.memo(PushkarWorldInner);
export default PushkarWorld;
