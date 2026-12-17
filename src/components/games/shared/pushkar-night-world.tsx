'use client';

/**
 * PushkarNightWorld — the Pushkar fair on the night of the show, seen from
 * the high rope, behind the camera window of Level 3 ("The Night Show").
 *
 * One SVG, painted back to front: an indigo sky with the Milky Way and the
 * full moon over the holy lake; Ratnagiri hill with the Savitri temple lit at
 * its top and a thread of lamps up its stair; the town with its windows lit
 * and the Brahma temple's spire strung with lights; the ghats lined with
 * diyas; the lake holding the moon's path and the town's reflections; the
 * fairground on the far bank (glowing tents, strings of lights, the Ferris
 * wheel wearing its bulbs); and far below the rope, the show's arena: a ring
 * of torches round lit sand, the crowd looking up, and the two tall bamboo
 * masts of the high rope. Drawn for 1600 × 1000 and anchored at the bottom,
 * like the day world, so a phone held upright sees the moon, the temple and
 * the arena under the player, and a laptop the whole panorama.
 *
 * The painted layer is static. What moves is its own layer and uses CSS
 * transform/opacity only: stars twinkle, the wheel turns, torches flicker,
 * the moon's path glints, far lanterns drift up, embers rise.
 */

import React, { useMemo } from 'react';
import { MARIGOLD, RANI, TURQUOISE } from './pushkar-palette';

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

export const PUSHKAR_NIGHT_WORLD_CSS = `
@keyframes pknw-in { from { opacity: 0; transform: scale(1.05); } to { opacity: 1; transform: scale(1); } }
@keyframes pknw-twinkle { 0%, 100% { opacity: 0.25; } 50% { opacity: 1; } }
@keyframes pknw-spin { to { transform: rotate(360deg); } }
@keyframes pknw-unspin { to { transform: rotate(-360deg); } }
@keyframes pknw-flame { 0%, 100% { transform: scale(1, 1); opacity: 0.95; } 30% { transform: scale(0.9, 1.14); opacity: 1; } 55% { transform: scale(1.06, 0.9); opacity: 0.85; } 80% { transform: scale(0.95, 1.06); } }
@keyframes pknw-glint { 0%, 100% { opacity: 0.25; } 50% { opacity: 0.95; } }
@keyframes pknw-drift { 0% { transform: translate(0, 0); opacity: 0; } 10% { opacity: 1; } 90% { opacity: 0.9; } 100% { transform: translate(40px, -360px); opacity: 0; } }
@keyframes pknw-ember { 0% { transform: translate(0, 0); opacity: 0; } 15% { opacity: 1; } 100% { transform: translate(-18px, -150px); opacity: 0; } }
@keyframes pknw-sway { 0%, 100% { transform: rotate(-1deg); } 50% { transform: rotate(1deg); } }
.pknw-world { animation: pknw-in 1.8s cubic-bezier(.2,.7,.2,1) both; }
.pknw-tw { animation: pknw-twinkle 3.2s ease-in-out infinite; }
.pknw-wheel { transform-box: view-box; transform-origin: 1120px 392px; animation: pknw-spin 90s linear infinite; }
.pknw-gondola { transform-box: fill-box; transform-origin: 50% 0%; animation: pknw-unspin 90s linear infinite; }
.pknw-flame { transform-box: fill-box; transform-origin: 50% 100%; animation: pknw-flame 0.9s ease-in-out infinite; }
.pknw-glint { animation: pknw-glint 2.4s ease-in-out infinite; }
.pknw-drift { animation: pknw-drift 46s linear infinite; }
.pknw-ember { animation: pknw-ember 5s ease-out infinite; }
.pknw-sway { transform-box: view-box; transform-origin: 800px 0px; animation: pknw-sway 9s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .pknw-tw, .pknw-wheel, .pknw-gondola, .pknw-flame, .pknw-glint, .pknw-drift, .pknw-ember, .pknw-sway { animation: none !important; }
}
`;

const WARM = '#FFC46B';
const LIGHTS = ['#FFD27A', '#FF8FB4', '#7FE3DA', '#FFE9B0', '#FFAE5A'];

// ── the sky ────────────────────────────────────────────────────────────────

function Stars() {
  const stars = useMemo(() => {
    const r = rng(7);
    return Array.from({ length: 190 }, () => {
      const y = 500 * Math.pow(r(), 1.35);
      return { x: r() * 1600, y, rad: 0.5 + r() * 1.2, o: 0.35 + r() * 0.65 * (1 - y / 700) };
    });
  }, []);
  return (
    <g>
      {stars.map((s, i) => <circle key={i} cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={s.rad.toFixed(2)} fill="#F4F2FF" opacity={s.o.toFixed(2)} />)}
      {/* A few bright stars with a cross of light. */}
      {[[210, 90], [470, 46], [1240, 70], [1460, 160], [700, 210], [1380, 300]].map(([x, y], i) => (
        <g key={`b${i}`} transform={`translate(${x} ${y})`} opacity={0.9}>
          <path d="M0 -9 L 1 -1 L 9 0 L 1 1 L 0 9 L -1 1 L -9 0 L -1 -1 Z" fill="#F7F4FF" />
          <circle r={1.8} fill="#FFFFFF" />
        </g>
      ))}
    </g>
  );
}

function Moon() {
  return (
    <g>
      <circle cx={930} cy={150} r={300} fill="url(#pknw-moon-halo)" />
      <circle cx={930} cy={150} r={44} fill="url(#pknw-moon)" />
      <ellipse cx={916} cy={138} rx={12} ry={9} fill="#D9C99C" opacity={0.38} />
      <ellipse cx={944} cy={160} rx={9} ry={7} fill="#D9C99C" opacity={0.32} />
      <ellipse cx={922} cy={170} rx={6} ry={4.5} fill="#D9C99C" opacity={0.28} />
      <circle cx={946} cy={132} r={4} fill="#D9C99C" opacity={0.3} />
      <circle cx={930} cy={150} r={44} fill="none" stroke="#FFFBEA" strokeWidth={1.4} opacity={0.6} />
    </g>
  );
}

// ── the hills, the town, the ghats and the lake ────────────────────────────

/** Points along a polyline, every `step` units. */
function along(pts: [number, number][], step: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.floor(len / step));
    for (let k = 0; k < n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  return out;
}

const STAIR: [number, number][] = [[560, 596], [600, 560], [570, 530], [620, 494], [590, 462], [632, 428], [608, 396], [646, 366], [628, 340], [642, 322]];

/** A small temple lit for the night: a pale shrine with a warm doorway and a halo of lamplight. */
function LitShrine({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle cx={0} cy={-20} r={60} fill="url(#pknw-lamp-halo)" />
      <rect x={-16} y={-16} width={32} height={16} fill="#D9CDE6" />
      <rect x={-16} y={-16} width={6} height={16} fill="#5C5A92" opacity={0.5} />
      <path d="M-10 -16 C -9 -30 -4 -38 0 -44 C 4 -38 9 -30 10 -16 Z" fill="#D9CDE6" />
      <path d="M-10 -16 C -9 -30 -4 -38 0 -44 L 0 -16 Z" fill="#5C5A92" opacity={0.45} />
      <path d="M-4 0 L -4 -8 Q 0 -12 4 -8 L 4 0 Z" fill="#FFD27A" />
      {[-12, -6, 0, 6, 12].map(dx => <circle key={dx} cx={dx} cy={-17} r={1.1} fill="#FFE3A0" />)}
      <line x1={0} y1={-44} x2={0} y2={-56} stroke="#1A1236" strokeWidth={1.2} />
      <path d="M0 -56 l 12 3 l -12 3 Z" fill="#E2572A" />
    </g>
  );
}

function Hills() {
  const stair = useMemo(() => along(STAIR, 13), []);
  return (
    <g>
      <path d="M0 560 C 120 520 220 500 330 512 C 420 522 470 490 560 470 C 660 450 720 486 820 496 C 930 506 1010 470 1110 478 C 1230 488 1330 456 1440 470 C 1520 480 1570 470 1600 474 L 1600 600 L 0 600 Z" fill="#1E1D4A" />
      <path d="M0 560 C 120 520 220 500 330 512 C 420 522 470 490 560 470 C 660 450 720 486 820 496 C 930 506 1010 470 1110 478 C 1230 488 1330 456 1440 470 C 1520 480 1570 470 1600 474" stroke="#7276B8" strokeWidth={1.4} fill="none" opacity={0.35} />
      {/* Ratnagiri, its moonlit flank to the right. */}
      <path d="M260 600 C 330 540 400 470 470 420 C 520 384 560 344 610 320 C 632 308 652 306 672 316 C 712 336 750 384 800 430 C 850 476 900 520 980 560 C 1000 570 1010 590 1010 600 Z" fill="url(#pknw-hill)" />
      <path d="M672 316 C 712 336 750 384 800 430 C 850 476 900 520 980 560 L 1010 600 L 820 600 C 800 520 740 420 672 316 Z" fill="#3A3C7E" opacity={0.35} />
      <path d="M610 320 C 632 308 652 306 672 316 C 712 336 750 384 800 430" stroke="#9EA2DA" strokeWidth={1.6} fill="none" opacity={0.45} />
      {/* The thread of lamps up the stair to the Savitri temple. */}
      {stair.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={3.6} fill="#FFB858" opacity={0.18} />
          <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={1.3} fill="#FFE2A0" />
        </g>
      ))}
      <LitShrine x={642} y={316} s={1} />
      {/* Gayatri hill across the lake. */}
      <path d="M1180 600 C 1250 560 1320 470 1390 446 C 1430 434 1460 446 1500 480 C 1540 514 1580 540 1600 548 L 1600 600 Z" fill="url(#pknw-hill)" />
      <path d="M1250 560 C 1320 470 1390 446 1390 446" stroke="#9EA2DA" strokeWidth={1.2} fill="none" opacity={0.3} />
      <LitShrine x={1394} y={444} s={0.6} />
    </g>
  );
}

interface Building { x: number; w: number; h: number; face: string; dome: boolean; rows: number; lit: number[] }

function townOf(): Building[] {
  const r = rng(11);
  const faces = ['#272657', '#2E2C62', '#24244F', '#34306A', '#2B2A5E', '#302B5C'];
  const out: Building[] = [];
  let x = 150;
  while (x < 1480) {
    const w = 22 + r() * 34;
    const mid = Math.abs(x - 800) < 300;
    const h = (mid ? 34 : 24) + r() * (mid ? 58 : 46);
    const rows = h > 60 ? 3 : h > 40 ? 2 : 1;
    const cols = Math.max(1, Math.floor((w - 6) / 13));
    const lit: number[] = [];
    for (let k = 0; k < rows * cols; k++) lit.push(r() < 0.52 ? 1 : 0);
    out.push({ x, w, h, face: faces[Math.floor(r() * faces.length)], dome: r() < 0.22, rows, lit });
    x += w * (0.78 + r() * 0.3);
  }
  return out;
}

function Town() {
  const blds = useMemo(townOf, []);
  const base = 588;
  return (
    <g>
      {blds.map((b, i) => {
        const top = base - b.h;
        const side = Math.min(8, b.w * 0.22);
        const cols = Math.max(1, Math.floor((b.w - 6) / 13));
        const wins = [];
        for (let row = 0; row < b.rows; row++) {
          const wy = top + 10 + row * 18;
          for (let c = 0; c < cols; c++) {
            const wx = b.x + side + 5 + c * 13;
            const on = b.lit[row * cols + c] === 1;
            if (wx + 6 > b.x + b.w) continue;
            wins.push(
              <g key={`${row}-${c}`}>
                {on ? <rect x={wx - 3} y={wy - 3} width={12} height={15} fill={WARM} opacity={0.14} /> : null}
                <path d={`M${wx} ${wy + 9} L ${wx} ${wy + 3} Q ${wx + 3} ${wy - 1} ${wx + 6} ${wy + 3} L ${wx + 6} ${wy + 9} Z`} fill={on ? '#FFCB78' : '#16173A'} opacity={on ? 0.95 : 0.8} />
              </g>,
            );
          }
        }
        return (
          <g key={i}>
            <rect x={b.x} y={top} width={b.w} height={b.h} fill={b.face} />
            <rect x={b.x} y={top} width={side} height={b.h} fill="#120F2E" opacity={0.4} />
            <rect x={b.x - 1} y={top - 3} width={b.w + 2} height={3} fill={b.face} />
            <rect x={b.x - 1} y={top - 3} width={b.w + 2} height={1} fill="#9EA2DA" opacity={0.45} />
            {wins}
            {b.dome ? (
              <g>
                <path d={`M${b.x + b.w * 0.25} ${top - 3} A ${b.w * 0.25} ${b.w * 0.28} 0 0 1 ${b.x + b.w * 0.75} ${top - 3} Z`} fill={b.face} />
                <path d={`M${b.x + b.w * 0.5} ${top - 3 - b.w * 0.28} A ${b.w * 0.25} ${b.w * 0.28} 0 0 1 ${b.x + b.w * 0.75} ${top - 3}`} stroke="#9EA2DA" strokeWidth={1} fill="none" opacity={0.5} />
              </g>
            ) : null}
          </g>
        );
      })}
      {/* The Brahma temple, its spire strung with lights. */}
      <g transform="translate(828 588)">
        <circle cx={0} cy={-70} r={110} fill="url(#pknw-lamp-halo)" opacity={0.7} />
        <rect x={-34} y={-46} width={68} height={46} fill="#3A2C5E" />
        <path d="M-24 -46 C -22 -86 -10 -116 0 -132 C 10 -116 22 -86 24 -46 Z" fill="#5E1E3C" />
        <path d="M0 -132 C 10 -116 22 -86 24 -46 L 0 -46 Z" fill="#8A2C4C" opacity={0.6} />
        {along([[-24, -46], [-22, -80], [-12, -110], [0, -132], [12, -110], [22, -80], [24, -46]], 7).map(([x, y], i) => (
          <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r={1.6} fill={i % 3 === 0 ? '#FFE9B0' : '#FFC46B'} />
        ))}
        {[-60, -76, -92].map(yy => <path key={yy} d={`M${-20 + (yy + 46) * -0.04} ${yy} L ${20 + (yy + 46) * 0.04} ${yy}`} stroke="#FFC46B" strokeWidth={1} opacity={0.55} strokeDasharray="2 3" />)}
        <circle cx={0} cy={-134} r={4} fill="#FFE07A" />
        <line x1={0} y1={-136} x2={0} y2={-162} stroke="#120F2E" strokeWidth={1.6} />
        <path d="M0 -162 l 22 5 l -22 6 Z" fill={MARIGOLD} />
        <path d="M-12 0 L -12 -18 Q 0 -30 12 -18 L 12 0 Z" fill="#FFD27A" />
        <path d="M-12 0 L -12 -18 Q 0 -30 12 -18 L 12 0 Z" fill="none" stroke="#FFF1C8" strokeWidth={1} />
      </g>
      {/* Two pale temple spires on the ghats, outlined with lamps. */}
      {[[520, 588, 0.8], [1190, 588, 0.7]].map(([tx, ty, s]) => (
        <g key={tx} transform={`translate(${tx} ${ty}) scale(${s})`}>
          <rect x={-22} y={-34} width={44} height={34} fill="#B8B4D8" />
          <path d="M-16 -34 C -14 -64 -6 -84 0 -96 C 6 -84 14 -64 16 -34 Z" fill="#B8B4D8" />
          <path d="M-16 -34 C -14 -64 -6 -84 0 -96 L 0 -34 Z" fill="#4C4A84" opacity={0.5} />
          {along([[-16, -34], [-12, -66], [0, -96], [12, -66], [16, -34]], 8).map(([x, y], i) => <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r={1.5} fill="#FFD27A" />)}
          <path d="M-6 0 L -6 -12 Q 0 -18 6 -12 L 6 0 Z" fill="#FFD27A" />
        </g>
      ))}
    </g>
  );
}

function Ghats() {
  const r = rng(19);
  const items = [];
  for (let i = 0; i < 6; i++) {
    const y = 588 + i * 3.2;
    items.push(<rect key={i} x={140} y={y} width={1340} height={2} fill={i % 2 ? '#3D3466' : '#2C2654'} />);
  }
  // Diyas along the steps.
  for (let row = 0; row < 3; row++) {
    const y = 589.5 + row * 6.4;
    for (let x = 150 + row * 4; x < 1475; x += 9 + r() * 7) {
      if (r() < 0.2) continue;
      items.push(<circle key={`d${row}-${x.toFixed(0)}`} cx={x.toFixed(1)} cy={y} r={0.95} fill={r() < 0.8 ? '#FFC46B' : '#FFE9B0'} />);
    }
  }
  return <g>{items}</g>;
}

function Lake() {
  const r = rng(5);
  const blds = useMemo(townOf, []);
  const refl = [];
  // The town's lit windows, broken by the water.
  for (const b of blds) {
    if (!b.lit.some(v => v)) continue;
    const x = b.x + b.w * (0.3 + r() * 0.4);
    refl.push(<rect key={`w${b.x}`} x={x.toFixed(1)} y={610} width={1.6 + r() * 2} height={10 + r() * 22} fill="#FFB45A" opacity={0.22 + r() * 0.18} />);
  }
  return (
    <g>
      <rect x={0} y={607} width={1600} height={44} fill="url(#pknw-lake)" />
      <rect x={0} y={607} width={1600} height={1.2} fill="#8E92D0" opacity={0.5} />
      {refl}
      {/* The temple spire's reflection, and the moon's path. */}
      <path d="M 822 609 L 834 609 L 828 646 Z" fill="#FFC46B" opacity={0.18} />
      <rect x={918} y={609} width={24} height={40} fill="url(#pknw-moonpath)" />
    </g>
  );
}

// ── the fairground on the far bank ─────────────────────────────────────────

/** A festival tent lit from inside, base at (x, y). */
function GlowTent({ x, y, w, h, a, b }: { x: number; y: number; w: number; h: number; a: string; b: string }) {
  const n = 6;
  const stripes = [];
  for (let i = 0; i < n; i++) {
    const x0 = x - w / 2 + (w / n) * i;
    const x1 = x0 + w / n;
    stripes.push(<path key={i} d={`M${x} ${y - h} L ${x0} ${y - h * 0.32} L ${x1} ${y - h * 0.32} Z`} fill={i % 2 ? a : b} />);
  }
  return (
    <g>
      <ellipse cx={x} cy={y - h * 0.3} rx={w * 0.9} ry={h * 0.7} fill="url(#pknw-lamp-halo)" opacity={0.6} />
      <rect x={x - w / 2 + 3} y={y - h * 0.32} width={w - 6} height={h * 0.32} fill="#5A2C30" />
      <rect x={x - w * 0.14} y={y - h * 0.3} width={w * 0.28} height={h * 0.3} fill="#FFD48A" />
      <rect x={x - w * 0.14} y={y - h * 0.3} width={w * 0.28} height={h * 0.3} fill="url(#pknw-door)" />
      {stripes}
      <path d={`M${x} ${y - h} L ${x - w / 2} ${y - h * 0.32} L ${x + w / 2} ${y - h * 0.32} Z`} fill="url(#pknw-tent-glow)" />
      {along([[x - w / 2, y - h * 0.32], [x, y - h], [x + w / 2, y - h * 0.32]], 9).map(([lx, ly], i) => <circle key={i} cx={lx.toFixed(1)} cy={ly.toFixed(1)} r={1.3} fill={LIGHTS[i % LIGHTS.length]} />)}
      <line x1={x} y1={y - h} x2={x} y2={y - h - 16} stroke="#120F2E" strokeWidth={2} />
    </g>
  );
}

/** A string of fairy lights between two points, sagging. */
function LightString({ from, to, sag, step = 11, seed }: { from: [number, number]; to: [number, number]; sag: number; step?: number; seed: number }) {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const n = Math.max(2, Math.floor(len / step));
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + 4 * sag * t * (1 - t)]);
  }
  return (
    <g>
      <path d={pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')} stroke="#0D0B24" strokeWidth={1} fill="none" opacity={0.8} />
      {pts.map((p, i) => (
        <g key={i}>
          <circle cx={p[0].toFixed(1)} cy={p[1].toFixed(1)} r={3.4} fill={LIGHTS[(i + seed) % LIGHTS.length]} opacity={0.16} />
          <circle cx={p[0].toFixed(1)} cy={p[1].toFixed(1)} r={1.4} fill={LIGHTS[(i + seed) % LIGHTS.length]} />
        </g>
      ))}
    </g>
  );
}

function Fair() {
  const people = useMemo(() => {
    const r = rng(23);
    return Array.from({ length: 110 }, (_, i) => {
      const side = r() < 0.5;
      const x = side ? 60 + r() * 600 : 960 + r() * 600;
      const y = 690 + r() * 24;
      return { i, x, y, s: 0.6 + (y - 690) / 70, lamp: r() < 0.16 };
    });
  }, []);
  return (
    <g>
      <path d="M0 660 C 160 628 330 640 470 650 C 620 662 720 636 860 642 C 1020 650 1140 630 1300 640 C 1430 648 1520 636 1600 642 L 1600 724 L 0 724 Z" fill="url(#pknw-dune-far)" />
      <path d="M0 660 C 160 628 330 640 470 650 C 620 662 720 636 860 642 C 1020 650 1140 630 1300 640 C 1430 648 1520 636 1600 642" stroke="#6C5C9A" strokeWidth={1.2} fill="none" opacity={0.5} />
      {/* The Ferris wheel's legs (the wheel turns in the moving layer). */}
      <path d="M1120 392 L 1046 640 M 1120 392 L 1194 640 M 1074 560 L 1166 560" stroke="#120F2E" strokeWidth={6} />
      <GlowTent x={120} y={694} w={130} h={108} a="#B8323A" b="#E9C99A" />
      <GlowTent x={290} y={688} w={104} h={88} a="#D88A2A" b="#6E1C34" />
      <GlowTent x={450} y={696} w={120} h={96} a="#2E3C80" b="#E9C99A" />
      <GlowTent x={1290} y={692} w={118} h={100} a="#C42C6A" b="#D88A2A" />
      <GlowTent x={1440} y={698} w={136} h={112} a="#B8323A" b="#E9C99A" />
      <GlowTent x={1560} y={690} w={98} h={82} a="#1C8C88" b="#E9C99A" />
      <LightString from={[40, 610]} to={[380, 616]} sag={22} seed={0} />
      <LightString from={[380, 616]} to={[640, 606]} sag={18} seed={2} />
      <LightString from={[980, 604]} to={[1240, 612]} sag={20} seed={1} />
      <LightString from={[1240, 612]} to={[1580, 606]} sag={24} seed={3} />
      {[40, 380, 640, 980, 1240, 1580].map(px => <line key={px} x1={px} y1={704} x2={px} y2={600} stroke="#120F2E" strokeWidth={2} />)}
      {people.map(p => (
        <g key={p.i} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${p.s.toFixed(2)})`}>
          <path d="M-4 0 C -5 -10 -4 -16 0 -17 C 4 -16 5 -10 4 0 Z" fill="#17122E" />
          <circle cx={0} cy={-20} r={2.8} fill="#1C1534" />
          <path d="M4 -16 C 5 -12 5 -6 4 0" stroke="#FFB45A" strokeWidth={0.8} fill="none" opacity={0.55} />
          {p.lamp ? <circle cx={5} cy={-9} r={1.6} fill="#FFD27A" /> : null}
        </g>
      ))}
    </g>
  );
}

// ── far below the rope: the arena ──────────────────────────────────────────

const ARENA = { cx: 800, cy: 902, rx: 560, ry: 92 };

/** Points on the arena's rim, by angle (radians; 0 to the right, π/2 towards the viewer). */
function rim(a: number, grow = 1): [number, number] {
  return [ARENA.cx + Math.cos(a) * ARENA.rx * grow, ARENA.cy + Math.sin(a) * ARENA.ry * grow];
}

/** The torch angles round the arena (the far half, and the sides). */
export const TORCH_ANGLES: readonly number[] = Object.freeze(
  Array.from({ length: 13 }, (_, i) => Math.PI * (0.94 + (i / 12) * 1.12)),
);

function Arena() {
  const crowd = useMemo(() => {
    const r = rng(61);
    return Array.from({ length: 230 }, (_, i) => {
      const a = Math.PI * (0.9 + r() * 1.2);
      const grow = 1.06 + r() * 0.2;
      const [x, y] = rim(a, grow);
      const s = 0.55 + ((y - (ARENA.cy - ARENA.ry * 1.3)) / (ARENA.ry * 2.6)) * 0.9;
      return { i, x, y, s, c: ['#3A1E36', '#2C1A3C', '#4A2234', '#33203F'][Math.floor(r() * 4)], lamp: r() < 0.12, turban: r() < 0.4 ? ['#9A2A2E', '#B46A1A', '#7A1E4E'][Math.floor(r() * 3)] : null };
    }).sort((p, q) => p.y - q.y);
  }, []);
  return (
    <g>
      {/* The ground far below, dark, and the lit sand of the arena. */}
      <path d="M0 724 C 300 716 560 722 800 720 C 1060 718 1320 714 1600 722 L 1600 1000 L 0 1000 Z" fill="url(#pknw-ground)" />
      <ellipse cx={ARENA.cx} cy={ARENA.cy} rx={ARENA.rx * 1.5} ry={ARENA.ry * 2} fill="url(#pknw-arena-glow)" />
      <ellipse cx={ARENA.cx} cy={ARENA.cy} rx={ARENA.rx} ry={ARENA.ry} fill="url(#pknw-arena)" />
      <ellipse cx={ARENA.cx} cy={ARENA.cy} rx={ARENA.rx} ry={ARENA.ry} fill="none" stroke="#6E3E26" strokeWidth={7} />
      <ellipse cx={ARENA.cx} cy={ARENA.cy - 2} rx={ARENA.rx} ry={ARENA.ry} fill="none" stroke="#E9A55A" strokeWidth={1.2} opacity={0.45} />
      {/* Rings raked in the sand. */}
      {[0.35, 0.6, 0.82].map(k => <ellipse key={k} cx={ARENA.cx} cy={ARENA.cy} rx={ARENA.rx * k} ry={ARENA.ry * k} fill="none" stroke="#FFD7A0" strokeWidth={1} opacity={0.12} />)}
      {/* The crowd round the rim, looking up at the rope. */}
      {crowd.map(p => (
        <g key={p.i} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${p.s.toFixed(2)})`}>
          <path d="M-5 0 C -6 -11 -5 -18 0 -19 C 5 -18 6 -11 5 0 Z" fill={p.c} />
          <path d="M-4 -14 C -2 -18 2 -18 4 -14" stroke="#FFB45A" strokeWidth={0.9} fill="none" opacity={0.6} />
          <circle cx={0} cy={-22.5} r={3.1} fill="#2A1A2A" />
          <path d="M-2.6 -24.5 C -1 -26.5 1.5 -26.5 2.8 -24" stroke="#FFB45A" strokeWidth={0.7} fill="none" opacity={0.7} />
          {p.turban ? <path d="M-3.4 -24 C -3 -28 3 -28 3.4 -24 Z" fill={p.turban} /> : null}
          {p.lamp ? (
            <g>
              <circle cx={6} cy={-12} r={4} fill="#FFC46B" opacity={0.25} />
              <circle cx={6} cy={-12} r={1.6} fill="#FFE2A0" />
            </g>
          ) : null}
        </g>
      ))}
      {/* Torch poles and their pools of light (the flames move in the moving layer). */}
      {TORCH_ANGLES.map((a, i) => {
        const [x, y] = rim(a, 1.02);
        const s = 0.7 + ((y - ARENA.cy + ARENA.ry) / (ARENA.ry * 2)) * 0.6;
        return (
          <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(2)})`}>
            <circle cx={0} cy={-34} r={40} fill="url(#pknw-torch-halo)" />
            <path d="M-1.6 0 L -1 -30 L 1 -30 L 1.6 0 Z" fill="#2A160E" />
            <path d="M-4 -30 L 4 -30 L 3 -34 L -3 -34 Z" fill="#5A3020" />
          </g>
        );
      })}
    </g>
  );
}

/** One of the two tall bamboo masts of the high rope, foot at (x, 980), with its lights. */
function Mast({ x, lean }: { x: number; lean: number }) {
  const top: [number, number] = [x + lean, 540];
  return (
    <g>
      {/* guy ropes */}
      <path d={`M${top[0]} ${top[1]} L ${x - 120} 990 M ${top[0]} ${top[1]} L ${x + 120} 990`} stroke="#0D0A20" strokeWidth={1.4} opacity={0.8} />
      <path d={`M${x - 8} 1000 L ${top[0] - 3} ${top[1]} L ${top[0] + 3} ${top[1]} L ${x + 8} 1000 Z`} fill="url(#pknw-mast)" />
      {[640, 740, 840, 930].map(y => {
        const t = (1000 - y) / (1000 - top[1]);
        const mx = x + lean * t;
        return <rect key={y} x={mx - 7} y={y} width={14} height={3} rx={1.5} fill="#3A2A1A" />;
      })}
      <LightString from={top} to={[x - (lean > 0 ? -200 : 200), 860]} sag={30} step={14} seed={x % 5} />
      <circle cx={top[0]} cy={top[1]} r={34} fill="url(#pknw-lamp-halo)" />
      <circle cx={top[0]} cy={top[1]} r={3} fill="#FFE2A0" />
      <line x1={top[0]} y1={top[1]} x2={top[0]} y2={top[1] - 30} stroke="#0D0A20" strokeWidth={2} />
      <path d={`M${top[0]} ${top[1] - 30} l 26 6 l -26 7 Z`} fill={RANI} />
    </g>
  );
}

// ── the moving layer ───────────────────────────────────────────────────────

function Moving() {
  const tw = useMemo(() => {
    const r = rng(29);
    return Array.from({ length: 28 }, () => ({ x: r() * 1600, y: 20 + r() * 400, rad: 0.9 + r() * 1.1, d: -r() * 3.2, dur: 2.4 + r() * 2.6 }));
  }, []);
  const glints = useMemo(() => {
    const r = rng(37);
    return Array.from({ length: 16 }, () => {
      const y = 611 + r() * 36;
      return { x: 930 + (r() - 0.5) * (8 + (y - 609) * 1.3), y, w: 6 + r() * 16, d: -r() * 2.4 };
    });
  }, []);
  const drifts = useMemo(() => {
    const r = rng(53);
    return Array.from({ length: 8 }, () => ({ x: 100 + r() * 1400, y: 520 + r() * 120, d: -r() * 46, s: 0.6 + r() * 0.7 }));
  }, []);
  const embers = useMemo(() => {
    const r = rng(71);
    return Array.from({ length: 16 }, () => {
      const a = TORCH_ANGLES[Math.floor(r() * TORCH_ANGLES.length)];
      const [x, y] = rim(a, 1.02);
      return { x: x + (r() - 0.5) * 10, y: y - 38, d: -r() * 5 };
    });
  }, []);
  return (
    <g>
      {tw.map((s, i) => (
        <circle key={i} className="pknw-tw" cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={s.rad.toFixed(2)} fill="#FFFFFF" style={{ animationDelay: `${s.d.toFixed(2)}s`, animationDuration: `${s.dur.toFixed(2)}s` }} />
      ))}
      {/* Lanterns already released, far off, drifting up. */}
      {drifts.map((l, i) => (
        <g key={i} className="pknw-drift" style={{ animationDelay: `${l.d.toFixed(1)}s` }}>
          <g transform={`translate(${l.x.toFixed(0)} ${l.y.toFixed(0)}) scale(${l.s.toFixed(2)})`}>
            <circle r={9} fill="#FFB858" opacity={0.25} />
            <path d="M-3.5 -5 L 3.5 -5 L 2.6 4 L -2.6 4 Z" fill="#FFD27A" />
          </g>
        </g>
      ))}
      {/* The Ferris wheel, wearing its bulbs. */}
      <g className="pknw-wheel">
        <circle cx={1120} cy={392} r={146} fill="none" stroke="#2A1E4A" strokeWidth={5} />
        <circle cx={1120} cy={392} r={132} fill="none" stroke="#2A1E4A" strokeWidth={2} />
        {Array.from({ length: 16 }, (_, i) => {
          const a = (i / 16) * Math.PI * 2;
          return <line key={i} x1={1120} y1={392} x2={1120 + Math.cos(a) * 146} y2={392 + Math.sin(a) * 146} stroke="#FF8FB4" strokeWidth={1.2} opacity={0.55} />;
        })}
        {Array.from({ length: 48 }, (_, i) => {
          const a = (i / 48) * Math.PI * 2;
          return <circle key={`b${i}`} cx={(1120 + Math.cos(a) * 146).toFixed(1)} cy={(392 + Math.sin(a) * 146).toFixed(1)} r={2.2} fill={LIGHTS[i % LIGHTS.length]} />;
        })}
        {Array.from({ length: 16 }, (_, i) => {
          const a = (i / 16) * Math.PI * 2;
          const gx = 1120 + Math.cos(a) * 146;
          const gy = 392 + Math.sin(a) * 146;
          const cols = [RANI, MARIGOLD, TURQUOISE, '#E2572A'];
          return (
            <g key={`g${i}`} className="pknw-gondola">
              <path d={`M${gx.toFixed(1)} ${gy.toFixed(1)} l 0 8`} stroke="#2A1E4A" strokeWidth={1.4} />
              <path d={`M${(gx - 9).toFixed(1)} ${(gy + 8).toFixed(1)} h 18 v 10 q -9 6 -18 0 Z`} fill={cols[i % 4]} />
              <rect x={(gx - 6).toFixed(1)} y={(gy + 10).toFixed(1)} width={12} height={4} fill="#FFE2A0" opacity={0.85} />
            </g>
          );
        })}
        <circle cx={1120} cy={392} r={10} fill="#2A1E4A" />
        <circle cx={1120} cy={392} r={4} fill="#FFE2A0" />
      </g>
      {/* The moon's path on the lake. */}
      {glints.map((g, i) => (
        <rect key={i} className="pknw-glint" x={(g.x - g.w / 2).toFixed(1)} y={g.y.toFixed(1)} width={g.w.toFixed(1)} height={1.3} fill="#EEF0FF" style={{ animationDelay: `${g.d.toFixed(2)}s` }} />
      ))}
      {/* The torches' flames round the arena. */}
      {TORCH_ANGLES.map((a, i) => {
        const [x, y] = rim(a, 1.02);
        const s = 0.7 + ((y - ARENA.cy + ARENA.ry) / (ARENA.ry * 2)) * 0.6;
        return (
          <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(2)})`}>
            <path className="pknw-flame" d="M0 -50 C 6 -44 7 -38 4 -34 C 2 -32 -2 -32 -4 -34 C -7 -38 -5 -45 0 -50 Z" fill="#FF9A3C" style={{ animationDelay: `${(-i * 0.13).toFixed(2)}s` }} />
            <path className="pknw-flame" d="M0 -45 C 3 -41 4 -38 2 -35 C 1 -34 -1 -34 -2 -35 C -4 -38 -3 -42 0 -45 Z" fill="#FFF0B0" style={{ animationDelay: `${(-i * 0.17).toFixed(2)}s` }} />
          </g>
        );
      })}
      {embers.map((e, i) => (
        <circle key={i} className="pknw-ember" cx={e.x.toFixed(1)} cy={e.y.toFixed(1)} r={1.3} fill="#FFC46B" style={{ animationDelay: `${e.d.toFixed(2)}s` }} />
      ))}
    </g>
  );
}

function PushkarNightWorldInner({ shown }: { shown: boolean }) {
  return (
    <div className={shown ? 'pknw-world absolute inset-0 pointer-events-none' : 'absolute inset-0 pointer-events-none opacity-0'} aria-hidden="true">
      <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice" width="100%" height="100%" style={{ display: 'block', position: 'absolute', inset: 0, transform: 'translateZ(0)' }}>
        <defs>
          <linearGradient id="pknw-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#04061C" />
            <stop offset="0.32" stopColor="#0B1140" />
            <stop offset="0.6" stopColor="#1C2160" />
            <stop offset="0.8" stopColor="#3A2C68" />
            <stop offset="0.93" stopColor="#6A3A68" />
            <stop offset="1" stopColor="#9C4E68" />
          </linearGradient>
          <radialGradient id="pknw-moon-halo" cx="930" cy="150" r="300" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#E8ECFF" stopOpacity="0.42" />
            <stop offset="0.16" stopColor="#B9C2F2" stopOpacity="0.2" />
            <stop offset="0.5" stopColor="#7C86D0" stopOpacity="0.07" />
            <stop offset="1" stopColor="#5C64B0" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="pknw-moon" cx="0.42" cy="0.38" r="0.65">
            <stop offset="0" stopColor="#FFFEF6" />
            <stop offset="0.7" stopColor="#F6ECCB" />
            <stop offset="1" stopColor="#E3D3A6" />
          </radialGradient>
          <linearGradient id="pknw-hill" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#121035" />
            <stop offset="0.6" stopColor="#1A1A48" />
            <stop offset="1" stopColor="#272A66" />
          </linearGradient>
          <radialGradient id="pknw-lamp-halo" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#FFC46B" stopOpacity="0.45" />
            <stop offset="0.5" stopColor="#FF9A4A" stopOpacity="0.14" />
            <stop offset="1" stopColor="#FF8A3A" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="pknw-lake" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1B2058" />
            <stop offset="1" stopColor="#0C0F33" />
          </linearGradient>
          <linearGradient id="pknw-moonpath" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#E8ECFF" stopOpacity="0.35" />
            <stop offset="1" stopColor="#E8ECFF" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="pknw-dune-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3A2A50" />
            <stop offset="1" stopColor="#24183A" />
          </linearGradient>
          <linearGradient id="pknw-tent-glow" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#FFD08A" stopOpacity="0.35" />
            <stop offset="1" stopColor="#FFD08A" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="pknw-door" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFF2C8" stopOpacity="0.6" />
            <stop offset="1" stopColor="#E28A3A" stopOpacity="0.4" />
          </linearGradient>
          <linearGradient id="pknw-ground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#24183A" />
            <stop offset="0.4" stopColor="#1E1230" />
            <stop offset="1" stopColor="#120A1E" />
          </linearGradient>
          <radialGradient id="pknw-arena" cx="0.5" cy="0.45" r="0.6">
            <stop offset="0" stopColor="#B36A38" />
            <stop offset="0.55" stopColor="#7E4430" />
            <stop offset="1" stopColor="#4A2A2E" />
          </radialGradient>
          <radialGradient id="pknw-arena-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#FF9A4A" stopOpacity="0.32" />
            <stop offset="0.6" stopColor="#C2542E" stopOpacity="0.1" />
            <stop offset="1" stopColor="#8A2E2E" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="pknw-torch-halo" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#FFB458" stopOpacity="0.55" />
            <stop offset="0.45" stopColor="#FF8A3A" stopOpacity="0.16" />
            <stop offset="1" stopColor="#FF7A2A" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="pknw-mast" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#2A1C10" />
            <stop offset="0.55" stopColor="#6E5230" />
            <stop offset="1" stopColor="#2A1C10" />
          </linearGradient>
          <radialGradient id="pknw-vignette" cx="0.5" cy="0.5" r="0.75">
            <stop offset="0.5" stopColor="#03041A" stopOpacity="0" />
            <stop offset="1" stopColor="#03041A" stopOpacity="0.7" />
          </radialGradient>
          <filter id="pknw-soft" x="-30%" y="-80%" width="160%" height="260%">
            <feGaussianBlur stdDeviation="22" />
          </filter>
          <filter id="pknw-soft-s" x="-20%" y="-60%" width="140%" height="220%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>

        {/* The sky: the Milky Way, the stars, the moon and a few moonlit clouds. */}
        <rect x={0} y={0} width={1600} height={620} fill="url(#pknw-sky)" />
        <g filter="url(#pknw-soft)" opacity={0.5}>
          <ellipse cx={760} cy={190} rx={720} ry={60} fill="#B8BEF0" opacity={0.18} transform="rotate(-13 760 190)" />
          <ellipse cx={640} cy={210} rx={300} ry={30} fill="#E6D8F2" opacity={0.16} transform="rotate(-13 760 190)" />
        </g>
        <Stars />
        <Moon />
        <g filter="url(#pknw-soft-s)" opacity={0.6}>
          <ellipse cx={890} cy={192} rx={150} ry={7} fill="#8E93C8" opacity={0.6} />
          <ellipse cx={300} cy={280} rx={210} ry={12} fill="#2E3270" />
          <ellipse cx={1310} cy={250} rx={240} ry={14} fill="#2E3270" />
          <ellipse cx={1310} cy={242} rx={200} ry={4} fill="#8E93C8" opacity={0.5} />
          <ellipse cx={560} cy={330} rx={150} ry={8} fill="#2E3270" />
        </g>
        {/* The glow of the fair on the horizon. */}
        <ellipse cx={800} cy={600} rx={900} ry={120} fill="url(#pknw-lamp-halo)" opacity={0.5} />

        <Hills />
        <Town />
        <Ghats />
        <Lake />
        <Fair />
        <Arena />
        <Mast x={300} lean={14} />
        <Mast x={1300} lean={-14} />

        {/* Vignette: the look of a painted card at night. */}
        <rect x={0} y={0} width={1600} height={1000} fill="url(#pknw-vignette)" />
      </svg>
      {/* What moves: its own layer, so the painted night under it never has to be repainted. */}
      <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice" width="100%" height="100%" style={{ display: 'block', position: 'absolute', inset: 0, willChange: 'transform' }}>
        <Moving />
      </svg>
      {/* Moonlight from above, the fair's warmth from below. */}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(90% 60% at 58% 12%, rgba(170, 182, 255, 0.10), transparent 60%)', mixBlendMode: 'screen' }} />
      <div className="absolute inset-x-0 bottom-0" style={{ height: '30%', background: 'linear-gradient(180deg, transparent, rgba(8, 4, 20, 0.35))' }} />
    </div>
  );
}

const PushkarNightWorld = React.memo(PushkarNightWorldInner);
export default PushkarNightWorld;
