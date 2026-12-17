'use client';

/**
 * akhada-wall.tsx — the old mud wall of the akhada, where new wrestlers start
 * (Build Spec B5, Level 1: "New wrestlers start at the old mud wall").
 *
 * The player stands side-on to the phone with their hands on a real wall.
 * Seen from the side, that wall runs from the player's hands towards the
 * camera, so in the picture it fills the screen from the hands out to the
 * edge, in perspective: lines along it run to the camera's centre (the
 * vanishing point of everything parallel to the camera's view). This paints
 * the akhada's wall exactly there, over the real one: mud plaster in courses
 * that converge as they should, lime wash flaking off, cracks, the red-earth
 * palm prints of the wrestlers before you, a plinth where it meets the pit.
 * Its far edge, at the hands, melts into the camera picture so the hands sit
 * on it.
 */

import React, { useMemo } from 'react';
import {
  EARTH, EARTH_DEEP, EARTH_LIGHT, LIME, LIME_SHADE, MAROON, MUD, MUD_DARK, MUD_DEEP, SAFFRON, rgba,
} from './akhada-palette';

export interface WallGeometry {
  W: number;
  H: number;
  /** The wall's face at the player's hands, px across. */
  wallX: number;
  /** +1: the wall runs out to the right edge; -1: to the left. */
  front: 1 | -1;
  /** The camera's eye level and centre, px: the vanishing point. */
  horizonY: number;
  vanishX: number;
  /** The foot line at the player, px. */
  groundY: number;
  /** The wall's top at the player, px (may be above the screen). */
  topY: number;
}

/** How much nearer (bigger) the wall is at screen x than at the hands. */
export function wallScale(g: WallGeometry, x: number): number {
  const d0 = g.wallX - g.vanishX;
  if (Math.abs(d0) < 1) return 1;
  return Math.max(1, (x - g.vanishX) / d0);
}

/** A point on the wall: `y` as it would be at the player's distance, moved to screen x. */
export function onWall(g: WallGeometry, x: number, y: number): { x: number; y: number } {
  const k = wallScale(g, x);
  return { x, y: g.horizonY + (y - g.horizonY) * k };
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** The painted wall, as one SVG over the camera picture. */
export function AkhadaWall(g: WallGeometry) {
  const { W, H, wallX, front, groundY, topY } = g;
  const art = useMemo(() => {
    const edge = front > 0 ? W : 0;
    const x0 = wallX + front * 2;
    // The face's outline: top and bottom lines run to the vanishing point.
    const tl = onWall(g, x0, topY);
    const bl = onWall(g, x0, groundY);
    const tr = onWall(g, edge, topY);
    const br = onWall(g, edge, groundY);
    const face = `M${tl.x} ${tl.y} L ${tr.x} ${tr.y} L ${br.x} ${br.y} L ${bl.x} ${bl.y} Z`;
    const span = Math.abs(edge - x0);
    const r = rng(41);
    // Courses of mud plaster, every ~22 px at the player's distance.
    const courses: string[] = [];
    const step = Math.max(14, (groundY - topY) / 16);
    for (let y = topY + step; y < groundY - 4; y += step) {
      const a = onWall(g, x0, y + (r() - 0.5) * 3);
      const b = onWall(g, edge, y + (r() - 0.5) * 3);
      courses.push(`M${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
    }
    // Vertical joints between the mud blocks, staggered by course.
    const joints: string[] = [];
    let row = 0;
    for (let y = topY; y < groundY - step; y += step, row++) {
      for (let u = (row % 2) * 0.06; u < 1; u += 0.12) {
        const x = x0 + front * span * (u * u * 0.9 + u * 0.1);
        const p = onWall(g, x, y);
        const q = onWall(g, x, y + step);
        joints.push(`M${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${q.x.toFixed(1)} ${q.y.toFixed(1)}`);
      }
    }
    // Lime wash, flaking: patches across the upper wall.
    const patches = Array.from({ length: 90 }, (_, i) => {
      const u = 0.04 + r() * 0.95;
      const x = x0 + front * span * u;
      const y = topY + (groundY - topY) * (0.02 + r() * 0.8);
      const p = onWall(g, x, y);
      const k = wallScale(g, x);
      const big = i < 10;
      return {
        x: p.x, y: p.y, rx: (big ? 20 + r() * 26 : 3 + r() * 9) * k * 0.55, ry: (big ? 14 + r() * 18 : 2 + r() * 6) * k,
        a: (r() - 0.5) * 30, o: big ? 0.1 + r() * 0.08 : 0.12 + r() * 0.22, light: r() < 0.6,
      };
    });
    // Rain streaks running down from the coping.
    const streaks = Array.from({ length: 16 }, () => {
      const x = x0 + front * span * (0.05 + r() * 0.92);
      const a = onWall(g, x, topY);
      const b = onWall(g, x, topY + (groundY - topY) * (0.2 + r() * 0.45));
      return { d: `M${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`, w: (2 + r() * 6) * wallScale(g, x), o: 0.06 + r() * 0.1 };
    });
    // Cracks.
    const cracks = Array.from({ length: 5 }, () => {
      let x = x0 + front * span * (0.15 + r() * 0.8);
      let y = topY + (groundY - topY) * (0.1 + r() * 0.6);
      const pts: string[] = [];
      for (let i = 0; i < 6; i++) {
        const p = onWall(g, x, y);
        pts.push(`${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
        x += front * (r() * 10 - 2);
        y += 8 + r() * 14;
      }
      return pts.join(' ');
    });
    // Old red-earth palm prints of the wrestlers before, at shoulder height.
    const prints = Array.from({ length: 6 }, (_, i) => {
      const u = 0.18 + i * 0.13 + r() * 0.05;
      const x = x0 + front * span * u;
      const y = topY + (groundY - topY) * (0.24 + r() * 0.12);
      const p = onWall(g, x, y);
      return { x: p.x, y: p.y, k: wallScale(g, x), a: (r() - 0.5) * 30, o: 0.25 + r() * 0.35 };
    });
    // The plinth where the wall meets the pit.
    const pt0 = onWall(g, x0, groundY - step * 0.9);
    const pt1 = onWall(g, edge, groundY - step * 0.9);
    const plinth = `M${pt0.x} ${pt0.y} L ${pt1.x} ${pt1.y} L ${br.x} ${br.y} L ${bl.x} ${bl.y} Z`;
    // The coping on top, when the top shows.
    const cop0 = onWall(g, x0, topY - step * 0.5);
    const cop1 = onWall(g, edge, topY - step * 0.5);
    const coping = `M${cop0.x} ${cop0.y} L ${cop1.x} ${cop1.y} L ${tr.x} ${tr.y} L ${tl.x} ${tl.y} Z`;
    return { face, courses, joints, patches, streaks, cracks, prints, plinth, coping, x0, edge };
    // The geometry is all in these numbers; `g` itself is a fresh object every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, H, wallX, front, groundY, topY, g.horizonY, g.vanishX]);

  const gradDir = front > 0 ? { x1: '0', x2: '1' } : { x1: '1', x2: '0' };
  return (
    <svg className="absolute inset-0 pointer-events-none" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <defs>
        <linearGradient id="akl-face" x1={gradDir.x1} y1="0" x2={gradDir.x2} y2="0">
          <stop offset="0" stopColor={MUD_DEEP} />
          <stop offset="0.25" stopColor={MUD} />
          <stop offset="0.7" stopColor="#C9935E" />
          <stop offset="1" stopColor={MUD_DEEP} />
        </linearGradient>
        <linearGradient id="akl-light" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={rgba('#FFD9A0', 0.18)} />
          <stop offset="0.5" stopColor={rgba('#FFD9A0', 0)} />
          <stop offset="1" stopColor={rgba(MUD_DARK, 0.45)} />
        </linearGradient>
        {/* the far edge melts into the camera picture */}
        <linearGradient id="akl-fade" gradientUnits="userSpaceOnUse" x1={art.x0} y1="0" x2={art.x0 + (art.edge - art.x0) * 0.08} y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity={0} />
          <stop offset="0.45" stopColor="#fff" stopOpacity={0.75} />
          <stop offset="1" stopColor="#fff" stopOpacity={1} />
        </linearGradient>
        <mask id="akl-mask">
          <rect x={0} y={0} width={W} height={H} fill="url(#akl-fade)" />
        </mask>
      </defs>
      <g mask="url(#akl-mask)">
        <path d={art.face} fill="url(#akl-face)" />
        {art.streaks.map((s, i) => <path key={`s${i}`} d={s.d} stroke={rgba(MUD_DARK, s.o)} strokeWidth={s.w} strokeLinecap="round" fill="none" />)}
        {art.patches.map((p, i) => (
          <ellipse key={i} cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill={p.light ? rgba(LIME, p.o) : rgba(MUD_DARK, p.o * 0.8)} transform={`rotate(${p.a} ${p.x} ${p.y})`} />
        ))}
        {art.courses.map((d, i) => <path key={i} d={d} stroke={rgba(MUD_DARK, 0.38)} strokeWidth={1.6} fill="none" />)}
        {art.courses.map((d, i) => <path key={`h${i}`} d={d} stroke={rgba(LIME, 0.22)} strokeWidth={1} fill="none" transform="translate(0 2)" />)}
        {art.joints.map((d, i) => <path key={i} d={d} stroke={rgba(MUD_DARK, 0.22)} strokeWidth={1.2} fill="none" />)}
        {art.cracks.map((d, i) => <path key={i} d={d} stroke={rgba(MUD_DARK, 0.55)} strokeWidth={1.4} fill="none" strokeLinejoin="round" />)}
        {art.prints.map((p, i) => (
          <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.a}) scale(${p.k * 0.9})`} opacity={p.o}>
            <ellipse cx={0} cy={6} rx={9} ry={10} fill={EARTH} />
            {[-7, -2.5, 2.5, 7].map((fx, j) => <ellipse key={j} cx={fx} cy={-8 - (j === 1 || j === 2 ? 3 : 0)} rx={2.4} ry={6} fill={EARTH} />)}
            <ellipse cx={-11} cy={2} rx={2.4} ry={5} fill={EARTH} transform="rotate(-35 -11 2)" />
          </g>
        ))}
        <path d={art.plinth} fill={EARTH_DEEP} opacity={0.9} />
        <path d={art.plinth} fill={rgba(EARTH_LIGHT, 0.25)} />
        <path d={art.coping} fill={MAROON} opacity={0.85} />
        <path d={art.face} fill="url(#akl-light)" />
        {/* a saffron band painted along the wall at waist height */}
        {(() => {
          const y = topY + (groundY - topY) * 0.58;
          const a = onWall(g, art.x0, y);
          const b = onWall(g, art.edge, y);
          const a2 = onWall(g, art.x0, y + 6);
          const b2 = onWall(g, art.edge, y + 6);
          return <path d={`M${a.x} ${a.y} L ${b.x} ${b.y} L ${b2.x} ${b2.y} L ${a2.x} ${a2.y} Z`} fill={rgba(SAFFRON, 0.55)} />;
        })()}
      </g>
      {/* the contact shadow just past the hands */}
      <path d={`M${art.x0} ${onWall(g, art.x0, topY).y} L ${art.x0} ${onWall(g, art.x0, groundY).y}`} stroke={rgba(MUD_DARK, 0.35)} strokeWidth={3} />
    </svg>
  );
}

/**
 * The tally the wall keeps: a stroke of lime for every dand, a cross stroke
 * through each five, in a 160 × 64 box.
 */
export function ChalkTally({ count, max = 30 }: { count: number; max?: number }) {
  const n = Math.min(count, max);
  const groups = Math.ceil(n / 5);
  const marks: React.ReactNode[] = [];
  for (let gi = 0; gi < groups; gi++) {
    const gx = (gi % 3) * 52 + 4;
    const gy = Math.floor(gi / 3) * 34 + 4;
    const inGroup = Math.min(5, n - gi * 5);
    for (let i = 0; i < Math.min(4, inGroup); i++) {
      marks.push(<path key={`${gi}-${i}`} d={`M${gx + 6 + i * 9} ${gy + 2} L ${gx + 4 + i * 9} ${gy + 26}`} stroke={LIME} strokeWidth={3.2} strokeLinecap="round" opacity={0.92} />);
    }
    if (inGroup === 5) marks.push(<path key={`${gi}-x`} d={`M${gx} ${gy + 20} L ${gx + 40} ${gy + 6}`} stroke={LIME} strokeWidth={3.2} strokeLinecap="round" opacity={0.92} />);
  }
  return (
    <svg viewBox="0 0 160 72" width="100%" height="100%" aria-hidden="true" style={{ overflow: 'visible' }}>
      {marks}
    </svg>
  );
}

