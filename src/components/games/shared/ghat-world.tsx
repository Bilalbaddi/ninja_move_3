'use client';

/**
 * ghat-world.tsx — the evening on the ghats, everything behind the walker.
 * Never interactive.
 *
 *   painted  the sky, the ghats across the river, the river, the steps and
 *            the stone path (`ghat-paint.ts`), painted once per screen;
 *   moving   the sun's bloom breathing; the current shimmering and glinting
 *            in the sun's road; diyas floating down the river; two boats
 *            crossing with their lanterns; birds going home; embers rising
 *            from the aarti lamp; at the end, the player's own diya set on
 *            the water, drifting away.
 *
 * It sits UNDER the camera picture. The layer cuts the picture down to a
 * lamplit window round the walker, so the world shows everywhere else and
 * the walker is always the real person.
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { paintGhat, seeded, type GhatGeo } from '@/lib/walk-speed/ghat-paint';

export const GHAT_WORLD_CSS = `
@keyframes gh-breathe { 0%, 100% { transform: translate(-50%, -50%) scale(1); opacity: 0.85; } 50% { transform: translate(-50%, -50%) scale(1.08); opacity: 1; } }
@keyframes gh-shimmer { 0% { background-position: 0 0, 0 0; } 100% { background-position: -240px 3px, 180px -2px; } }
@keyframes gh-glint { 0%, 100% { opacity: 0; transform: scale(0.4); } 45%, 55% { opacity: 1; transform: scale(1); } }
@keyframes gh-float { 0% { transform: translateX(0); } 100% { transform: translateX(var(--gh-dx)); } }
@keyframes gh-bob { 0%, 100% { transform: translateY(0) rotate(-1.2deg); } 50% { transform: translateY(1.5px) rotate(1.2deg); } }
@keyframes gh-flicker { 0%, 100% { transform: scale(1, 1); opacity: 0.95; } 25% { transform: scale(0.92, 1.06); opacity: 1; } 50% { transform: scale(1.05, 0.94); opacity: 0.88; } 75% { transform: scale(0.97, 1.03); opacity: 1; } }
@keyframes gh-fly { 0% { transform: translate(-10vw, 0); } 100% { transform: translate(115vw, -6vh); } }
@keyframes gh-flap { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(0.35); } }
@keyframes gh-ember { 0% { transform: translate(0, 0); opacity: 0; } 12% { opacity: 1; } 100% { transform: translate(var(--gh-ex), var(--gh-ey)); opacity: 0; } }
@keyframes gh-haze { 0% { transform: translateX(-8%); } 100% { transform: translateX(8%); } }
@keyframes gh-set-diya { 0% { transform: translate(0, 0) scale(1); opacity: 0; } 6% { opacity: 1; } 100% { transform: translate(var(--gh-dx), var(--gh-dy)) scale(0.42); opacity: 0.95; } }
@keyframes gh-ripple { 0% { transform: translate(-50%, -50%) scale(0.2); opacity: 0.8; } 100% { transform: translate(-50%, -50%) scale(1); opacity: 0; } }
@keyframes gh-fade-in { from { opacity: 0; } to { opacity: 1; } }
.gh-breathe { animation: gh-breathe 6s ease-in-out infinite; }
.gh-shimmer { animation: gh-shimmer 9s linear infinite; }
.gh-glint { animation: gh-glint ease-in-out infinite; }
.gh-float { animation: gh-float linear infinite; }
.gh-bob { animation: gh-bob 3.4s ease-in-out infinite; }
.gh-flicker { transform-box: fill-box; transform-origin: 50% 100%; animation: gh-flicker 0.9s ease-in-out infinite; }
.gh-fly { position: absolute; left: 0; animation: gh-fly linear infinite; }
.gh-flap { transform-box: fill-box; transform-origin: 50% 50%; animation: gh-flap 0.55s ease-in-out infinite; }
.gh-ember { animation: gh-ember ease-out infinite; }
.gh-haze { animation: gh-haze 18s ease-in-out infinite alternate; }
.gh-set-diya { animation: gh-set-diya 16s cubic-bezier(.25,.6,.35,1) 1 both; }
.gh-ripple { animation: gh-ripple 2.6s ease-out infinite; }
.gh-fade-in { animation: gh-fade-in 1.4s ease-out both; }
@media (prefers-reduced-motion: reduce) {
  .gh-breathe, .gh-shimmer, .gh-glint, .gh-float, .gh-bob, .gh-flicker, .gh-fly, .gh-flap, .gh-ember, .gh-haze, .gh-ripple { animation: none !important; }
  .gh-fly, .gh-ember { display: none; }
  .gh-set-diya { animation-duration: 0.01s !important; }
}
`;

/** A clay diya with its flame, drawn at `s` px wide. */
export function DiyaSvg({ s, lit = true, glow = true }: { s: number; lit?: boolean; glow?: boolean }) {
  return (
    <svg width={s} height={s * 1.1} viewBox="0 0 40 44" style={{ overflow: 'visible', display: 'block' }} aria-hidden="true">
      <defs>
        <radialGradient id="ghDiyaClay" cx="40%" cy="30%" r="80%">
          <stop offset="0" stopColor="#E08452" />
          <stop offset="0.55" stopColor="#B5562F" />
          <stop offset="1" stopColor="#5E2614" />
        </radialGradient>
        <radialGradient id="ghDiyaGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#FFE7A3" stopOpacity="0.9" />
          <stop offset="0.35" stopColor="#FFB04A" stopOpacity="0.45" />
          <stop offset="1" stopColor="#FF8A2A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ghFlame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF9E0" />
          <stop offset="0.45" stopColor="#FFD36E" />
          <stop offset="1" stopColor="#FF7A1A" />
        </linearGradient>
      </defs>
      {lit && glow ? <circle cx="20" cy="22" r="26" fill="url(#ghDiyaGlow)" /> : null}
      {/* The bowl: a shallow boat of clay with a pinched spout for the wick. */}
      <path d="M3 30 C 6 40, 30 42, 37 30 C 38 28, 39 26, 37 26 L 31 27 C 24 28, 12 28, 5 27 C 2 26.5, 2 28, 3 30 Z" fill="url(#ghDiyaClay)" />
      <path d="M5 27 C 12 28, 24 28, 31 27 L 37 26" stroke="rgba(255,214,170,0.55)" strokeWidth="1" fill="none" />
      {lit ? (
        <g className="gh-flicker">
          <path d="M33 25 C 37 19, 35 13, 33 8 C 31 13, 29 19, 33 25 Z" fill="url(#ghFlame)" />
          <path d="M33 23.5 C 34.6 20, 34 17, 33 14.5 C 32 17, 31.4 20, 33 23.5 Z" fill="#FFFDF2" />
        </g>
      ) : (
        <path d="M33 26 L 33 23" stroke="#2A1408" strokeWidth="1.4" strokeLinecap="round" />
      )}
    </svg>
  );
}

/** A wooden river boat with its boatman and a lantern on the prow (side-on, facing right). */
function Boat({ w }: { w: number }) {
  return (
    <svg width={w} height={w * 0.42} viewBox="0 0 120 50" style={{ overflow: 'visible', display: 'block' }} aria-hidden="true">
      <defs>
        <radialGradient id="ghLantern" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#FFE7A3" stopOpacity="1" />
          <stop offset="0.3" stopColor="#FFB04A" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FF8A2A" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="104" cy="22" r="16" fill="url(#ghLantern)" />
      <path d="M2 30 C 20 44, 92 44, 116 26 L 112 25 C 96 34, 28 36, 6 28 Z" fill="#1E1022" />
      <path d="M6 28 C 28 36, 96 34, 112 25" stroke="rgba(255,170,100,0.6)" strokeWidth="1.2" fill="none" />
      {/* The canopy over the seats. */}
      <path d="M34 30 L 36 16 L 70 16 L 72 30" stroke="#1E1022" strokeWidth="2.2" fill="none" />
      <path d="M32 17 C 44 9, 62 9, 74 17 Z" fill="#2A1430" />
      <path d="M32 17 C 44 9, 62 9, 74 17" stroke="rgba(255,170,100,0.55)" strokeWidth="1" fill="none" />
      {/* The boatman, standing at the stern with his long oar. */}
      <circle cx="16" cy="6" r="3.2" fill="#1E1022" />
      <path d="M16 9 L 15 22 M15 22 L 12 30 M15 22 L 18 30 M16 12 L 24 16" stroke="#1E1022" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M26 2 L 6 44" stroke="#1E1022" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M104 22 L 104 14" stroke="#1E1022" strokeWidth="1.4" />
      <rect x="101" y="19" width="6" height="7" rx="1.2" fill="#FFD27A" />
    </svg>
  );
}

/** A small flock going home across the sky. */
function Bird({ s }: { s: number }) {
  return (
    <svg width={s} height={s * 0.5} viewBox="0 0 20 10" style={{ overflow: 'visible' }} aria-hidden="true">
      <path className="gh-flap" d="M0 3 Q 5 0, 10 5 Q 15 0, 20 3" stroke="#1C1028" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export interface GhatWorldProps {
  geo: GhatGeo;
  /** Fades the painting in (the reveal after the camera check). */
  shown: boolean;
  /** Diyas the player has set on the river: one for each walk with no stop. */
  diyas: number;
  /** At the conch: the brass lamp in the near corner is lit (embers rise from it). Default true. */
  lampsLit?: boolean;
}

/** Where each of the player's diyas is set, and where the current carries it. */
const SET_DIYA = [
  { dx: 0, drift: -0.22, rise: 0.55 },
  { dx: 0.16, drift: -0.3, rise: 0.4 },
  { dx: -0.14, drift: -0.18, rise: 0.68 },
];

export default function GhatWorld({ geo, shown, diyas, lampsLit = true }: GhatWorldProps) {
  const conch = geo.mood === 'conch';
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || geo.w < 2 || geo.h < 2) return;
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    try {
      paintGhat(c, geo, dpr);
    } catch (e) {
      console.warn('[WalkSpeed] paint failed:', (e as Error).message);
    }
  }, [geo]);

  // Everything that moves, placed once per screen from a seeded random.
  const extras = useMemo(() => {
    const rnd = seeded(31);
    const riverH = geo.waterNearY - geo.horizonY;
    // At the aarti the river carries many more lamps.
    const nFloat = geo.mood === 'aarti' ? 13 : geo.mood === 'conch' ? 9 : 7;
    const floaters = Array.from({ length: nFloat }, (_, i) => {
      const d = (i + 0.5) / nFloat;
      return {
        y: geo.horizonY + riverH * (0.18 + 0.72 * d) + (rnd() - 0.5) * riverH * 0.08,
        s: 6 + d * geo.bodyH * 0.07,
        dur: 70 + rnd() * 50,
        delay: -rnd() * 110,
        startX: geo.w + 30,
      };
    });
    // At the conch the glints are the moon's, on its silver road.
    const glintX = geo.mood === 'conch' ? geo.moonX : geo.sunX;
    const glintR = geo.mood === 'conch' ? geo.moonR : geo.sunR;
    const glints = Array.from({ length: 18 }, () => {
      const d = Math.pow(rnd(), 1.3);
      return {
        x: glintX + (rnd() - 0.5) * glintR * (2 + d * 5),
        y: geo.horizonY + 3 + d * riverH * 0.85,
        s: 2 + (1 - d) * 3,
        dur: 1.6 + rnd() * 2.4,
        delay: -rnd() * 4,
      };
    });
    const embers = Array.from({ length: 9 }, () => ({
      x: geo.w * 0.05 + (rnd() - 0.5) * geo.bodyH * 0.14,
      y: geo.h - geo.bodyH * 0.4,
      ex: (rnd() - 0.3) * geo.bodyH * 0.25,
      ey: -geo.bodyH * (0.35 + rnd() * 0.4),
      dur: 3 + rnd() * 3,
      delay: -rnd() * 6,
    }));
    return { floaters, glints, embers };
  }, [geo]);

  const riverTop = geo.horizonY;
  const riverH = Math.max(1, geo.waterNearY - geo.horizonY);
  const midX = (geo.post1X + geo.post2X) / 2;

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden pointer-events-none"
      style={{ opacity: shown ? 1 : 0, transition: 'opacity 1.4s ease-out' }}
    >
      <style>{GHAT_WORLD_CSS}</style>
      <canvas ref={canvasRef} className="absolute inset-0" style={{ width: geo.w, height: geo.h }} />

      {/* The sun's bloom, breathing (at the aarti, only its afterglow; at the conch, the moon's cold light). */}
      {conch ? (
        <div
          className="gh-breathe absolute rounded-full"
          style={{
            left: geo.moonX, top: geo.moonY, width: geo.moonR * 7, height: geo.moonR * 7,
            background: 'radial-gradient(circle, rgba(225,235,255,0.42) 0%, rgba(170,195,255,0.14) 40%, rgba(150,180,255,0) 70%)',
            mixBlendMode: 'screen',
          }}
        />
      ) : null}
      <div
        className="gh-breathe absolute rounded-full"
        style={{
          display: conch ? 'none' : undefined,
          left: geo.sunX, top: geo.sunY, width: geo.sunR * 9, height: geo.sunR * (geo.mood === 'aarti' ? 5 : 9),
          background: geo.mood === 'aarti'
            ? 'radial-gradient(ellipse, rgba(255,170,120,0.35) 0%, rgba(230,100,110,0.14) 40%, rgba(200,80,110,0) 70%)'
            : 'radial-gradient(circle, rgba(255,230,170,0.55) 0%, rgba(255,170,90,0.22) 35%, rgba(255,140,80,0) 70%)',
          mixBlendMode: 'screen',
        }}
      />

      {/* A haze lying on the far bank. */}
      <div
        className="gh-haze absolute"
        style={{
          left: '-10%', width: '120%', top: geo.horizonY - geo.h * 0.05, height: geo.h * 0.07,
          background: conch
            ? 'linear-gradient(180deg, rgba(170,180,240,0) 0%, rgba(170,180,240,0.18) 55%, rgba(170,180,240,0) 100%)'
            : 'linear-gradient(180deg, rgba(255,190,150,0) 0%, rgba(255,190,150,0.22) 55%, rgba(255,190,150,0) 100%)',
          filter: 'blur(4px)',
        }}
      />

      {/* The current: fine lines sliding across, fading towards the far bank. */}
      <div
        className="gh-shimmer absolute"
        style={{
          left: 0, right: 0, top: riverTop, height: riverH,
          backgroundImage:
            'repeating-linear-gradient(180deg, rgba(255,220,190,0) 0px, rgba(255,220,190,0) 5px, rgba(255,220,190,0.16) 6px, rgba(255,220,190,0) 7px),'
            + 'repeating-linear-gradient(90deg, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 40px, rgba(20,10,40,0.18) 60px, rgba(0,0,0,0) 80px)',
          backgroundSize: '240px 9px, 180px 100%',
          WebkitMaskImage: 'linear-gradient(180deg, rgba(0,0,0,0.25) 0%, #000 60%, rgba(0,0,0,0.6) 100%)',
          maskImage: 'linear-gradient(180deg, rgba(0,0,0,0.25) 0%, #000 60%, rgba(0,0,0,0.6) 100%)',
          mixBlendMode: 'screen',
          opacity: 0.8,
        }}
      />

      {/* Glints in the sun's road. */}
      {extras.glints.map((g, i) => (
        <div
          key={`g${i}`}
          className="gh-glint absolute rounded-full"
          style={{
            left: g.x - g.s, top: g.y - g.s / 2, width: g.s * 2, height: g.s,
            background: conch
              ? 'radial-gradient(ellipse, rgba(245,248,255,1) 0%, rgba(190,210,255,0.5) 45%, rgba(170,195,255,0) 70%)'
              : 'radial-gradient(ellipse, rgba(255,250,225,1) 0%, rgba(255,220,150,0.5) 45%, rgba(255,200,120,0) 70%)',
            animationDuration: `${g.dur}s`, animationDelay: `${g.delay}s`,
          }}
        />
      ))}

      {/* Diyas floating down the river. */}
      {extras.floaters.map((f, i) => (
        <div
          key={`f${i}`}
          className="gh-float absolute"
          style={{
            left: f.startX, top: f.y - f.s, ['--gh-dx' as string]: `${-(geo.w + 80)}px`,
            animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s`,
          }}
        >
          <div className="gh-bob">
            <DiyaSvg s={f.s} />
            <div style={{ width: f.s * 0.5, height: f.s * 0.9, margin: '0 auto', marginTop: -f.s * 0.12, background: 'linear-gradient(180deg, rgba(255,190,100,0.5), rgba(255,190,100,0))', filter: 'blur(1px)' }} />
          </div>
        </div>
      ))}

      {/* Two boats crossing. */}
      <div
        className="gh-float absolute"
        style={{
          left: -geo.bodyH * 0.35, top: geo.horizonY + riverH * 0.12, ['--gh-dx' as string]: `${geo.w + geo.bodyH * 0.7}px`,
          animationDuration: '150s', animationDelay: '-40s',
        }}
      >
        <div className="gh-bob"><Boat w={geo.bodyH * 0.26} /></div>
      </div>
      <div
        className="gh-float absolute"
        style={{
          left: geo.w + geo.bodyH * 0.1, top: geo.horizonY + riverH * 0.36, ['--gh-dx' as string]: `${-(geo.w + geo.bodyH * 0.9)}px`,
          animationDuration: '120s', animationDelay: '-75s',
        }}
      >
        <div style={{ transform: 'scaleX(-1)' }} className="gh-bob"><Boat w={geo.bodyH * 0.42} /></div>
      </div>

      {/* Birds going home (at the blue hour they are home already). */}
      <div className="gh-fly" style={{ display: conch ? 'none' : undefined, top: geo.horizonY * 0.32, animationDuration: '26s', animationDelay: '-6s' }}>
        <div style={{ position: 'relative', width: 120, height: 50 }}>
          {[[0, 10, 1], [22, 0, 0.8], [40, 16, 0.9], [58, 6, 0.7], [74, 20, 0.75]].map(([x, y, s], i) => (
            <div key={i} style={{ position: 'absolute', left: x, top: y }}><Bird s={geo.bodyH * 0.045 * s} /></div>
          ))}
        </div>
      </div>

      {/* Embers rising from the aarti lamp (at the conch, once it is lit). */}
      {(conch && !lampsLit ? [] : extras.embers).map((e, i) => (
        <div
          key={`e${i}`}
          className="gh-ember absolute rounded-full"
          style={{
            left: e.x, top: e.y, width: 3, height: 3,
            background: '#FFD27A', boxShadow: '0 0 6px 2px rgba(255,170,80,0.8)',
            ['--gh-ex' as string]: `${e.ex}px`, ['--gh-ey' as string]: `${e.ey}px`,
            animationDuration: `${e.dur}s`, animationDelay: `${e.delay}s`,
          }}
        />
      ))}

      {/* The player's diyas, one set on the water for each walk with no stop. */}
      {SET_DIYA.slice(0, Math.max(0, Math.min(SET_DIYA.length, diyas))).map((d, i) => (
        <div
          key={`set${i}`}
          className="gh-set-diya absolute"
          style={{
            left: midX - geo.bodyH * 0.09 + d.dx * geo.bodyH, top: geo.waterNearY - geo.bodyH * 0.16,
            ['--gh-dx' as string]: `${d.drift * geo.w}px`, ['--gh-dy' as string]: `${-riverH * d.rise}px`,
          }}
        >
          <div className="gh-bob" style={{ position: 'relative' }}>
            <div className="gh-ripple absolute rounded-full" style={{ left: '50%', top: '86%', width: geo.bodyH * 0.5, height: geo.bodyH * 0.1, border: '1.5px solid rgba(255,220,160,0.7)' }} />
            {/* The leaf boat (dona) with marigolds round the lamp. */}
            <svg width={geo.bodyH * 0.18} height={geo.bodyH * 0.07} viewBox="0 0 60 22" style={{ position: 'absolute', left: 0, top: geo.bodyH * 0.1, overflow: 'visible' }} aria-hidden="true">
              <path d="M2 8 C 10 22, 50 22, 58 8 C 44 12, 16 12, 2 8 Z" fill="#3E6B2E" />
              <path d="M2 8 C 16 12, 44 12, 58 8" stroke="#8FBF5A" strokeWidth="1" fill="none" />
              {[10, 18, 42, 50].map(x => <circle key={x} cx={x} cy={9} r={4} fill="#FFB627" />)}
              {[14, 46].map(x => <circle key={x} cx={x} cy={7} r={3} fill="#F29A2E" />)}
            </svg>
            <div style={{ position: 'relative', left: geo.bodyH * 0.035 }}><DiyaSvg s={geo.bodyH * 0.11} /></div>
            <div style={{ position: 'absolute', left: geo.bodyH * 0.06, top: geo.bodyH * 0.16, width: geo.bodyH * 0.06, height: geo.bodyH * 0.2, background: 'linear-gradient(180deg, rgba(255,200,110,0.65), rgba(255,200,110,0))', filter: 'blur(2px)' }} />
          </div>
        </div>
      ))}
    </div>
  );
}
