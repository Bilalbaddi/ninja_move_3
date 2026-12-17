'use client';

/**
 * tea-backdrop.tsx — a Darjeeling tea garden in the morning, painted round
 * the standing player. Above the video, below the near rows and the canvas;
 * not mirrored; never interactive.
 *
 *   sky      a clear morning sky going gold toward the ridges, the sun, soft
 *            cloud; it ends above the player's head
 *   peaks    the snows of Kanchenjunga, hidden in a bank of cloud until a
 *            clean level, when the cloud sinks away and the peaks catch the
 *            first pink light
 *   land     the blue ranges of Sikkim and Nepal, mist in the valley, two
 *            near hills combed into terraces of tea dotted with silver oaks,
 *            the estate bungalow with its red tin roof, the toy train's road,
 *            the prayer-flag pole and a great silver oak framing the left;
 *            wiped clear in a soft bell round the player, so the head and the
 *            reaching hand are never painted over
 *   moving   prayer flags lifting on their string, the toy train puffing
 *            along its road, smoke from the bungalow, a plucker in a bright
 *            shawl with her doko basket picking along her row, kites wheeling
 *            over the valley, mist drifting
 *
 * The three paintings are laid onto canvases once for the measured player
 * (`tea-paint.ts`); everything that moves is a light SVG over them, placed
 * from the same layout.
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { paintLand, paintPeaks, paintSky, preparePaper, type GardenGeo } from '@/lib/tea-garden/tea-paint';
import { FLAG_BLUE, FLAG_GREEN, FLAG_RED, FLAG_WHITE, FLAG_YELLOW, FLUSH, MARIGOLD, SHAWL_RED, TEA, TEA_DEEP, TEA_LIGHT } from '@/lib/tea-garden/tea-palette';

export const MOVING_CSS = `
@keyframes tgb-mist { 0% { transform: translateX(-8%); } 50% { transform: translateX(8%); } 100% { transform: translateX(-8%); } }
@keyframes tgb-train { 0% { transform: translate(0, 0); opacity: 0; } 6% { opacity: 1; } 90% { opacity: 1; } 100% { transform: translate(var(--rx), var(--ry)); opacity: 0; } }
@keyframes tgb-puff { 0% { transform: translate(0, 0) scale(0.4); opacity: 0.8; } 100% { transform: translate(-8px, -16px) scale(1.9); opacity: 0; } }
@keyframes tgb-flag { 0%, 100% { transform: skewY(0deg) rotate(0deg); } 30% { transform: skewY(7deg) rotate(-5deg); } 65% { transform: skewY(-4deg) rotate(3deg); } }
@keyframes tgb-pluck { 0%, 100% { transform: rotate(0deg); } 40% { transform: rotate(-26deg); } 55% { transform: rotate(-32deg); } 75% { transform: rotate(-8deg); } }
@keyframes tgb-smoke { 0% { transform: translate(0, 0) scale(0.6); opacity: 0.55; } 100% { transform: translate(7px, -26px) scale(2.2); opacity: 0; } }
@keyframes tgb-bird { 0% { transform: translate(0, 0); } 100% { transform: translate(var(--bx), var(--by)); } }
@keyframes tgb-wing { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(-0.6); } }
.tgb-mist { animation: tgb-mist ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
.tgb-train { animation: tgb-train linear infinite; }
.tgb-puff { animation: tgb-puff 2.2s ease-out infinite; transform-box: fill-box; transform-origin: center; }
.tgb-flag { animation: tgb-flag ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 0%; }
.tgb-arm { animation: tgb-pluck 2.6s ease-in-out infinite; transform-box: fill-box; transform-origin: 90% 10%; }
.tgb-smoke { animation: tgb-smoke 4.2s ease-out infinite; transform-box: fill-box; transform-origin: center; }
.tgb-bird { animation: tgb-bird linear infinite alternate; }
.tgb-wing { animation: tgb-wing 0.55s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 100%; }
.tgb-peaks { transition: opacity 3.5s ease-out 1.4s; }
.tgb-bank { transition: opacity 3.8s ease-out 0.4s, transform 5s ease-out 0.4s; }
@media (prefers-reduced-motion: reduce) {
  .tgb-mist, .tgb-train, .tgb-puff, .tgb-flag, .tgb-arm, .tgb-smoke, .tgb-bird, .tgb-wing { animation: none; }
  .tgb-train { opacity: 1; }
  .tgb-peaks, .tgb-bank { transition: none; }
}
`;

const FLAG_COLORS = [FLAG_BLUE, FLAG_WHITE, FLAG_RED, FLAG_GREEN, FLAG_YELLOW];

/** A canvas painted once by `paint` whenever the layout changes. */
export function Painted<G extends GardenGeo>({ geo, paint, className, style, testId }: {
  geo: G; paint: (p: NonNullable<ReturnType<typeof preparePaper>>, g: G) => void; className?: string; style?: React.CSSProperties; testId?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    try {
      const p = preparePaper(c, geo.W, geo.H);
      if (p) paint(p, geo);
    } catch (e) {
      console.warn('[TeaGarden] paint failed:', (e as Error).message);
    }
  }, [geo, paint]);
  return <canvas ref={ref} className={`absolute inset-0 w-full h-full ${className ?? ''}`} style={style} data-testid={testId} aria-hidden="true" />;
}

/** The prayer flags: a sagging string from the oak to the bamboo pole, its flags lifting in the breeze. */
export function PrayerFlags({ g }: { g: GardenGeo }) {
  const { flagsA: a, flagsB: b, flagSag: sag, k } = g;
  const pt = (u: number) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u + sag * 4 * u * (1 - u) });
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const n = Math.max(6, Math.round(len / (16 * k)));
  const fw = 10 * k;
  const fh = 13 * k;
  const flags = Array.from({ length: n }, (_, i) => {
    const u = (i + 0.7) / (n + 0.4);
    return { ...pt(u), c: FLAG_COLORS[i % FLAG_COLORS.length], d: (i * 0.37) % 2.2, dur: 2.2 + (i % 4) * 0.35 };
  });
  const mid = pt(0.5);
  return (
    <g>
      <path d={`M${a.x} ${a.y} Q ${mid.x} ${mid.y + sag} ${b.x} ${b.y}`} stroke="#5E4C3A" strokeWidth={0.9 * k} fill="none" opacity={0.85} />
      {flags.map((f, i) => (
        <g key={i} className="tgb-flag" style={{ animationDuration: `${f.dur}s`, animationDelay: `-${f.d}s` }}>
          <rect x={f.x - fw / 2} y={f.y} width={fw} height={fh} fill={f.c} opacity={0.94} />
          <path d={`M${f.x - fw * 0.26} ${f.y + fh * 0.3} h ${fw * 0.52} M ${f.x - fw * 0.26} ${f.y + fh * 0.5} h ${fw * 0.52} M ${f.x - fw * 0.26} ${f.y + fh * 0.7} h ${fw * 0.36}`}
            stroke={f.c === FLAG_WHITE || f.c === FLAG_YELLOW ? '#6B5A3A' : '#F3EFE6'} strokeWidth={0.5 * k} opacity={0.6} />
          <rect x={f.x - fw / 2} y={f.y + fh - 1.2 * k} width={fw} height={1.2 * k} fill="#000" opacity={0.12} />
        </g>
      ))}
    </g>
  );
}

/** The toy train: a little blue engine and two coaches puffing along the road on the far hill. */
export function ToyTrain({ g, scale = 0.9 }: { g: GardenGeo; scale?: number }) {
  const { road, k } = g;
  const dx = road.x1 - road.x0;
  const dy = road.y1 - road.y0;
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
  return (
    <g className="tgb-train" style={{ ['--rx' as string]: `${dx}px`, ['--ry' as string]: `${dy}px`, animationDuration: '40s', animationDelay: '-12s' } as React.CSSProperties}>
      <g transform={`translate(${road.x0} ${road.y0 - 1 * k}) rotate(${ang.toFixed(1)}) scale(${scale * k})`}>
        {[0, 15].map(cx => (
          <g key={cx} transform={`translate(${-cx - 16} 0)`}>
            <rect x={-6.5} y={-6} width={13} height={5.4} rx={1} fill="#2F5D8C" />
            <rect x={-6.5} y={-6.6} width={13} height={1.4} rx={0.6} fill="#E7E0CF" />
            {[-4, -1, 2].map(wx => <rect key={wx} x={wx} y={-4.6} width={1.8} height={1.6} fill="#F7E3A0" />)}
            <circle cx={-4} cy={-0.4} r={1} fill="#222" />
            <circle cx={4} cy={-0.4} r={1} fill="#222" />
          </g>
        ))}
        <rect x={-7} y={-6.4} width={12} height={5.8} rx={1} fill="#1F4F7E" />
        <rect x={3} y={-9} width={4.6} height={8.4} rx={0.8} fill="#1A426A" />
        <rect x={-5.6} y={-9.8} width={2.2} height={3.6} fill="#2A2A2A" />
        <circle cx={-3} cy={-0.3} r={1.3} fill="#222" />
        <circle cx={2} cy={-0.3} r={1.3} fill="#222" />
        {[0, 0.7, 1.4].map(d => (
          <circle key={d} className="tgb-puff" cx={-4.5} cy={-11} r={2.4} fill="#F6F6F3" style={{ animationDelay: `-${d}s` }} />
        ))}
      </g>
    </g>
  );
}

/** A plucker, side on, facing the middle: headscarf, shawl, the doko on her back on its forehead strap, one arm plucking. */
export function Plucker({ g }: { g: GardenGeo }) {
  const { x, y, s } = g.plucker;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {/* The doko: a conical woven bamboo basket on her back. */}
      <path d="M6 -46 L 26 -46 L 19 -8 L 12 -8 Z" fill="#C49A55" />
      <path d="M6 -46 L 26 -46 L 19 -8 L 12 -8 Z" fill="url(#tgm-weave)" opacity={0.7} />
      <ellipse cx={16} cy={-46} rx={10.4} ry={2.6} fill="#A47A3A" stroke="#6E4E22" strokeWidth={0.7} />
      <ellipse cx={14} cy={-48} rx={5} ry={2.2} fill={TEA_LIGHT} />
      <ellipse cx={19} cy={-48.4} rx={4.4} ry={2} fill={FLUSH} />
      <path d="M-1 -63 Q 8 -60 9 -46" stroke="#7A4E2A" strokeWidth={1.4} fill="none" />
      <path d="M-6 -30 L 9 -30 L 12 -4 L -9 -4 Z" fill="#2E3A5A" />
      <path d="M-7 -10 L 11 -10" stroke="#C9A64A" strokeWidth={1.4} />
      <path d="M-6 -52 C -8 -44, -8 -36, -6 -30 L 9 -30 C 10 -38, 9 -46, 7 -52 Z" fill={SHAWL_RED} />
      <path d="M-6 -52 C -2 -44, 4 -40, 9 -34" stroke="#F2C55A" strokeWidth={1.2} fill="none" opacity={0.85} />
      <circle cx={-1} cy={-58} r={5.6} fill="#9A6A4A" />
      <path d="M-6.8 -59 C -6 -66, 5 -67, 5.4 -58 C 4 -54, 2 -52, 1 -51 L 3 -58 Z" fill={MARIGOLD} />
      <circle cx={-5.2} cy={-57.6} r={0.7} fill="#2A1A14" />
      <g className="tgb-arm">
        <path d="M0 -48 Q -8 -44 -15 -40" stroke="#9A6A4A" strokeWidth={2.6} strokeLinecap="round" fill="none" />
        <path d="M0 -48 Q -5 -46 -8 -44" stroke={SHAWL_RED} strokeWidth={3.2} strokeLinecap="round" fill="none" />
        <circle cx={-15.5} cy={-40} r={1.6} fill="#9A6A4A" />
      </g>
      {/* The row she is picking, in front of her: a bush of small glossy leaves, its new flush on top. */}
      <LeafClump cx={-4} cy={-14} rx={36} ry={17} seed={17} />
    </g>
  );
}

/** A tea bush in small leaves (for the plucker's row): dark beneath, glossy, the flush on top. */
function LeafClump({ cx, cy, rx, ry, seed }: { cx: number; cy: number; rx: number; ry: number; seed: number }) {
  const leaves = useMemo(() => {
    let s = seed >>> 0;
    const r = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    return Array.from({ length: 90 }, () => {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r());
      const x = cx + Math.cos(a) * d * rx;
      const y = cy + Math.sin(a) * d * ry * (Math.sin(a) < 0 ? 0.8 : 1);
      const top = (y - (cy - ry)) / (2 * ry);
      const c = r();
      const fill = top < 0.3 ? (c < 0.5 ? FLUSH : TEA_LIGHT) : top < 0.6 ? (c < 0.6 ? TEA : TEA_LIGHT) : (c < 0.6 ? TEA_DEEP : '#123722');
      return { x, y, rot: (r() - 0.5) * 140, rx: 3.2 + r() * 2.2, fill };
    });
  }, [cx, cy, rx, ry, seed]);
  return (
    <g>
      <ellipse cx={cx} cy={cy + ry * 0.15} rx={rx * 1.02} ry={ry * 0.95} fill={TEA_DEEP} />
      {leaves.map((l, i) => (
        <ellipse key={i} cx={l.x} cy={l.y} rx={l.rx} ry={l.rx * 0.45} transform={`rotate(${l.rot.toFixed(0)} ${l.x.toFixed(1)} ${l.y.toFixed(1)})`} fill={l.fill} />
      ))}
    </g>
  );
}

function Birds({ g }: { g: GardenGeo }) {
  const { W, horizonY, k } = g;
  return (
    <g>
      {[0, 1].map(i => (
        <g key={i} className="tgb-bird" style={{ ['--bx' as string]: `${(i ? -1 : 1) * W * 0.22}px`, ['--by' as string]: `${-10 * k}px`, animationDuration: `${22 + i * 7}s` } as React.CSSProperties}>
          <g transform={`translate(${W * (0.36 + i * 0.24)} ${horizonY * (0.45 + i * 0.12)}) scale(${k * (0.95 - i * 0.2)})`}>
            <path className="tgb-wing" d="M-7 0 Q -3.5 -3 0 0 Q 3.5 -3 7 0" stroke="#3A3A40" strokeWidth={1.2} fill="none" style={{ animationDelay: `-${i * 0.2}s` }} />
          </g>
        </g>
      ))}
    </g>
  );
}

function Moving({ g, ending, peaks }: { g: GardenGeo; ending: boolean; peaks: boolean }) {
  const { W, H, k, horizonY, bungalow } = g;
  const mists = useMemo(() => {
    const out = [];
    for (let i = 0; i < 4; i++) {
      out.push({ x: W * (0.15 + 0.25 * i), y: horizonY + H * (0.012 + (i % 2) * 0.03), rx: W * 0.3, ry: 9 * k + (i % 2) * 6 * k, dur: 30 + i * 9, delay: -i * 7, o: 0.55 - (i % 2) * 0.15 });
    }
    return out;
  }, [W, H, k, horizonY]);
  const smokeX = bungalow.x + 12 * bungalow.s;
  const smokeY = bungalow.y - 31 * bungalow.s;
  return (
    <svg className="absolute inset-0 w-full h-full" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <defs>
        <style dangerouslySetInnerHTML={{ __html: MOVING_CSS }} />
        <radialGradient id="tgm-mist" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#F6F8F5" stopOpacity={1} />
          <stop offset="1" stopColor="#F6F8F5" stopOpacity={0} />
        </radialGradient>
        <pattern id="tgm-weave" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="1.2" height="3" fill="#7A5226" />
          <rect width="3" height="0.8" fill="#7A5226" opacity={0.6} />
        </pattern>
      </defs>
      <Birds g={g} />
      <ToyTrain g={g} />
      {[0, 1.4, 2.8].map(d => (
        <circle key={d} className="tgb-smoke" cx={smokeX} cy={smokeY} r={2.4 * k} fill="#EEEFEC" style={{ animationDelay: `-${d}s` }} />
      ))}
      {mists.map((m, i) => (
        <ellipse key={i} className="tgb-mist" cx={m.x} cy={m.y} rx={m.rx} ry={m.ry} fill="url(#tgm-mist)"
          opacity={ending && peaks ? m.o * 0.35 : m.o} style={{ animationDuration: `${m.dur}s`, animationDelay: `${m.delay}s`, transition: 'opacity 4s ease-out' }} />
      ))}
      <PrayerFlags g={g} />
      <Plucker g={g} />
    </svg>
  );
}

export interface TeaBackdropProps {
  geo: GardenGeo;
  ending: boolean;
  /** The snows of Kanchenjunga have come out of the cloud (after a clean level). */
  peaks: boolean;
}

export function TeaBackdrop({ geo, ending, peaks }: TeaBackdropProps) {
  const { peak, k } = geo;
  const bankH = Math.max(40, peak.baseY - peak.y + 30 * k);
  return (
    <div className="absolute inset-0" data-testid="tea-backdrop">
      <Painted geo={geo} paint={paintSky} testId="tea-sky" />
      <Painted geo={geo} paint={paintPeaks} className="tgb-peaks" style={{ opacity: peaks ? 1 : 0 }} testId="tea-peaks" />
      {/* The bank of cloud that hides the snows until a clean level. */}
      <div className="absolute tgb-bank" style={{
        left: peak.x - peak.spread * 1.4, top: peak.y - 24 * k, width: peak.spread * 2.8, height: bankH,
        background: 'radial-gradient(42% 55% at 30% 62%, rgba(255, 255, 255, 0.96), rgba(250, 251, 252, 0) 100%), radial-gradient(40% 60% at 68% 56%, rgba(255, 255, 255, 0.95), rgba(250, 251, 252, 0) 100%), radial-gradient(60% 45% at 50% 78%, rgba(246, 248, 250, 0.98), rgba(246, 248, 250, 0) 100%)',
        opacity: peaks ? 0.1 : 1, transform: peaks ? `translateY(${(24 * k).toFixed(0)}px)` : 'none',
      }} />
      <Painted geo={geo} paint={paintLand} testId="tea-land" />
      <Moving g={geo} ending={ending} peaks={peaks} />
    </div>
  );
}

export default TeaBackdrop;
