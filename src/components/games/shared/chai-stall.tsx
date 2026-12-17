'use client';

/**
 * ChaiStall — Raman Chettan's stall, in front of everything but the pour:
 * the player sits inside it, behind the counter, looking out at the platform.
 *
 *   the awning     a tin roof edge over a teal fascia with a carved wooden
 *                  valance; a bunch of nendran bananas, strings of snack
 *                  sachets and a warm bulb hang from it (on the side behind
 *                  the player, so nothing hangs over the pour);
 *   the posts      two teak posts at the screen's edges;
 *   the counter    a teak top over a teal front of framed panels, with ചായ
 *                  ("chaya", tea) painted on a cream plaque; on it, behind
 *                  the player, the brass tea urn with its steam and three
 *                  glass jars of snacks; in front, the steel tray the poured
 *                  glasses are served on.
 *
 * Drawn in screen pixels from the layout the layer measured (`StallLayout`),
 * so the counter top sits just below the hand of the hanging arm and the urn
 * and jars stay out of the player's way. Static except for CSS steam and the
 * bulb's glow.
 */

import React from 'react';
import { CHAI_DISPLAY } from './chai-fonts';
import { MarigoldSwag, Nilavilakku, Thoranam } from './chai-onam';
import {
  BRASS, BRASS_DEEP, BRASS_LIGHT, GOLD, GOLD_LIGHT, KASAVU, LEAF, LEAF_LIGHT, STALL_TEAL, STALL_TEAL_DEEP, TEAK, TEAK_DEEP, TEAK_LIGHT, rgba,
} from './chai-palette';

export const CHAI_STALL_CSS = `
@keyframes st-steam { 0% { transform: translate(0, 0) scale(0.6); opacity: 0; } 20% { opacity: 0.55; } 100% { transform: translate(var(--sx, 8px), var(--sy, -90px)) scale(1.5); opacity: 0; } }
@keyframes st-bulb { 0%, 100% { opacity: 0.8; } 50% { opacity: 1; } }
@keyframes st-sway { 0%, 100% { transform: rotate(-2.2deg); } 50% { transform: rotate(2.2deg); } }
.st-steam { transform-box: fill-box; transform-origin: 50% 50%; animation: st-steam var(--dur, 3.4s) ease-out var(--delay, 0s) infinite both; }
.st-bulb { animation: st-bulb 3.2s ease-in-out infinite; }
.st-sway { transform-box: fill-box; transform-origin: 50% 0%; animation: st-sway 5.5s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .st-steam, .st-bulb, .st-sway { animation: none !important; }
}
`;

/** Where the stall's parts go, in screen pixels. */
export interface StallLayout {
  W: number;
  H: number;
  /** The awning's depth from the top of the screen. */
  awningH: number;
  /** The counter's top edge. */
  counterY: number;
  /** +1 when the player faces screen right (the pour and Chettan are to the right), -1 when left. */
  front: 1 | -1;
  /** The player's back: nothing on the counter comes nearer than this. */
  backX: number;
  /** The player's shoulder x. */
  shoulderX: number;
  /** The player's trunk length on screen, px (the scale of the props). */
  trPx: number;
  /** The steel tray the glasses are served on: from x0 to x1. */
  trayX0: number;
  trayX1: number;
  /** Nothing hangs from the awning between these (the clock hangs there). */
  avoidX0: number;
  avoidX1: number;
  /** Where the bulb hangs. */
  bulbX: number;
}

/** Steam rising from a point. */
export function Steam({ x, y, s = 1, n = 3, spread = 14 }: { x: number; y: number; s?: number; n?: number; spread?: number }) {
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <ellipse
          key={i}
          className="st-steam"
          cx={x + (i - (n - 1) / 2) * spread * 0.4 * s}
          cy={y}
          rx={10 * s}
          ry={14 * s}
          fill="rgba(255, 252, 244, 0.55)"
          style={{ ['--delay' as string]: `${(i * 1.1).toFixed(2)}s`, ['--sx' as string]: `${((i - 1) * spread * s).toFixed(0)}px`, ['--sy' as string]: `${(-90 * s).toFixed(0)}px`, ['--dur' as string]: `${(3.2 + i * 0.4).toFixed(1)}s` }}
        />
      ))}
    </g>
  );
}

/** The brass tea urn, standing at (x, y), `h` tall. */
function TeaUrn({ x, y, h }: { x: number; y: number; h: number }) {
  const s = h / 200;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={-2} rx={64} ry={9} fill="rgba(30, 14, 6, 0.35)" />
      {/* the stand and the coal pan */}
      <path d="M-46 0 L -40 -26 L 40 -26 L 46 0 Z" fill="#3A2A20" />
      <path d="M-30 -10 L 30 -10" stroke="#E2572A" strokeWidth={3} opacity={0.7} />
      {/* the body */}
      <path d="M-52 -26 C -58 -70 -58 -120 -50 -150 L 50 -150 C 58 -120 58 -70 52 -26 Z" fill="url(#st-brass)" stroke={BRASS_DEEP} strokeWidth={2} />
      <path d="M-50 -60 L 50 -60 M-52 -110 L 52 -110" stroke={BRASS_DEEP} strokeWidth={3} opacity={0.6} />
      <path d="M-34 -140 C -40 -110 -40 -60 -34 -34" stroke="rgba(255, 248, 220, 0.7)" strokeWidth={7} strokeLinecap="round" fill="none" />
      {/* the shoulder, the lid, its knob */}
      <path d="M-50 -150 C -40 -170 40 -170 50 -150 Z" fill={BRASS} stroke={BRASS_DEEP} strokeWidth={2} />
      <path d="M-26 -166 C -18 -186 18 -186 26 -166 Z" fill={BRASS_LIGHT} stroke={BRASS_DEEP} strokeWidth={2} />
      <circle cx={0} cy={-188} r={8} fill={BRASS} stroke={BRASS_DEEP} strokeWidth={2} />
      {/* the tap */}
      <path d="M50 -50 L 74 -50 L 78 -40 L 70 -40 L 68 -44 L 50 -44 Z" fill={BRASS_DEEP} />
      <rect x={60} y={-60} width={6} height={12} rx={2} fill={BRASS_DEEP} />
      {/* handles */}
      <path d="M-52 -130 C -72 -130 -72 -100 -56 -98" stroke={BRASS_DEEP} strokeWidth={5} fill="none" />
      <Steam x={0} y={-196} s={1.6} n={3} spread={18} />
    </g>
  );
}

/** A glass jar of snacks with a red lid, standing at (x, y). */
function Jar({ x, y, h, kind }: { x: number; y: number; h: number; kind: 'chips' | 'fritters' | 'biscuits' }) {
  const s = h / 100;
  const fill = kind === 'chips' ? '#E9C03C' : kind === 'fritters' ? '#C9782C' : '#D9A15A';
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={-1} rx={30} ry={5} fill="rgba(30, 14, 6, 0.3)" />
      <path d="M-28 -2 L -28 -70 C -28 -78 -22 -82 -16 -82 L 16 -82 C 22 -82 28 -78 28 -70 L 28 -2 Z" fill="rgba(235, 245, 240, 0.35)" stroke="rgba(255,255,255,0.7)" strokeWidth={1.6} />
      {/* what is inside */}
      {kind === 'chips' ? (
        Array.from({ length: 14 }, (_, i) => (
          <ellipse key={i} cx={-20 + (i % 5) * 10} cy={-10 - Math.floor(i / 5) * 14 - (i % 2) * 4} rx={6} ry={4} fill={fill} stroke="#B8901E" strokeWidth={0.8} />
        ))
      ) : kind === 'fritters' ? (
        Array.from({ length: 7 }, (_, i) => (
          <path key={i} d={`M${-18 + (i % 3) * 16} ${-12 - Math.floor(i / 3) * 18} c 6 -8 14 -8 16 0 c -4 6 -12 6 -16 0 z`} fill={fill} stroke="#8E4E1A" strokeWidth={0.8} />
        ))
      ) : (
        Array.from({ length: 10 }, (_, i) => (
          <circle key={i} cx={-18 + (i % 4) * 12} cy={-10 - Math.floor(i / 4) * 14} r={6} fill={fill} stroke="#9E6A2E" strokeWidth={0.8} />
        ))
      )}
      <path d="M-24 -66 L -24 -10" stroke="rgba(255,255,255,0.6)" strokeWidth={4} strokeLinecap="round" />
      <rect x={-24} y={-94} width={48} height={14} rx={3} fill="#B8322B" />
      <rect x={-24} y={-94} width={48} height={4} rx={2} fill="#D9584C" />
    </g>
  );
}

/** A bunch of nendran bananas hanging from (x, y). */
function BananaBunch({ x, y, h }: { x: number; y: number; h: number }) {
  const s = h / 160;
  const rows = [0, 1, 2, 3, 4];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="st-sway">
        <path d="M0 0 L 0 26" stroke="#7A5A36" strokeWidth={3} />
        <path d="M0 22 L 0 150" stroke="#6E8A3A" strokeWidth={7} strokeLinecap="round" />
        {rows.map(r => {
          const yy = 36 + r * 24;
          const w = 34 - r * 3;
          return (
            <g key={r}>
              {[-1, 1].map(side => [0, 1, 2].map(k => (
                <path
                  key={`${side}-${k}`}
                  d={`M${side * 4} ${yy + k * 3} C ${side * (w * 0.5)} ${yy - 4 + k * 2} ${side * w} ${yy - 22 + k * 3} ${side * (w - 4)} ${yy - 38 + k * 4}`}
                  stroke={r < 2 ? '#B7C845' : '#E2C340'}
                  strokeWidth={9}
                  strokeLinecap="round"
                  fill="none"
                />
              )))}
            </g>
          );
        })}
        <path d="M0 150 C -8 162 8 170 0 180" stroke="#5E2A3A" strokeWidth={8} strokeLinecap="round" fill="none" />
      </g>
    </g>
  );
}

/** A string of snack sachets hanging from (x, y). */
function Sachets({ x, y, n, size, tones }: { x: number; y: number; n: number; size: number; tones: string[] }) {
  return (
    <g className="st-sway">
      <path d={`M${x} ${y} L ${x} ${y + n * size * 1.2}`} stroke="rgba(60, 40, 24, 0.7)" strokeWidth={1.4} />
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(${x} ${y + 6 + i * size * 1.2})`}>
          <path d={`M${-size * 0.42} 0 L ${size * 0.42} 0 L ${size * 0.36} ${size} L ${-size * 0.36} ${size} Z`} fill={tones[i % tones.length]} />
          <path d={`M${-size * 0.42} 0 L ${size * 0.42} 0 L ${size * 0.42} ${size * 0.12} L ${-size * 0.42} ${size * 0.12} Z`} fill="rgba(255,255,255,0.55)" />
          <circle cx={0} cy={size * 0.55} r={size * 0.16} fill="rgba(255,255,255,0.7)" />
        </g>
      ))}
    </g>
  );
}

/** Spans of [x0, x1] cut into segments about `seg` wide, leaving out [skip0, skip1]. */
function segmentsAround(x0: number, x1: number, seg: number, skip0: number, skip1: number): [number, number][] {
  const out: [number, number][] = [];
  const n = Math.max(1, Math.round((x1 - x0) / seg));
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w;
    const b = a + w;
    if (b > skip0 && a < skip1) continue;
    out.push([a, b]);
  }
  return out;
}

export function ChaiStall({ layout, festive = false }: {
  layout: StallLayout;
  /**
   * Onam (Level 3): kuruthola and marigolds under the awning (never over the
   * player's head), a lit nilavilakku on the counter behind the player, and a
   * marigold garland along the counter's front.
   */
  festive?: boolean;
}) {
  const { W, H, awningH: aH, counterY, front, backX, trPx } = layout;
  if (!W || !H) return null;
  const back = -front as 1 | -1;
  /** The back edge of the screen (x) and the inward direction from it. */
  const edge = back > 0 ? W : 0;
  const inward = -back;
  const postW = Math.max(14, Math.min(34, W * 0.022));
  const plank = Math.max(9, Math.min(20, H * 0.024));
  const tinH = aH * 0.42;
  const fasciaTop = tinH;
  const valanceH = Math.max(8, aH * 0.14);
  // Things on the counter behind the player: the urn by the back post, then the jars, never past the player's back.
  const room = Math.abs(backX - (edge + inward * postW));
  const urnH = Math.max(60, Math.min(trPx * 1.0, H * 0.34, room * 1.25));
  const urnX = edge + inward * (postW + urnH * 0.42);
  const jarH = Math.max(36, Math.min(urnH * 0.48, H * 0.16));
  // Onam: the lamp stands between the urn and the jars, when it fits behind the player.
  const lampH = Math.max(50, Math.min(urnH * 1.02, H * 0.36));
  const lampX = urnX + inward * (urnH * 0.42 + lampH * 0.26);
  const showLamp = festive && room > urnH * 0.7 && (inward > 0 ? lampX + lampH * 0.24 < backX : lampX - lampH * 0.24 > backX);
  const jarsStart = (showLamp ? lampX + inward * lampH * 0.26 : urnX + inward * urnH * 0.42) + inward * jarH * 0.45;
  const jarKinds: ('chips' | 'fritters' | 'biscuits')[] = ['chips', 'fritters', 'biscuits'];
  const jars = jarKinds
    .map((kind, i) => ({ kind, x: jarsStart + inward * i * jarH * 0.68 }))
    .filter(j => (inward > 0 ? j.x + jarH * 0.32 < backX : j.x - jarH * 0.32 > backX));
  // Hanging things: on the back side, from the post towards the player, never under the clock nor over the player.
  const bananaH = Math.min(aH * 1.9, H * 0.3);
  const sachetSize = Math.max(12, Math.min(22, aH * 0.2));
  const clear = (x: number, half: number) =>
    (x + half < layout.avoidX0 || x - half > layout.avoidX1) && (inward > 0 ? x + half < backX : x - half > backX);
  const hangX = edge + inward * (postW + bananaH * 0.28 + 8);
  const showBananas = clear(hangX, bananaH * 0.24);
  const sachetA = hangX + inward * Math.max(30, bananaH * 0.42);
  const sachetB = hangX + inward * Math.max(48, bananaH * 0.62);
  const bulbX = layout.bulbX;
  // ചായ on the counter's front, on the side the glasses are served (Chettan's card sits on the other).
  const frontEdge = front > 0 ? W : 0;
  const plaqueW = Math.min(W * 0.2, 240);
  const plaqueX = frontEdge - front * (postW + 18 + plaqueW / 2);
  const panelTop = counterY + plank;
  const panelH = Math.max(0, H - panelTop);

  return (
    <svg className="absolute inset-0 pointer-events-none" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <defs>
        <linearGradient id="st-tin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6F6A64" />
          <stop offset="0.6" stopColor="#8E867C" />
          <stop offset="1" stopColor="#5E5650" />
        </linearGradient>
        <pattern id="st-ridges" x="0" y="0" width="22" height="10" patternUnits="userSpaceOnUse">
          <rect width="22" height="10" fill="rgba(0,0,0,0)" />
          <rect width="7" height="10" fill="rgba(255,255,255,0.12)" />
          <rect x="14" width="3" height="10" fill="rgba(0,0,0,0.18)" />
        </pattern>
        <linearGradient id="st-fascia" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={STALL_TEAL} />
          <stop offset="1" stopColor={STALL_TEAL_DEEP} />
        </linearGradient>
        <linearGradient id="st-teak" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={TEAK_LIGHT} />
          <stop offset="0.35" stopColor={TEAK} />
          <stop offset="1" stopColor={TEAK_DEEP} />
        </linearGradient>
        <linearGradient id="st-post" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={TEAK_DEEP} />
          <stop offset="0.45" stopColor={TEAK_LIGHT} />
          <stop offset="1" stopColor={TEAK_DEEP} />
        </linearGradient>
        <linearGradient id="st-panel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1A5C5F" />
          <stop offset="1" stopColor="#0E3B3D" />
        </linearGradient>
        <linearGradient id="st-brass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={BRASS_DEEP} />
          <stop offset="0.3" stopColor={BRASS_LIGHT} />
          <stop offset="0.55" stopColor={BRASS} />
          <stop offset="1" stopColor={BRASS_DEEP} />
        </linearGradient>
        <radialGradient id="st-bulbglow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFF4D0" stopOpacity="0.95" />
          <stop offset="0.25" stopColor="#FFD98A" stopOpacity="0.5" />
          <stop offset="1" stopColor="#FFC060" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="st-tray" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E9ECEE" />
          <stop offset="1" stopColor="#9EA5AA" />
        </linearGradient>
      </defs>

      {/* ── the awning ─────────────────────────────────────────────── */}
      <rect x={0} y={0} width={W} height={tinH} fill="url(#st-tin)" />
      <rect x={0} y={0} width={W} height={tinH} fill="url(#st-ridges)" />
      <rect x={0} y={tinH - 3} width={W} height={3} fill="rgba(20, 10, 4, 0.35)" />
      <rect x={0} y={fasciaTop} width={W} height={aH - fasciaTop} fill="url(#st-fascia)" />
      <rect x={0} y={fasciaTop + 4} width={W} height={2} fill={GOLD} opacity={0.75} />
      <rect x={0} y={aH - valanceH - 5} width={W} height={2} fill={GOLD} opacity={0.75} />
      {/* the carved valance: a row of cream scallops with a bead under each */}
      <g>
        {Array.from({ length: Math.ceil(W / (valanceH * 1.6)) + 1 }, (_, i) => {
          const cx = i * valanceH * 1.6;
          return (
            <g key={i}>
              <path d={`M${cx - valanceH * 0.8} ${aH - valanceH} A ${valanceH * 0.8} ${valanceH * 0.8} 0 0 0 ${cx + valanceH * 0.8} ${aH - valanceH} Z`} fill={KASAVU} opacity={0.95} />
              <circle cx={cx} cy={aH + valanceH * 0.12} r={valanceH * 0.18} fill={GOLD_LIGHT} />
            </g>
          );
        })}
      </g>
      <rect x={0} y={aH - valanceH - 1} width={W} height={1.5} fill="rgba(20, 10, 4, 0.4)" />

      {festive ? (() => {
        // Clear of the player's head: nothing festive hangs over the camera window's middle.
        const headX = layout.shoulderX + front * trPx * 0.2;
        const k0 = headX - trPx * 0.8;
        const k1 = headX + trPx * 0.8;
        const r = Math.max(4.5, Math.min(10, aH * 0.085));
        const fringe = Math.max(10, aH * 0.26);
        const swags = segmentsAround(0, W, Math.max(110, Math.min(240, W / 6)), k0, k1);
        return (
          <g>
            {k0 > 0 ? <Thoranam x0={0} x1={k0} y={aH - 1} len={fringe} seed={5} /> : null}
            {k1 < W ? <Thoranam x0={k1} x1={W} y={aH - 1} len={fringe} seed={9} /> : null}
            {swags.map(([a, b], i) => (
              <MarigoldSwag key={i} x0={a} y0={aH + 1} x1={b} y1={aH + 1} sag={aH * 0.16} r={r} tassels={false} />
            ))}
          </g>
        );
      })() : null}

      {/* the bulb, still lit in the dawn */}
      <g>
        <path d={`M${bulbX} ${aH} L ${bulbX} ${aH + aH * 0.42}`} stroke="#2B2420" strokeWidth={1.6} />
        <circle className="st-bulb" cx={bulbX} cy={aH + aH * 0.55} r={aH * 0.9} fill="url(#st-bulbglow)" />
        <rect x={bulbX - aH * 0.06} y={aH + aH * 0.4} width={aH * 0.12} height={aH * 0.08} fill="#4A4038" />
        <ellipse cx={bulbX} cy={aH + aH * 0.56} rx={aH * 0.1} ry={aH * 0.13} fill="#FFF3C8" />
      </g>
      {/* bananas and sachets */}
      {showBananas ? <BananaBunch x={hangX} y={aH} h={bananaH} /> : null}
      {showBananas && clear(sachetA, sachetSize) ? <Sachets x={sachetA} y={aH} n={5} size={sachetSize} tones={['#E8402E', '#F2B52B', '#2E7DC4', '#3BA55C', '#9B3FB0']} /> : null}
      {showBananas && clear(sachetB, sachetSize) ? <Sachets x={sachetB} y={aH} n={4} size={sachetSize * 0.9} tones={['#F28C28', '#D62F5F', '#F4D03F', '#2CA6A4']} /> : null}

      {/* ── the posts ──────────────────────────────────────────────── */}
      <rect x={0} y={aH - 2} width={postW} height={counterY - aH + 4} fill="url(#st-post)" />
      <rect x={W - postW} y={aH - 2} width={postW} height={counterY - aH + 4} fill="url(#st-post)" />
      {[0, W - postW].map(px => (
        <g key={px}>
          <rect x={px - 2} y={aH - 4} width={postW + 4} height={8} fill={TEAK_DEEP} />
          <path d={`M${px + postW * 0.3} ${aH + 10} L ${px + postW * 0.3} ${counterY - 6}`} stroke="rgba(255, 220, 170, 0.18)" strokeWidth={2} />
        </g>
      ))}

      {/* ── on the counter, behind the player: the urn and the jars ── */}
      {room > urnH * 0.7 ? <TeaUrn x={urnX} y={counterY + 2} h={urnH} /> : null}
      {showLamp ? <Nilavilakku x={lampX} y={counterY + 2} h={lampH} id="st-lamp" /> : null}
      {jars.map(j => <Jar key={j.kind} x={j.x} y={counterY + 2} h={jarH} kind={j.kind} />)}

      {/* ── in front: the steel tray the glasses are served on ── */}
      {layout.trayX1 - layout.trayX0 > 30 ? (
        <g>
          <ellipse cx={(layout.trayX0 + layout.trayX1) / 2} cy={counterY + 1} rx={Math.abs(layout.trayX1 - layout.trayX0) / 2 + 10} ry={Math.max(6, plank * 0.55)} fill="url(#st-tray)" stroke="#7E868C" strokeWidth={1} />
        </g>
      ) : null}

      {/* ── the counter ────────────────────────────────────────────── */}
      <rect x={0} y={counterY} width={W} height={plank} fill="url(#st-teak)" />
      <rect x={0} y={counterY} width={W} height={2} fill="rgba(255, 226, 180, 0.55)" />
      <rect x={0} y={panelTop} width={W} height={panelH} fill="url(#st-panel)" />
      <rect x={0} y={panelTop} width={W} height={3} fill="rgba(0,0,0,0.35)" />
      {panelH > 24 ? (
        <g>
          {Array.from({ length: Math.ceil(W / 220) }, (_, i) => {
            const pw = W / Math.ceil(W / 220);
            return (
              <rect key={i} x={i * pw + 12} y={panelTop + 10} width={pw - 24} height={Math.max(8, panelH - 22)} rx={4}
                fill="rgba(255,255,255,0.03)" stroke={rgba(GOLD, 0.55)} strokeWidth={1.4} />
            );
          })}
        </g>
      ) : null}
      {/* ചായ on a cream plaque, the call of every tea seller on the platform */}
      {panelH > 44 && plaqueW > 90 ? (
        <g transform={`translate(${plaqueX} ${panelTop + Math.min(panelH * 0.52, 60)})`}>
          <rect x={-plaqueW / 2} y={-Math.min(panelH * 0.34, 34)} width={plaqueW} height={Math.min(panelH * 0.68, 68)} rx={14} fill={KASAVU} stroke={GOLD} strokeWidth={3} />
          <rect x={-plaqueW / 2 + 6} y={-Math.min(panelH * 0.34, 34) + 6} width={plaqueW - 12} height={Math.min(panelH * 0.68, 68) - 12} rx={10} fill="none" stroke={rgba(GOLD, 0.6)} strokeWidth={1.2} />
          <text x={0} y={Math.min(panelH * 0.12, 12)} textAnchor="middle" fontFamily={CHAI_DISPLAY} fontWeight={800} fontSize={Math.min(panelH * 0.36, 34)} fill={LEAF}>
            ചായ · CHAI
          </text>
        </g>
      ) : null}
      {festive ? (() => {
        // A marigold garland along the counter's front, just under its top.
        const r = Math.max(4, Math.min(8.5, plank * 0.42));
        const segs = segmentsAround(0, W, Math.max(90, Math.min(170, W / 8)), -1, -1);
        return (
          <g>
            {segs.map(([a, b], i) => (
              <MarigoldSwag key={i} x0={a} y0={panelTop + 2} x1={b} y1={panelTop + 2} sag={Math.max(6, plank * 0.8)} r={r} tassels={false} />
            ))}
          </g>
        );
      })() : null}

      {/* a banana leaf trim along the counter's foot */}
      <rect x={0} y={H - 5} width={W} height={5} fill={LEAF} />
      <rect x={0} y={H - 7} width={W} height={2} fill={LEAF_LIGHT} opacity={0.6} />
    </svg>
  );
}
