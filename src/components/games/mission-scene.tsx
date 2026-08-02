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

function ballPosition(theta: number) {
  const rad = (theta * Math.PI) / 180;
  return { x: 140 + 88 * Math.sin(rad), y: 190 + 88 * Math.cos(rad) };
}

/** Ball fill + shock-ring colour per level. Level 2's balls are wooden, level 3's are metal, per mission fiction. */
const BALL_TONE: Record<1 | 2 | 3, { fill: string; ring: string }> = {
  1: { fill: '#FFB547', ring: '#FFB547' },
  2: { fill: '#D3A45F', ring: '#EFC684' },
  3: { fill: '#D8E2EE', ring: '#F2F7FF' },
};

function ArenaScene({ level, kickAngles }: { level: 1 | 2 | 3; kickAngles?: readonly [number, number, number, number] }) {
  const angles = kickAngles ?? DEFAULT_KICK_ANGLES;
  const balls = angles.map((theta) => ballPosition(theta));
  const ballTone = BALL_TONE[level];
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

  return (
    <svg data-level={level} viewBox="0 0 400 306" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A warrior practicing kicks in a training arena">
      <defs>
        <linearGradient id="ms-arena-bg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="306">
          <stop offset="0%" stopColor="#1A0E08" />
          <stop offset="100%" stopColor="#0D0603" />
        </linearGradient>
        <linearGradient id="ms-door-grad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="306">
          <stop offset="0%" stopColor="#4A2A16" />
          <stop offset="100%" stopColor="#2E1A0C" />
        </linearGradient>
        <radialGradient id="ms-arena-lamp-grad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFB547" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FFB547" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x="0" y="0" width="400" height="306" fill="url(#ms-arena-bg)" />

      {/* armoury doors */}
      <rect x="20" y="46" width="44" height="222" fill="url(#ms-door-grad)" stroke="#5A3A20" strokeWidth="1" />
      <rect x="68" y="46" width="44" height="222" fill="url(#ms-door-grad)" stroke="#5A3A20" strokeWidth="1" />
      <rect className="ms-door-seam" x="63" y="46" width="6" height="222" fill="#FFD37A" opacity="0.2" />

      {[
        [12, 228],
        [124, 228],
      ].map(([x, y], i) => (
        <g key={x} transform={`translate(${x}, ${y})`}>
          <circle className="ms-lamp" r="14" fill="url(#ms-arena-lamp-grad)" style={{ animationDelay: `${-i * 1.2}s` }} />
          <circle r="2.8" fill="#FFDCA8" />
        </g>
      ))}

      {/* dashed guide path through the four kick targets */}
      <path className="ms-guide-path" d={guideD} fill="none" stroke="rgba(255,181,71,0.35)" strokeWidth="1.5" strokeDasharray="4 6" />

      {/* pit floor */}
      <ellipse cx="200" cy="292" rx="250" ry="42" fill="#4A2610" />

      {/* standing figure */}
      <g stroke="#E8DCCB" strokeWidth="3" strokeLinecap="round" fill="none">
        <circle cx="140" cy="116" r="11" fill="#E8DCCB" stroke="none" />
        <line x1="140" y1="128" x2="140" y2="190" />
        <line x1="140" y1="140" x2="118" y2="164" />
        <line x1="140" y1="140" x2="162" y2="160" />
        {/* fixed standing leg */}
        <line x1="140" y1="190" x2="152" y2="270" />
      </g>

      <ellipse cx="142" cy="276" rx="26" ry="5" fill="#1A0C04" opacity="0.55" />

      {/* kicking leg — pivots at the hip (140,190), rest pose points straight down */}
      <g className="ms-kickleg" style={kickLegVars}>
        <line x1="140" y1="190" x2="140" y2="234" stroke="#E8DCCB" strokeWidth="3" strokeLinecap="round" />
        <line x1="140" y1="234" x2="140" y2="278" stroke="#E8DCCB" strokeWidth="3" strokeLinecap="round" />
      </g>

      {/* target balls + shock rings */}
      {balls.map((b, i) => (
        <g key={i} transform={`translate(${b.x}, ${b.y})`}>
          <circle r={22 - i * 0.4} fill={ballTone.ring} opacity="0.13" />
          <circle className={`ms-shock-ring ms-ball-${i + 1}`} r={19 - i * 0.4} fill="none" stroke={ballTone.ring} strokeWidth="1.5" />
          <circle className={`ms-ball ms-ball-${i + 1}`} r={13 - i * 0.4} fill={ballTone.fill} />
        </g>
      ))}

      {/* reward dropping on a rope after the fourth kick */}
      <g className="ms-reward">
        <g transform="translate(332, 96)">
          <line x1="0" y1="-64" x2="0" y2="0" stroke="#8A6A40" strokeWidth="1.5" />
          <rect x="-9" y="0" width="18" height="14" rx="2" fill="#FFB547" />
        </g>
      </g>
    </svg>
  );
}
