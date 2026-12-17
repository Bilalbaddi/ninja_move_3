'use client';

/**
 * hampi-backdrop.tsx — the painted river bank at Hampi and everything on it
 * that moves, for every Boulders of Hampi level. Never interactive.
 *
 *   painted   the far bank and the river (backdrop) and the granite stacks
 *             and the two flat rocks (near), each painted twice: once in
 *             the rose light of dawn and once in the gold of morning. The
 *             morning fades in as the still landings add up, so the day
 *             breaks over the river as the player crosses it.
 *   moving    the sun, rising a little higher with every still landing;
 *             birds crossing the sky; a coracle drifting on the river with
 *             its boatman; langurs watching from the stacks, who scatter
 *             when the player slides; the saffron flag on the gopuram; at
 *             the end the temple's bells sounding across the water. All of
 *             it sits under a mask cut round the player, so nothing that
 *             moves ever crosses their body.
 */
import React from 'react';
import { paintBackdrop, paintMask, paintNear, paintSky, preparePaper, sunAt, type RiverGeo, type RockPlaces } from '@/lib/hampi/hampi-paint';
import { SAFFRON } from '@/lib/hampi/hampi-palette';

export interface HampiBackdropProps {
  geo: RiverGeo;
  rocks: RockPlaces | null;
  /** 0..1: still landings over the level's total (the sun's climb, the morning's arrival). */
  progress: number;
  slideKey: number;
  ending: boolean;
  allClean: boolean;
}

export const HAMPI_BACKDROP_CSS = `
@keyframes hp-fly { 0% { transform: translateX(-12vw); } 100% { transform: translateX(112vw); } }
@keyframes hp-flap { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(0.45); } }
@keyframes hp-drift { 0% { transform: translateX(0); } 100% { transform: translateX(var(--hp-dx)); } }
@keyframes hp-bob { 0%, 100% { transform: translateY(0) rotate(-1.5deg); } 50% { transform: translateY(2px) rotate(1.5deg); } }
@keyframes hp-tail { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(7deg); } }
@keyframes hp-head { 0%, 70%, 100% { transform: rotate(0deg); } 78%, 92% { transform: rotate(-14deg); } }
@keyframes hp-scatter { 0% { transform: translate(0, 0); opacity: 1; } 14% { transform: translate(calc(var(--hp-away) * 0.3), var(--hp-up)); opacity: 1; }
  34% { transform: translate(var(--hp-away), calc(var(--hp-up) * 0.4)); opacity: 0; } 76% { transform: translate(var(--hp-away), 0); opacity: 0; } 100% { transform: translate(0, 0); opacity: 1; } }
@keyframes hp-flag { 0%, 100% { transform: skewY(0deg) scaleX(1); } 50% { transform: skewY(-8deg) scaleX(0.9); } }
@keyframes hp-ring { 0% { transform: translate(-50%, -50%) scale(0.2); opacity: 0.9; } 100% { transform: translate(-50%, -50%) scale(1); opacity: 0; } }
@keyframes hp-twinkle { 0%, 100% { opacity: 0.15; transform: scale(0.6); } 50% { opacity: 1; transform: scale(1); } }
@keyframes hp-mist { 0% { transform: translateX(-18%); } 100% { transform: translateX(18%); } }
.hp-fly { position: absolute; left: 0; animation: hp-fly linear infinite; }
.hp-flap { transform-box: fill-box; transform-origin: 50% 100%; animation: hp-flap 0.5s ease-in-out infinite; }
.hp-drift { position: absolute; animation: hp-drift linear infinite alternate; }
.hp-bob { animation: hp-bob 3.2s ease-in-out infinite; transform-origin: 50% 80%; }
.hp-tail { transform-box: fill-box; transform-origin: 0% 0%; animation: hp-tail 4.5s ease-in-out infinite; }
.hp-head { transform-box: fill-box; transform-origin: 30% 90%; animation: hp-head 7s ease-in-out infinite; }
.hp-scatter { animation: hp-scatter 3.2s cubic-bezier(.3,.7,.3,1) 1 both; }
.hp-flag { transform-box: fill-box; transform-origin: 0% 50%; animation: hp-flag 1.4s ease-in-out infinite; }
.hp-ring { position: absolute; border-radius: 50%; border: 2px solid rgba(255, 226, 150, 0.85); animation: hp-ring 2.4s ease-out infinite; pointer-events: none; }
.hp-twinkle { position: absolute; border-radius: 50%; animation: hp-twinkle ease-in-out infinite; }
.hp-mist { position: absolute; left: -20%; width: 140%; animation: hp-mist ease-in-out infinite alternate; }
@media (prefers-reduced-motion: reduce) {
  .hp-fly, .hp-flap, .hp-drift, .hp-bob, .hp-tail, .hp-head, .hp-scatter, .hp-flag, .hp-ring, .hp-twinkle, .hp-mist { animation: none !important; }
  .hp-fly, .hp-ring { display: none; }
}
`;

/** A grey Hanuman langur, sitting side-on on its rock, arm on its knee, its long tail hanging (facing right at scale 1). */
export function Langur({ x, y, s, facing }: { x: number; y: number; s: number; facing: 1 | -1 }) {
  const w = 60 * s;
  const h = 80 * s;
  return (
    <div style={{ position: 'absolute', left: x - w / 2, top: y - h * 0.7, width: w, height: h }}>
      <svg viewBox="0 0 60 80" width={w} height={h} style={{ transform: facing < 0 ? 'scaleX(-1)' : undefined, overflow: 'visible' }}>
        <defs>
          <linearGradient id="hpLangurFur" x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0" stopColor="#E2DAC9" />
            <stop offset="0.55" stopColor="#B5AC9C" />
            <stop offset="1" stopColor="#7C7366" />
          </linearGradient>
        </defs>
        {/* The tail, hanging over the rock's edge and curling at its tip. */}
        <g className="hp-tail">
          <path d="M15 54 C 8 61, 6 70, 9 78 C 11 84, 18 86, 21 81" stroke="#958C80" strokeWidth={3.2} fill="none" strokeLinecap="round" />
        </g>
        {/* The body, leaning forward. */}
        <path d="M19 30 C 12 34, 10 46, 13 54 C 17 61, 30 61, 34 55 C 37 49, 35 37, 29 31 Z" fill="url(#hpLangurFur)" />
        <path d="M16 36 C 13 42, 13 50, 16 55" stroke="#8B8275" strokeWidth={2} fill="none" opacity={0.6} />
        {/* The knee drawn up, the shin and the black foot. */}
        <path d="M24 51 C 29 44, 38 44, 41 50 C 43 56, 37 59, 30 58 Z" fill="#CBC2B2" />
        <path d="M38 52 L 39 61" stroke="#9E9587" strokeWidth={3.4} strokeLinecap="round" />
        <ellipse cx={42} cy={62} rx={4.4} ry={1.9} fill="#1C1816" />
        {/* The long arm resting on the knee, the hand black. */}
        <path d="M27 34 C 32 39, 36 43, 38.5 48" stroke="#B9B0A1" strokeWidth={3.2} strokeLinecap="round" fill="none" />
        <ellipse cx={39} cy={49.5} rx={2.2} ry={1.8} fill="#1C1816" />
        {/* The head: a pale ruff round a black face, a brow ridge, the small ears. */}
        <g className="hp-head">
          <circle cx={31} cy={23} r={7.6} fill="#E6DECF" />
          <path d="M24.5 20 C 26 13.5, 36 13, 38 19" stroke="#F3EDE1" strokeWidth={2.4} fill="none" strokeLinecap="round" />
          <ellipse cx={34} cy={24.6} rx={4.4} ry={5.3} fill="#1A1614" />
          <path d="M30.6 21.4 C 32.6 20.2, 35.6 20.2, 37.2 21.6" stroke="#2E2824" strokeWidth={1.3} fill="none" />
          <circle cx={35.4} cy={23.3} r={0.8} fill="#F2E3BE" />
          <circle cx={32.6} cy={23.4} r={0.7} fill="#F2E3BE" />
          <ellipse cx={25.4} cy={23.6} rx={1.5} ry={2} fill="#3A322C" />
        </g>
      </svg>
    </div>
  );
}

/** A Hampi coracle: a round woven boat, its boatman paddling. */
function Coracle({ s }: { s: number }) {
  const w = 84 * s;
  const h = 50 * s;
  return (
    <svg viewBox="0 0 84 50" width={w} height={h} className="hp-bob" style={{ overflow: 'visible' }}>
      <ellipse cx={42} cy={40} rx={34} ry={5} fill="rgba(20, 20, 40, 0.28)" />
      {/* The boatman, on the far side. */}
      <path d="M44 32 L 46 16 C 46 13, 52 13, 52 16 L 53 32 Z" fill="#3A2622" />
      <circle cx={49} cy={11} r={4} fill="#7A4A32" />
      <path d="M44.6 9.5 C 46 5.5, 52 5.5, 53.4 9.5 Z" fill="#F2EADB" />
      <path d="M38 6 L 60 40" stroke="#5B3A22" strokeWidth={1.8} strokeLinecap="round" />
      <path d="M58 36 L 64 46 L 61 47 Z" fill="#5B3A22" />
      {/* The bowl, woven bamboo sealed with tar. */}
      <path d="M10 26 C 10 42, 74 42, 74 26 Z" fill="#6B4A2E" />
      <path d="M10 26 C 10 42, 74 42, 74 26" stroke="#3E2A1A" strokeWidth={1.4} fill="none" />
      {[18, 28, 38, 48, 58, 68].map(x => (
        <path key={x} d={`M${x} 27 C ${x - 2} 33, ${x - 1} 37, ${x + 2} 39`} stroke="rgba(30, 18, 10, 0.5)" strokeWidth={0.9} fill="none" />
      ))}
      <path d="M14 32 C 30 35, 54 35, 70 32" stroke="rgba(30, 18, 10, 0.5)" strokeWidth={0.9} fill="none" />
      <ellipse cx={42} cy={26} rx={32} ry={5} fill="#8A6440" stroke="#3E2A1A" strokeWidth={1.4} />
      <ellipse cx={42} cy={26.5} rx={27} ry={3.4} fill="#4A3220" />
    </svg>
  );
}

function Birds({ geo }: { geo: RiverGeo }) {
  const flocks = React.useMemo(() => [
    { y: geo.horizonY * 0.28, dur: 34, delay: -8, n: 4, s: 1 },
    { y: geo.horizonY * 0.5, dur: 48, delay: -30, n: 3, s: 0.8 },
  ], [geo.horizonY]);
  return (
    <>
      {flocks.map((f, i) => (
        <div key={i} className="hp-fly" style={{ top: f.y, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s` }}>
          <svg width={70 * f.s * geo.k} height={30 * f.s * geo.k} viewBox="0 0 70 30" style={{ overflow: 'visible' }}>
            {Array.from({ length: f.n }, (_, j) => (
              <g key={j} transform={`translate(${j * 16 + (j % 2) * 4} ${(j % 2) * 7 + j * 2})`}>
                <path className="hp-flap" style={{ animationDelay: `${-j * 0.13}s` }} d="M0 6 Q 4 0 8 5 Q 12 0 16 6" stroke="rgba(44, 30, 40, 0.75)" strokeWidth={1.6} fill="none" strokeLinecap="round" />
              </g>
            ))}
          </svg>
        </div>
      ))}
    </>
  );
}

/** The sun's road of light on the water: a few glints that come and go. */
function Glints({ geo, progress }: { geo: RiverGeo; progress: number }) {
  const sp = sunAt(geo, progress);
  const glints = React.useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const r = (n: number) => {
      const v = Math.sin((i + 1) * 77.7 + n * 19.3) * 43758.5453;
      return v - Math.floor(v);
    };
    const v = r(1);
    return { dy: (geo.H - geo.horizonY) * v * v * 0.9 + 4, dx: (r(2) - 0.5) * (30 + 220 * v) * geo.k, size: (2 + 4 * v) * geo.k, dur: 1.6 + r(3) * 2.4, delay: -r(4) * 4 };
  }), [geo]);
  return (
    <>
      {glints.map((g, i) => (
        <span key={i} className="hp-twinkle" style={{
          left: sp.x + g.dx - g.size / 2, top: geo.horizonY + g.dy - g.size / 2, width: g.size, height: g.size,
          background: 'radial-gradient(circle, rgba(255, 250, 230, 1) 0%, rgba(255, 220, 150, 0.6) 45%, rgba(255, 220, 150, 0) 70%)',
          animationDuration: `${g.dur}s`, animationDelay: `${g.delay}s`, transition: 'left 2s ease',
        }} />
      ))}
    </>
  );
}

export function useCanvasPaint(paint: (c: HTMLCanvasElement) => void, deps: React.DependencyList) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    const c = ref.current;
    if (!c) return;
    try { paint(c); } catch (e) { console.warn('[Hampi] paint failed:', (e as Error).message); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

function HampiBackdropImpl({ geo, rocks, progress, slideKey, ending, allClean }: HampiBackdropProps) {
  const dawnSky = useCanvasPaint(c => { const p = preparePaper(c, geo.W, geo.H); if (p) paintSky(p, geo, 'dawn'); }, [geo]);
  const daySky = useCanvasPaint(c => { const p = preparePaper(c, geo.W, geo.H); if (p) paintSky(p, geo, 'day'); }, [geo]);
  const dawnBack = useCanvasPaint(c => { const p = preparePaper(c, geo.W, geo.H); if (p) paintBackdrop(p, geo, 'dawn'); }, [geo]);
  const dayBack = useCanvasPaint(c => { const p = preparePaper(c, geo.W, geo.H); if (p) paintBackdrop(p, geo, 'day'); }, [geo]);
  const rockKey = rocks ? `${Math.round(rocks.a)}:${Math.round(rocks.b)}` : 'none';
  const dawnNear = useCanvasPaint(c => { const p = preparePaper(c, geo.W, geo.H); if (p) paintNear(p, geo, rocks, 'dawn'); }, [geo, rockKey]);
  const dayNear = useCanvasPaint(c => { const p = preparePaper(c, geo.W, geo.H); if (p) paintNear(p, geo, rocks, 'day'); }, [geo, rockKey]);
  const mask = React.useMemo(() => {
    if (typeof document === 'undefined') return null;
    return paintMask(document.createElement('canvas'), geo);
  }, [geo]);

  const day = Math.max(0, Math.min(1, progress));
  const sun = sunAt(geo, day);
  const R = geo.sun.r;
  const fade: React.CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%', transition: 'opacity 2.4s ease' };
  const masked: React.CSSProperties = mask
    ? { maskImage: `url(${mask})`, WebkitMaskImage: `url(${mask})`, maskSize: '100% 100%', WebkitMaskSize: '100% 100%' } as React.CSSProperties
    : {};
  const templeTop = geo.temple.baseY - geo.temple.h;
  const flagH = geo.temple.h * 0.08;
  return (
    <div className="absolute inset-0 pointer-events-none" data-testid="hampi-backdrop">
      <style dangerouslySetInnerHTML={{ __html: HAMPI_BACKDROP_CSS }} />
      <canvas ref={dawnSky} style={{ ...fade, opacity: 1 }} />
      <canvas ref={daySky} style={{ ...fade, opacity: day }} />
      {/* The sun, between the sky and the hills, under the mask round the player. */}
      <div className="absolute inset-0" style={masked}>
        <div style={{
          position: 'absolute', left: sun.x - R * 3, top: sun.y - R * 3, width: R * 6, height: R * 6,
          background: `radial-gradient(circle, rgba(255, 252, 235, 1) 0%, rgba(255, 238, 180, 1) ${(100 / 6).toFixed(1)}%, rgba(255, 196, 110, 0.6) ${(100 / 4.6).toFixed(1)}%, rgba(255, 160, 90, 0.2) 42%, rgba(255, 160, 90, 0) 70%)`,
          transition: 'left 2.2s cubic-bezier(.3,.7,.3,1), top 2.2s cubic-bezier(.3,.7,.3,1)',
        }} data-testid="hampi-sun" />
      </div>
      <canvas ref={dawnBack} style={{ ...fade, opacity: 1 }} />
      <canvas ref={dayBack} style={{ ...fade, opacity: day }} />
      {/* What moves on the far side, under the mask round the player. */}
      <div className="absolute inset-0" style={masked}>
        <Birds geo={geo} />
        <div className="hp-mist" style={{
          top: geo.horizonY - geo.LL * 0.06, height: geo.LL * 0.3, animationDuration: '22s',
          background: 'radial-gradient(50% 50% at 50% 50%, rgba(255, 236, 225, 0.55) 0%, rgba(255, 236, 225, 0) 70%)',
        }} />
        <div className="hp-drift" style={{
          left: geo.coracle.x0, top: geo.coracle.y - 30 * geo.coracle.s, animationDuration: '70s', ['--hp-dx' as string]: `${geo.coracle.x1 - geo.coracle.x0}px`,
        } as React.CSSProperties}>
          <Coracle s={geo.coracle.s} />
        </div>
        <Glints geo={geo} progress={day} />
        {/* The saffron flag on the gopuram's crown. */}
        <svg style={{ position: 'absolute', left: geo.temple.x, top: templeTop - flagH * 1.6, overflow: 'visible' }} width={flagH * 1.4} height={flagH * 2}>
          <line x1={0} y1={0} x2={0} y2={flagH * 2} stroke="#5A3A2A" strokeWidth={Math.max(1, geo.k)} />
          <path className="hp-flag" d={`M0 0 L ${flagH * 1.3} ${flagH * 0.35} L 0 ${flagH * 0.75} Z`} fill={SAFFRON} />
        </svg>
        {/* The temple's bells at the end, ringing out across the water. */}
        {ending && (
          <>
            {[0, 0.8, 1.6].map(d => (
              <span key={d} className="hp-ring" style={{
                left: geo.temple.x, top: templeTop + geo.temple.h * 0.3, width: geo.temple.h * (allClean ? 1.6 : 1.1), height: geo.temple.h * (allClean ? 1.6 : 1.1), animationDelay: `${d}s`,
              }} />
            ))}
          </>
        )}
      </div>
      <canvas ref={dawnNear} style={{ ...fade, opacity: 1 }} />
      <canvas ref={dayNear} style={{ ...fade, opacity: day }} />
      {/* The langurs on the stacks: they watch, and scatter at a slide. */}
      <div className="absolute inset-0" style={masked}>
        {geo.langurs.map((l, i) => (
          <div key={`${i}:${slideKey}`} className={slideKey > 0 ? 'hp-scatter' : undefined}
            style={{
              position: 'absolute', inset: 0, animationDelay: `${i * 0.12}s`,
              ['--hp-away' as string]: `${l.facing > 0 ? -geo.LL * 0.6 : geo.LL * 0.6}px`, ['--hp-up' as string]: `${-geo.LL * 0.35}px`,
            } as React.CSSProperties}>
            <Langur x={l.x} y={l.y} s={l.s} facing={l.facing} />
          </div>
        ))}
      </div>
    </div>
  );
}

export const HampiBackdrop = React.memo(HampiBackdropImpl);
