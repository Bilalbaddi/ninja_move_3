'use client';

/**
 * shikara-boat.tsx — the shikara the player sits in, and the lake in front of
 * it, fitted to the body measured at the camera check (`ScreenRig`). Above
 * the video and the backdrop, below the canvas; never interactive.
 *
 *   the lake     glassy dawn water from the player's seat down to the bottom
 *                of the screen: rose and lilac where it holds the sky, deep
 *                teal close by, the sun's gold laid along it, lotus pads in
 *                the corners
 *   the boat     seen from its bow: a walnut hull with a painted band, the
 *                foredeck carpeted with a red namda and heaped with marigolds,
 *                roses and lotus for the floating market (it hides the shins,
 *                the feet and the chair), the upturned prow with its brass
 *                finial, and the canopy: carved posts on the deck's corners,
 *                red curtains tied back, a painted name board and its fringe
 *                of gold tassels hanging over the player's head
 *   the water    for each called stroke a flower basket, a lotus bed or a
 *                vegetable seller's boat floats up on that side. A stroke
 *                brings the basket aboard (it lands on the foredeck, where the
 *                baskets are counted), slips the boat past the lotus leaves, or
 *                lets the other boat glide by; a missed stroke bumps them, and
 *                the boat rocks. The boat lists gently whenever the body tips.
 *   the bow      a kingfisher lands on the prow after a steady stretch.
 *
 * On the open lake (Level 2, `variant` 'open') the water is choppy and blue,
 * crests rolling past and spray bursting at the bow; the curtains flap and the
 * tassels swing in the wind. In front of the seat, where the player's feet
 * are, a foot well holds the water that splashes in: it sloshes while the feet
 * are held up, ripples when a foot is in it, and splashes up when a foot goes
 * down. The flowers and the baskets sit further forward to make room for it.
 *
 * At the floating market (Level 3, `variant` 'market') it is the last blue
 * light before sunrise: the water is dark and still, holding the dawn's glow
 * and the long broken reflections of the sellers' lanterns, mist drifting on
 * it and marigold petals floating; a hurricane lantern hangs from the
 * canopy's corner and lights the player warmly, marigold garlands are wound
 * round the canopy posts, and the sellers' boats that pass carry lanterns.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ScreenRig } from '@/lib/shikara/shikara-rig';
import type { Side } from '@/lib/shikara/shikara-geometry';
import type { CueKind } from '@/lib/shikara/shikara-types';
import type { FeetState, TipLevel } from '@/lib/shikara/shikara-hud';
import {
  CANOPY_RED, CANOPY_RED_DEEP, CARVED_GOLD, FRINGE_GOLD, KINGFISHER_BLUE, KINGFISHER_ORANGE, LAKE_DEEP, LOTUS_DEEP, LOTUS_LEAF,
  LOTUS_LEAF_DEEP, LOTUS_PINK, MARIGOLD, ROSE, WALNUT, WALNUT_DEEP, WALNUT_LIGHT,
} from '@/lib/shikara/shikara-palette';
import { rand } from './shikara-backdrop';

const BOAT_CSS = `
.sk-boat { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; }
@keyframes sk-glide-in { from { transform: translateY(46%); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
@keyframes sk-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(2.5px); } }
@keyframes sk-rock { 0% { transform: rotate(0); } 18% { transform: rotate(-2.6deg); } 40% { transform: rotate(2.1deg); } 62% { transform: rotate(-1.2deg); } 82% { transform: rotate(0.6deg); } 100% { transform: rotate(0); } }
@keyframes sk-shine { 0% { transform: translateX(-4%); } 50% { transform: translateX(4%); } 100% { transform: translateX(-4%); } }
@keyframes sk-ripple { 0% { transform: scale(0.4); opacity: 0.7; } 100% { transform: scale(1.6); opacity: 0; } }
@keyframes sk-pop { 0% { transform: scale(0.2); opacity: 0; } 60% { transform: scale(1.18); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
@keyframes sk-tassel { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
.sk-glide { animation: sk-glide-in 1.4s cubic-bezier(.2,.75,.25,1) 1 both; }
.sk-bobbing { animation: sk-bob 4.6s ease-in-out infinite; }
.sk-rocking { animation: sk-rock 1.5s ease-out 1; }
.sk-shine { animation: sk-shine 9s ease-in-out infinite; }
.sk-ripple { transform-box: fill-box; transform-origin: 50% 50%; animation: sk-ripple 1.8s ease-out infinite; }
.sk-pop { transform-box: fill-box; transform-origin: 50% 100%; animation: sk-pop 520ms cubic-bezier(.2,.8,.2,1) 1 both; }
.sk-tassels { transform-box: fill-box; transform-origin: 50% 0%; animation: sk-tassel 3.4s ease-in-out infinite; }

.sk-item { position: absolute; pointer-events: none; will-change: transform, opacity; }
.sk-item-inner { width: 100%; height: 100%; animation: sk-bob 2.8s ease-in-out infinite; }
@keyframes sk-in { from { transform: translateX(calc(var(--dir) * 55vw)); opacity: 0; } 30% { opacity: 1; } to { transform: translateX(0); opacity: 1; } }
@keyframes sk-aboard {
  0% { transform: translate(0, 0) scale(1); opacity: 1; }
  45% { transform: translate(calc(var(--tx) * 0.5), calc(var(--ty) * 0.5 - var(--lift))) scale(0.75); opacity: 1; }
  90% { transform: translate(var(--tx), var(--ty)) scale(0.36); opacity: 1; }
  100% { transform: translate(var(--tx), var(--ty)) scale(0.32); opacity: 0; }
}
@keyframes sk-past { 0% { transform: translate(0, 0); opacity: 1; } 100% { transform: translate(calc(var(--dir) * 34vw), 28px) scale(1.15); opacity: 0; } }
@keyframes sk-glide-by { 0% { transform: translate(0, 0); opacity: 1; } 75% { opacity: 1; } 100% { transform: translate(calc(var(--dir) * 70vw), -6px); opacity: 0; } }
@keyframes sk-bump {
  0% { transform: translateX(0); opacity: 1; }
  25% { transform: translateX(calc(var(--dir) * -14px)) rotate(calc(var(--dir) * -5deg)); }
  40% { transform: translateX(calc(var(--dir) * 4px)) rotate(calc(var(--dir) * 4deg)); }
  55% { transform: translateX(calc(var(--dir) * -4px)) rotate(0); opacity: 1; }
  100% { transform: translate(calc(var(--dir) * 30vw), 22px); opacity: 0; }
}
@keyframes sk-drift-away { 0% { transform: translate(0, 0) rotate(0); opacity: 1; } 100% { transform: translate(calc(var(--dir) * 36vw), 26px) rotate(calc(var(--dir) * 24deg)); opacity: 0; } }
.sk-in { animation: sk-in 900ms cubic-bezier(.2,.8,.25,1) 1 both; }
.sk-aboard { animation: sk-aboard 1000ms cubic-bezier(.3,.6,.3,1) 1 both; }
.sk-past { animation: sk-past 1500ms ease-in 1 both; }
.sk-glideby { animation: sk-glide-by 2600ms ease-in 1 both; }
.sk-bump { animation: sk-bump 1800ms ease-out 1 both; }
.sk-driftaway { animation: sk-drift-away 2200ms ease-in 1 both; }

@keyframes sk-fly-in { 0% { transform: translate(calc(var(--dir) * 40vw), -30vh) scale(0.7); opacity: 0; } 20% { opacity: 1; } 85% { transform: translate(0, -4px) scale(1); } 100% { transform: translate(0, 0) scale(1); opacity: 1; } }
@keyframes sk-perch { 0%, 100% { transform: rotate(0); } 50% { transform: rotate(-4deg); } }
.sk-kf { position: absolute; pointer-events: none; animation: sk-fly-in 1.6s cubic-bezier(.25,.7,.3,1) 1 both; }
.sk-kf-inner { width: 100%; height: 100%; transform-origin: 50% 100%; animation: sk-perch 2.6s ease-in-out 1.6s infinite; }
@media (prefers-reduced-motion: reduce) {
  .sk-glide, .sk-bobbing, .sk-rocking, .sk-shine, .sk-ripple, .sk-pop, .sk-tassels, .sk-item-inner, .sk-kf, .sk-kf-inner { animation: none; }
}

/* The open lake (Level 2). */
@keyframes skb-chop { 0%, 100% { transform: translateY(0) rotate(0deg); } 30% { transform: translateY(3.5px) rotate(0.7deg); } 65% { transform: translateY(1px) rotate(-0.8deg); } }
@keyframes skb-crest { from { transform: translateX(0); } to { transform: translateX(calc(-1 * var(--wl))); } }
@keyframes skb-curtain { 0%, 100% { transform: skewX(0deg) scaleX(1); } 35% { transform: skewX(calc(var(--s) * 4deg)) scaleX(1.04); } 70% { transform: skewX(calc(var(--s) * 1.5deg)) scaleX(0.98); } }
@keyframes skb-tassel { 0%, 100% { transform: rotate(-7deg); } 50% { transform: rotate(9deg); } }
@keyframes skb-slosh { 0%, 100% { transform: translateX(0) skewX(0deg); } 25% { transform: translateX(calc(var(--a) * 1px)) skewX(-5deg); } 75% { transform: translateX(calc(var(--a) * -1px)) skewX(5deg); } }
@keyframes skb-spray { 0%, 62% { transform: translate(0, 0) scale(0.3); opacity: 0; } 66% { opacity: 0.95; } 80% { transform: translate(var(--sx), var(--sy)) scale(1); opacity: 0.85; } 92% { transform: translate(calc(var(--sx) * 1.3), calc(var(--sy) * 0.2)) scale(0.9); opacity: 0; } 100% { opacity: 0; } }
@keyframes skb-splash { 0% { transform: translate(0, 0) scale(0.4); opacity: 0; } 12% { opacity: 1; } 55% { transform: translate(var(--sx), var(--sy)) scale(1); opacity: 0.95; } 100% { transform: translate(calc(var(--sx) * 1.4), calc(var(--sy) * -0.2)) scale(0.8); opacity: 0; } }
@keyframes skb-ring { 0% { transform: scale(0.3); opacity: 0.9; } 100% { transform: scale(1.7); opacity: 0; } }
@keyframes skb-glitter { 0%, 100% { opacity: 0.08; } 50% { opacity: 0.9; } }
.skb-chop { animation: skb-chop 2.8s ease-in-out infinite; }
.skb-crest { animation: skb-crest linear infinite; }
.skb-curtain { transform-box: fill-box; transform-origin: 50% 0%; animation: skb-curtain 2.4s ease-in-out infinite; }
.skb-tassels { transform-box: fill-box; transform-origin: 50% 0%; animation: skb-tassel 1.3s ease-in-out infinite; }
.skb-slosh { transform-box: fill-box; transform-origin: 50% 50%; animation: skb-slosh 2.2s ease-in-out infinite; }
.skb-spray { transform-box: fill-box; transform-origin: 50% 100%; animation: skb-spray 6.4s ease-out infinite; }
.skb-splash { transform-box: fill-box; transform-origin: 50% 100%; animation: skb-splash 900ms cubic-bezier(.2,.7,.3,1) 1 both; }
.skb-ring { transform-box: fill-box; transform-origin: 50% 50%; animation: skb-ring 1.1s ease-out 1 both; }
.skb-ring-loop { transform-box: fill-box; transform-origin: 50% 50%; animation: skb-ring 1.6s ease-out infinite; }
.skb-glitter { animation: skb-glitter 1.7s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .skb-chop, .skb-crest, .skb-curtain, .skb-tassels, .skb-slosh, .skb-spray, .skb-ring-loop, .skb-glitter { animation: none; }
  .skb-spray { opacity: 0; }
}

/* The floating market (Level 3). */
@keyframes skt-flicker { 0%, 100% { opacity: 0.84; } 20% { opacity: 1; } 37% { opacity: 0.78; } 55% { opacity: 0.96; } 74% { opacity: 0.86; } 90% { opacity: 1; } }
@keyframes skt-flame { 0%, 100% { transform: scale(1, 1); } 30% { transform: scale(0.9, 1.12); } 62% { transform: scale(1.07, 0.93); } }
@keyframes skt-shimmer { 0%, 100% { transform: scaleX(1); opacity: 0.8; } 50% { transform: scaleX(1.6); opacity: 0.45; } }
@keyframes skt-mist { 0% { transform: translateX(-5%); } 100% { transform: translateX(5%); } }
@keyframes skt-swing { 0%, 100% { transform: rotate(-2.4deg); } 50% { transform: rotate(2.4deg); } }
@keyframes skt-float { 0%, 100% { transform: translate(0, 0) rotate(0deg); } 50% { transform: translate(3px, 1.5px) rotate(14deg); } }
.skt-flicker { animation: skt-flicker 2.2s ease-in-out infinite; }
.skt-flame { transform-box: fill-box; transform-origin: 50% 100%; animation: skt-flame 0.85s ease-in-out infinite; }
.skt-shimmer { transform-box: fill-box; transform-origin: 50% 0%; animation: skt-shimmer 2.8s ease-in-out infinite; }
.skt-mist { animation: skt-mist 18s ease-in-out infinite alternate; }
.skt-swing { transform-box: fill-box; transform-origin: 50% 0%; animation: skt-swing 3.8s ease-in-out infinite; }
.skt-float { transform-box: fill-box; transform-origin: 50% 50%; animation: skt-float 5s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .skt-flicker, .skt-flame, .skt-shimmer, .skt-mist, .skt-swing, .skt-float { animation: none; }
}
`;

/** The painted lake a boat is on. */
export type ShikaraBoatVariant = 'canals' | 'open' | 'market';

export interface ShikaraBoatProps {
  rig: ScreenRig;
  cueKey: number;
  cueSide: Side | null;
  cueKind: CueKind | null;
  cueState: 'pending' | 'made' | 'missed' | null;
  missKey: number;
  baskets: number;
  tipLevel: TipLevel;
  tipSide: Side | null;
  kingfisherOn: boolean;
  /** The serif for the name board. */
  serif: string;
  /** The quiet canals (Level 1, by default), the open lake in the wind (Level 2) or the floating market before sunrise (Level 3). */
  variant?: ShikaraBoatVariant;
  /** Level 2: the feet, for the foot well; the key bumps on each foot put down. */
  feetState?: FeetState;
  footDownKey?: number;
}

// ---------------------------------------------------------------------------
// The lake
// ---------------------------------------------------------------------------

function Lake({ r }: { r: ScreenRig }) {
  const { W, H, tr, sw } = r;
  const top = Math.max(0, r.waterY - 0.62 * tr);
  const feather = 0.4 * tr;
  const lines = useMemo(() => {
    const rr = rand(Math.round(W * 7 + H));
    return Array.from({ length: 46 }, () => {
      const y = top + feather * 0.6 + rr() * (H - top);
      const depth = (y - top) / Math.max(1, H - top);
      return { x: rr() * W, y, w: (14 + rr() * 60) * (0.5 + depth), o: 0.1 + rr() * 0.28 * (1 - depth * 0.5) };
    });
  }, [W, H, top, feather]);
  const pads = useMemo(() => {
    const rr = rand(Math.round(W + H * 3));
    const out: { x: number; y: number; s: number; rot: number; bloom: boolean }[] = [];
    for (let i = 0; i < 9; i++) {
      const leftSide = i % 2 === 0;
      const x = leftSide ? rr() * W * 0.16 : W - rr() * W * 0.16;
      const y = H - rr() * Math.min(H * 0.16, (H - r.waterY) * 0.7);
      out.push({ x, y, s: sw * (0.26 + rr() * 0.22), rot: rr() * 360, bloom: rr() < 0.4 });
    }
    return out;
  }, [W, H, sw, r.waterY]);
  return (
    <g>
      <defs>
        <linearGradient id="sk-water" x1="0" y1={top} x2="0" y2={H} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#B49AB0" />
          <stop offset="0.16" stopColor="#8C8AA6" />
          <stop offset="0.42" stopColor="#4D7C88" />
          <stop offset="1" stopColor={LAKE_DEEP} />
        </linearGradient>
        <linearGradient id="sk-waterfade" x1="0" y1={top} x2="0" y2={top + feather} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity={1} />
        </linearGradient>
        <mask id="sk-watermask" maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}>
          <rect x={0} y={top} width={W} height={H - top} fill="url(#sk-waterfade)" />
        </mask>
        <linearGradient id="sk-sunpath" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFD98A" stopOpacity={0} />
          <stop offset="0.5" stopColor="#FFE7B0" stopOpacity={0.42} />
          <stop offset="1" stopColor="#FFD98A" stopOpacity={0} />
        </linearGradient>
        <radialGradient id="sk-pad" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#6FA05C" />
          <stop offset="1" stopColor={LOTUS_LEAF_DEEP} />
        </radialGradient>
      </defs>
      <g mask="url(#sk-watermask)">
        <rect x={0} y={top} width={W} height={H - top} fill="url(#sk-water)" />
        {/* The sun's gold laid along the water. */}
        <g className="sk-shine">
          <rect x={W * 0.52} y={top} width={W * 0.36} height={H - top} fill="url(#sk-sunpath)" />
        </g>
        {lines.map((l, i) => (
          <rect key={i} x={l.x} y={l.y} width={l.w} height={1.1} rx={0.55} fill="#FFF1DA" opacity={l.o} />
        ))}
        {pads.map((p, i) => (
          <g key={i} transform={`translate(${p.x} ${p.y})`}>
            <ellipse cx={0} cy={p.s * 0.12} rx={p.s * 1.08} ry={p.s * 0.36} fill="#0A2A30" opacity={0.35} />
            <g transform={`scale(1 0.38) rotate(${p.rot})`}>
              <path d={`M0 0 L ${p.s * Math.cos(0.18)} ${-p.s * Math.sin(0.18)} A ${p.s} ${p.s} 0 1 1 ${p.s * Math.cos(0.18)} ${p.s * Math.sin(0.18)} Z`} fill="url(#sk-pad)" />
              {[0.9, 1.7, 2.6, 3.5, 4.4, 5.3].map(a => (
                <path key={a} d={`M0 0 L ${Math.cos(a) * p.s * 0.85} ${Math.sin(a) * p.s * 0.85}`} stroke="#A8CC88" strokeWidth={1.4} opacity={0.45} />
              ))}
              <circle r={p.s} fill="none" stroke="#2A5A2E" strokeWidth={1.2} opacity={0.6} />
            </g>
            <ellipse cx={-p.s * 0.3} cy={-p.s * 0.06} rx={p.s * 0.4} ry={p.s * 0.08} fill="#FFFFFF" opacity={0.12} />
            {p.bloom && (
              <g transform={`translate(${p.s * 0.15} ${-p.s * 0.05})`}>
                {[-55, -25, 25, 55].map(a => (
                  <ellipse key={a} cx={0} cy={-p.s * 0.3} rx={p.s * 0.14} ry={p.s * 0.32} transform={`rotate(${a})`} fill={LOTUS_PINK} stroke={LOTUS_DEEP} strokeWidth={0.5} />
                ))}
                {[-12, 12].map(a => <ellipse key={a} cx={0} cy={-p.s * 0.34} rx={p.s * 0.13} ry={p.s * 0.34} transform={`rotate(${a})`} fill="#FFD3E0" />)}
                <ellipse cx={0} cy={-p.s * 0.08} rx={p.s * 0.1} ry={p.s * 0.05} fill="#F7D36A" />
              </g>
            )}
          </g>
        ))}
      </g>
    </g>
  );
}

/** The open lake: choppy blue water, crests rolling past on the wind, the sun's glitter on the left. */
function OpenLake({ r }: { r: ScreenRig }) {
  const { W, H, tr, sw } = r;
  const top = Math.max(0, r.waterY - 0.62 * tr);
  const feather = 0.4 * tr;
  const rows = useMemo(() => {
    const rr = rand(Math.round(W * 3 + H * 5));
    return Array.from({ length: 9 }, (_, i) => {
      const f = (i + 0.6) / 9;
      const y = top + feather * 0.5 + Math.pow(f, 1.3) * (H - top);
      const wl = Math.max(26, sw * (0.45 + f * 0.9));
      const amp = Math.max(2, tr * (0.012 + f * 0.035));
      const n = Math.ceil(W / wl) + 3;
      let d = `M ${-wl} ${y}`;
      for (let j = 0; j < n; j++) d += ` q ${wl * 0.25} ${-amp * 1.6} ${wl * 0.5} ${-amp * 0.4} q ${wl * 0.22} ${amp * 1.1} ${wl * 0.5} ${amp * 0.4}`;
      return { d, wl, y, w: Math.max(1, 0.006 * tr + f * 0.014 * tr), o: 0.22 + f * 0.3, dur: 5.5 - f * 2.4 + rr() * 0.8 };
    });
  }, [W, H, top, feather, sw, tr]);
  const caps = useMemo(() => {
    const rr = rand(Math.round(W * 11 + H));
    return Array.from({ length: 30 }, () => {
      const y = top + feather * 0.7 + rr() * (H - top);
      const depth = (y - top) / Math.max(1, H - top);
      return { x: rr() * W, y, w: (6 + rr() * 16) * (0.5 + depth), o: 0.3 + rr() * 0.4, d: -rr() * 2 };
    });
  }, [W, H, top, feather]);
  const glitter = useMemo(() => {
    const rr = rand(Math.round(W + H * 13));
    return Array.from({ length: 22 }, () => ({ x: W * (0.05 + rr() * 0.32), y: top + feather + rr() * (H - top) * 0.7, r: 0.8 + rr() * 1.8, d: -rr() * 1.7 }));
  }, [W, H, top, feather]);
  return (
    <g>
      <defs>
        <linearGradient id="skb-water" x1="0" y1={top} x2="0" y2={H} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8FC2D8" />
          <stop offset="0.18" stopColor="#5C98B6" />
          <stop offset="0.5" stopColor="#2D6C8A" />
          <stop offset="1" stopColor="#0E3A4E" />
        </linearGradient>
        <linearGradient id="skb-waterfade" x1="0" y1={top} x2="0" y2={top + feather} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity={1} />
        </linearGradient>
        <mask id="skb-watermask" maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}>
          <rect x={0} y={top} width={W} height={H - top} fill="url(#skb-waterfade)" />
        </mask>
        <linearGradient id="skb-sunpath" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFF4D0" stopOpacity={0} />
          <stop offset="0.5" stopColor="#FFF4D0" stopOpacity={0.32} />
          <stop offset="1" stopColor="#FFF4D0" stopOpacity={0} />
        </linearGradient>
      </defs>
      <g mask="url(#skb-watermask)">
        <rect x={0} y={top} width={W} height={H - top} fill="url(#skb-water)" />
        <rect x={W * 0.02} y={top} width={W * 0.4} height={H - top} fill="url(#skb-sunpath)" />
        {/* Crests rolling past on the wind, toward the screen's left. */}
        {rows.map((w, i) => (
          <g key={i} className="skb-crest" style={{ ['--wl' as string]: `${w.wl}px`, animationDuration: `${w.dur}s` } as React.CSSProperties}>
            <path d={w.d} stroke="#E9F7FA" strokeOpacity={w.o} strokeWidth={w.w} fill="none" strokeLinecap="round" />
            <path d={w.d} transform={`translate(${w.wl * 0.5} ${w.w * 3})`} stroke="#0B3242" strokeOpacity={0.22} strokeWidth={w.w * 1.6} fill="none" />
          </g>
        ))}
        {caps.map((c, i) => (
          <path key={i} className="skb-glitter" style={{ animationDelay: `${c.d}s`, animationDuration: '2.6s' }}
            d={`M ${c.x - c.w} ${c.y} q ${c.w * 0.5} ${-c.w * 0.32} ${c.w} 0 q ${c.w * 0.5} ${-c.w * 0.18} ${c.w} 0`}
            stroke="#FFFFFF" strokeOpacity={c.o} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        ))}
        {glitter.map((g, i) => <circle key={i} className="skb-glitter" style={{ animationDelay: `${g.d}s` }} cx={g.x} cy={g.y} r={g.r} fill="#FFFBEA" />)}
      </g>
    </g>
  );
}

/**
 * The floating market's water before sunrise: dark and still, lilac where it
 * holds the sky, the dawn's glow laid along it, the sellers' lanterns
 * doubled in long broken streaks, mist lying on it and marigold petals
 * floating.
 */
function MarketLake({ r }: { r: ScreenRig }) {
  const { W, H, tr, sw } = r;
  const top = Math.max(0, r.waterY - 0.62 * tr);
  const feather = 0.4 * tr;
  const lines = useMemo(() => {
    const rr = rand(Math.round(W * 5 + H * 2));
    return Array.from({ length: 40 }, () => {
      const y = top + feather * 0.6 + rr() * (H - top);
      const depth = (y - top) / Math.max(1, H - top);
      return { x: rr() * W, y, w: (16 + rr() * 64) * (0.5 + depth), o: 0.06 + rr() * 0.16 * (1 - depth * 0.5) };
    });
  }, [W, H, top, feather]);
  const petals = useMemo(() => {
    const rr = rand(Math.round(W * 9 + H));
    return Array.from({ length: 22 }, (_, i) => {
      const leftSide = i % 2 === 0;
      const x = leftSide ? rr() * W * 0.3 : W - rr() * W * 0.3;
      const y = top + feather + rr() * (H - top - feather);
      return { x, y, s: Math.max(2, sw * (0.04 + rr() * 0.04)), c: rr() < 0.6 ? MARIGOLD : rr() < 0.8 ? '#FFC93A' : ROSE, rot: rr() * 180, d: -rr() * 5 };
    });
  }, [W, H, top, feather, sw]);
  // The sellers' lanterns either side, and the boat's own (screen right, by the canopy post), doubled in the water.
  const streaks = [W * 0.22, W * 0.87, r.cx + r.post + 0.06 * sw];
  return (
    <g>
      <defs>
        <linearGradient id="skt-water" x1="0" y1={top} x2="0" y2={H} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#6A6494" />
          <stop offset="0.16" stopColor="#424C80" />
          <stop offset="0.45" stopColor="#24305C" />
          <stop offset="1" stopColor="#0C1630" />
        </linearGradient>
        <linearGradient id="skt-waterfade" x1="0" y1={top} x2="0" y2={top + feather} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity={1} />
        </linearGradient>
        <mask id="skt-watermask" maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}>
          <rect x={0} y={top} width={W} height={H - top} fill="url(#skt-waterfade)" />
        </mask>
        <linearGradient id="skt-dawnpath" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFB08A" stopOpacity={0} />
          <stop offset="0.5" stopColor="#FFC49A" stopOpacity={0.3} />
          <stop offset="1" stopColor="#FFB08A" stopOpacity={0} />
        </linearGradient>
        <radialGradient id="skt-mist" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#DCD6F0" stopOpacity={0.34} />
          <stop offset="1" stopColor="#DCD6F0" stopOpacity={0} />
        </radialGradient>
      </defs>
      <g mask="url(#skt-watermask)">
        <rect x={0} y={top} width={W} height={H - top} fill="url(#skt-water)" />
        {/* The dawn's glow, laid along the water toward the hills. */}
        <rect x={W * 0.5} y={top} width={W * 0.4} height={H - top} fill="url(#skt-dawnpath)" />
        {lines.map((l, i) => (
          <rect key={i} x={l.x} y={l.y} width={l.w} height={1.1} rx={0.55} fill="#E8E0FF" opacity={l.o} />
        ))}
        {/* The lanterns' long, broken reflections. */}
        {streaks.map((x, i) => (
          <g key={i} className="skt-shimmer" style={{ animationDelay: `${-i * 0.8}s` }}>
            {Array.from({ length: 9 }, (_, j) => {
              const y = top + feather * 0.8 + j * tr * 0.09;
              const w = Math.max(3, sw * (0.16 - j * 0.012));
              return <rect key={j} x={x - w / 2 + Math.sin(j * 1.7) * sw * 0.03} y={y} width={w} height={Math.max(1.4, tr * 0.016)} rx={1} fill="#FFC46B" opacity={0.55 - j * 0.05} />;
            })}
          </g>
        ))}
        {/* Marigold petals floating. */}
        {petals.map((p, i) => (
          <g key={i} transform={`translate(${p.x} ${p.y})`}>
            <g className="skt-float" style={{ animationDelay: `${p.d}s` }}>
              <ellipse rx={p.s} ry={p.s * 0.55} transform={`rotate(${p.rot})`} fill={p.c} opacity={0.85} />
            </g>
          </g>
        ))}
        {/* Mist lying on the water, drifting. */}
        <g className="skt-mist">
          <ellipse cx={W * 0.2} cy={top + feather * 1.2} rx={W * 0.36} ry={tr * 0.12} fill="url(#skt-mist)" />
          <ellipse cx={W * 0.82} cy={top + feather * 1.6} rx={W * 0.32} ry={tr * 0.1} fill="url(#skt-mist)" />
          <ellipse cx={W * 0.5} cy={H - tr * 0.3} rx={W * 0.5} ry={tr * 0.14} fill="url(#skt-mist)" />
        </g>
      </g>
    </g>
  );
}

// ---------------------------------------------------------------------------
// The hull, the foredeck and its flowers, the prow
// ---------------------------------------------------------------------------

/** Where the baskets come aboard, in rows across the foredeck: [share of the way to the prow, how many]. */
function basketRows(variant: ShikaraBoatVariant): readonly [number, number][] {
  // On the open lake the foot well takes the deck in front of the seat, so they sit further forward.
  return variant === 'open' ? [[0.3, 5], [0.46, 4]] : [[0.16, 5], [0.34, 4]];
}

interface HullGeom {
  cx: number;
  gy: number;
  wy: number;
  b: number;
  tipY: number;
  footY: number;
}

function hullGeom(r: ScreenRig): HullGeom {
  const tipY = Math.max(r.gunwaleY + 0.4 * r.tr, Math.min(r.bowY - 0.25 * r.tr, r.H - 4));
  return { cx: r.cx, gy: r.gunwaleY, wy: r.waterY, b: r.beam, tipY, footY: tipY + 0.24 * r.tr };
}

/** The deck's edge from a beam corner to the prow, `s` -1 for the screen's left, +1 for its right. */
function deckEdge(g: HullGeom, s: 1 | -1, reverse = false): string {
  const { cx, gy, b, tipY } = g;
  const p0 = { x: cx + s * b, y: gy };
  const c1 = { x: cx + s * b * 0.98, y: gy + (tipY - gy) * 0.45 };
  const c2 = { x: cx + s * b * 0.42, y: tipY - (tipY - gy) * 0.04 };
  const p1 = { x: cx, y: tipY };
  return reverse
    ? `C ${c2.x} ${c2.y}, ${c1.x} ${c1.y}, ${p0.x} ${p0.y}`
    : `C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${p1.x} ${p1.y}`;
}

function Hull({ r, baskets, variant = 'canals', feetState, footDownKey = 0 }: {
  r: ScreenRig; baskets: number; variant?: ShikaraBoatVariant; feetState?: FeetState; footDownKey?: number;
}) {
  const g = hullGeom(r);
  const { cx, gy, wy, b, tipY, footY } = g;
  const tr = r.tr;
  const sw = r.sw;
  const side = (s: 1 | -1) => {
    const wl = { x: cx + s * b * 0.93, y: wy };
    return `M ${cx + s * b} ${gy} ${deckEdge(g, s)} L ${cx} ${footY} C ${cx + s * b * 0.35} ${footY}, ${cx + s * b * 0.9} ${wy + (footY - wy) * 0.5}, ${wl.x} ${wl.y} Z`;
  };
  const deck = `M ${cx - b} ${gy} ${deckEdge(g, -1)} ${deckEdge(g, 1, true)} L ${cx + b * 0.97} ${gy - 0.05 * tr} L ${cx - b * 0.97} ${gy - 0.05 * tr} Z`;
  // The flowers heaped along the deck, for the market.
  const { flowers, beds } = useMemo(() => {
    const rr = rand(Math.round(cx * 3 + gy));
    const out: { x: number; y: number; rad: number; kind: 'm' | 'r' | 'l' | 'y' }[] = [];
    const bedsOut: { x: number; y: number; rx: number; ry: number }[] = [];
    // Heaps along both sides of the deck, from the seat toward the prow (past the foot well on the open lake).
    const heaps: [number, number][] = variant === 'open'
      ? [[0.25, 0.72], [0.41, 0.66], [0.58, 0.55], [0.74, 0.4]]
      : [[0.06, 0.7], [0.22, 0.72], [0.4, 0.66], [0.58, 0.55], [0.74, 0.4]];
    for (const s of [-1, 1]) {
      for (const [t, u] of heaps) {
        const half = b * (1 - t) * 0.9;
        const hx = cx + s * u * half;
        const hy = gy + (tipY - gy) * t * 0.92 + 0.03 * tr;
        const size = sw * 0.16 * (1 - t * 0.5);
        bedsOut.push({ x: hx, y: hy + size * 0.25, rx: size * 1.25, ry: size * 0.55 });
        const kinds: ('m' | 'r' | 'y')[] = rr() < 0.55 ? ['m', 'm', 'm', 'y', 'm'] : ['r', 'r', 'm', 'r', 'r'];
        for (let i = 0; i < 6; i++) {
          const a = rr() * Math.PI * 2;
          const d = rr() * size * 0.75;
          out.push({ x: hx + Math.cos(a) * d, y: hy + Math.sin(a) * d * 0.45 - (1 - d / size) * size * 0.25, rad: size * (0.32 + rr() * 0.12), kind: kinds[i % kinds.length] });
        }
        if (rr() < 0.45) out.push({ x: hx + (rr() - 0.5) * size * 0.6, y: hy - size * 0.3, rad: size * 0.5, kind: 'l' });
      }
    }
    return { flowers: out.sort((a, c) => a.y - c.y), beds: bedsOut };
  }, [cx, gy, tipY, b, tr, sw, variant]);
  const medal = { x: cx, y: gy + (tipY - gy) * (variant === 'open' ? 0.62 : 0.36) };
  // Baskets come aboard in two rows across the foredeck.
  const basketSpots = useMemo(() => {
    const spots: { x: number; y: number }[] = [];
    for (const [t, n] of basketRows(variant)) {
      const half = b * (1 - t) * 0.62;
      for (let i = 0; i < n; i++) spots.push({ x: cx - half + (2 * half * (i + 0.5)) / n, y: gy + (tipY - gy) * t });
    }
    return spots;
  }, [cx, gy, tipY, b, variant]);
  const bs = sw * 0.2;
  return (
    <g>
      <defs>
        <linearGradient id="sk-hull" x1="0" y1={gy} x2="0" y2={footY} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={WALNUT_LIGHT} />
          <stop offset="0.4" stopColor={WALNUT} />
          <stop offset="1" stopColor={WALNUT_DEEP} />
        </linearGradient>
        <linearGradient id="sk-hull-sheen" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000000" stopOpacity={0.35} />
          <stop offset="0.45" stopColor="#FFE2B8" stopOpacity={0.12} />
          <stop offset="0.55" stopColor="#FFE2B8" stopOpacity={0.12} />
          <stop offset="1" stopColor="#000000" stopOpacity={0.35} />
        </linearGradient>
        <radialGradient id="sk-namda" cx="0.5" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#A82536" />
          <stop offset="1" stopColor="#6A1220" />
        </radialGradient>
        <radialGradient id="sk-marigold" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#FFD35A" />
          <stop offset="0.6" stopColor={MARIGOLD} />
          <stop offset="1" stopColor="#C2600E" />
        </radialGradient>
        <radialGradient id="sk-rose" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#F2687E" />
          <stop offset="0.6" stopColor={ROSE} />
          <stop offset="1" stopColor="#7E1026" />
        </radialGradient>
        <radialGradient id="sk-yellow" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#FFF4B0" />
          <stop offset="1" stopColor="#E8B21E" />
        </radialGradient>
        <linearGradient id="sk-stem" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={WALNUT_DEEP} />
          <stop offset="0.5" stopColor={WALNUT_LIGHT} />
          <stop offset="1" stopColor={WALNUT_DEEP} />
        </linearGradient>
      </defs>
      {/* The hull's dark reflection, wavering under it. */}
      <path d={`M ${cx - b * 0.93} ${wy} C ${cx - b * 0.85} ${wy + 0.5 * tr}, ${cx - b * 0.2} ${footY + 0.4 * tr}, ${cx} ${footY + 0.45 * tr} C ${cx + b * 0.2} ${footY + 0.4 * tr}, ${cx + b * 0.85} ${wy + 0.5 * tr}, ${cx + b * 0.93} ${wy} Z`}
        fill="#0A1E24" opacity={0.2} />
      {Array.from({ length: 7 }, (_, i) => {
        const yy = wy + (footY + 0.4 * tr - wy) * ((i + 0.5) / 7);
        const half = b * 0.85 * (1 - (i + 0.5) / 8);
        return <rect key={i} x={cx - half} y={yy} width={half * 2} height={Math.max(1, 0.012 * tr)} fill="#E8F6F4" opacity={0.18} />;
      })}
      {/* The two sides of the bow, meeting at the stem. */}
      <path d={side(-1)} fill="url(#sk-hull)" />
      <path d={side(1)} fill="url(#sk-hull)" />
      <path d={side(-1)} fill="url(#sk-hull-sheen)" opacity={0.6} />
      <path d={side(1)} fill="url(#sk-hull-sheen)" opacity={0.6} />
      {/* The painted band along the gunwale: red, with a running line of gold dots. */}
      {([-1, 1] as const).map(s => (
        <g key={s}>
          <path d={`M ${cx + s * b} ${gy + 0.05 * tr} ${deckEdge({ ...g, gy: gy + 0.05 * tr, tipY: tipY + 0.05 * tr }, s)}`} stroke="#8E1C2B" strokeWidth={0.07 * tr} fill="none" />
          <path d={`M ${cx + s * b} ${gy + 0.05 * tr} ${deckEdge({ ...g, gy: gy + 0.05 * tr, tipY: tipY + 0.05 * tr }, s)}`} stroke={FRINGE_GOLD} strokeWidth={0.018 * tr}
            strokeDasharray={`${0.01 * tr} ${0.035 * tr}`} strokeLinecap="round" fill="none" />
          <path d={`M ${cx + s * b} ${gy + 0.1 * tr} ${deckEdge({ ...g, gy: gy + 0.1 * tr, tipY: tipY + 0.1 * tr }, s)}`} stroke="#1E6F73" strokeWidth={0.02 * tr} fill="none" opacity={0.9} />
        </g>
      ))}
      {/* Light where the hull meets the water. */}
      {([-1, 1] as const).map(s => (
        <path key={s} d={`M ${cx + s * b * 0.93} ${wy} C ${cx + s * b * 0.9} ${wy + (footY - wy) * 0.5}, ${cx + s * b * 0.35} ${footY}, ${cx} ${footY}`}
          stroke="#E8F6F4" strokeOpacity={0.55} strokeWidth={Math.max(1.2, 0.012 * tr)} fill="none" />
      ))}
      {/* The foredeck, carpeted with a red namda: its cream border and a medallion of chain-stitch flowers. */}
      <path d={deck} fill="url(#sk-namda)" />
      <path d={`M ${cx - b * 0.86} ${gy + 0.02 * tr} ${deckEdge({ ...g, b: b * 0.86, tipY: tipY - 0.07 * tr, gy: gy + 0.02 * tr }, -1)} ${deckEdge({ ...g, b: b * 0.86, tipY: tipY - 0.07 * tr, gy: gy + 0.02 * tr }, 1, true)}`}
        fill="none" stroke="#F1DDB6" strokeWidth={0.016 * tr} strokeDasharray={`${0.03 * tr} ${0.012 * tr}`} />
      <g transform={`translate(${medal.x} ${medal.y})`}>
        <path d={`M 0 ${-0.09 * tr} L ${0.2 * sw} 0 L 0 ${0.09 * tr} L ${-0.2 * sw} 0 Z`} fill="#F1DDB6" />
        <path d={`M 0 ${-0.06 * tr} L ${0.13 * sw} 0 L 0 ${0.06 * tr} L ${-0.13 * sw} 0 Z`} fill="#1E6F73" />
        <circle r={0.025 * tr} fill={FRINGE_GOLD} />
      </g>
      {variant === 'open' && <FootWell g={g} tr={tr} sw={sw} feetState={feetState} footDownKey={footDownKey} />}
      {/* The front of the seat: a carved walnut board the player sits behind. */}
      <rect x={cx - b * 0.98} y={gy - 0.075 * tr} width={b * 1.96} height={0.075 * tr} rx={0.02 * tr} fill={WALNUT} />
      <rect x={cx - b * 0.98} y={gy - 0.075 * tr} width={b * 1.96} height={0.012 * tr} fill={CARVED_GOLD} opacity={0.8} />
      <path d={Array.from({ length: 14 }, (_, i) => {
        const x = cx - b * 0.92 + (i * b * 1.84) / 13;
        return `M ${x} ${gy - 0.05 * tr} l ${0.012 * tr} ${0.018 * tr} l ${-0.012 * tr} ${0.018 * tr} l ${-0.012 * tr} ${-0.018 * tr} Z`;
      }).join(' ')} fill={CARVED_GOLD} opacity={0.7} />
      {/* Flowers for the market: marigolds, roses, lotus, heaped on beds of leaves. */}
      {beds.map((bd, i) => (
        <g key={`bed${i}`}>
          <ellipse cx={bd.x} cy={bd.y + bd.ry * 0.3} rx={bd.rx} ry={bd.ry} fill="#2A0A0A" opacity={0.28} />
          <ellipse cx={bd.x} cy={bd.y} rx={bd.rx} ry={bd.ry} fill="#2F6A34" />
          <ellipse cx={bd.x - bd.rx * 0.3} cy={bd.y - bd.ry * 0.25} rx={bd.rx * 0.5} ry={bd.ry * 0.4} fill="#4E8A44" opacity={0.7} />
        </g>
      ))}
      {flowers.map((f, i) => {
        if (f.kind === 'l') {
          return (
            <g key={i} transform={`translate(${f.x} ${f.y})`}>
              {[-50, -20, 20, 50].map(a => <ellipse key={a} cx={0} cy={-f.rad * 0.9} rx={f.rad * 0.45} ry={f.rad} transform={`rotate(${a})`} fill={LOTUS_PINK} stroke={LOTUS_DEEP} strokeWidth={0.4} />)}
              <ellipse cx={0} cy={-f.rad} rx={f.rad * 0.4} ry={f.rad * 1.05} fill="#FFD3E0" />
            </g>
          );
        }
        const fill = f.kind === 'm' ? 'url(#sk-marigold)' : f.kind === 'r' ? 'url(#sk-rose)' : 'url(#sk-yellow)';
        return (
          <g key={i}>
            <circle cx={f.x} cy={f.y + f.rad * 0.25} r={f.rad} fill="#2A0A0A" opacity={0.3} />
            <circle cx={f.x} cy={f.y} r={f.rad} fill={fill} />
            <circle cx={f.x} cy={f.y} r={f.rad * 0.72} fill="none" stroke={f.kind === 'r' ? '#8E1430' : '#C2600E'} strokeWidth={Math.max(0.6, f.rad * 0.16)}
              strokeDasharray={`${f.rad * 0.22} ${f.rad * 0.18}`} opacity={0.55} />
            <circle cx={f.x - f.rad * 0.25} cy={f.y - f.rad * 0.3} r={f.rad * 0.3} fill="#FFFFFF" opacity={0.18} />
          </g>
        );
      })}
      {/* The baskets brought aboard. */}
      {basketSpots.slice(0, Math.min(baskets, basketSpots.length)).map((p, i) => (
        <g key={i} className="sk-pop" style={{ animationDelay: '0.75s' }}>
          <g transform={`translate(${p.x} ${p.y})`}>
            <ellipse cx={0} cy={bs * 0.38} rx={bs * 0.62} ry={bs * 0.16} fill="#2A0A0A" opacity={0.35} />
            <path d={`M ${-bs * 0.5} ${-bs * 0.05} L ${bs * 0.5} ${-bs * 0.05} L ${bs * 0.38} ${bs * 0.36} L ${-bs * 0.38} ${bs * 0.36} Z`} fill="#B8843E" />
            <path d={`M ${-bs * 0.45} ${bs * 0.08} L ${bs * 0.45} ${bs * 0.08} M ${-bs * 0.42} ${bs * 0.2} L ${bs * 0.42} ${bs * 0.2}`} stroke="#7A5220" strokeWidth={0.8} />
            <circle cx={-bs * 0.22} cy={-bs * 0.1} r={bs * 0.17} fill="url(#sk-marigold)" />
            <circle cx={bs * 0.18} cy={-bs * 0.12} r={bs * 0.17} fill="url(#sk-rose)" />
            <circle cx={0} cy={-bs * 0.24} r={bs * 0.15} fill="url(#sk-marigold)" />
          </g>
        </g>
      ))}
      {/* The prow, swept up, its brass finial catching the light. */}
      <path d={`M ${cx - 0.035 * sw} ${tipY + 0.03 * tr} C ${cx - 0.05 * sw} ${tipY - 0.14 * tr}, ${cx + 0.0 * sw} ${tipY - 0.27 * tr}, ${cx + 0.07 * sw} ${tipY - 0.36 * tr}
               L ${cx + 0.11 * sw} ${tipY - 0.345 * tr} C ${cx + 0.05 * sw} ${tipY - 0.26 * tr}, ${cx + 0.035 * sw} ${tipY - 0.13 * tr}, ${cx + 0.035 * sw} ${tipY + 0.03 * tr} Z`}
        fill="url(#sk-stem)" />
      <path d={`M ${cx + 0.0 * sw} ${tipY - 0.02 * tr} C ${cx - 0.01 * sw} ${tipY - 0.14 * tr}, ${cx + 0.03 * sw} ${tipY - 0.26 * tr}, ${cx + 0.085 * sw} ${tipY - 0.345 * tr}`}
        stroke={CARVED_GOLD} strokeWidth={Math.max(1, 0.008 * tr)} fill="none" opacity={0.85} />
      <circle cx={cx + 0.095 * sw} cy={tipY - 0.375 * tr} r={0.026 * tr} fill="#E9C46A" stroke="#8A6420" strokeWidth={0.6} />
      <circle cx={cx + 0.088 * sw} cy={tipY - 0.383 * tr} r={0.008 * tr} fill="#FFF6D8" />
    </g>
  );
}

// ---------------------------------------------------------------------------
// The canopy
// ---------------------------------------------------------------------------

function Canopy({ r, serif, windy = false, rolled = false }: { r: ScreenRig; serif: string; windy?: boolean; rolled?: boolean }) {
  const { cx, tr, sw, gunwaleY: gy } = r;
  const px = r.post;
  const boardH = 0.16 * tr;
  const y1 = r.roofY;
  const y0 = y1 - boardH;
  const ext = 0.12 * sw;
  const x0 = cx - px - ext;
  const x1 = cx + px + ext;
  const n = Math.max(8, Math.round((x1 - x0) / (0.1 * sw)));
  const scW = (x1 - x0) / n;
  const tieY = Math.min(gy - 0.2 * tr, r.shoulderY + 0.15 * tr);
  const postW = 0.065 * sw;
  const curtain = (s: 1 | -1) => {
    const pIn = cx + s * (px + postW * 0.6);
    const pOut = cx + s * (px + 0.5 * sw);
    const tie = cx + s * (px + 0.12 * sw);
    return `M ${pIn} ${y1} L ${pOut} ${y1} C ${pOut - s * 0.05 * sw} ${y1 + (tieY - y1) * 0.5}, ${tie + s * 0.1 * sw} ${tieY - 0.1 * tr}, ${tie + s * 0.02 * sw} ${tieY}
            C ${tie + s * 0.16 * sw} ${tieY + 0.18 * tr}, ${cx + s * (px + 0.36 * sw)} ${gy - 0.12 * tr}, ${cx + s * (px + 0.4 * sw)} ${gy}
            L ${cx + s * (px + 0.1 * sw)} ${gy} C ${tie} ${tieY + 0.2 * tr}, ${tie - s * 0.03 * sw} ${tieY + 0.05 * tr}, ${tie - s * 0.02 * sw} ${tieY}
            C ${tie - s * 0.02 * sw} ${tieY - 0.2 * tr}, ${pIn} ${y1 + (tieY - y1) * 0.3}, ${pIn} ${y1} Z`;
  };
  return (
    <g>
      <defs>
        <linearGradient id="sk-curtain" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={CANOPY_RED_DEEP} />
          <stop offset="0.3" stopColor={CANOPY_RED} />
          <stop offset="0.55" stopColor="#C2384A" />
          <stop offset="0.8" stopColor={CANOPY_RED} />
          <stop offset="1" stopColor={CANOPY_RED_DEEP} />
        </linearGradient>
        <linearGradient id="sk-board" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7A1626" />
          <stop offset="1" stopColor="#4E0C17" />
        </linearGradient>
        <linearGradient id="sk-roof" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5F0F1A" />
          <stop offset="1" stopColor="#9E1F2E" />
        </linearGradient>
        <linearGradient id="sk-post" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={WALNUT_DEEP} />
          <stop offset="0.45" stopColor="#A87346" />
          <stop offset="1" stopColor={WALNUT_DEEP} />
        </linearGradient>
      </defs>
      {/* At the market the curtains are rolled up under the roof, so the boatman can see over the crowd. */}
      {rolled && ([-1, 1] as const).map(s => {
        const xa = cx + s * (px + postW * 0.6);
        const xb = cx + s * (px + 0.46 * sw);
        const lo = Math.min(xa, xb);
        const w = Math.abs(xb - xa);
        const h = 0.075 * tr;
        return (
          <g key={`roll${s}`}>
            <rect x={lo} y={y1 + 0.01 * tr} width={w} height={h} rx={h / 2} fill="url(#sk-curtain)" />
            <rect x={lo} y={y1 + 0.01 * tr} width={w} height={h} rx={h / 2} fill="none" stroke={FRINGE_GOLD} strokeWidth={Math.max(0.8, 0.008 * tr)} opacity={0.8} />
            {[0.3, 0.7].map(f => (
              <g key={f}>
                <path d={`M ${lo + w * f} ${y1} L ${lo + w * f} ${y1 + h + 0.03 * tr}`} stroke={FRINGE_GOLD} strokeWidth={Math.max(1, 0.012 * tr)} />
                <circle cx={lo + w * f} cy={y1 + h + 0.04 * tr} r={0.014 * tr} fill={FRINGE_GOLD} />
              </g>
            ))}
          </g>
        );
      })}
      {/* Curtains, tied back at each post with a gold cord (flapping in the wind on the open lake). */}
      {!rolled && ([-1, 1] as const).map(s => (
        <g key={s} className={windy ? 'skb-curtain' : undefined}
          style={windy ? ({ ['--s' as string]: s, animationDelay: s > 0 ? '-0.9s' : '0s' } as React.CSSProperties) : undefined}>
          <path d={curtain(s)} fill="url(#sk-curtain)" />
          <path d={curtain(s)} fill="none" stroke={FRINGE_GOLD} strokeWidth={Math.max(1, 0.012 * tr)} opacity={0.8} />
          <ellipse cx={cx + s * (px + 0.13 * sw)} cy={tieY} rx={0.07 * sw} ry={0.02 * tr} fill={FRINGE_GOLD} />
          <path d={`M ${cx + s * (px + 0.13 * sw)} ${tieY} l ${s * 0.02 * sw} ${0.09 * tr}`} stroke={FRINGE_GOLD} strokeWidth={Math.max(1, 0.012 * tr)} />
          <circle cx={cx + s * (px + 0.15 * sw)} cy={tieY + 0.1 * tr} r={0.018 * tr} fill={FRINGE_GOLD} />
        </g>
      ))}
      {/* Carved posts on the deck's corners. */}
      {([-1, 1] as const).map(s => {
        const x = cx + s * px;
        return (
          <g key={s}>
            <rect x={x - postW / 2} y={y1} width={postW} height={gy - y1} fill="url(#sk-post)" />
            {[0.12, 0.42, 0.72].map(v => (
              <g key={v}>
                <ellipse cx={x} cy={y1 + (gy - y1) * v} rx={postW * 0.85} ry={0.018 * tr} fill="#6A3D20" />
                <ellipse cx={x} cy={y1 + (gy - y1) * v - 0.006 * tr} rx={postW * 0.7} ry={0.008 * tr} fill={CARVED_GOLD} opacity={0.7} />
              </g>
            ))}
          </g>
        );
      })}
      {/* The roof's cloth, going back over the seat. */}
      <path d={`M ${x0} ${y0} L ${x1} ${y0} L ${cx + px * 0.86} ${y0 - 0.1 * tr} L ${cx - px * 0.86} ${y0 - 0.1 * tr} Z`} fill="url(#sk-roof)" />
      {Array.from({ length: 6 }, (_, i) => {
        const f = (i + 0.5) / 6;
        const xa = x0 + (x1 - x0) * f;
        const xb = cx - px * 0.86 + px * 1.72 * f;
        return <path key={i} d={`M ${xa} ${y0} L ${xb} ${y0 - 0.1 * tr}`} stroke={FRINGE_GOLD} strokeWidth={Math.max(0.8, 0.008 * tr)} opacity={0.55} />;
      })}
      {/* The painted name board. */}
      <rect x={x0} y={y0} width={x1 - x0} height={boardH} fill="url(#sk-board)" />
      <rect x={x0} y={y0} width={x1 - x0} height={boardH} fill="none" stroke={FRINGE_GOLD} strokeWidth={Math.max(1, 0.012 * tr)} />
      <rect x={x0 + 0.02 * sw} y={y0 + 0.02 * tr} width={x1 - x0 - 0.04 * sw} height={boardH - 0.04 * tr} fill="none" stroke={FRINGE_GOLD} strokeOpacity={0.55} strokeWidth={Math.max(0.6, 0.005 * tr)} />
      {[-1, 1].map(s => (
        <g key={s} transform={`translate(${cx + s * (px * 0.78)} ${y0 + boardH / 2})`}>
          {[0, 72, 144, 216, 288].map(a => (
            <ellipse key={a} cx={0} cy={-0.022 * tr} rx={0.011 * tr} ry={0.022 * tr} transform={`rotate(${a})`} fill="#F28C9E" />
          ))}
          <circle r={0.012 * tr} fill={FRINGE_GOLD} />
        </g>
      ))}
      <text x={cx} y={y0 + boardH * 0.66} textAnchor="middle" fontFamily={`${serif}, Georgia, serif`} fontWeight={700}
        fontSize={Math.max(9, boardH * 0.5)} fill="#FBE6B0" letterSpacing={Math.max(0.5, boardH * 0.06)}>
        GUL-E-DAL
      </text>
      {/* The fringe and its tassels. */}
      <path d={Array.from({ length: n }, (_, i) => `M ${x0 + i * scW} ${y1} q ${scW / 2} ${0.09 * tr} ${scW} 0`).join(' ')} fill={CANOPY_RED} stroke={FRINGE_GOLD} strokeWidth={Math.max(0.8, 0.008 * tr)} />
      <g className={windy ? 'skb-tassels' : 'sk-tassels'}>
        {Array.from({ length: n + 1 }, (_, i) => {
          const x = x0 + i * scW;
          return (
            <g key={i}>
              <path d={`M ${x} ${y1} L ${x} ${y1 + 0.05 * tr}`} stroke={FRINGE_GOLD} strokeWidth={Math.max(0.8, 0.006 * tr)} />
              <path d={`M ${x - 0.012 * tr} ${y1 + 0.05 * tr} L ${x + 0.012 * tr} ${y1 + 0.05 * tr} L ${x + 0.006 * tr} ${y1 + 0.1 * tr} L ${x - 0.006 * tr} ${y1 + 0.1 * tr} Z`} fill={FRINGE_GOLD} />
            </g>
          );
        })}
      </g>
    </g>
  );
}

// ---------------------------------------------------------------------------
// The floating market: the boat's lantern and its garlands
// ---------------------------------------------------------------------------

/**
 * A hurricane lantern hanging from the canopy roof's corner on the screen's
 * right, just outside the post (well clear of the paddle's sweep), swinging
 * gently; its warm light falls over the player.
 */
function BoatLantern({ r }: { r: ScreenRig }) {
  const { cx, tr, sw } = r;
  const x = cx + r.post + 0.07 * sw;
  const y0 = r.roofY;
  const y = y0 + 0.62 * tr;
  const s = Math.max(0.6, sw / 62);
  return (
    <g data-boat-lantern="">
      <defs>
        <radialGradient id="skt-halo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFE2A0" stopOpacity={0.6} />
          <stop offset="0.2" stopColor="#FFB45A" stopOpacity={0.24} />
          <stop offset="0.6" stopColor="#F28A3A" stopOpacity={0.06} />
          <stop offset="1" stopColor="#F28A3A" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="skt-glass" cx="0.5" cy="0.55" r="0.55">
          <stop offset="0" stopColor="#FFF4C8" />
          <stop offset="0.45" stopColor="#FFC45A" />
          <stop offset="1" stopColor="#E0782A" />
        </radialGradient>
      </defs>
      {/* Its light over the boat and the player. */}
      <circle className="skt-flicker" cx={x} cy={y} r={1.9 * sw} fill="url(#skt-halo)" />
      <g className="skt-swing">
        <path d={`M ${x} ${y0} L ${x} ${y - 14 * s}`} stroke="#2E2418" strokeWidth={Math.max(0.8, 0.9 * s)} />
        <g transform={`translate(${x} ${y}) scale(${s})`}>
          <path d="M0 -14 L 0 -10" stroke="#3A2E22" strokeWidth={0.9} />
          <path d="M-3.2 -10.4 C -3.2 -13, 3.2 -13, 3.2 -10.4" stroke="#5A4630" strokeWidth={0.9} fill="none" />
          <path d="M-4.4 -8.4 L 4.4 -8.4 L 3.2 -10.4 L -3.2 -10.4 Z" fill="#7A6040" />
          <path d="M-4.6 6.4 L 4.6 6.4 L 3.6 9 L -3.6 9 Z" fill="#7A6040" />
          <ellipse cx={0} cy={-1} rx={4.2} ry={7.2} fill="url(#skt-glass)" />
          <path d="M-4.6 -8.4 L -4.6 6.4 M 4.6 -8.4 L 4.6 6.4" stroke="#4A3A26" strokeWidth={0.8} />
          <g className="skt-flame">
            <path d="M0 -4.6 C 2 -1.6, 1.8 2, 0 2.6 C -1.8 2, -2 -1.6, 0 -4.6 Z" fill="#FFFBE8" />
          </g>
          <ellipse cx={-1.6} cy={-3} rx={0.9} ry={3.6} fill="#FFFFFF" opacity={0.35} />
        </g>
      </g>
    </g>
  );
}

/** Marigold garlands wound round both canopy posts, from the roof to the deck. */
function PostGarlands({ r }: { r: ScreenRig }) {
  const { cx, tr, sw, gunwaleY: gy } = r;
  const y1 = r.roofY;
  const bead = Math.max(2.2, 0.05 * sw);
  return (
    <g>
      {([-1, 1] as const).map(side => {
        const x = cx + side * r.post;
        const n = Math.max(6, Math.floor((gy - y1) / (bead * 1.7)));
        return (
          <g key={side}>
            {Array.from({ length: n }, (_, i) => {
              const f = i / Math.max(1, n - 1);
              const wob = Math.sin(f * Math.PI * 6) * 0.055 * sw;
              const c = i % 7 === 3 ? ROSE : i % 2 ? '#FFC93A' : MARIGOLD;
              return <circle key={i} cx={x + wob} cy={y1 + 0.04 * tr + f * (gy - y1 - 0.06 * tr)} r={bead} fill={c} stroke="#9A4A0E" strokeWidth={0.4} />;
            })}
          </g>
        );
      })}
    </g>
  );
}

// ---------------------------------------------------------------------------
// The open lake: the foot well and the spray
// ---------------------------------------------------------------------------

/**
 * The foot well in front of the seat, where the player's feet are: a sunken
 * walnut floor with the lake water that has splashed in. It sloshes gently
 * while the feet are held up, ripples while a foot is in it, and throws up a
 * splash when a foot goes down.
 */
function FootWell({ g, tr, sw, feetState, footDownKey }: { g: HullGeom; tr: number; sw: number; feetState?: FeetState; footDownKey: number }) {
  const { cx, gy, b, tipY } = g;
  const t1 = 0.21;
  const y0 = gy + 0.005 * tr;
  const y1 = gy + (tipY - gy) * t1;
  const h0 = b * 0.8;
  const h1 = b * (1 - t1) * 0.74;
  const well = `M ${cx - h0} ${y0} L ${cx + h0} ${y0} C ${cx + h0} ${y0 + (y1 - y0) * 0.6}, ${cx + h1 * 1.02} ${y1}, ${cx + h1 * 0.7} ${y1}
                L ${cx - h1 * 0.7} ${y1} C ${cx - h1 * 1.02} ${y1}, ${cx - h0} ${y0 + (y1 - y0) * 0.6}, ${cx - h0} ${y0} Z`;
  const wy = y0 + (y1 - y0) * 0.52;
  const ww = h1 * 0.92;
  const down = feetState === 'down';
  // The splash: drops thrown up and out from where the feet are.
  const drops = useMemo(() => {
    const rr = rand(4242);
    return Array.from({ length: 14 }, (_, i) => {
      const a = Math.PI * (0.12 + 0.76 * (i / 13)) + (rr() - 0.5) * 0.2;
      const d = sw * (0.25 + rr() * 0.45);
      return { x: cx + (i % 2 ? 0.18 : -0.18) * sw + (rr() - 0.5) * sw * 0.2, sx: -Math.cos(a) * d, sy: -Math.sin(a) * d * 1.1, r: Math.max(1.4, tr * (0.008 + rr() * 0.012)) };
    });
  }, [cx, sw, tr]);
  return (
    <g data-foot-well={feetState ?? 'unseen'}>
      <defs>
        <linearGradient id="skb-wellwood" x1="0" y1={y0} x2="0" y2={y1} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1A0E08" />
          <stop offset="1" stopColor="#3E2416" />
        </linearGradient>
        <linearGradient id="skb-wellwater" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7FC0D2" stopOpacity={0.95} />
          <stop offset="1" stopColor="#2D6E84" stopOpacity={0.95} />
        </linearGradient>
        <clipPath id="skb-wellclip"><path d={well} /></clipPath>
      </defs>
      <path d={well} fill="url(#skb-wellwood)" />
      <g clipPath="url(#skb-wellclip)">
        {/* Floor boards. */}
        {[-0.5, -0.17, 0.17, 0.5].map(u => <path key={u} d={`M ${cx + u * h0} ${y0} L ${cx + u * h1 * 0.9} ${y1}`} stroke="#5A3420" strokeWidth={Math.max(0.8, 0.008 * tr)} opacity={0.8} />)}
        {/* The water that splashed in, sloshing. */}
        <g className="skb-slosh" style={{ ['--a' as string]: Math.max(2, sw * 0.04) } as React.CSSProperties}>
          <ellipse cx={cx} cy={wy} rx={ww} ry={(y1 - y0) * 0.36} fill="url(#skb-wellwater)" />
          <path d={`M ${cx - ww * 0.8} ${wy - (y1 - y0) * 0.12} q ${ww * 0.4} ${-(y1 - y0) * 0.1} ${ww * 0.8} 0 t ${ww * 0.8} 0`} stroke="#E6F6FA" strokeWidth={Math.max(1, 0.009 * tr)} strokeOpacity={0.7} fill="none" strokeLinecap="round" />
          <ellipse cx={cx - ww * 0.35} cy={wy - (y1 - y0) * 0.1} rx={ww * 0.22} ry={(y1 - y0) * 0.06} fill="#FFFFFF" opacity={0.35} />
        </g>
        {/* A foot in the water: rings spreading round it. */}
        {down && [-0.2, 0.2].map(u => (
          <ellipse key={u} className="skb-ring-loop" cx={cx + u * sw} cy={wy} rx={sw * 0.16} ry={(y1 - y0) * 0.14}
            fill="none" stroke="#E6F6FA" strokeWidth={Math.max(1, 0.008 * tr)} />
        ))}
      </g>
      <path d={well} fill="none" stroke={CARVED_GOLD} strokeWidth={Math.max(0.8, 0.008 * tr)} opacity={0.6} />
      {footDownKey > 0 && (
        <g key={footDownKey}>
          <ellipse className="skb-ring" cx={cx} cy={wy} rx={ww * 0.7} ry={(y1 - y0) * 0.3} fill="none" stroke="#FFFFFF" strokeWidth={Math.max(1.4, 0.012 * tr)} />
          {drops.map((d, i) => (
            <circle key={i} className="skb-splash" cx={d.x} cy={wy} r={d.r} fill="#E8F7FB"
              style={{ ['--sx' as string]: `${d.sx}px`, ['--sy' as string]: `${d.sy}px`, animationDelay: `${(i % 4) * 25}ms` } as React.CSSProperties} />
          ))}
        </g>
      )}
    </g>
  );
}

/** Spray bursting up where the chop meets the bow, every few seconds. */
function Spray({ r }: { r: ScreenRig }) {
  const g = hullGeom(r);
  const bursts = useMemo(() => {
    const rr = rand(Math.round(r.cx * 5 + r.waterY));
    const at = [
      { x: g.cx + g.b * 0.92, y: g.wy + 0.02 * r.tr, dir: 1, delay: 0 },
      { x: g.cx - g.b * 0.9, y: g.wy + 0.04 * r.tr, dir: -1, delay: -2.3 },
      { x: g.cx + g.b * 0.3, y: g.footY - 0.04 * r.tr, dir: 1, delay: -4.4 },
    ];
    return at.map(a => ({
      ...a,
      drops: Array.from({ length: 10 }, () => ({
        dx: (rr() - 0.5) * r.sw * 0.3, sx: a.dir * r.sw * (0.1 + rr() * 0.4), sy: -r.tr * (0.12 + rr() * 0.34), rad: Math.max(1.2, r.tr * (0.006 + rr() * 0.012)),
      })),
    }));
  }, [g.cx, g.b, g.wy, g.footY, r.cx, r.waterY, r.sw, r.tr]);
  return (
    <g>
      {bursts.map((bu, i) => (
        <g key={i}>
          {bu.drops.map((d, j) => (
            <circle key={j} className="skb-spray" cx={bu.x + d.dx} cy={bu.y} r={d.rad} fill="#F2FBFD"
              style={{ ['--sx' as string]: `${d.sx}px`, ['--sy' as string]: `${d.sy}px`, animationDelay: `${bu.delay + j * 0.03}s` } as React.CSSProperties} />
          ))}
        </g>
      ))}
    </g>
  );
}

// ---------------------------------------------------------------------------
// The things on the water
// ---------------------------------------------------------------------------

function BasketArt() {
  return (
    <svg viewBox="0 0 100 80" width="100%" height="100%" aria-hidden="true" style={{ overflow: 'visible' }}>
      <defs>
        <radialGradient id="ski-mg" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stopColor="#FFD35A" /><stop offset="0.6" stopColor={MARIGOLD} /><stop offset="1" stopColor="#C2600E" /></radialGradient>
        <radialGradient id="ski-rs" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stopColor="#F2687E" /><stop offset="0.6" stopColor={ROSE} /><stop offset="1" stopColor="#7E1026" /></radialGradient>
        <linearGradient id="ski-wk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#D9A257" /><stop offset="1" stopColor="#8A5A26" /></linearGradient>
        <radialGradient id="ski-ring" cx="0.5" cy="0.5" r="0.5"><stop offset="0.6" stopColor="#E8F6F4" stopOpacity={0} /><stop offset="0.85" stopColor="#E8F6F4" stopOpacity={0.5} /><stop offset="1" stopColor="#E8F6F4" stopOpacity={0} /></radialGradient>
      </defs>
      <ellipse cx={50} cy={70} rx={50} ry={9} fill="url(#ski-ring)" />
      <ellipse cx={50} cy={70} rx={36} ry={6} fill="#0A1E24" opacity={0.45} />
      <path d="M14 38 L86 38 L76 70 L24 70 Z" fill="url(#ski-wk)" />
      {[44, 51, 58, 65].map(y => <path key={y} d={`M${16 + (y - 38) * 0.3} ${y} L${84 - (y - 38) * 0.3} ${y}`} stroke="#6E4418" strokeWidth={1.4} opacity={0.7} />)}
      {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${20 + i * 7.5} 38 L${26 + i * 6} 70`} stroke="#F1C989" strokeWidth={1} opacity={0.5} />)}
      <ellipse cx={50} cy={38} rx={37} ry={6} fill="#B8843E" stroke="#6E4418" strokeWidth={1.2} />
      {[[30, 30, 9, 'mg'], [48, 26, 10, 'mg'], [66, 30, 9, 'rs'], [39, 20, 8, 'rs'], [58, 18, 8.5, 'mg'], [24, 36, 7, 'rs'], [75, 36, 7, 'mg']].map(([x, y, r, k], i) => (
        <g key={i}>
          <circle cx={x as number} cy={(y as number) + 1.5} r={r as number} fill="#3A0A0A" opacity={0.25} />
          <circle cx={x as number} cy={y as number} r={r as number} fill={`url(#ski-${k})`} />
        </g>
      ))}
      <g transform="translate(50 12)">
        {[-45, -15, 15, 45].map(a => <ellipse key={a} cx={0} cy={-8} rx={4.5} ry={10} transform={`rotate(${a})`} fill={LOTUS_PINK} stroke={LOTUS_DEEP} strokeWidth={0.6} />)}
        <ellipse cx={0} cy={-9} rx={4} ry={10.5} fill="#FFD3E0" />
      </g>
      <path d="M18 34 Q 10 30 8 22 Q 16 24 22 32 Z" fill={LOTUS_LEAF} />
      <path d="M82 34 Q 92 30 93 22 Q 85 24 78 32 Z" fill={LOTUS_LEAF} />
    </svg>
  );
}

function LotusBedArt() {
  return (
    <svg viewBox="0 0 140 72" width="100%" height="100%" aria-hidden="true" style={{ overflow: 'visible' }}>
      <defs>
        <radialGradient id="skl-pad" cx="0.4" cy="0.35" r="0.75"><stop offset="0" stopColor="#7DB063" /><stop offset="1" stopColor={LOTUS_LEAF_DEEP} /></radialGradient>
        <linearGradient id="skl-pt" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={LOTUS_DEEP} /><stop offset="1" stopColor="#FFD3E0" /></linearGradient>
      </defs>
      <ellipse cx={70} cy={62} rx={70} ry={10} fill="#0A1E24" opacity={0.35} />
      {[[30, 54, 24], [72, 60, 28], [110, 53, 22], [52, 44, 18], [92, 42, 17]].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <path d={`M0 0 L ${s} ${-s * 0.06} A ${s} ${s * 0.38} 0 1 1 ${s} ${s * 0.06} Z`} fill="url(#skl-pad)" transform={`rotate(${i * 67})`} />
          <path d={`M ${-s * 0.8} 0 L ${s * 0.8} 0 M 0 ${-s * 0.3} L 0 ${s * 0.3}`} stroke="#A8CC88" strokeWidth={0.8} opacity={0.5} />
        </g>
      ))}
      {[[50, 36, 1], [95, 33, 0.85]].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
          <path d="M0 6 L 0 14" stroke={LOTUS_LEAF_DEEP} strokeWidth={2} />
          {[-60, -30, 0, 30, 60].map(a => <ellipse key={a} cx={0} cy={-6} rx={5} ry={12} transform={`rotate(${a})`} fill="url(#skl-pt)" stroke={LOTUS_DEEP} strokeWidth={0.5} />)}
          {[-20, 20].map(a => <ellipse key={a} cx={0} cy={-8} rx={4.5} ry={11} transform={`rotate(${a})`} fill="#FFDCE6" />)}
          <ellipse cx={0} cy={-1} rx={4} ry={2} fill="#F7D36A" />
        </g>
      ))}
      <g transform="translate(73 26)">
        <path d="M0 12 Q -2 18 0 26" stroke={LOTUS_LEAF_DEEP} strokeWidth={1.8} fill="none" />
        <path d="M0 -6 C 6 -2, 6 8, 0 12 C -6 8, -6 -2, 0 -6 Z" fill="url(#skl-pt)" />
      </g>
    </svg>
  );
}

/** A vegetable seller's little shikara, side on, bow toward `flip` (+1 the screen's right); at the market, a lantern on a pole. */
function SellerBoatArt({ flip, lantern = false }: { flip: 1 | -1; lantern?: boolean }) {
  return (
    <svg viewBox="0 0 200 92" width="100%" height="100%" aria-hidden="true" style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id="skb-hull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={WALNUT_LIGHT} /><stop offset="1" stopColor={WALNUT_DEEP} /></linearGradient>
        <radialGradient id="skb-pump" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stopColor="#FFB45A" /><stop offset="1" stopColor="#C2560E" /></radialGradient>
      </defs>
      <g transform={flip === -1 ? 'translate(200 0) scale(-1 1)' : undefined}>
        <ellipse cx={100} cy={80} rx={96} ry={8} fill="#0A1E24" opacity={0.4} />
        {/* Cargo: greens, pumpkins and lotus-stem bundles. */}
        {[[76, 56, 14], [96, 52, 16], [116, 56, 13]].map(([x, y, r], i) => <ellipse key={i} cx={x} cy={y} rx={r} ry={r * 0.6} fill={i === 1 ? '#4E8A3A' : '#3F7A32'} />)}
        {[[88, 58], [108, 60]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={7} fill="url(#skb-pump)" />)}
        <path d="M120 60 L 140 50 M 123 62 L 143 53 M 126 63 L 146 56" stroke="#D9C79A" strokeWidth={3} strokeLinecap="round" />
        {/* The seller, in a brown pheran and skull cap, paddling at the stern. */}
        <path d="M44 66 C 42 46, 48 36, 56 34 C 64 36, 68 46, 66 66 Z" fill="#6B4A36" />
        <path d="M48 52 L 64 52" stroke="#C9A97A" strokeWidth={1.2} opacity={0.6} />
        <circle cx={56} cy={28} r={7} fill="#C99B76" />
        <path d="M49 25 C 50 18, 62 18, 63 25 Z" fill="#F2EFE6" />
        <path d="M51 31 C 54 36, 58 36, 61 31" stroke="#5A4030" strokeWidth={2.4} fill="none" />
        <path d="M66 46 L 34 84" stroke="#8A5A36" strokeWidth={2.6} strokeLinecap="round" />
        <path d="M34 84 C 26 86, 24 94, 30 96 C 36 94, 38 88, 34 84 Z" fill="#7A4A28" />
        {/* The hull, low, its ends swept up. */}
        <path d="M6 58 C 30 74, 160 76, 194 52 L 190 60 C 160 82, 40 82, 10 64 Z" fill="url(#skb-hull)" />
        <path d="M8 60 C 34 74, 160 76, 192 55" stroke={CARVED_GOLD} strokeWidth={1.6} fill="none" opacity={0.85} />
        <path d="M194 52 C 198 46, 199 42, 196 38" stroke={WALNUT} strokeWidth={4} strokeLinecap="round" fill="none" />
        <path d="M14 70 C 40 84, 160 84, 186 64" stroke="#E8F6F4" strokeOpacity={0.5} strokeWidth={1.2} fill="none" />
        {lantern && (
          <g>
            <circle className="skt-flicker" cx={168} cy={26} r={26} fill="url(#skt-halo)" />
            <path d="M160 62 L 160 14 L 168 14 L 168 18" stroke="#8A6A3A" strokeWidth={2} fill="none" strokeLinecap="round" />
            <path d="M164.6 19 L 171.4 19 L 170.6 33 L 165.4 33 Z" fill="#FFC45A" stroke="#5A4630" strokeWidth={1} />
            <path d="M168 23 C 169.4 25, 169.2 28, 168 29 C 166.8 28, 166.6 25, 168 23 Z" fill="#FFFBE8" />
          </g>
        )}
      </g>
    </svg>
  );
}

interface ItemEntry {
  key: number;
  side: Side;
  kind: CueKind;
  state: 'pending' | 'made' | 'missed';
}

function itemClass(e: ItemEntry): string {
  if (e.state === 'pending') return 'sk-in';
  if (e.state === 'made') return e.kind === 'basket' ? 'sk-aboard' : e.kind === 'boat' ? 'sk-glideby' : 'sk-past';
  return e.kind === 'basket' ? 'sk-driftaway' : 'sk-bump';
}

function CueItems({ r, cueKey, cueSide, cueKind, cueState, baskets, variant }: {
  r: ScreenRig; cueKey: number; cueSide: Side | null; cueKind: CueKind | null; cueState: 'pending' | 'made' | 'missed' | null; baskets: number;
  variant: ShikaraBoatVariant;
}) {
  const [items, setItems] = useState<ItemEntry[]>([]);
  useEffect(() => {
    if (!cueKey || !cueSide || !cueKind || !cueState) return;
    setItems(prev => {
      const i = prev.findIndex(e => e.key === cueKey);
      if (i >= 0) {
        if (prev[i].state === cueState) return prev;
        const next = prev.slice();
        next[i] = { ...prev[i], state: cueState };
        return next;
      }
      return [...prev, { key: cueKey, side: cueSide, kind: cueKind, state: cueState }].slice(-3);
    });
  }, [cueKey, cueSide, cueKind, cueState]);

  const { cx, sw, tr } = r;
  const g = hullGeom(r);
  return (
    <>
      {items.map(e => {
        // The player's left shows on the screen's left.
        const dir = e.side === 'left' ? -1 : 1;
        const width = sw * (e.kind === 'basket' ? 0.82 : e.kind === 'lotus' ? 1.25 : 1.9);
        const height = width * (e.kind === 'basket' ? 0.8 : e.kind === 'lotus' ? 0.52 : 0.46);
        const x = cx + dir * (r.beam + 0.18 * sw + width * 0.5);
        const y = r.waterY + 0.3 * tr;
        // Where a basket lands on the foredeck.
        const rows = basketRows(variant);
        const slot = Math.max(0, baskets - 1);
        const row = slot < rows[0][1] ? 0 : 1;
        const t = rows[row][0];
        const nRow = rows[row][1];
        const idx = row === 0 ? slot : Math.min(slot - rows[0][1], rows[1][1] - 1);
        const half = r.beam * (1 - t) * 0.62;
        const tx = cx - half + (2 * half * (idx + 0.5)) / nRow - x;
        const ty = g.gy + (g.tipY - g.gy) * t - y;
        return (
          <div key={e.key} className={`sk-item ${itemClass(e)}`} data-item={e.kind} data-state={e.state}
            style={{
              left: x - width / 2, top: y - height * 0.75, width, height,
              ['--dir' as string]: dir, ['--tx' as string]: `${tx}px`, ['--ty' as string]: `${ty}px`, ['--lift' as string]: `${0.5 * tr}px`,
            } as React.CSSProperties}>
            <div className="sk-item-inner">
              {e.kind === 'basket' ? <BasketArt /> : e.kind === 'lotus' ? <LotusBedArt /> : <SellerBoatArt flip={dir as 1 | -1} lantern={variant === 'market'} />}
            </div>
          </div>
        );
      })}
    </>
  );
}

// ---------------------------------------------------------------------------
// The kingfisher
// ---------------------------------------------------------------------------

function KingfisherArt() {
  return (
    <svg viewBox="0 0 64 44" width="100%" height="100%" aria-hidden="true" style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id="skk-back" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3FD0F0" /><stop offset="1" stopColor={KINGFISHER_BLUE} /></linearGradient>
        <linearGradient id="skk-breast" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFA552" /><stop offset="1" stopColor={KINGFISHER_ORANGE} /></linearGradient>
      </defs>
      <path d="M22 40 L 22 44 M 28 40 L 28 44" stroke="#E2543A" strokeWidth={1.8} strokeLinecap="round" />
      {/* Tail, body, wing. */}
      <path d="M14 30 L 2 38 L 6 40 L 18 34 Z" fill="#1774A8" />
      <path d="M16 30 C 14 20, 22 12, 32 12 C 40 12, 42 22, 38 32 C 34 40, 20 41, 16 30 Z" fill="url(#skk-breast)" />
      <path d="M16 30 C 14 22, 20 14, 30 13 C 26 20, 26 28, 30 36 C 22 37, 17 34, 16 30 Z" fill="url(#skk-back)" />
      <path d="M20 22 C 23 20, 26 24, 24 28 M 22 28 C 25 27, 27 31, 25 33" stroke="#9EF0FF" strokeWidth={1} fill="none" opacity={0.8} />
      {/* Head, white throat, the long dark bill. */}
      <circle cx={34} cy={13} r={8.5} fill="url(#skk-back)" />
      <path d="M36 15 C 39 18, 40 20, 38 22 C 35 21, 34 18, 36 15 Z" fill="#FFFFFF" />
      <path d="M30 13 L 38 14 L 33 16 Z" fill={KINGFISHER_ORANGE} />
      <path d="M41 12 L 62 14 L 41 16 Z" fill="#1A1A1A" />
      <circle cx={37} cy={11} r={1.6} fill="#0A0A0A" />
      <circle cx={37.5} cy={10.5} r={0.5} fill="#FFFFFF" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The whole boat
// ---------------------------------------------------------------------------

export function ShikaraBoat(props: ShikaraBoatProps) {
  const { rig: r, missKey, baskets, tipLevel, tipSide, kingfisherOn, serif } = props;
  const variant = props.variant ?? 'canals';
  const open = variant === 'open';
  const market = variant === 'market';
  const g = hullGeom(r);
  // The boat lists gently toward the side the body tips to (the player's left shows on the screen's left).
  const list = tipLevel === 'calm' ? 0 : (tipLevel === 'sway' ? 1.1 : 2.3) * (tipSide === 'left' ? -1 : 1);
  const lastMiss = useRef(missKey);
  const [rockKey, setRockKey] = useState(0);
  useEffect(() => {
    if (missKey !== lastMiss.current) {
      lastMiss.current = missKey;
      setRockKey(k => k + 1);
    }
  }, [missKey]);
  const origin = `${r.cx}px ${r.waterY}px`;
  const kfW = r.sw * 0.62;
  return (
    <div className="sk-glide" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} data-testid="shikara-boat">
      <style dangerouslySetInnerHTML={{ __html: BOAT_CSS }} />
      <svg className="sk-boat" viewBox={`0 0 ${r.W} ${r.H}`} preserveAspectRatio="none" aria-hidden="true">
        {open ? <OpenLake r={r} /> : market ? <MarketLake r={r} /> : <Lake r={r} />}
        {/* Ripples spreading from the hull whenever the body tips. */}
        {tipLevel !== 'calm' && ([-1, 1] as const).map(s => (
          <ellipse key={s} className="sk-ripple" cx={r.cx + s * r.beam * 1.05} cy={r.waterY + 0.05 * r.tr} rx={r.sw * 0.5} ry={r.tr * 0.06}
            fill="none" stroke="#E8F6F4" strokeWidth={1.4} strokeOpacity={0.6} />
        ))}
        <g style={{ transform: `rotate(${list}deg)`, transformOrigin: origin, transition: 'transform 700ms cubic-bezier(.3,.6,.3,1)' }}>
          <g key={rockKey} className={rockKey > 0 ? 'sk-rocking' : undefined} style={{ transformOrigin: origin }}>
            <g className={open ? 'skb-chop' : 'sk-bobbing'} style={open ? { transformOrigin: origin } : undefined}>
              <Hull r={r} baskets={baskets} variant={variant} feetState={props.feetState} footDownKey={props.footDownKey} />
              <Canopy r={r} serif={serif} windy={open} rolled={market} />
              {market && <PostGarlands r={r} />}
              {market && <BoatLantern r={r} />}
            </g>
          </g>
        </g>
        {open && <Spray r={r} />}
      </svg>
      <CueItems r={r} cueKey={props.cueKey} cueSide={props.cueSide} cueKind={props.cueKind} cueState={props.cueState} baskets={baskets} variant={variant} />
      {kingfisherOn && (
        <div className="sk-kf" data-testid="shikara-kingfisher"
          style={{ left: g.cx + 0.095 * r.sw - kfW * 0.4, top: g.tipY - 0.39 * r.tr - kfW * 0.66, width: kfW, height: kfW * 0.69, ['--dir' as string]: 1 } as React.CSSProperties}>
          <div className="sk-kf-inner"><KingfisherArt /></div>
        </div>
      )}
    </div>
  );
}
