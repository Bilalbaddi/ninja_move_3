'use client';

/**
 * shikara-scene.tsx — Dal Lake at first light, painted round the seated
 * player, for every Shikara level. Above the video, below the canvas; not
 * mirrored; never interactive.
 *
 * Layers, bottom up:
 *   grade     a dawn light laid over the camera picture (rose above, lake teal
 *             below), so the player sits in the same morning as the lake
 *   mist      morning mist off the water veils the room, clearing round the
 *             player like a lantern's pool, so the person is always seen
 *             sharply and the room behind melts into the lake
 *   backdrop  the sky, the hills, the far shore, the houseboat, the willow
 *   boat      the lake, the shikara and its canopy, fitted to the body
 *   caption   the story card at the start and the end
 *   ending    the sun lifts over the hills; petals drift across
 *
 * The open lake (Level 2, `look` 'open') is the next morning in the wind: a
 * clear morning light instead of the dawn, spray haze instead of the mist,
 * the open-lake painting and the choppy boat, chinar leaves blowing across
 * the water, and at the end the wind drops and the petals scatter on it.
 *
 * The floating market (Level 3, `look` 'market') is the last blue light
 * before sunrise: a cool blue-hour light over the camera picture, a dusky
 * haze that clears round the player, the market painting with its lanterns,
 * and the boat with its own lantern glowing beside the player. At the end
 * the sun comes up: a warm gold light floods in from the hills' side, the
 * blue lifts, and marigold petals drift down.
 */
import React from 'react';
import type { ScreenRig } from '@/lib/shikara/shikara-rig';
import type { Side } from '@/lib/shikara/shikara-geometry';
import type { CueKind } from '@/lib/shikara/shikara-types';
import type { FeetState, ShikaraStage, TipLevel } from '@/lib/shikara/shikara-hud';
import type { ShikaraCaption, ShikaraLook } from '@/lib/shikara/shikara-round';
import { CREAM, FRINGE_GOLD, PAPIER_TEAL, PAPIER_TEAL_DEEP } from '@/lib/shikara/shikara-palette';
import { CHINAR_LEAF, ShikaraBackdrop } from './shikara-backdrop';
import { ShikaraBoat } from './shikara-boat';
import { ShikaraOpenLake } from './shikara-open-lake';
import { ShikaraFloatingMarket } from './shikara-floating-market';
import { SHIKARA_NASTALIQ, SHIKARA_SERIF } from './shikara-fonts';

export interface ShikaraSceneProps {
  /** The boat fitted to the player, in screen px; null before the camera check has measured them. */
  rig: ScreenRig | null;
  caption: ShikaraCaption | null;
  stage: ShikaraStage;
  cueKey: number;
  cueSide: Side | null;
  cueKind: CueKind | null;
  cueState: 'pending' | 'made' | 'missed' | null;
  missKey: number;
  baskets: number;
  tipLevel: TipLevel;
  tipSide: Side | null;
  kingfisherOn: boolean;
  ending: boolean;
  allSteady: boolean;
  /** Tracking is held: the lake steps back a little. */
  held: boolean;
  /** The quiet canals (Level 1, by default), the open lake (Level 2) or the floating market (Level 3). */
  look?: ShikaraLook;
  /** Level 2: the feet, for the boat's foot well. */
  feetState?: FeetState;
  footDownKey?: number;
}

const SCENE_CSS = `
@keyframes sk-cap-in { from { opacity: 0; transform: translate(-50%, 10px) scale(0.97); } to { opacity: 1; transform: translate(-50%, 0) scale(1); } }
@keyframes sk-petal { 0% { transform: translate(0, -10vh) rotate(0deg); opacity: 0; } 10% { opacity: 1; } 100% { transform: translate(var(--px), 105vh) rotate(var(--pr)); opacity: 0.9; } }
@keyframes sk-dawn { from { opacity: 0; } to { opacity: 1; } }
.skm-blue { transition: opacity 5s ease-out; }
.sk-cap { position: absolute; left: 50%; top: calc(86px + env(safe-area-inset-top, 0px)); transform: translateX(-50%); width: min(560px, calc(100vw - 32px));
  z-index: 15; pointer-events: none; animation: sk-cap-in 700ms cubic-bezier(.2,.8,.2,1) 1 both; }
.sk-petal { position: absolute; top: 0; width: 12px; height: 8px; border-radius: 60% 40% 60% 40%; pointer-events: none;
  animation: sk-petal linear infinite; }
.sk-dawnwash { animation: sk-dawn 4s ease-out 1 both; }
@media (max-aspect-ratio: 1/1) {
  .sk-cap { top: auto; bottom: calc(14px + env(safe-area-inset-bottom, 0px)); }
  .sk-cap-line { font-size: 22px !important; }
  .sk-cap-sub { font-size: 12.5px !important; }
}
@keyframes sko-leaf-fly {
  0% { transform: translate(0, 0) rotate(0deg); opacity: 0; }
  8% { opacity: 1; }
  50% { transform: translate(calc(var(--fx) * 0.5), calc(var(--fy) * 0.5 - 6vh)) rotate(calc(var(--fr) * 0.5)); }
  92% { opacity: 1; }
  100% { transform: translate(var(--fx), var(--fy)) rotate(var(--fr)); opacity: 0; }
}
@keyframes sko-gust { 0% { transform: translateX(30vw); opacity: 0; } 20% { opacity: 1; } 80% { opacity: 1; } 100% { transform: translateX(-60vw); opacity: 0; } }
.sko-leaf { position: absolute; width: 18px; height: 18px; pointer-events: none; animation: sko-leaf-fly linear infinite; }
.sko-streak { position: absolute; height: 1.5px; border-radius: 2px; pointer-events: none;
  background: linear-gradient(90deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0)); animation: sko-gust ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .sk-cap, .sk-petal, .sk-dawnwash, .sko-leaf, .sko-streak { animation: none; } .sko-leaf, .sko-streak { display: none; } .skm-blue { transition: none; } }
`;

/** The story card: a lacquered papier-mâché panel with a gold border of chinar leaves. */
function CaptionCard({ caption }: { caption: ShikaraCaption }) {
  return (
    <div className="sk-cap" data-testid="shikara-caption">
      <div style={{
        position: 'relative', borderRadius: 14, padding: '16px 22px 15px',
        background: `radial-gradient(120% 140% at 15% 0%, rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0) 55%), linear-gradient(170deg, ${PAPIER_TEAL} 0%, ${PAPIER_TEAL_DEEP} 100%)`,
        border: `1.5px solid ${FRINGE_GOLD}`,
        boxShadow: '0 18px 40px rgba(6, 10, 24, 0.5), inset 0 0 0 4px rgba(8, 51, 58, 1), inset 0 0 0 5px rgba(240, 194, 90, 0.55)',
        textAlign: 'center',
      }}>
        {caption.eyebrow ? (
          <p style={{ fontFamily: 'var(--font-inter), Inter, system-ui, sans-serif', fontSize: 10, fontWeight: 800, letterSpacing: '0.28em', color: FRINGE_GOLD, lineHeight: 1 }}>
            {caption.eyebrow.toUpperCase()}
          </p>
        ) : null}
        <p className="sk-cap-line" style={{ fontFamily: `${SHIKARA_SERIF}, Georgia, serif`, fontSize: 27, fontWeight: 700, fontStyle: 'italic', color: CREAM, lineHeight: 1.12, marginTop: 8, textWrap: 'balance' }}>
          {caption.line}
        </p>
        {caption.sub ? (
          <p className="sk-cap-sub" style={{ fontFamily: 'var(--font-inter), Inter, system-ui, sans-serif', fontSize: 13.5, color: 'rgba(255, 246, 229, 0.82)', marginTop: 7, lineHeight: 1.4, textWrap: 'balance' }}>
            {caption.sub}
          </p>
        ) : null}
        <p aria-hidden="true" style={{ fontFamily: `${SHIKARA_NASTALIQ}, serif`, fontSize: 15, color: 'rgba(240, 194, 90, 0.85)', marginTop: 4, lineHeight: 1.9 }}>
          ڈل جھیل
        </p>
      </div>
    </div>
  );
}

/** Chinar leaves torn off by the wind, blowing across the lake toward the screen's left. */
function BlowingLeaves() {
  const leaves = React.useMemo(() => Array.from({ length: 9 }, (_, i) => {
    const r = (n: number) => {
      const v = Math.sin((i + 1) * 57.3 + n * 21.7) * 43758.5453;
      return v - Math.floor(v);
    };
    return {
      top: `${12 + r(1) * 62}%`, dur: 7 + r(2) * 6, delay: -r(3) * 12, fx: `${-(105 + r(4) * 30)}vw`, fy: `${(r(5) - 0.3) * 26}vh`,
      fr: `${-(240 + r(6) * 480)}deg`, s: 0.7 + r(7) * 0.8, c: r(8) < 0.3 ? '#D98A2B' : r(8) < 0.5 ? '#B9532A' : r(8) < 0.8 ? '#6E9A44' : '#3F6B3A',
    };
  }), []);
  const streaks = React.useMemo(() => Array.from({ length: 5 }, (_, i) => ({
    top: `${16 + i * 15 + (i % 2) * 6}%`, w: 90 + (i * 37) % 80, dur: 3.2 + (i % 3) * 0.9, delay: -i * 1.3,
  })), []);
  return (
    <>
      {streaks.map((st, i) => (
        <span key={`s${i}`} className="sko-streak" style={{ right: 0, top: st.top, width: st.w, animationDuration: `${st.dur}s`, animationDelay: `${st.delay}s` }} />
      ))}
      {leaves.map((l, i) => (
        <svg key={i} className="sko-leaf" viewBox="-11 -11 22 22" aria-hidden="true" style={{
          right: '-24px', top: l.top, width: 18 * l.s, height: 18 * l.s, animationDuration: `${l.dur}s`, animationDelay: `${l.delay}s`,
          ['--fx' as string]: l.fx, ['--fy' as string]: l.fy, ['--fr' as string]: l.fr,
        } as React.CSSProperties}>
          <path d={CHINAR_LEAF} fill={l.c} />
          <path d="M0 9 L 0 -7 M 0 2 L 6 -6 M 0 2 L -6 -6" stroke="#1E2A16" strokeWidth={0.6} opacity={0.5} />
        </svg>
      ))}
    </>
  );
}

/** Rose petals and marigold petals drifting down at the end (mostly marigold at the market). */
function Petals({ marigold = false }: { marigold?: boolean }) {
  const petals = React.useMemo(() => Array.from({ length: 18 }, (_, i) => {
    const r = (n: number) => {
      const s = Math.sin((i + 1) * 91.7 + n * 13.1) * 43758.5453;
      return s - Math.floor(s);
    };
    return {
      left: `${r(1) * 100}%`, dur: 7 + r(2) * 6, delay: -r(3) * 10, px: `${(r(4) - 0.5) * 30}vw`, pr: `${(r(5) - 0.5) * 720}deg`,
      color: marigold
        ? (r(6) < 0.55 ? '#F7A41D' : r(6) < 0.85 ? '#FFC93A' : '#D6304F')
        : (r(6) < 0.5 ? '#F29BB4' : r(6) < 0.8 ? '#F7A41D' : '#D6304F'),
      s: 0.7 + r(7) * 0.7,
    };
  }), [marigold]);
  return (
    <>
      {petals.map((p, i) => (
        <span key={i} className="sk-petal" style={{
          left: p.left, background: p.color, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s`, transform: `scale(${p.s})`,
          ['--px' as string]: p.px, ['--pr' as string]: p.pr,
        } as React.CSSProperties} />
      ))}
    </>
  );
}

export default function ShikaraScene(props: ShikaraSceneProps) {
  const { rig, caption, ending, held } = props;
  const open = props.look === 'open';
  const market = props.look === 'market';
  // The pool of clear light round the player (or the middle of the screen before they are measured).
  const pool = rig
    ? { x: rig.cx, y: (rig.noseY + rig.hipY) / 2, rx: Math.max(rig.sw * 1.9, 60), ry: Math.max((rig.gunwaleY - rig.noseY) * 0.95, 80) }
    : null;
  // The mist of the canals, the spray haze of the open lake (cooler, thinner, clearing wider round the player),
  // or the market's blue-hour dusk (deeper, so the room melts into the night that is ending).
  const veil = open ? '226, 240, 246' : market ? '44, 52, 96' : '232, 230, 242';
  const veilEdge = open ? '214, 232, 240, 0.5' : market ? '30, 38, 78, 0.72' : '222, 220, 236, 0.6';
  const mist = pool
    ? `radial-gradient(${pool.rx * (open ? 1.08 : market ? 1.12 : 1)}px ${pool.ry * (market ? 1.06 : 1)}px at ${pool.x}px ${pool.y}px, rgba(${veil}, 0) 0%, rgba(${veil}, 0) ${market ? 50 : 55}%, rgba(${veilEdge}) 100%)`
    : `radial-gradient(60% 50% at 50% 45%, rgba(${veil}, 0) 0%, rgba(${veil}, 0) 50%, rgba(${open ? '214, 232, 240, 0.38' : market ? '30, 38, 78, 0.55' : '226, 222, 238, 0.45'}) 100%)`;
  return (
    <div className="absolute inset-0 pointer-events-none" aria-hidden="false" data-testid="shikara-scene"
      style={{ opacity: held ? 0.82 : 1, transition: 'opacity 400ms ease' }}>
      <style dangerouslySetInnerHTML={{ __html: SCENE_CSS }} />
      {/* The light over the camera picture: the dawn on the canals, a clear morning on the open lake, the blue hour at the market. */}
      <div className="absolute inset-0" style={{
        background: open
          ? 'linear-gradient(180deg, rgba(150, 196, 240, 0.5) 0%, rgba(255, 236, 200, 0.3) 42%, rgba(30, 104, 136, 0.42) 100%)'
          : market
            ? 'linear-gradient(180deg, rgba(60, 80, 170, 0.6) 0%, rgba(150, 120, 190, 0.38) 45%, rgba(30, 50, 110, 0.5) 100%)'
            : 'linear-gradient(180deg, rgba(255, 168, 150, 0.55) 0%, rgba(170, 140, 190, 0.35) 40%, rgba(40, 110, 120, 0.4) 100%)',
        mixBlendMode: 'soft-light',
      }} />
      {/* At the market, the room is dimmed to the blue hour; the sunrise lifts it. */}
      {market && (
        <div className="absolute inset-0 skm-blue" style={{ background: 'rgba(22, 30, 70, 0.32)', mixBlendMode: 'multiply', opacity: ending ? 0.25 : 1 }} />
      )}
      {/* Mist (or spray haze, or blue dusk) off the water, clearing round the player. */}
      <div className="absolute inset-0 skm-blue" style={{ background: mist, opacity: market && ending ? 0.55 : 1 }} />
      {open ? <ShikaraOpenLake ending={ending} /> : market ? <ShikaraFloatingMarket ending={ending} /> : <ShikaraBackdrop ending={ending} />}
      {rig ? (
        <ShikaraBoat rig={rig} cueKey={props.cueKey} cueSide={props.cueSide} cueKind={props.cueKind} cueState={props.cueState}
          missKey={props.missKey} baskets={props.baskets} tipLevel={props.tipLevel} tipSide={props.tipSide}
          kingfisherOn={props.kingfisherOn} serif={SHIKARA_SERIF}
          variant={open ? 'open' : market ? 'market' : 'canals'} feetState={props.feetState} footDownKey={props.footDownKey} />
      ) : null}
      {open && !ending && <BlowingLeaves />}
      {ending && (
        <>
          <div className="absolute inset-0 sk-dawnwash" style={{
            background: open
              ? 'radial-gradient(90% 60% at 25% 10%, rgba(255, 246, 210, 0.42), rgba(255, 232, 170, 0.12) 50%, rgba(255, 232, 170, 0) 75%)'
              : market
                ? 'radial-gradient(110% 70% at 75% 8%, rgba(255, 208, 130, 0.55), rgba(255, 170, 110, 0.2) 45%, rgba(255, 170, 110, 0) 78%)'
                : 'radial-gradient(90% 60% at 70% 12%, rgba(255, 214, 140, 0.45), rgba(255, 190, 120, 0.12) 50%, rgba(255, 190, 120, 0) 75%)',
            mixBlendMode: 'screen',
          }} />
          <Petals marigold={market} />
        </>
      )}
      {caption ? <CaptionCard caption={caption} /> : null}
      {/* A hint of the canopy red in the corners, so the frame feels held. */}
      <div className="absolute inset-0" style={{ boxShadow: 'inset 0 0 120px rgba(20, 12, 30, 0.45)' }} />
    </div>
  );
}
