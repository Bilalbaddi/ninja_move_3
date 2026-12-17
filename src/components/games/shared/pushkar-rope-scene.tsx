'use client';

/**
 * pushkar-rope-scene.tsx — what Level 2 ("Up on the Low Rope") adds to the
 * Pushkar fair, besides the crowd:
 *
 *   ChapterCaption  the story moment as the apprentice moves up: "Up on the
 *                   low rope", then "One leg, like the master".
 *   Garland         the marigold mala the crowd puts round the neck of an
 *                   apprentice who held all four stances; drawn round the
 *                   two shoulders, (-78, 0) and (78, 0).
 *   GarlandBadge    the same garland, small, for the ending card.
 *
 * The low rope itself is drawn by the game layer every frame (it follows the
 * feet), from the paths and the trestle here: LOW_ROPE_CSS.
 */

import React from 'react';
import { BRASS, BRASS_LIGHT, CREAM, INDIGO, INDIGO_DEEP, MARIGOLD, rgba } from './pushkar-palette';
import { PK_DISPLAY, PK_STORY } from './pushkar-fonts';

export const PUSHKAR_ROPE_CSS = `
@keyframes pkr-chapter { 0% { opacity: 0; transform: translate(-50%, 14px) scale(0.96); } 12% { opacity: 1; transform: translate(-50%, 0) scale(1); } 84% { opacity: 1; transform: translate(-50%, 0) scale(1); } 100% { opacity: 0; transform: translate(-50%, -10px) scale(0.99); } }
@keyframes pkr-garland { 0% { opacity: 0; transform: translateY(-46%) scale(1.25); } 55% { opacity: 1; transform: translateY(5%) scale(0.98); } 78% { transform: translateY(-2%) scale(1.01); } 100% { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes pkr-rope-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes pkr-shimmer { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
.pkr-chapter { animation: pkr-chapter 3.8s ease-in-out both; }
.pkr-garland { transform-box: fill-box; transform-origin: 50% 0%; animation: pkr-garland 1.1s cubic-bezier(.2,.8,.3,1.1) both; }
.pkr-rope-in { animation: pkr-rope-in 1.2s ease-out both; }
.pkr-shimmer { animation: pkr-shimmer 1.8s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .pkr-chapter, .pkr-garland, .pkr-rope-in { animation-duration: 0.01s !important; }
  .pkr-shimmer { animation: none !important; }
}
`;

/** The story moment as a new part of the lesson begins. */
export function ChapterCaption({ script, title, line, compact }: { script: string; title: string; line: string; compact: boolean }) {
  return (
    <div
      className="pkr-chapter absolute z-30 pointer-events-none"
      style={{
        left: '50%',
        top: compact ? '17%' : '13%',
        width: compact ? 'calc(100vw - 28px)' : 470,
        maxWidth: 470,
        textAlign: 'center',
        padding: compact ? '14px 16px 15px' : '16px 22px 18px',
        borderRadius: 22,
        background: `linear-gradient(170deg, ${rgba(INDIGO, 0.88)}, ${rgba(INDIGO_DEEP, 0.92)})`,
        boxShadow: `0 0 0 1.5px ${rgba(BRASS, 0.95)}, 0 0 0 5px ${rgba(INDIGO_DEEP, 0.55)}, 0 24px 50px rgba(10, 6, 20, 0.5)`,
        color: CREAM,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
        <span style={{ height: 1.5, width: 34, background: `linear-gradient(90deg, transparent, ${BRASS_LIGHT})` }} />
        <span style={{ fontFamily: PK_DISPLAY, fontSize: compact ? 20 : 23, color: MARIGOLD, lineHeight: 1.1 }}>{script}</span>
        <span style={{ height: 1.5, width: 34, background: `linear-gradient(90deg, ${BRASS_LIGHT}, transparent)` }} />
      </div>
      <div style={{ fontFamily: PK_DISPLAY, fontSize: compact ? 27 : 32, lineHeight: 1.08, marginTop: 6 }}>{title}</div>
      <div style={{ fontFamily: PK_STORY, fontStyle: 'italic', fontWeight: 600, fontSize: compact ? 18 : 20, lineHeight: 1.28, marginTop: 7, color: rgba(CREAM, 0.94) }}>{line}</div>
    </div>
  );
}

/** One marigold of the garland, centred on (x, y). */
function Bloom({ x, y, r, deep }: { x: number; y: number; r: number; deep: boolean }) {
  const base = deep ? '#E2572A' : MARIGOLD;
  const ruffle = deep ? '#B8401C' : '#D9780F';
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
      <circle r={r} fill={base} />
      <circle r={r * 0.8} fill="none" stroke={ruffle} strokeWidth={r * 0.28} strokeDasharray={`${(r * 0.32).toFixed(2)} ${(r * 0.36).toFixed(2)}`} opacity={0.75} />
      <circle r={r * 0.46} fill={deep ? '#F57D2E' : '#FFC14A'} />
      <circle r={r * 0.22} fill={ruffle} />
      <circle cx={-r * 0.35} cy={-r * 0.4} r={r * 0.22} fill="#FFF3C8" opacity={0.55} />
    </g>
  );
}

/** Points along the garland's front, from one shoulder to the other. */
function along(n: number, depth: number, inset: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  const x0 = -78 + inset;
  const x1 = 78 - inset;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * 0 + t * t * x1;
    const y = 2 * (1 - t) * t * depth;
    out.push({ x, y });
  }
  return out;
}

/**
 * The marigold mala, drawn round the shoulders at (-78, 0) and (78, 0), in a
 * viewBox of -100 -30 200 190: a rope of marigolds, an inner string of jasmine
 * buds, and a pendant of rose and marigold with gold tassels at the bottom.
 */
export function Garland({ animate = true }: { animate?: boolean }) {
  const outer = along(25, 170, 0);
  const inner = along(19, 136, 10);
  const low = outer[Math.floor(outer.length / 2)];
  return (
    <g className={animate ? 'pkr-garland' : undefined}>
      {/* a soft shadow on the chest */}
      <path d="M-78 4 Q 0 182 78 4" stroke="rgba(40, 12, 4, 0.16)" strokeWidth={22} fill="none" strokeLinecap="round" transform="translate(0 6)" />
      {/* jasmine buds */}
      {inner.map((p, i) => (
        <ellipse key={`j${i}`} cx={p.x} cy={p.y} rx={4.4} ry={5.6} fill="#FFFDF4" stroke="#E7E0CC" strokeWidth={0.8} />
      ))}
      {/* the marigolds */}
      {outer.map((p, i) => <Bloom key={`m${i}`} x={p.x} y={p.y} r={10.5} deep={i % 3 === 1} />)}
      {/* the pendant: a red rose, a marigold, gold tassels */}
      <g transform={`translate(${low.x.toFixed(1)} ${(low.y + 16).toFixed(1)})`}>
        <path d="M-7 10 L -10 44 M 0 12 L 0 50 M 7 10 L 10 44" stroke="#E9B44C" strokeWidth={2.4} strokeLinecap="round" />
        {[-10, 0, 10].map((x, i) => <circle key={x} cx={x} cy={i === 1 ? 52 : 46} r={3.2} fill="#F3D58D" />)}
        <circle r={13} fill="#B3223A" />
        <path d="M-8 -3 C -4 -10 6 -10 8 -2 C 4 -6 -4 -6 -8 -3 Z M -9 4 C -4 10 6 10 9 3 C 4 6 -4 6 -9 4 Z" fill="#7A0C18" opacity={0.7} />
        <circle r={4.4} fill="#E2405A" />
        <path d="M-14 -8 C -22 -14 -24 -2 -16 2 Z M 14 -8 C 22 -14 24 -2 16 2 Z" fill="#3E7A3A" />
      </g>
    </g>
  );
}

/** The garland, small, for the ending card. */
export function GarlandBadge({ size }: { size: number }) {
  return (
    <svg viewBox="-100 -40 200 200" width={size} height={size} aria-hidden="true">
      <Garland animate={false} />
    </svg>
  );
}

/** The two bamboo poles of the low rope's near trestle, crossing at (0, 0), and the rope's stake. */
export function trestlePaths(cx: number, cy: number, s: number): { a: string; b: string } {
  return {
    a: `M${(cx - s * 0.55).toFixed(1)} ${(cy + s * 1.6).toFixed(1)} L ${(cx + s * 0.32).toFixed(1)} ${(cy - s * 0.62).toFixed(1)}`,
    b: `M${(cx + s * 0.55).toFixed(1)} ${(cy + s * 1.6).toFixed(1)} L ${(cx - s * 0.32).toFixed(1)} ${(cy - s * 0.62).toFixed(1)}`,
  };
}

/** The rope as a tapered ribbon from the feet (thin, far) to the near end (thick), sagging through `mid`. */
export function ropeRibbon(fx: number, fy: number, mx: number, my: number, nx: number, ny: number, w0: number, w1: number): string {
  // Sample the quadratic and offset each side by the local half width.
  const n = 14;
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = (1 - t) * (1 - t) * fx + 2 * (1 - t) * t * mx + t * t * nx;
    const y = (1 - t) * (1 - t) * fy + 2 * (1 - t) * t * my + t * t * ny;
    const dx = 2 * (1 - t) * (mx - fx) + 2 * t * (nx - mx);
    const dy = 2 * (1 - t) * (my - fy) + 2 * t * (ny - my);
    const len = Math.hypot(dx, dy) || 1;
    const hw = (w0 + (w1 - w0) * t * t) / 2;
    const ox = (-dy / len) * hw;
    const oy = (dx / len) * hw;
    left.push(`${(x + ox).toFixed(1)} ${(y + oy).toFixed(1)}`);
    right.push(`${(x - ox).toFixed(1)} ${(y - oy).toFixed(1)}`);
  }
  return `M${left.join(' L ')} L ${right.reverse().join(' L ')} Z`;
}

/** The ending card's words for each finale. */
export const FINALE_COPY = Object.freeze({
  turban: { title: 'Your first red turban' },
  garland: { title: 'The crowd garlands you' },
  lanterns: { title: 'The night show is yours' },
});
