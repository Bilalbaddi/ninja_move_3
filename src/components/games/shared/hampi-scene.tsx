'use client';

/**
 * hampi-scene.tsx — Hampi painted round the standing player, for every
 * Boulders of Hampi level: the river bank at sunrise (Level 1), the boulder
 * field in the morning (Level 2). Above the video, below the canvas; not
 * mirrored; never interactive.
 *
 * Layers, bottom up:
 *   grade     the first light laid over the camera picture (rose at dawn,
 *             turning to gold as the sun climbs), so the player stands in the
 *             same sunrise as the river
 *   haze      the morning haze off the Tungabhadra veils the room, clearing
 *             round the player like a pool of light, so the person is always
 *             seen sharply and the room behind melts into the river bank
 *   backdrop  the sky, the boulder hills, the gopuram, palms, the river, the
 *             granite stacks, the two flat rocks at the feet, and all that
 *             moves (the sun, birds, a coracle, langurs)
 *   rocks     the gold of a still landing on its rock, and the splash of a
 *             slide (the call of a lit rock and the hold ring are drawn on
 *             the canvas above, which follows the real foot)
 *   rays      the sun's rays through the haze, stronger as it climbs
 *   ending    the sun up; after a clean level, marigold petals
 *   caption   the story card at the start and the end, cut in granite
 */
import React from 'react';
import type { HampiScreenRig } from '@/lib/hampi/hampi-rig';
import type { RockState } from '@/lib/hampi/hampi-hud';
import type { HampiCaption } from '@/lib/hampi/hampi-round';
import { riverGeo, sunAt, type RiverGeo, type RockPlaces } from '@/lib/hampi/hampi-paint';
import { fieldGeo, type FieldGeo } from '@/lib/hampi/hampi-field-paint';
import { ROCK_LOOK, ROCK_TOP, type HampiLookKey } from '@/lib/hampi/hampi-fx';
import { CREAM, CREAM_DIM, GOLD, GOLD_LIGHT, STONE, STONE_DEEP, hampiRgba } from '@/lib/hampi/hampi-palette';
import { HampiBackdrop } from './hampi-backdrop';
import { HampiFieldBackdrop } from './hampi-field-backdrop';
import { HAMPI_DISPLAY, HAMPI_KANNADA } from './hampi-fonts';

export interface HampiSceneProps {
  /** Which painted Hampi: the river bank (Level 1) or the boulder field (Level 2). Default the river bank. */
  look?: HampiLookKey;
  /** The bank fitted to the player, in screen px; null before the camera check has measured them. */
  rig: HampiScreenRig | null;
  /** The level's gap between the rocks, LL (sizes the clear region round the player). */
  gapLL: number;
  /** The two rocks' centres on the screen, px; null before the first is placed. */
  rocks: RockPlaces | null;
  rockA: RockState;
  rockB: RockState;
  /** 0..1: still landings over the level's total. */
  progress: number;
  slideKey: number;
  goldKey: number;
  caption: HampiCaption | null;
  ending: boolean;
  allClean: boolean;
  /** Tracking is held: the bank steps back a little. */
  held: boolean;
}

const SCENE_CSS = `
@keyframes hp-cap-in { from { opacity: 0; transform: translate(-50%, 10px) scale(0.97); } to { opacity: 1; transform: translate(-50%, 0) scale(1); } }
@keyframes hp-petal { 0% { transform: translate(0, -10vh) rotate(0deg); opacity: 0; } 10% { opacity: 1; } 100% { transform: translate(var(--px), 105vh) rotate(var(--pr)); opacity: 0.9; } }
@keyframes hp-sun { from { opacity: 0; } to { opacity: 1; } }
@keyframes hp-gold-in { 0% { opacity: 0; transform: translate(-50%, -50%) scale(0.7); } 40% { opacity: 1; transform: translate(-50%, -50%) scale(1.08); } 100% { opacity: 1; transform: translate(-50%, -50%) scale(1); } }
@keyframes hp-sheen { 0%, 100% { opacity: 0.75; } 50% { opacity: 1; } }
@keyframes hp-splash { 0% { opacity: 0; transform: translate(-50%, -100%) scale(0.4, 0.2); } 18% { opacity: 1; transform: translate(-50%, -100%) scale(1, 1); } 100% { opacity: 0; transform: translate(-50%, -100%) scale(1.25, 0.6); } }
@keyframes hp-ray { 0%, 100% { opacity: var(--o); } 50% { opacity: calc(var(--o) * 0.55); } }
/* The story card sits low, over the water: never over the player's face. */
.hp-cap { position: absolute; left: 50%; bottom: calc(18px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); width: min(580px, calc(100vw - 28px));
  z-index: 15; pointer-events: none; animation: hp-cap-in 700ms cubic-bezier(.2,.8,.2,1) 1 both; }
.hp-petal { position: absolute; top: 0; width: 12px; height: 9px; border-radius: 60% 40% 60% 40%; pointer-events: none; animation: hp-petal linear infinite; }
.hp-sunwash { animation: hp-sun 4s ease-out 1 both; }
.hp-gold { position: absolute; pointer-events: none; animation: hp-gold-in 900ms cubic-bezier(.2,.8,.2,1) 1 both; }
.hp-sheen { animation: hp-sheen 2.6s ease-in-out infinite; }
.hp-splash { position: absolute; pointer-events: none; animation: hp-splash 1.1s ease-out 1 both; }
.hp-ray { position: absolute; pointer-events: none; transform-origin: 0 0; animation: hp-ray ease-in-out infinite; mix-blend-mode: screen; }
@keyframes hp-scree { 0% { transform: translate(0, 0) rotate(0deg); opacity: 0; } 8% { opacity: 1; } 100% { transform: translate(var(--sx), var(--sy)) rotate(var(--sr)); opacity: 0; } }
@keyframes hp-dust { 0% { opacity: 0; transform: translate(-50%, -50%) scale(0.4); } 20% { opacity: 0.85; } 100% { opacity: 0; transform: translate(-50%, -50%) scale(1.5); } }
.hp-scree { position: absolute; pointer-events: none; animation: hp-scree cubic-bezier(.5,0,.9,.6) 1 both; }
.hp-dust { position: absolute; pointer-events: none; border-radius: 50%; animation: hp-dust 1.4s ease-out 1 both; }
@media (max-aspect-ratio: 1/1) {
  .hp-cap { bottom: calc(12px + env(safe-area-inset-bottom, 0px)); }
  .hp-cap-line { font-size: 21px !important; }
  .hp-cap-sub { font-size: 12.5px !important; }
}
@media (prefers-reduced-motion: reduce) { .hp-cap, .hp-petal, .hp-sunwash, .hp-gold, .hp-sheen, .hp-splash, .hp-ray, .hp-scree, .hp-dust { animation: none; } .hp-petal, .hp-splash, .hp-scree, .hp-dust { display: none; } }
`;

/** A corner of the tablet: a small carved lotus, in gold. */
function Lotus({ style }: { style: React.CSSProperties }) {
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden="true" style={{ position: 'absolute', ...style }}>
      <g fill="none" stroke={GOLD} strokeWidth={1.1}>
        <path d="M12 20 C 8 16, 8 10, 12 5 C 16 10, 16 16, 12 20 Z" />
        <path d="M12 20 C 7 19, 3 15, 3 10 C 7 11, 10 14, 12 20 Z" />
        <path d="M12 20 C 17 19, 21 15, 21 10 C 17 11, 14 14, 12 20 Z" />
      </g>
      <circle cx={12} cy={21.5} r={1.2} fill={GOLD} />
    </svg>
  );
}

/** The Kannada line cut under each story card: the place. */
const PLACE_KANNADA: Record<HampiLookKey, string> = {
  riverbank: 'ಹಂಪಿ · ತುಂಗಭದ್ರಾ ತೀರ',
  boulderfield: 'ಹಂಪಿ · ಬಂಡೆಗಳ ಬಯಲು',
};

/** The story card: a granite tablet, its inscription cut and gilded, as on Hampi's temple walls. */
function CaptionCard({ caption, look }: { caption: HampiCaption; look: HampiLookKey }) {
  return (
    <div className="hp-cap" data-testid="hampi-caption">
      <div style={{
        position: 'relative', borderRadius: 14, padding: '17px 26px 14px',
        background: `radial-gradient(130% 120% at 20% 0%, rgba(255, 220, 190, 0.14), rgba(255, 220, 190, 0) 55%), linear-gradient(172deg, ${STONE} 0%, ${STONE_DEEP} 100%)`,
        boxShadow: `0 0 0 1.5px ${GOLD}, inset 0 0 0 5px ${STONE_DEEP}, inset 0 0 0 6px ${hampiRgba(GOLD, 0.55)}, inset 0 1px 0 7px rgba(255, 230, 200, 0.05), 0 18px 44px rgba(20, 8, 4, 0.55)`,
        textAlign: 'center',
      }}>
        <Lotus style={{ left: 9, top: 9, transform: 'rotate(135deg)' }} />
        <Lotus style={{ right: 9, top: 9, transform: 'rotate(-135deg)' }} />
        <Lotus style={{ left: 9, bottom: 9, transform: 'rotate(45deg)' }} />
        <Lotus style={{ right: 9, bottom: 9, transform: 'rotate(-45deg)' }} />
        {caption.eyebrow ? (
          <p style={{ fontFamily: 'var(--font-inter), Inter, system-ui, sans-serif', fontSize: 10, fontWeight: 800, letterSpacing: '0.32em', color: GOLD, lineHeight: 1 }}>
            {caption.eyebrow.toUpperCase()}
          </p>
        ) : null}
        <p className="hp-cap-line" style={{ fontFamily: `${HAMPI_DISPLAY}, Georgia, serif`, fontSize: 25, fontWeight: 600, color: CREAM, lineHeight: 1.18, marginTop: 9, letterSpacing: '0.01em', textWrap: 'balance', textShadow: '0 1px 0 rgba(0, 0, 0, 0.5)' }}>
          {caption.line}
        </p>
        {caption.sub ? (
          <p className="hp-cap-sub" style={{ fontFamily: 'var(--font-inter), Inter, system-ui, sans-serif', fontSize: 13.5, color: CREAM_DIM, marginTop: 8, lineHeight: 1.45, textWrap: 'balance' }}>
            {caption.sub}
          </p>
        ) : null}
        <p aria-hidden="true" style={{ fontFamily: `${HAMPI_KANNADA}, serif`, fontSize: 15, color: GOLD_LIGHT, marginTop: 7, lineHeight: 1.5, opacity: 0.9 }}>
          {PLACE_KANNADA[look]}
        </p>
      </div>
    </div>
  );
}

/** Marigold petals falling at the end of a clean level, as at the temple. */
function Petals({ many }: { many: boolean }) {
  const petals = React.useMemo(() => Array.from({ length: many ? 26 : 10 }, (_, i) => {
    const r = (n: number) => {
      const s = Math.sin((i + 1) * 91.7 + n * 13.1) * 43758.5453;
      return s - Math.floor(s);
    };
    return {
      left: `${r(1) * 100}%`, dur: 7 + r(2) * 6, delay: -r(3) * 10, px: `${(r(4) - 0.5) * 30}vw`, pr: `${(r(5) - 0.5) * 720}deg`,
      color: r(6) < 0.55 ? '#F59A1E' : r(6) < 0.85 ? '#FFC23A' : '#E5562A', s: 0.7 + r(7) * 0.7,
    };
  }), [many]);
  return (
    <>
      {petals.map((p, i) => (
        <span key={i} className="hp-petal" style={{
          left: p.left, background: p.color, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s`, transform: `scale(${p.s})`,
          ['--px' as string]: p.px, ['--pr' as string]: p.pr,
        } as React.CSSProperties} />
      ))}
    </>
  );
}

/** A rock turned gold: the sheen on its flat top and a warm glow down its face. */
function GoldRock({ x, floorY, LL, topRX }: { x: number; floorY: number; LL: number; topRX: number }) {
  const rx = topRX * LL;
  const ry = ROCK_TOP.RY * LL;
  const cy = floorY + ROCK_TOP.DROP * ry;
  return (
    <div className="hp-gold" style={{ left: x, top: cy + LL * 0.15, width: rx * 2.4, height: LL * 0.5 }}>
      <svg width="100%" height="100%" viewBox="0 0 240 100" preserveAspectRatio="none" style={{ overflow: 'visible', mixBlendMode: 'screen' }}>
        <defs>
          <radialGradient id="hpGoldTop" cx="0.42" cy="0.4" r="0.6">
            <stop offset="0" stopColor="#FFF4C8" stopOpacity="0.95" />
            <stop offset="0.5" stopColor="#FFC85A" stopOpacity="0.75" />
            <stop offset="1" stopColor="#E89A2C" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="hpGoldFace" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFC85A" stopOpacity="0.55" />
            <stop offset="1" stopColor="#FFC85A" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g className="hp-sheen">
          <rect x={22} y={22} width={196} height={70} rx={40} fill="url(#hpGoldFace)" opacity={0.35} />
          <ellipse cx={120} cy={20} rx={108} ry={(ry / (LL * 0.5)) * 100 * 1.05} fill="url(#hpGoldTop)" />
        </g>
      </svg>
    </div>
  );
}

/** The river splashing up against a rock at a slide. */
function Splash({ x, floorY, LL }: { x: number; floorY: number; LL: number }) {
  const w = LL * 0.8;
  return (
    <div className="hp-splash" style={{ left: x, top: floorY + LL * 0.3, width: w, height: w * 0.6 }}>
      <svg viewBox="0 0 100 60" width="100%" height="100%" style={{ overflow: 'visible' }}>
        {[-38, -24, -10, 6, 20, 34].map((dx, i) => (
          <path key={i} d={`M50 60 Q ${50 + dx * 0.5} ${30 - (i % 2) * 14}, ${50 + dx} ${18 + (i % 3) * 8}`} stroke="rgba(232, 248, 250, 0.9)" strokeWidth={3.2} fill="none" strokeLinecap="round" />
        ))}
        {[-30, -12, 8, 28].map((dx, i) => <circle key={i} cx={50 + dx} cy={8 + (i % 2) * 10} r={2.6} fill="rgba(232, 248, 250, 0.95)" />)}
      </svg>
    </div>
  );
}

/**
 * A slide in the boulder field: chips of granite skitter off the crown's edge and tumble down the gap between the
 * boulders, a puff of dust after them.
 */
function Scree({ x, floorY, LL, toward }: { x: number; floorY: number; LL: number; toward: 1 | -1 }) {
  const chips = React.useMemo(() => Array.from({ length: 9 }, (_, i) => {
    const r = (n: number) => {
      const v = Math.sin((i + 1) * 57.3 + n * 11.7) * 43758.5453;
      return v - Math.floor(v);
    };
    return { dx: (0.12 + r(1) * 0.12) * toward, s: 0.016 + r(2) * 0.018, dur: 0.9 + r(3) * 0.6, delay: r(4) * 0.25, drop: 0.5 + r(5) * 0.5, rot: (r(6) - 0.5) * 900 };
  }), [toward]);
  return (
    <>
      <span className="hp-dust" style={{ left: x + toward * LL * 0.17, top: floorY + LL * 0.04, width: LL * 0.32, height: LL * 0.14,
        background: 'radial-gradient(closest-side, rgba(236, 206, 170, 0.7), rgba(236, 206, 170, 0))' }} />
      {chips.map((c, i) => (
        <span key={i} className="hp-scree" style={{
          left: x + toward * LL * 0.16 + (i % 3) * LL * 0.01, top: floorY + LL * 0.02, width: LL * c.s, height: LL * c.s * 0.75,
          background: 'linear-gradient(135deg, #F2C8A0 0%, #A8705A 55%, #5E3A2E 100%)', borderRadius: 2,
          animationDuration: `${c.dur}s`, animationDelay: `${c.delay}s`,
          ['--sx' as string]: `${c.dx * LL}px`, ['--sy' as string]: `${c.drop * LL}px`, ['--sr' as string]: `${c.rot}deg`,
        } as React.CSSProperties} />
      ))}
    </>
  );
}

function HampiSceneImpl(props: HampiSceneProps) {
  const { rig, caption, ending, held, allClean, rocks } = props;
  const look: HampiLookKey = props.look ?? 'riverbank';
  const field = look === 'boulderfield';
  const topRX = (ROCK_LOOK[look] ?? ROCK_LOOK.riverbank).topRX;
  const geo: RiverGeo | FieldGeo | null = React.useMemo(() => {
    if (!rig) return null;
    try {
      return field ? fieldGeo(rig, props.gapLL) : riverGeo(rig, props.gapLL);
    } catch {
      return null;
    }
  }, [rig, props.gapLL, field]);
  const p = Math.max(0, Math.min(1, props.progress));
  // The pool of clear light round the player (or the middle of the screen before they are measured).
  const pool = geo
    ? { x: geo.cx, y: (geo.headTop + geo.floorY) / 2, rx: Math.max(geo.spanHalf + geo.LL * 0.62, 90), ry: Math.max((geo.floorY - geo.headTop) * 0.64, 140) }
    : null;
  // The haze over the room: the rose of dawn on the bank; the warm dust of the morning in the boulder field.
  const hazeA = field ? '250, 226, 194' : '238, 198, 202';
  const hazeB = field ? '250, 242, 226' : '255, 232, 200';
  const veil = (a: string) => pool
    ? `radial-gradient(${pool.rx.toFixed(0)}px ${pool.ry.toFixed(0)}px at ${pool.x.toFixed(0)}px ${pool.y.toFixed(0)}px, rgba(${a}, 0) 0%, rgba(${a}, 0.04) 55%, rgba(${a}, 0.28) 82%, rgba(${a}, 0.55) 100%)`
    : `radial-gradient(60% 50% at 50% 50%, rgba(${a}, 0) 0%, rgba(${a}, 0) 50%, rgba(${a}, 0.5) 100%)`;
  const sun = geo ? sunAt(geo, p) : null;
  const rays = React.useMemo(() => [
    { a: 18, w: 0.16, o: 0.16, dur: 9 },
    { a: 30, w: 0.1, o: 0.12, dur: 12 },
    { a: 44, w: 0.2, o: 0.1, dur: 15 },
    { a: 6, w: 0.08, o: 0.1, dur: 11 },
  ], []);
  const floorY = rig?.floorY ?? 0;
  const LL = rig?.LL ?? 0;
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" data-testid="hampi-scene" data-progress={p.toFixed(2)}
      style={{ opacity: held ? 0.86 : 1, transition: 'opacity 400ms ease' }}>
      <style dangerouslySetInnerHTML={{ __html: SCENE_CSS }} />
      {/* The light over the camera picture: rose at dawn on the bank, then gold; the warm morning in the boulder field, then clear. */}
      <div className="absolute inset-0" style={{
        background: field
          ? 'linear-gradient(180deg, rgba(110, 160, 225, 0.5) 0%, rgba(255, 196, 128, 0.55) 45%, rgba(150, 92, 60, 0.5) 100%)'
          : 'linear-gradient(180deg, rgba(150, 110, 200, 0.62) 0%, rgba(255, 150, 120, 0.58) 45%, rgba(110, 60, 110, 0.55) 100%)',
        mixBlendMode: 'soft-light',
      }} />
      {/* The low sun's warmth falling across the room from the east. */}
      <div className="absolute inset-0" style={{
        background: geo
          ? `radial-gradient(120% 90% at ${(geo.sun.x0 < geo.cx ? 0 : 100)}% 40%, rgba(255, 170, 110, 0.32) 0%, rgba(255, 170, 110, 0.1) 45%, rgba(255, 170, 110, 0) 75%)`
          : 'none',
        mixBlendMode: 'overlay',
      }} />
      <div className="absolute inset-0" style={{
        background: field
          ? 'linear-gradient(180deg, rgba(200, 228, 255, 0.45) 0%, rgba(255, 244, 214, 0.4) 45%, rgba(160, 118, 84, 0.34) 100%)'
          : 'linear-gradient(180deg, rgba(255, 226, 160, 0.55) 0%, rgba(255, 210, 150, 0.38) 45%, rgba(150, 100, 60, 0.38) 100%)',
        mixBlendMode: 'soft-light', opacity: p, transition: 'opacity 2.4s ease',
      }} />
      {/* The morning haze over the room, clearing round the player. */}
      <div className="absolute inset-0" style={{ background: veil(hazeA) }} />
      <div className="absolute inset-0" style={{ background: veil(hazeB), opacity: p, transition: 'opacity 2.4s ease' }} />
      {geo && field ? <HampiFieldBackdrop geo={geo as FieldGeo} rocks={rocks} progress={p} slideKey={props.slideKey} ending={ending} allClean={allClean} /> : null}
      {geo && !field ? <HampiBackdrop geo={geo} rocks={rocks} progress={p} slideKey={props.slideKey} ending={ending} allClean={allClean} /> : null}
      {/* The rocks' gold, and a slide's splash. */}
      {rig && rocks ? (
        <>
          {props.rockA === 'gold' ? <GoldRock key={`a${props.goldKey}`} x={rocks.a} floorY={floorY} LL={LL} topRX={topRX} /> : null}
          {props.rockB === 'gold' ? <GoldRock key={`b${props.goldKey}`} x={rocks.b} floorY={floorY} LL={LL} topRX={topRX} /> : null}
          {props.slideKey > 0 && !field && (props.rockA === 'splash' || props.rockB === 'splash') ? (
            <Splash key={`s${props.slideKey}`} x={props.rockA === 'splash' ? rocks.a : rocks.b} floorY={floorY} LL={LL} />
          ) : null}
          {props.slideKey > 0 && field && (props.rockA === 'splash' || props.rockB === 'splash') ? (() => {
            const x = props.rockA === 'splash' ? rocks.a : rocks.b;
            const other = props.rockA === 'splash' ? rocks.b : rocks.a;
            return <Scree key={`s${props.slideKey}`} x={x} floorY={floorY} LL={LL} toward={other > x ? 1 : -1} />;
          })() : null}
        </>
      ) : null}
      {/* The sun's rays through the haze. */}
      {sun && geo ? rays.map((r, i) => (
        <div key={i} className="hp-ray" style={{
          left: sun.x, top: sun.y, width: Math.hypot(geo.W, geo.H) * 1.2, height: geo.LL * r.w * 2,
          transform: `rotate(${(geo.sun.x0 < geo.cx ? 1 : -1) * r.a + (geo.sun.x0 < geo.cx ? 0 : 180)}deg) translateY(-50%)`,
          background: 'linear-gradient(90deg, rgba(255, 226, 170, 0.9) 0%, rgba(255, 226, 170, 0.35) 30%, rgba(255, 226, 170, 0) 75%)',
          animationDuration: `${r.dur}s`, ['--o' as string]: (r.o * (0.55 + 0.9 * p)).toFixed(3),
          filter: 'blur(6px)',
        } as React.CSSProperties} />
      )) : null}
      {ending && (
        <>
          <div className="absolute inset-0 hp-sunwash" style={{
            background: sun
              ? `radial-gradient(110% 75% at ${sun.x.toFixed(0)}px ${sun.y.toFixed(0)}px, rgba(255, 226, 170, ${allClean ? 0.6 : 0.4}), rgba(255, 200, 150, 0.18) 45%, rgba(255, 200, 150, 0) 80%)`
              : 'radial-gradient(90% 60% at 30% 10%, rgba(255, 226, 170, 0.5), rgba(255, 226, 170, 0) 75%)',
            mixBlendMode: 'screen',
          }} />
          <Petals many={allClean} />
        </>
      )}
      {caption ? <CaptionCard caption={caption} look={look} /> : null}
      {/* The frame held softly in the shade of the stacks. */}
      <div className="absolute inset-0" style={{ boxShadow: 'inset 0 0 130px rgba(36, 14, 10, 0.5)' }} />
    </div>
  );
}

/** Memoised: the HUD ticks many times a second, the river bank only changes on a landing. */
const HampiScene = React.memo(HampiSceneImpl);
export default HampiScene;
