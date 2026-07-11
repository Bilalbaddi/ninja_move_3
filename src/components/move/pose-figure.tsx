import React from 'react';

/**
 * PoseFigure — animated capsule-person micro figures for game cards.
 *
 * Port of the prototype's `POSES`/`figureSVG` (kriya-prototype.html). Each
 * motion variant is a distinct pose with its own keyframe animation; the
 * animations (`an-*` classes) live in src/styles/redesign/move.css and only
 * play inside a `.figure-wrap.playing` (hover) context on the Move grid, or
 * loop subtly on mini cards.
 */

export type PoseMotion =
  | 'oneLeg'
  | 'twinLeg'
  | 'blindfold'
  | 'catch'
  | 'tap'
  | 'crossTap'
  | 'neck'
  | 'shoulder'
  | 'hinge'
  | 'hip'
  | 'reach'
  | 'posture';

export type GameCategory = 'balance' | 'reflex' | 'rom' | 'mobility' | 'posture';

export interface CategoryMeta {
  color: string;
  soft: string;
}

/** Category accent colors — exact prototype CAT_META values. */
export const CATEGORY_META: Record<GameCategory, CategoryMeta> = {
  balance: { color: '#14b8a6', soft: 'rgba(20,184,166,0.55)' },
  reflex: { color: '#f59e0b', soft: 'rgba(245,158,11,0.55)' },
  rom: { color: '#3b82f6', soft: 'rgba(59,130,246,0.55)' },
  mobility: { color: '#a855f7', soft: 'rgba(168,85,247,0.55)' },
  posture: { color: '#fb7185', soft: 'rgba(251,113,133,0.55)' },
};

/** Difficulty pill styling — exact prototype LEVEL values. */
export const LEVEL_META: Record<1 | 2 | 3, { label: string; bg: string; fg: string; bd: string }> = {
  1: { label: 'BEGINNER', bg: 'rgba(34,197,94,0.14)', fg: '#4ade80', bd: 'rgba(34,197,94,0.25)' },
  2: { label: 'INTERMEDIATE', bg: 'rgba(245,158,11,0.14)', fg: '#fbbf24', bd: 'rgba(245,158,11,0.25)' },
  3: { label: 'ADVANCED', bg: 'rgba(239,68,68,0.14)', fg: '#f87171', bd: 'rgba(239,68,68,0.25)' },
};

type PoseRenderer = (c: string) => React.ReactNode;

const POSES: Record<PoseMotion, PoseRenderer> = {
  oneLeg: (c) => (
    <>
      <g className="an-sway" style={{ transformOrigin: '50px 100px' }}>
        <circle className="skh" cx="50" cy="20" r="7" />
        <path className="sk" d="M50 27 V64" />
        <path className="sk" d="M50 40 L32 50 M50 40 L68 50" />
        <path className="sk" d="M50 64 L47 100" />
        <g className="an-raise" style={{ transformOrigin: '50px 64px' }}>
          <path className="sk" d="M50 64 L64 74 L60 88" />
        </g>
        <circle className="an-dot" cx="50" cy="52" r="3.5" fill={c} />
      </g>
      <path className="gnd" d="M34 104 H62" />
    </>
  ),
  twinLeg: (c) => (
    <>
      <g className="an-swayslow" style={{ transformOrigin: '50px 100px' }}>
        <circle className="skh" cx="50" cy="20" r="7" />
        <path className="sk" d="M50 27 V64" />
        <path className="sk" d="M28 42 L50 40 L72 42" />
        <path className="sk" d="M50 64 L46 100 M50 64 L54 100" />
      </g>
      <circle className="an-blink" cx="28" cy="42" r="3" fill={c} />
      <circle className="an-blink d2" cx="72" cy="42" r="3" fill={c} />
      <path className="gnd" d="M34 104 H66" />
    </>
  ),
  blindfold: (c) => (
    <>
      <g className="an-sway2" style={{ transformOrigin: '50px 100px' }}>
        <circle className="skh" cx="50" cy="20" r="7" />
        <rect x="41" y="17" width="18" height="5" rx="2.5" fill={c} />
        <path className="sk" d="M50 27 V64" />
        <path className="sk" d="M50 40 L32 50 M50 40 L68 50" />
        <path className="sk" d="M50 64 L47 100" />
        <g className="an-raise" style={{ transformOrigin: '50px 64px' }}>
          <path className="sk" d="M50 64 L64 74 L60 88" />
        </g>
      </g>
      <circle className="an-blink" cx="26" cy="22" r="2.2" fill={c} />
      <circle className="an-blink d2" cx="74" cy="28" r="2.2" fill={c} />
      <path className="gnd" d="M34 104 H62" />
    </>
  ),
  catch: (c) => (
    <>
      <circle className="skh" cx="50" cy="26" r="7" />
      <path className="sk" d="M50 33 V64" />
      <path className="sk" d="M50 44 L34 28 M50 44 L66 28" />
      <path className="sk" d="M50 64 L44 100 M50 64 L56 100" />
      <circle className="an-ball" cx="50" cy="16" r="5" fill={c} />
    </>
  ),
  tap: (c) => (
    <>
      <circle className="skh" cx="46" cy="20" r="7" />
      <path className="sk" d="M46 27 V64" />
      <path className="sk" d="M46 40 L36 56" />
      <g className="an-tapArm" style={{ transformOrigin: '46px 40px' }}>
        <path className="sk" d="M46 40 L72 46" />
      </g>
      <path className="sk" d="M46 64 L40 100 M46 64 L52 100" />
      <circle className="an-blink" cx="82" cy="47" r="4.5" fill={c} />
      <circle className="an-blink d2" cx="80" cy="28" r="3" fill={c} opacity=".7" />
    </>
  ),
  crossTap: (c) => (
    <>
      <circle className="skh" cx="52" cy="20" r="7" />
      <path className="sk" d="M52 27 V64" />
      <path className="sk" d="M52 40 L64 56" />
      <g className="an-tapArm" style={{ transformOrigin: '52px 40px' }}>
        <path className="sk" d="M52 40 L26 52" />
      </g>
      <path className="sk" d="M52 64 L46 100 M52 64 L58 100" />
      <circle className="an-blink" cx="18" cy="52" r="4" fill={c} />
      <circle className="an-blink d2" cx="82" cy="40" r="4" fill={c} />
    </>
  ),
  neck: (c) => (
    <>
      <path
        className="an-arc"
        d="M32 12 A 24 24 0 0 1 68 12"
        fill="none"
        stroke={c}
        strokeWidth="2"
        strokeDasharray="3 4"
        strokeLinecap="round"
      />
      <g className="an-head" style={{ transformOrigin: '50px 30px' }}>
        <circle className="skh" cx="50" cy="21" r="7" />
        <circle cx="54" cy="20" r="1.4" fill="#cbd5e1" />
      </g>
      <path className="sk" d="M50 28 V64" />
      <path className="sk" d="M50 40 L36 54 M50 40 L64 54" />
      <path className="sk" d="M50 64 L44 100 M50 64 L56 100" />
    </>
  ),
  shoulder: (c) => (
    <>
      <g className="an-ray">
        <path
          d="M38 10 L34 4 M50 8 V1 M62 10 L66 4"
          stroke={c}
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />
      </g>
      <circle className="skh" cx="50" cy="22" r="7" />
      <path className="sk" d="M50 29 V64" />
      <g className="an-armL" style={{ transformOrigin: '50px 42px' }}>
        <path className="sk" d="M50 42 L33 27" />
      </g>
      <g className="an-armR" style={{ transformOrigin: '50px 42px' }}>
        <path className="sk" d="M50 42 L67 27" />
      </g>
      <path className="sk" d="M50 64 L44 100 M50 64 L56 100" />
    </>
  ),
  hinge: (c) => (
    <>
      <path
        className="an-arc"
        d="M52 14 A 46 46 0 0 1 90 58"
        fill="none"
        stroke={c}
        strokeWidth="2"
        strokeDasharray="3 4"
        strokeLinecap="round"
      />
      <g className="an-hinge" style={{ transformOrigin: '50px 64px' }}>
        <path className="sk" d="M50 64 V36" />
        <circle className="skh" cx="50" cy="29" r="7" />
        <path className="sk" d="M50 44 L60 54" />
      </g>
      <path className="sk" d="M50 64 L46 100 M50 64 L54 100" />
      <path className="gnd" d="M36 104 H64" />
    </>
  ),
  hip: (c) => (
    <>
      <path
        className="an-arc"
        d="M24 64 V94 M76 64 V94"
        fill="none"
        stroke={c}
        strokeWidth="2.5"
        strokeDasharray="3 4"
        strokeLinecap="round"
      />
      <g className="an-squat" style={{ transformOrigin: '50px 100px' }}>
        <circle className="skh" cx="50" cy="26" r="7" />
        <path className="sk" d="M50 33 V62" />
        <path className="sk" d="M50 44 L66 50" />
        <path className="sk" d="M50 62 L38 76 L40 98 M50 62 L62 76 L60 98" />
      </g>
      <path className="gnd" d="M32 104 H68" />
    </>
  ),
  reach: (c) => (
    <>
      <path
        className="an-arc"
        d="M22 26 A 36 36 0 0 1 78 26"
        fill="none"
        stroke={c}
        strokeWidth="2"
        strokeDasharray="3 4"
        strokeLinecap="round"
      />
      <g className="an-bend" style={{ transformOrigin: '50px 64px' }}>
        <circle className="skh" cx="50" cy="26" r="7" />
        <path className="sk" d="M50 33 V64" />
        <path className="sk" d="M50 44 L60 18" />
        <path className="sk" d="M50 44 L40 58" />
      </g>
      <path className="sk" d="M50 64 L44 100 M50 64 L56 100" />
    </>
  ),
  posture: (c) => (
    <>
      <g className="an-breathe" style={{ transformOrigin: '44px 64px' }}>
        <circle className="skh" cx="44" cy="20" r="7" />
        <path className="sk" d="M44 27 V64" />
        <path className="sk" d="M44 40 L36 58 M44 40 L52 58" />
        <path className="sk" d="M44 64 L40 100 M44 64 L48 100" />
      </g>
      <g className="an-plumb" style={{ transformOrigin: '72px 10px' }}>
        <path d="M72 10 V90" fill="none" stroke={c} strokeWidth="2" strokeDasharray="3 4" strokeLinecap="round" />
        <circle cx="72" cy="94" r="3.5" fill={c} />
      </g>
      <path className="gnd" d="M30 104 H80" />
    </>
  ),
};

export interface PoseFigureProps {
  motion: PoseMotion;
  category: GameCategory;
}

/** Render one animated pose figure (100×120 viewBox, prototype-exact). */
export function PoseFigure({ motion, category }: PoseFigureProps) {
  const meta = CATEGORY_META[category] ?? CATEGORY_META.rom;
  const draw = POSES[motion] ?? POSES.posture;
  return (
    <svg viewBox="0 0 100 120" width="100%" height="100%" className={`fig2 fig-${motion}`} aria-hidden="true">
      {draw(meta.color)}
    </svg>
  );
}
