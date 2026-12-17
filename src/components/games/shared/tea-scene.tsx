'use client';

/**
 * tea-scene.tsx — a Darjeeling tea slope in the morning, painted round the
 * standing player, for every Tea Garden level. Above the video, below the
 * canvas; not mirrored; never interactive.
 *
 * Layers, bottom up:
 *   grade     a morning light laid over the camera picture (warm gold above,
 *             tea green below), so the player stands in the same morning as
 *             the garden
 *   mist      the hill mist veils the room, clearing round the player like a
 *             pool of sunlight, so the person is always seen sharply and the
 *             room behind melts into the slope
 *   backdrop  the sky, the hidden snows, the ranges, the terraced hills, the
 *             toy train, the prayer flags, the plucker; slid so it never
 *             covers the player's head
 *   rows      the bushes either side of the player and the leaves to pluck
 *   drift     wisps of mist crossing low over the rows
 *   ending    the sun breaks through; after a clean level the cloud lifts off
 *             Kanchenjunga and rhododendron petals drift down
 *   caption   the story card at the start and the end, printed like an old
 *             estate's tea label
 *
 * Each level has its own painted garden (`look`): the lower slope, the steep
 * terrace, and the ridge at the top of the garden above a sea of cloud.
 */
import React from 'react';
import type { ScreenRig } from '@/lib/tea-garden/tea-rig';
import type { Side } from '@/lib/tea-garden/tea-geometry';
import type { LeafState, SteadyLevel, TeaStage } from '@/lib/tea-garden/tea-hud';
import type { TeaCaption, TeaLook } from '@/lib/tea-garden/tea-round';
import { CREAM, FOIL_GOLD, LABEL_GREEN, LABEL_GREEN_DEEP } from '@/lib/tea-garden/tea-palette';
import { gardenGeo, type GardenGeo } from '@/lib/tea-garden/tea-paint';
import { terraceGeo, type TerraceGeo } from '@/lib/tea-garden/tea-terrace-paint';
import { ridgeGeo, type RidgeGeo } from '@/lib/tea-garden/tea-ridge-paint';
import { TeaBackdrop } from './tea-backdrop';
import { TeaTerraceBackdrop } from './tea-terrace-backdrop';
import { TeaRidgeBackdrop } from './tea-ridge-backdrop';
import { TeaRows } from './tea-rows';
import { TEA_DEVANAGARI, TEA_SERIF } from './tea-fonts';

export interface TeaSceneProps {
  /** The garden fitted to the player, in screen px; null before the camera check has measured them. */
  rig: ScreenRig | null;
  caption: TeaCaption | null;
  stage: TeaStage;
  side: Side | null;
  leafState: LeafState;
  callKey: number;
  pluckKey: number;
  slipKey: number;
  fadeKey: number;
  steady: SteadyLevel;
  ending: boolean;
  allClean: boolean;
  /** Tracking is held: the garden steps back a little. */
  held: boolean;
  /** The lower slope (Level 1, by default). */
  look?: TeaLook;
  /** On one leg: the foot is still lifting (the leaves wait, dimly). */
  lifting?: boolean;
}

const SCENE_CSS = `
@keyframes tg-cap-in { from { opacity: 0; transform: translate(-50%, 10px) scale(0.97); } to { opacity: 1; transform: translate(-50%, 0) scale(1); } }
@keyframes tg-petal { 0% { transform: translate(0, -10vh) rotate(0deg); opacity: 0; } 10% { opacity: 1; } 100% { transform: translate(var(--px), 105vh) rotate(var(--pr)); opacity: 0.9; } }
@keyframes tg-sun { from { opacity: 0; } to { opacity: 1; } }
@keyframes tg-drift { 0% { transform: translateX(-30%); opacity: 0; } 15% { opacity: var(--o); } 85% { opacity: var(--o); } 100% { transform: translateX(30%); opacity: 0; } }
/* The story card sits low, over the path: never over the player's face. */
.tg-cap { position: absolute; left: 50%; bottom: calc(18px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); width: min(560px, calc(100vw - 32px));
  z-index: 15; pointer-events: none; animation: tg-cap-in 700ms cubic-bezier(.2,.8,.2,1) 1 both; }
.tg-petal { position: absolute; top: 0; width: 13px; height: 10px; border-radius: 70% 30% 60% 40%; pointer-events: none; animation: tg-petal linear infinite; }
.tg-sunwash { animation: tg-sun 4s ease-out 1 both; }
.tg-drift { position: absolute; left: -20%; width: 140%; pointer-events: none; animation: tg-drift ease-in-out infinite; }
@media (max-aspect-ratio: 1/1) {
  .tg-cap { bottom: calc(14px + env(safe-area-inset-bottom, 0px)); }
  .tg-cap-line { font-size: 22px !important; }
  .tg-cap-sub { font-size: 12.5px !important; }
}
@media (prefers-reduced-motion: reduce) { .tg-cap, .tg-petal, .tg-sunwash, .tg-drift { animation: none; } .tg-petal, .tg-drift { display: none; } }
`;

/** A corner flourish for the label: a little sprig of tea in gold foil. */
function Flourish({ style }: { style: React.CSSProperties }) {
  return (
    <svg width={26} height={26} viewBox="0 0 26 26" aria-hidden="true" style={{ position: 'absolute', ...style }}>
      <path d="M3 23 C 8 18, 12 12, 21 4" stroke={FOIL_GOLD} strokeWidth={1.2} fill="none" />
      <path d="M9 17 C 6 13, 7 9, 11 8 C 12 12, 11 15, 9 17 Z" fill={FOIL_GOLD} opacity={0.9} />
      <path d="M14 12 C 15 8, 19 7, 21 9 C 19 12, 16 13, 14 12 Z" fill={FOIL_GOLD} opacity={0.9} />
      <circle cx={21.5} cy={3.6} r={1.6} fill={FOIL_GOLD} />
    </svg>
  );
}

/** The story card: an old estate's tea label, cream paper with a green border and gold foil. */
function CaptionCard({ caption }: { caption: TeaCaption }) {
  return (
    <div className="tg-cap" data-testid="tea-caption">
      <div style={{
        position: 'relative', borderRadius: 10, padding: '16px 24px 13px',
        background: `radial-gradient(130% 120% at 20% 0%, rgba(255, 255, 255, 0.7), rgba(255, 255, 255, 0) 55%), linear-gradient(172deg, ${CREAM} 0%, #F1E6CB 100%)`,
        boxShadow: `0 0 0 1.5px ${LABEL_GREEN}, inset 0 0 0 5px ${CREAM}, inset 0 0 0 6px ${FOIL_GOLD}, 0 18px 40px rgba(6, 24, 16, 0.5)`,
        textAlign: 'center',
      }}>
        <Flourish style={{ left: 8, top: 8, transform: 'scaleY(-1)' }} />
        <Flourish style={{ right: 8, top: 8, transform: 'scale(-1, -1)' }} />
        <Flourish style={{ left: 8, bottom: 8 }} />
        <Flourish style={{ right: 8, bottom: 8, transform: 'scaleX(-1)' }} />
        {caption.eyebrow ? (
          <p style={{ fontFamily: 'var(--font-inter), Inter, system-ui, sans-serif', fontSize: 10, fontWeight: 800, letterSpacing: '0.3em', color: LABEL_GREEN, lineHeight: 1 }}>
            {caption.eyebrow.toUpperCase()}
          </p>
        ) : null}
        <p className="tg-cap-line" style={{ fontFamily: `${TEA_SERIF}, Georgia, serif`, fontSize: 27, fontWeight: 600, fontStyle: 'italic', color: LABEL_GREEN_DEEP, lineHeight: 1.12, marginTop: 8, textWrap: 'balance' }}>
          {caption.line}
        </p>
        {caption.sub ? (
          <p className="tg-cap-sub" style={{ fontFamily: 'var(--font-inter), Inter, system-ui, sans-serif', fontSize: 13.5, color: 'rgba(30, 42, 34, 0.8)', marginTop: 7, lineHeight: 1.42, textWrap: 'balance' }}>
            {caption.sub}
          </p>
        ) : null}
        <p aria-hidden="true" style={{ fontFamily: `${TEA_DEVANAGARI}, serif`, fontSize: 15, color: '#9A7A2E', marginTop: 6, lineHeight: 1.5 }}>
          दार्जिलिङ · चिया बगान
        </p>
      </div>
    </div>
  );
}

/** Rhododendron petals drifting down at the end (more of them, and gold-lit, after a clean level). */
function Petals({ many }: { many: boolean }) {
  const petals = React.useMemo(() => Array.from({ length: many ? 22 : 12 }, (_, i) => {
    const r = (n: number) => {
      const s = Math.sin((i + 1) * 91.7 + n * 13.1) * 43758.5453;
      return s - Math.floor(s);
    };
    return {
      left: `${r(1) * 100}%`, dur: 8 + r(2) * 6, delay: -r(3) * 10, px: `${(r(4) - 0.5) * 30}vw`, pr: `${(r(5) - 0.5) * 720}deg`,
      color: r(6) < 0.5 ? '#D4344A' : r(6) < 0.8 ? '#E86A78' : '#F4B7C0', s: 0.7 + r(7) * 0.7,
    };
  }), [many]);
  return (
    <>
      {petals.map((p, i) => (
        <span key={i} className="tg-petal" style={{
          left: p.left, background: p.color, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s`, transform: `scale(${p.s})`,
          ['--px' as string]: p.px, ['--pr' as string]: p.pr,
        } as React.CSSProperties} />
      ))}
    </>
  );
}

/** Wisps of mist crossing low over the rows (never over the face). */
function Drift({ rig }: { rig: ScreenRig | null }) {
  const top = rig ? rig.bushTopY - rig.tr * 0.35 : 0;
  const wisps = React.useMemo(() => [
    { y: 0, h: 0.5, dur: 34, delay: -6, o: 0.38 },
    { y: 0.55, h: 0.4, dur: 46, delay: -24, o: 0.3 },
  ], []);
  if (!rig) return null;
  return (
    <>
      {wisps.map((w, i) => (
        <div key={i} className="tg-drift" style={{
          top: top + w.y * rig.tr, height: w.h * rig.tr * 2,
          background: 'radial-gradient(50% 50% at 50% 50%, rgba(244, 247, 243, 0.95) 0%, rgba(244, 247, 243, 0) 70%)',
          animationDuration: `${w.dur}s`, animationDelay: `${w.delay}s`, ['--o' as string]: w.o,
        } as React.CSSProperties} />
      ))}
    </>
  );
}

export default function TeaScene(props: TeaSceneProps) {
  const { rig, caption, ending, held, allClean } = props;
  const isTerrace = props.look === 'terrace';
  const isRidge = props.look === 'ridge';
  const geo = React.useMemo((): { base: GardenGeo; terrace: TerraceGeo | null; ridge: RidgeGeo | null } | null => {
    if (!rig) return null;
    try {
      if (isRidge) {
        const r = ridgeGeo(rig);
        return { base: r, terrace: null, ridge: r };
      }
      if (isTerrace) {
        const t = terraceGeo(rig);
        return { base: t, terrace: t, ridge: null };
      }
      return { base: gardenGeo(rig), terrace: null, ridge: null };
    } catch {
      return null;
    }
  }, [rig, isTerrace, isRidge]);
  // The pool of clear light round the player (or the middle of the screen before they are measured): the
  // room behind melts into hill mist, the body stays sharp.
  const pool = rig
    ? {
      x: rig.cx, y: (rig.noseY + rig.ankleY) / 2,
      rx: Math.max(rig.arm * 1.05, 70), ry: Math.max((rig.ankleY - rig.noseY) * 0.66, 120),
    }
    : null;
  const veil = isRidge ? '242, 244, 247' : isTerrace ? '236, 242, 244' : '238, 242, 237';
  const mist = pool
    ? `radial-gradient(${pool.rx.toFixed(0)}px ${pool.ry.toFixed(0)}px at ${pool.x.toFixed(0)}px ${pool.y.toFixed(0)}px, rgba(${veil}, 0) 0%, rgba(${veil}, 0.06) 45%, rgba(${veil}, 0.5) 78%, rgba(${veil}, 0.82) 100%)`
    : `radial-gradient(60% 50% at 50% 50%, rgba(${veil}, 0) 0%, rgba(${veil}, 0) 50%, rgba(${veil}, 0.45) 100%)`;
  const peaks = ending && allClean;
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" data-testid="tea-scene" data-peaks={peaks ? 'out' : 'hidden'} data-look={props.look ?? 'lower'}
      style={{ opacity: held ? 0.84 : 1, transition: 'opacity 400ms ease' }}>
      <style dangerouslySetInnerHTML={{ __html: SCENE_CSS }} />
      {/* The morning over the camera picture: warm gold above, tea green below. */}
      <div className="absolute inset-0" style={{
        background: isRidge
          ? 'linear-gradient(180deg, rgba(196, 220, 255, 0.5) 0%, rgba(246, 232, 204, 0.32) 40%, rgba(232, 236, 240, 0.2) 62%, rgba(44, 82, 70, 0.42) 100%)'
          : isTerrace
            ? 'linear-gradient(180deg, rgba(220, 236, 255, 0.45) 0%, rgba(214, 230, 214, 0.28) 42%, rgba(36, 88, 64, 0.42) 100%)'
            : 'linear-gradient(180deg, rgba(255, 226, 160, 0.5) 0%, rgba(214, 228, 190, 0.3) 42%, rgba(40, 96, 60, 0.42) 100%)',
        mixBlendMode: 'soft-light',
      }} />
      {/* Hill mist over the room, clearing round the player. */}
      <div className="absolute inset-0" style={{ background: mist }} />
      {geo ? (geo.ridge
        ? <TeaRidgeBackdrop geo={geo.ridge} ending={ending} peaks={peaks} />
        : geo.terrace
          ? <TeaTerraceBackdrop geo={geo.terrace} ending={ending} peaks={peaks} />
          : <TeaBackdrop geo={geo.base} ending={ending} peaks={peaks} />) : null}
      {rig && geo ? (
        <TeaRows rig={rig} geo={geo.base} terrace={geo.terrace} ridge={geo.ridge} side={props.side} leafState={props.leafState} callKey={props.callKey} pluckKey={props.pluckKey}
          slipKey={props.slipKey} fadeKey={props.fadeKey} steady={props.steady} lifting={props.lifting === true}
          active={props.stage === 'lift' || props.stage === 'reach' || props.stage === 'turn' || props.stage === 'back'} />
      ) : null}
      <Drift rig={rig} />
      {ending && (
        <>
          <div className="absolute inset-0 tg-sunwash" style={{
            background: peaks && isRidge
              ? 'radial-gradient(120% 75% at 30% 4%, rgba(255, 214, 178, 0.42), rgba(255, 190, 160, 0.16) 45%, rgba(255, 190, 160, 0) 80%)'
              : peaks
                ? 'radial-gradient(110% 70% at 55% 6%, rgba(255, 226, 170, 0.6), rgba(255, 200, 150, 0.22) 45%, rgba(255, 200, 150, 0) 78%)'
                : 'radial-gradient(90% 60% at 75% 8%, rgba(255, 236, 190, 0.42), rgba(255, 226, 170, 0.12) 50%, rgba(255, 226, 170, 0) 75%)',
            mixBlendMode: 'screen',
          }} />
          <Petals many={peaks} />
        </>
      )}
      {caption ? <CaptionCard caption={caption} /> : null}
      {/* The frame held softly in the shade of the bushes. */}
      <div className="absolute inset-0" style={{ boxShadow: 'inset 0 0 120px rgba(6, 26, 16, 0.45)' }} />
    </div>
  );
}

