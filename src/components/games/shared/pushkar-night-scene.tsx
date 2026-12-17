'use client';

/**
 * pushkar-night-scene.tsx — what Level 3 ("The Night Show") adds to the
 * Pushkar fair, besides its night-time world:
 *
 *   NightDefs     the gradients every lantern shares, drawn once.
 *   Kandil        a paper lantern on the string above the high rope; its
 *                 glow is lit by the game layer as the drum roll goes on.
 *   SkyLanterns   paper sky lanterns that rise from the fair below: a few for
 *                 every hold kept to the last beat, a whole flight at the end.
 *   Fireworks     the finale: bursts of gold, rani pink and turquoise.
 *   LanternBadge  a sky lantern for the ending card.
 *   ArmsChip      "Arms crossed" / "Cross your arms", while setting.
 *
 * Everything animates with transform and opacity only (no filters), and
 * nothing here counts anything: the layer passes the engine's own state.
 */

import React, { useMemo } from 'react';
import { BRASS_LIGHT, CREAM, INDIGO_DEEP, MARIGOLD, MARIGOLD_DEEP, RANI, TURQUOISE, rgba } from './pushkar-palette';
import { PK_BODY } from './pushkar-fonts';

export const PUSHKAR_NIGHT_CSS = `
@keyframes pkn-rise { 0% { transform: translate3d(0, 0, 0); opacity: 0; } 6% { opacity: 1; } 82% { opacity: 1; } 100% { transform: translate3d(var(--dx), -118vh, 0); opacity: 0; } }
@keyframes pkn-bob { 0%, 100% { transform: translateX(-7px) rotate(-4deg); } 50% { transform: translateX(7px) rotate(4deg); } }
@keyframes pkn-flame { 0%, 100% { opacity: 0.85; transform: scale(1); } 40% { opacity: 1; transform: scale(1.08); } 70% { opacity: 0.9; transform: scale(0.95); } }
@keyframes pkn-spark { 0% { transform: rotate(var(--a)) translateX(0) scale(1.2); opacity: 0; } 8% { opacity: 1; } 70% { opacity: 0.9; } 100% { transform: rotate(var(--a)) translateX(var(--r)) translateY(22px) scale(0.35); opacity: 0; } }
@keyframes pkn-flash { 0% { transform: scale(0.2); opacity: 0; } 12% { opacity: 0.9; } 100% { transform: scale(1.6); opacity: 0; } }
@keyframes pkn-rocket { 0% { transform: translateY(46vh) scaleY(0.6); opacity: 0; } 15% { opacity: 1; } 100% { transform: translateY(0) scaleY(1); opacity: 0; } }
@keyframes pkn-chip { from { opacity: 0; transform: translate(-50%, -6px); } to { opacity: 1; transform: translate(-50%, 0); } }
.pkn-rise { animation: pkn-rise var(--dur) cubic-bezier(.35,.05,.55,1) var(--delay) both; }
.pkn-bob { animation: pkn-bob var(--bob) ease-in-out infinite; }
.pkn-flame { transform-box: fill-box; transform-origin: 50% 70%; animation: pkn-flame 1.3s ease-in-out infinite; }
.pkn-spark { animation: pkn-spark 1.7s cubic-bezier(.15,.6,.3,1) var(--delay) both; }
.pkn-flash { animation: pkn-flash 0.9s ease-out var(--delay) both; }
.pkn-rocket { animation: pkn-rocket 0.75s ease-out var(--delay) both; }
.pkn-chip { animation: pkn-chip 0.4s ease-out both; }
@media (prefers-reduced-motion: reduce) {
  .pkn-rise, .pkn-spark, .pkn-flash, .pkn-rocket { display: none; }
  .pkn-bob, .pkn-flame { animation: none !important; }
}
`;

/** A small seeded random source, so a burst looks the same on every re-render. */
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

/** The gradients every lantern shares. Render once, before any lantern. */
export function NightDefs() {
  return (
    <svg width={0} height={0} style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <radialGradient id="pkn-paper" cx="0.5" cy="0.62" r="0.62">
          <stop offset="0" stopColor="#FFF6D2" />
          <stop offset="0.45" stopColor="#FFC867" />
          <stop offset="1" stopColor="#E3702A" />
        </radialGradient>
        <radialGradient id="pkn-halo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFD58A" stopOpacity="0.75" />
          <stop offset="0.45" stopColor="#FFB35A" stopOpacity="0.28" />
          <stop offset="1" stopColor="#FF9A3C" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="pkn-flame" cx="0.5" cy="0.6" r="0.5">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.5" stopColor="#FFF0A8" />
          <stop offset="1" stopColor="#FFB040" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pkn-brass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FCE7A8" />
          <stop offset="0.5" stopColor="#D9A84E" />
          <stop offset="1" stopColor="#8E5E22" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** A paper sky lantern, about 40 × 56, its mouth (and flame) at the bottom. */
function SkyLanternArt({ size }: { size: number }) {
  return (
    <svg viewBox="-30 -40 60 80" width={size} height={(size * 80) / 60} style={{ overflow: 'visible', display: 'block' }} aria-hidden="true">
      <circle cx={0} cy={4} r={34} fill="url(#pkn-halo)" />
      <path d="M-16 -30 C -18 -36 18 -36 16 -30 L 12 22 C 10 26 -10 26 -12 22 Z" fill="url(#pkn-paper)" />
      <path d="M-6 -33 L -4 24 M 6 -33 L 4 24" stroke="rgba(170, 70, 20, 0.28)" strokeWidth={1} />
      <path d="M-13 20 C -6 24 6 24 13 20" stroke="rgba(150, 60, 20, 0.5)" strokeWidth={1.4} fill="none" />
      <ellipse className="pkn-flame" cx={0} cy={18} rx={6} ry={8} fill="url(#pkn-flame)" />
    </svg>
  );
}

/**
 * Sky lanterns rising from the fair below, once per `burstKey` (0 = none).
 * They rise behind the player: render this under the camera stage.
 */
export function SkyLanterns({ burstKey, count }: { burstKey: number; count: number }) {
  const items = useMemo(() => {
    const r = rng(burstKey * 4111 + 3);
    return Array.from({ length: count }, (_, i) => ({
      i,
      left: 4 + r() * 92,
      // They lift off from the fair below the rope, above the cards at the foot of the screen.
      from: 24 + r() * 16,
      size: 22 + r() * 30,
      dur: 8 + r() * 5,
      delay: r() * (count > 8 ? 2.4 : 1.0),
      dx: (r() - 0.5) * 22,
      bob: 2.6 + r() * 2,
      far: r() < 0.4,
    }));
  }, [burstKey, count]);
  if (burstKey <= 0) return null;
  return (
    <div key={burstKey} className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {items.map(it => (
        <div
          key={it.i}
          className="pkn-rise"
          style={{
            position: 'absolute',
            left: `${it.left}%`,
            bottom: `${it.from}%`,
            opacity: it.far ? 0.75 : 1,
            ['--dur' as string]: `${it.dur}s`,
            ['--delay' as string]: `${it.delay}s`,
            ['--dx' as string]: `${it.dx}vw`,
          } as React.CSSProperties}
        >
          <div className="pkn-bob" style={{ ['--bob' as string]: `${it.bob}s` } as React.CSSProperties}>
            <SkyLanternArt size={it.far ? it.size * 0.6 : it.size} />
          </div>
        </div>
      ))}
    </div>
  );
}

const SPARK_COLOURS = ['#FFE07A', '#FFB547', RANI, TURQUOISE, '#FFFFFF', '#FF7A45'];

/** The finale's fireworks, once per `burstKey`: a rocket's streak, a flash, and a ring of sparks. Render under the stage. */
export function Fireworks({ burstKey, bursts = 7 }: { burstKey: number; bursts?: number }) {
  const items = useMemo(() => {
    const r = rng(burstKey * 977 + 41);
    return Array.from({ length: bursts }, (_, i) => {
      const colour = SPARK_COLOURS[Math.floor(r() * SPARK_COLOURS.length)];
      const second = SPARK_COLOURS[Math.floor(r() * SPARK_COLOURS.length)];
      const n = 22;
      const radius = 80 + r() * 70;
      const delay = 0.3 + i * 0.55 + r() * 0.3;
      return {
        i,
        x: 8 + r() * 84,
        y: 6 + r() * 26,
        delay,
        radius,
        sparks: Array.from({ length: n }, (_, k) => ({
          k,
          a: (k / n) * 360 + r() * 8,
          r: radius * (0.75 + r() * 0.35),
          c: k % 3 === 0 ? second : colour,
          s: 4.5 + r() * 3,
        })),
        colour,
      };
    });
  }, [burstKey, bursts]);
  if (burstKey <= 0) return null;
  return (
    <div key={burstKey} className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {items.map(b => (
        <div key={b.i} style={{ position: 'absolute', left: `${b.x}%`, top: `${b.y}%`, width: 0, height: 0 }}>
          <div className="pkn-rocket" style={{ position: 'absolute', left: -1.5, top: 0, width: 3, height: 40, borderRadius: 2, background: `linear-gradient(180deg, ${rgba('#FFF4D0', 0.95)}, ${rgba('#FFB547', 0)})`, ['--delay' as string]: `${(b.delay - 0.75).toFixed(2)}s` } as React.CSSProperties} />
          <div className="pkn-flash" style={{ position: 'absolute', left: -b.radius * 0.8, top: -b.radius * 0.8, width: b.radius * 1.6, height: b.radius * 1.6, borderRadius: '50%', background: `radial-gradient(circle, ${rgba('#FFF8E0', 0.85)}, ${rgba(b.colour, 0.25)} 40%, transparent 70%)`, ['--delay' as string]: `${b.delay.toFixed(2)}s` } as React.CSSProperties} />
          {b.sparks.map(s => (
            <div
              key={s.k}
              className="pkn-spark"
              style={{
                position: 'absolute',
                left: -s.s / 2,
                top: -s.s / 2,
                width: s.s * 3.4,
                height: s.s,
                borderRadius: s.s,
                background: `linear-gradient(90deg, ${rgba(s.c, 0)}, ${s.c})`,
                transformOrigin: `${s.s / 2}px ${s.s / 2}px`,
                ['--a' as string]: `${s.a.toFixed(1)}deg`,
                ['--r' as string]: `${s.r.toFixed(0)}px`,
                ['--delay' as string]: `${b.delay.toFixed(2)}s`,
              } as React.CSSProperties}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * One paper kandil on the string above the high rope, hung from (0, 0),
 * about 26 wide and 60 tall at `s` = 1. The glow behind it is a separate
 * element so the layer can light it as the drum roll goes on.
 */
export function Kandil({ s, tone }: { s: number; tone: number }) {
  const panels = [[RANI, MARIGOLD], [MARIGOLD, '#E2572A'], [TURQUOISE, MARIGOLD], ['#E2572A', RANI]][tone % 4];
  return (
    <g transform={`scale(${s})`}>
      <path d="M0 0 L 0 8" stroke="#3A2414" strokeWidth={1.4} />
      <rect x={-5} y={8} width={10} height={4} rx={1.4} fill="url(#pkn-brass)" />
      {/* the body: six panels of paper round a bamboo frame */}
      <path d="M-5 12 L -13 24 L -13 42 L -5 52 L 5 52 L 13 42 L 13 24 L 5 12 Z" fill={panels[0]} />
      <path d="M-5 12 L -13 24 L -13 42 L -5 52 L 0 52 L 0 12 Z" fill={panels[1]} opacity={0.85} />
      <path d="M-9 20 L -9 46 M 9 20 L 9 46 M 0 12 L 0 52" stroke="rgba(255, 244, 214, 0.55)" strokeWidth={0.9} />
      <path d="M-13 24 L 13 24 M -13 42 L 13 42" stroke="url(#pkn-brass)" strokeWidth={1.6} />
      <ellipse cx={0} cy={33} rx={7} ry={9} fill="#FFF2C4" opacity={0.55} />
      {/* the fringe */}
      {[-4, -1.5, 1, 3.5].map((x, i) => (
        <path key={i} d={`M${x} 52 L ${x - 0.6} 61`} stroke={i % 2 ? MARIGOLD : RANI} strokeWidth={1.4} strokeLinecap="round" />
      ))}
    </g>
  );
}

/** A sky lantern for the ending card. */
export function LanternBadge({ size }: { size: number }) {
  return (
    <svg viewBox="-50 -50 100 100" width={size} height={size} aria-hidden="true">
      <circle cx={0} cy={2} r={46} fill="url(#pkn-halo)" />
      {[[-34, -30, 1.6], [30, -36, 1.2], [36, 20, 1.4], [-38, 26, 1.1]].map(([x, y, r], i) => (
        <path key={i} d={`M${x} ${y - 3 * r} L ${x + r} ${y - r} L ${x + 3 * r} ${y} L ${x + r} ${y + r} L ${x} ${y + 3 * r} L ${x - r} ${y + r} L ${x - 3 * r} ${y} L ${x - r} ${y - r} Z`} fill="#FFF3C0" />
      ))}
      <g transform="translate(0 -4) scale(1.05)">
        <path d="M-16 -30 C -18 -36 18 -36 16 -30 L 12 22 C 10 26 -10 26 -12 22 Z" fill="url(#pkn-paper)" stroke="rgba(150, 60, 20, 0.35)" strokeWidth={1} />
        <path d="M-6 -33 L -4 24 M 6 -33 L 4 24" stroke="rgba(170, 70, 20, 0.28)" strokeWidth={1} />
        <ellipse cx={0} cy={18} rx={6} ry={8} fill="url(#pkn-flame)" />
      </g>
    </svg>
  );
}

/** While the feet are being set: are the arms seen crossed? */
export function ArmsChip({ ok, top }: { ok: boolean; top: number | string }) {
  return (
    <div
      key={ok ? 'ok' : 'no'}
      className="pkn-chip absolute z-20 pointer-events-none"
      style={{
        left: '50%',
        top,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '7px 14px 7px 8px',
        borderRadius: 999,
        background: ok ? `linear-gradient(170deg, ${rgba('#FFF4D6', 0.97)}, ${rgba('#F8DFA4', 0.97)})` : rgba(INDIGO_DEEP, 0.9),
        boxShadow: `0 0 0 1.5px ${ok ? MARIGOLD_DEEP : rgba(BRASS_LIGHT, 0.9)}, 0 10px 24px rgba(5, 6, 30, 0.45)`,
        color: ok ? INDIGO_DEEP : CREAM,
        fontFamily: PK_BODY,
        fontWeight: 800,
        fontSize: 15,
        whiteSpace: 'nowrap',
      }}
    >
      <svg viewBox="-16 -16 32 32" width={26} height={26} aria-hidden="true">
        <circle r={15} fill={ok ? MARIGOLD_DEEP : RANI} />
        <path d="M-8 -4 C -3 0 3 3 8 6" stroke="#FFF4D6" strokeWidth={3.6} strokeLinecap="round" fill="none" />
        <path d="M-8 6 C -3 3 3 0 8 -4" stroke="#FFF4D6" strokeWidth={3.6} strokeLinecap="round" fill="none" />
      </svg>
      {ok ? 'Arms crossed' : 'Cross your arms on your chest'}
    </div>
  );
}
