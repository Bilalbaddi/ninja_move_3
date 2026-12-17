'use client';

/**
 * tea-rows.tsx — the tea bushes the player stands among, fitted to the body
 * the camera check measured. Screen pixels; above the backdrop, below the
 * canvas; never interactive.
 *
 * The player stands in the narrow path between two rows, as pluckers do. On
 * each side three bushes step toward the camera: the one beside the player,
 * its flat plucking table at waist height and the leaves on top of it; a
 * nearer one a little lower; and the nearest, big and dark in the corner. The
 * path between them widens toward the camera, so the player's legs and feet
 * are never covered. The floor round the feet is laid with the slope's earth.
 *
 *   the leaves   two leaves and a bud on each bush top, a little beyond arm's
 *                length. Called, they glow gold, a shaft of morning light
 *                falls on them and motes rise; brighter while the hips are
 *                quiet. Plucked, they are gone (the sprig is in the hand on
 *                the canvas) and a new shoot grows back for the next call on
 *                that side. Out of reach, they droop and dim.
 *   pebbles      roll away down the path when a foot moves
 *   ferns        in the bottom corners; butterflies over the rows
 *
 * The Steep Terrace (`look` 'terrace') paints its own rows: the uphill side
 * as above, the downhill side only the bush beside the player standing on
 * the terrace's stone lip, and past the lip the drop. Its pebbles skitter to
 * the lip and fall away over it. On one leg the leaves glow dimly while the
 * foot is lifting, and brighten once the player stands steady on one leg.
 *
 * The Ridge (`look` 'ridge') paints the narrow ledge along the ridge top, a
 * free-standing bush beside the player on each side and more beyond, and the
 * fall in front of the ledge. Its pebbles roll off the ledge and drop away
 * into the fall.
 */
import React, { useEffect, useMemo, useRef } from 'react';
import type { ScreenRig } from '@/lib/tea-garden/tea-rig';
import type { Side } from '@/lib/tea-garden/tea-geometry';
import type { LeafState, SteadyLevel } from '@/lib/tea-garden/tea-hud';
import { paintRows, preparePaper, rand, type GardenGeo } from '@/lib/tea-garden/tea-paint';
import { paintTerraceRows, type TerraceGeo } from '@/lib/tea-garden/tea-terrace-paint';
import { paintRidgeRows, type RidgeGeo } from '@/lib/tea-garden/tea-ridge-paint';

export interface TeaRowsProps {
  rig: ScreenRig;
  /** The garden's layout for this player (the bushes are painted from it). */
  geo: GardenGeo;
  side: Side | null;
  leafState: LeafState;
  callKey: number;
  pluckKey: number;
  slipKey: number;
  fadeKey: number;
  steady: SteadyLevel;
  /** The round is under way (the leaves can be called). */
  active: boolean;
  /** The Steep Terrace's rows and drop (its layout carries the lip), or the lower slope's. */
  terrace?: TerraceGeo | null;
  /** On one leg: the foot is still lifting (the leaves wait, dimly). */
  lifting?: boolean;
  /** The Ridge's ledge, bushes and fall (its layout carries the ledge). */
  ridge?: RidgeGeo | null;
}

const ROWS_CSS = `
@keyframes tgr-pulse { 0%, 100% { opacity: calc(var(--g) * 0.72); transform: scale(0.94); } 50% { opacity: var(--g); transform: scale(1.06); } }
@keyframes tgr-shaft { 0%, 100% { opacity: calc(var(--g) * 0.45); } 50% { opacity: calc(var(--g) * 0.85); } }
@keyframes tgr-mote { 0% { transform: translate(0, 0); opacity: 0; } 15% { opacity: 1; } 100% { transform: translate(var(--mx), var(--my)); opacity: 0; } }
@keyframes tgr-ring { 0% { transform: scale(0.3); opacity: 0.9; } 100% { transform: scale(2.4); opacity: 0; } }
@keyframes tgr-grow { 0% { transform: scale(0.2); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
@keyframes tgr-sway { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
@keyframes tgr-snap { 0% { transform: scale(1); opacity: 1; } 100% { transform: scale(1.8); opacity: 0; } }
@keyframes tgr-pebble { 0% { transform: translate(0, 0) rotate(0deg); opacity: 1; } 80% { opacity: 1; } 100% { transform: translate(var(--px), var(--py)) rotate(var(--pr)); opacity: 0; } }
@keyframes tgr-fly { 0% { transform: translate(0, 0); } 25% { transform: translate(var(--fx1), var(--fy1)); } 50% { transform: translate(var(--fx2), var(--fy2)); } 75% { transform: translate(var(--fx3), var(--fy3)); } 100% { transform: translate(0, 0); } }
@keyframes tgr-flap { 0%, 100% { transform: scaleX(1); } 50% { transform: scaleX(0.2); } }
.tgr-halo { animation: tgr-pulse 1.8s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
.tgr-shaft { animation: tgr-shaft 2.6s ease-in-out infinite; }
.tgr-mote { animation: tgr-mote linear infinite; transform-box: fill-box; }
.tgr-ring { animation: tgr-ring 1.1s ease-out 1 both; transform-box: fill-box; transform-origin: center; }
.tgr-grow { animation: tgr-grow 900ms cubic-bezier(.2,.8,.2,1) 1 both; transform-box: fill-box; transform-origin: 50% 100%; }
.tgr-sway { animation: tgr-sway 3.4s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 100%; }
.tgr-snap { animation: tgr-snap 600ms ease-out 1 both; transform-box: fill-box; transform-origin: center; }
.tgr-pebble { animation: tgr-pebble 1.3s cubic-bezier(.4,.1,.6,1) 1 both; transform-box: fill-box; transform-origin: center; }
.tgr-fly { position: absolute; animation: tgr-fly ease-in-out infinite; pointer-events: none; }
.tgr-wing { animation: tgr-flap 0.32s ease-in-out infinite; transform-origin: 50% 50%; }
.tgr-leafset { transition: opacity 500ms ease, filter 500ms ease; }
@media (prefers-reduced-motion: reduce) {
  .tgr-halo, .tgr-shaft, .tgr-mote, .tgr-ring, .tgr-grow, .tgr-sway, .tgr-snap, .tgr-pebble, .tgr-fly, .tgr-wing { animation: none; }
  .tgr-mote, .tgr-ring, .tgr-snap { display: none; }
}
`;

/** Two leaves and a bud, stem foot at (0, 0), `s` tall. */
function SprigArt({ s, wilted = false }: { s: number; wilted?: boolean }) {
  const leaf = (len: number) => `M0 0 C ${len * 0.42} ${-len * 0.25}, ${len * 0.36} ${-len * 0.75}, 0 ${-len} C ${-len * 0.36} ${-len * 0.75}, ${-len * 0.42} ${-len * 0.25}, 0 0 Z`;
  return (
    <g>
      <path d={`M0 0 Q ${s * 0.04} ${-s * 0.4} 0 ${-s * 0.72}`} stroke={wilted ? '#6B6440' : '#4F7E34'} strokeWidth={Math.max(1, s * 0.05)} fill="none" strokeLinecap="round" />
      <g transform={`translate(0 ${-s * 0.28}) rotate(-57)`}>
        <path d={leaf(s * 0.62)} fill={`url(#tgr-leafg${wilted ? 'w' : ''})`} />
        <path d={`M0 0 L 0 ${-s * 0.57}`} stroke="rgba(30, 70, 30, 0.45)" strokeWidth={Math.max(0.6, s * 0.025)} />
      </g>
      <g transform={`translate(${s * 0.01} ${-s * 0.5}) rotate(49)`}>
        <path d={leaf(s * 0.52)} fill={`url(#tgr-leafg${wilted ? 'w' : ''})`} />
        <path d={`M0 0 L 0 ${-s * 0.48}`} stroke="rgba(30, 70, 30, 0.45)" strokeWidth={Math.max(0.6, s * 0.022)} />
      </g>
      <path d={`M0 ${-s * 0.7} C ${s * 0.11} ${-s * 0.8}, ${s * 0.07} ${-s * 0.98}, 0 ${-s * 1.06} C ${-s * 0.07} ${-s * 0.98}, ${-s * 0.11} ${-s * 0.8}, 0 ${-s * 0.7} Z`}
        fill={wilted ? '#C9C39A' : '#E3F4C2'} stroke={wilted ? '#8C8650' : '#7FBF4A'} strokeWidth={Math.max(0.5, s * 0.015)} />
    </g>
  );
}

/** The leaves on one side: a growing shoot at rest, a golden glow when called. */
function LeafSpot({ x, footY, s, side, called, leafState, callKey, pluckKey, fadeKey, glow }: {
  x: number; footY: number; s: number; side: Side; called: boolean; leafState: LeafState; callKey: number; pluckKey: number; fadeKey: number; glow: number;
}) {
  const gone = called && (leafState === 'plucked' || leafState === 'dropped' || leafState === 'fell');
  const faded = called && leafState === 'faded';
  const lit = called && leafState === 'glow';
  const cy = footY - s * 0.55;
  const motes = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const r = rand(i * 31 + (side === 'left' ? 1 : 2));
    return { dx: (r() - 0.5) * s * 0.9, mx: `${(r() - 0.5) * s * 0.6}px`, my: `${-(s * (0.9 + r() * 0.9))}px`, dur: 1.8 + r() * 1.6, delay: -r() * 3, r: Math.max(1.2, s * (0.025 + r() * 0.02)) };
  }), [s, side]);
  return (
    <g data-leaf={side} data-leaf-state={called ? leafState ?? 'idle' : 'idle'}>
      {lit && (
        <g style={{ ['--g' as string]: glow } as React.CSSProperties}>
          {/* A shaft of morning light falling on the leaves. */}
          <path className="tgr-shaft" d={`M${x - s * 0.12} ${cy - s * 4.2} L ${x + s * 0.12} ${cy - s * 4.2} L ${x + s * 0.5} ${cy + s * 0.2} L ${x - s * 0.5} ${cy + s * 0.2} Z`}
            fill="url(#tgr-shaftg)" filter="url(#tgr-shaftblur)" style={{ mixBlendMode: 'screen' }} />
          <circle className="tgr-halo" cx={x} cy={cy} r={s * 1.05} fill="url(#tgr-halog)" />
          <g key={`ring-${callKey}`}>
            <circle className="tgr-ring" cx={x} cy={cy} r={s * 0.6} fill="none" stroke="#FFF0B8" strokeWidth={Math.max(1.5, s * 0.05)} />
          </g>
          {motes.map((m, i) => (
            <circle key={i} className="tgr-mote" cx={x + m.dx} cy={cy + s * 0.2} r={m.r} fill="#FFF3C4"
              style={{ ['--mx' as string]: m.mx, ['--my' as string]: m.my, animationDuration: `${m.dur}s`, animationDelay: `${m.delay}s` } as React.CSSProperties} />
          ))}
        </g>
      )}
      {!gone && (
        <g key={`sprig-${callKey}-${faded ? `f${fadeKey}` : 'n'}`} className="tgr-grow">
          <g className="tgr-leafset tgr-sway" style={{ filter: lit ? `drop-shadow(0 0 ${Math.round(s * 0.18)}px rgba(255, 226, 120, ${0.55 + 0.45 * glow}))` : faded ? 'saturate(0.4) brightness(0.8)' : undefined }}>
            <g transform={`translate(${x} ${footY}) ${faded ? 'rotate(24)' : ''}`}>
              <SprigArt s={s * (lit ? 1.1 : 0.78)} wilted={faded} />
            </g>
          </g>
        </g>
      )}
      {called && leafState === 'plucked' && (
        <g key={`snap-${pluckKey}`}>
          <circle className="tgr-snap" cx={x} cy={cy} r={s * 0.5} fill="none" stroke="#FFF3C4" strokeWidth={Math.max(1.5, s * 0.06)} />
        </g>
      )}
    </g>
  );
}

function Butterfly({ color, wing2, left, top, size, path, dur, delay }: {
  color: string; wing2: string; left: number; top: number; size: number; path: [number, number][]; dur: number; delay: number;
}) {
  const vars: Record<string, string> = {};
  path.forEach(([dx, dy], i) => {
    vars[`--fx${i + 1}`] = `${dx}px`;
    vars[`--fy${i + 1}`] = `${dy}px`;
  });
  return (
    <div className="tgr-fly" style={{ left, top, width: size, height: size, animationDuration: `${dur}s`, animationDelay: `${delay}s`, ...vars } as React.CSSProperties}>
      <svg viewBox="-10 -10 20 20" width={size} height={size} aria-hidden="true">
        <g className="tgr-wing">
          <path d="M0 0 C -4 -9, -10 -7, -8 -1 C -9 3, -4 5, 0 0 Z" fill={color} />
          <path d="M0 0 C 4 -9, 10 -7, 8 -1 C 9 3, 4 5, 0 0 Z" fill={color} />
          <path d="M0 0 C -3 4, -6 7, -3 7 C -1 6, 0 3, 0 0 Z M0 0 C 3 4, 6 7, 3 7 C 1 6, 0 3, 0 0 Z" fill={wing2} />
          <circle cx={-5.5} cy={-3.5} r={1.2} fill="#FFF6D8" opacity={0.85} />
          <circle cx={5.5} cy={-3.5} r={1.2} fill="#FFF6D8" opacity={0.85} />
        </g>
        <path d="M0 -3 L 0 4" stroke="#2A2018" strokeWidth={1.1} strokeLinecap="round" />
      </svg>
    </div>
  );
}

const GLOW: Record<SteadyLevel, number> = { calm: 1, sway: 0.72, wobble: 0.48 };

/** The bushes and the ferns (on the terrace, the lip and the drop too), painted once for the measured player. */
function PaintedRows({ geo, terrace, ridge }: { geo: GardenGeo; terrace: TerraceGeo | null; ridge: RidgeGeo | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    try {
      const p = preparePaper(c, geo.W, geo.H);
      if (p) {
        if (ridge) paintRidgeRows(p, ridge);
        else if (terrace) paintTerraceRows(p, terrace);
        else paintRows(p, geo);
      }
    } catch (e) {
      console.warn('[TeaGarden] rows paint failed:', (e as Error).message);
    }
  }, [geo, terrace, ridge]);
  return <canvas ref={ref} className="absolute inset-0 w-full h-full" data-testid="tea-rows-paint" aria-hidden="true" />;
}

export function TeaRows(props: TeaRowsProps) {
  const { rig, geo, side, leafState, callKey, pluckKey, slipKey, fadeKey, steady, active } = props;
  const terrace = props.terrace ?? null;
  const ridge = props.ridge ?? null;
  const { W, H, cx, tr, arm } = rig;
  const top = rig.bushTopY;
  const feetY = Math.max(top + tr * 0.4, rig.ankleY);

  const s = Math.max(16, tr * 0.36);
  const clampX = (x: number) => Math.max(W * 0.07, Math.min(W * 0.93, x));
  const leafL = { x: clampX(rig.leafL.x), footY: top + tr * 0.01 };
  const leafR = { x: clampX(rig.leafR.x), footY: top + tr * 0.01 };
  const glow = props.lifting ? 0.42 : GLOW[steady];

  const pebbles = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const r = rand(slipKey * 7 + i + 1);
    // On the terrace every pebble skitters to the open side and drops away over the lip; on the ridge they roll
    // off the ledge either way and fall away into the drop in front.
    const dir = terrace ? 1 : i % 2 ? 1 : -1;
    const fall = terrace ? tr * (1.4 + r() * 1.6) : ridge ? tr * (1.2 + r() * 1.4) : tr * (0.3 + r() * 0.7);
    return {
      x: cx + (terrace ? (r() - 0.3) : dir) * arm * (0.05 + r() * 0.15), y: ridge ? ridge.faceTop - tr * 0.04 : feetY + tr * 0.06,
      rr: Math.max(2, tr * (0.022 + r() * 0.025)),
      px: `${dir * arm * (0.5 + r() * 0.9)}px`, py: `${fall}px`, pr: `${dir * (200 + r() * 360)}deg`, d: r() * 0.15,
      c: ['#A39A88', '#8C8170', '#BDB4A2', '#776D5E'][Math.floor(r() * 4)],
    };
  }), [slipKey, cx, arm, feetY, tr, terrace, ridge]);
  // The slope's earth round the feet; on the terrace it stops at the lip.
  const lip = terrace?.lip;
  const earthClip = lip
    ? `polygon(0px ${(feetY - tr * 0.2).toFixed(0)}px, ${lip[0].x.toFixed(0)}px ${(feetY - tr * 0.2).toFixed(0)}px, ${lip[0].x.toFixed(0)}px ${lip[0].y.toFixed(0)}px, ${lip[1].x.toFixed(0)}px ${lip[1].y.toFixed(0)}px, ${lip[2].x.toFixed(0)}px ${H}px, 0px ${H}px)`
    : undefined;

  return (
    <div className="absolute inset-0" data-testid="tea-rows" aria-hidden="true">
      <style dangerouslySetInnerHTML={{ __html: ROWS_CSS }} />
      {/* The slope's earth round the feet: the floor takes on the colour of the path. */}
      <div className="absolute inset-x-0" style={ridge ? {
        // On the ridge only the ledge's top: the earth shows round the feet, where the painted ledge is left clear.
        top: ridge.ledgeTop - tr * 0.5, height: ridge.faceTop - ridge.ledgeTop + tr * 0.6,
        background: 'linear-gradient(180deg, rgba(110, 81, 54, 0) 0%, rgba(110, 81, 54, 0.45) 45%, rgba(84, 60, 38, 0.7) 100%)',
        mixBlendMode: 'multiply',
      } : lip ? {
        top: 0, bottom: 0,
        background: `linear-gradient(180deg, rgba(110, 81, 54, 0) ${(feetY - tr * 0.2).toFixed(0)}px, rgba(110, 81, 54, 0.5) ${(feetY - tr * 0.05).toFixed(0)}px, rgba(62, 44, 28, 0.78) 100%)`,
        mixBlendMode: 'multiply', clipPath: earthClip,
      } : {
        top: feetY - tr * 0.2, bottom: 0,
        background: 'linear-gradient(180deg, rgba(110, 81, 54, 0) 0%, rgba(110, 81, 54, 0.5) 22%, rgba(62, 44, 28, 0.78) 100%)',
        mixBlendMode: 'multiply',
      }} />
      <PaintedRows geo={geo} terrace={terrace} ridge={ridge} />
      <svg className="absolute inset-0" width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ overflow: 'visible' }}>
        <defs>
          <radialGradient id="tgr-halog" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#FFF6C8" stopOpacity={0.95} />
            <stop offset="0.35" stopColor="#FFE07A" stopOpacity={0.5} />
            <stop offset="1" stopColor="#FFE07A" stopOpacity={0} />
          </radialGradient>
          <linearGradient id="tgr-shaftg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFF6D0" stopOpacity={0} />
            <stop offset="0.7" stopColor="#FFF0B0" stopOpacity={0.45} />
            <stop offset="1" stopColor="#FFF0B0" stopOpacity={0.75} />
          </linearGradient>
          <filter id="tgr-shaftblur" x="-60%" y="-10%" width="220%" height="120%"><feGaussianBlur stdDeviation={Math.max(2, s * 0.14)} /></filter>
          <linearGradient id="tgr-leafg" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#3E8A35" />
            <stop offset="1" stopColor="#A6DB5C" />
          </linearGradient>
          <linearGradient id="tgr-leafgw" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#756C3A" />
            <stop offset="1" stopColor="#B5A96A" />
          </linearGradient>
        </defs>

        {/* The leaves to pluck, on top of the bushes beside the player. */}
        <LeafSpot x={leafL.x} footY={leafL.footY} s={s} side="left" called={active && side === 'left'} leafState={leafState}
          callKey={callKey} pluckKey={pluckKey} fadeKey={fadeKey} glow={glow} />
        <LeafSpot x={leafR.x} footY={leafR.footY} s={s} side="right" called={active && side === 'right'} leafState={leafState}
          callKey={callKey} pluckKey={pluckKey} fadeKey={fadeKey} glow={glow} />

        {/* Pebbles rolling away down the path when a foot moves. */}
        {slipKey > 0 && (
          <g key={`peb-${slipKey}`}>
            {pebbles.map((p, i) => (
              <ellipse key={i} className="tgr-pebble" cx={p.x} cy={p.y} rx={p.rr * 1.2} ry={p.rr} fill={p.c} stroke="#4A4236" strokeWidth={0.6}
                style={{ ['--px' as string]: p.px, ['--py' as string]: p.py, ['--pr' as string]: p.pr, animationDelay: `${p.d}s` } as React.CSSProperties} />
            ))}
          </g>
        )}
      </svg>
      <Butterfly color="#F2A23A" wing2="#C8443A" left={Math.max(8, cx - arm * 1.5)} top={top - tr * 0.9} size={Math.max(16, tr * 0.16)}
        path={[[arm * 0.4, -tr * 0.3], [arm * 0.1, -tr * 0.6], [-arm * 0.3, -tr * 0.2]]} dur={9} delay={-2} />
      <Butterfly color="#7FB6E6" wing2="#3C6FB6" left={Math.min(W - 24, cx + arm * 1.25)} top={top - tr * 0.6} size={Math.max(14, tr * 0.13)}
        path={[[-arm * 0.3, -tr * 0.4], [arm * 0.15, -tr * 0.7], [arm * 0.35, -tr * 0.2]]} dur={11} delay={-5} />
    </div>
  );
}

export default TeaRows;
