'use client';

/**
 * stapu-lane-dusk.tsx — the illustrated lane on the night of the final
 * (Level 3, The Final: "the real stapu: I hop from box to box, with the whole
 * lane watching").
 *
 * The same lane, after dark, and everyone has come out. Level 1 was a quiet
 * afternoon with two friends on a step; Level 2 was golden hour with the
 * champion drawing a bigger court. Now it is an event: the court is lit like a
 * stage by the old street lamp, fairy lights are strung across the lane, and
 * the whole lane stands round the edges to watch. Only the edges are painted;
 * the middle of the screen, the body and the floor court stay clear:
 *
 *   sky      deep indigo with a crescent moon and a few stars
 *   top      fairy-light swags across the lane, twinkling out of step
 *   right    the cast-iron street lamp, moths round its lantern, its warm cone
 *            falling on the court like a spotlight
 *   bottom-L dadi on her charpai, a little girl at her side, a boy waving a
 *            sparkler (phuljhadi)
 *   bottom-R a boy with a steel thali and spoon to bang, the lane champion
 *            standing arms folded, crowned
 *   kerb     clay diyas flickering at both corners
 *
 * The lane reacts to the hops: during every 2-second hold it holds its breath
 * (the bulbs stop twinkling, the light narrows onto the court, the crowd leans
 * in); a clean round brings a cheer (bulbs chase, arms up, the thali rings, the
 * sparkler flares, a few petals); a leg with every landing clean brings the
 * whole lane's cheer (every bulb flashes, everyone jumps, marigold petals pour
 * down the sides). A slip and the crowd leans in with an "ooh".
 *
 * `storyKey` plays the story moment at the start of each leg: a marquee card
 * edged in chasing bulbs.
 *
 * Pure SVG and CSS, drawn once; only cheap transforms and opacity animate.
 * Every motion stops under prefers-reduced-motion.
 */
import React from 'react';
import { GRAIN, HAIR, Head, SKIN, SKIN_SHADE, rand } from './stapu-lane-art';
import { STAPU_CHALK_FONT } from './stapu-fonts';
import {
  STAPU_DUSK_INDIGO, STAPU_KITE_BLUE, STAPU_KITE_GREEN, STAPU_KITE_PINK, STAPU_MARIGOLD, STAPU_TERRACOTTA,
} from '@/lib/stapu/stapu-palette';

const CHALK_HAND = `${STAPU_CHALK_FONT}, "Segoe Print", cursive`;
const NIGHT_RIM = 'rgba(255, 210, 140, 0.55)';
const CLAY = '#A9532C';
const CLAY_DARK = '#7A3A1E';
const SARI = '#F1E9D8';
const STEEL = '#C9CDD6';

// ---------------------------------------------------------------------------
// Sky: moon and stars
// ---------------------------------------------------------------------------

const STARS = (() => {
  const r = rand(113);
  return Array.from({ length: 16 }, () => ({ left: 3 + r() * 94, top: 2 + r() * 20, s: 1.4 + r() * 2.2, delay: -r() * 6, dur: 2.4 + r() * 3 }));
})();

function Moon() {
  return (
    <svg className="sld-moon" viewBox="0 0 60 60" aria-hidden="true">
      <defs>
        <radialGradient id="sld-moon-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.45" stopColor="rgba(255, 240, 210, 0.5)" />
          <stop offset="1" stopColor="rgba(255, 240, 210, 0)" />
        </radialGradient>
        <mask id="sld-moon-cut">
          <rect width="60" height="60" fill="white" />
          <circle cx="37" cy="24" r="15" fill="black" />
        </mask>
      </defs>
      <circle cx="30" cy="30" r="29" fill="url(#sld-moon-glow)" />
      <circle cx="30" cy="30" r="15" fill="#FFF1CF" mask="url(#sld-moon-cut)" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Fairy lights
// ---------------------------------------------------------------------------

const BULB_COLORS = ['#FFE7B0', STAPU_MARIGOLD, '#FF8FB8', '#FFE7B0', '#9BE3A8', STAPU_MARIGOLD, '#8FD0FF'];

/** Three sagging swags across the top, in a 1000 x 110 box. */
const SWAGS = [
  { x0: 0, y0: 6, x1: 333, y1: 12, sag: 66 },
  { x0: 333, y0: 12, x1: 666, y1: 4, sag: 74 },
  { x0: 666, y0: 4, x1: 1000, y1: 10, sag: 62 },
];

function swagAt(s: (typeof SWAGS)[number], u: number): { x: number; y: number } {
  const cx = (s.x0 + s.x1) / 2;
  const cy = Math.max(s.y0, s.y1) + s.sag;
  return {
    x: (1 - u) ** 2 * s.x0 + 2 * (1 - u) * u * cx + u * u * s.x1,
    y: (1 - u) ** 2 * s.y0 + 2 * (1 - u) * u * cy + u * u * s.y1,
  };
}

const FAIRY = SWAGS.flatMap((s, si) =>
  Array.from({ length: 9 }, (_, i) => {
    const p = swagAt(s, (i + 0.5) / 9);
    const k = si * 9 + i;
    return { ...p, k, color: BULB_COLORS[k % BULB_COLORS.length], delay: -((k * 7) % 13) * 0.31, dur: 1.8 + ((k * 5) % 7) * 0.32 };
  }),
);

function FairyLights() {
  return (
    <div className="sld-fairy" aria-hidden="true">
      <svg viewBox="0 0 1000 110" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        {SWAGS.map((s, i) => {
          const cx = (s.x0 + s.x1) / 2;
          const cy = Math.max(s.y0, s.y1) + s.sag;
          return (
            <path
              key={i} d={`M${s.x0} ${s.y0} Q ${cx} ${cy} ${s.x1} ${s.y1}`}
              stroke="rgba(30, 24, 40, 0.85)" strokeWidth={1.4} fill="none" vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </svg>
      {FAIRY.map(b => (
        <span
          key={b.k}
          className="sld-bulb"
          style={{
            left: `calc(${b.x / 10}% - 4px)`, top: b.y - 1,
            ['--sld-c' as string]: b.color,
            animationDelay: `${b.delay}s, ${b.k * 45}ms`,
            animationDuration: `${b.dur}s, 900ms`,
          }}
        />
      ))}
    </div>
  );
}

/** Portrait: a strand draped down the left wall, two loops, where the sign does not hide it. */
const DRAPE = (() => {
  const out: { x: number; y: number; k: number; color: string; delay: number; dur: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const u = i / 11;
    const loop = (u * 2) % 1;
    out.push({
      x: 4 + Math.sin(Math.PI * loop) * 26, y: u * 100, k: i,
      color: BULB_COLORS[(i * 3) % BULB_COLORS.length], delay: -((i * 5) % 9) * 0.37, dur: 2 + ((i * 3) % 5) * 0.3,
    });
  }
  return out;
})();

function Drape() {
  return (
    <div className="sld-drape" aria-hidden="true">
      <svg viewBox="0 0 40 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        <path d="M0 -6 Q 52 25 4 50 Q 52 75 0 104" stroke="rgba(30, 24, 40, 0.85)" strokeWidth={1.4} fill="none" vectorEffect="non-scaling-stroke" />
      </svg>
      {DRAPE.map(b => (
        <span
          key={b.k}
          className="sld-bulb"
          style={{
            left: `calc(${b.x * 2.5}% - 4px)`, top: `calc(${b.y}% - 5px)`,
            ['--sld-c' as string]: b.color,
            animationDelay: `${b.delay}s, ${b.k * 60}ms`,
            animationDuration: `${b.dur}s, 900ms`,
          }}
        />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// The street lamp
// ---------------------------------------------------------------------------

function StreetLamp() {
  return (
    <svg className="sld-lamp" viewBox="0 0 120 600" preserveAspectRatio="xMaxYMin meet" aria-hidden="true">
      <defs>
        <radialGradient id="sld-lamp-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="rgba(255, 236, 190, 0.95)" />
          <stop offset="0.35" stopColor="rgba(255, 200, 110, 0.5)" />
          <stop offset="1" stopColor="rgba(255, 200, 110, 0)" />
        </radialGradient>
        <linearGradient id="sld-post" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2A2838" />
          <stop offset="0.6" stopColor="#3C3A50" />
          <stop offset="1" stopColor="#5A5268" />
        </linearGradient>
      </defs>
      {/* The post, with a fluted collar. */}
      <rect x={100} y={44} width={9} height={560} fill="url(#sld-post)" />
      <rect x={97} y={150} width={15} height={8} rx={2} fill="#3C3A50" />
      <path d="M108 50 L 108 600" stroke={NIGHT_RIM} strokeWidth={1} opacity={0.6} />
      {/* The arm, with a cast-iron scroll. */}
      <path d="M104 52 C 88 30, 60 26, 42 34" stroke="#2E2C40" strokeWidth={6} fill="none" strokeLinecap="round" />
      <path d="M100 74 C 86 74, 80 62, 86 54 C 90 50, 96 52, 95 57" stroke="#2E2C40" strokeWidth={3} fill="none" strokeLinecap="round" />
      <circle cx={104} cy={42} r={5} fill="#3C3A50" />
      {/* The glow, then the lantern over it. */}
      <circle className="sld-lamp-glow" cx={40} cy={62} r={46} fill="url(#sld-lamp-glow)" />
      <path d="M42 34 L 42 42" stroke="#2E2C40" strokeWidth={3} />
      <path d="M28 44 L 56 44 L 50 38 L 34 38 Z" fill="#2E2C40" />
      <path d="M30 46 L 54 46 L 50 72 L 34 72 Z" fill="rgba(255, 226, 160, 0.95)" />
      <path d="M42 46 L 42 72 M 31 58 L 53 58" stroke="rgba(120, 80, 30, 0.45)" strokeWidth={1.2} />
      <path d="M32 72 L 52 72 L 48 78 L 36 78 Z" fill="#2E2C40" />
      <circle cx={42} cy={58} r={5} fill="#FFF8E0" />
      {/* Moths circling the lantern. */}
      <g className="sld-moths" style={{ transformOrigin: '42px 60px' }}>
        <circle cx={70} cy={60} r={1.6} fill="rgba(255, 240, 210, 0.9)" />
        <circle cx={20} cy={46} r={1.3} fill="rgba(255, 240, 210, 0.8)" />
      </g>
      <g className="sld-moths sld-moths-b" style={{ transformOrigin: '42px 62px' }}>
        <circle cx={42} cy={96} r={1.4} fill="rgba(255, 240, 210, 0.85)" />
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Diyas
// ---------------------------------------------------------------------------

function Diya({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={0} rx={22} ry={8} fill="rgba(255, 190, 90, 0.18)" />
      <path d="M-12 -6 Q 0 8 12 -6 Z" fill={CLAY} />
      <path d="M-12 -6 L 12 -6" stroke={CLAY_DARK} strokeWidth={1.6} strokeLinecap="round" />
      <path d="M10 -7 L 15 -9" stroke={CLAY} strokeWidth={3} strokeLinecap="round" />
      <g className="sld-flame" style={{ transformOrigin: '15px -9px', animationDelay: `${delay}s` }}>
        <circle cx={15} cy={-15} r={9} fill="rgba(255, 190, 90, 0.35)" />
        <path d="M15 -9 C 10 -13, 13 -20, 15 -25 C 17 -20, 20 -13, 15 -9 Z" fill={STAPU_MARIGOLD} />
        <path d="M15 -10 C 13 -13, 14 -17, 15 -19 C 16 -17, 17 -13, 15 -10 Z" fill="#FFF6D8" />
      </g>
    </g>
  );
}

// ---------------------------------------------------------------------------
// Bottom left: dadi on the charpai, the little girl, the sparkler boy
// ---------------------------------------------------------------------------

function Charpai() {
  return (
    <g>
      <path d="M8 236 L 214 236 L 236 248 L 30 248 Z" fill="rgba(10, 8, 24, 0.45)" />
      {[[22, 196], [190, 196], [40, 206], [208, 206]].map(([x, y], i) => (
        <path key={i} d={`M${x} ${y} L ${x} 238`} stroke="#5A3A22" strokeWidth={6} strokeLinecap="round" />
      ))}
      <path d="M14 186 L 200 186 L 218 200 L 30 200 Z" fill="#7A5232" />
      <path d="M18 188 L 198 188 L 214 198 L 32 198 Z" fill="#C9A26A" />
      {/* The rope weave. */}
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d={`M${24 + i * 15} 188 L ${36 + i * 15} 198`} stroke="rgba(110, 72, 36, 0.6)" strokeWidth={1.1} />
      ))}
      <path d="M14 186 L 200 186" stroke={NIGHT_RIM} strokeWidth={1.2} opacity={0.7} />
    </g>
  );
}

/** Dadi, sitting on the charpai in a white sari; claps for a cheer, hands to her cheeks at a slip. */
function Dadi({ cheering, leaning }: { cheering: boolean; leaning: boolean }) {
  const skin = SKIN.c;
  const shade = SKIN_SHADE.c;
  return (
    <g>
      {/* Legs folded on the cot, the sari's border. */}
      <path d="M58 188 C 70 172, 120 170, 132 186 Z" fill={SARI} />
      <path d="M58 188 C 70 180, 120 178, 132 186" stroke={STAPU_MARIGOLD} strokeWidth={3} fill="none" />
      {/* Body in the sari, the pallu over the shoulder. */}
      <path d="M72 186 C 66 150, 74 118, 94 112 C 112 110, 120 130, 118 186 Z" fill={SARI} />
      <path d="M72 186 C 66 150, 74 118, 90 112 C 84 140, 84 168, 88 186 Z" fill="rgba(60, 50, 90, 0.18)" />
      <path d="M100 112 C 116 128, 120 160, 114 186" stroke={STAPU_MARIGOLD} strokeWidth={3.2} fill="none" />
      <path d="M115 120 C 120 140, 120 164, 118 184" stroke={NIGHT_RIM} strokeWidth={1.4} fill="none" />
      {/* Hands: clapping for a cheer, to the cheeks at a slip, folded in the lap otherwise. */}
      {cheering ? (
        <g className="sld-clap" style={{ transformOrigin: '96px 132px' }}>
          <path d="M86 132 L 94 122" stroke={skin} strokeWidth={6} strokeLinecap="round" />
          <path d="M106 132 L 98 122" stroke={skin} strokeWidth={6} strokeLinecap="round" />
        </g>
      ) : leaning ? (
        <g>
          <path d="M80 140 L 84 104" stroke={SARI} strokeWidth={7} strokeLinecap="round" />
          <path d="M112 140 L 108 104" stroke={SARI} strokeWidth={7} strokeLinecap="round" />
        </g>
      ) : (
        <path d="M82 160 Q 96 170 110 160" stroke={skin} strokeWidth={6} strokeLinecap="round" fill="none" />
      )}
      <Head
        x={96} y={96} r={16} skin={skin} shade={shade} dir={1}
        hair={(
          <g>
            <path d="M80 94 C 78 76, 96 70, 108 76 C 114 80, 114 88, 112 92 C 104 84, 90 84, 82 92 Z" fill="#C9C5C0" />
            {/* The pallu draped over her head. */}
            <path d="M76 100 C 72 76, 92 66, 110 72 C 118 76, 118 88, 116 96 C 118 82, 104 74, 92 78 C 82 82, 80 92, 80 104 Z" fill={SARI} />
            <path d="M78 102 C 74 82, 90 70, 108 74" stroke={STAPU_MARIGOLD} strokeWidth={2.4} fill="none" />
          </g>
        )}
      />
      {/* Round spectacles. */}
      <circle cx={98} cy={96} r={3.6} fill="none" stroke="#3A3040" strokeWidth={1} />
      <circle cx={107} cy={95} r={3.4} fill="none" stroke="#3A3040" strokeWidth={1} />
    </g>
  );
}

/** A little girl standing by the cot, hair in a ponytail; both arms up for a cheer. */
function LittleGirl({ cheering }: { cheering: boolean }) {
  const skin = SKIN.b;
  const shade = SKIN_SHADE.b;
  return (
    <g>
      <path d="M-6 -30 L -7 0 M 6 -30 L 7 0" stroke={skin} strokeWidth={6} strokeLinecap="round" />
      <path d="M-16 -28 L 16 -28 L 10 -62 L -10 -62 Z" fill={STAPU_KITE_BLUE} />
      <path d="M-16 -28 L 16 -28" stroke="#FFE7B0" strokeWidth={2.4} />
      <path d="M12 -60 L 16 -30" stroke={NIGHT_RIM} strokeWidth={1.2} />
      {cheering ? (
        <g>
          <path d="M-8 -58 L -16 -84" stroke={skin} strokeWidth={5} strokeLinecap="round" />
          <path d="M8 -58 L 16 -84" stroke={skin} strokeWidth={5} strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <path d="M-9 -58 L -12 -38" stroke={skin} strokeWidth={5} strokeLinecap="round" />
          <path d="M9 -58 L 12 -38" stroke={skin} strokeWidth={5} strokeLinecap="round" />
        </g>
      )}
      <path d="M-8 -86 C -18 -84, -20 -72, -16 -64" stroke={HAIR} strokeWidth={5} strokeLinecap="round" fill="none" />
      <circle cx={-9} cy={-86} r={3} fill={STAPU_KITE_PINK} />
      <Head
        x={0} y={-76} r={12} skin={skin} shade={shade} dir={1}
        hair={<path d="M-12 -78 C -12 -90, 0 -93, 10 -88 C 14 -85, 14 -80, 12 -78 C 6 -84, -4 -84, -10 -78 Z" fill={HAIR} />}
      />
    </g>
  );
}

/** A boy waving a lit sparkler (phuljhadi) over his head; it flares for a cheer. */
function SparklerBoy({ cheering }: { cheering: boolean }) {
  const skin = SKIN.a;
  const shade = SKIN_SHADE.a;
  const sparks = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    const l = i % 2 ? 9 : 15;
    return { x1: Math.cos(a) * 3, y1: Math.sin(a) * 3, x2: Math.cos(a) * l, y2: Math.sin(a) * l };
  });
  return (
    <g>
      <path d="M-24 2 L 24 2 L 70 14 L -4 16 Z" fill="rgba(10, 8, 24, 0.45)" />
      <path d="M-8 -44 L -10 0 M 8 -44 L 10 0" stroke={shade} strokeWidth={8} strokeLinecap="round" />
      <path d="M-14 0 L -6 0 M 6 0 L 14 0" stroke="#2A2220" strokeWidth={5} strokeLinecap="round" />
      {/* A green kurta, lamp light down its right side. */}
      <path d="M-18 -40 C -20 -70, -12 -92, 0 -94 C 14 -94, 20 -74, 18 -40 Z" fill={STAPU_KITE_GREEN} />
      <path d="M-18 -40 C -20 -70, -14 -90, -4 -94 C -8 -76, -8 -56, -6 -40 Z" fill="rgba(0, 0, 0, 0.18)" />
      <path d="M14 -88 C 20 -76, 20 -60, 18 -42" stroke={NIGHT_RIM} strokeWidth={1.6} fill="none" />
      <path d="M-12 -82 L -16 -60 L -12 -48" stroke={STAPU_KITE_GREEN} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {/* The sparkler arm, raised. */}
      <g className={cheering ? 'sld-wave-fast' : 'sld-wave'} style={{ transformOrigin: '10px -84px' }}>
        <path d="M10 -84 L 22 -108 L 26 -126" stroke={STAPU_KITE_GREEN} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx={27} cy={-129} r={4.4} fill={skin} />
        <path d="M28 -132 L 40 -164" stroke="#6B6470" strokeWidth={1.6} strokeLinecap="round" />
        <g transform="translate(40 -166)">
          <circle r={cheering ? 26 : 16} fill="rgba(255, 220, 140, 0.35)" className="sld-spark-glow" />
          <g className="sld-spark">
            {sparks.map((s, i) => (
              <path key={i} d={`M${s.x1} ${s.y1} L ${s.x2 * (cheering ? 1.6 : 1)} ${s.y2 * (cheering ? 1.6 : 1)}`} stroke={i % 3 ? '#FFF2C4' : STAPU_MARIGOLD} strokeWidth={1.3} strokeLinecap="round" />
            ))}
          </g>
          <circle r={3} fill="#FFFFFF" />
        </g>
      </g>
      <Head
        x={2} y={-108} r={14} skin={skin} shade={shade} dir={1}
        hair={<path d="M-13 -110 C -14 -124, 0 -128, 12 -122 C 17 -119, 17 -113, 15 -110 C 8 -116, -2 -116, -9 -110 Z" fill={HAIR} />}
      />
    </g>
  );
}

function LeftCrowd({ cheering, leaning }: { cheering: boolean; leaning: boolean }) {
  return (
    <svg className="sld-left" viewBox="0 0 400 260" preserveAspectRatio="xMinYMax meet" aria-hidden="true">
      <g className="sld-lean" style={{ transformOrigin: '160px 250px', transform: leaning ? 'rotate(3deg)' : undefined }}>
        <Charpai />
        <Dadi cheering={cheering} leaning={leaning} />
        <g transform="translate(176 238)" className={cheering ? 'sld-jump' : undefined}><LittleGirl cheering={cheering} /></g>
        <g transform="translate(270 240)">
          <g className={cheering ? 'sld-jump sld-jump-late' : undefined}><SparklerBoy cheering={cheering} /></g>
        </g>
      </g>
      <Diya x={44} y={252} delay={0} />
      <Diya x={232} y={254} s={0.9} delay={-0.4} />
      <Diya x={350} y={252} delay={-0.8} />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Bottom right: the thali boy and the champion
// ---------------------------------------------------------------------------

/** A boy with a steel thali and a spoon, ready to bang it; it rings out for a cheer. */
function ThaliBoy({ cheering }: { cheering: boolean }) {
  const skin = SKIN.b;
  const shade = SKIN_SHADE.b;
  return (
    <g>
      <path d="M-24 2 L 24 2 L 70 14 L -4 16 Z" fill="rgba(10, 8, 24, 0.45)" />
      <path d="M-7 -40 L -9 0 M 7 -40 L 9 0" stroke={skin} strokeWidth={7} strokeLinecap="round" />
      <path d="M-14 -38 Q 0 -32 14 -38 L 12 -50 L -12 -50 Z" fill={STAPU_DUSK_INDIGO} />
      <path d="M-14 -46 C -16 -74, -8 -88, 0 -90 C 12 -90, 18 -74, 16 -46 Z" fill={STAPU_MARIGOLD} />
      <path d="M-14 -46 C -16 -72, -10 -86, -4 -90 C -8 -72, -8 -58, -6 -46 Z" fill="rgba(0, 0, 0, 0.16)" />
      <path d="M12 -84 C 18 -74, 18 -60, 16 -48" stroke={NIGHT_RIM} strokeWidth={1.5} fill="none" />
      {/* The thali, held up in front. */}
      <g transform="translate(-16 -70)">
        <ellipse rx={15} ry={15} fill={STEEL} />
        <ellipse rx={11} ry={11} fill="none" stroke="rgba(120, 124, 136, 0.7)" strokeWidth={1.2} />
        <path d="M-9 -9 A 13 13 0 0 1 6 -12" stroke="#FFFFFF" strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.85} />
        {cheering && (
          <g className="sld-ring">
            <path d="M-22 -8 A 22 22 0 0 0 -22 8" stroke={STAPU_MARIGOLD} strokeWidth={1.6} fill="none" />
            <path d="M-28 -12 A 28 28 0 0 0 -28 12" stroke={STAPU_MARIGOLD} strokeWidth={1.2} fill="none" opacity={0.7} />
          </g>
        )}
      </g>
      <path d="M-10 -82 L -18 -74" stroke={skin} strokeWidth={5.5} strokeLinecap="round" />
      {/* The spoon arm: bangs away for a cheer. */}
      <g className={cheering ? 'sld-bang' : undefined} style={{ transformOrigin: '10px -82px' }}>
        <path d="M10 -82 L 14 -66 L 2 -64" stroke={skin} strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M2 -64 L -8 -70" stroke={STEEL} strokeWidth={2.6} strokeLinecap="round" />
        <ellipse cx={-10} cy={-71} rx={3.4} ry={2.4} fill={STEEL} />
      </g>
      <Head
        x={0} y={-104} r={14} skin={skin} shade={shade} dir={-1}
        hair={<path d="M-15 -106 C -15 -120, 0 -124, 12 -118 C 16 -115, 16 -109, 14 -106 C 6 -113, -4 -113, -11 -106 Z" fill={HAIR} />}
      />
    </g>
  );
}

/** The lane champion, standing arms folded under the lamp, crowned; nods at a clean round. */
function StandingChampion({ nodding, cheering }: { nodding: boolean; cheering: boolean }) {
  const skin = SKIN.c;
  const shade = SKIN_SHADE.c;
  const shirt = '#B8402E';
  return (
    <g>
      <path d="M-30 2 L 30 2 L 90 16 L -6 18 Z" fill="rgba(10, 8, 24, 0.5)" />
      <path d="M-9 -56 L -11 0 M 9 -56 L 11 0" stroke={STAPU_DUSK_INDIGO} strokeWidth={10} strokeLinecap="round" />
      <path d="M-17 0 L -6 0 M 6 0 L 17 0" stroke="#2A2220" strokeWidth={6} strokeLinecap="round" />
      <path d="M-20 -52 C -24 -88, -14 -112, 2 -116 C 20 -116, 28 -94, 22 -52 Z" fill={shirt} />
      <path d="M-20 -52 C -24 -86, -16 -108, -4 -114 C -10 -94, -10 -72, -8 -52 Z" fill="rgba(0, 0, 0, 0.18)" />
      <path d="M18 -110 C 26 -96, 26 -74, 22 -54" stroke={NIGHT_RIM} strokeWidth={1.8} fill="none" />
      <text x={2} y={-62} textAnchor="middle" fontSize={15} fontWeight={800} fill="rgba(244, 239, 230, 0.92)" fontFamily="var(--font-space-grotesk), sans-serif">1</text>
      {cheering ? (
        /* A thumbs-up for the whole lane's cheer. */
        <g>
          <path d="M-14 -102 L -24 -78 L -10 -74" stroke={shirt} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M16 -102 L 30 -122 L 32 -138" stroke={shirt} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx={32} cy={-141} r={5} fill={skin} />
          <path d="M32 -146 L 32 -154" stroke={skin} strokeWidth={3.4} strokeLinecap="round" />
        </g>
      ) : (
        /* Arms folded across the chest. */
        <g>
          <path d="M-16 -100 L -12 -80 L 16 -84" stroke={shirt} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M18 -100 L 14 -78 L -12 -82" stroke="#A33828" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx={17} cy={-84} r={4.6} fill={skin} />
          <circle cx={-12} cy={-82} r={4.6} fill={shade} />
        </g>
      )}
      <g className={nodding ? 'sld-nod' : undefined} style={{ transformOrigin: '2px -122px' }}>
        <Head
          x={2} y={-136} r={16} skin={skin} shade={shade} dir={-1} smile="smirk"
          hair={(
            <g>
              <path d="M-15 -140 C -16 -156, 2 -160, 14 -154 C 19 -150, 19 -144, 17 -140 C 8 -147, -4 -147, -11 -140 Z" fill={HAIR} />
            </g>
          )}
        />
        <g className="sld-crown">
          <path d="M-12 -156 L -8 -170 L -1 -161 L 4 -174 L 9 -161 L 16 -170 L 18 -156 Z" fill={STAPU_MARIGOLD} stroke="#B9822A" strokeWidth={1} strokeLinejoin="round" />
          <circle cx={4} cy={-175} r={2.2} fill="#FFF3C8" />
        </g>
      </g>
    </g>
  );
}

function RightCrowd({ cheering, big, leaning, nodding }: { cheering: boolean; big: boolean; leaning: boolean; nodding: boolean }) {
  return (
    <svg className="sld-right" viewBox="0 0 360 260" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
      <g className="sld-lean" style={{ transformOrigin: '180px 250px', transform: leaning ? 'rotate(-3deg)' : undefined }}>
        <g transform="translate(110 242)">
          <g className={cheering ? 'sld-jump' : undefined}><ThaliBoy cheering={cheering} /></g>
        </g>
        <g transform="translate(236 246)"><StandingChampion nodding={nodding} cheering={big} /></g>
      </g>
      <Diya x={34} y={254} delay={-0.2} />
      <Diya x={322} y={252} s={0.9} delay={-0.6} />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Marigold petals for the cheers
// ---------------------------------------------------------------------------

const PETALS = (() => {
  const r = rand(211);
  return Array.from({ length: 30 }, (_, i) => {
    // Down the sides only, so the body and the court stay clear.
    const side = i % 2 === 0;
    return {
      left: side ? 1 + r() * 26 : 73 + r() * 26,
      delay: r() * 700,
      dur: 1700 + r() * 900,
      size: 7 + r() * 6,
      color: [STAPU_MARIGOLD, '#E8862A', '#F7C948', STAPU_TERRACOTTA][Math.floor(r() * 4)],
      drift: (r() - 0.5) * 60,
      spin: (r() > 0.5 ? 1 : -1) * (300 + r() * 400),
    };
  });
})();

function Petals({ count }: { count: number }) {
  return (
    <div className="sld-petals" aria-hidden="true">
      {PETALS.slice(0, count).map((p, i) => (
        <span
          key={i}
          className="sld-petal"
          style={{
            left: `${p.left}%`, width: p.size, height: p.size * 0.62, background: p.color,
            animationDelay: `${p.delay}ms`, animationDuration: `${p.dur}ms`,
            ['--sld-drift' as string]: `${p.drift}px`, ['--sld-spin' as string]: `${p.spin}deg`,
          }}
        />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// The story card: a marquee edged in chasing bulbs
// ---------------------------------------------------------------------------

export const DUSK_STORY = {
  1: { eyebrow: 'LEVEL 3 · THE FINAL', title: 'The real stapu', line: 'Hop from box to box. The whole lane is watching.' },
  2: { eyebrow: 'THE FINAL · LEG TWO', title: 'Now the other leg', line: 'Same boxes, same lane. Everyone is still watching.' },
} as const;

const MARQUEE_BULBS = (() => {
  const out: { left: string; top: string }[] = [];
  const across = 13;
  for (let i = 0; i < across; i++) {
    const x = `${(i / (across - 1)) * 100}%`;
    out.push({ left: x, top: '0%' }, { left: x, top: '100%' });
  }
  for (const y of ['33%', '66%']) out.push({ left: '0%', top: y }, { left: '100%', top: y });
  return out;
})();

function StoryMarquee({ leg }: { leg: 1 | 2 }) {
  const copy = DUSK_STORY[leg];
  return (
    <div className="sld-story" data-testid="stapu-story">
      <div className="sld-story-board">
        {MARQUEE_BULBS.map((b, i) => (
          <span key={i} className="sld-mbulb" style={{ left: b.left, top: b.top, animationDelay: `${(i % 3) * 180}ms` }} />
        ))}
        <p className="sld-story-eyebrow">{copy.eyebrow}</p>
        <p className="sld-story-title">{copy.title}</p>
        <p className="sld-story-line">{copy.line}</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Light and styles
// ---------------------------------------------------------------------------

const FIREFLIES = (() => {
  const r = rand(7);
  return Array.from({ length: 14 }, () => ({
    left: r() < 0.5 ? 2 + r() * 22 : 76 + r() * 22, top: 40 + r() * 46, size: 2 + r() * 2.5, delay: -r() * 10, dur: 7 + r() * 6,
  }));
})();

const DUSK_CSS = `
.sld-root { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.sld-grade { position: absolute; inset: 0; mix-blend-mode: soft-light;
  background: linear-gradient(180deg, rgba(40, 36, 120, 0.7) 0%, rgba(56, 48, 130, 0.5) 45%, rgba(110, 60, 70, 0.45) 100%); }
.sld-sky { position: absolute; left: 0; right: 0; top: 0; height: 36%;
  background: linear-gradient(180deg, rgba(22, 20, 52, 0.62) 0%, rgba(34, 30, 72, 0.32) 48%, rgba(43, 47, 85, 0) 100%); }
.sld-edges { position: absolute; inset: 0;
  background:
    radial-gradient(ellipse 80% 74% at 54% 60%, rgba(0, 0, 0, 0) 52%, rgba(10, 8, 30, 0.34) 82%, rgba(8, 6, 24, 0.6) 100%),
    linear-gradient(to top, rgba(255, 170, 80, 0.16) 0%, rgba(255, 170, 80, 0.05) 6%, rgba(255, 170, 80, 0) 12%); }
.sld-hush { position: absolute; inset: 0; opacity: 0; transition: opacity 420ms ease-out;
  background: radial-gradient(ellipse 60% 58% at 54% 72%, rgba(0, 0, 0, 0) 46%, rgba(6, 4, 20, 0.34) 100%); }
.sld-holding .sld-hush { opacity: 1; }
.sld-cone { position: absolute; left: 0; right: 0; top: 35vh; bottom: 0; mix-blend-mode: screen; filter: blur(14px); opacity: 0.8;
  clip-path: polygon(calc(100% - 9.6vh) 0, calc(100% - 7.4vh) 0, 88% 100%, 16% 100%);
  background: linear-gradient(to bottom, rgba(255, 214, 140, 0.24), rgba(255, 200, 120, 0.06) 70%, rgba(255, 200, 120, 0.1) 100%);
  transition: opacity 420ms ease-out; animation: sld-flicker 5s ease-in-out infinite; }
.sld-holding .sld-cone { opacity: 1; }
.sld-star { position: absolute; border-radius: 50%; background: #FFF6DE; box-shadow: 0 0 4px 1px rgba(255, 246, 222, 0.6); animation: sld-twinkle ease-in-out infinite; }
.sld-moon { position: absolute; left: 62%; top: calc(4px + env(safe-area-inset-top, 0px)); width: 58px; height: 58px; }
.sld-fairy { position: absolute; left: 0; right: 0; top: env(safe-area-inset-top, 0px); height: 110px; }
.sld-drape { display: none; position: absolute; left: 0; top: 34vh; width: 40px; height: 36vh; }
.sld-bulb { position: absolute; width: 8px; height: 10px; border-radius: 50% 50% 46% 46%;
  background: radial-gradient(circle at 40% 35%, #FFFFFF 0%, var(--sld-c) 55%, var(--sld-c) 100%);
  box-shadow: 0 0 8px 3px color-mix(in srgb, var(--sld-c) 55%, transparent), 0 0 18px 6px color-mix(in srgb, var(--sld-c) 22%, transparent);
  animation-name: sld-twinkle; animation-timing-function: ease-in-out; animation-iteration-count: infinite; }
.sld-bulb::before { content: ''; position: absolute; left: 2px; top: -3px; width: 4px; height: 4px; border-radius: 1px; background: #26222E; }
.sld-cheering .sld-bulb { animation-name: sld-twinkle, sld-chase; animation-iteration-count: infinite, 1; animation-timing-function: ease-in-out, ease-out; }
.sld-big .sld-bulb { animation-name: sld-twinkle, sld-flash; animation-iteration-count: infinite, 2; }
.sld-holding .sld-bulb { animation: none; opacity: 0.82; }
.sld-lamp { position: absolute; right: 0; top: 30vh; height: 64vh; width: auto; overflow: visible; }
.sld-lamp-glow { animation: sld-flicker 5s ease-in-out infinite; transform-origin: 40px 62px; transform-box: view-box; }
.sld-moths { animation: sld-orbit 3.4s linear infinite; }
.sld-moths-b { animation-duration: 4.6s; animation-direction: reverse; }
.sld-firefly { position: absolute; border-radius: 50%; background: rgba(255, 226, 150, 0.9); box-shadow: 0 0 6px 2px rgba(255, 196, 90, 0.55);
  mix-blend-mode: screen; animation: sld-fly linear infinite; }
.sld-grain { position: absolute; inset: 0; background-image: ${GRAIN}; background-size: 160px 160px; opacity: 0.1; mix-blend-mode: overlay; }
.sld-left { position: absolute; left: 0; bottom: env(safe-area-inset-bottom, 0px); width: clamp(260px, 34vw, 540px); height: auto; overflow: visible;
  filter: drop-shadow(0 6px 14px rgba(4, 2, 16, 0.5)); }
.sld-right { position: absolute; right: 0; bottom: env(safe-area-inset-bottom, 0px); width: clamp(230px, 30vw, 480px); height: auto; overflow: visible;
  filter: drop-shadow(0 6px 14px rgba(4, 2, 16, 0.5)); }
.sld-lean { transition: transform 260ms ease-out; }
.sld-holding .sld-lean { transform: translateY(-1.5px) scale(1.015); }
.sld-flame { animation: sld-flame 0.9s ease-in-out infinite alternate; }
.sld-wave { animation: sld-wave 2.4s ease-in-out infinite; }
.sld-wave-fast { animation: sld-wave 0.5s ease-in-out infinite; }
.sld-spark { animation: sld-spark 0.22s steps(2, end) infinite; transform-origin: 0 0; }
.sld-spark-glow { animation: sld-flicker 0.4s ease-in-out infinite; }
.sld-clap { animation: sld-clap 260ms ease-in-out infinite; }
.sld-bang { animation: sld-bang 240ms ease-in-out infinite; }
.sld-ring { animation: sld-flicker 240ms ease-in-out infinite; }
.sld-jump { animation: sld-jump 520ms ease-out 2; }
.sld-jump-late { animation-delay: 120ms; }
.sld-nod { animation: sld-nod 760ms ease-in-out 1; }
.sld-crown { animation: sld-crown 3.2s ease-in-out infinite; }
.sld-petals { position: absolute; inset: 0; }
.sld-petal { position: absolute; top: -4%; border-radius: 50% 0 50% 0; opacity: 0;
  box-shadow: inset -1px -1px 0 rgba(120, 40, 0, 0.25); animation: sld-fall ease-in 1 forwards; }
.sld-story { position: absolute; left: 50%; top: 34%; width: min(440px, calc(100% - 40px)); transform: translate(-50%, -50%);
  animation: sld-story 4200ms ease-in-out 1 both; }
.sld-story-board { position: relative; padding: 18px 22px 16px; border-radius: 16px; text-align: center;
  background: radial-gradient(120% 90% at 50% 0%, rgba(245, 185, 58, 0.18), rgba(245, 185, 58, 0) 60%), linear-gradient(180deg, #3B2150 0%, #251634 100%);
  border: 2px solid #B9822A; box-shadow: 0 0 0 5px rgba(37, 22, 52, 0.92), 0 0 0 6px rgba(185, 130, 42, 0.7), 0 18px 40px rgba(6, 2, 16, 0.6), 0 0 60px rgba(245, 185, 58, 0.22); }
.sld-mbulb { position: absolute; width: 7px; height: 7px; margin: -3.5px 0 0 -3.5px; border-radius: 50%; background: #FFE7B0;
  box-shadow: 0 0 6px 2px rgba(245, 185, 58, 0.7); animation: sld-marquee 540ms steps(1, end) infinite; }
.sld-story-eyebrow { font-family: var(--font-inter), Inter, system-ui, sans-serif; font-size: 10.5px; font-weight: 800; letter-spacing: 0.26em; color: ${STAPU_MARIGOLD}; }
.sld-story-title { font-family: ${CHALK_HAND}; font-weight: 700; font-size: clamp(28px, 8vw, 40px); line-height: 1.05; color: #FFF4DC; margin-top: 4px;
  text-shadow: 0 0 14px rgba(245, 185, 58, 0.55), 2px 2px 0 ${STAPU_TERRACOTTA}; }
.sld-story-line { font-family: ${CHALK_HAND}; font-size: clamp(14px, 3.8vw, 17px); line-height: 1.25; color: rgba(244, 239, 230, 0.86); margin-top: 6px; text-wrap: balance; }
@keyframes sld-twinkle { 0%, 100% { opacity: 1; } 50% { opacity: 0.45; } }
@keyframes sld-chase { 0% { transform: scale(1); filter: brightness(1); } 40% { transform: scale(1.7); filter: brightness(1.8); } 100% { transform: scale(1); filter: brightness(1); } }
@keyframes sld-flash { 0%, 100% { transform: scale(1); filter: brightness(1); } 35% { transform: scale(2); filter: brightness(2.2); } }
@keyframes sld-flicker { 0%, 100% { opacity: 0.86; } 30% { opacity: 1; } 60% { opacity: 0.78; } 80% { opacity: 0.95; } }
@keyframes sld-orbit { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes sld-fly { 0% { transform: translate(0, 0); opacity: 0; } 20% { opacity: 1; } 50% { transform: translate(18px, -40px); } 80% { opacity: 0.8; } 100% { transform: translate(-10px, -90px); opacity: 0; } }
@keyframes sld-flame { 0% { transform: scale(1, 1) rotate(-3deg); } 100% { transform: scale(0.9, 1.12) rotate(3deg); } }
@keyframes sld-wave { 0%, 100% { transform: rotate(-8deg); } 50% { transform: rotate(10deg); } }
@keyframes sld-spark { 0% { transform: rotate(0deg) scale(1); } 100% { transform: rotate(15deg) scale(1.15); } }
@keyframes sld-clap { 0%, 100% { transform: scaleX(1); } 50% { transform: scaleX(0.6); } }
@keyframes sld-bang { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(-24deg); } }
@keyframes sld-jump { 0%, 100% { transform: translateY(0); } 40% { transform: translateY(-12px); } }
@keyframes sld-nod { 0%, 100% { transform: rotate(0); } 30% { transform: rotate(10deg); } 60% { transform: rotate(-3deg); } }
@keyframes sld-crown { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
@keyframes sld-fall { 0% { opacity: 0; transform: translate(0, 0) rotate(0deg); } 10% { opacity: 1; }
  85% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--sld-drift), 104vh) rotate(var(--sld-spin)); } }
@keyframes sld-marquee { 0% { opacity: 1; } 50% { opacity: 0.25; } }
@keyframes sld-story { 0% { opacity: 0; transform: translate(-50%, -44%) scale(0.94); } 9% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  84% { opacity: 1; transform: translate(-50%, -50%) scale(1); } 100% { opacity: 0; transform: translate(-50%, -56%) scale(0.98); } }
@media (max-aspect-ratio: 1/1) {
  .sld-left { width: 50vw; }
  .sld-right { width: 42vw; }
  .sld-moon { left: auto; right: 4px; top: calc(96px + env(safe-area-inset-top, 0px)); width: 46px; height: 46px; }
  .sld-fairy { height: 90px; }
  .sld-drape { display: block; }
  .sld-lamp { top: 36vh; height: 52vh; }
  .sld-cone { top: 41vh; clip-path: polygon(calc(100% - 7.8vh) 0, calc(100% - 6vh) 0, 92% 100%, 10% 100%); }
  .sld-story { top: 44%; }
}
@media (prefers-reduced-motion: reduce) {
  .sld-star, .sld-bulb, .sld-cheering .sld-bulb, .sld-big .sld-bulb, .sld-cone, .sld-lamp-glow, .sld-moths, .sld-firefly, .sld-flame,
  .sld-wave, .sld-wave-fast, .sld-spark, .sld-spark-glow, .sld-clap, .sld-bang, .sld-ring, .sld-jump, .sld-nod,
  .sld-crown, .sld-mbulb { animation: none; }
  .sld-petal { display: none; }
  .sld-story { animation: sld-story 4200ms linear 1 both; }
  .sld-lean, .sld-hush { transition: none; }
}
`;

export interface StapuLaneDuskProps {
  cheering: boolean;
  bigCheering: boolean;
  leaning: boolean;
  nodding: boolean;
  /** A landing is being held: the lane holds its breath. */
  holding: boolean;
  /** Bumps to play the story moment (a new leg); 0 shows nothing. */
  storyKey: number;
  /** Which leg the story moment is for. */
  storyLeg: 1 | 2;
  /** Keys for the petal showers, so each cheer replays them. */
  cheerKey: number;
  bigCheerKey: number;
}

/** The whole illustrated lane for Level 3. */
export default function StapuLaneDusk({
  cheering, bigCheering, leaning, nodding, holding, storyKey, storyLeg, cheerKey, bigCheerKey,
}: StapuLaneDuskProps): React.ReactElement {
  const cls = `sld-root${cheering ? ' sld-cheering' : ''}${bigCheering ? ' sld-big' : ''}${holding ? ' sld-holding' : ''}`;
  return (
    <div className={cls} aria-hidden="true" data-testid="stapu-lane-dusk">
      <style dangerouslySetInnerHTML={{ __html: DUSK_CSS }} />
      <div className="sld-grade" />
      <div className="sld-sky" />
      {STARS.map((s, i) => (
        <span
          key={i}
          className="sld-star"
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.s, height: s.s, animationDelay: `${s.delay}s`, animationDuration: `${s.dur}s` }}
        />
      ))}
      <Moon />
      <div className="sld-edges" />
      <div className="sld-cone" />
      <div className="sld-hush" />
      {FIREFLIES.map((m, i) => (
        <span
          key={i}
          className="sld-firefly"
          style={{ left: `${m.left}%`, top: `${m.top}%`, width: m.size, height: m.size, animationDelay: `${m.delay}s`, animationDuration: `${m.dur}s` }}
        />
      ))}

      <StreetLamp />
      <FairyLights />
      <Drape />

      <LeftCrowd cheering={cheering || bigCheering} leaning={leaning} />
      <RightCrowd cheering={cheering || bigCheering} big={bigCheering} leaning={leaning} nodding={nodding} />

      {cheering && !bigCheering && <Petals key={`p-${cheerKey}`} count={10} />}
      {bigCheering && <Petals key={`pb-${bigCheerKey}`} count={PETALS.length} />}

      {storyKey > 0 && <StoryMarquee key={storyKey} leg={storyLeg} />}

      <div className="sld-grain" />
    </div>
  );
}
