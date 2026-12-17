'use client';

/**
 * tea-terrace-backdrop.tsx — the Steep Terrace (Tea Garden Level 2), painted
 * round the standing player. Above the video, below the near rows and the
 * canvas; not mirrored; never interactive.
 *
 *   painted  the high sky, the snows (after a clean level), and the land:
 *            the hill town across the valley, the gorge and its sea of
 *            cloud, the steep terraced hillside the player stands on
 *            (`tea-terrace-paint.ts`)
 *   moving   the sea of cloud drifting in the valley and wisps rising up out
 *            of it; two black kites wheeling below eye level, which is how
 *            high the terrace is; the toy train small on its road along the
 *            far ridge; smoke from a chimney in the town; the prayer flags
 *            strung out over the drop; a plucker on the terrace above with
 *            her doko; the sun's shafts slowly brightening and fading
 *
 * After a clean level the cloud bank over Kanchenjunga sinks away, the peaks
 * catch the first pink light, and the cloud in the valley thins.
 */
import React, { useMemo } from 'react';
import { paintPeaks } from '@/lib/tea-garden/tea-paint';
import { paintTerraceLand, paintTerraceSky, type TerraceGeo } from '@/lib/tea-garden/tea-terrace-paint';
import { MOVING_CSS, Painted, Plucker, PrayerFlags, ToyTrain } from './tea-backdrop';

const TERRACE_CSS = `
@keyframes tgt-cloud { 0% { transform: translateX(-6%); } 50% { transform: translateX(6%); } 100% { transform: translateX(-6%); } }
@keyframes tgt-rise { 0% { transform: translate(0, 0) scale(0.7); opacity: 0; } 20% { opacity: var(--o); } 100% { transform: translate(var(--dx), var(--dy)) scale(1.5); opacity: 0; } }
@keyframes tgt-orbit { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes tgt-bank { 0%, 100% { transform: rotate(-8deg); } 50% { transform: rotate(10deg); } }
@keyframes tgt-shaft { 0%, 100% { opacity: 0.35; } 50% { opacity: 0.85; } }
.tgt-cloud { animation: tgt-cloud ease-in-out infinite; transform-box: fill-box; transform-origin: center; transition: opacity 4s ease-out; }
.tgt-rise { animation: tgt-rise ease-out infinite; transform-box: fill-box; transform-origin: center; }
.tgt-orbit { animation: tgt-orbit linear infinite; transform-box: view-box; }
.tgt-bank { animation: tgt-bank 5s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
.tgt-shaft { animation: tgt-shaft 7s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .tgt-cloud, .tgt-rise, .tgt-orbit, .tgt-bank, .tgt-shaft { animation: none; }
  .tgt-rise { display: none; }
}
`;

/** A black kite, seen from above and a little below: long angled wings and its forked tail. */
function Kite({ s }: { s: number }) {
  return (
    <g transform={`scale(${s})`}>
      <path d="M0 0 C -5 -2, -11 -2, -17 1 C -12 1, -7 2, -3 3 Z M0 0 C 5 -2, 11 -2, 17 1 C 12 1, 7 2, 3 3 Z" fill="#2B2520" />
      <path d="M-1.6 -1.5 C -1 -3, 1 -3, 1.6 -1.5 L 1.2 4 L 2.4 8 L 0 6.6 L -2.4 8 L -1.2 4 Z" fill="#3A2F26" />
      <path d="M-15 0.6 L -17 1 M 15 0.6 L 17 1" stroke="#1A1612" strokeWidth={0.6} />
    </g>
  );
}

function Kites({ g }: { g: TerraceGeo }) {
  return (
    <g>
      {g.kites.map((c, i) => (
        <g key={i} className="tgt-orbit" style={{ transformOrigin: `${c.x}px ${c.y}px`, animationDuration: `${28 + i * 9}s`, animationDirection: i ? 'reverse' : 'normal', animationDelay: `${-i * 7}s` }}>
          <g transform={`translate(${c.x + c.r} ${c.y}) rotate(${i ? 90 : -90})`}>
            <g className="tgt-bank" style={{ animationDelay: `${-i * 2}s` }}>
              <Kite s={g.k * (1.05 - i * 0.25)} />
            </g>
          </g>
        </g>
      ))}
    </g>
  );
}

function Moving({ g, ending, peaks }: { g: TerraceGeo; ending: boolean; peaks: boolean }) {
  const { W, H, k, bungalow, sun, river } = g;
  // Wisps of cloud rising up out of the valley, on the open side.
  const rises = useMemo(() => Array.from({ length: 5 }, (_, i) => ({
    x: g.cx + (0.15 + i * 0.17) * (W - g.cx) + (i % 2) * 10 * k,
    y: g.valleyTop + H * (0.12 + (i % 3) * 0.05),
    rx: W * (0.1 + (i % 2) * 0.04), ry: H * 0.025, dur: 14 + i * 3, delay: -i * 3.1, o: 0.5 - (i % 2) * 0.12,
    dx: `${(i % 2 ? -1 : 1) * 12 * k}px`, dy: `${-H * (0.1 + (i % 3) * 0.03)}px`,
  })), [g.cx, g.valleyTop, W, H, k]);
  const smokeX = bungalow.x + 3 * bungalow.s;
  const smokeY = bungalow.y - 18 * bungalow.s;
  return (
    <svg className="absolute inset-0 w-full h-full" viewBox={`0 0 ${W} ${H}`} aria-hidden="true" data-testid="tea-terrace-moving">
      <defs>
        <style dangerouslySetInnerHTML={{ __html: MOVING_CSS + TERRACE_CSS }} />
        <radialGradient id="tgm-mist" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#F6F8F5" stopOpacity={1} />
          <stop offset="1" stopColor="#F6F8F5" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="tgt-shaftg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF4D2" stopOpacity={0} />
          <stop offset="0.4" stopColor="#FFF0C8" stopOpacity={0.22} />
          <stop offset="1" stopColor="#FFF0C8" stopOpacity={0} />
        </linearGradient>
        <pattern id="tgm-weave" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="1.2" height="3" fill="#7A5226" />
          <rect width="3" height="0.8" fill="#7A5226" opacity={0.6} />
        </pattern>
      </defs>
      {/* The sun's shafts into the gorge, slowly brightening and fading. */}
      <g className="tgt-shaft" style={{ mixBlendMode: 'screen' }}>
        {[0, 1, 2].map(i => (
          <path key={i} d={`M${sun.x - W * 0.012 + i * W * 0.03} ${sun.y} L ${sun.x + W * 0.012 + i * W * 0.03} ${sun.y} L ${sun.x - W * (0.2 + i * 0.1) + W * 0.07} ${river[0].y} L ${sun.x - W * (0.2 + i * 0.1)} ${river[0].y} Z`}
            fill="url(#tgt-shaftg)" />
        ))}
      </g>
      {/* The sea of cloud drifting in the valley; it thins after a clean level. */}
      {g.clouds.map((c, i) => (
        <ellipse key={i} className="tgt-cloud" cx={c.x} cy={c.y} rx={c.rx} ry={c.ry * 1.3} fill="url(#tgm-mist)"
          opacity={ending && peaks ? 0.2 : 0.6} style={{ animationDuration: `${40 + i * 11}s`, animationDelay: `${-i * 9}s` }} />
      ))}
      <Kites g={g} />
      <ToyTrain g={g} scale={0.55} />
      {[0, 1.4, 2.8].map(d => (
        <circle key={d} className="tgb-smoke" cx={smokeX} cy={smokeY} r={1.6 * k} fill="#EEEFEC" style={{ animationDelay: `-${d}s` }} />
      ))}
      {rises.map((m, i) => (
        <ellipse key={i} className="tgt-rise" cx={m.x} cy={m.y} rx={m.rx} ry={m.ry} fill="url(#tgm-mist)"
          style={{ animationDuration: `${m.dur}s`, animationDelay: `${m.delay}s`, ['--o' as string]: ending && peaks ? m.o * 0.4 : m.o, ['--dx' as string]: m.dx, ['--dy' as string]: m.dy } as React.CSSProperties} />
      ))}
      <PrayerFlags g={g} />
      {/* The plucker on the terrace above, uphill on the left, turned to face the middle. */}
      <g transform={`translate(${2 * g.plucker.x} 0) scale(-1 1)`}>
        <Plucker g={g} />
      </g>
    </svg>
  );
}

export interface TeaTerraceBackdropProps {
  geo: TerraceGeo;
  ending: boolean;
  /** The snows of Kanchenjunga have come out of the cloud (after a clean level). */
  peaks: boolean;
}

export function TeaTerraceBackdrop({ geo, ending, peaks }: TeaTerraceBackdropProps) {
  const { peak, k } = geo;
  const bankH = Math.max(40, peak.baseY - peak.y + 30 * k);
  return (
    <div className="absolute inset-0" data-testid="tea-backdrop" data-look="terrace">
      <Painted geo={geo} paint={paintTerraceSky} testId="tea-sky" />
      <Painted geo={geo} paint={paintPeaks} className="tgb-peaks" style={{ opacity: peaks ? 1 : 0 }} testId="tea-peaks" />
      {/* The bank of cloud that hides the snows until a clean level. */}
      <div className="absolute tgb-bank" style={{
        left: peak.x - peak.spread * 1.4, top: peak.y - 24 * k, width: peak.spread * 2.8, height: bankH,
        background: 'radial-gradient(42% 55% at 30% 62%, rgba(255, 255, 255, 0.96), rgba(250, 251, 252, 0) 100%), radial-gradient(40% 60% at 68% 56%, rgba(255, 255, 255, 0.95), rgba(250, 251, 252, 0) 100%), radial-gradient(60% 45% at 50% 78%, rgba(246, 248, 250, 0.98), rgba(246, 248, 250, 0) 100%)',
        opacity: peaks ? 0.1 : 1, transform: peaks ? `translateY(${(24 * k).toFixed(0)}px)` : 'none',
      }} />
      <Painted geo={geo} paint={paintTerraceLand} testId="tea-land" />
      <Moving g={geo} ending={ending} peaks={peaks} />
    </div>
  );
}

export default TeaTerraceBackdrop;
