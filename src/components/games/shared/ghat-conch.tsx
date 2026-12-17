'use client';

/**
 * ghat-conch.tsx — what Level 3 (Before the Bells Ring) adds to the evening on
 * the ghats. The story (Build Spec B1, Level 3): "The conch has sounded and
 * the aarti is about to begin, but the last lamps are still dark. First walk
 * the path once at your everyday pace, then walk it as fast as you safely
 * can to light the lamps before the bells ring. Quick feet, but no running on
 * the wet steps."
 *
 *   BellFestoon     a marigold garland strung between the two great umbrellas,
 *                   with brass temple bells hanging from it. They sway in the
 *                   river breeze, swing and ring each time a walk is read, and
 *                   peal together when the aarti begins.
 *   AartiIgnition   the priests' great lamps on the far steps, dark at the
 *                   start (painted by `ghat-paint.ts`), catching fire a third
 *                   at a time as each walk is read, their flames standing in
 *                   the river; at the end the little lamps along the water and
 *                   the brass lamp in the near corner light too.
 *   PetalWake       on a fast walk, marigold petals lifted from the wet stone
 *                   in the walker's wake and a sweep of lamplight behind them:
 *                   quick feet, made visible. Never a clock.
 *   ReserveEnding   "The aarti begins." with the everyday walk, the two fast
 *                   walks (the better one garlanded) and the reserve between
 *                   them, shown only after the last walk.
 *
 * Positions are screen pixels in the layer's box. Never interactive. Nothing
 * here counts anything: every number shown is the engine's own.
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { BRASS, BRASS_LIGHT, CREAM, CREAM_DIM, MARIGOLD, MARIGOLD_LIGHT, SAFFRON, rgba } from '@/lib/walk-speed/ghat-palette';
import { UMBRELLAS, aartiFires, aartiLampFlames, umbrellaTop, type GhatGeo } from '@/lib/walk-speed/ghat-paint';
import type { WalkResultView } from '@/lib/walk-speed/walk-round';
import { GHAT_BODY, GHAT_DISPLAY } from './ghat-fonts';
import { DiyaSvg } from './ghat-world';
import { Garland } from './ghat-aarti';

/** The blue of the hour, for the words and rings at this level. */
export const MOONLIGHT = '#C9D6FF';

export const GHAT_CONCH_CSS = `
@keyframes gc-idle { 0%, 100% { transform: rotate(-2.4deg); } 50% { transform: rotate(2.4deg); } }
@keyframes gc-ring { 0% { transform: rotate(0deg); } 9% { transform: rotate(17deg); } 22% { transform: rotate(-14deg); } 36% { transform: rotate(10deg); } 50% { transform: rotate(-7deg); } 64% { transform: rotate(4.5deg); } 80% { transform: rotate(-2deg); } 100% { transform: rotate(0deg); } }
@keyframes gc-peal { 0%, 100% { transform: rotate(-13deg); } 50% { transform: rotate(13deg); } }
@keyframes gc-glint { 0%, 100% { opacity: 0; } 15% { opacity: 1; } 60% { opacity: 0.35; } }
@keyframes gc-ignite { 0% { transform: translate(-50%, -100%) scale(0.1); opacity: 0; } 35% { transform: translate(-50%, -100%) scale(1.35); opacity: 1; } 100% { transform: translate(-50%, -100%) scale(1); opacity: 1; } }
@keyframes gc-bloom { 0% { transform: translate(-50%, -50%) scale(0.2); opacity: 0; } 30% { transform: translate(-50%, -50%) scale(1.5); opacity: 1; } 100% { transform: translate(-50%, -50%) scale(1); opacity: 0.85; } }
@keyframes gc-flick { 0%, 100% { transform: scale(1, 1); } 30% { transform: scale(0.94, 1.07); } 60% { transform: scale(1.05, 0.95); } }
@keyframes gc-reflect-in { from { opacity: 0; transform: scaleY(0.2); } to { opacity: 1; transform: scaleY(1); } }
@keyframes gc-reflect { 0%, 100% { background-position: 0 0; opacity: 0.85; } 50% { background-position: 0 3px; opacity: 1; } }
@keyframes gc-rise { 0% { transform: translate(0, 0); opacity: 0; } 15% { opacity: 1; } 100% { transform: translate(var(--gc-ex), var(--gc-ey)); opacity: 0; } }
@keyframes gc-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes gc-medal { 0% { opacity: 0; transform: scale(0.6) rotate(-12deg); } 60% { opacity: 1; transform: scale(1.08) rotate(3deg); } 100% { opacity: 1; transform: scale(1) rotate(0deg); } }
.gc-idle { transform-origin: 50% 0; animation: gc-idle 4.8s ease-in-out infinite; }
.gc-ring { transform-origin: 50% 0; animation: gc-ring 2.8s cubic-bezier(.3,.6,.4,1) both; }
.gc-peal { transform-origin: 50% 0; animation: gc-peal 0.9s ease-in-out infinite; }
.gc-glint { animation: gc-glint 1.4s ease-out both; }
.gc-ignite { animation: gc-ignite 0.9s cubic-bezier(.2,.8,.3,1.1) both; }
.gc-bloom { animation: gc-bloom 1.1s ease-out both; }
.gc-flick { transform-box: fill-box; transform-origin: 50% 100%; animation: gc-flick 0.8s ease-in-out infinite; }
.gc-reflect { transform-origin: 50% 0; animation: gc-reflect-in 1.2s ease-out both, gc-reflect 1.6s ease-in-out 1.2s infinite; }
.gc-rise { animation: gc-rise ease-out infinite; }
.gc-fade { animation: gc-fade 1.4s ease-out both; }
.gc-medal { animation: gc-medal 0.8s cubic-bezier(.2,.8,.3,1.2) both; }
@media (prefers-reduced-motion: reduce) {
  .gc-idle, .gc-ring, .gc-peal, .gc-flick, .gc-rise, .gc-reflect { animation: none !important; }
  .gc-rise { display: none; }
  .gc-ignite, .gc-bloom, .gc-fade, .gc-medal, .gc-glint { animation-duration: 0.01s !important; }
}
`;

// ───────────────────────────────────────────────────────────────────────────
// The bells on the garland
// ───────────────────────────────────────────────────────────────────────────

/** A brass temple bell (ghanta) hanging from its cord, drawn `s` px wide. */
function TempleBell({ s, glowing }: { s: number; glowing: boolean }) {
  return (
    <svg width={s} height={s * 1.5} viewBox="0 0 40 60" style={{ display: 'block', overflow: 'visible' }} aria-hidden="true">
      <defs>
        <linearGradient id="gcBrass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5E4416" />
          <stop offset="0.38" stopColor="#F4DC96" />
          <stop offset="0.6" stopColor="#C9A045" />
          <stop offset="1" stopColor="#4E3610" />
        </linearGradient>
        <radialGradient id="gcBellGlow" cx="50%" cy="60%" r="50%">
          <stop offset="0" stopColor="#FFE7A3" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FFB04A" stopOpacity="0" />
        </radialGradient>
      </defs>
      {glowing ? <circle cx="20" cy="34" r="30" fill="url(#gcBellGlow)" /> : null}
      {/* The cord and the crown loop. */}
      <path d="M20 0 L 20 9" stroke="#3A2414" strokeWidth="1.6" />
      <circle cx="20" cy="10.5" r="3" fill="none" stroke="url(#gcBrass)" strokeWidth="2" />
      {/* The bell: a tall dome flaring to a lip. */}
      <path d="M20 13 C 12 13, 10 22, 10 32 C 10 38, 8 42, 5 45 L 35 45 C 32 42, 30 38, 30 32 C 30 22, 28 13, 20 13 Z" fill="url(#gcBrass)" />
      <path d="M15 17 C 13 22, 13 30, 13.5 38" stroke="rgba(255, 246, 214, 0.75)" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <rect x="5" y="43.6" width="30" height="3.4" rx="1.6" fill="#8E6A26" />
      <path d="M11 27 L 29 27 M10.6 31 L 29.4 31" stroke="rgba(70, 46, 10, 0.55)" strokeWidth="0.9" />
      {/* The clapper. */}
      <path d="M20 40 L 20 50" stroke="#4E3610" strokeWidth="1.4" />
      <circle cx="20" cy="51.5" r="3.2" fill="url(#gcBrass)" />
    </svg>
  );
}

export interface BellFestoonProps {
  geo: GhatGeo;
  /** Bumped each time a walk is read: the bells swing and ring once. 0 = only the breeze. */
  ringKey: number;
  /** The aarti has begun: the bells peal together. */
  pealing: boolean;
}

/** Where the garland hangs: from the inner rim of one umbrella to the other, sagging between. */
function festoonGeometry(geo: GhatGeo) {
  const [a, b] = UMBRELLAS.map(u => umbrellaTop(geo, geo.w * u.at, u.scale));
  const x1 = a.x + a.R * 0.82;
  const y1 = a.rimY;
  const x2 = b.x - b.R * 0.82;
  const y2 = b.rimY;
  const span = Math.max(1, x2 - x1);
  // A gentle sag, never down past the far skyline.
  const sag = Math.min(span * 0.07, Math.max(4, (geo.horizonY - Math.max(y1, y2)) * 0.45));
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2 + sag * 2;
  const at = (t: number) => ({
    x: (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * cx + t * t * x2,
    y: (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * cy + t * t * y2,
  });
  return { x1, y1, x2, y2, cx, cy, at, span };
}

const BELL_AT = [0.14, 0.26, 0.38, 0.5, 0.62, 0.74, 0.86];

export function BellFestoon({ geo, ringKey, pealing }: BellFestoonProps) {
  const f = useMemo(() => festoonGeometry(geo), [geo]);
  const flowers = useMemo(() => {
    const step = Math.max(5, geo.bodyH * 0.026);
    const n = Math.max(12, Math.round(f.span / step));
    return Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      const p = f.at(t);
      return { ...p, r: step * (i % 2 ? 0.52 : 0.6), c: i % 3 === 0 ? SAFFRON : MARIGOLD, leaf: i % 6 === 3 };
    });
  }, [f, geo.bodyH]);
  const bellW = Math.max(14, geo.bodyH * 0.07);
  if (f.span < 40) return null;
  return (
    <div aria-hidden="true" className="absolute inset-0 pointer-events-none gc-fade">
      <svg width={geo.w} height={geo.h} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
        <path d={`M${f.x1} ${f.y1} Q ${f.cx} ${f.cy} ${f.x2} ${f.y2}`} stroke="#2E4A22" strokeWidth={Math.max(1.4, geo.bodyH * 0.006)} fill="none" />
        {flowers.map((p, i) => (
          <g key={i}>
            {p.leaf ? (
              <>
                <ellipse cx={p.x - p.r * 1.1} cy={p.y + p.r * 0.9} rx={p.r * 1.1} ry={p.r * 0.45} transform={`rotate(-30 ${p.x - p.r * 1.1} ${p.y + p.r * 0.9})`} fill="#3E6B2E" />
                <ellipse cx={p.x + p.r * 1.1} cy={p.y + p.r * 0.9} rx={p.r * 1.1} ry={p.r * 0.45} transform={`rotate(30 ${p.x + p.r * 1.1} ${p.y + p.r * 0.9})`} fill="#4E7F38" />
              </>
            ) : null}
            <circle cx={p.x} cy={p.y} r={p.r} fill={p.c} />
            <circle cx={p.x - p.r * 0.3} cy={p.y - p.r * 0.3} r={p.r * 0.38} fill="rgba(255, 240, 190, 0.45)" />
          </g>
        ))}
      </svg>
      {BELL_AT.map((t, i) => {
        const p = f.at(t);
        const cord = geo.bodyH * (i % 2 ? 0.035 : 0.06);
        const w = bellW * (i === 3 ? 1.25 : i % 2 ? 0.85 : 1);
        const cls = pealing ? 'gc-peal' : ringKey > 0 ? 'gc-ring' : 'gc-idle';
        return (
          <div key={i} style={{ position: 'absolute', left: p.x - w / 2, top: p.y }}>
            <div
              key={pealing ? 'peal' : `r${ringKey}`}
              className={cls}
              style={{ animationDelay: pealing ? `${-(i % 3) * 0.3}s` : ringKey > 0 ? `${i * 0.07}s` : `${-i * 0.7}s`, width: w }}
            >
              <div style={{ width: 1.4, height: cord, margin: '0 auto', background: '#3A2414' }} />
              <TempleBell s={w} glowing={pealing} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// The aarti catching fire on the far steps
// ───────────────────────────────────────────────────────────────────────────

/** A great tiered aarti lamp's flames: a cone of small flames, drawn `s` px wide. */
function TieredFlames({ s }: { s: number }) {
  const rows = [[22], [14, 30], [8, 22, 36]];
  return (
    <svg width={s} height={s * 1.25} viewBox="0 0 44 55" style={{ display: 'block', overflow: 'visible' }} aria-hidden="true">
      <defs>
        <linearGradient id="gcFlame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFBEA" />
          <stop offset="0.45" stopColor="#FFD36E" />
          <stop offset="1" stopColor="#FF7A1A" />
        </linearGradient>
      </defs>
      {rows.map((xs, r) => xs.map(x => {
        const y = 18 + r * 14;
        return (
          <g key={`${r}-${x}`} className="gc-flick" style={{ animationDelay: `${(x * 37 + r * 91) % 700}ms` }}>
            <path d={`M${x} ${y} C ${x + 5} ${y - 7}, ${x + 2} ${y - 13}, ${x} ${y - 18} C ${x - 2} ${y - 13}, ${x - 5} ${y - 7}, ${x} ${y} Z`} fill="url(#gcFlame)" />
          </g>
        );
      }))}
      <path d="M6 47 L 38 47 L 33 52 L 11 52 Z" fill="#C9A045" />
    </svg>
  );
}

export interface AartiIgnitionProps {
  geo: GhatGeo;
  /** How many of the great lamps burn (0 … all, lit from the middle outwards). */
  lit: number;
  /** The aarti has begun: the little lamps along the water and the near brass lamp burn too. */
  all: boolean;
}

export function AartiIgnition({ geo, lit, all }: AartiIgnitionProps) {
  const fires = useMemo(() => {
    const { big, small } = aartiFires(geo);
    const order = big.map((f, i) => ({ ...f, i })).sort((p, q) => Math.abs(p.x - geo.w / 2) - Math.abs(q.x - geo.w / 2));
    return { order, small };
  }, [geo]);
  const near = useMemo(() => aartiLampFlames(geo), [geo]);
  const embers = useMemo(() => fires.order.slice(0, 5).flatMap((f, k) => [0, 1].map(j => ({
    x: f.x + (j ? 1 : -1) * f.r * 0.3, ex: (j ? 1 : -1) * f.r * (1 + k * 0.2), ey: -geo.h * (0.08 + 0.02 * k), dur: 2.6 + ((k + j) % 3) * 0.7, delay: -(k * 0.5 + j * 1.1),
  }))), [fires, geo.h]);

  const fy = geo.horizonY - geo.h * 0.012;
  const reach = (geo.waterNearY - geo.horizonY) * 0.72;
  const shown = Math.max(0, Math.min(fires.order.length, all ? fires.order.length : lit));
  // Each batch lights in turn, a beat apart.
  const batch = Math.max(1, Math.ceil(fires.order.length / 3));
  return (
    <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
      {fires.order.slice(0, shown).map((f, k) => {
        const delay = `${(k % batch) * 0.24}s`;
        return (
          <React.Fragment key={f.i}>
            <div
              className="gc-bloom absolute rounded-full"
              style={{
                left: f.x, top: fy - f.r * 0.6, width: f.r * 10, height: f.r * 8, animationDelay: delay,
                background: 'radial-gradient(ellipse, rgba(255,226,150,0.75) 0%, rgba(255,160,70,0.32) 30%, rgba(255,120,40,0.08) 60%, rgba(255,110,40,0) 75%)',
                mixBlendMode: 'screen',
              }}
            />
            <div className="gc-ignite absolute" style={{ left: f.x, top: fy + f.r * 0.3, animationDelay: delay }}>
              <TieredFlames s={f.r * 2.3} />
            </div>
            <div
              className="gc-reflect absolute"
              style={{
                left: f.x - f.r * 1.3, top: geo.horizonY + 2, width: f.r * 2.6, height: reach, animationDelay: `${delay}, calc(${delay} + 1.2s)`,
                backgroundImage: 'repeating-linear-gradient(180deg, rgba(255,214,140,0.9) 0px, rgba(255,214,140,0.9) 1.4px, rgba(255,180,90,0) 1.4px, rgba(255,180,90,0) 5px)',
                WebkitMaskImage: 'radial-gradient(50% 100% at 50% 0%, #000 0%, rgba(0,0,0,0.6) 45%, rgba(0,0,0,0) 100%)',
                maskImage: 'radial-gradient(50% 100% at 50% 0%, #000 0%, rgba(0,0,0,0.6) 45%, rgba(0,0,0,0) 100%)',
                mixBlendMode: 'screen',
              }}
            />
          </React.Fragment>
        );
      })}

      {all ? (
        <div className="gc-fade absolute inset-0" style={{ animationDelay: '0.6s' }}>
          {fires.small.map((x, i) => (
            <div
              key={`s${i}`}
              className="absolute rounded-full"
              style={{
                left: x - geo.h * 0.012, top: fy + geo.h * 0.006 - geo.h * 0.012, width: geo.h * 0.024, height: geo.h * 0.024,
                background: 'radial-gradient(circle, rgba(255,232,170,0.95) 0%, rgba(255,170,80,0.35) 35%, rgba(255,140,60,0) 70%)',
                mixBlendMode: 'screen',
              }}
            />
          ))}
          {embers.map((e, i) => (
            <div
              key={`e${i}`}
              className="gc-rise absolute rounded-full"
              style={{
                left: e.x, top: fy - geo.h * 0.02, width: 2.5, height: 2.5, background: '#FFD27A', boxShadow: '0 0 5px 2px rgba(255,170,80,0.8)',
                ['--gc-ex' as string]: `${e.ex}px`, ['--gc-ey' as string]: `${e.ey}px`, animationDuration: `${e.dur}s`, animationDelay: `${e.delay}s`,
              }}
            />
          ))}
          {/* The brass lamp in the near corner, lit last. */}
          {near.flames.map((p, i) => (
            <div key={`n${i}`} className="absolute" style={{ left: p.x, top: p.y, transform: 'translate(-50%, -100%)' }}>
              <div
                className="gc-bloom absolute rounded-full"
                style={{ left: '50%', top: '60%', width: near.size * 7, height: near.size * 7, animationDelay: `${0.9 + i * 0.05}s`, background: 'radial-gradient(circle, rgba(255,210,120,0.55) 0%, rgba(255,150,60,0) 70%)', mixBlendMode: 'screen' }}
              />
              <svg width={near.size * 2.2} height={near.size * 3.2} viewBox="0 0 22 32" className="gc-fade" style={{ display: 'block', overflow: 'visible', animationDelay: `${0.9 + i * 0.05}s` }}>
                <defs>
                  <linearGradient id={`gcNear${i}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#FFFBEA" />
                    <stop offset="0.45" stopColor="#FFD36E" />
                    <stop offset="1" stopColor="#FF7A1A" />
                  </linearGradient>
                </defs>
                <path className="gc-flick" d="M11 32 C 18 24, 15 12, 11 0 C 7 12, 4 24, 11 32 Z" fill={`url(#gcNear${i})`} style={{ animationDelay: `${i * 90}ms` }} />
              </svg>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Quick feet: the petals in the walker's wake
// ───────────────────────────────────────────────────────────────────────────

/** Where the walker's feet are this frame, screen px, and the walker's height `s`. */
export interface WakePoint {
  x: number;
  y: number;
  s: number;
}

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  age: number;
  life: number;
  r: number;
  c: string;
}

const PETAL_COLOURS = ['#FFB627', '#F29A2E', '#FFD36E', '#D8475A', '#FF8A3A'];

export interface PetalWakeProps {
  /** Updated every frame by the layer, or null when the walker is unseen. */
  sourceRef: React.MutableRefObject<WakePoint | null>;
  /** A fast walk is under way. */
  active: boolean;
}

/** Marigold petals lifted in the wake of a fast walk, and a sweep of lamplight behind the walker. */
export function PetalWake({ sourceRef, active }: PetalWakeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = 0;
    let dpr = 1;
    let acc = 0;
    let vx = 0;
    let prev: WakePoint | null = null;
    const petals: Petal[] = [];
    const trail: Array<{ x: number; y: number; t: number }> = [];

    const fit = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
      }
    };
    fit();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      const W = canvas.width / dpr;
      const H = canvas.height / dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const src = sourceRef.current;
      const on = activeRef.current && !!src && !reduce;
      if (src && prev && src.s > 4) {
        const raw = (src.x - prev.x) / Math.max(1e-3, dt);
        // A jump (the walker re-found after a gap) is not speed.
        if (Math.abs(src.x - prev.x) < src.s * 0.5) vx += (raw - vx) * (1 - Math.exp(-dt / 0.12));
      } else if (!src) {
        vx *= 0.9;
      }
      prev = src ? { ...src } : null;

      // Body heights per second: about 1.3 at a brisk 2 m/s.
      const pace = src ? Math.abs(vx) / Math.max(8, src.s) : 0;
      const dir = vx >= 0 ? 1 : -1;
      if (on && src && pace > 0.35) {
        acc += dt * Math.min(70, pace * 34);
        while (acc >= 1) {
          acc -= 1;
          const life = 1.1 + Math.random() * 0.9;
          petals.push({
            x: src.x - dir * src.s * (0.04 + Math.random() * 0.12),
            y: src.y - Math.random() * src.s * 0.06,
            vx: -dir * Math.abs(vx) * (0.08 + Math.random() * 0.22) + (Math.random() - 0.5) * src.s * 0.25,
            vy: -src.s * (0.35 + Math.random() * 0.75),
            rot: Math.random() * Math.PI,
            spin: (Math.random() - 0.5) * 9,
            age: 0,
            life,
            r: src.s * (0.011 + Math.random() * 0.012),
            c: PETAL_COLOURS[Math.floor(Math.random() * PETAL_COLOURS.length)],
          });
        }
        if (petals.length > 260) petals.splice(0, petals.length - 260);
      }

      // The sweep of lamplight: the last few hip positions, fading back.
      if (on && src) {
        trail.push({ x: src.x, y: src.y - src.s * 0.52, t: now });
      }
      while (trail.length && (now - trail[0].t > 380 || trail.length > 24)) trail.shift();
      if (trail.length > 2 && src && pace > 0.35) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (let i = 1; i < trail.length; i++) {
          const a = i / trail.length;
          ctx.strokeStyle = `rgba(255, ${Math.round(170 + 50 * a)}, ${Math.round(90 + 40 * a)}, ${(a * Math.min(0.32, pace * 0.18)).toFixed(3)})`;
          ctx.lineWidth = src.s * (0.02 + a * 0.05);
          ctx.beginPath();
          ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
          ctx.lineTo(trail[i].x, trail[i].y);
          ctx.stroke();
        }
        ctx.restore();
      }

      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        p.age += dt;
        if (p.age >= p.life) { petals.splice(i, 1); continue; }
        p.vy += (p.r * 60) * dt;
        p.vx *= 1 - dt * 1.4;
        p.vy *= 1 - dt * 0.6;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.spin * dt;
        const t = 1 - p.age / p.life;
        ctx.save();
        ctx.globalAlpha = Math.min(1, t * 1.6) * 0.95;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * 1.6, p.r * Math.abs(Math.cos(p.rot * 1.7)) * 0.9 + p.r * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [sourceRef]);

  return <canvas ref={canvasRef} aria-hidden="true" className="absolute left-0 top-0 pointer-events-none" />;
}

// ───────────────────────────────────────────────────────────────────────────
// The ending
// ───────────────────────────────────────────────────────────────────────────

const WOOD = 'linear-gradient(170deg, rgba(26, 24, 58, 0.9) 0%, rgba(14, 12, 34, 0.94) 100%)';
const BRASS_RING = `0 0 0 1.5px ${rgba(BRASS, 0.95)}, 0 0 0 4px rgba(8, 8, 24, 0.78), 0 0 0 5px ${rgba(BRASS_LIGHT, 0.35)}, 0 16px 34px rgba(2, 2, 12, 0.55)`;

/** The reserve between two speeds as shown (two decimals), m/s. */
function reserveOf(fast: number, usual: number): number {
  return (Math.round(fast * 100) - Math.round(usual * 100)) / 100;
}

function signed(r: number): string {
  return `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r).toFixed(2)}`;
}

export interface ReserveEndingProps {
  /** The walks read, in order, each with its pace. */
  results: WalkResultView[];
  completed: boolean;
  compact: boolean;
}

/** "The aarti begins." — the everyday walk, the two fast walks (the better garlanded) and the reserve. */
export function ReserveEnding({ results, completed, compact }: ReserveEndingProps) {
  const usual = results.find(r => r.pace === 'usual') ?? null;
  const fast = results.filter(r => r.pace === 'fast');
  let best = -1;
  fast.forEach((r, i) => { if (best < 0 || r.speedMps > fast[best].speedMps + 1e-9) best = i; });
  const reserve = usual && best >= 0 ? reserveOf(fast[best].speedMps, usual.speedMps) : null;
  const line = completed
    ? 'The lamps were lit before the bells.'
    : usual
      ? 'The camera could not read a fast walk. Your report shows what to change.'
      : 'The camera could not read a whole walk. Your report shows what to change.';
  const plaques: Array<{ label: string; r: WalkResultView | null; best: boolean; tone: 'usual' | 'fast' }> = [
    { label: 'Everyday', r: usual, best: false, tone: 'usual' },
    { label: 'Fast 1', r: fast[0] ?? null, best: best === 0 && fast.length > 1, tone: 'fast' },
    { label: 'Fast 2', r: fast[1] ?? null, best: best === 1, tone: 'fast' },
  ];
  return (
    <div className="flex justify-center pointer-events-none" role="status" aria-live="polite">
      <div
        className="go-pop"
        style={{
          display: 'flex', alignItems: 'center', gap: compact ? 10 : 18, flexWrap: 'wrap', justifyContent: 'center',
          padding: compact ? '9px 14px 11px' : '14px 24px 16px', borderRadius: 22, maxWidth: 980,
          background: WOOD, boxShadow: BRASS_RING, backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)',
        }}
      >
        <div style={{ minWidth: 0, textAlign: 'left' }}>
          <div style={{ display: 'flex', gap: 3, marginBottom: 2 }}>
            {[0, 1, 2].map(i => <div key={i} className="go-glow" style={{ animationDelay: `${i * 0.4}s` }}><DiyaSvg s={compact ? 15 : 20} lit={completed} /></div>)}
          </div>
          <div style={{ fontFamily: GHAT_DISPLAY, fontWeight: 700, fontSize: compact ? 22 : 'clamp(28px, 3.4vw, 44px)', lineHeight: 1.02, color: CREAM, textShadow: `0 0 26px ${rgba(SAFFRON, 0.6)}` }}>
            {completed ? 'The aarti begins.' : 'Not read this time.'}
          </div>
          <div style={{ marginTop: 3, fontFamily: GHAT_DISPLAY, fontStyle: 'italic', fontWeight: 600, fontSize: compact ? 14 : 'clamp(15px, 1.6vw, 20px)', lineHeight: 1.2, color: CREAM_DIM, maxWidth: 300 }}>
            {line}
          </div>
        </div>
        {/* The walks and the reserve stay on one row, so the card is never taller than two. */}
        <div style={{ display: 'flex', alignItems: 'center', gap: compact ? 6 : 16, flexWrap: 'nowrap' }}>
        {results.length > 0 ? (
          <div style={{ display: 'flex', gap: compact ? 5 : 10, alignItems: 'flex-end' }}>
            {plaques.map((p, i) => (
              <div key={p.label} className="ga-plaque" style={{ animationDelay: `${0.25 + i * 0.16}s`, position: 'relative', paddingTop: p.best ? (compact ? 10 : 16) : 0 }}>
                {p.best ? <div style={{ position: 'absolute', left: '50%', top: 0, transform: 'translateX(-50%)', width: compact ? 56 : 92 }}><Garland w={compact ? 56 : 92} /></div> : null}
                <div
                  style={{
                    minWidth: compact ? 58 : 104, padding: compact ? '5px 6px 6px' : '8px 12px 9px', borderRadius: 14, textAlign: 'center',
                    background: p.best ? `linear-gradient(180deg, ${rgba(MARIGOLD, 0.22)}, rgba(20, 16, 40, 0.65))` : p.tone === 'usual' ? 'rgba(30, 36, 80, 0.55)' : 'rgba(22, 18, 44, 0.6)',
                    boxShadow: `0 0 0 1.2px ${p.best ? rgba(MARIGOLD, 0.95) : p.tone === 'usual' ? rgba(MOONLIGHT, 0.5) : rgba(BRASS, 0.55)}${p.best ? `, 0 0 22px ${rgba(SAFFRON, 0.35)}` : ''}`,
                  }}
                >
                  <div style={{ fontFamily: GHAT_BODY, fontSize: compact ? 8.5 : 10.5, fontWeight: 700, letterSpacing: compact ? '0.1em' : '0.15em', textTransform: 'uppercase', color: p.best ? MARIGOLD_LIGHT : p.tone === 'usual' ? MOONLIGHT : CREAM_DIM, whiteSpace: 'nowrap' }}>
                    {p.label}{p.best && !compact ? ' · counts' : ''}
                  </div>
                  {p.r ? (
                    <>
                      <div style={{ fontFamily: GHAT_DISPLAY, fontWeight: 700, fontSize: compact ? 18 : 28, lineHeight: 1.05, color: CREAM, fontVariantNumeric: 'lining-nums tabular-nums', fontFeatureSettings: '"lnum" 1, "tnum" 1' }}>
                        {p.r.speedMps.toFixed(2)}<span style={{ fontSize: '0.5em', marginLeft: 3, color: CREAM_DIM }}>m/s</span>
                      </div>
                      <div style={{ fontFamily: GHAT_BODY, fontSize: compact ? 9.5 : 11, color: CREAM_DIM, fontVariantNumeric: 'tabular-nums' }}>
                        {p.r.timeSec.toFixed(2)} s
                      </div>
                    </>
                  ) : (
                    <div style={{ fontFamily: GHAT_DISPLAY, fontStyle: 'italic', fontSize: compact ? 14 : 16, color: CREAM_DIM, padding: '5px 0' }}>not read</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : null}
        {reserve !== null ? (
          <div className="gc-medal" style={{ animationDelay: '0.85s', display: 'flex', alignItems: 'center', gap: 8 }}>
            <div
              style={{
                width: compact ? 54 : 86, height: compact ? 54 : 86, borderRadius: '50%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                background: `radial-gradient(circle at 38% 30%, ${rgba(BRASS_LIGHT, 0.95)}, ${BRASS} 48%, #6A4A16 100%)`,
                boxShadow: `0 0 0 2px rgba(10, 8, 24, 0.85), 0 0 0 3px ${rgba(BRASS_LIGHT, 0.6)}, 0 0 26px ${rgba(SAFFRON, 0.45)}`,
              }}
            >
              <div style={{ fontFamily: GHAT_BODY, fontSize: compact ? 6.5 : 9, fontWeight: 800, letterSpacing: '0.16em', color: '#2A1A06', textTransform: 'uppercase' }}>Reserve</div>
              <div style={{ fontFamily: GHAT_DISPLAY, fontWeight: 700, fontSize: compact ? 16 : 25, lineHeight: 1, color: '#1A0E02', fontVariantNumeric: 'lining-nums tabular-nums', fontFeatureSettings: '"lnum" 1, "tnum" 1' }}>
                {signed(reserve)}
              </div>
              <div style={{ fontFamily: GHAT_BODY, fontSize: compact ? 7 : 9.5, fontWeight: 700, color: '#3A2608' }}>m/s</div>
            </div>
          </div>
        ) : null}
        </div>
      </div>
    </div>
  );
}
