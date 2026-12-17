'use client';

/**
 * ghat-props.tsx — what stands on the path, in front of the camera picture.
 *
 *   LampPost     a cast-iron lamp post of the ghats with a brass lantern. It
 *                rises out of the stone at each end of the timed 4 m
 *                (the camera check), and catches flame as the walker crosses
 *                that line.
 *   LightPool    the warm pool a lit lamp throws on the stone (and on the
 *                walker passing through it).
 *   DiyaRow      the row of clay diyas between the posts, lit one after the
 *                other from the first post to the second when the walk is done.
 *   CalibMarker  during the camera check: a ring on the floor under the
 *                player's feet filling as they hold still, and the faint shape
 *                of the lamp post that will rise there.
 *
 * Positions are screen pixels in the layer's box. Never interactive.
 */
import React, { useSyncExternalStore } from 'react';
import { DiyaSvg } from './ghat-world';

export const GHAT_PROPS_CSS = `
@keyframes gp-rise { 0% { transform: scaleY(0.02); opacity: 0.2; } 60% { transform: scaleY(1.04); opacity: 1; } 100% { transform: scaleY(1); opacity: 1; } }
@keyframes gp-dust { 0% { transform: translate(-50%, -50%) scale(0.2); opacity: 0.9; } 100% { transform: translate(-50%, -50%) scale(1.6); opacity: 0; } }
@keyframes gp-ignite { 0% { transform: translate(-50%, -50%) scale(0.2); opacity: 0; } 25% { transform: translate(-50%, -50%) scale(1.35); opacity: 1; } 100% { transform: translate(-50%, -50%) scale(1); opacity: 1; } }
@keyframes gp-halo { 0%, 100% { opacity: 0.9; transform: translate(-50%, -50%) scale(1); } 40% { opacity: 1; transform: translate(-50%, -50%) scale(1.04); } 70% { opacity: 0.82; transform: translate(-50%, -50%) scale(0.98); } }
@keyframes gp-pool { from { opacity: 0; transform: translate(-50%, -50%) scale(0.5); } to { opacity: 1; transform: translate(-50%, -50%) scale(1); } }
@keyframes gp-diya-in { 0% { opacity: 0; transform: translateY(6px) scale(0.6); } 100% { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes gp-catch { 0% { filter: brightness(0.4); } 30% { filter: brightness(2.2); } 100% { filter: brightness(1); } }
@keyframes gp-ghost { 0%, 100% { opacity: 0.35; } 50% { opacity: 0.6; } }
.gp-rise { transform-origin: 50% 100%; animation: gp-rise 1.1s cubic-bezier(.2,.9,.25,1.15) both; }
.gp-dust { animation: gp-dust 1.2s ease-out both; }
.gp-ignite { animation: gp-ignite 0.9s cubic-bezier(.2,.8,.3,1) both, gp-halo 2.6s 0.9s ease-in-out infinite; }
.gp-pool { animation: gp-pool 1.2s ease-out both; }
.gp-diya-in { animation: gp-diya-in 0.7s cubic-bezier(.2,.8,.3,1.2) both; }
.gp-catch { animation: gp-catch 0.9s ease-out both; }
.gp-ghost { animation: gp-ghost 1.8s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .gp-rise, .gp-dust, .gp-ignite, .gp-pool, .gp-diya-in, .gp-catch, .gp-ghost { animation-duration: 0.01s !important; animation-iteration-count: 1 !important; }
}
`;

/** The lamp post's height for a walker `bodyH` px tall (nose to ankle). */
export function postHeight(bodyH: number): number {
  return bodyH * 1.34;
}

export interface LampPostProps {
  x: number;
  baseY: number;
  height: number;
  lit: boolean;
  /** Which post, for the label under it during the check. */
  n: 1 | 2;
}

/** A lamp post of the ghats: stepped plinth, fluted iron column, scroll bracket, brass lantern. */
export function LampPost({ x, baseY, height, lit, n }: LampPostProps) {
  const w = height * 0.24;
  const id = `gp${n}`;
  const lanternY = baseY - height * 0.86;
  return (
    <div aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0 }}>
      {/* Dust and a ring of light where it rose. */}
      <div className="gp-dust absolute rounded-full" style={{ left: x, top: baseY, width: w * 3, height: w * 0.8, background: 'radial-gradient(ellipse, rgba(255,214,160,0.75) 0%, rgba(255,190,130,0) 70%)' }} />

      {lit ? (
        <div
          className="gp-ignite absolute rounded-full"
          style={{
            left: x, top: lanternY, width: height * 0.95, height: height * 0.95,
            background: 'radial-gradient(circle, rgba(255,240,200,0.95) 0%, rgba(255,200,110,0.55) 12%, rgba(255,150,60,0.22) 35%, rgba(255,120,40,0) 66%)',
            mixBlendMode: 'screen',
          }}
        />
      ) : null}

      <div className="gp-rise" style={{ position: 'absolute', left: x - w / 2, top: baseY - height, width: w, height }}>
        <svg viewBox="0 0 60 300" width={w} height={height} preserveAspectRatio="none" style={{ overflow: 'visible', display: 'block' }}>
          <defs>
            <linearGradient id={`${id}iron`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#120E16" />
              <stop offset="0.38" stopColor="#4A3A40" />
              <stop offset="0.55" stopColor="#2A2028" />
              <stop offset="1" stopColor="#0E0A12" />
            </linearGradient>
            <linearGradient id={`${id}brass`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#6E4E18" />
              <stop offset="0.45" stopColor="#F2D68C" />
              <stop offset="1" stopColor="#6E4E18" />
            </linearGradient>
            <linearGradient id={`${id}glassOff`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#6A5C8A" />
              <stop offset="0.5" stopColor="#2B2444" />
              <stop offset="1" stopColor="#4A3550" />
            </linearGradient>
            <radialGradient id={`${id}glassOn`} cx="50%" cy="55%" r="65%">
              <stop offset="0" stopColor="#FFFDF0" />
              <stop offset="0.35" stopColor="#FFE29A" />
              <stop offset="0.8" stopColor="#FFA43C" />
              <stop offset="1" stopColor="#D9661A" />
            </radialGradient>
            <linearGradient id={`${id}flame`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FFFFFF" />
              <stop offset="0.5" stopColor="#FFE07A" />
              <stop offset="1" stopColor="#FF8A1A" />
            </linearGradient>
          </defs>

          {/* Plinth. */}
          <rect x="6" y="286" width="48" height="14" rx="2" fill={`url(#${id}iron)`} />
          <rect x="11" y="274" width="38" height="14" rx="2" fill={`url(#${id}iron)`} />
          <rect x="11" y="274" width="38" height="2.4" fill={`url(#${id}brass)`} />
          <path d="M16 274 C 18 262, 24 258, 25 246 L 35 246 C 36 258, 42 262, 44 274 Z" fill={`url(#${id}iron)`} />
          {/* Column, fluted, with brass rings. */}
          <path d="M25.5 246 L 26.5 92 L 33.5 92 L 34.5 246 Z" fill={`url(#${id}iron)`} />
          <path d="M28 240 L 28.6 96" stroke="rgba(255,200,150,0.22)" strokeWidth="0.8" />
          <path d="M31.6 240 L 31.2 96" stroke="rgba(255,200,150,0.12)" strokeWidth="0.8" />
          {[236, 196, 140, 100].map(y => (
            <rect key={y} x="23.5" y={y} width="13" height="4.4" rx="2" fill={`url(#${id}brass)`} />
          ))}
          {/* Scroll bracket under the lantern. */}
          <path d="M30 96 C 18 92, 14 82, 20 76 C 24 72, 28 76, 26 80" stroke={`url(#${id}iron)`} strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <path d="M30 96 C 42 92, 46 82, 40 76 C 36 72, 32 76, 34 80" stroke={`url(#${id}iron)`} strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <rect x="18" y="66" width="24" height="7" rx="2" fill={`url(#${id}brass)`} />
          {/* Lantern: glass flaring out to the cap, a brass frame, a dome and finial. */}
          <path d="M20 66 L 14 30 L 46 30 L 40 66 Z" fill={lit ? `url(#${id}glassOn)` : `url(#${id}glassOff)`} />
          {!lit ? <path d="M17 34 L 21 62" stroke="rgba(255,190,220,0.35)" strokeWidth="1.6" /> : null}
          {lit ? (
            <g className="gh-flicker">
              <path d="M30 60 C 36 52, 34 44, 30 36 C 26 44, 24 52, 30 60 Z" fill={`url(#${id}flame)`} />
            </g>
          ) : null}
          <path d="M20 66 L 14 30 M40 66 L 46 30 M30 66 L 30 30" stroke={`url(#${id}brass)`} strokeWidth="1.8" fill="none" />
          <rect x="11" y="25" width="38" height="6" rx="2" fill={`url(#${id}brass)`} />
          <path d="M13 25 C 16 12, 44 12, 47 25 Z" fill={`url(#${id}iron)`} />
          <path d="M16 22 C 20 14, 40 14, 44 22" stroke="rgba(255,200,140,0.35)" strokeWidth="1" fill="none" />
          <circle cx="30" cy="10" r="3.6" fill={`url(#${id}brass)`} />
          <path d="M30 6.5 L 30 0" stroke={`url(#${id}brass)`} strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}

/** The warm light a lit lamp throws on the stone at its foot. */
export function LightPool({ x, y, w }: { x: number; y: number; w: number }) {
  return (
    <div
      aria-hidden="true"
      className="gp-pool absolute rounded-full pointer-events-none"
      style={{
        left: x, top: y, width: w, height: w * 0.32,
        background: 'radial-gradient(ellipse, rgba(255,200,120,0.55) 0%, rgba(255,160,70,0.2) 45%, rgba(255,140,60,0) 72%)',
        mixBlendMode: 'screen',
      }}
    />
  );
}

export interface DiyaRowProps {
  fromX: number;
  toX: number;
  y: number;
  size: number;
  count: number;
  lit: boolean;
  /** Shown at all (they appear with the reveal). */
  shown: boolean;
}

/** The row of clay diyas between the posts, lit in a wave from the first post to the second. */
export function DiyaRow({ fromX, toX, y, size, count, lit, shown }: DiyaRowProps) {
  if (!shown) return null;
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const t = (i + 1) / (count + 1);
        const x = fromX + (toX - fromX) * t;
        const delay = lit ? i * 0.1 : 0;
        return (
          <div
            key={i}
            aria-hidden="true"
            className="gp-diya-in absolute"
            style={{ left: x - size / 2, top: y - size, animationDelay: `${i * 0.06}s` }}
          >
            {lit ? (
              <div className="gp-catch" style={{ animationDelay: `${delay}s` }}>
                <DiyaSvg s={size} />
              </div>
            ) : (
              <DiyaSvg s={size} lit={false} />
            )}
          </div>
        );
      })}
    </>
  );
}

/** A tiny store for what changes every frame, so only its readers re-render. */
export interface FrameStore<T> {
  get: () => T;
  set: (v: T) => void;
  subscribe: (fn: () => void) => () => void;
}

export function createFrameStore<T>(initial: T): FrameStore<T> {
  let value = initial;
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set: (v: T) => {
      value = v;
      subs.forEach(fn => fn());
    },
    subscribe: (fn: () => void) => {
      subs.add(fn);
      return () => {
        subs.delete(fn);
      };
    },
  };
}

/** The player during the camera check, on the screen. */
export interface MarkerView {
  /** Feet, px. */
  x: number;
  y: number;
  /** Nose to ankle, px. */
  bodyH: number;
  /** 0..1 through the hold. */
  progress: number;
  /** Where the two lamp posts and the start mark would stand at the player's size, px; null until a standing body is seen. */
  lines: { x1: number; x2: number; start: number } | null;
  /** Whether those posts fit in the picture with room to spare. */
  fits: boolean;
}

/** One dashed ghost of a lamp post, standing at `x` on the floor line `y`. */
function GhostPost({ x, y, bodyH, ok, label }: { x: number; y: number; bodyH: number; ok: boolean; label: string }) {
  const ph = postHeight(bodyH);
  const pw = ph * 0.24;
  const stroke = ok ? 'rgba(255, 224, 160, 0.9)' : 'rgba(255, 140, 120, 0.85)';
  return (
    <div className="gp-ghost absolute" style={{ left: x - pw / 2, top: y - ph, width: pw, height: ph }}>
      <svg viewBox="0 0 60 300" width={pw} height={ph} preserveAspectRatio="none" style={{ overflow: 'visible' }}>
        <path
          d="M10 298 L 50 298 L 44 274 L 35 246 L 33.5 92 L 42 70 L 46 30 L 40 18 L 30 8 L 20 18 L 14 30 L 18 70 L 26.5 92 L 25 246 L 16 274 Z"
          fill={ok ? 'rgba(255, 214, 140, 0.1)' : 'rgba(255, 120, 100, 0.08)'}
          stroke={stroke}
          strokeWidth="1.6"
          strokeDasharray="5 5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div style={{ position: 'absolute', left: '50%', top: ph + 6, transform: 'translateX(-50%)', whiteSpace: 'nowrap', font: '600 12px Inter, system-ui, sans-serif', letterSpacing: '0.08em', color: stroke, textShadow: '0 1px 4px rgba(0,0,0,0.7)' }}>
        {label}
      </div>
    </div>
  );
}

/**
 * During the camera check: a ring under the player's feet filling as they
 * hold still, the two lamp posts (dashed) where they will rise 2 m either side
 * of the middle, and the path between them on the floor.
 */
export function CalibMarker({ store }: { store: FrameStore<MarkerView | null> }) {
  const v = useSyncExternalStore(store.subscribe, store.get, store.get);
  if (!v) return null;
  const rx = v.bodyH * 0.2;
  const ry = rx * 0.3;
  const done = Math.max(0, Math.min(1, v.progress));
  const l = v.lines;
  return (
    <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
      {l ? (
        <>
          <div
            className="gp-ghost absolute"
            style={{
              left: Math.min(l.start, l.x2), top: v.y - 2, width: Math.abs(l.x2 - l.start), height: 4, borderRadius: 4,
              background: v.fits
                ? 'repeating-linear-gradient(90deg, rgba(255,214,140,0.85) 0 14px, rgba(255,214,140,0) 14px 24px)'
                : 'repeating-linear-gradient(90deg, rgba(255,140,120,0.8) 0 14px, rgba(255,140,120,0) 14px 24px)',
            }}
          />
          <GhostPost x={l.x1} y={v.y} bodyH={v.bodyH} ok={v.fits} label="LAMP POST 1" />
          <GhostPost x={l.x2} y={v.y} bodyH={v.bodyH} ok={v.fits} label="LAMP POST 2" />
          <StartMark x={l.start} y={v.y} bodyH={v.bodyH} active ghost />
        </>
      ) : null}
      <svg className="absolute" style={{ left: v.x - rx - 6, top: v.y - ry - 6, overflow: 'visible' }} width={rx * 2 + 12} height={ry * 2 + 12}>
        <ellipse cx={rx + 6} cy={ry + 6} rx={rx} ry={ry} fill="rgba(255, 200, 120, 0.16)" stroke="rgba(255, 236, 200, 0.35)" strokeWidth="3" />
        {done > 0.01 ? (
          <ellipse
            cx={rx + 6}
            cy={ry + 6}
            rx={rx}
            ry={ry}
            fill="none"
            stroke="#FFC65A"
            strokeWidth="4.5"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${(done * 100).toFixed(1)} 100`}
            style={{ filter: 'drop-shadow(0 0 6px rgba(255, 190, 90, 0.9))' }}
          />
        ) : null}
      </svg>
    </div>
  );
}

export const GHAT_START_CSS = `
@keyframes gp-start-pulse { 0%, 100% { transform: translate(-50%, -50%) scale(1); opacity: 0.85; } 50% { transform: translate(-50%, -50%) scale(1.12); opacity: 1; } }
.gp-start-pulse { animation: gp-start-pulse 1.6s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .gp-start-pulse { animation: none !important; } }
`;

/**
 * The start mark: a ring of marigold light on the floor with two footprints,
 * just before the first lamp post, where the player stands for the bell. It is
 * inside the picture, so the camera sees them waiting there.
 */
export function StartMark({ x, y, bodyH, active, ghost = false }: { x: number; y: number; bodyH: number; active: boolean; ghost?: boolean }) {
  const rx = Math.max(26, bodyH * 0.24);
  const ry = rx * 0.3;
  const colour = ghost ? 'rgba(255, 224, 160, 0.85)' : '#FFC65A';
  return (
    <div aria-hidden="true" className="absolute pointer-events-none" style={{ left: 0, top: 0, width: 0, height: 0, opacity: active ? 1 : 0.45, transition: 'opacity 0.6s' }}>
      <style>{GHAT_START_CSS}</style>
      <div
        className={active && !ghost ? 'gp-start-pulse absolute rounded-full' : 'absolute rounded-full'}
        style={{
          left: x, top: y, width: rx * 2, height: ry * 2, transform: 'translate(-50%, -50%)',
          border: `2.5px ${ghost ? 'dashed' : 'solid'} ${colour}`,
          background: ghost ? 'rgba(255, 214, 140, 0.08)' : 'radial-gradient(ellipse, rgba(255,200,110,0.45) 0%, rgba(255,170,80,0.15) 60%, rgba(255,150,60,0) 100%)',
          boxShadow: ghost ? 'none' : '0 0 18px rgba(255, 180, 90, 0.75)',
        }}
      />
      {/* Two footprints, pointing the way to walk (to the right). */}
      <svg width={rx * 1.1} height={ry * 1.4} viewBox="0 0 44 18" style={{ position: 'absolute', left: x - rx * 0.55, top: y - ry * 0.7, overflow: 'visible' }}>
        <ellipse cx="14" cy="5" rx="9" ry="3.6" fill={colour} opacity="0.9" />
        <ellipse cx="28" cy="13" rx="9" ry="3.6" fill={colour} opacity="0.9" />
      </svg>
      <div style={{ position: 'absolute', left: x, top: y + ry + 6, transform: 'translateX(-50%)', whiteSpace: 'nowrap', font: '700 12px Inter, system-ui, sans-serif', letterSpacing: '0.14em', color: colour, textShadow: '0 1px 4px rgba(0,0,0,0.75)' }}>
        START
      </div>
    </div>
  );
}
