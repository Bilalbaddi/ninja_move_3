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
  | 'posture'
  | 'fishTapL1'
  | 'fishTapL2'
  | 'fishTapL3'
  | 'fishTapL4'
  | 'stepTargetL1'
  | 'stepTargetL2'
  | 'stepTargetL3'
  | 'snakeStrikeL1'
  | 'snakeStrikeL2'
  | 'snakeStrikeL3'
  | 'catStance'
  | 'peacockStance'
  | 'flamingoSunrise'
  | 'warriorKickL1'
  | 'warriorKickL2'
  | 'warriorKickL3'
  | 'horseSideBend'
  | 'elephantStance'
  | 'bodyWaveVertical'
  | 'waveSweepH'
  | 'waveSweepUD'
  | 'waveSweepCompass'
  | 'spinalCoil'
  | 'ankleRocker'
  | 'hipAbduction'
  | 'reachRise'
  | 'crossBodyReach';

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

/** Shared upright body used by the Fish Tap family. */
function fishTapBody(c: string, streaks: number, bothArms: boolean, blur: boolean): React.ReactNode {
  return (
    <>
      <circle className="skh" cx="46" cy="20" r="7" />
      <path className="sk" d="M46 27 V64" />
      <path className="sk" d="M46 40 L36 56" />
      <g className="an-tapArm" style={{ transformOrigin: '46px 40px' }}>
        <path className="sk" d="M46 40 L72 46" />
      </g>
      {bothArms && (
        <g className="an-tapArm d2" style={{ transformOrigin: '46px 40px' }}>
          <path className="sk" d="M46 40 L38 26" />
        </g>
      )}
      <path className="sk" d="M46 64 L40 100 M46 64 L52 100" />
      {blur && <ellipse cx="76" cy="47" rx="5" ry="3" fill={c} opacity=".3" />}
      <ellipse cx="82" cy="47" rx="6" ry="3.5" fill={c} />
      <path d="M88 47 L93 44 L93 50 Z" fill={c} />
      <g className="an-arc">
        {Array.from({ length: streaks }).map((_, i) => (
          <line
            key={i}
            x1={70 - i * 5}
            y1={47}
            x2={64 - i * 5}
            y2={47}
            stroke={c}
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity=".55"
          />
        ))}
      </g>
    </>
  );
}

/** Shared swaying stance used by the Chuvadukal footwork family. */
function stepTargetBody(c: string, discCount: number, trapCount: number, ringClass: string, footLift: boolean): React.ReactNode {
  const xs = [38, 50, 62, 74].slice(0, discCount);
  return (
    <>
      <g className="an-sway" style={{ transformOrigin: '50px 100px' }}>
        <circle className="skh" cx="50" cy="20" r="7" />
        <path className="sk" d="M50 27 V64" />
        <path className="sk" d="M50 40 L34 50 M50 40 L66 50" />
        {footLift ? (
          <>
            <path className="sk" d="M50 64 L47 100" />
            <g className="an-raise" style={{ transformOrigin: '50px 64px' }}>
              <path className="sk" d="M50 64 L58 78 L54 96" />
            </g>
          </>
        ) : (
          <path className="sk" d="M50 64 L44 100 M50 64 L56 100" />
        )}
      </g>
      {xs.map((x, i) => {
        const isTrap = i >= discCount - trapCount;
        if (isTrap) {
          return (
            <g key={i} opacity=".55">
              <circle cx={x} cy="106" r="4" fill="none" stroke={c} strokeWidth="1.2" strokeDasharray="2 2" />
              <path d={`M${x - 2} 104 L${x + 2} 108 M${x - 2} 108 L${x + 2} 104`} stroke={c} strokeWidth="1.2" />
            </g>
          );
        }
        return <circle key={i} cx={x} cy="106" r="3.5" fill={c} opacity={i === 0 ? '.9' : '.4'} />;
      })}
      <g className={ringClass} style={{ transformOrigin: `${xs[0]}px 106px` }}>
        <circle cx={xs[0]} cy="106" r="6" fill="none" stroke={c} strokeWidth="1.5" strokeDasharray="2 3" />
      </g>
    </>
  );
}

/** Shared low coil stance used by the Snake Strike family. */
function snakeStrikeBody(c: string, targets: Array<{ x: number; y: number }>, strikeClass: string, whip: boolean): React.ReactNode {
  return (
    <>
      <circle className="skh" cx="50" cy="34" r="6" />
      <path className="sk" d="M50 40 V58" />
      <path className="sk" d="M50 58 L36 70 L40 100 M50 58 L64 70 L60 100" />
      <path className="sk" d="M50 46 L40 40" />
      <g className={strikeClass} style={{ transformOrigin: '50px 46px' }}>
        <path className="sk" d="M50 46 L76 40" />
        {whip && (
          <path
            d="M64 42 Q72 46 76 40"
            fill="none"
            stroke={c}
            strokeWidth="1.5"
            strokeDasharray="2 3"
            strokeLinecap="round"
            className="an-arc"
          />
        )}
      </g>
      {targets.map((t, i) => (
        <circle key={i} className="an-dot" cx={t.x} cy={t.y} r="3.5" fill={c} />
      ))}
    </>
  );
}

/** Shared standing figure with a rotating kick/abduction leg (Warrior Kick + Hip Opener). */
function legSwingBody(
  c: string,
  swingDeg: string,
  legPath: string,
  origin: string,
  orbs: Array<{ x: number; y: number; opacity: number; delay?: string }>,
  arc?: string,
): React.ReactNode {
  return (
    <>
      <circle className="skh" cx="50" cy="22" r="7" />
      <path className="sk" d="M50 29 V62" />
      <path className="sk" d="M50 40 L38 50 M50 40 L62 50" />
      <path className="sk" d="M50 62 L46 100" />
      <g
        className="an-legSwing"
        style={{ transformOrigin: origin, '--swing-deg': swingDeg } as React.CSSProperties}
      >
        <path className="sk" d={legPath} />
      </g>
      {arc && (
        <path d={arc} fill="none" stroke={c} strokeWidth="1.5" strokeDasharray="2 3" strokeLinecap="round" className="an-arc" />
      )}
      {orbs.map((o, i) => (
        <circle key={i} className={o.delay ? `an-dot ${o.delay}` : 'an-dot'} cx={o.x} cy={o.y} r="3.5" fill={c} opacity={o.opacity} />
      ))}
    </>
  );
}

/** Shared standing figure with hands sweeping through a column/row of zone dots (wave-sweep family). */
function waveBody(
  c: string,
  axis: 'v' | 'h',
  dots: Array<{ x: number; y: number; opacity: number }>,
  extra?: 'arrows' | 'compass',
): React.ReactNode {
  const handClass = axis === 'v' ? 'an-waveV' : 'an-waveH';
  return (
    <>
      <circle className="skh" cx="44" cy="20" r="7" />
      <path className="sk" d="M44 27 V64" />
      <path className="sk" d="M44 40 L34 50" />
      <path className="sk" d="M44 64 L38 100 M44 64 L50 100" />
      <g className={handClass} style={{ transformOrigin: '44px 40px' }}>
        <path className="sk" d="M44 40 L60 46" />
      </g>
      {dots.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r="3" fill={c} opacity={d.opacity} />
      ))}
      {extra === 'arrows' && (
        <>
          <path d="M70 24 L70 16 M66 20 L70 16 L74 20" fill="none" stroke={c} strokeWidth="1.6" strokeLinecap="round" className="an-blink" />
          <path d="M70 96 L70 104 M66 100 L70 104 L74 100" fill="none" stroke={c} strokeWidth="1.6" strokeLinecap="round" className="an-blink d2" />
        </>
      )}
      {extra === 'compass' && (
        <>
          <circle cx="78" cy="60" r="12" fill="none" stroke={c} strokeWidth="1" strokeDasharray="2 3" opacity=".5" />
          <path d="M78 52 L78 48 M75 51 L78 48 L81 51" fill="none" stroke={c} strokeWidth="1.4" strokeLinecap="round" className="an-blink" />
          <path d="M78 68 L78 72 M75 69 L78 72 L81 69" fill="none" stroke={c} strokeWidth="1.4" strokeLinecap="round" className="an-blink" />
          <path d="M70 60 L66 60 M69 57 L66 60 L69 63" fill="none" stroke={c} strokeWidth="1.4" strokeLinecap="round" className="an-blink d2" />
          <path d="M86 60 L90 60 M87 57 L90 60 L87 63" fill="none" stroke={c} strokeWidth="1.4" strokeLinecap="round" className="an-blink d2" />
        </>
      )}
    </>
  );
}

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
  fishTapL1: (c) => fishTapBody(c, 1, false, false),
  fishTapL2: (c) => fishTapBody(c, 2, false, false),
  fishTapL3: (c) => fishTapBody(c, 3, true, false),
  fishTapL4: (c) => fishTapBody(c, 4, true, true),
  stepTargetL1: (c) => stepTargetBody(c, 2, 0, 'an-ringShrink', false),
  stepTargetL2: (c) => stepTargetBody(c, 3, 1, 'an-ringShrinkL2', false),
  stepTargetL3: (c) => stepTargetBody(c, 4, 2, 'an-ringShrinkL3', true),
  snakeStrikeL1: (c) =>
    snakeStrikeBody(c, [{ x: 78, y: 40 }], 'an-strike', false),
  snakeStrikeL2: (c) =>
    snakeStrikeBody(
      c,
      [
        { x: 78, y: 36 },
        { x: 74, y: 54 },
      ],
      'an-strikeL2',
      false,
    ),
  snakeStrikeL3: (c) =>
    snakeStrikeBody(
      c,
      [
        { x: 80, y: 30 },
        { x: 78, y: 46 },
        { x: 70, y: 60 },
      ],
      'an-strikeL3',
      true,
    ),
  catStance: (c) => (
    <>
      <circle className="skh" cx="50" cy="20" r="7" />
      <path className="sk" d="M50 27 V64" />
      <path className="sk" d="M50 40 L36 52 M50 40 L64 52" />
      <path className="sk" d="M50 64 L54 100" />
      <g className="an-footTap" style={{ transformOrigin: '50px 64px' }}>
        <path className="sk" d="M50 64 L38 82 L34 98" />
      </g>
      <circle className="an-dot" cx="34" cy="102" r="4" fill={c} />
      <path className="gnd" d="M22 104 H70" />
    </>
  ),
  peacockStance: (c) => (
    <>
      <g className="an-sway" style={{ transformOrigin: '50px 100px' }}>
        <circle className="skh" cx="50" cy="20" r="7" />
        <path className="sk" d="M50 27 V64" />
        <path className="sk" d="M28 38 L50 40 L72 38" />
        <path className="sk" d="M50 64 L47 100" />
        <g className="an-raise" style={{ transformOrigin: '50px 64px' }}>
          <path className="sk" d="M50 64 L60 76 L56 92" />
        </g>
      </g>
      <circle className="an-blink" cx="18" cy="38" r="3" fill={c} />
      <circle className="an-blink d2" cx="82" cy="38" r="3" fill={c} />
      <circle className="an-blink d3" cx="50" cy="14" r="3" fill={c} />
      <path className="gnd" d="M34 104 H62" />
    </>
  ),
  flamingoSunrise: (c) => (
    <>
      <g className="an-ray">
        <path d="M38 10 L34 4 M50 8 V1 M62 10 L66 4" stroke={c} strokeWidth="2" strokeLinecap="round" fill="none" />
      </g>
      <g className="an-sway" style={{ transformOrigin: '50px 100px' }}>
        <circle className="skh" cx="50" cy="20" r="7" />
        <path className="sk" d="M50 27 V64" />
        <g className="an-armL" style={{ transformOrigin: '50px 40px' }}>
          <path className="sk" d="M50 40 L33 25" />
        </g>
        <g className="an-armR" style={{ transformOrigin: '50px 40px' }}>
          <path className="sk" d="M50 40 L67 25" />
        </g>
        <path className="sk" d="M50 64 L47 100" />
        <g className="an-raise" style={{ transformOrigin: '50px 64px' }}>
          <path className="sk" d="M50 64 L60 76 L56 92" />
        </g>
      </g>
      <circle className="an-blink" cx="16" cy="20" r="3" fill={c} />
      <circle className="an-blink d2" cx="84" cy="20" r="3" fill={c} />
    </>
  ),
  warriorKickL1: (c) =>
    legSwingBody(c, '-35deg', 'M50 62 L66 78 L74 70', '50px 62px', [{ x: 74, y: 62, opacity: 0.7 }]),
  warriorKickL2: (c) =>
    legSwingBody(c, '-60deg', 'M50 62 L66 78 L74 70', '50px 62px', [
      { x: 74, y: 62, opacity: 0.55 },
      { x: 70, y: 46, opacity: 0.85, delay: 'd2' },
    ]),
  warriorKickL3: (c) =>
    legSwingBody(c, '-95deg', 'M50 62 L66 78 L74 70', '50px 62px', [
      { x: 74, y: 62, opacity: 0.35 },
      { x: 70, y: 46, opacity: 0.55, delay: 'd2' },
      { x: 62, y: 32, opacity: 0.75, delay: 'd3' },
      { x: 50, y: 20, opacity: 0.95, delay: 'd2' },
    ]),
  horseSideBend: (c) => (
    <>
      <path className="sk" d="M50 82 L34 88 L36 100 M50 82 L66 88 L64 100" />
      <path className="gnd" d="M26 104 H74" />
      <g className="an-bend" style={{ transformOrigin: '50px 50px' }}>
        <circle className="skh" cx="50" cy="24" r="7" />
        <path className="sk" d="M50 31 V82" />
        <path className="sk" d="M50 44 L64 50" />
        <path className="sk" d="M50 44 L38 62" />
      </g>
      <circle className="an-dot" cx="36" cy="66" r="3.5" fill={c} />
    </>
  ),
  elephantStance: (c) => (
    <>
      <g className="an-squat" style={{ transformOrigin: '50px 100px' }}>
        <circle className="skh" cx="50" cy="24" r="7" />
        <path className="sk" d="M50 31 V60" />
        <path className="sk" d="M50 42 L36 48 M50 42 L64 48" />
        <path className="sk" d="M50 60 L32 74 L34 98 M50 60 L68 74 L66 98" />
      </g>
      <circle className="an-dot" cx="24" cy="80" r="3" fill={c} />
      <circle className="an-dot d2" cx="50" cy="86" r="3" fill={c} />
      <circle className="an-dot d3" cx="76" cy="80" r="3" fill={c} />
      <path className="gnd" d="M18 104 H82" />
    </>
  ),
  bodyWaveVertical: (c) =>
    waveBody(c, 'v', [
      { x: 78, y: 24, opacity: 0.25 },
      { x: 78, y: 40, opacity: 0.45 },
      { x: 78, y: 56, opacity: 0.65 },
      { x: 78, y: 72, opacity: 0.85 },
      { x: 78, y: 88, opacity: 1 },
    ]),
  waveSweepH: (c) =>
    waveBody(c, 'h', [
      { x: 14, y: 60, opacity: 0.25 },
      { x: 30, y: 60, opacity: 0.45 },
      { x: 46, y: 60, opacity: 0.65 },
      { x: 62, y: 60, opacity: 0.85 },
      { x: 78, y: 60, opacity: 1 },
    ]),
  waveSweepUD: (c) =>
    waveBody(
      c,
      'v',
      [
        { x: 78, y: 24, opacity: 0.25 },
        { x: 78, y: 40, opacity: 0.45 },
        { x: 78, y: 56, opacity: 0.65 },
        { x: 78, y: 72, opacity: 0.85 },
        { x: 78, y: 88, opacity: 1 },
      ],
      'arrows',
    ),
  waveSweepCompass: (c) => waveBody(c, 'h', [], 'compass'),
  spinalCoil: (c) => (
    <>
      <path className="sk" d="M50 64 L46 100 M50 64 L54 100" />
      <path className="gnd" d="M34 104 H66" />
      <g className="an-sway2" style={{ transformOrigin: '50px 64px' }}>
        <circle className="skh" cx="50" cy="20" r="7" />
        <path className="sk" d="M50 27 V64" />
        <path className="sk" d="M50 40 L68 48" />
        <path className="sk" d="M50 40 L36 46" />
      </g>
      <circle className="an-blink" cx="76" cy="48" r="3.5" fill={c} />
      <circle className="an-blink d2" cx="24" cy="46" r="3.5" fill={c} />
    </>
  ),
  ankleRocker: (c) => (
    <>
      <path className="gnd" d="M34 104 H66" />
      <g className="an-rock" style={{ transformOrigin: '50px 104px' }}>
        <circle className="skh" cx="50" cy="24" r="7" />
        <path className="sk" d="M50 31 V64" />
        <path className="sk" d="M50 42 L38 52 M50 42 L62 52" />
        <path className="sk" d="M50 64 L46 96 L38 100 M50 64 L54 96" />
      </g>
      <circle className="an-dot" cx="38" cy="100" r="2.5" fill={c} />
    </>
  ),
  hipAbduction: (c) =>
    legSwingBody(c, '-30deg', 'M50 62 L64 74 L70 96', '50px 62px', [{ x: 74, y: 84, opacity: 0.8 }], 'M50 76 Q64 80 70 96'),
  reachRise: (c) => (
    <>
      <circle className="an-dot" cx="24" cy="98" r="3" fill={c} />
      <circle className="an-dot d2" cx="76" cy="18" r="3" fill={c} />
      <g className="an-hinge" style={{ transformOrigin: '50px 64px' }}>
        <path className="sk" d="M50 64 V36" />
        <circle className="skh" cx="50" cy="29" r="7" />
        <g className="an-raise" style={{ transformOrigin: '50px 44px' }}>
          <path className="sk" d="M50 44 L62 30 M50 44 L38 30" />
        </g>
      </g>
      <path className="sk" d="M50 64 L46 100 M50 64 L54 100" />
      <path className="gnd" d="M36 104 H64" />
    </>
  ),
  crossBodyReach: (c) => (
    <>
      <circle className="skh" cx="50" cy="20" r="7" />
      <path className="sk" d="M50 27 V64" />
      <path className="sk" d="M50 40 L62 54" />
      <g className="an-armR" style={{ transformOrigin: '50px 40px' }}>
        <path className="sk" d="M50 40 L28 34" />
      </g>
      <path
        d="M50 30 Q34 26 26 34"
        fill="none"
        stroke={c}
        strokeWidth="1.5"
        strokeDasharray="2 3"
        strokeLinecap="round"
        className="an-arc"
      />
      <path className="sk" d="M50 64 L44 100 M50 64 L56 100" />
      <circle className="an-blink" cx="22" cy="34" r="3.5" fill={c} />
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
