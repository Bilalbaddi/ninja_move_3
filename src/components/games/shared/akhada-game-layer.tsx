'use client';

/**
 * AkhadaGameLayer — the game layer every Push-up Test level plays through
 * ("The Akhada"). A level hands it its id, names, script and engine factory;
 * the camera, the pose model, the camera check, the painted akhada and the
 * finish are one piece of code.
 *
 * Phase machine: init → loading → calib → playing → done
 *
 * The picture. The phone stands on its side and the player stands side-on to
 * it, hands on a wall (Build Spec B5 L1, "Side view at the wall"). During the
 * camera check the whole camera picture fills the screen under the shared
 * calibration screen (the Stapu Champion flow). Once it locks, the akhada at
 * Kolhapur fades in round the player: the camera picture moves into a "stage"
 * that keeps the camera's own shape (nothing cropped), cut down to a soft
 * window round the player, with the painted akhada everywhere else: the dawn
 * sky, the back wall with the wrestlers sitting on it, the red-earth pit
 * under the player's feet, and, from the player's hands out to the edge of
 * the screen, the akhada's old mud wall in perspective, painted over the real
 * one. The big dhol hangs from a peg on that wall, the count on its skin, and
 * the wall keeps a lime tally beneath it. Ustad watches from the foreground.
 *
 * On the player: an arc round the elbow fills as it bends towards a right
 * angle and shows the right-angle mark when it gets there; a line from the
 * ankle through the hip to the shoulder glows gold while the body is straight
 * and turns red when it bends. Each clean dand beats the dhol, the wrestlers
 * throw their fists up, and the sun comes up a little more.
 *
 * Mirror convention: CSS scaleX(-1) on video and canvas; raw lm.x in the
 * engines; `toScreenX` maps raw to the mirrored crop of the stage.
 *
 * On the mat (Level 2, `spec.posture = 'floor'`) the phone lies on the floor
 * and the player kneels side-on to it. The camera looks along the red earth
 * from very low down, so the akhada's horizon sits just above the line where
 * the hands and knees meet the floor. Painted round the player: a woven
 * dhurrie under them, in perspective, its near edge laid over the real floor
 * in front of the hands and knees, two diyas at its corners; the big dhol on
 * a teak tripod beyond the head; a marigold laid along the mat's edge for
 * every clean dand; a teak spirit level over the back whose bubble drifts as
 * the hips leave the line; a teak "plank" from knee to shoulder under the
 * body line, so a sag or a pike shows against it. Ustad stands beyond the
 * knees.
 *
 * On the toes (Level 3, `spec.support = 'toes'`, "Full Dands") the same mat
 * scene, at sunrise (`spec.mood = 'sunrise'`): the champions' indigo dhurrie,
 * the line of the body drawn from the heel through the knee and hip to the
 * shoulder, a red ring at the knee if it comes down to the mat, a marigold
 * toran across the top, and the title the player earns as the dands add up
 * (`spec.rank`) on the title plate, unfurled on a ribbon as it is reached.
 *
 * `demo` asks for no camera and loads no pose model: a scripted player in a
 * plain room stands in for the camera and everything after that is the real
 * code. Used by /dev/akhada only.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  createPuCalibrationEngine, type PuCalibration, type PuCalibrationEngine, type PuFrameCallback,
} from '@/lib/push-up/pu-calibration';
import {
  initialPuHud, type DandEventKind, type PuHud, type PuLevelScript, type PuRoundCallbacks, type PuRoundEngine, type PuRoundOptions, type PuView,
} from '@/lib/push-up/pu-round';
import { FULL_FRAME, toScreenLen, toScreenX, toScreenY, visibleFrame, type Lm, type VisibleFrame } from '@/lib/push-up/pu-geometry';
import { cancelAllSpeech, startAkhada, stopAkhada } from '@/lib/push-up/akhada-audio';
import { createPuPerformer, DEMO_FRAME, type PuPerformerOptions } from '@/lib/push-up/pu-test-body';
import { createMatPerformer, type MatEnd, type MatPerformerOptions } from '@/lib/push-up/pu-mat-body';
import { drawMatFigure, drawWallFigure, resetWallFigure } from '@/lib/push-up/pu-demo-figure';
import type { PuPosture, PuSupport } from '@/lib/push-up/pu-geometry';
import type { GameResult } from '@/lib/game/use-game-store';
import { acquireWakeLock, releaseWakeLock } from '@/lib/game/wake-lock';
import { CalibrationOverlay } from './calibration-overlay-iso';
import AkhadaWorld, { AKHADA_WORLD_CSS, Toran } from './akhada-world';
import { AkhadaWall, ChalkTally } from './akhada-wall';
import { AKHADA_CAST_CSS, Dhol, Ustad, type UstadPose } from './akhada-cast';
import {
  AKHADA_MAT_CSS, AkhadaMat, BreakTag, DholStand, LotaAndTowel, MarigoldTally, SpiritLevel, levelColour, type MatGeometry,
} from './akhada-mat';
import {
  AKHADA_LAYER_ATTR, AkhadaChrome, AkhadaRotateNotice, CountBurst, EndingCard, EventToast, GuideCard, LostChip, PetalFall, RankRibbon,
  StoryCaption, TitlePlate, type EndingStat,
} from './akhada-overlay';
import { AKHADA_BODY, AKHADA_DISPLAY } from './akhada-fonts';
import { GOOD, KHADI, MARIGOLD_LIGHT, MAROON_DEEP, SAFFRON, SAFFRON_LIGHT, TEAK_LIGHT, TURMERIC, WARN, rgba } from './akhada-palette';

type Phase = 'init' | 'loading' | 'calib' | 'playing' | 'done';

export interface GameLayerProps {
  age: number;
  gender: string;
  onComplete: (result: GameResult) => void;
  /** Development preview: no camera, no pose model, a scripted player. */
  demo?: boolean;
}

/** Who is playing, as the player gave it before the activity. */
export interface PuLayerPlayer {
  age: number;
  gender?: string;
}

/** What a level's ending card shows. */
export interface EndingContent {
  eyebrow: string;
  title: string;
  stats: EndingStat[];
  /** The band, under the stats. */
  note: string | null;
  line: string;
  nextLabel: string | null;
  chip: string | null;
}

/** What a level hands the shared layer. */
export interface PuLevelSpec<Raw extends { elapsedSec: number }> {
  gameId: string;
  gameName: string;
  levelNumber: number;
  levelName: string;
  /** The story moment shown once as the akhada appears. */
  story: { title: string; line: string };
  script: PuLevelScript;
  createActivityEngine: (cb: PuRoundCallbacks<Raw>, opts: PuRoundOptions, player: PuLayerPlayer) => PuRoundEngine;
  /** The layer's `rawScore` for a finished run. */
  rawScore: (raw: Raw) => number;
  /** The chip on the title plate ("WALL"), or null. */
  chip: string | null;
  /** The ending card. */
  ending: (hud: PuHud, player: PuLayerPlayer) => EndingContent;
  /** Standing at a wall (Level 1, the default) or on the mat. */
  posture?: PuPosture;
  /** The camera check's first line, its time-out line, and the turn-the-phone notice (defaults: the wall's). */
  calibIntro?: string;
  calibTimeout?: string;
  rotateText?: string;
  /** On the mat: on the knees (default) or the toes. */
  support?: PuSupport;
  /** Before sunrise (default) or at sunrise. */
  mood?: 'dawn' | 'sunrise';
  /** The title earned for a count of dands (shown on the title plate in place of the chip), or null for none yet. */
  rank?: (dands: number) => { title: string; line: string } | null;
}

export interface AkhadaGameLayerProps<Raw extends { elapsedSec: number }> extends GameLayerProps {
  spec: PuLevelSpec<Raw>;
}

const STORY_MS = 4600;

/** Development only: a URL flag such as `?debugPose=1`. */
function devFlag(name: string): boolean {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get(name) === '1';
}

/** Development only: the demo performer's options from the URL (`?demoReps=10`, `?demoShallow=4`, `?demoBent=6`, `?demoFacing=1`, `?demoStepBack=1`). */
function demoOptions(): PuPerformerOptions {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return {};
  const q = new URLSearchParams(window.location.search);
  const lost = q.get('demoLost');
  const [at, ms] = lost ? lost.split(':').map(Number) : [NaN, NaN];
  const reps = q.get('demoReps');
  return {
    reps: reps !== null && reps !== '' && Number.isFinite(Number(reps)) ? Number(reps) : undefined,
    shallowEvery: Number(q.get('demoShallow') ?? '') || undefined,
    bentEvery: Number(q.get('demoBent') ?? '') || undefined,
    facing: q.get('demoFacing') === '1' ? 1 : -1,
    period: Number(q.get('demoPeriod') ?? '') || undefined,
    stepBack: q.get('demoStepBack') === '1',
    lostAt: Number.isFinite(at) && Number.isFinite(ms) ? { at, ms } : undefined,
  };
}

/** Development only: the mat performer's options (`?demoEnd=sag|pike|up|sitBack|rest`, `?demoWobble=9`, and the ones above). */
function demoMatOptions(): MatPerformerOptions {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return {};
  const q = new URLSearchParams(window.location.search);
  const base = demoOptions();
  const end = q.get('demoEnd');
  return {
    reps: base.reps,
    shallowEvery: base.shallowEvery,
    facing: base.facing,
    period: base.period,
    lostAt: base.lostAt,
    end: end === 'sag' || end === 'pike' || end === 'up' || end === 'sitBack' || end === 'rest' || end === 'knees' ? (end as MatEnd) : undefined,
    wobbleDeg: Number(q.get('demoWobble') ?? '') || undefined,
  };
}

const WALL_CALIB_INTRO = 'Stand side-on to the phone, about two and a half metres away, the wall in front of you.';
const WALL_CALIB_TIMEOUT = 'The camera could not see you ready at the wall. Stand the phone on its side about two and a half metres away, stand side-on to it with your hands flat on the wall at shoulder height and your arms straight, then try again.';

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
interface Scene {
  W: number;
  H: number;
  /** +1: the wall is to the right of the player on screen. */
  front: 1 | -1;
  trPx: number;
  wallX: number;
  footY: number;
  headTop: number;
  bodyPx: number;
  horizonY: number;
  vanishX: number;
  wallTopY: number;
  backSide: 'left' | 'right';
  shoulderX: number;
  wristY: number;
  dhol: { x: number; y: number; size: number };
  tally: { x: number; y: number; w: number };
  ustad: { x: number; y: number; w: number; h: number } | null;
  guideSide: 'left' | 'right';
  guideW: number;
  burst: { x: number; y: number; size: number };
  toast: { x: number; y: number };
  /** On the mat: everything placed round the kneeling player. */
  mat?: MatScene;
}

/** On the mat, in screen pixels. */
interface MatScene {
  /** +1: the head is to the right of the knees on screen. */
  head: 1 | -1;
  /** Where the hands and knees meet the mat. */
  floorY: number;
  geo: MatGeometry;
  /** The dhol's tripod: its centre across, its top, its width. */
  dhol: { x: number; top: number; size: number };
  tally: { x0: number; x1: number; y: number; step: number; size: number };
  level: { x: number; y: number; w: number };
  lota: { x: number; y: number; w: number };
  hipX: number;
  hipY: number;
  kneeX: number;
  kneeY: number;
}

function computeFloorScene(cal: PuCalibration, W: number, H: number, rect: Rect, vf: VisibleFrame, compact: boolean): Scene {
  const X = (x: number) => rect.x + toScreenX(x, vf, rect.w);
  const Y = (y: number) => rect.y + toScreenY(y, vf, rect.h);
  const trPx = Math.max(30, toScreenLen(cal.TR, vf, rect.h));
  // The raw picture is mirrored on screen.
  const head: 1 | -1 = cal.facing === 1 ? -1 : 1;
  const wristY = Y(cal.wrist.y);
  const kneeY = cal.knee ? Y(cal.knee.y) : wristY;
  const floorY = Math.min(H - trPx * 0.4, Math.max(wristY, kneeY) + trPx * 0.05);
  const sx = X(cal.shoulder.x);
  const hx = X(cal.hip.x);
  const nx = X(cal.nose.x);
  const kneeX = cal.knee ? X(cal.knee.x) : hx - head * trPx * 0.9;
  const ankleX = cal.ankle ? X(cal.ankle.x) : kneeX - head * trPx * 0.75;
  const headX = head > 0 ? Math.max(nx, sx + trPx * 0.45) : Math.min(nx, sx - trPx * 0.45);
  const tailX = head > 0 ? Math.min(kneeX, ankleX) : Math.max(kneeX, ankleX);
  const headTop = Math.min(Y(cal.nose.y), Y(cal.shoulder.y)) - trPx * 0.35;
  // The camera lies on the floor: its eye level is just above the line of the hands and knees.
  const horizonY = Math.min(rect.y + rect.h / 2, floorY - trPx * 0.5);
  const vanishX = rect.x + rect.w / 2;
  // The far wall is sized from this: lying down, the player's standing height would make it loom.
  const bodyPx = trPx * 2.3;
  const titleBottom = 14 + (compact ? 66 : 84);
  const x0 = tailX - head * trPx * 0.35;
  const x1 = headX + head * trPx * 0.45;
  const geo: MatGeometry = {
    W, H, floorY, nearY: floorY + trPx * 0.3, farY: floorY - trPx * 0.12, x0, x1, vanishX, eyeY: floorY - trPx * 1.1, trPx,
  };
  // The dhol on its tripod, on the earth beyond the head.
  const room = head > 0 ? W - x1 : x1;
  let size = Math.max(76, Math.min(trPx * 1.05, H * (compact ? 0.26 : 0.3), Math.max(76, room * 0.95)));
  // Standing a little further back when Ustad's card at the bottom would cover the tripod's feet.
  const feetY = Math.min(floorY - trPx * 0.06, H - (compact ? 112 : 150));
  size = Math.min(size, Math.max(60, (feetY - titleBottom - 8) / 1.55));
  let dx = x1 + head * size * 0.62;
  dx = Math.max(size * 0.55 + 6, Math.min(W - size * 0.55 - 6, dx));
  const dhol = { x: dx, top: feetY - size * 1.55, size };
  // The marigolds along the mat's near edge, from the knee end towards the head.
  const msize = Math.max(12, Math.min(26, trPx * 0.17));
  const tally = { x0: x0 + head * trPx * 0.3, x1: x1 - head * trPx * 0.3, y: geo.nearY - trPx * 0.05, step: msize * 1.25, size: msize };
  // The spirit level over the back.
  const lw = Math.max(96, Math.min(210, trPx * 1.15));
  const ly = Math.max(titleBottom + 14, Math.min(Y(cal.shoulder.y), Y(cal.hip.y), Y(cal.nose.y)) - trPx * 0.85);
  const level = { x: (sx + hx) / 2, y: ly, w: lw };
  // Ustad in the foreground beyond the knees, kept off the player.
  const backSide: 'left' | 'right' = head > 0 ? 'left' : 'right';
  const pts = [sx, hx, nx, kneeX, ankleX];
  const backMost = head > 0 ? Math.min(...pts) : Math.max(...pts);
  const backRoom = Math.max(0, head > 0 ? backMost - trPx * 0.35 : W - backMost - trPx * 0.35);
  let uh = Math.min(H * 0.8, trPx * 3.3);
  let uw = uh * 0.5;
  if (uw * 0.82 > backRoom) {
    uw = backRoom / 0.82;
    uh = uw * 2;
  }
  const ustad = uh >= 140 ? { x: backSide === 'left' ? -uw * 0.14 : W - uw * 0.86, y: H - uh * 0.985, w: uw, h: uh } : null;
  const guideSide: 'left' | 'right' = head > 0 ? 'right' : 'left';
  const guideW = Math.max(270, Math.min(compact ? 460 : 520, W * (compact ? 0.52 : 0.42)));
  return {
    W, H, front: head, trPx, wallX: headX, footY: floorY, headTop, bodyPx, horizonY, vanishX, wallTopY: 0, backSide, shoulderX: sx, wristY,
    dhol: { x: dhol.x, y: dhol.top, size }, tally: { x: 0, y: 0, w: 0 }, ustad, guideSide, guideW,
    burst: { x: (tailX + headX) / 2, y: Math.max(H * 0.22, Math.min(headTop, ly) - trPx * 0.35), size: Math.max(90, Math.min(200, H * 0.26)) },
    toast: { x: (sx + headX) / 2, y: Math.max(titleBottom + 30, headTop - trPx * 0.25) },
    mat: {
      head, floorY, geo, dhol, tally, level, lota: { x: x0 - head * trPx * 0.55, y: geo.nearY + trPx * 0.06, w: Math.max(54, trPx * 0.75) },
      hipX: hx, hipY: Y(cal.hip.y), kneeX, kneeY,
    },
  };
}

function computeScene(cal: PuCalibration, W: number, H: number, rect: Rect, vf: VisibleFrame, compact: boolean): Scene {
  const X = (x: number) => rect.x + toScreenX(x, vf, rect.w);
  const Y = (y: number) => rect.y + toScreenY(y, vf, rect.h);
  const trPx = Math.max(30, toScreenLen(cal.TR, vf, rect.h));
  const front: 1 | -1 = cal.facing === 1 ? -1 : 1;
  const wallX = X(cal.wallX) + front * trPx * 0.04;
  const noseY = Y(cal.nose.y);
  const headTop = noseY - trPx * 0.55;
  const footY = Math.min(H + trPx * 0.3, cal.ankle ? Y(cal.ankle.y) + trPx * 0.1 : cal.knee ? Y(cal.knee.y) + trPx * 0.85 : Y(cal.hip.y) + trPx * 1.65);
  const bodyPx = Math.max(trPx * 2.5, footY - headTop);
  const horizonY = rect.y + rect.h / 2;
  const vanishX = rect.x + rect.w / 2;
  const wallTopY = footY - bodyPx * 1.3;
  const frontEdge = front > 0 ? W : 0;
  const backSide: 'left' | 'right' = front > 0 ? 'left' : 'right';
  const span = Math.abs(frontEdge - wallX);
  const titleBottom = 14 + (compact ? 66 : 84);
  // The dhol hangs on the wall, high up, between the hands and the edge.
  const size = Math.max(96, Math.min(span * 0.7, H * (compact ? 0.3 : 0.32), 230));
  let dx = wallX + front * Math.max(span * 0.5, size * 0.66);
  dx = front > 0 ? Math.min(dx, W - size * 0.56 - 8) : Math.max(dx, size * 0.56 + 8);
  const dTop = front > 0 ? 64 : titleBottom + 6;
  const dhol = { x: dx, y: dTop, size };
  const tally = { x: dx, y: dTop + size * 1.08 + 4, w: size * 0.82 };
  // Ustad in the foreground on the back side, kept off the player.
  const sx = X(cal.shoulder.x);
  const pts = [sx, X(cal.hip.x), X(cal.nose.x), ...(cal.ankle ? [X(cal.ankle.x)] : []), ...(cal.knee ? [X(cal.knee.x)] : [])];
  const backMost = front > 0 ? Math.min(...pts) : Math.max(...pts);
  const backRoom = Math.max(0, front > 0 ? backMost - trPx * 0.35 : W - backMost - trPx * 0.35);
  let uh = Math.min(H * (backSide === 'left' ? 0.8 : 0.9), bodyPx * 1.05);
  let uw = uh * 0.5;
  if (uw * 0.82 > backRoom) {
    uw = backRoom / 0.82;
    uh = uw * 2;
  }
  const ustad = uh >= bodyPx * 0.45 && uh >= 140
    ? { x: backSide === 'left' ? -uw * 0.14 : W - uw * 0.86, y: H - uh * 0.985, w: uw, h: uh }
    : null;
  const guideSide: 'left' | 'right' = front > 0 ? 'right' : 'left';
  const guideW = Math.max(270, Math.min(compact ? 460 : 520, W * (compact ? 0.52 : 0.42)));
  const wristY = Y(cal.wrist.y);
  return {
    W, H, front, trPx, wallX, footY, headTop, bodyPx, horizonY, vanishX, wallTopY, backSide, shoulderX: sx, wristY, dhol, tally, ustad,
    guideSide, guideW,
    burst: { x: (sx + wallX) / 2, y: Math.max(H * 0.22, headTop + trPx * 0.2), size: Math.max(90, Math.min(200, H * 0.26)) },
    // Below the title plate, so the word never covers it.
    toast: { x: wallX - front * trPx * 0.4, y: Math.max(titleBottom + 30, wristY - trPx * 1.1) },
  };
}

export function AkhadaGameLayer<Raw extends { elapsedSec: number }>({ spec, age, gender, onComplete, demo = false }: AkhadaGameLayerProps<Raw>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const figureRef = useRef<HTMLCanvasElement>(null);
  // Drawn every frame on the player.
  const arcGroupRef = useRef<SVGGElement>(null);
  const arcTrackRef = useRef<SVGPathElement>(null);
  const arcFillRef = useRef<SVGPathElement>(null);
  const arcDotRef = useRef<SVGCircleElement>(null);
  const squareRef = useRef<SVGPathElement>(null);
  const lineRef = useRef<SVGPolylineElement>(null);
  const lineGlowRef = useRef<SVGPolylineElement>(null);
  const palmRef = useRef<SVGEllipseElement>(null);
  const labelRef = useRef<SVGTextElement>(null);
  // On the mat.
  const plankRef = useRef<SVGLineElement>(null);
  const hipDotRef = useRef<SVGCircleElement>(null);
  const levelRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<SVGGElement>(null);
  const vialRef = useRef<SVGRectElement>(null);
  const kneeRingRef = useRef<SVGCircleElement>(null);
  const floor = spec.posture === 'floor';
  const toes = floor && spec.support === 'toes';
  const sunrise = spec.mood === 'sunrise';

  const onCompleteRef = useRef(onComplete);
  useEffect(() => { onCompleteRef.current = onComplete; });
  const playerRef = useRef<PuLayerPlayer>({ age, gender });
  const viewRef = useRef<PuView | null>(null);
  const hudRef = useRef<PuHud>(initialPuHud(spec.script));
  const phaseRef = useRef<Phase>('init');
  const revealRef = useRef<{ on: boolean; at: number }>({ on: false, at: 0 });
  const frameRef = useRef<{ w: number; h: number }>({ w: demo ? DEMO_FRAME.w : 0, h: demo ? DEMO_FRAME.h : 0 });
  const sceneRef = useRef<Scene | null>(null);

  const [phase, setPhaseState] = useState<Phase>('init');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [calibMsg, setCalibMsg] = useState('Setting up the camera…');
  const [calibProgress, setCalibProgress] = useState(0);
  const [calibTimeout, setCalibTimeout] = useState(false);
  const [hud, setHud] = useState<PuHud>(hudRef.current);
  const [size, setSize] = useState({ W: 0, H: 0 });
  const [aspect, setAspect] = useState(demo ? DEMO_FRAME.w / DEMO_FRAME.h : 16 / 9);
  const [revealed, setRevealed] = useState(false);
  const [storyOn, setStoryOn] = useState(false);
  const [cal, setCal] = useState<PuCalibration | null>(null);
  const [toast, setToast] = useState<{ kind: DandEventKind; k: number; n: number } | null>(null);
  /** The wrestlers' cheer, for a moment after each dand. */
  const [cheer, setCheer] = useState<{ key: number; on: boolean }>({ key: 0, on: false });

  const setPhase = (p: Phase) => { phaseRef.current = p; setPhaseState(p); };
  /** Level 3: the title just earned, unfurled for a moment. */
  const [ribbon, setRibbon] = useState<{ title: string; line: string; key: number } | null>(null);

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
  const compact = H < 560 || W < 760;
  const rect = stageRect(W, H, aspect, revealed);
  const scene = useMemo<Scene | null>(() => {
    if (!cal || !revealed || !W || !H) return null;
    const fw = frameRef.current.w;
    const fh = frameRef.current.h;
    const vf = fw && fh ? visibleFrame(fw, fh, rect.w, rect.h) : FULL_FRAME;
    return floor ? computeFloorScene(cal, W, H, rect, vf, compact) : computeScene(cal, W, H, rect, vf, compact);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cal, revealed, W, H, rect.x, rect.y, rect.w, rect.h, compact]);
  useEffect(() => { sceneRef.current = scene; }, [scene]);

  // A push-up event: the word by the hands.
  const lastEventRef = useRef(0);
  useEffect(() => {
    if (hud.eventKey === lastEventRef.current || !hud.lastEvent) return;
    lastEventRef.current = hud.eventKey;
    setToast({ kind: hud.lastEvent, k: hud.eventKey, n: hud.dands });
    if (hud.lastEvent !== 'dand') return;
    setCheer({ key: hud.dands, on: true });
    const t = setTimeout(() => setCheer(c => ({ ...c, on: false })), 1300);
    return () => clearTimeout(t);
  }, [hud.eventKey, hud.lastEvent, hud.dands]);

  // A new title earned (Level 3): the ribbon, for a moment.
  const rankTitle = spec.rank ? spec.rank(hud.dands)?.title ?? null : null;
  const lastRankRef = useRef<string | null>(null);
  useEffect(() => {
    if (!spec.rank || hud.stage !== 'set') return;
    const r = spec.rank(hud.dands);
    if (!r || r.title === lastRankRef.current) return;
    lastRankRef.current = r.title;
    setRibbon({ ...r, key: hud.dands });
    const t = setTimeout(() => setRibbon(null), 2400);
    return () => clearTimeout(t);
  }, [rankTitle, hud.stage]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── camera, pose model, engines, and the per-frame picture ──────────────
  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let poseLandmarker: any = null;
    let stream: MediaStream | null = null;
    let animFrameId: number | null = null;
    let paintId: number | null = null;
    let detecting = false;
    let frameCallback: PuFrameCallback | null = null;
    let lastLandmarks: Lm[] | null = null;
    let lastVideoTime = -1;
    let storyTimer: ReturnType<typeof setTimeout> | null = null;
    if (demo) resetWallFigure();
    const performer = !demo ? null
      : floor ? createMatPerformer({ ...demoMatOptions(), support: toes ? 'toes' : 'knees', aspect: DEMO_FRAME.w / DEMO_FRAME.h })
        : createPuPerformer({ ...demoOptions(), aspect: DEMO_FRAME.w / DEMO_FRAME.h });
    const engines: { calib?: PuCalibrationEngine; activity?: PuRoundEngine } = {};

    // ── the per-frame picture ───────────────────────────────────────────
    type Pt = { x: number; y: number };
    const pts = {
      s: { x: 0, y: 0 }, e: { x: 0, y: 0 }, w: { x: 0, y: 0 }, h: { x: 0, y: 0 }, n: { x: 0, y: 0 }, l: { x: 0, y: 0 }, a: { x: 0, y: 0 },
      ok: false, leg: false, ank: false,
    };
    const win = { cx: 0, cy: 0, rx: 0, ry: 0 };
    let lastPaint = 0;
    let wasRevealed = false;
    let lastMask = '';
    let turn = 1;
    let depthShown = 0;
    let bubble = 0;
    let levelOn = 0;

    function geom() {
      const root = rootRef.current;
      const stage = stageRef.current;
      if (!root || !stage) return null;
      const rr = root.getBoundingClientRect();
      const sr = stage.getBoundingClientRect();
      const fw = frameRef.current.w;
      const fh = frameRef.current.h;
      const vf: VisibleFrame = fw && fh ? visibleFrame(fw, fh, sr.width, sr.height) : FULL_FRAME;
      return { sx: sr.left - rr.left, sy: sr.top - rr.top, sw: sr.width, sh: sr.height, vf };
    }
    const hide = (el: Element | null | undefined) => el?.setAttribute('visibility', 'hidden');
    const show = (el: Element | null | undefined) => el?.setAttribute('visibility', 'visible');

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

      // The body on screen, smoothed lightly so nothing jitters.
      if (fresh && view) {
        const map = (p: Pt) => ({ x: g.sx + toScreenX(p.x, g.vf, g.sw), y: g.sy + toScreenY(p.y, g.vf, g.sh) });
        const k = pts.ok ? 1 - Math.exp(-dt / 45) : 1;
        const step = (o: Pt, p: Pt) => { o.x += (p.x - o.x) * k; o.y += (p.y - o.y) * k; };
        step(pts.s, map(view.shoulder));
        step(pts.e, map(view.elbow));
        step(pts.w, map(view.wrist));
        step(pts.h, map(view.hip));
        step(pts.n, map(view.nose));
        const leg = floor ? view.knee : view.ankle ?? view.knee;
        if (leg) {
          if (!pts.leg) { const m = map(leg); pts.l.x = m.x; pts.l.y = m.y; }
          step(pts.l, map(leg));
          pts.leg = true;
        }
        // On the toes the line runs on to the heel, when the camera sees it.
        if (toes && view.ankle) {
          if (!pts.ank) { const m = map(view.ankle); pts.a.x = m.x; pts.a.y = m.y; }
          step(pts.a, map(view.ankle));
          pts.ank = true;
        } else pts.ank = false;
        pts.ok = true;
      }

      // ── the window round the player ─────────────────────────────────
      if (!revealRef.current.on) {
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
        const xs = pts.ok ? [pts.s.x, pts.h.x, pts.n.x, ...(pts.leg ? [pts.l.x] : []), ...(pts.ank ? [pts.a.x] : [])] : [sc.shoulderX];
        let cx: number;
        let cy: number;
        let rx: number;
        let ry: number;
        if (sc.mat) {
          // On the mat: a wide window from beyond the knees to beyond the head, down to the mat.
          const lo = Math.min(...xs, sc.mat.geo.x0 + sc.mat.head * tr * 0.2) - tr * 0.4;
          const hi = Math.max(...xs, sc.mat.geo.x1 - sc.mat.head * tr * 0.2) + tr * 0.4;
          const top = Math.min(pts.ok ? Math.min(pts.n.y, pts.s.y, pts.h.y) : sc.headTop, sc.headTop) - tr * 0.4;
          const bottom = sc.mat.floorY + tr * 0.14;
          cx = (lo + hi) / 2 - g.sx;
          cy = (top + bottom) / 2 - g.sy;
          rx = Math.min(g.sw * 0.78, ((hi - lo) / 2) * 1.12);
          ry = ((bottom - top) / 2) * 1.1;
        } else {
          const back = (sc.front > 0 ? Math.min(...xs) : Math.max(...xs)) - sc.front * tr * 0.7;
          const top = (pts.ok ? pts.n.y : sc.headTop + tr * 0.5) - tr * 0.75;
          const bottom = sc.footY + tr * 0.25;
          cx = (back + sc.wallX) / 2 - g.sx;
          cy = (top + bottom) / 2 - g.sy;
          rx = Math.min(g.sw * 0.7, Math.abs(sc.wallX - back) / 2 * 1.22 + tr * 0.2);
          ry = ((bottom - top) / 2) * 1.12;
        }
        win.cx += (cx - win.cx) * kP;
        win.cy += (cy - win.cy) * kP;
        win.rx += (rx - win.rx) * kR;
        win.ry += (ry - win.ry) * kR;
        const mask = `radial-gradient(${win.rx.toFixed(0)}px ${win.ry.toFixed(0)}px at ${win.cx.toFixed(0)}px ${win.cy.toFixed(0)}px, #000 0%, #000 60%, rgba(0,0,0,0.62) 77%, rgba(0,0,0,0.16) 91%, rgba(0,0,0,0) 100%), `
          + 'linear-gradient(180deg, transparent 0%, #000 4%, #000 96%, transparent 100%), '
          + 'linear-gradient(90deg, transparent 0%, #000 3%, #000 97%, transparent 100%)';
        if (mask !== lastMask) {
          lastMask = mask;
          stage.style.webkitMaskImage = mask;
          stage.style.maskImage = mask;
          stage.style.setProperty('-webkit-mask-composite', 'source-in, source-in');
          stage.style.setProperty('mask-composite', 'intersect, intersect');
        }
      }

      if (!sc) return;
      const stageNow = view?.stage ?? hudRef.current.stage;
      const live = (stageNow === 'ready' || stageNow === 'count' || stageNow === 'set') && pts.ok && fresh;

      // ── the arc round the elbow: how near a right angle ────────────
      if (live && view) {
        show(arcGroupRef.current);
        // Shown as the elbow bends; out of the way with the arms straight.
        arcGroupRef.current?.setAttribute('opacity', Math.min(1, Math.max(0, (depthShown - 0.03) * 5)).toFixed(2));
        const ex = pts.e.x;
        const ey = pts.e.y;
        const ux = pts.s.x - ex;
        const uy = pts.s.y - ey;
        const ul = Math.max(1e-6, Math.hypot(ux, uy));
        const fx = pts.w.x - ex;
        const fy = pts.w.y - ey;
        // Which way the forearm turns from straight: kept while the arm is straight.
        const cross = (-ux) * fy - (-uy) * fx;
        if ((view.angle ?? 180) < 165 && Math.abs(cross) > ul * 2) turn = cross > 0 ? 1 : -1;
        const R = Math.max(20, Math.min(70, Math.hypot(fx, fy) * 0.5));
        const base = Math.atan2(-uy, -ux);
        const at = (phi: number) => ({ x: ex + R * Math.cos(base + turn * phi), y: ey + R * Math.sin(base + turn * phi) });
        const sweep = turn > 0 ? 1 : 0;
        const full = Math.PI / 2;
        depthShown += (view.depth - depthShown) * (1 - Math.exp(-dt / 50));
        const p0 = at(0);
        const pm = at(full);
        arcTrackRef.current?.setAttribute('d', `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)} A ${R.toFixed(1)} ${R.toFixed(1)} 0 0 ${sweep} ${pm.x.toFixed(1)} ${pm.y.toFixed(1)}`);
        const pc = at(Math.max(0.001, depthShown * full));
        arcFillRef.current?.setAttribute('d', `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)} A ${R.toFixed(1)} ${R.toFixed(1)} 0 0 ${sweep} ${pc.x.toFixed(1)} ${pc.y.toFixed(1)}`);
        const reached = view.depth >= 0.999;
        arcFillRef.current?.setAttribute('stroke', reached ? GOOD : SAFFRON_LIGHT);
        arcDotRef.current?.setAttribute('cx', pc.x.toFixed(1));
        arcDotRef.current?.setAttribute('cy', pc.y.toFixed(1));
        arcDotRef.current?.setAttribute('fill', reached ? '#9BE3A4' : MARIGOLD_LIGHT);
        const lab = labelRef.current;
        if (lab) {
          const pl = at(full + 0.32);
          lab.setAttribute('x', pl.x.toFixed(1));
          lab.setAttribute('y', (pl.y + 6).toFixed(1));
          lab.setAttribute('fill', reached ? '#9BE3A4' : KHADI);
        }
        // The right-angle mark at the elbow, when it is there.
        const sq = squareRef.current;
        if (sq) {
          if (reached) {
            const a = R * 0.38;
            const u = { x: ux / ul, y: uy / ul };
            const pTo = { x: Math.cos(base + turn * full), y: Math.sin(base + turn * full) };
            const q1 = { x: ex + u.x * a, y: ey + u.y * a };
            const q3 = { x: ex + pTo.x * a, y: ey + pTo.y * a };
            const q2 = { x: q1.x + (q3.x - ex), y: q1.y + (q3.y - ey) };
            sq.setAttribute('d', `M${q1.x.toFixed(1)} ${q1.y.toFixed(1)} L ${q2.x.toFixed(1)} ${q2.y.toFixed(1)} L ${q3.x.toFixed(1)} ${q3.y.toFixed(1)}`);
            show(sq);
          } else hide(sq);
        }
      } else {
        hide(arcGroupRef.current);
        depthShown = 0;
      }

      // ── the line of the body: ankle (on the mat, the knee), hip, shoulder ──
      const line = lineRef.current;
      const glow = lineGlowRef.current;
      const plank = plankRef.current;
      const hipDot = hipDotRef.current;
      const lineOn = live && pts.leg && !!view && view.body !== null;
      if (line && glow) {
        if (lineOn && view) {
          const heel = toes && pts.ank ? `${pts.a.x.toFixed(1)},${pts.a.y.toFixed(1)} ` : '';
          const ptsStr = `${heel}${pts.l.x.toFixed(1)},${pts.l.y.toFixed(1)} ${pts.h.x.toFixed(1)},${pts.h.y.toFixed(1)} ${pts.s.x.toFixed(1)},${pts.s.y.toFixed(1)}`;
          line.setAttribute('points', ptsStr);
          glow.setAttribute('points', ptsStr);
          // On the mat the line warms to amber as the hips leave it, red when it breaks.
          const col = view.bent ? WARN : floor && view.lineFrac >= 0.56 ? '#F2A33A' : TURMERIC;
          line.setAttribute('stroke', col);
          glow.setAttribute('stroke', rgba(col, view.bent ? 0.35 : 0.28));
          show(line);
          show(glow);
        } else {
          hide(line);
          hide(glow);
        }
      }
      if (plank && hipDot) {
        if (floor && lineOn && view) {
          // The plank of teak: the straight line from the knee (on the toes, the heel) to the shoulder the body should keep.
          const end = toes && pts.ank ? pts.a : pts.l;
          plank.setAttribute('x1', end.x.toFixed(1));
          plank.setAttribute('y1', end.y.toFixed(1));
          plank.setAttribute('x2', pts.s.x.toFixed(1));
          plank.setAttribute('y2', pts.s.y.toFixed(1));
          hipDot.setAttribute('cx', pts.h.x.toFixed(1));
          hipDot.setAttribute('cy', pts.h.y.toFixed(1));
          hipDot.setAttribute('fill', view.bent ? WARN : levelColour(view.lineFrac));
          show(plank);
          show(hipDot);
        } else {
          hide(plank);
          hide(hipDot);
        }
      }

      // ── on the toes: a red ring at the knee when it comes down to the mat ──
      const ring = kneeRingRef.current;
      if (ring) {
        if (toes && live && view && view.kneesDown && pts.leg) {
          ring.setAttribute('cx', pts.l.x.toFixed(1));
          ring.setAttribute('cy', pts.l.y.toFixed(1));
          ring.setAttribute('r', Math.max(14, sc.trPx * 0.2).toFixed(1));
          show(ring);
        } else hide(ring);
      }

      // ── the spirit level over the back (on the mat) ───────────────
      const lv = levelRef.current;
      if (lv && floor) {
        const want = live ? 1 : 0;
        levelOn += (want - levelOn) * (1 - Math.exp(-dt / 160));
        lv.style.opacity = levelOn.toFixed(2);
        const frac = live && view ? (view.bent ? 1 : view.lineFrac) : 0;
        const target = live && view ? (view.lineSide || 1) * Math.min(1, frac) * 36 : 0;
        bubble += (target - bubble) * (1 - Math.exp(-dt / 90));
        bubbleRef.current?.setAttribute('transform', `translate(${bubble.toFixed(1)} 0)`);
        vialRef.current?.setAttribute('fill', levelColour(frac));
      }

      // ── a glow under the hand on the wall (on the mat, on the floor) ──
      const palm = palmRef.current;
      if (palm) {
        if (live && sc.mat) {
          palm.setAttribute('cx', pts.w.x.toFixed(1));
          palm.setAttribute('cy', (sc.mat.floorY - 2).toFixed(1));
          palm.setAttribute('rx', (sc.trPx * 0.26).toFixed(1));
          palm.setAttribute('ry', (sc.trPx * 0.06).toFixed(1));
          show(palm);
        } else if (live) {
          palm.setAttribute('cx', (sc.wallX + sc.front * 4).toFixed(1));
          palm.setAttribute('cy', pts.w.y.toFixed(1));
          palm.setAttribute('rx', (sc.trPx * 0.14).toFixed(1));
          palm.setAttribute('ry', (sc.trPx * 0.3).toFixed(1));
          show(palm);
        } else hide(palm);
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
        if (fig) (floor ? drawMatFigure : drawWallFigure)(fig, lm, DEMO_FRAME.w, DEMO_FRAME.h);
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

    function startDetLoop(cb: PuFrameCallback) {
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
      // During the camera check the picture fills the screen (object-cover)
      // and a wide phone screen crops its top and bottom. Once the check
      // locks, the akhada shows the whole camera picture, uncropped, so a
      // standing player is checked against the whole frame: they need not
      // step back further than the game itself needs.
      engines.calib?.setVisibleFrame(FULL_FRAME);
    }

    function finishGame(rawData: Raw) {
      if (!alive) return;
      stopDetLoop();
      stopAkhada();
      releaseWakeLock();
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      setPhase('done');
      onCompleteRef.current({
        rawScore: spec.rawScore(rawData),
        duration: Math.round(rawData.elapsedSec),
        rawData: rawData as unknown as Record<string, unknown>,
      });
    }

    const calibIntro = spec.calibIntro ?? WALL_CALIB_INTRO;
    engines.calib = createPuCalibrationEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onMessageUpdate: msg => { if (alive) setCalibMsg(msg); },
      onChecklistUpdate: () => {},
      onProgressUpdate: frac => { if (alive) setCalibProgress(frac); },
      onTimeout: () => { if (alive) setCalibTimeout(true); },
      onLocked: () => {},
      onComplete: (c: PuCalibration) => {
        if (!alive) return;
        setCal(c);
        setPhase('playing');
        revealRef.current = { on: true, at: performance.now() };
        setRevealed(true);
        setStoryOn(true);
        if (storyTimer) clearTimeout(storyTimer);
        storyTimer = setTimeout(() => { if (alive) setStoryOn(false); }, STORY_MS);
        startAkhada();
        acquireWakeLock();
        engines.activity!.startGame(c);
      },
    }, { posture: floor ? 'floor' : 'wall', support: toes ? 'toes' : 'knees' });

    engines.activity = spec.createActivityEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onHUDUpdate: h => {
        hudRef.current = h;
        if (alive) setHud(h);
      },
      onView: v => { viewRef.current = v; },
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
        setCalibMsg(calibIntro);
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
        setCalibMsg(calibIntro);
        engines.calib!.start();
      } catch (err) {
        console.error(`[PushUpL${spec.levelNumber}] Init failed:`, err);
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
      stopAkhada();
      releaseWakeLock();
      try { poseLandmarker?.close?.(); } catch { /* already closed */ }
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const portraitScreen = W > 0 && H > 0 && W / H < 0.9;
  const playing = phase === 'playing' || phase === 'done';
  const showCalib = (phase === 'init' || phase === 'loading' || phase === 'calib') && !cameraError;
  const stage = hud.stage;
  const ending = stage === 'ending';
  const finishedWell = ending && hud.completed === true && hud.all > 0;
  const recent = toast && typeof performance !== 'undefined' ? toast.k : -1;
  const ustadPose: UstadPose = stage === 'show' ? 'show'
    : toes && stage === 'set' && hud.lineWarn === 0 && hud.message === 'Up on your toes, knees off the mat.' ? 'point'
    : stage === 'bas' && hud.endedBy === 'bodyLine' ? 'hold'
    : stage === 'bas' || ending ? (hud.dands > 0 ? 'cheer' : 'rest')
      : floor && stage === 'set' && hud.lineWarn > 0 ? 'point'
      : stage === 'set' && hud.restFrac > 0 ? 'hold'
        : toast && recent === hud.eventKey && (toast.kind === 'shallow' || toast.kind === 'bent' || toast.kind === 'shortTop') ? 'point'
          : toast && recent === hud.eventKey && toast.kind === 'dand' && hud.dands % 5 === 0 ? 'cheer'
            : stage === 'intro' ? 'rest' : 'watch';
  const showGuide = playing && !storyOn && !ending && stage !== 'intro';
  // The sun comes up with the dands; up at a finished set.
  // At sunrise (Level 3) the sun is already clearing the ridge.
  const dawn = finishedWell ? 1 : sunrise ? Math.min(0.95, 0.5 + hud.dands * 0.025) : Math.min(0.85, 0.08 + hud.dands * 0.04);
  const finale = (stage === 'bas' || ending) && hud.dands > 0;
  const endingContent = ending ? spec.ending(hud, playerRef.current) : null;

  return (
    <div
      ref={rootRef}
      {...{ [AKHADA_LAYER_ATTR]: '' }}
      className="relative w-full overflow-hidden"
      style={{ height: '100dvh', background: '#1A0C08' }}
      data-ak-demo={demo ? 'on' : undefined}
      data-ak-phase={demo ? phase : undefined}
      data-ak-stage={demo ? stage : undefined}
      data-ak-dands={demo ? String(hud.dands) : undefined}
      data-ak-event={demo ? `${hud.lastEvent ?? ''}:${hud.eventKey}` : undefined}
      data-ak-rest={demo ? (hud.restFrac > 0 ? 'on' : 'off') : undefined}
    >
      <AkhadaChrome />
      <style>{AKHADA_WORLD_CSS + AKHADA_CAST_CSS + (floor ? AKHADA_MAT_CSS : '')}</style>

      {/* The akhada at Kolhapur, under the camera picture. */}
      {revealed && scene ? (
        <AkhadaWorld
          W={W} H={H} groundY={scene.footY} horizonY={scene.horizonY} vanishX={scene.vanishX} bodyPx={scene.bodyPx}
          backSide={scene.backSide} dawn={dawn} cheerKey={finale ? hud.dands + 1000 : cheer.key} cheering={finale || cheer.on} count={hud.dands}
          bigCheer={finale || (hud.dands > 0 && hud.dands % 5 === 0)} mood={sunrise ? 'sunrise' : 'dawn'}
        />
      ) : null}

      {/* On the mat: the whole dhurrie, under the camera picture (seen beyond the window round the player). */}
      {scene?.mat ? (
        <div className="absolute inset-0 pointer-events-none akw-in">
          <AkhadaMat g={scene.mat.geo} part="under" variant={toes ? 'full' : 'knee'} />
        </div>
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
            style={{ transform: 'scaleX(-1)', filter: revealed ? 'sepia(0.14) saturate(1.06) contrast(1.04) brightness(1.02)' : undefined }} />
        )}
        {revealed ? (
          <div className="absolute inset-0 pointer-events-none"
            style={{ background: 'linear-gradient(180deg, rgba(255,190,150,0.14), rgba(255,150,90,0.1))', mixBlendMode: 'soft-light' }} />
        ) : null}
        <canvas ref={canvasRef}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          style={{ transform: 'scaleX(-1)' }} />
      </div>

      {/* On the mat: its near edge over the real floor in front of the hands and knees, the diyas, the lota. */}
      {scene?.mat ? (
        <>
          <div className="absolute inset-0 pointer-events-none akw-in">
            <AkhadaMat g={scene.mat.geo} part="over" variant={toes ? 'full' : 'knee'} />
          </div>
          <div className="absolute pointer-events-none akw-in" style={{ left: scene.mat.lota.x - scene.mat.lota.w / 2, top: scene.mat.lota.y - scene.mat.lota.w * 0.64, width: scene.mat.lota.w, height: scene.mat.lota.w * 0.7 }}>
            <LotaAndTowel style={{ width: '100%', height: '100%', transform: scene.mat.head < 0 ? 'scaleX(-1)' : undefined }} />
          </div>
          <div className="absolute pointer-events-none akw-in" style={{ left: scene.mat.dhol.x - scene.mat.dhol.size / 2, top: scene.mat.dhol.top, zIndex: 12 }}>
            <DholStand count={hud.dands} beat={hud.lastEvent === 'dand' ? hud.dands : 0} size={scene.mat.dhol.size} />
          </div>
          {hud.dands > 0 ? (
            <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 12 }}>
              <MarigoldTally count={hud.dands} x0={scene.mat.tally.x0} x1={scene.mat.tally.x1} y={scene.mat.tally.y} step={scene.mat.tally.step} size={scene.mat.tally.size} />
            </div>
          ) : null}
          <div ref={levelRef} className="absolute pointer-events-none" style={{ left: scene.mat.level.x - scene.mat.level.w / 2, top: scene.mat.level.y - scene.mat.level.w * 0.2, zIndex: 13, opacity: 0 }}>
            <SpiritLevel ref={bubbleRef} vialRef={vialRef} w={scene.mat.level.w} />
          </div>
        </>
      ) : null}

      {/* The akhada's old mud wall, over the real one, from the hands to the edge. */}
      {scene && !scene.mat ? (
        <div className="absolute inset-0 pointer-events-none akw-in">
          <AkhadaWall W={W} H={H} wallX={scene.wallX} front={scene.front} horizonY={scene.horizonY} vanishX={scene.vanishX} groundY={scene.footY} topY={scene.wallTopY} />
        </div>
      ) : null}

      {/* The dhol on its peg, and the wall's lime tally beneath it. */}
      {scene && !scene.mat ? (
        <>
          <div className="absolute pointer-events-none ak-swing" style={{ left: scene.dhol.x - scene.dhol.size / 2, top: scene.dhol.y, width: scene.dhol.size, height: scene.dhol.size * 1.1, zIndex: 12 }}>
            <Dhol count={hud.dands} beat={hud.lastEvent === 'dand' ? hud.dands : 0} />
          </div>
          {hud.dands > 0 ? (
            <div className="absolute pointer-events-none" style={{ left: scene.tally.x - scene.tally.w / 2, top: scene.tally.y, width: scene.tally.w, height: scene.tally.w * 0.45, zIndex: 11 }}>
              <ChalkTally count={hud.dands} />
            </div>
          ) : null}
        </>
      ) : null}

      {/* On the player: the arc at the elbow, the line of the body, the hand on the wall. */}
      {scene ? (
        <svg className="absolute inset-0 pointer-events-none" width={W} height={H} viewBox={`0 0 ${W || 1} ${H || 1}`} aria-hidden="true" style={{ zIndex: 13 }}>
          <ellipse ref={palmRef} fill={rgba(SAFFRON_LIGHT, 0.32)} visibility="hidden" />
          <line ref={plankRef} stroke={rgba(TEAK_LIGHT, 0.55)} strokeWidth={9} strokeLinecap="round" visibility="hidden" />
          <polyline ref={lineGlowRef} fill="none" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" visibility="hidden" />
          <polyline ref={lineRef} fill="none" strokeWidth={3.2} strokeDasharray="10 8" strokeLinecap="round" strokeLinejoin="round" visibility="hidden" />
          <circle ref={hipDotRef} r={8} stroke={MAROON_DEEP} strokeWidth={2} visibility="hidden" />
          <circle ref={kneeRingRef} r={16} fill={rgba(WARN, 0.18)} stroke={WARN} strokeWidth={3.5} strokeDasharray="6 4" visibility="hidden" />
          <g ref={arcGroupRef} visibility="hidden">
            <path ref={arcTrackRef} fill="none" stroke="rgba(30, 10, 4, 0.42)" strokeWidth={11} strokeLinecap="round" />
            <path ref={arcFillRef} fill="none" stroke={SAFFRON_LIGHT} strokeWidth={6} strokeLinecap="round" />
            <path ref={squareRef} fill="none" stroke={GOOD} strokeWidth={3.4} strokeLinejoin="round" visibility="hidden" />
            <circle ref={arcDotRef} r={7} fill={MARIGOLD_LIGHT} stroke={MAROON_DEEP} strokeWidth={1.6} />
            <text ref={labelRef} textAnchor="middle" fontFamily={AKHADA_DISPLAY} fontWeight={600} fontSize={22} fill={KHADI}
              stroke={rgba(MAROON_DEEP, 0.85)} strokeWidth={3} paintOrder="stroke">90°</text>
          </g>
        </svg>
      ) : null}

      {/* Ustad, in the foreground. */}
      {scene?.ustad ? (
        <div className="absolute pointer-events-none" style={{ left: scene.ustad.x, top: scene.ustad.y, width: scene.ustad.w, height: scene.ustad.h, zIndex: 14 }}>
          <div style={{ width: '100%', height: '100%', transform: scene.backSide === 'right' ? 'scaleX(-1)' : undefined }}>
            <Ustad pose={ustadPose} style={{ width: '100%', height: '100%', overflow: 'visible' }} />
          </div>
        </div>
      ) : null}

      {/* A saffron flash for every clean dand. */}
      {stage === 'set' && hud.lastEvent === 'dand' ? (
        <div key={`f${hud.eventKey}`} className="absolute inset-0 pointer-events-none ak-flash" style={{ zIndex: 15, background: `radial-gradient(60% 60% at 50% 50%, rgba(0,0,0,0) 50%, ${rgba(SAFFRON, 0.35)} 100%)` }} />
      ) : null}

      {/* At sunrise: a marigold toran across the top. */}
      {sunrise && scene ? (
        <div className="absolute pointer-events-none akw-in" style={{ left: 0, top: 0, width: W, zIndex: 11 }}>
          <Toran W={W} h={compact ? 30 : 44} />
        </div>
      ) : null}

      {/* ── the HUD ───────────────────────────────────────────────────── */}
      {playing && scene ? (
        <TitlePlate levelNumber={spec.levelNumber} levelName={spec.levelName} compact={compact} chip={rankTitle ?? spec.chip} chipPop={!!rankTitle} />
      ) : null}
      {scene && ribbon && stage === 'set' ? (
        <RankRibbon key={ribbon.key} title={ribbon.title} line={ribbon.line} x={scene.burst.x} y={scene.burst.y} compact={compact} />
      ) : null}

      {scene && toast && stage === 'set' ? (
        <EventToast kind={toast.kind} k={toast.k} n={toast.n} x={scene.toast.x} y={scene.toast.y} floor={floor} />
      ) : null}

      {scene && stage === 'count' ? <CountBurst text={hud.count > 0 ? String(hud.count) : 'Dand!'} x={scene.burst.x} y={scene.burst.y} size={scene.burst.size} /> : null}
      {scene && stage === 'set' && hud.count === 0 && hud.dands === 0 && hud.all === 0 && hud.setSec < 1 ? (
        <CountBurst text="Dand!" x={scene.burst.x} y={scene.burst.y} size={scene.burst.size} />
      ) : null}
      {scene && stage === 'bas' ? (
        <CountBurst text={hud.endedBy === 'bodyLine' || hud.endedBy === 'up' || hud.dands === 0 ? 'Bas!' : 'Shabaash!'} x={scene.burst.x} y={scene.burst.y} size={scene.burst.size} />
      ) : null}
      {scene?.mat && stage === 'bas' && hud.endedBy === 'bodyLine' ? (
        hud.breakKind === 'knees'
          ? <BreakTag text="Knees down" x={scene.mat.kneeX} y={scene.mat.kneeY - scene.trPx * 0.6} />
          : <BreakTag text={hud.breakKind === 'pike' ? 'Hips rose' : 'Hips dropped'} x={scene.mat.hipX} y={scene.mat.hipY - scene.trPx * 0.55} />
      ) : null}

      {showGuide && scene ? (
        <GuideCard eyebrow={hud.eyebrow} message={hud.message} tone={hud.tone} stage={stage} readyFrac={hud.readyFrac}
          restFrac={hud.restFrac} restLeft={hud.restLeft} width={scene.guideW} compact={compact} side={scene.guideSide} diagram={toes ? 'full' : floor ? 'knee' : 'wall'} />
      ) : null}

      {storyOn && playing ? <StoryCaption title={spec.story.title} level={spec.levelName} line={spec.story.line} compact={compact} /> : null}

      {!hud.tracking && playing && (stage === 'set' || stage === 'ready') ? <LostChip /> : null}

      {finishedWell ? <PetalFall /> : null}

      {ending && endingContent ? (
        <EndingCard
          completed={finishedWell}
          count={hud.dands}
          stats={endingContent.stats}
          line={endingContent.line}
          nextLabel={endingContent.nextLabel}
          compact={compact}
          eyebrow={endingContent.eyebrow}
          title={endingContent.title}
          chip={endingContent.chip}
          note={endingContent.note}
        />
      ) : null}

      {showCalib ? (
        <CalibrationOverlay
          gameName={spec.gameName}
          message={calibMsg}
          checklist={[]}
          progress={calibProgress}
          showTimeout={calibTimeout}
          timeoutMessage={spec.calibTimeout ?? WALL_CALIB_TIMEOUT}
          onRetry={() => { if (typeof window !== 'undefined') window.location.reload(); }}
        />
      ) : null}

      {portraitScreen && !cameraError ? <AkhadaRotateNotice text={spec.rotateText} /> : null}

      {cameraError ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-50 gap-5 px-6" style={{ background: MAROON_DEEP }}>
          <p className="text-[14px] text-center max-w-xs leading-relaxed" style={{ color: KHADI, fontFamily: AKHADA_BODY }}>{cameraError}</p>
          <button type="button"
            onClick={() => { if (typeof window !== 'undefined') window.location.reload(); }}
            className="px-6 py-2.5 rounded-lg font-bold text-[14px]"
            style={{ background: SAFFRON, color: MAROON_DEEP }}>
            Retry
          </button>
        </div>
      ) : null}
    </div>
  );
}
