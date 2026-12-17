'use client';

/**
 * ChaiGameLayer — the game layer every Arm Curl level plays through ("The
 * Chai Stall"). A level hands it its id, names, script and engine factory; the
 * camera, the pose model, the camera check, the painted stall and the finish
 * are one piece of code for all three levels.
 *
 * Phase machine: init → loading → calib → playing → done
 *
 * The picture. The phone stands on its side, 1.5–2 m away at shoulder height,
 * and the player sits side-on to it (Code X p.130). During the camera check
 * the whole camera picture fills the screen under the shared calibration
 * screen (the Stapu Champion flow). Once it locks, Raman Chettan's stall on
 * the platform at Kozhikode fades in round the player: the camera picture
 * moves into a "stage" that keeps the camera's own shape (nothing cropped),
 * cut down to a soft window round the player, with the painted platform
 * everywhere else and the stall in front: its awning above, its counter just
 * below the hand of the hanging arm.
 *
 * In the player's hand is a brass tea jug that follows the hand (the hand the
 * camera reads, nearer the phone). As the hand reaches the shoulder the jug
 * tips forward, and a full curl pours a long frothy stream into the glass on
 * the counter; the full glass is served along the tray and a fresh one set
 * down. A half lift only dribbles; a swinging arm splashes the tea. An arc
 * round the elbow shows how far the curl has come, gold at full bend. The
 * thirty seconds sweep round the platform clock hanging from the awning, and
 * Chettan keeps the tally on his slate.
 *
 * Mirror convention: CSS scaleX(-1) on video and canvas; raw lm.x in the
 * engines; `toScreenX` maps raw to the mirrored crop of the stage.
 *
 * `demo` asks for no camera and loads no pose model: a scripted player in a
 * plain room stands in for the camera and everything after that is the real
 * code. Used by /dev/chai only.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  createCurlCalibrationEngine, type CurlCalibration, type CurlCalibrationEngine, type CurlFrameCallback,
} from '@/lib/arm-curl/curl-calibration';
import {
  initialCurlHud, type CurlEventKind, type CurlHud, type CurlLevelScript, type CurlRoundCallbacks, type CurlRoundEngine,
  type CurlRoundOptions, type CurlView,
} from '@/lib/arm-curl/curl-round';
import { FULL_DEG } from '@/lib/arm-curl/curl-counter';
import { FULL_FRAME, toScreenLen, toScreenX, toScreenY, visibleFrame, type Lm, type VisibleFrame } from '@/lib/arm-curl/curl-geometry';
import { cancelAllSpeech, sfxChendaRoll, startStation, stopStation } from '@/lib/arm-curl/chai-audio';
import { createCurlPerformer, DEMO_FRAME, type CurlPerformerOptions } from '@/lib/arm-curl/curl-test-body';
import { drawSeatedFigure } from '@/lib/arm-curl/curl-demo-figure';
import type { GameResult } from '@/lib/game/use-game-store';
import { acquireWakeLock, releaseWakeLock } from '@/lib/game/wake-lock';
import { CalibrationOverlay } from './calibration-overlay-iso';
import ChaiStationWorld, { CHAI_WORLD_CSS, type TrainMotion } from './chai-station-world';
import { CHAI_TRAIN_CSS } from './chai-train';
import { CHAI_TRAVELLER_CSS, FESTIVAL_KINDS, TravellerQueue, type QueueLayout } from './chai-travellers';
import { CHAI_ONAM_CSS, JUG_SPOUT, KETTLE_SCALE, KETTLE_SPOUT, KettleArt, MaveliMedallion, PetalBurst, PetalShower } from './chai-onam';
import { CHAI_STALL_CSS, ChaiStall, Steam, type StallLayout } from './chai-stall';
import { CHAI_CAST_CSS, Chettan, type ChettanPose } from './chai-cast';
import {
  CHAI_LAYER_ATTR, ChaiChrome, ChaiRotateNotice, EndingCard, EventToast, GuideCard, LostChip, PourSlate, RailwayClock, StoryCaption, SwitchCard,
  TitlePlate, type EndingStat, type SlateArm,
} from './chai-overlay';
import { CHAI_BODY } from './chai-fonts';
import {
  BRASS, BRASS_DEEP, BRASS_LIGHT, CHAI, CHAI_DEEP, FROTH, GOLD, GOLD_LIGHT, KASAVU, TEAK_DEEP, rgba,
} from './chai-palette';

type Phase = 'init' | 'loading' | 'calib' | 'playing' | 'done';

export interface GameLayerProps {
  age: number;
  gender: string;
  onComplete: (result: GameResult) => void;
  /** Development preview: no camera, no pose model, a scripted player. */
  demo?: boolean;
}

/** Who is sitting, as the player gave it before the activity. */
export interface CurlLayerPlayer {
  age: number;
  gender?: string;
}

/** What a level hands the shared layer. */
export interface CurlLevelSpec<Raw extends { elapsedSec: number }> {
  gameId: string;
  gameName: string;
  levelNumber: number;
  levelName: string;
  /** The story moment shown once as the stall appears. */
  story: { title: string; line: string };
  script: CurlLevelScript;
  createActivityEngine: (cb: CurlRoundCallbacks<Raw>, opts: CurlRoundOptions, player: CurlLayerPlayer) => CurlRoundEngine;
  /** The layer's `rawScore` for a finished run. */
  rawScore: (raw: Raw) => number;
  /** A practice level (Level 1): "practice" on the plate and the slate. */
  practice: boolean;
  /** The line under the ending card's rows, finished or not, and the next level. */
  next: { done: string; notDone: string; label: string | null };
  /**
   * The counted levels' scene (Level 2 on). `trains`: seven in the morning,
   * the blue train standing for the first arm, the maroon one on the other
   * line for the second. `queue`: travellers queue for each glass and walk
   * off with it. `fullJug`: the jug steams and wears its weight on a tag.
   * `festival` (Level 3, the Onam rush): the big festival kettle in place of
   * the jug, the platform and the stall dressed for Onam, the Onam Special on
   * both lines, travellers in their festival clothes, petals thrown from each
   * full glass, and Maveli with a petal shower and the chenda at the finish.
   */
  scene?: { trains: boolean; queue: boolean; fullJug: boolean; festival?: boolean };
  /** The curl weight for the player, on the title plate and the jug's tag ("3.6 kg"), or null. */
  weightLabel?: (player: CurlLayerPlayer) => string | null;
  /** The ending card of a counted level; the practice card when absent. */
  ending?: (hud: CurlHud, player: CurlLayerPlayer) => EndingContent;
}

/** What a counted level's ending card shows. */
export interface EndingContent {
  eyebrow: string;
  title: string;
  stats: EndingStat[];
  /** The typical range, or the band (green, under the stats). */
  note: string | null;
  line: string;
  nextLabel: string | null;
  chip: string | null;
}

export interface ChaiGameLayerProps<Raw extends { elapsedSec: number }> extends GameLayerProps {
  spec: CurlLevelSpec<Raw>;
}

const STORY_MS = 4600;
/** How long a pour takes: the stream grows, runs, and is cut. */
const POUR_GROW_MS = 170;
const POUR_CUT_AT_MS = 900;
const POUR_CUT_MS = 260;
const POUR_DONE_MS = POUR_CUT_AT_MS + POUR_CUT_MS;
/** The jug starts to tip at this share of the lift, and is tipped this far at the top. */
const TIP_FROM = 0.68;
const TIP_DEG = 78;
const DROPS = 4;
const SPLASH_N = 14;

/** Development only: a URL flag such as `?debugPose=1`. */
function devFlag(name: string): boolean {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get(name) === '1';
}

/** Development only: the demo performer's options from the URL (`?demoHalf=4`, `?demoSwing=5`, `?demoFacing=1`, `?demoLost=8000:5000`). */
function demoOptions(): CurlPerformerOptions {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return {};
  const q = new URLSearchParams(window.location.search);
  const lost = q.get('demoLost');
  const [at, ms] = lost ? lost.split(':').map(Number) : [NaN, NaN];
  return {
    halfEvery: Number(q.get('demoHalf') ?? '') || undefined,
    swingEvery: Number(q.get('demoSwing') ?? '') || undefined,
    facing: q.get('demoFacing') === '1' ? 1 : -1,
    period: Number(q.get('demoPeriod') ?? '') || undefined,
    period2: Number(q.get('demoPeriod2') ?? '') || undefined,
    awayMs: Number(q.get('demoAway') ?? '') || undefined,
    neverSwitch: q.get('demoNeverSwitch') === '1',
    lostAt: Number.isFinite(at) && Number.isFinite(ms) ? { at, ms } : undefined,
  };
}

interface Rect { x: number; y: number; w: number; h: number }

/** Where the camera stage sits: the whole screen during the check, then the camera's own shape, centred. */
function stageRect(W: number, H: number, aspect: number, revealed: boolean): Rect {
  if (!revealed || !W || !H || !aspect) return { x: 0, y: 0, w: W, h: H };
  let w = Math.min(W, H * aspect);
  let h = w / aspect;
  if (h > H) {
    h = H;
    w = h * aspect;
  }
  return { x: (W - w) / 2, y: (H - h) / 2, w, h };
}

/** Everything placed round the player, in screen pixels. */
interface Scene extends StallLayout {
  glassX: number;
  glassH: number;
  glassW: number;
  /** Where served glasses stand: centre x, bottom y, scale. */
  slots: { x: number; y: number; s: number }[];
  jugH: number;
  clock: { x: number; size: number; hang: number };
  chettan: { x: number; y: number; w: number; h: number };
  guideSide: 'left' | 'right';
  slateSide: 'left' | 'right';
}

function computeScene(cal: CurlCalibration, W: number, H: number, rect: Rect, vf: VisibleFrame): Scene {
  const X = (x: number) => rect.x + toScreenX(x, vf, rect.w);
  const Y = (y: number) => rect.y + toScreenY(y, vf, rect.h);
  const trPx = Math.max(40, toScreenLen(cal.TR, vf, rect.h));
  const front: 1 | -1 = cal.facing === 1 ? -1 : 1;
  const sx = X(cal.shoulder.x);
  const nose = { x: X(cal.nose.x), y: Y(cal.nose.y) };
  const hipY = Y(cal.hip.y);
  const wristY = Y(cal.wrist.y);
  const headTop = nose.y - trPx * 0.5;
  const awningH = Math.max(30, Math.min(H * 0.12, 110, headTop - 10));
  const counterY = Math.max(H * 0.6, Math.min(H * 0.95, Math.max(hipY, wristY) + trPx * 0.22));
  const postW = Math.max(14, Math.min(34, W * 0.022));
  const backX = sx - front * trPx * 0.45;
  const backEdge = front > 0 ? 0 : W;
  const frontEdge = front > 0 ? W : 0;
  const inward = front;
  const glassH = Math.max(36, Math.min(130, trPx * 0.36));
  const glassW = glassH * 0.7;
  const glassX = Math.max(glassW + postW, Math.min(W - glassW - postW, sx + front * trPx * 0.92));
  // The tray runs from beside the glass to the front post; glasses stand in up to three rows.
  const trayX0 = glassX + front * glassW * 0.95;
  const trayX1 = frontEdge - front * (postW + 10);
  const slots: Scene['slots'] = [];
  const span = (trayX1 - trayX0) * front;
  if (span > glassW * 0.8) {
    for (let r = 0; r < 3; r++) {
      const s = 0.74 - r * 0.07;
      const step = glassW * s * 1.08;
      const n = Math.floor((span - glassW * s * 0.5) / step);
      for (let i = 0; i < n; i++) {
        slots.push({ x: trayX0 + front * (glassW * s * 0.55 + i * step + (r % 2) * step * 0.5), y: counterY - 1 - r * glassH * 0.1, s });
      }
    }
  }
  // The platform clock hangs on the back side, between the post and the player.
  const backRoom = Math.abs(backX - (backEdge + inward * postW));
  const titleBottom = 14 + (H < 520 ? 60 : 78);
  let size = Math.max(70, Math.min(150, H * 0.19, backRoom * 0.75));
  let cx = backEdge + inward * (postW + Math.max(size * 0.62, backRoom * 0.55));
  if ((cx - backX) * inward > -size * 0.55) cx = backX - inward * size * 0.6;
  let hang = Math.max(awningH, cx - size / 2 < 440 ? titleBottom + 6 : awningH);
  if (backRoom < size * 1.05) {
    // No room behind the player: a smaller clock on the awning, above the head.
    size = Math.max(56, Math.min(size, headTop - awningH * 0.3));
    cx = Math.max(size, Math.min(W - size, sx));
    hang = Math.max(4, awningH * 0.25);
  }
  // Chettan stands at the front edge, behind the counter, his waist at its top.
  const chH = Math.min(trPx * 3.3 * 0.86, H * 1.15);
  const chW = (chH * 220) / 480;
  let chX = frontEdge - (front > 0 ? chW * 0.72 : chW * 0.28);
  const glassFar = glassX + front * glassW * 0.8;
  if (front > 0 && chX < glassFar) chX = Math.min(glassFar, W - chW * 0.45);
  if (front < 0 && chX + chW > glassFar) chX = Math.max(glassFar - chW, -chW * 0.55);
  const chY = counterY - chH * (250 / 480);
  const bulbX = sx + front * Math.max(trPx * 0.9, Math.abs(frontEdge - sx) * 0.42);
  return {
    W, H, awningH, counterY, front, backX, shoulderX: sx, trPx, trayX0, trayX1,
    avoidX0: cx - size * 0.7, avoidX1: cx + size * 0.7, bulbX,
    glassX, glassH, glassW, slots, jugH: Math.max(36, Math.min(150, trPx * 0.42)),
    clock: { x: cx, size, hang },
    chettan: { x: chX, y: chY, w: chW, h: chH },
    guideSide: front > 0 ? 'left' : 'right',
    slateSide: front > 0 ? 'right' : 'left',
  };
}

/** The ribbon of a falling stream along a quadratic curve, from `b` to `e` of the way. */
function ribbon(p0: { x: number; y: number }, c: { x: number; y: number }, p1: { x: number; y: number }, b: number, e: number, w0: number, w1: number): { body: string; core: string } {
  const N = 16;
  const L: string[] = [];
  const R: string[] = [];
  const C: string[] = [];
  for (let i = 0; i <= N; i++) {
    const t = b + ((e - b) * i) / N;
    const u = 1 - t;
    const x = u * u * p0.x + 2 * u * t * c.x + t * t * p1.x;
    const y = u * u * p0.y + 2 * u * t * c.y + t * t * p1.y;
    const dx = 2 * u * (c.x - p0.x) + 2 * t * (p1.x - c.x);
    const dy = 2 * u * (c.y - p0.y) + 2 * t * (p1.y - c.y);
    const l = Math.max(1e-6, Math.hypot(dx, dy));
    const w = (w0 + (w1 - w0) * t) / 2;
    const nx = -dy / l;
    const ny = dx / l;
    L.push(`${(x + nx * w).toFixed(1)} ${(y + ny * w).toFixed(1)}`);
    R.push(`${(x - nx * w).toFixed(1)} ${(y - ny * w).toFixed(1)}`);
    C.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return { body: `M${L.join(' L ')} L ${R.reverse().join(' L ')} Z`, core: `M${C.join(' L ')}` };
}

/** A smooth 0..1 step. */
function smooth(a: number, b: number, v: number): number {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** The brass tea jug, held by its handle at (0, 0), drawn facing right in a 100-unit box. */
function JugArt({ full = false, tag = null, steamRef }: { full?: boolean; tag?: string | null; steamRef?: React.Ref<SVGGElement> }) {
  return (
    <g>
      <defs>
        <linearGradient id="cg-jug" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={BRASS_DEEP} />
          <stop offset="0.28" stopColor={BRASS_LIGHT} />
          <stop offset="0.55" stopColor={BRASS} />
          <stop offset="1" stopColor={BRASS_DEEP} />
        </linearGradient>
      </defs>
      <ellipse cx={30} cy={48} rx={30} ry={6} fill="rgba(30, 14, 6, 0.18)" />
      {/* the handle in the hand */}
      <path d="M8 -30 C -16 -30 -18 26 6 26" stroke={BRASS_DEEP} strokeWidth={8} fill="none" strokeLinecap="round" />
      <path d="M8 -30 C -12 -30 -14 22 6 24" stroke={BRASS_LIGHT} strokeWidth={2.2} fill="none" strokeLinecap="round" opacity={0.7} />
      {/* the body, flaring at the lip, with its spout */}
      <path d="M6 -40 L 56 -40 L 66 -50 L 70 -44 C 64 -40 60 -36 60 -30 C 62 0 60 26 54 44 L 10 44 C 4 26 2 0 6 -40 Z" fill="url(#cg-jug)" stroke={BRASS_DEEP} strokeWidth={1.6} strokeLinejoin="round" />
      <path d="M4 -44 L 58 -44 L 58 -38 L 6 -38 Z" fill={BRASS_LIGHT} stroke={BRASS_DEEP} strokeWidth={1.2} />
      <path d="M6 -6 L 60 -6 M8 30 L 57 30" stroke={BRASS_DEEP} strokeWidth={2} opacity={0.55} />
      <path d="M16 -32 C 14 -10 14 14 18 38" stroke="rgba(255, 250, 225, 0.75)" strokeWidth={5} strokeLinecap="round" fill="none" />
      {full ? (
        <g>
          {/* full to the brim: the tea and its froth at the lip, and steam over it */}
          <ellipse cx={31} cy={-44} rx={25} ry={3.4} fill={CHAI_DEEP} />
          <ellipse cx={31} cy={-44.5} rx={20} ry={2.4} fill={FROTH} opacity={0.9} />
          <g ref={steamRef}>
            <Steam x={30} y={-60} s={0.55} n={3} spread={16} />
          </g>
        </g>
      ) : null}
      {tag ? (
        <g>
          {/* the weight on a brass tag, tied to the handle */}
          <path d="M-8 -22 C -18 -14 -20 -2 -16 6" stroke={TEAK_DEEP} strokeWidth={1.4} fill="none" />
          <circle cx={-16} cy={16} r={12} fill={BRASS_LIGHT} stroke={BRASS_DEEP} strokeWidth={1.6} />
          <circle cx={-16} cy={6} r={1.6} fill={BRASS_DEEP} />
          <text x={-16} y={20} textAnchor="middle" fontFamily={CHAI_BODY} fontWeight={800} fontSize={8} fill={TEAK_DEEP}>{tag.replace(' kg', '')}</text>
          <text x={-16} y={11.5} textAnchor="middle" fontFamily={CHAI_BODY} fontWeight={800} fontSize={4.6} fill={TEAK_DEEP} letterSpacing={0.4}>KG</text>
        </g>
      ) : null}
    </g>
  );
}

/** A tea glass, its bottom centre at (0, 0), `h` tall (served on the tray). */
function ServedGlass({ h, full = true }: { h: number; full?: boolean }) {
  const w = h * 0.7;
  return (
    <svg viewBox={`${-w / 2 - 4} ${-h - 4} ${w + 8} ${h + 8}`} width={w + 8} height={h + 8} style={{ overflow: 'visible', display: 'block' }} aria-hidden="true">
      <ellipse cx={0} cy={0} rx={w * 0.5} ry={h * 0.05} fill="rgba(30, 14, 6, 0.25)" />
      {full ? (
        <>
          <path d={`M${-w / 2 + 2} ${-h * 0.86} L ${w / 2 - 2} ${-h * 0.86} L ${w * 0.38} 0 L ${-w * 0.38} 0 Z`} fill={CHAI} />
          <path d={`M${-w / 2 + 2} ${-h * 0.86} L ${w / 2 - 2} ${-h * 0.86} L ${w / 2 - 3} ${-h * 0.72} L ${-w / 2 + 3} ${-h * 0.72} Z`} fill={FROTH} />
        </>
      ) : null}
      <path d={`M${-w / 2} ${-h} L ${w / 2} ${-h} L ${w * 0.39} 0 L ${-w * 0.39} 0 Z`} fill="rgba(235, 248, 250, 0.16)" stroke="rgba(255,255,255,0.9)" strokeWidth={Math.max(1.4, h * 0.03)} strokeLinejoin="round" />
      <path d={`M${-w * 0.36} ${-h * 0.9} L ${-w * 0.3} ${-h * 0.08}`} stroke="rgba(255,255,255,0.6)" strokeWidth={Math.max(1.6, h * 0.05)} strokeLinecap="round" />
    </svg>
  );
}

export function ChaiGameLayer<Raw extends { elapsedSec: number }>({ spec, age, gender, onComplete, demo = false }: ChaiGameLayerProps<Raw>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const figureRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  // The pour, drawn every frame.
  const jugRef = useRef<SVGGElement>(null);
  const streamRef = useRef<SVGPathElement>(null);
  const streamCoreRef = useRef<SVGPathElement>(null);
  const teaRef = useRef<SVGRectElement>(null);
  const frothRef = useRef<SVGRectElement>(null);
  const glassRef = useRef<SVGGElement>(null);
  const glassSteamRef = useRef<SVGGElement>(null);
  const arcTrackRef = useRef<SVGPathElement>(null);
  const arcFillRef = useRef<SVGPathElement>(null);
  const arcDotRef = useRef<SVGCircleElement>(null);
  const arcTickRef = useRef<SVGCircleElement>(null);
  const arcGroupRef = useRef<SVGGElement>(null);
  const dropRefs = useRef<(SVGCircleElement | null)[]>([]);
  const splashRefs = useRef<(SVGCircleElement | null)[]>([]);
  const puddleRef = useRef<SVGEllipseElement>(null);
  const jugSteamRef = useRef<SVGGElement>(null);

  /** Level 3: the big festival kettle, drawn larger, its spout further out. */
  const kettle = !!spec.scene?.festival;
  const spoutAt = kettle ? KETTLE_SPOUT : JUG_SPOUT;
  const vesselScale = kettle ? KETTLE_SCALE : 1;

  const onCompleteRef = useRef(onComplete);
  useEffect(() => { onCompleteRef.current = onComplete; });
  const playerRef = useRef<CurlLayerPlayer>({ age, gender });
  const viewRef = useRef<CurlView | null>(null);
  const hudRef = useRef<CurlHud>(initialCurlHud(spec.script));
  const phaseRef = useRef<Phase>('init');
  const revealRef = useRef<{ on: boolean; at: number }>({ on: false, at: 0 });
  const frameRef = useRef<{ w: number; h: number }>({ w: demo ? DEMO_FRAME.w : 0, h: demo ? DEMO_FRAME.h : 0 });
  const sceneRef = useRef<Scene | null>(null);
  /** The pour in progress (or splash, or dribble), started on the real clock. */
  const pourRef = useRef<{ kind: CurlEventKind; at: number; served: boolean } | null>(null);
  const glassAppearRef = useRef(0);

  const [phase, setPhaseState] = useState<Phase>('init');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [calibMsg, setCalibMsg] = useState('Setting up the camera…');
  const [calibProgress, setCalibProgress] = useState(0);
  const [calibTimeout, setCalibTimeout] = useState(false);
  const [hud, setHud] = useState<CurlHud>(hudRef.current);
  const [size, setSize] = useState({ W: 0, H: 0 });
  const [aspect, setAspect] = useState(demo ? DEMO_FRAME.w / DEMO_FRAME.h : 16 / 9);
  const [revealed, setRevealed] = useState(false);
  const [storyOn, setStoryOn] = useState(false);
  const [cal, setCal] = useState<CurlCalibration | null>(null);
  const [served, setServed] = useState(0);
  const [toast, setToast] = useState<{ kind: CurlEventKind; k: number } | null>(null);
  /** Glasses served before this arm's turn (the queue counts from here). */
  const [armBase, setArmBase] = useState(0);
  const servedRef = useRef(0);
  useEffect(() => { servedRef.current = served; }, [served]);

  const setPhase = (p: Phase) => { phaseRef.current = p; setPhaseState(p); };

  // The size of the screen.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const measure = () => setSize({ W: el.clientWidth, H: el.clientHeight });
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener('resize', measure);
    return () => { ro?.disconnect(); window.removeEventListener('resize', measure); };
  }, []);

  const { W, H } = size;
  const rect = stageRect(W, H, aspect, revealed);
  const scene = useMemo<Scene | null>(() => {
    if (!cal || !revealed || !W || !H) return null;
    const fw = frameRef.current.w;
    const fh = frameRef.current.h;
    const vf = fw && fh ? visibleFrame(fw, fh, rect.w, rect.h) : FULL_FRAME;
    return computeScene(cal, W, H, rect, vf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cal, revealed, W, H, rect.x, rect.y, rect.w, rect.h]);
  useEffect(() => { sceneRef.current = scene; }, [scene]);

  // A curl event: start the pour (or the dribble, or the splash), and the word over the glass.
  const lastEventRef = useRef(0);
  useEffect(() => {
    if (hud.eventKey === lastEventRef.current || !hud.lastEvent) return;
    lastEventRef.current = hud.eventKey;
    const kind = hud.lastEvent;
    if (kind === 'shortBottom') {
      setToast({ kind, k: hud.eventKey });
      return;
    }
    // A pour still running is finished at once: its glass is served.
    const prev = pourRef.current;
    if (prev && (prev.kind === 'pour' || prev.kind === 'late') && !prev.served) {
      prev.served = true;
      setServed(n => n + 1);
      glassAppearRef.current = performance.now();
    }
    pourRef.current = { kind, at: performance.now(), served: false };
    setToast({ kind, k: hud.eventKey });
  }, [hud.eventKey, hud.lastEvent]);

  // Onam: the chenda's flourish once, as a finished round ends.
  const chendaRef = useRef(false);
  useEffect(() => {
    if (!kettle || chendaRef.current || hud.stage !== 'ending' || hud.completed !== true) return;
    chendaRef.current = true;
    const t = setTimeout(() => sfxChendaRoll(), 500);
    return () => clearTimeout(t);
  }, [kettle, hud.stage, hud.completed]);

  // ── camera, pose model, engines, and the per-frame picture ──────────────
  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let poseLandmarker: any = null;
    let stream: MediaStream | null = null;
    let animFrameId: number | null = null;
    let paintId: number | null = null;
    let detecting = false;
    let frameCallback: CurlFrameCallback | null = null;
    let lastLandmarks: Lm[] | null = null;
    let lastVideoTime = -1;
    let storyTimer: ReturnType<typeof setTimeout> | null = null;
    const performer = demo ? createCurlPerformer({ ...demoOptions(), aspect: DEMO_FRAME.w / DEMO_FRAME.h }) : null;
    const engines: { calib?: CurlCalibrationEngine; activity?: CurlRoundEngine } = {};

    // ── the per-frame picture ───────────────────────────────────────────
    const pts = { s: { x: 0, y: 0 }, e: { x: 0, y: 0 }, w: { x: 0, y: 0 }, h: { x: 0, y: 0 }, n: { x: 0, y: 0 }, ok: false };
    const win = { cx: 0, cy: 0, rx: 0, ry: 0 };
    let tilt = 0;
    let lastPaint = 0;
    let wasRevealed = false;
    let lastMask = '';
    const drops: { x: number; y: number; t0: number }[] = [];
    const splash: { x: number; y: number; vx: number; vy: number; r: number }[] = [];
    let splashAt = -1;
    let dribbleKey = -1;

    function geom() {
      const root = rootRef.current;
      const stage = stageRef.current;
      if (!root || !stage) return null;
      const rr = root.getBoundingClientRect();
      const sr = stage.getBoundingClientRect();
      const fw = frameRef.current.w;
      const fh = frameRef.current.h;
      const vf: VisibleFrame = fw && fh ? visibleFrame(fw, fh, sr.width, sr.height) : FULL_FRAME;
      return { W: rr.width, H: rr.height, sx: sr.left - rr.left, sy: sr.top - rr.top, sw: sr.width, sh: sr.height, vf };
    }

    function hide(el: Element | null | undefined) {
      el?.setAttribute('visibility', 'hidden');
    }
    function show(el: Element | null | undefined) {
      el?.setAttribute('visibility', 'visible');
    }

    function paint(now: number) {
      paintId = requestAnimationFrame(paint);
      const dt = lastPaint ? Math.min(80, now - lastPaint) : 16;
      lastPaint = now;
      const g = geom();
      const stage = stageRef.current;
      if (!g || !stage) return;
      const view = viewRef.current;
      const sc = sceneRef.current;
      const fresh = !!view && view.seen && now - view.at < 600;

      // The arm on screen, smoothed lightly so the jug never jitters.
      if (fresh && view) {
        const map = (p: { x: number; y: number }) => ({ x: g.sx + toScreenX(p.x, g.vf, g.sw), y: g.sy + toScreenY(p.y, g.vf, g.sh) });
        const k = pts.ok ? 1 - Math.exp(-dt / 45) : 1;
        const step = (o: { x: number; y: number }, p: { x: number; y: number }) => { o.x += (p.x - o.x) * k; o.y += (p.y - o.y) * k; };
        step(pts.s, map(view.shoulder));
        step(pts.e, map(view.elbow));
        step(pts.w, map(view.hand));
        step(pts.h, map(view.hip));
        step(pts.n, map(view.nose));
        pts.ok = true;
      }

      // ── the window round the player ─────────────────────────────────
      const revealedNow = revealRef.current.on;
      if (!revealedNow) {
        stage.style.webkitMaskImage = '';
        stage.style.maskImage = '';
        lastMask = '';
        wasRevealed = false;
      } else if (sc) {
        if (!wasRevealed) {
          wasRevealed = true;
          win.cx = g.sw / 2;
          win.cy = g.sh / 2;
          win.rx = Math.max(g.sw, g.sh);
          win.ry = Math.max(g.sw, g.sh);
        }
        const since = now - revealRef.current.at;
        const kR = 1 - Math.exp(-dt / (since < 2200 ? 520 : 260));
        const kP = 1 - Math.exp(-dt / 180);
        const tr = sc.trPx;
        const sx = pts.ok ? pts.s.x : sc.shoulderX;
        const ny = pts.ok ? pts.n.y : sc.counterY - tr * 1.6;
        const top = ny - tr * 0.62;
        const bottom = sc.counterY + tr * 0.08;
        const cx = sx + sc.front * tr * 0.2 - g.sx;
        const cy = (top + bottom) / 2 - g.sy;
        const ry = ((bottom - top) / 2) * 1.14;
        const rx = Math.min(g.sw * 0.62, Math.max(tr * 1.3, ry * 0.66));
        win.cx += (cx - win.cx) * kP;
        win.cy += (cy - win.cy) * kP;
        win.rx += (rx - win.rx) * kR;
        win.ry += (ry - win.ry) * kR;
        const mask = `radial-gradient(${win.rx.toFixed(0)}px ${win.ry.toFixed(0)}px at ${win.cx.toFixed(0)}px ${win.cy.toFixed(0)}px, #000 0%, #000 58%, rgba(0,0,0,0.6) 76%, rgba(0,0,0,0.16) 90%, rgba(0,0,0,0) 100%), `
          + 'linear-gradient(180deg, transparent 0%, #000 5%, #000 95%, transparent 100%), '
          + 'linear-gradient(90deg, transparent 0%, #000 4%, #000 96%, transparent 100%)';
        if (mask !== lastMask) {
          lastMask = mask;
          stage.style.webkitMaskImage = mask;
          stage.style.maskImage = mask;
          stage.style.setProperty('-webkit-mask-composite', 'source-in, source-in');
          stage.style.setProperty('mask-composite', 'intersect, intersect');
        }
        const glow = glowRef.current;
        if (glow) {
          glow.style.transform = `translate(${(g.sx + win.cx - win.rx * 1.2).toFixed(1)}px, ${(g.sy + win.cy - win.ry * 1.08).toFixed(1)}px)`;
          glow.style.width = `${(win.rx * 2.4).toFixed(1)}px`;
          glow.style.height = `${(win.ry * 2.16).toFixed(1)}px`;
        }
      }

      if (!sc) return;
      const stageNow = view?.stage ?? hudRef.current.stage;
      const armStage = stageNow === 'ready' || stageNow === 'count' || stageNow === 'pour' || stageNow === 'time';
      const front = sc.front;
      const jugS = (sc.jugH / 100) * vesselScale;

      // ── the arc round the elbow: how far the curl has come ─────────
      const arcOn = armStage && stageNow !== 'time' && pts.ok && fresh;
      if (arcOn) {
        show(arcGroupRef.current);
        const ex = pts.e.x;
        const ey = pts.e.y;
        const R = Math.max(18, Math.hypot(pts.w.x - ex, pts.w.y - ey) * 0.62);
        const base = Math.atan2(ey - pts.s.y, ex - pts.s.x);
        const at = (phi: number) => {
          const a = base - front * phi;
          return { x: ex + R * Math.cos(a), y: ey + R * Math.sin(a) };
        };
        const fullPhi = ((180 - FULL_DEG) * Math.PI) / 180;
        const maxPhi = fullPhi + 0.32;
        const sweep = front > 0 ? 0 : 1;
        const p0 = at(0);
        const pm = at(maxPhi);
        arcTrackRef.current?.setAttribute('d', `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)} A ${R.toFixed(1)} ${R.toFixed(1)} 0 0 ${sweep} ${pm.x.toFixed(1)} ${pm.y.toFixed(1)}`);
        const ang = view?.angle;
        const phi = ang == null ? 0 : Math.max(0, Math.min(maxPhi, ((180 - ang) * Math.PI) / 180));
        const pc = at(Math.max(0.001, phi));
        arcFillRef.current?.setAttribute('d', `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)} A ${R.toFixed(1)} ${R.toFixed(1)} 0 0 ${sweep} ${pc.x.toFixed(1)} ${pc.y.toFixed(1)}`);
        const full = phi >= fullPhi;
        arcFillRef.current?.setAttribute('stroke', full ? GOLD_LIGHT : rgba(KASAVU, 0.92));
        arcDotRef.current?.setAttribute('cx', pc.x.toFixed(1));
        arcDotRef.current?.setAttribute('cy', pc.y.toFixed(1));
        arcDotRef.current?.setAttribute('fill', full ? GOLD : KASAVU);
        const pf = at(fullPhi);
        arcTickRef.current?.setAttribute('cx', pf.x.toFixed(1));
        arcTickRef.current?.setAttribute('cy', pf.y.toFixed(1));
        arcTickRef.current?.setAttribute('r', (full ? 7 : 5).toFixed(0));
        arcTickRef.current?.setAttribute('fill', full ? GOLD : 'rgba(255, 244, 214, 0.25)');
      } else {
        hide(arcGroupRef.current);
      }

      // ── the jug in the hand ───────────────────────────────────────
      const jugOn = armStage && pts.ok && (fresh || stageNow === 'time');
      const lift = view?.lift ?? 0;
      const pour = pourRef.current;
      const pourT = pour ? now - pour.at : 1e9;
      const pouring = !!pour && (pour.kind === 'pour' || pour.kind === 'late') && pourT < POUR_DONE_MS;
      // Tipped at the top, and held tipped while the stream runs.
      const tipTarget = (pouring ? Math.max(smooth(TIP_FROM, 1, lift), pourT < POUR_CUT_AT_MS ? 0.92 : 0.4) : smooth(TIP_FROM, 1, lift)) * TIP_DEG;
      tilt += (tipTarget - tilt) * (1 - Math.exp(-dt / 70));
      const jug = jugRef.current;
      if (jug) {
        if (jugOn) {
          show(jug);
          jug.setAttribute('transform', `translate(${pts.w.x.toFixed(1)} ${pts.w.y.toFixed(1)}) scale(${front} 1) rotate(${tilt.toFixed(1)}) scale(${jugS.toFixed(3)})`);
          jugSteamRef.current?.setAttribute('opacity', Math.max(0, 1 - tilt / 22).toFixed(2));
        } else hide(jug);
      }
      // The spout's tip on screen.
      const tr = (tilt * Math.PI) / 180;
      const lx = spoutAt.x * jugS;
      const ly = spoutAt.y * jugS;
      const spout = {
        x: pts.w.x + front * (lx * Math.cos(tr) - ly * Math.sin(tr)),
        y: pts.w.y + (lx * Math.sin(tr) + ly * Math.cos(tr)),
      };

      // ── the glass on the counter ──────────────────────────────────
      const gx = sc.glassX;
      const gb = sc.counterY - 1;
      const gh = sc.glassH;
      const glassTop = gb - gh;
      const appear = smooth(0, 380, now - glassAppearRef.current);
      glassRef.current?.setAttribute('opacity', appear.toFixed(2));
      glassRef.current?.setAttribute('transform', `translate(${gx.toFixed(1)} ${gb.toFixed(1)}) scale(${(0.8 + 0.2 * appear).toFixed(3)}) translate(${(-gx).toFixed(1)} ${(-gb).toFixed(1)})`);
      let level = 0;
      if (pour && (pour.kind === 'pour' || pour.kind === 'late')) {
        level = smooth(110, POUR_CUT_AT_MS + 80, pourT) * 0.86;
        if (pourT >= POUR_DONE_MS + 260 && !pour.served) {
          // Served: the full glass goes along the tray and a fresh one is set down.
          pour.served = true;
          setServed(n => n + 1);
          glassAppearRef.current = now;
          level = 0;
        } else if (pour.served) level = 0;
      }
      const tea = teaRef.current;
      const froth = frothRef.current;
      if (tea && froth) {
        const th = level * gh;
        tea.setAttribute('y', (gb - th).toFixed(1));
        tea.setAttribute('height', th.toFixed(1));
        const fh = Math.min(th, gh * 0.18 * smooth(0.25, 0.86, level));
        froth.setAttribute('y', (gb - th).toFixed(1));
        froth.setAttribute('height', fh.toFixed(1));
      }
      glassSteamRef.current?.setAttribute('opacity', (level > 0.7 ? 1 : 0).toString());

      // ── the stream ────────────────────────────────────────────────
      const body = streamRef.current;
      const core = streamCoreRef.current;
      if (body && core) {
        const kind = pour?.kind;
        const streamOn = !!pour && (kind === 'pour' || kind === 'late' || kind === 'splash') && pourT < (kind === 'splash' ? 260 : POUR_DONE_MS) && jugOn;
        if (streamOn && pour) {
          const e = Math.min(1, pourT / POUR_GROW_MS);
          const b = kind === 'splash' ? 0 : smooth(POUR_CUT_AT_MS, POUR_DONE_MS, pourT);
          const end = kind === 'splash'
            ? { x: spout.x + front * sc.trPx * 0.35, y: spout.y + sc.trPx * 0.12 }
            : { x: gx, y: glassTop + gh * 0.12 };
          const c = { x: spout.x + (end.x - spout.x) * 0.78, y: spout.y + (end.y - spout.y) * 0.12 };
          const w0 = Math.max(7, sc.jugH * 0.13);
          const w1 = Math.max(4.5, sc.jugH * 0.075);
          const rb = ribbon(spout, c, end, b, kind === 'splash' ? Math.min(e, 0.7) : e, w0, w1);
          body.setAttribute('d', rb.body);
          core.setAttribute('d', rb.core);
          core.setAttribute('stroke-dashoffset', (-now * 0.16).toFixed(1));
          show(body);
          show(core);
        } else {
          hide(body);
          hide(core);
        }
      }

      // ── a half lift: a few drops fall from the lip ────────────────
      if (pour && pour.kind === 'dribble' && dribbleKey !== pour.at) {
        dribbleKey = pour.at;
        drops.length = 0;
        for (let i = 0; i < DROPS; i++) drops.push({ x: spout.x + front * i * 1.5, y: spout.y, t0: now + i * 120 });
      }
      dropRefs.current.forEach((el, i) => {
        const d = drops[i];
        if (!el || !d || now < d.t0) { hide(el); return; }
        const t = (now - d.t0) / 1000;
        const y = d.y + 0.5 * 2400 * t * t;
        if (y > sc.counterY) { hide(el); return; }
        show(el);
        el.setAttribute('cx', d.x.toFixed(1));
        el.setAttribute('cy', y.toFixed(1));
        el.setAttribute('r', Math.max(2.5, sc.jugH * 0.035).toFixed(1));
      });

      // ── a swinging arm: the tea splashes ──────────────────────────
      if (pour && pour.kind === 'splash' && splashAt !== pour.at && pourT >= 120) {
        splashAt = pour.at;
        splash.length = 0;
        const origin = { x: spout.x + front * sc.trPx * 0.22, y: spout.y + sc.trPx * 0.08 };
        for (let i = 0; i < SPLASH_N; i++) {
          const a = -Math.PI * (0.1 + 0.8 * Math.random());
          const v = 160 + Math.random() * 360;
          splash.push({ x: origin.x, y: origin.y, vx: Math.cos(a) * v * (Math.random() < 0.75 ? front : -front), vy: Math.sin(a) * v, r: Math.max(2.4, sc.jugH * (0.025 + Math.random() * 0.03)) });
        }
      }
      const splashT = pour && pour.kind === 'splash' ? (now - pour.at - 120) / 1000 : -1;
      splashRefs.current.forEach((el, i) => {
        const p = splash[i];
        if (!el || !p || splashT < 0 || splashT > 1.4) { hide(el); return; }
        const x = p.x + p.vx * splashT;
        const y = Math.min(sc.counterY, p.y + p.vy * splashT + 0.5 * 1600 * splashT * splashT);
        show(el);
        el.setAttribute('cx', x.toFixed(1));
        el.setAttribute('cy', y.toFixed(1));
        el.setAttribute('r', p.r.toFixed(1));
        el.setAttribute('opacity', (1 - smooth(0.8, 1.4, splashT)).toFixed(2));
      });
      const puddle = puddleRef.current;
      if (puddle) {
        if (splashT >= 0.2 && splashT < 2.6) {
          show(puddle);
          puddle.setAttribute('cx', (spout.x + front * sc.trPx * 0.4).toFixed(1));
          puddle.setAttribute('cy', (sc.counterY + 2).toFixed(1));
          puddle.setAttribute('rx', (sc.trPx * 0.32 * smooth(0.2, 0.6, splashT)).toFixed(1));
          puddle.setAttribute('ry', (sc.trPx * 0.035).toFixed(1));
          puddle.setAttribute('opacity', (0.75 * (1 - smooth(1.6, 2.6, splashT))).toFixed(2));
        } else hide(puddle);
      }
    }
    paintId = requestAnimationFrame(paint);

    // ── detection ────────────────────────────────────────────────────────
    function detectFrame() {
      if (!detecting) return;
      animFrameId = requestAnimationFrame(detectFrame);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      if (performer) {
        const h = hudRef.current;
        const lm = performer.frame({
          mode: phaseRef.current === 'calib' ? 'calib' : 'play',
          stage: phaseRef.current === 'playing' ? h.stage : null,
          now: performance.now(),
        });
        const fig = figureRef.current?.getContext('2d');
        if (fig) drawSeatedFigure(fig, lm, DEMO_FRAME.w, DEMO_FRAME.h);
        frameCallback?.(lm, ctx, canvas.width, canvas.height);
        return;
      }
      const video = videoRef.current;
      if (!poseLandmarker || !video || video.readyState < 2) {
        frameCallback?.(null, ctx, canvas.width, canvas.height);
        return;
      }
      // One detection per new camera frame.
      if (video.currentTime === lastVideoTime) return;
      lastVideoTime = video.currentTime;
      try {
        const result = poseLandmarker.detectForVideo(video, performance.now());
        const got = result?.landmarks?.length > 0;
        if (got) lastLandmarks = result.landmarks[0];
        frameCallback?.(got ? lastLandmarks : null, ctx, canvas.width, canvas.height);
      } catch {
        frameCallback?.(null, ctx, canvas.width, canvas.height);
      }
    }

    function startDetLoop(cb: CurlFrameCallback) {
      frameCallback = cb;
      if (detecting) return;
      detecting = true;
      lastVideoTime = -1;
      detectFrame();
    }
    function stopDetLoop() {
      detecting = false;
      frameCallback = null;
      if (animFrameId !== null) { cancelAnimationFrame(animFrameId); animFrameId = null; }
    }

    function pushVisibleFrame() {
      const fw = frameRef.current.w;
      const fh = frameRef.current.h;
      const root = rootRef.current;
      if (!fw || !fh || !root) return;
      // During the camera check the picture fills the screen (object-cover).
      engines.calib?.setVisibleFrame(visibleFrame(fw, fh, root.clientWidth, root.clientHeight));
    }

    function finishGame(rawData: Raw) {
      if (!alive) return;
      stopDetLoop();
      stopStation();
      releaseWakeLock();
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      setPhase('done');
      onCompleteRef.current({
        rawScore: spec.rawScore(rawData),
        duration: Math.round(rawData.elapsedSec),
        rawData: rawData as unknown as Record<string, unknown>,
      });
    }

    engines.calib = createCurlCalibrationEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onMessageUpdate: msg => { if (alive) setCalibMsg(msg); },
      onChecklistUpdate: () => {},
      onProgressUpdate: frac => { if (alive) setCalibProgress(frac); },
      onTimeout: () => { if (alive) setCalibTimeout(true); },
      onLocked: () => {},
      onComplete: (c: CurlCalibration) => {
        if (!alive) return;
        setCal(c);
        setPhase('playing');
        revealRef.current = { on: true, at: performance.now() };
        glassAppearRef.current = performance.now() + 1400;
        setRevealed(true);
        setStoryOn(true);
        if (storyTimer) clearTimeout(storyTimer);
        storyTimer = setTimeout(() => { if (alive) setStoryOn(false); }, STORY_MS);
        startStation();
        acquireWakeLock();
        engines.activity!.startGame(c);
      },
    });

    engines.activity = spec.createActivityEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onHUDUpdate: h => {
        hudRef.current = h;
        if (alive) setHud(h);
      },
      onView: v => { viewRef.current = v; },
      onArm: c => {
        if (!alive) return;
        // The other arm's turn: the stall turns to face it, and a fresh queue forms.
        setArmBase(servedRef.current);
        glassAppearRef.current = performance.now() + 500;
        setCal(c);
      },
      onComplete: raw => { if (alive) finishGame(raw); },
    }, { debugPose: devFlag('debugPose') }, playerRef.current);

    async function init() {
      setPhase('loading');
      if (demo) {
        const canvas = canvasRef.current;
        if (canvas) { canvas.width = DEMO_FRAME.w; canvas.height = DEMO_FRAME.h; }
        frameRef.current = { w: DEMO_FRAME.w, h: DEMO_FRAME.h };
        pushVisibleFrame();
        setPhase('calib');
        setCalibMsg('Sit side-on to the phone, about two metres away.');
        engines.calib!.start();
        return;
      }
      try {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } } });
        }
        if (!alive) { stream?.getTracks().forEach(t => t.stop()); return; }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await new Promise<void>(r => { video.onloadedmetadata = () => { video.play().catch(() => {}); r(); }; });
        const canvas = canvasRef.current;
        const adopt = () => {
          if (!video.videoWidth || !video.videoHeight) return;
          if (canvas) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
          frameRef.current = { w: video.videoWidth, h: video.videoHeight };
          setAspect(video.videoWidth / video.videoHeight);
          pushVisibleFrame();
        };
        adopt();
        // The picture changes shape when the phone is turned.
        video.onresize = adopt;
        if (!alive) return;

        setCalibMsg('Loading the pose model…');
        const { PoseLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
        if (!alive) return;
        const resolver = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
        if (!alive) return;
        const make = (delegate: 'GPU' | 'CPU') => PoseLandmarker.createFromOptions(resolver, {
          baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
            delegate,
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
        try {
          poseLandmarker = await make('GPU');
        } catch {
          // Some phones refuse the GPU path; the CPU one is slower but works.
          poseLandmarker = await make('CPU');
        }
        if (!alive) return;
        setPhase('calib');
        setCalibMsg('Sit side-on to the phone, about two metres away.');
        engines.calib!.start();
      } catch (err) {
        console.error(`[ArmCurlL${spec.levelNumber}] Init failed:`, err);
        if (alive) setCameraError('Camera access denied or unavailable. Please allow camera access and try again.');
      }
    }

    window.addEventListener('resize', pushVisibleFrame);
    window.addEventListener('orientationchange', pushVisibleFrame);
    init();
    return () => {
      alive = false;
      window.removeEventListener('resize', pushVisibleFrame);
      window.removeEventListener('orientationchange', pushVisibleFrame);
      if (storyTimer) clearTimeout(storyTimer);
      engines.calib?.stop();
      engines.activity?.stop();
      stopDetLoop();
      if (paintId !== null) cancelAnimationFrame(paintId);
      cancelAllSpeech();
      stopStation();
      releaseWakeLock();
      try { poseLandmarker?.close?.(); } catch { /* already closed */ }
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const portraitScreen = W > 0 && H > 0 && W / H < 0.9;
  const compact = H < 560 || W < 760;
  const playing = phase === 'playing' || phase === 'done';
  const showCalib = (phase === 'init' || phase === 'loading' || phase === 'calib') && !cameraError;
  const stage = hud.stage;
  const ending = stage === 'ending';
  const recentEvent = hud.lastEvent && pourRef.current && typeof performance !== 'undefined' ? performance.now() - pourRef.current.at : 1e9;
  const chettanPose: ChettanPose = stage === 'switch' ? 'rest' : stage === 'show' ? 'show'
    : ending ? (hud.completed ? 'cheer' : 'rest')
      : hud.lastEvent === 'pour' && recentEvent < 1400 ? 'cheer'
        : (hud.lastEvent === 'splash' || hud.lastEvent === 'dribble' || hud.lastEvent === 'shortBottom') && recentEvent < 2200 ? 'point'
          : 'watch';
  const showGuide = playing && !storyOn && !ending && stage !== 'intro' && stage !== 'switch';
  const switching = stage === 'switch';
  const sceneOpt = spec.scene;
  const nearTrain: TrainMotion | null = !sceneOpt?.trains ? null : hud.armNo >= 2 ? null : switching || (ending && hud.arms > 1) ? 'leave' : 'arrive';
  const farTrain: TrainMotion | null = !sceneOpt?.trains ? null : switching || hud.armNo >= 2 ? 'arrive' : null;
  const weightLabel = spec.weightLabel ? spec.weightLabel(playerRef.current) : null;
  const sideName = (sd: 'left' | 'right') => (sd === 'left' ? 'Left arm' : 'Right arm');
  const otherOf = (sd: 'left' | 'right'): 'left' | 'right' => (sd === 'left' ? 'right' : 'left');
  const slateArms: SlateArm[] | undefined = hud.arms > 1 && hud.side
    ? Array.from({ length: hud.arms }, (_, i) => {
        const d = hud.done[i];
        if (i === hud.armNo - 1 && !switching && !ending) return { label: sideName(hud.side as 'left' | 'right'), pours: hud.pours, current: true };
        if (d) return { label: sideName(d.side), pours: d.pours, current: false };
        return { label: sideName(otherOf((hud.done[0]?.side ?? hud.side) as 'left' | 'right')), pours: null, current: false };
      })
    : undefined;
  const pourNow = pourRef.current;
  const reaching = !!pourNow && (pourNow.kind === 'pour' || pourNow.kind === 'late') && !pourNow.served
    && typeof performance !== 'undefined' && performance.now() - pourNow.at < POUR_DONE_MS + 300;
  const queueH = scene ? scene.chettan.h * 0.9 : 0;
  const queueLayout: QueueLayout | null = scene && sceneOpt?.queue
    ? { x0: scene.glassX + scene.front * (scene.glassW * 0.55 + queueH * 0.17), counterY: scene.counterY, dir: scene.front, h: queueH, W }
    : null;
  const endingContent = ending && spec.ending ? spec.ending(hud, playerRef.current) : null;
  const stats: EndingStat[] = hud.completed
    ? [
        { label: 'Full pours', value: String(hud.pours) },
        { label: 'Half lifts', value: String(hud.dribbles) },
        { label: 'Splashes', value: String(hud.splashes) },
      ]
    : [];
  const guideW = scene ? Math.max(260, Math.min(compact ? 470 : 500, W * (compact ? 0.54 : 0.44))) : 320;

  return (
    <div
      ref={rootRef}
      {...{ [CHAI_LAYER_ATTR]: '' }}
      className="relative w-full overflow-hidden"
      style={{ height: '100dvh', background: '#2A1A10' }}
      data-ch-demo={demo ? 'on' : undefined}
      data-ch-phase={demo ? phase : undefined}
      data-ch-stage={demo ? stage : undefined}
      data-ch-pours={demo ? String(hud.pours) : undefined}
      data-ch-sec={demo ? String(Math.ceil(hud.secLeft)) : undefined}
      data-ch-event={demo ? `${hud.lastEvent ?? ''}:${hud.eventKey}` : undefined}
      data-ch-arm={demo ? String(hud.armNo) : undefined}
    >
      <ChaiChrome />
      <style>{CHAI_WORLD_CSS + CHAI_STALL_CSS + CHAI_CAST_CSS + CHAI_TRAIN_CSS + CHAI_TRAVELLER_CSS + (kettle ? CHAI_ONAM_CSS : '')}</style>

      {/* The platform at Kozhikode, under the camera picture. */}
      {revealed ? (
        <ChaiStationWorld shown trainComing={ending && !sceneOpt?.trains} mood={sceneOpt?.festival ? 'onam' : sceneOpt?.trains ? 'morning' : 'dawn'} nearTrain={nearTrain} farTrain={farTrain} />
      ) : null}

      {/* The travellers queuing for their glass, on the platform beyond the counter. */}
      {queueLayout && !switching ? (
        <div className="absolute inset-0 pointer-events-none ch-veil" key={`queue-${hud.armNo}`}>
          <TravellerQueue layout={queueLayout} served={Math.max(0, served - armBase)} side={hud.armNo} reaching={reaching} kinds={sceneOpt?.festival ? FESTIVAL_KINDS : undefined} />
        </div>
      ) : null}

      {/* Warm morning light round the window. */}
      {revealed ? (
        <div
          ref={glowRef}
          className="absolute left-0 top-0 pointer-events-none"
          style={{ background: `radial-gradient(closest-side, ${rgba('#FFE3B0', 0)} 62%, ${rgba('#FFD08A', 0.3)} 80%, ${rgba('#FFD08A', 0)} 100%)`, mixBlendMode: 'screen', willChange: 'transform' }}
        />
      ) : null}

      {/* The camera picture: the whole screen during the check, then the stage. */}
      <div
        ref={stageRef}
        className="absolute"
        style={{
          left: rect.x,
          top: rect.y,
          width: rect.w || '100%',
          height: rect.h || '100%',
          transition: revealed ? 'left 1.1s cubic-bezier(.2,.7,.2,1), top 1.1s cubic-bezier(.2,.7,.2,1), width 1.1s cubic-bezier(.2,.7,.2,1), height 1.1s cubic-bezier(.2,.7,.2,1)' : undefined,
          willChange: 'mask-image',
        }}
      >
        {demo ? (
          <canvas ref={figureRef} width={DEMO_FRAME.w} height={DEMO_FRAME.h}
            className="absolute inset-0 w-full h-full object-cover" style={{ transform: 'scaleX(-1)' }} />
        ) : (
          <video ref={videoRef} autoPlay playsInline muted
            className="absolute inset-0 w-full h-full object-cover"
            style={{ transform: 'scaleX(-1)', filter: revealed ? 'sepia(0.1) saturate(1.06) contrast(1.03) brightness(1.04)' : undefined }} />
        )}
        {revealed ? (
          <div className="absolute inset-0 pointer-events-none"
            style={{ background: 'linear-gradient(180deg, rgba(255,214,150,0.12), rgba(255,170,90,0.08))', mixBlendMode: 'soft-light' }} />
        ) : null}
        <canvas ref={canvasRef}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          style={{ transform: 'scaleX(-1)' }} />
      </div>

      {/* Raman Chettan, behind the counter at the front of the stall. */}
      {scene ? (
        <div className="absolute left-0 top-0 pointer-events-none" style={{ transform: `translate(${scene.chettan.x.toFixed(1)}px, ${scene.chettan.y.toFixed(1)}px)`, width: scene.chettan.w, height: scene.chettan.h, transition: 'transform 1.4s cubic-bezier(.4,.1,.3,1)' }}>
          <div style={{ width: '100%', height: '100%', transform: scene.front > 0 ? 'scaleX(-1)' : undefined }}>
            <Chettan pose={chettanPose} festive={kettle} style={{ width: '100%', height: '100%', overflow: 'visible' }} />
          </div>
        </div>
      ) : null}

      {/* The stall: awning, posts, counter, urn and jars. */}
      {scene ? <ChaiStall layout={scene} festive={kettle} /> : null}

      {/* The pour: the arc round the elbow, the jug, the stream, the glass, the drops and the splash. */}
      {scene ? (
        <svg className="absolute inset-0 pointer-events-none" width={W} height={H} viewBox={`0 0 ${W || 1} ${H || 1}`} aria-hidden="true">
          <defs>
            <clipPath id="cg-above-counter">
              <rect x={0} y={0} width={W} height={scene.counterY + 3} />
            </clipPath>
            <clipPath id="cg-glass-in">
              <path d={`M${scene.glassX - scene.glassW / 2 + 2} ${scene.counterY - scene.glassH + 2} L ${scene.glassX + scene.glassW / 2 - 2} ${scene.counterY - scene.glassH + 2} L ${scene.glassX + scene.glassW * 0.38} ${scene.counterY - 2} L ${scene.glassX - scene.glassW * 0.38} ${scene.counterY - 2} Z`} />
            </clipPath>
            <linearGradient id="cg-stream" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor={CHAI_DEEP} />
              <stop offset="0.45" stopColor={CHAI} />
              <stop offset="1" stopColor={CHAI_DEEP} />
            </linearGradient>
            <linearGradient id="cg-tea" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor={CHAI_DEEP} />
              <stop offset="0.45" stopColor={CHAI} />
              <stop offset="1" stopColor={CHAI_DEEP} />
            </linearGradient>
          </defs>

          {/* the arc round the elbow */}
          <g ref={arcGroupRef} visibility="hidden">
            <path ref={arcTrackRef} fill="none" stroke="rgba(30, 14, 6, 0.35)" strokeWidth={9} strokeLinecap="round" />
            <path ref={arcFillRef} fill="none" stroke={KASAVU} strokeWidth={5} strokeLinecap="round" />
            <circle ref={arcTickRef} r={5} fill="rgba(255, 244, 214, 0.25)" stroke={GOLD} strokeWidth={2} />
            <circle ref={arcDotRef} r={6} fill={KASAVU} stroke={TEAK_DEEP} strokeWidth={1.5} />
          </g>

          {/* the glass waiting on the counter */}
          <g ref={glassRef}>
            <ellipse cx={scene.glassX} cy={scene.counterY} rx={scene.glassW * 0.5} ry={scene.glassH * 0.05} fill="rgba(30, 14, 6, 0.28)" />
            <g clipPath="url(#cg-glass-in)">
              <rect ref={teaRef} x={scene.glassX - scene.glassW / 2} y={scene.counterY} width={scene.glassW} height={0} fill="url(#cg-tea)" />
              <rect ref={frothRef} x={scene.glassX - scene.glassW / 2} y={scene.counterY} width={scene.glassW} height={0} fill={FROTH} />
            </g>
            <path
              d={`M${scene.glassX - scene.glassW / 2} ${scene.counterY - scene.glassH} L ${scene.glassX + scene.glassW / 2} ${scene.counterY - scene.glassH} L ${scene.glassX + scene.glassW * 0.39} ${scene.counterY - 1} L ${scene.glassX - scene.glassW * 0.39} ${scene.counterY - 1} Z`}
              fill="rgba(235, 248, 250, 0.14)" stroke="rgba(255,255,255,0.92)" strokeWidth={Math.max(1.6, scene.glassH * 0.03)} strokeLinejoin="round"
            />
            {[0.3, 0.5, 0.7].map(f => (
              <path key={f} d={`M${scene.glassX - scene.glassW / 2 + scene.glassW * f} ${scene.counterY - scene.glassH * 0.82} L ${scene.glassX - scene.glassW * 0.39 + scene.glassW * 0.78 * f} ${scene.counterY - scene.glassH * 0.08}`} stroke="rgba(255,255,255,0.18)" strokeWidth={2} />
            ))}
            <path d={`M${scene.glassX - scene.glassW * 0.36} ${scene.counterY - scene.glassH * 0.9} L ${scene.glassX - scene.glassW * 0.3} ${scene.counterY - scene.glassH * 0.1}`} stroke="rgba(255,255,255,0.6)" strokeWidth={Math.max(2, scene.glassH * 0.05)} strokeLinecap="round" />
            <g ref={glassSteamRef} opacity={0}>
              <Steam x={scene.glassX} y={scene.counterY - scene.glassH * 1.1} s={scene.glassH / 90} n={2} spread={10} />
            </g>
          </g>

          {/* the stream from the spout */}
          <path ref={streamRef} fill="url(#cg-stream)" visibility="hidden" />
          <path ref={streamCoreRef} fill="none" stroke={FROTH} strokeWidth={Math.max(1.6, scene.jugH * 0.022)} strokeDasharray="3 9" strokeLinecap="round" opacity={0.85} visibility="hidden" />

          {/* the jug, behind the counter's edge at rest */}
          <g clipPath="url(#cg-above-counter)">
            <g ref={jugRef} visibility="hidden">
              {kettle
                ? <KettleArt tag={weightLabel} steamRef={jugSteamRef} />
                : <JugArt full={!!sceneOpt?.fullJug} tag={weightLabel} steamRef={jugSteamRef} />}
            </g>
          </g>

          {/* drops and splashes */}
          {Array.from({ length: DROPS }, (_, i) => (
            <circle key={`d${i}`} ref={el => { dropRefs.current[i] = el; }} r={3} fill={CHAI} stroke={rgba(FROTH, 0.7)} strokeWidth={0.8} visibility="hidden" />
          ))}
          <ellipse ref={puddleRef} fill={rgba(CHAI_DEEP, 0.75)} visibility="hidden" />
          {Array.from({ length: SPLASH_N }, (_, i) => (
            <circle key={`s${i}`} ref={el => { splashRefs.current[i] = el; }} r={3} fill={i % 3 ? CHAI : FROTH} visibility="hidden" />
          ))}
        </svg>
      ) : null}

      {/* Glasses served along the tray. */}
      {scene && !sceneOpt?.queue ? scene.slots.slice(0, served).map((slot, i) => {
        const from = scene.glassX - slot.x;
        return (
          <div
            key={i}
            className="absolute pointer-events-none"
            style={{
              left: slot.x, top: slot.y, transform: `translate(-50%, -100%) scale(${slot.s})`, transformOrigin: '50% 100%',
              zIndex: 5 - Math.round((0.74 - slot.s) / 0.07),
              animation: 'cg-serve 0.7s cubic-bezier(.2,.8,.3,1) both',
              ['--from' as string]: `${from.toFixed(0)}px`,
            } as React.CSSProperties}
          >
            <ServedGlass h={scene.glassH} />
          </div>
        );
      }) : null}
      <style>{'@keyframes cg-serve { from { transform: translate(calc(-50% + var(--from, 0px)), -100%) scale(1); opacity: 0.4; } to { opacity: 1; } } @media (prefers-reduced-motion: reduce) { [style*="cg-serve"] { animation: none !important; } }'}</style>

      {/* Onam: a handful of petals thrown up from each full glass. */}
      {kettle && scene && toast && stage === 'pour' && (toast.kind === 'pour' || toast.kind === 'late') ? (
        <PetalBurst key={`pb-${toast.k}`} x={scene.glassX} y={scene.counterY - scene.glassH} size={scene.glassH} />
      ) : null}

      {/* A word over the glass. */}
      {scene && toast && stage === 'pour' ? (
        <EventToast kind={toast.kind} k={toast.k} x={scene.glassX} y={scene.counterY - scene.glassH * 1.35} />
      ) : null}

      {/* ── the HUD ───────────────────────────────────────────────────── */}
      {playing && scene ? (
        <TitlePlate levelNumber={spec.levelNumber} levelName={spec.levelName} practice={spec.practice} compact={compact} chip={weightLabel} />
      ) : null}
      {playing && scene ? (
        <div className="absolute pointer-events-none" style={{ left: scene.clock.x - scene.clock.size / 2, top: 0, width: scene.clock.size, height: 0, zIndex: 15 }}>
          <RailwayClock stage={stage} secLeft={hud.secLeft} pourSec={hud.pourSec} count={hud.count} size={scene.clock.size} hangFrom={scene.clock.hang} />
        </div>
      ) : null}
      {playing && scene && stage !== 'intro' ? (
        <PourSlate pours={hud.pours} dribbles={hud.dribbles} splashes={hud.splashes} eventKey={hud.eventKey} practice={spec.practice} compact={compact} side={scene.slateSide}
          arms={slateArms} armLabel={hud.arms > 1 && hud.side ? sideName(hud.side as 'left' | 'right') : null} />
      ) : null}

      {showGuide && scene ? (
        <GuideCard eyebrow={hud.eyebrow} message={hud.message} tone={hud.tone} stage={stage} readyFrac={hud.readyFrac} width={guideW} compact={compact} side={scene.guideSide} />
      ) : null}

      {storyOn && playing ? <StoryCaption title={spec.story.title} level={spec.levelName} line={spec.story.line} compact={compact} /> : null}

      {!hud.tracking && playing && (stage === 'pour' || stage === 'ready') ? <LostChip /> : null}

      {switching && hud.done[0] ? (
        <SwitchCard doneLabel={sideName(hud.done[0].side)} donePours={hud.done[0].pours} message={hud.switchMsg} frac={hud.switchFrac} compact={compact} vessel={kettle ? 'kettle' : 'jug'} />
      ) : null}

      {ending && kettle && hud.completed ? <PetalShower /> : null}

      {ending && endingContent ? (
        <EndingCard
          art={kettle && hud.completed ? <MaveliMedallion size={compact ? 112 : 160} /> : undefined}
          completed={hud.completed === true}
          stats={endingContent.stats}
          line={endingContent.line}
          nextLabel={endingContent.nextLabel}
          compact={compact}
          eyebrow={endingContent.eyebrow}
          title={endingContent.title}
          chip={endingContent.chip}
          note={endingContent.note}
        />
      ) : ending ? (
        <EndingCard
          completed={hud.completed === true}
          stats={stats}
          line={hud.completed ? spec.next.done : spec.next.notDone}
          nextLabel={hud.completed ? spec.next.label : null}
          compact={compact}
        />
      ) : null}

      {showCalib ? (
        <CalibrationOverlay
          gameName={spec.gameName}
          message={calibMsg}
          checklist={[]}
          progress={calibProgress}
          showTimeout={calibTimeout}
          timeoutMessage="The camera could not see you sitting side-on. Stand the phone on its side at shoulder height, about two metres away, sit side-on to it with your arm hanging, then try again."
          onRetry={() => { if (typeof window !== 'undefined') window.location.reload(); }}
        />
      ) : null}

      {portraitScreen && !cameraError ? <ChaiRotateNotice /> : null}

      {cameraError ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-50 gap-5 px-6" style={{ background: TEAK_DEEP }}>
          <p className="text-[14px] text-center max-w-xs leading-relaxed" style={{ color: '#FFC9B4', fontFamily: CHAI_BODY }}>{cameraError}</p>
          <button type="button"
            onClick={() => { if (typeof window !== 'undefined') window.location.reload(); }}
            className="px-6 py-2.5 rounded-lg font-bold text-[14px]"
            style={{ background: GOLD, color: TEAK_DEEP }}>
            Retry
          </button>
        </div>
      ) : null}
    </div>
  );
}
