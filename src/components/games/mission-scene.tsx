'use client';

/**
 * MissionScene — the animated vector backdrop for <MissionIntroLayer>.
 *
 * Three scenes shared across the 9 Great Warrior Mission levels:
 *   water  — Pearl Spot Hunt   (fish-tap-l1 / fish-tap-l2 / fish-tap)
 *   floor  — Boots on Ground   (chuvadukal-footwork-l1 / -l2 / chuvadukal-footwork)
 *   arena  — Smash of a Soldier (great-warrior-l1 / -l2 / high-kick)
 *
 * All three draw into the same 400x306 viewBox so they can be swapped behind
 * one wrapper. No raster images — SVG only.
 *
 * Two gotchas fixed here (see 00_SETUP_run_this_first.md):
 *  - linearGradients on thin/vertical strokes use gradientUnits="userSpaceOnUse"
 *    with explicit coordinates — the default objectBoundingBox degenerates on a
 *    zero-width bounding box and the stroke silently fails to paint.
 *  - Animated SVG child transforms set transform-box + an explicit
 *    transform-origin, or Chrome pivots around the SVG document origin
 *    instead of the element.
 */

import React from 'react';
import './mission-scene.css';

export type MissionSceneKind = 'water' | 'floor' | 'arena';

export interface MissionSceneProps {
  kind: MissionSceneKind;
  level: 1 | 2 | 3;
  kickAngles?: readonly [number, number, number, number];
}

/** Deterministic pseudo-random in [0,1) — same output on server and client. */
function seeded(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

export function MissionScene({ kind, level, kickAngles }: MissionSceneProps) {
  return (
    <div className="ms-stage">
      {kind === 'water' && <WaterScene level={level} />}
      {kind === 'floor' && <FloorScene level={level} />}
      {kind === 'arena' && <ArenaScene level={level} kickAngles={kickAngles} />}
      <div className="ms-veil" aria-hidden="true" />
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   Water — the Sunderbans creek
   ════════════════════════════════════════════════════════════════════════ */

const FISH_COLORS = ['#FFD166', '#4ADE80', '#FB923C'];

interface FishSpec {
  y: number;
  duration: number;
  delay: number;
  scale: number;
  color: string;
  reversed: boolean;
}

const FISH: FishSpec[] = [
  { y: 60, duration: 9, delay: -1, scale: 1, color: FISH_COLORS[0], reversed: false },
  { y: 110, duration: 12, delay: -5, scale: 0.85, color: FISH_COLORS[1], reversed: false },
  { y: 150, duration: 7.5, delay: -3, scale: 1.1, color: FISH_COLORS[2], reversed: true },
  { y: 195, duration: 11, delay: -8, scale: 0.9, color: FISH_COLORS[0], reversed: false },
  { y: 230, duration: 8.5, delay: -2, scale: 1, color: FISH_COLORS[1], reversed: false },
  { y: 255, duration: 10, delay: -6, scale: 0.95, color: FISH_COLORS[2], reversed: true },
];

function Fish({ spec }: { spec: FishSpec }) {
  return (
    <g
      className="ms-fish-track"
      style={{ animationDuration: `${spec.duration}s`, animationDelay: `${spec.delay}s` }}
    >
      {/* positioning lives on its own group so the animation can own `transform` */}
      <g transform={`translate(0, ${spec.y}) scale(${spec.scale})`}>
        <g className={spec.reversed ? 'ms-fish-flip' : undefined}>
          <ellipse cx="0" cy="0" rx="9" ry="4.5" fill={spec.color} opacity="0.92" />
          <polygon points="-9,0 -15,-4 -15,4" fill={spec.color} opacity="0.8" />
          <circle cx="4" cy="-1" r="1" fill="#0A0E17" opacity="0.7" />
        </g>
      </g>
    </g>
  );
}

function WaterBubbles() {
  const bubbles = Array.from({ length: 16 }, (_, i) => {
    const x = 12 + seeded(i + 1) * 376;
    const size = 1.4 + seeded(i + 20) * 2.4;
    const duration = 5 + seeded(i + 40) * 5;
    const delay = -seeded(i + 60) * 10;
    const y = 60 + seeded(i + 80) * 220;
    return { x, y, size, duration, delay, key: i };
  });
  return (
    <>
      {bubbles.map((b) => (
        <circle
          key={b.key}
          className="ms-bubble"
          cx={b.x}
          cy={b.y}
          r={b.size}
          fill="rgba(200,240,255,0.55)"
          style={{ animationDuration: `${b.duration}s`, animationDelay: `${b.delay}s` }}
        />
      ))}
    </>
  );
}

function WaterScene({ level }: { level: 1 | 2 | 3 }) {
  return (
    <svg data-level={level} viewBox="0 0 400 306" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Fish swimming through a shallow creek">
      <defs>
        <linearGradient id="ms-water-bg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="306">
          <stop offset="0%" stopColor="#0B2A2E" />
          <stop offset="55%" stopColor="#082024" />
          <stop offset="100%" stopColor="#04141a" />
        </linearGradient>
        <linearGradient id="ms-shaft-grad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="306">
          <stop offset="0%" stopColor="#8FE9DC" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#8FE9DC" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="ms-pearl-grad" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#FFFDF6" />
          <stop offset="60%" stopColor="#EADFF5" />
          <stop offset="100%" stopColor="#C9B8E8" />
        </radialGradient>
      </defs>

      <rect x="0" y="0" width="400" height="306" fill="url(#ms-water-bg)" />

      {/* light shafts */}
      {[40, 140, 240, 330].map((x, i) => (
        <polygon
          key={x}
          className="ms-shaft"
          points={`${x - 18},0 ${x + 18},0 ${x + 46},306 ${x - 46},306`}
          fill="url(#ms-shaft-grad)"
          style={{ animationDelay: `${-i * 1.4}s` }}
        />
      ))}

      {/* wave lines */}
      <path className="ms-wave" d="M -40 40 Q 20 30 60 40 T 160 40 T 260 40 T 360 40 T 460 40" stroke="rgba(143,233,220,0.25)" strokeWidth="2" fill="none" />
      <path className="ms-wave" d="M -40 74 Q 30 66 70 74 T 170 74 T 270 74 T 370 74 T 470 74" stroke="rgba(143,233,220,0.16)" strokeWidth="2" fill="none" style={{ animationDelay: '-3s', animationDuration: '11s' }} />

      <WaterBubbles />

      {/* pearl */}
      <g transform="translate(300, 90)">
        <circle className="ms-pearl-halo" r="16" fill="rgba(234,223,245,0.5)" />
        <circle r="7" fill="url(#ms-pearl-grad)" />
      </g>

      {FISH.map((spec, i) => (
        <Fish key={i} spec={spec} />
      ))}

      {/* mangrove roots */}
      <g opacity="0.55" fill="#031014">
        <path d="M -10 306 C 10 260 6 230 26 210 C 20 250 24 280 40 306 Z" />
        <path d="M 20 306 C 40 270 34 240 54 220 C 46 260 50 286 64 306 Z" />
        <path d="M 410 306 C 388 258 392 226 370 204 C 380 246 374 278 358 306 Z" />
        <path d="M 380 306 C 360 268 364 238 344 216 C 352 254 348 282 334 306 Z" />
      </g>
    </svg>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   Floor — the sunken kalari pit
   ════════════════════════════════════════════════════════════════════════ */

function trapLeftX(t: number) {
  return 150 - 410 * t;
}
function trapRightX(t: number) {
  return 250 + 410 * t;
}

interface OrbSpec {
  t: number;
  frac: number;
  color: string;
}

const FLOOR_ORBS: OrbSpec[] = [
  { t: 0.22, frac: 0.32, color: '#4ADE80' },
  { t: 0.3, frac: 0.62, color: '#4ADE80' },
  { t: 0.42, frac: 0.2, color: '#FF4D6A' },
  { t: 0.5, frac: 0.78, color: '#4ADE80' },
  { t: 0.68, frac: 0.4, color: '#4ADE80' },
  { t: 0.78, frac: 0.62, color: '#4ADE80' },
];

function FloorScene({ level }: { level: 1 | 2 | 3 }) {
  const verticalTs = Array.from({ length: 11 }, (_, i) => i / 10);
  const horizontalTs = [0.15, 0.35, 0.55, 0.75, 0.95];

  return (
    <svg data-level={level} viewBox="0 0 400 306" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A sunken training floor with lit targets">
      <defs>
        <linearGradient id="ms-pitwall-grad" gradientUnits="userSpaceOnUse" x1="0" y1="72" x2="0" y2="118">
          <stop offset="0%" stopColor="#241017" />
          <stop offset="100%" stopColor="#3B1712" />
        </linearGradient>
        <linearGradient id="ms-floor-grad" gradientUnits="userSpaceOnUse" x1="0" y1="118" x2="0" y2="306">
          <stop offset="0%" stopColor="#6B2B18" />
          <stop offset="55%" stopColor="#8E3B1F" />
          <stop offset="100%" stopColor="#B04A26" />
        </linearGradient>
        <radialGradient id="ms-lamp-glow-grad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFD37A" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#FFD37A" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x="0" y="0" width="400" height="72" fill="#050608" />
      <rect x="0" y="72" width="400" height="46" fill="url(#ms-pitwall-grad)" />
      <polygon points="150,118 250,118 660,306 -260,306" fill="url(#ms-floor-grad)" />

      {/* converging grid lines */}
      <g stroke="rgba(255,200,150,0.4)" strokeWidth="1">
        {verticalTs.map((t) => (
          <line
            key={`v-${t}`}
            className="ms-grid-line"
            x1={150 + t * 100}
            y1="118"
            x2={-260 + t * 920}
            y2="306"
            style={{ animationDelay: `${-t * 3}s` }}
          />
        ))}
        {horizontalTs.map((t) => (
          <line
            key={`h-${t}`}
            className="ms-grid-line"
            x1={trapLeftX(t)}
            y1={118 + t * 188}
            x2={trapRightX(t)}
            y2={118 + t * 188}
            style={{ animationDelay: `${-t * 2}s` }}
          />
        ))}
      </g>

      {/* oil lamps in the pit wall */}
      {[90, 310].map((x, i) => (
        <g key={x} transform={`translate(${x}, 95)`}>
          <circle className="ms-lamp" r="18" fill="url(#ms-lamp-glow-grad)" style={{ animationDelay: `${-i * 1.6}s` }} />
          <rect x="-3" y="-4" width="6" height="8" rx="1.5" fill="#FFB547" />
        </g>
      ))}

      {/* target orbs */}
      {FLOOR_ORBS.map((orb, i) => {
        const cx = trapLeftX(orb.t) + orb.frac * (trapRightX(orb.t) - trapLeftX(orb.t));
        const cy = 118 + orb.t * 188;
        const rx = 14 - orb.t * 6;
        const ry = rx * 0.4;
        return (
          <g key={i} transform={`translate(${cx}, ${cy})`}>
            <ellipse className="ms-orb-ring" rx={rx} ry={ry} fill="none" stroke={orb.color} strokeWidth="1.5" style={{ animationDelay: `${-i * 0.4}s` }} />
            <ellipse rx={rx * 0.55} ry={ry * 0.55} fill={orb.color} opacity="0.9" />
          </g>
        );
      })}

      {/* footprints */}
      <g fill="rgba(0,0,0,0.18)">
        <ellipse cx="170" cy="250" rx="8" ry="14" />
        <ellipse cx="200" cy="262" rx="8" ry="14" />
      </g>
    </svg>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   Arena — the Ayudhashala
   ════════════════════════════════════════════════════════════════════════ */

const DEFAULT_KICK_ANGLES: readonly [number, number, number, number] = [15, 40, 65, 85];

/** Hip pivot and leg length. The foot at rest sits at (HIP_X, HIP_Y + LEG_R). */
const HIP_X = 168;
const HIP_Y = 190;
const LEG_R = 88;

function ballPosition(theta: number) {
  const rad = (theta * Math.PI) / 180;
  return { x: HIP_X + LEG_R * Math.sin(rad), y: HIP_Y + LEG_R * Math.cos(rad) };
}

/**
 * Per-level material palette. Level 1 is Meythari (clay + torchlight), level 2
 * Kolthari (wood + brass), level 3 Angathari (steel + cold rim light).
 */
interface ArenaTheme {
  bg0: string; bg1: string;
  wall: string; wallEdge: string; niche: string;
  floor0: string; floor1: string; grid: string;
  door0: string; door1: string; doorEdge: string; stud: string;
  lamp: string; ember: string;
  ballC0: string; ballC1: string; ballRim: string; ring: string;
  guide: string; rimLight: string; skin: string;
}

const ARENA_THEME: Record<1 | 2 | 3, ArenaTheme> = {
  1: {
    bg0: '#1E1006', bg1: '#0B0402',
    wall: '#2A1608', wallEdge: '#4A2A14', niche: '#160A03',
    floor0: '#5A2E14', floor1: '#2A1408', grid: 'rgba(255,190,130,0.22)',
    door0: '#5A3418', door1: '#2E1A0C', doorEdge: '#7A4A24', stud: '#C08A46',
    lamp: '#FFB547', ember: '#FFCB70',
    ballC0: '#FFD08A', ballC1: '#B25E14', ballRim: '#FFE7BE', ring: '#FFB547',
    guide: 'rgba(255,181,71,0.38)', rimLight: '#FFC98A', skin: '#E8DCCB',
  },
  2: {
    bg0: '#1C1208', bg1: '#0A0603',
    wall: '#2C1D0C', wallEdge: '#56381A', niche: '#150D05',
    floor0: '#5E3C18', floor1: '#2C1A0A', grid: 'rgba(255,205,150,0.20)',
    door0: '#5E4020', door1: '#30200E', doorEdge: '#8A5E2A', stud: '#D2A758',
    lamp: '#FFC46A', ember: '#FFD98F',
    ballC0: '#E7B978', ballC1: '#6B3F16', ballRim: '#F5DDB0', ring: '#EFC684',
    guide: 'rgba(239,198,132,0.38)', rimLight: '#F0CE97', skin: '#EDE2D2',
  },
  3: {
    bg0: '#10151C', bg1: '#04070A',
    wall: '#18202A', wallEdge: '#34424F', niche: '#0A0E13',
    floor0: '#2C3742', floor1: '#121920', grid: 'rgba(190,215,240,0.20)',
    door0: '#3A4652', door1: '#1A222B', doorEdge: '#64778A', stud: '#A9BCCB',
    lamp: '#FFB547', ember: '#FFD08A',
    ballC0: '#F4F8FF', ballC1: '#78889A', ballRim: '#FFFFFF', ring: '#D8E2EE',
    guide: 'rgba(216,226,238,0.38)', rimLight: '#BFD3E6', skin: '#DDE6EF',
  },
};

const HORIZON = 236;

/** Slow-drifting dust motes. Deterministic so SSR and client agree. */
function ArenaDust({ tint }: { tint: string }) {
  const motes = Array.from({ length: 20 }, (_, i) => ({
    key: i,
    x: 8 + seeded(i + 3) * 384,
    y: 70 + seeded(i + 31) * 210,
    r: 0.6 + seeded(i + 57) * 1.5,
    duration: 9 + seeded(i + 83) * 9,
    delay: -seeded(i + 109) * 18,
  }));
  return (
    <g aria-hidden="true">
      {motes.map((m) => (
        <circle
          key={m.key}
          className="ms-mote"
          cx={m.x}
          cy={m.y}
          r={m.r}
          fill={tint}
          style={{ animationDuration: `${m.duration}s`, animationDelay: `${m.delay}s` }}
        />
      ))}
    </g>
  );
}

/** Embers lifting off a torch. */
function ArenaEmbers({ x, y, tint, seed }: { x: number; y: number; tint: string; seed: number }) {
  const embers = Array.from({ length: 5 }, (_, i) => ({
    key: i,
    dx: (seeded(seed + i * 7) - 0.5) * 14,
    r: 0.7 + seeded(seed + i * 13) * 1.1,
    duration: 3.2 + seeded(seed + i * 17) * 2.6,
    delay: -seeded(seed + i * 23) * 5,
  }));
  return (
    <g transform={`translate(${x}, ${y})`} aria-hidden="true">
      {embers.map((e) => (
        <circle
          key={e.key}
          className="ms-ember"
          cx={e.dx}
          cy={0}
          r={e.r}
          fill={tint}
          style={{ animationDuration: `${e.duration}s`, animationDelay: `${e.delay}s` }}
        />
      ))}
    </g>
  );
}

/** A wall torch: bracket, bloom, and a two-tongue flicker flame. */
function ArenaTorch({ x, y, theme, index }: { x: number; y: number; theme: ArenaTheme; index: number }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <circle
        className="ms-lamp"
        r="26"
        fill="url(#ms-arena-lamp-grad)"
        style={{ animationDelay: `${-index * 1.2}s` }}
      />
      <rect x="-2.5" y="2" width="5" height="12" rx="1.5" fill={theme.doorEdge} />
      <g className="ms-flame" style={{ animationDelay: `${-index * 0.7}s` }}>
        <path d="M 0 2 C -5 -3 -4 -9 0 -14 C 4 -9 5 -3 0 2 Z" fill={theme.lamp} opacity="0.95" />
        <path d="M 0 1 C -2.4 -2 -2 -6 0 -9 C 2 -6 2.4 -2 0 1 Z" fill="#FFF3D6" opacity="0.9" />
      </g>
    </g>
  );
}

function ArenaScene({ level, kickAngles }: { level: 1 | 2 | 3; kickAngles?: readonly [number, number, number, number] }) {
  const angles = kickAngles ?? DEFAULT_KICK_ANGLES;
  const balls = angles.map((theta) => ballPosition(theta));
  const theme = ARENA_THEME[level];

  const guideD =
    `M ${balls[0].x} ${balls[0].y} ` +
    `Q ${balls[1].x + 14} ${(balls[1].y + balls[2].y) / 2} ` +
    `${balls[3].x} ${balls[3].y}`;

  const kickLegVars = {
    '--k1': `${angles[0]}deg`,
    '--k2': `${angles[1]}deg`,
    '--k3': `${angles[2]}deg`,
    '--k4': `${angles[3]}deg`,
  } as React.CSSProperties;

  // Floor perspective lines converging on a vanishing point behind the figure.
  const floorTs = [-0.9, -0.6, -0.35, -0.15, 0.05, 0.28, 0.55, 0.85, 1.2];

  return (
    <svg data-level={level} viewBox="0 0 400 306" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A warrior practising kicks in a torch-lit training arena">
      <defs>
        <linearGradient id="ms-arena-bg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="306">
          <stop offset="0%" stopColor={theme.bg0} />
          <stop offset="100%" stopColor={theme.bg1} />
        </linearGradient>
        <linearGradient id="ms-arena-wall" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={HORIZON}>
          <stop offset="0%" stopColor={theme.niche} />
          <stop offset="100%" stopColor={theme.wall} />
        </linearGradient>
        <linearGradient id="ms-arena-floor" gradientUnits="userSpaceOnUse" x1="0" y1={HORIZON} x2="0" y2="306">
          <stop offset="0%" stopColor={theme.floor1} />
          <stop offset="100%" stopColor={theme.floor0} />
        </linearGradient>
        <linearGradient id="ms-door-grad" gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="0" y2={HORIZON}>
          <stop offset="0%" stopColor={theme.door0} />
          <stop offset="100%" stopColor={theme.door1} />
        </linearGradient>
        <radialGradient id="ms-arena-lamp-grad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={theme.lamp} stopOpacity="0.85" />
          <stop offset="100%" stopColor={theme.lamp} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ms-arena-keylight" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={theme.lamp} stopOpacity="0.20" />
          <stop offset="100%" stopColor={theme.lamp} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ms-ball-body" cx="34%" cy="30%" r="72%">
          <stop offset="0%" stopColor={theme.ballC0} />
          <stop offset="100%" stopColor={theme.ballC1} />
        </radialGradient>
        <radialGradient id="ms-ball-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={theme.ring} stopOpacity="0.30" />
          <stop offset="100%" stopColor={theme.ring} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ms-door-spill" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFE6B0" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#FFE6B0" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ms-arena-vignette" cx="50%" cy="46%" r="72%">
          <stop offset="55%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.62" />
        </radialGradient>
      </defs>

      {/* ── Back wall ── */}
      <rect x="0" y="0" width="400" height="306" fill="url(#ms-arena-bg)" />
      <rect x="0" y="0" width="400" height={HORIZON} fill="url(#ms-arena-wall)" />

      {/* recessed pilasters */}
      <g opacity="0.55">
        {[186, 244, 302, 360].map((x) => (
          <g key={x}>
            <rect x={x} y="24" width="30" height={HORIZON - 24} fill={theme.niche} />
            <rect x={x} y="24" width="2" height={HORIZON - 24} fill={theme.wallEdge} opacity="0.7" />
            <rect x={x + 28} y="24" width="2" height={HORIZON - 24} fill={theme.wallEdge} opacity="0.35" />
          </g>
        ))}
      </g>
      <rect x="0" y="20" width="400" height="2" fill={theme.wallEdge} opacity="0.5" />

      {/* weapon rack silhouettes — level 2 and 3 only */}
      {level >= 2 && (
        <g stroke={theme.wallEdge} strokeWidth="2" strokeLinecap="round" opacity="0.5">
          <line x1="258" y1="96" x2="258" y2="188" />
          <line x1="272" y1="92" x2="272" y2="188" />
          <line x1="286" y1="100" x2="286" y2="188" />
          <line x1="250" y1="188" x2="296" y2="188" />
          <circle cx="272" cy="86" r="4" fill={theme.wallEdge} stroke="none" />
        </g>
      )}

      {/* ── Floor ── */}
      <rect x="0" y={HORIZON} width="400" height={306 - HORIZON} fill="url(#ms-arena-floor)" />
      <rect x="0" y={HORIZON} width="400" height="1.5" fill={theme.wallEdge} opacity="0.65" />
      <g stroke={theme.grid} strokeWidth="1">
        {floorTs.map((t) => (
          <line
            key={t}
            className="ms-grid-line"
            x1={170 + t * 40}
            y1={HORIZON}
            x2={170 + t * 520}
            y2="306"
            style={{ animationDelay: `${-Math.abs(t) * 2.4}s` }}
          />
        ))}
        <line className="ms-grid-line" x1="0" y1="262" x2="400" y2="262" style={{ animationDelay: '-1s' }} />
        <line className="ms-grid-line" x1="0" y1="288" x2="400" y2="288" style={{ animationDelay: '-2s' }} />
      </g>

      {/* warm pool of torchlight on the floor */}
      <ellipse cx="178" cy="272" rx="152" ry="34" fill="url(#ms-arena-keylight)" />

      {/* ── Armoury doors ── */}
      <g>
        <rect x="14" y="52" width="104" height={HORIZON - 52} fill={theme.niche} />
        <g className="ms-door-leaf-l">
          <rect x="18" y="56" width="46" height={HORIZON - 60} fill="url(#ms-door-grad)" stroke={theme.doorEdge} strokeWidth="1.2" />
          <rect x="25" y="66" width="32" height="66" fill="none" stroke={theme.doorEdge} strokeWidth="0.8" opacity="0.6" />
          <rect x="25" y="142" width="32" height="76" fill="none" stroke={theme.doorEdge} strokeWidth="0.8" opacity="0.6" />
          {[74, 108, 152, 196].map((cy) => (
            <circle key={cy} cx="30" cy={cy} r="1.7" fill={theme.stud} opacity="0.85" />
          ))}
          <circle cx="55" cy="150" r="5" fill="none" stroke={theme.stud} strokeWidth="1.6" opacity="0.9" />
        </g>
        <g className="ms-door-leaf-r">
          <rect x="68" y="56" width="46" height={HORIZON - 60} fill="url(#ms-door-grad)" stroke={theme.doorEdge} strokeWidth="1.2" />
          <rect x="75" y="66" width="32" height="66" fill="none" stroke={theme.doorEdge} strokeWidth="0.8" opacity="0.6" />
          <rect x="75" y="142" width="32" height="76" fill="none" stroke={theme.doorEdge} strokeWidth="0.8" opacity="0.6" />
          {[74, 108, 152, 196].map((cy) => (
            <circle key={cy} cx="102" cy={cy} r="1.7" fill={theme.stud} opacity="0.85" />
          ))}
          <circle cx="77" cy="150" r="5" fill="none" stroke={theme.stud} strokeWidth="1.6" opacity="0.9" />
        </g>
        <rect className="ms-door-seam" x="63" y="56" width="6" height={HORIZON - 60} fill="#FFD37A" opacity="0.2" />
        <ellipse className="ms-door-spill" cx="66" cy="150" rx="52" ry="96" fill="url(#ms-door-spill)" />
      </g>

      {/* ── Torches ── */}
      <ArenaTorch x={126} y={150} theme={theme} index={0} />
      <ArenaTorch x={300} y={126} theme={theme} index={1} />
      <ArenaEmbers x={126} y={140} tint={theme.ember} seed={5} />
      <ArenaEmbers x={300} y={116} tint={theme.ember} seed={41} />

      <ArenaDust tint={theme.ember} />

      {/* ── Kick trails: the arc the foot sweeps for each target ── */}
      <g fill="none" stroke={theme.rimLight} strokeWidth="2" strokeLinecap="round">
        {balls.map((b, i) => (
          <path
            key={i}
            className={`ms-trail ms-ball-${i + 1}`}
            d={`M ${HIP_X} ${HIP_Y + LEG_R} A ${LEG_R} ${LEG_R} 0 0 0 ${b.x} ${b.y}`}
            pathLength={100}
            strokeDasharray="100"
          />
        ))}
      </g>

      {/* dashed guide path through the four targets */}
      <path className="ms-guide-path" d={guideD} fill="none" stroke={theme.guide} strokeWidth="1.5" strokeDasharray="4 6" />

      {/* ── Warrior ── */}
      <g className="ms-breathe">
        {/* contact shadow */}
        <ellipse cx="174" cy="277" rx="30" ry="6" fill="#000" opacity="0.45" />
        {/* filled silhouette */}
        <g fill={theme.skin}>
          <circle cx="168" cy="115" r="11.5" />
          <path d="M 159 131 L 177 131 L 180 176 L 174 192 L 162 192 L 156 176 Z" />
        </g>
        <g stroke={theme.skin} strokeWidth="5.5" strokeLinecap="round" fill="none">
          <path d="M 160 140 L 144 158 L 150 172" />
          <path d="M 176 140 L 193 156 L 186 170" />
          <path d="M 169 190 L 179 232 L 180 270" />
        </g>
        {/* cool/warm rim light down the leading edge */}
        <g stroke={theme.rimLight} strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.75">
          <path d="M 177 131 L 180 176" />
          <path d="M 179 232 L 180 268" />
        </g>
      </g>

      {/* kicking leg — pivots at the hip, rest pose points straight down */}
      <g className="ms-kickleg" style={kickLegVars}>
        <path d="M 163 188 L 173 188 L 172 234 L 165 234 Z" fill={theme.skin} />
        <path d="M 165 232 L 172 232 L 171 272 L 166 272 Z" fill={theme.skin} />
        <path d="M 164 268 L 173 268 L 176 279 L 162 279 Z" fill={theme.skin} />
        <path d="M 173 188 L 172 234 L 171 272" stroke={theme.rimLight} strokeWidth="1.4" fill="none" opacity="0.8" />
      </g>

      {/* ── Target balls ── */}
      {balls.map((b, i) => {
        const r = 10.6 - i * 0.3;
        return (
          <g key={i} transform={`translate(${b.x}, ${b.y})`}>
            <circle className={`ms-halo ms-ball-${i + 1}`} r={r * 2.1} fill="url(#ms-ball-halo)" />
            <circle className={`ms-shock-ring ms-ball-${i + 1}`} r={r * 1.35} fill="none" stroke={theme.ring} strokeWidth="1.4" />
            <g className={`ms-shards ms-ball-${i + 1}`} stroke={theme.ballRim} strokeWidth="1.4" strokeLinecap="round">
              {[0, 60, 120, 180, 240, 300].map((deg) => {
                const rad = (deg * Math.PI) / 180;
                return (
                  <line
                    key={deg}
                    x1={Math.cos(rad) * r * 0.8}
                    y1={Math.sin(rad) * r * 0.8}
                    x2={Math.cos(rad) * r * 1.5}
                    y2={Math.sin(rad) * r * 1.5}
                  />
                );
              })}
            </g>
            <g className={`ms-ball ms-ball-${i + 1}`}>
              <circle r={r} fill="url(#ms-ball-body)" stroke={theme.ballC1} strokeWidth="0.9" strokeOpacity="0.65" />
              {/* rim light on the shaded lower-right */}
              <path
                d={`M ${r * 0.72} ${-r * 0.68} A ${r} ${r} 0 0 1 ${-r * 0.6} ${r * 0.78}`}
                fill="none"
                stroke={theme.ballRim}
                strokeWidth="1.3"
                opacity="0.65"
              />
              {/* specular */}
              <ellipse cx={-r * 0.32} cy={-r * 0.36} rx={r * 0.26} ry={r * 0.19} fill="#FFFFFF" opacity="0.8" />
              <circle cx={r * 0.3} cy={r * 0.34} r={r * 0.1} fill="#FFFFFF" opacity="0.28" />
              {/* tier ring — thicker as the targets get higher and more valuable */}
              <circle r={r + 2.4} fill="none" stroke={theme.ring} strokeWidth={0.6 + i * 0.3} opacity="0.42" />
            </g>
          </g>
        );
      })}

      {/* reward dropping on a rope after the fourth kick */}
      <g className="ms-reward">
        <g transform="translate(356, 92)">
          <line x1="0" y1="-74" x2="0" y2="-11" stroke={theme.doorEdge} strokeWidth="1.5" />
          <path d="M -11 2 A 11 12 0 0 1 11 2 Z" fill={theme.stud} />
          <rect x="-13" y="2" width="26" height="3.5" rx="1.5" fill={theme.stud} />
          <path d="M -1.6 -9 L 1.6 -9 L 1.6 2 L -1.6 2 Z" fill={theme.door1} opacity="0.6" />
          <path d="M -9 -2 A 11 12 0 0 1 -2 -9" fill="none" stroke={theme.ballRim} strokeWidth="1.2" opacity="0.65" />
        </g>
      </g>

      {/* vignette */}
      <rect x="0" y="0" width="400" height="306" fill="url(#ms-arena-vignette)" pointerEvents="none" />
    </svg>
  );
}
