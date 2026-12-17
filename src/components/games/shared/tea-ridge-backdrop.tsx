'use client';

/**
 * tea-ridge-backdrop.tsx — the Ridge (Tea Garden Level 3), painted round the
 * standing player. Above the video, below the near rows and the canvas; not
 * mirrored; never interactive.
 *
 *   painted  the high sky, the snows (after a clean level), and the land: the
 *            sea of cloud filling the valley, the far spur and its monastery,
 *            the knoll with its cedars and chorten, the ridge running off into
 *            the cloud (`tea-ridge-paint.ts`)
 *   moving   the low sun's shafts slanting through the cedars; banks of cloud
 *            drifting slowly over the cloud sea; a Himalayan griffon wheeling
 *            on the wind over the valley, below the ridge; tall poles of
 *            prayer flags (darchor) beside the chorten, their cloth streaming
 *            in the wind, and a string of flags out across the sky to the
 *            pole on the ridge; a plucker on the knoll's path with her doko;
 *            mist rising out of the fall in front of the ledge
 *
 * After a clean level the cloud bank over Kanchenjunga sinks away, the peaks
 * catch the light, and wind-horse papers (lungta) are thrown up from the
 * chorten and carried across the sky, as they are on a mountain top.
 */
import React, { useMemo } from 'react';
import { paintRidgeLand, paintRidgePeaks, paintRidgeSky, type RidgeGeo } from '@/lib/tea-garden/tea-ridge-paint';
import { FLAG_BLUE, FLAG_GREEN, FLAG_RED, FLAG_WHITE, FLAG_YELLOW } from '@/lib/tea-garden/tea-palette';
import { MOVING_CSS, Painted, Plucker, PrayerFlags } from './tea-backdrop';

const RIDGE_CSS = `
@keyframes tgk-drift { 0% { transform: translateX(-7%); } 50% { transform: translateX(7%); } 100% { transform: translateX(-7%); } }
@keyframes tgk-glidex { from { transform: translateX(calc(var(--gr) * -1)); } to { transform: translateX(var(--gr)); } }
@keyframes tgk-glidey { from { transform: translateY(calc(var(--gr) * -0.35)); } to { transform: translateY(calc(var(--gr) * 0.35)); } }
@keyframes tgk-bank { 0%, 100% { transform: rotate(-6deg) scaleY(1); } 50% { transform: rotate(8deg) scaleY(0.92); } }
@keyframes tgk-shaft { 0%, 100% { opacity: 0.4; } 50% { opacity: 0.95; } }
@keyframes tgk-stream { 0%, 100% { transform: skewY(0deg) scaleX(1); } 25% { transform: skewY(-6deg) scaleX(0.94); } 60% { transform: skewY(4deg) scaleX(1.03); } }
@keyframes tgk-rise { 0% { transform: translate(0, 0) scale(0.7); opacity: 0; } 25% { opacity: var(--o); } 100% { transform: translate(var(--dx), var(--dy)) scale(1.6); opacity: 0; } }
@keyframes tgk-lungta { 0% { transform: translate(0, 0) rotate(0deg); opacity: 0; } 8% { opacity: 1; } 85% { opacity: 1; } 100% { transform: translate(var(--lx), var(--ly)) rotate(var(--lr)); opacity: 0; } }
.tgk-drift { animation: tgk-drift ease-in-out infinite; transform-box: fill-box; transform-origin: center; transition: opacity 4s ease-out; }
.tgk-glidex { animation: tgk-glidex 23s ease-in-out infinite alternate; }
.tgk-glidey { animation: tgk-glidey 9s ease-in-out infinite alternate; }
.tgk-bank { animation: tgk-bank 7s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
.tgk-shaft { animation: tgk-shaft 8s ease-in-out infinite; }
.tgk-stream { animation: tgk-stream ease-in-out infinite; transform-box: fill-box; transform-origin: 0% 50%; }
.tgk-rise { animation: tgk-rise ease-out infinite; transform-box: fill-box; transform-origin: center; }
.tgk-lungta { animation: tgk-lungta ease-out infinite; transform-box: fill-box; transform-origin: center; }
@media (prefers-reduced-motion: reduce) {
  .tgk-drift, .tgk-glidex, .tgk-glidey, .tgk-bank, .tgk-shaft, .tgk-stream, .tgk-rise, .tgk-lungta { animation: none; }
  .tgk-rise, .tgk-lungta { display: none; }
}
`;

const FLAG_COLORS = [FLAG_BLUE, FLAG_WHITE, FLAG_RED, FLAG_GREEN, FLAG_YELLOW];

/** A Himalayan griffon from below: long broad wings with splayed fingers, pale coverts, a short dark tail. */
function Griffon({ s }: { s: number }) {
  return (
    <g transform={`scale(${s})`}>
      {/* The flight feathers, dark, the primaries splayed into fingers at the tips. */}
      <path d="M0 0 C -8 -3, -18 -4, -28 -2 L -31 -3.4 L -30 -1.4 L -33 -2.2 L -31.4 0 L -33.6 0.6 L -30.6 1.6 C -22 3, -10 4, 0 4 Z" fill="#3A2E26" />
      <path d="M0 0 C 8 -3, 18 -4, 28 -2 L 31 -3.4 L 30 -1.4 L 33 -2.2 L 31.4 0 L 33.6 0.6 L 30.6 1.6 C 22 3, 10 4, 0 4 Z" fill="#3A2E26" />
      {/* The pale buff coverts along the leading edge. */}
      <path d="M-2 0.4 C -9 -1.6, -17 -2.2, -24 -1 C -17 0.4, -9 1.2, -2 1.8 Z" fill="#C9B08A" />
      <path d="M2 0.4 C 9 -1.6, 17 -2.2, 24 -1 C 17 0.4, 9 1.2, 2 1.8 Z" fill="#C9B08A" />
      {/* The body, the ruff and the short tail. */}
      <path d="M-2.4 -2 C -2 -5, 2 -5, 2.4 -2 L 2.2 5 L 3.2 8.6 L 0 7.8 L -3.2 8.6 L -2.2 5 Z" fill="#8C7454" />
      <circle cx={0} cy={-4.4} r={1.9} fill="#EDE1C8" />
      <circle cx={0} cy={-6.2} r={1.2} fill="#B9A07A" />
    </g>
  );
}

/** A tall pole of prayer flags (darchor): long cloth strips streaming off it in the wind. */
function Darchor({ x, base, top, k, i }: { x: number; base: number; top: number; k: number; i: number }) {
  const h = base - top;
  const strips = 6;
  return (
    <g>
      <path d={`M${x} ${base} L ${x + 1.2 * k} ${top}`} stroke="#E8E2D2" strokeWidth={1.8 * k} strokeLinecap="round" />
      <circle cx={x + 1.2 * k} cy={top - 1.6 * k} r={1.8 * k} fill="#D9A83A" />
      {Array.from({ length: strips }, (_, j) => {
        const y = top + 3 * k + j * h * 0.085;
        const len = h * (0.46 - j * 0.03);
        const c = i % 2 ? FLAG_WHITE : FLAG_COLORS[j % FLAG_COLORS.length];
        return (
          <g key={j} className="tgk-stream" style={{ animationDuration: `${2.1 + (j % 3) * 0.4}s`, animationDelay: `${-(j * 0.31 + i * 0.7)}s` }}>
            <path d={`M${x + 1 * k} ${y} C ${x + len * 0.35} ${y - 3 * k}, ${x + len * 0.7} ${y + 4 * k}, ${x + len} ${y + 1 * k} L ${x + len - 1.5 * k} ${y + h * 0.07} C ${x + len * 0.66} ${y + h * 0.07 + 3 * k}, ${x + len * 0.33} ${y + h * 0.07 - 3 * k}, ${x + 1 * k} ${y + h * 0.068} Z`}
              fill={c} opacity={0.92} />
          </g>
        );
      })}
    </g>
  );
}

/** Wind-horse papers thrown up from the chorten after a clean level, carried off across the sky. */
function Lungta({ g }: { g: RidgeGeo }) {
  const papers = useMemo(() => Array.from({ length: 40 }, (_, i) => {
    const r = (n: number) => {
      const s = Math.sin((i + 1) * 57.3 + n * 19.1) * 43758.5453;
      return s - Math.floor(s);
    };
    return {
      c: FLAG_COLORS[i % FLAG_COLORS.length], dur: 7 + r(1) * 6, delay: -r(2) * 12, s: (6 + r(3) * 4) * g.k,
      lx: `${(0.35 + r(4) * 0.75) * g.W}px`, ly: `${-(0.04 + r(5) * 0.24) * g.H}px`, lr: `${(r(6) - 0.5) * 1080}deg`,
    };
  }), [g.W, g.H, g.k]);
  const ox = g.chorten.x;
  const oy = g.chorten.y - g.chorten.h * 0.9;
  return (
    <g data-testid="tea-lungta">
      {papers.map((p, i) => (
        <rect key={i} className="tgk-lungta" x={ox - p.s / 2} y={oy - p.s / 2} width={p.s} height={p.s} fill={p.c}
          style={{ animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s`, ['--lx' as string]: p.lx, ['--ly' as string]: p.ly, ['--lr' as string]: p.lr } as React.CSSProperties} />
      ))}
    </g>
  );
}

function Moving({ g, ending, peaks }: { g: RidgeGeo; ending: boolean; peaks: boolean }) {
  const { W, H, k, sun, griffon, faceBottom } = g;
  // Mist rising out of the fall in the bottom corners, never over the legs.
  const rises = useMemo(() => {
    if (faceBottom >= H - 10) return [];
    return [0.06, 0.2, 0.8, 0.94].map((f, i) => ({
      x: W * f, y: faceBottom + (H - faceBottom) * (0.45 + (i % 2) * 0.2), rx: W * 0.16, ry: Math.max(10, (H - faceBottom) * 0.22),
      dur: 12 + i * 2.5, delay: -i * 3, o: 0.55, dx: `${(f < 0.5 ? 1 : -1) * 8 * k}px`, dy: `${-(H - faceBottom) * 0.6}px`,
    }));
  }, [W, H, k, faceBottom]);
  return (
    <svg className="absolute inset-0 w-full h-full" viewBox={`0 0 ${W} ${H}`} aria-hidden="true" data-testid="tea-ridge-moving">
      <defs>
        <style dangerouslySetInnerHTML={{ __html: MOVING_CSS + RIDGE_CSS }} />
        <radialGradient id="tgm-mist" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#F8F9F7" stopOpacity={1} />
          <stop offset="1" stopColor="#F8F9F7" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="tgk-shaftg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF4D2" stopOpacity={0} />
          <stop offset="0.3" stopColor="#FFEDC0" stopOpacity={0.3} />
          <stop offset="1" stopColor="#FFEDC0" stopOpacity={0} />
        </linearGradient>
        <pattern id="tgm-weave" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="1.2" height="3" fill="#7A5226" />
          <rect width="3" height="0.8" fill="#7A5226" opacity={0.6} />
        </pattern>
      </defs>
      {/* The low sun's shafts slanting through the cedars and down over the cloud. */}
      <g className="tgk-shaft" style={{ mixBlendMode: 'screen' }}>
        {[0, 1, 2, 3].map(i => {
          const x0 = sun.x - W * 0.02 + i * W * 0.035;
          const x1 = sun.x + W * (0.2 + i * 0.16);
          const y1 = g.cloudTop + H * 0.14;
          return <path key={i} d={`M${x0} ${sun.y} L ${x0 + W * 0.018} ${sun.y} L ${x1 + W * 0.07} ${y1} L ${x1} ${y1} Z`} fill="url(#tgk-shaftg)" />;
        })}
      </g>
      {/* Banks of cloud drifting slowly over the cloud sea, clear of the player. */}
      {g.drifts.map((c, i) => (
        <ellipse key={i} className="tgk-drift" cx={c.x} cy={c.y} rx={c.rx} ry={c.ry} fill="url(#tgm-mist)"
          opacity={ending && peaks ? 0.25 : 0.7} style={{ animationDuration: `${46 + i * 13}s`, animationDelay: `${-i * 11}s` }} />
      ))}
      {/* The griffon gliding on the wind over the valley, below the ridge, wings level, banking a little. */}
      <g className="tgk-glidex" style={{ ['--gr' as string]: `${griffon.r}px` } as React.CSSProperties}>
        <g className="tgk-glidey" style={{ ['--gr' as string]: `${griffon.r}px` } as React.CSSProperties}>
          <g transform={`translate(${griffon.x} ${griffon.y})`}>
            <g className="tgk-bank">
              <Griffon s={k * 0.95} />
            </g>
          </g>
        </g>
      </g>
      {g.darchor.map((d, i) => <Darchor key={i} {...d} k={k} i={i} />)}
      <PrayerFlags g={g} />
      {/* The plucker on the knoll's path, turned to face the middle. */}
      <g transform={`translate(${2 * g.plucker.x} 0) scale(-1 1)`}>
        <Plucker g={g} />
      </g>
      {rises.map((m, i) => (
        <ellipse key={i} className="tgk-rise" cx={m.x} cy={m.y} rx={m.rx} ry={m.ry} fill="url(#tgm-mist)"
          style={{ animationDuration: `${m.dur}s`, animationDelay: `${m.delay}s`, ['--o' as string]: m.o, ['--dx' as string]: m.dx, ['--dy' as string]: m.dy } as React.CSSProperties} />
      ))}
      {ending && peaks ? <Lungta g={g} /> : null}
    </svg>
  );
}

export interface TeaRidgeBackdropProps {
  geo: RidgeGeo;
  ending: boolean;
  /** The snows of Kanchenjunga have come out of the cloud (after a clean level). */
  peaks: boolean;
}

export function TeaRidgeBackdrop({ geo, ending, peaks }: TeaRidgeBackdropProps) {
  const { peak, k } = geo;
  const bankH = Math.max(40, peak.baseY - peak.y + 30 * k);
  return (
    <div className="absolute inset-0" data-testid="tea-backdrop" data-look="ridge">
      <Painted geo={geo} paint={paintRidgeSky} testId="tea-sky" />
      <Painted geo={geo} paint={paintRidgePeaks} className="tgb-peaks" style={{ opacity: peaks ? 1 : 0 }} testId="tea-peaks" />
      {/* The bank of cloud that hides the snows until a clean level. */}
      <div className="absolute tgb-bank" style={{
        left: peak.x - peak.spread * 1.4, top: peak.y - 24 * k, width: peak.spread * 2.8, height: bankH,
        background: 'radial-gradient(42% 55% at 30% 62%, rgba(255, 255, 255, 0.97), rgba(250, 251, 252, 0) 100%), radial-gradient(40% 60% at 68% 56%, rgba(255, 253, 248, 0.96), rgba(250, 251, 252, 0) 100%), radial-gradient(60% 45% at 50% 78%, rgba(246, 248, 250, 0.98), rgba(246, 248, 250, 0) 100%)',
        opacity: peaks ? 0.08 : 1, transform: peaks ? `translateY(${(30 * k).toFixed(0)}px)` : 'none',
      }} />
      <Painted geo={geo} paint={paintRidgeLand} testId="tea-land" />
      <Moving g={geo} ending={ending} peaks={peaks} />
    </div>
  );
}

export default TeaRidgeBackdrop;
