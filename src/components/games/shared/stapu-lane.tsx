'use client';

/**
 * StapuLane — the atmosphere of the Stapu lane, above the video and below the
 * canvas. Not mirrored, never interactive. It grades the live feed with warm
 * afternoon light and hangs a line of paper bunting along the very top edge;
 * everything else on screen belongs to the player and the chalk court.
 *
 * The lane cheers (a clean round) by fluttering the bunting and shaking loose
 * a few flecks of chalk; a slip warms the lower edge for a moment, never red.
 *
 * `afternoon` (Level 1) is the illustrated lane in `stapu-lane-art.tsx`: neem
 * leaves, bunting and a caught kite overhead, two friends on a house step and
 * the lane champion at the pole, all in warm afternoon light.
 *
 * `golden` (Level 2) is the illustrated lane at golden hour in
 * `stapu-lane-golden.tsx`: the champion on one knee drawing the bigger court
 * out with chalk, a marigold garland, bougainvillea, an evening kite and two
 * friends by a bicycle. The champion nods when a box closes; `storyKey` plays
 * the story moment at the start of each leg.
 *
 * `dusk` (Level 3) is the illustrated lane on the night of the final in
 * `stapu-lane-dusk.tsx`: the street lamp lighting the court like a stage,
 * fairy lights, the moon, and the whole lane round the edges (dadi on her
 * charpai, a sparkler, a thali to bang, the champion arms folded). It holds its
 * breath during each hold (`holding`), cheers a clean round, and for the
 * whole-lane cheer (`bigCheerKey`) every bulb flashes and petals pour down.
 */
import React, { useEffect, useRef, useState } from 'react';
import StapuLaneArt from './stapu-lane-art';
import StapuLaneGolden from './stapu-lane-golden';
import StapuLaneDusk from './stapu-lane-dusk';
import {
  STAPU_CHALK, STAPU_CORAL, STAPU_DUSK_INDIGO, STAPU_KITE_BLUE, STAPU_KITE_GREEN, STAPU_KITE_PINK, STAPU_MARIGOLD,
  STAPU_TERRACOTTA, stapuRgba,
} from '@/lib/stapu/stapu-palette';

export type StapuScene = 'afternoon' | 'golden' | 'dusk';

export interface StapuLaneProps {
  scene: StapuScene;
  cheerKey: number;
  slipKey: number;
  held: boolean;
  /** Bumps when a box closes: the champion nods (golden scene). */
  nodKey?: number;
  /** Bumps for the whole-lane cheer (dusk scene). */
  bigCheerKey?: number;
  /** Bumps to play the story moment at the start of a leg (golden and dusk scenes). */
  storyKey?: number;
  /** Dusk: which leg the story moment is for. */
  storyLeg?: 1 | 2;
  /** Dusk: a landing is being held, and the lane holds its breath. */
  holding?: boolean;
}

const CHEER_MS = 1100;
const SLIP_MS = 700;
const BIG_CHEER_MS = 1400;

const FLAG_COLORS = [
  STAPU_MARIGOLD, STAPU_CHALK, STAPU_KITE_PINK, STAPU_KITE_GREEN, STAPU_MARIGOLD, STAPU_KITE_BLUE, STAPU_CHALK,
  STAPU_KITE_PINK, STAPU_MARIGOLD, STAPU_KITE_GREEN, STAPU_CHALK, STAPU_KITE_BLUE,
];

/** Two sagging strings across the top, in a 1000-wide viewBox. */
const STRINGS = [
  { d: 'M0 6 Q 250 46 500 10', x0: 0, cx: 250, x1: 500, y0: 6, cy: 46, y1: 10 },
  { d: 'M500 10 Q 750 50 1000 4', x0: 500, cx: 750, x1: 1000, y0: 10, cy: 50, y1: 4 },
];

function onCurve(s: (typeof STRINGS)[number], u: number): { x: number; y: number } {
  const a = (1 - u) * (1 - u);
  const b = 2 * (1 - u) * u;
  const c = u * u;
  return { x: a * s.x0 + b * s.cx + c * s.x1, y: a * s.y0 + b * s.cy + c * s.y1 };
}

const FLAGS = STRINGS.flatMap((s, si) =>
  Array.from({ length: 6 }, (_, i) => {
    const p = onCurve(s, (i + 0.75) / 6.5);
    return { ...p, color: FLAG_COLORS[si * 6 + i], delay: -((si * 6 + i) % 5) * 0.7 };
  }),
);

function useTimedFlag(key: number, ms: number): boolean {
  const [on, setOn] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setOn(true);
    const id = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(id);
  }, [key, ms]);
  return on;
}

const STYLES = `
@keyframes stapu-flag { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
@keyframes stapu-flag-cheer { 0%, 100% { transform: rotate(0deg); } 20% { transform: rotate(-14deg); } 45% { transform: rotate(11deg); } 70% { transform: rotate(-6deg); } }
@keyframes stapu-fleck { 0% { opacity: 0; transform: translateY(0); } 15% { opacity: 0.9; } 100% { opacity: 0; transform: translateY(70px); } }
@keyframes stapu-warm { 0% { opacity: 0; } 25% { opacity: 1; } 100% { opacity: 0; } }
.stapu-flag { transform-origin: 50% 0%; animation: stapu-flag 5.5s ease-in-out infinite; }
.stapu-cheering .stapu-flag { animation: stapu-flag-cheer 1100ms ease-out 1; }
.stapu-fleck { animation: stapu-fleck 1100ms ease-in 1 forwards; }
.stapu-warm { animation: stapu-warm 700ms ease-out 1 forwards; }
@keyframes stapu-nod { 0%, 100% { transform: translateY(0); } 35% { transform: translateY(3px); } 65% { transform: translateY(0); } }
.stapu-champ { position: absolute; right: 26px; top: calc(176px + env(safe-area-inset-top, 0px)); width: 34px; height: 80px; }
.stapu-champ-nod .stapu-champ-head { animation: stapu-nod 600ms ease-in-out 1; }
@media (max-aspect-ratio: 1/1) {
  .stapu-champ { right: 20px; top: calc(238px + env(safe-area-inset-top, 0px)); }
}
@media (prefers-reduced-motion: reduce) {
  .stapu-champ-nod .stapu-champ-head { animation: none; }
  .stapu-flag, .stapu-cheering .stapu-flag { animation: none; }
  .stapu-fleck { animation: stapu-warm 300ms ease-out 1 forwards; }
}
`;

const FLECKS = [
  [80, 30], [170, 44], [260, 38], [340, 26], [430, 18], [560, 22], [640, 40], [720, 46], [810, 34], [900, 20],
];

const LIGHT: Record<StapuScene, string> = {
  afternoon: [
    'linear-gradient(to top, rgba(245,185,58,0.14) 0%, rgba(245,185,58,0.05) 16%, rgba(245,185,58,0) 30%)',
    `linear-gradient(to bottom, ${stapuRgba(STAPU_DUSK_INDIGO, 0.45)} 0%, ${stapuRgba(STAPU_DUSK_INDIGO, 0.12)} 14%, ${stapuRgba(STAPU_DUSK_INDIGO, 0)} 24%)`,
    'radial-gradient(ellipse 75% 70% at 50% 55%, rgba(0,0,0,0) 60%, rgba(10,8,20,0.18) 85%, rgba(10,8,20,0.38) 100%)',
  ].join(', '),
  // Golden hour: the amber rises from the bottom 40%; never above 8% over the middle.
  golden: [
    `linear-gradient(to top, ${stapuRgba(STAPU_TERRACOTTA, 0.22)} 0%, ${stapuRgba(STAPU_TERRACOTTA, 0)} 4%)`,
    'linear-gradient(to top, rgba(245,185,58,0.20) 0%, rgba(245,185,58,0.08) 22%, rgba(245,185,58,0.03) 32%, rgba(245,185,58,0) 40%)',
    `linear-gradient(to bottom, ${stapuRgba(STAPU_DUSK_INDIGO, 0.42)} 0%, ${stapuRgba(STAPU_DUSK_INDIGO, 0.1)} 14%, ${stapuRgba(STAPU_DUSK_INDIGO, 0)} 24%)`,
    'radial-gradient(ellipse 75% 70% at 50% 55%, rgba(0,0,0,0) 60%, rgba(30,14,6,0.2) 85%, rgba(30,14,6,0.4) 100%)',
  ].join(', '),
  // Dusk: a deeper indigo over the top 30% and a low warm glow along the kerb; never above 8% over the middle.
  dusk: [
    'linear-gradient(to top, rgba(245,185,58,0.16) 0%, rgba(245,185,58,0.06) 7%, rgba(245,185,58,0) 15%)',
    `linear-gradient(to bottom, ${stapuRgba(STAPU_DUSK_INDIGO, 0.45)} 0%, ${stapuRgba(STAPU_DUSK_INDIGO, 0.12)} 14%, ${stapuRgba(STAPU_DUSK_INDIGO, 0)} 24%)`,
    'linear-gradient(to bottom, rgba(43,47,85,0.30) 0%, rgba(43,47,85,0) 30%)',
    'radial-gradient(ellipse 75% 70% at 50% 55%, rgba(0,0,0,0) 60%, rgba(12,10,28,0.24) 85%, rgba(12,10,28,0.46) 100%)',
  ].join(', '),
};

export default function StapuLane({
  scene, cheerKey, slipKey, held, nodKey = 0, bigCheerKey = 0, storyKey = 0, storyLeg = 1, holding = false,
}: StapuLaneProps): React.ReactElement {
  const golden = scene === 'golden';
  const dusk = scene === 'dusk';
  const art = scene === 'afternoon';
  const painted = art || golden || dusk;
  const cheering = useTimedFlag(cheerKey, CHEER_MS);
  const slipping = useTimedFlag(slipKey, SLIP_MS);
  const nodding = useTimedFlag(nodKey, 600);
  const bigCheering = useTimedFlag(bigCheerKey, BIG_CHEER_MS);

  return (
    <div
      aria-hidden="true"
      data-testid="stapu-lane"
      className={`pointer-events-none absolute inset-0 overflow-hidden${cheering ? ' stapu-cheering' : ''}${bigCheering ? ' stapu-big-cheer' : ''}${slipping ? ' stapu-leaning' : ''}`}
      style={{ opacity: held ? 0.6 : 1, transition: 'opacity 250ms ease-out' }}
    >
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />

      {art ? (
        <StapuLaneArt cheering={cheering} leaning={slipping} nodding={cheering} />
      ) : golden ? (
        <StapuLaneGolden cheering={cheering} leaning={slipping} nodding={nodding} storyKey={storyKey} />
      ) : dusk ? (
        <StapuLaneDusk
          cheering={cheering} bigCheering={bigCheering} leaning={slipping} nodding={cheering} holding={holding}
          storyKey={storyKey} storyLeg={storyLeg} cheerKey={cheerKey} bigCheerKey={bigCheerKey}
        />
      ) : (
        /* The light: warm from below, a faint dusk-indigo top, a soft vignette. */
        <div className="absolute inset-0" style={{ background: LIGHT[scene] }} />
      )}

      {/* Paper bunting along the top edge (the illustrated lane hangs its own). */}
      {!painted && (<>
      <svg
        className="absolute left-0 right-0"
        style={{ top: 'env(safe-area-inset-top, 0px)', width: '100%', height: 64, opacity: 0.85 }}
        viewBox="0 0 1000 64"
        preserveAspectRatio="none"
      >
        {STRINGS.map((s, i) => (
          <path key={i} d={s.d} stroke={stapuRgba(STAPU_CHALK, 0.55)} strokeWidth={1.1} fill="none" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      {/* Flags are fixed-size, placed along the string, so they never stretch. */}
      <div className="absolute left-0 right-0" style={{ top: 'env(safe-area-inset-top, 0px)', height: 64, opacity: 0.85 }}>
        {FLAGS.map((f, i) => (
          <span
            key={i}
            className="stapu-flag absolute block"
            style={{
              left: `calc(${f.x / 10}% - 8px)`,
              top: f.y - 1,
              width: 16,
              height: 17,
              background: f.color,
              clipPath: 'polygon(0 0, 100% 0, 50% 100%)',
              animationDelay: `${f.delay}s`,
            }}
          />
        ))}
      </div>
      </>)}

      {!dusk && (cheering || bigCheering) && (
        <svg key={`cheer-${cheerKey}-${bigCheerKey}`} className="absolute left-0 right-0" style={{ top: 'env(safe-area-inset-top, 0px)', width: '100%', height: 160 }} viewBox="0 0 1000 160" preserveAspectRatio="none">
          {FLECKS.map(([x, y], i) => (
            <rect
              key={i}
              className="stapu-fleck"
              style={{ animationDelay: `${(i % 4) * 70}ms` }}
              x={x} y={y} width={5} height={3} rx={1}
              fill={i % 3 === 0 ? STAPU_MARIGOLD : STAPU_CHALK}
            />
          ))}
        </svg>
      )}

      {slipping && (
        <div
          key={`slip-${slipKey}`}
          className="stapu-warm absolute left-0 right-0 bottom-0"
          style={{ height: '28%', background: `linear-gradient(to top, ${stapuRgba(STAPU_CORAL, 0.22)}, ${stapuRgba(STAPU_CORAL, 0)})` }}
        />
      )}
    </div>
  );
}
