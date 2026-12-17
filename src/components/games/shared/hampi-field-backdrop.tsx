'use client';

/**
 * hampi-field-backdrop.tsx — the painted boulder field at Hampi (Level 2)
 * and everything in it that moves. Never interactive.
 *
 *   painted   the sky with its towering morning cloud, the boulder hills,
 *             the green valley and the gopuram (backdrop), and the granite
 *             of Hemakuta with the two great boulders and the gap between
 *             them (near), each painted twice: in the gold of the early
 *             morning and in the clear light of a little later. The later
 *             light fades in as the still landings add up.
 *   moving    the sun, climbing with every still landing; a pair of
 *             Brahminy kites circling on the thermals; a flock of parakeets
 *             crossing to the ruins; motes of dust drifting in the light;
 *             yellow butterflies over the warm rock; the langurs on their
 *             boulders, who scatter when the player slides; the saffron flag
 *             on the gopuram; at the end the temple's bells, and the
 *             pigeons going up from its tower. All of it under the mask cut
 *             round the player, so nothing that moves ever crosses the body.
 */
import React from 'react';
import { paintMask, preparePaper, sunAt, type RockPlaces } from '@/lib/hampi/hampi-paint';
import { paintFieldBackdrop, paintFieldNear, paintFieldSky, type FieldGeo } from '@/lib/hampi/hampi-field-paint';
import { SAFFRON } from '@/lib/hampi/hampi-palette';
import { HAMPI_BACKDROP_CSS, Langur, useCanvasPaint } from './hampi-backdrop';

export interface HampiFieldBackdropProps {
  geo: FieldGeo;
  rocks: RockPlaces | null;
  /** 0..1: still landings over the level's total (the sun's climb, the later light). */
  progress: number;
  slideKey: number;
  ending: boolean;
  allClean: boolean;
}

const CSS = `
@keyframes hpf-orbit { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes hpf-bank { 0%, 100% { transform: rotate(-8deg); } 50% { transform: rotate(10deg); } }
@keyframes hpf-mote { 0% { transform: translate(0, 0); opacity: 0; } 15% { opacity: var(--o); } 85% { opacity: var(--o); } 100% { transform: translate(var(--dx), var(--dy)); opacity: 0; } }
@keyframes hpf-flutter { 0%, 100% { transform: scaleX(1); } 50% { transform: scaleX(0.25); } }
@keyframes hpf-wander { 0% { transform: translate(0, 0); } 25% { transform: translate(var(--wx), calc(var(--wy) * -1)); } 50% { transform: translate(calc(var(--wx) * 0.4), var(--wy)); }
  75% { transform: translate(calc(var(--wx) * -0.6), calc(var(--wy) * -0.5)); } 100% { transform: translate(0, 0); } }
@keyframes hpf-rise { 0% { transform: translate(0, 0) scale(0.6); opacity: 0; } 12% { opacity: 1; } 100% { transform: translate(var(--dx), var(--dy)) scale(1); opacity: 0; } }
.hpf-orbit { position: absolute; animation: hpf-orbit linear infinite; }
.hpf-bank { animation: hpf-bank 3.4s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 50%; }
.hpf-mote { position: absolute; border-radius: 50%; animation: hpf-mote ease-in-out infinite; pointer-events: none; }
.hpf-flutter { transform-box: fill-box; transform-origin: 50% 50%; animation: hpf-flutter 0.22s ease-in-out infinite; }
.hpf-wander { position: absolute; animation: hpf-wander ease-in-out infinite; }
.hpf-rise { position: absolute; animation: hpf-rise 3.6s cubic-bezier(.2,.7,.3,1) 1 both; }
@media (prefers-reduced-motion: reduce) {
  .hpf-orbit, .hpf-bank, .hpf-mote, .hpf-flutter, .hpf-wander, .hpf-rise { animation: none !important; }
  .hpf-mote, .hpf-rise { display: none; }
}
`;

/** A Brahminy kite seen from below, gliding: chestnut wings with dark tips, a white head and breast, a rounded tail. Faces +x. */
function Kite({ s }: { s: number }) {
  const w = 70 * s;
  const h = 44 * s;
  return (
    <svg width={w} height={h} viewBox="-35 -22 70 44" style={{ overflow: 'visible', display: 'block' }} aria-hidden="true">
      <g className="hpf-bank">
        {/* The wings: long and broad, the fingered primaries dark. */}
        <path d="M2 -1 C -4 -10, -12 -19, -20 -21 L -22 -19 L -19 -17 L -21 -15 L -17 -14 L -18 -12 C -12 -9, -6 -4, -2 0 Z" fill="#8E3F1E" />
        <path d="M2 1 C -4 10, -12 19, -20 21 L -22 19 L -19 17 L -21 15 L -17 14 L -18 12 C -12 9, -6 4, -2 0 Z" fill="#8E3F1E" />
        <path d="M-20 -21 L -22 -19 L -19 -17 L -21 -15 L -17 -14 L -18 -12 L -15 -14 L -16 -18 Z" fill="#2A1A14" />
        <path d="M-20 21 L -22 19 L -19 17 L -21 15 L -17 14 L -18 12 L -15 14 L -16 18 Z" fill="#2A1A14" />
        {/* The tail, rounded. */}
        <path d="M-9 -3 C -15 -4, -19 -3, -20 0 C -19 3, -15 4, -9 3 Z" fill="#A14E26" />
        {/* The body: white head and breast, chestnut behind. */}
        <ellipse cx={-2} cy={0} rx={9} ry={3.6} fill="#A85226" />
        <ellipse cx={3} cy={0} rx={6} ry={3.4} fill="#F4EBDD" />
        <circle cx={8.5} cy={0} r={2.4} fill="#F7F0E4" />
        <path d="M10.6 -0.6 L 12.4 0 L 10.6 0.8 Z" fill="#E2B13A" />
      </g>
    </svg>
  );
}

/** A rose-ringed parakeet in flight, side-on: bright green, a long tapering tail, a red beak. */
function Parakeet({ x, y, s, delay }: { x: number; y: number; s: number; delay: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-14 1 L -4 0 L -4 2 Z" fill="#3E8E2E" />
      <ellipse cx={0} cy={0.5} rx={5} ry={2.2} fill="#5DBB3A" />
      <circle cx={4.6} cy={-0.4} r={1.9} fill="#6BCB44" />
      <path d="M6.2 -0.6 L 7.6 0.2 L 6.2 0.8 Z" fill="#D8352A" />
      <path className="hp-flap" style={{ animationDelay: `${delay}s`, animationDuration: '0.32s' }} d="M-1 0 C 0 -5, 3 -7, 5 -7 C 3 -4, 2 -2, 2 0 Z" fill="#4FA834" />
    </g>
  );
}

/** A common grass yellow, fluttering. */
function Butterfly({ s }: { s: number }) {
  return (
    <svg width={14 * s} height={12 * s} viewBox="-7 -6 14 12" style={{ overflow: 'visible', display: 'block' }} aria-hidden="true">
      <g className="hpf-flutter">
        <path d="M0 0 C -2 -5, -7 -6, -6 -1 C -6 2, -3 3, 0 0 Z" fill="#F6D640" />
        <path d="M0 0 C 2 -5, 7 -6, 6 -1 C 6 2, 3 3, 0 0 Z" fill="#F6D640" />
        <path d="M0 0 C -2 3, -5 5, -3 6 C -1 6, 0 3, 0 0 Z M0 0 C 2 3, 5 5, 3 6 C 1 6, 0 3, 0 0 Z" fill="#EBC22E" />
      </g>
      <path d="M0 -3 L 0 4" stroke="#3A2A14" strokeWidth={0.9} />
    </svg>
  );
}

/** A rock pigeon going up from the temple tower at the end. */
function Pigeon() {
  return (
    <svg width={14} height={9} viewBox="-7 -4.5 14 9" aria-hidden="true">
      <path className="hp-flap" d="M-6 0 Q -3 -4 0 -1 Q 3 -4 6 0" stroke="#6E6C78" strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <ellipse cx={0} cy={0.5} rx={2.2} ry={1.4} fill="#8C8A96" />
    </svg>
  );
}

function hash(i: number, salt: number): number {
  const v = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

function HampiFieldBackdropImpl({ geo, rocks, progress, slideKey, ending, allClean }: HampiFieldBackdropProps) {
  const morningSky = useCanvasPaint(c => { const p = preparePaper(c, geo.W, geo.H); if (p) paintFieldSky(p, geo, 'morning'); }, [geo]);
  const noonSky = useCanvasPaint(c => { const p = preparePaper(c, geo.W, geo.H); if (p) paintFieldSky(p, geo, 'noon'); }, [geo]);
  const morningBack = useCanvasPaint(c => { const p = preparePaper(c, geo.W, geo.H); if (p) paintFieldBackdrop(p, geo, 'morning'); }, [geo]);
  const noonBack = useCanvasPaint(c => { const p = preparePaper(c, geo.W, geo.H); if (p) paintFieldBackdrop(p, geo, 'noon'); }, [geo]);
  const rockKey = rocks ? `${Math.round(rocks.a)}:${Math.round(rocks.b)}` : 'none';
  const morningNear = useCanvasPaint(c => { const p = preparePaper(c, geo.W, geo.H); if (p) paintFieldNear(p, geo, rocks, 'morning'); }, [geo, rockKey]);
  const noonNear = useCanvasPaint(c => { const p = preparePaper(c, geo.W, geo.H); if (p) paintFieldNear(p, geo, rocks, 'noon'); }, [geo, rockKey]);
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
  const L = geo.LL;

  // Dust motes adrift in the sunlight, over the sides and the sky.
  const motes = React.useMemo(() => Array.from({ length: 22 }, (_, i) => ({
    x: hash(i, 1) * geo.W,
    y: geo.H * (0.12 + hash(i, 2) * 0.7),
    size: (1.5 + hash(i, 3) * 2.5) * geo.k,
    dur: 7 + hash(i, 4) * 8,
    delay: -hash(i, 5) * 12,
    dx: `${(hash(i, 6) - 0.3) * L * 0.5}px`,
    dy: `${-(0.1 + hash(i, 7) * 0.4) * L}px`,
    o: (0.35 + hash(i, 8) * 0.5).toFixed(2),
  })), [geo.W, geo.H, geo.k, L]);

  const butterflies = React.useMemo(() => {
    const side = geo.spanHalf + L * 0.48;
    return [
      { x: Math.max(L * 0.08, geo.cx - side), y: geo.floorY - L * 0.2, dur: 9, wx: L * 0.12, wy: L * 0.08 },
      { x: Math.min(geo.W - L * 0.08, geo.cx + side), y: geo.floorY - L * 0.32, dur: 11, wx: -L * 0.1, wy: L * 0.1 },
    ];
  }, [geo.spanHalf, geo.cx, geo.floorY, geo.W, L]);

  return (
    <div className="absolute inset-0 pointer-events-none" data-testid="hampi-field-backdrop">
      <style dangerouslySetInnerHTML={{ __html: HAMPI_BACKDROP_CSS + CSS }} />
      <canvas ref={morningSky} style={{ ...fade, opacity: 1 }} />
      <canvas ref={noonSky} style={{ ...fade, opacity: day }} />
      {/* The sun, between the sky and the hills, under the mask round the player: whiter as the morning goes on. */}
      <div className="absolute inset-0" style={masked}>
        <div style={{
          position: 'absolute', left: sun.x - R * 3.4, top: sun.y - R * 3.4, width: R * 6.8, height: R * 6.8,
          background: `radial-gradient(circle, rgba(255, 255, 248, 1) 0%, rgba(255, 248, 214, 1) ${(100 / 6.8).toFixed(1)}%, rgba(255, 222, 150, ${(0.62 - day * 0.2).toFixed(2)}) ${(100 / 5).toFixed(1)}%, rgba(255, 210, 140, 0.2) 40%, rgba(255, 210, 140, 0) 70%)`,
          transition: 'left 2.2s cubic-bezier(.3,.7,.3,1), top 2.2s cubic-bezier(.3,.7,.3,1)',
        }} data-testid="hampi-sun" />
      </div>
      <canvas ref={morningBack} style={{ ...fade, opacity: 1 }} />
      <canvas ref={noonBack} style={{ ...fade, opacity: day }} />
      {/* What moves in the air and on the far side, under the mask round the player. */}
      <div className="absolute inset-0" style={masked}>
        {geo.kites.map((kt, i) => (
          <div key={i} className="hpf-orbit" style={{
            left: kt.cx, top: kt.cy, width: 0, height: 0, animationDuration: `${kt.dur}s`, animationDelay: `${-i * 7}s`,
            animationDirection: i % 2 ? 'reverse' : 'normal',
          }}>
            <div style={{ position: 'absolute', left: kt.r, top: 0, transform: `translate(-50%, -50%) rotate(${i % 2 ? -90 : 90}deg)` }}>
              <Kite s={Math.max(0.35, kt.s)} />
            </div>
          </div>
        ))}
        <div className="hp-fly" style={{ top: geo.parakeetY, animationDuration: '30s', animationDelay: '-11s' }}>
          <svg width={110 * geo.k} height={40 * geo.k} viewBox="-10 -14 110 40" style={{ overflow: 'visible' }} aria-hidden="true">
            {[0, 1, 2, 3, 4].map(j => <Parakeet key={j} x={j * 18 + (j % 2) * 5} y={(j % 3) * 6} s={1.3} delay={-j * 0.07} />)}
          </svg>
        </div>
        {/* The saffron flag on the gopuram's crown. */}
        <svg style={{ position: 'absolute', left: geo.temple.x, top: templeTop - flagH * 1.6, overflow: 'visible' }} width={flagH * 1.4} height={flagH * 2}>
          <line x1={0} y1={0} x2={0} y2={flagH * 2} stroke="#5A3A2A" strokeWidth={Math.max(1, geo.k)} />
          <path className="hp-flag" d={`M0 0 L ${flagH * 1.3} ${flagH * 0.35} L 0 ${flagH * 0.75} Z`} fill={SAFFRON} />
        </svg>
        {motes.map((m, i) => (
          <span key={i} className="hpf-mote" style={{
            left: m.x, top: m.y, width: m.size, height: m.size, animationDuration: `${m.dur}s`, animationDelay: `${m.delay}s`,
            background: 'radial-gradient(circle, rgba(255, 252, 236, 1) 0%, rgba(255, 236, 190, 0.5) 50%, rgba(255, 236, 190, 0) 75%)',
            ['--dx' as string]: m.dx, ['--dy' as string]: m.dy, ['--o' as string]: m.o,
          } as React.CSSProperties} />
        ))}
        {/* The temple's bells at the end, and its pigeons going up. */}
        {ending && (
          <>
            {[0, 0.8, 1.6].map(d => (
              <span key={d} className="hp-ring" style={{
                left: geo.temple.x, top: templeTop + geo.temple.h * 0.3, width: geo.temple.h * (allClean ? 1.6 : 1.1), height: geo.temple.h * (allClean ? 1.6 : 1.1), animationDelay: `${d}s`,
              }} />
            ))}
            {Array.from({ length: allClean ? 9 : 4 }, (_, i) => (
              <div key={i} className="hpf-rise" style={{
                left: geo.temple.x + (hash(i, 9) - 0.5) * geo.temple.w, top: templeTop + geo.temple.h * (0.15 + hash(i, 10) * 0.3),
                animationDelay: `${0.3 + i * 0.18}s`,
                ['--dx' as string]: `${(hash(i, 11) - 0.5) * L * 1.2}px`, ['--dy' as string]: `${-(0.4 + hash(i, 12) * 0.5) * L}px`,
              } as React.CSSProperties}>
                <Pigeon />
              </div>
            ))}
          </>
        )}
      </div>
      <canvas ref={morningNear} style={{ ...fade, opacity: 1 }} />
      <canvas ref={noonNear} style={{ ...fade, opacity: day }} />
      {/* On the rocks: the langurs, who scatter at a slide, and the butterflies over the warm granite. */}
      <div className="absolute inset-0" style={masked}>
        {geo.langurs.map((l, i) => (
          <div key={`${i}:${slideKey}`} className={slideKey > 0 ? 'hp-scatter' : undefined}
            style={{
              position: 'absolute', inset: 0, animationDelay: `${i * 0.12}s`,
              ['--hp-away' as string]: `${l.facing > 0 ? -L * 0.6 : L * 0.6}px`, ['--hp-up' as string]: `${-L * 0.35}px`,
            } as React.CSSProperties}>
            <Langur x={l.x} y={l.y} s={l.s} facing={l.facing} />
          </div>
        ))}
        {butterflies.map((b, i) => (
          <div key={i} className="hpf-wander" style={{
            left: b.x, top: b.y, animationDuration: `${b.dur}s`, ['--wx' as string]: `${b.wx}px`, ['--wy' as string]: `${b.wy}px`,
          } as React.CSSProperties}>
            <Butterfly s={Math.max(0.9, geo.k * 1.1)} />
          </div>
        ))}
      </div>
    </div>
  );
}

export const HampiFieldBackdrop = React.memo(HampiFieldBackdropImpl);
