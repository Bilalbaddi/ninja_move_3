'use client';

/**
 * FourStageGameLayer — the game layer every Four-Stage Balance level plays
 * through ("The Rope Walkers of Pushkar"). A level hands it its id, names,
 * script and engine factory; the camera, the pose model, the camera check,
 * the painted fair and the finish are one piece of code for all three levels.
 *
 * Phase machine: init → loading → calib → playing → done
 *
 * The picture. The phone stands upright 2–3 m in front of the player (Code X
 * p.13). During the camera check the whole camera picture fills the screen
 * under the shared calibration screen (the Stapu Champion flow). Once it
 * locks, the Pushkar fair fades in round the player: the camera picture moves
 * into a "stage" that keeps the camera's own shape (nothing is cropped, so
 * the feet stay in view), cut down to a soft window that follows the player,
 * with the painted world everywhere else. Above the player hangs the rope
 * they will one day walk: it wobbles as they sway. Dadi Nat teaches from the
 * side, the drummer counts each hold on his nagaras, and the crowd throws
 * marigolds when a stance is held.
 *
 * Mirror convention: CSS scaleX(-1) on video and canvas; raw lm.x in the
 * engines; `toScreenX` maps raw to the mirrored crop of the stage.
 *
 * Level 3 (The Night Show) asks for the night: the fair by lantern light seen
 * from the high rope (`scene.night`), two spotlights on the player, a string
 * of paper lanterns overhead in place of the rope (it swings as they sway,
 * and its lanterns light one by one as the drum roll goes on), the rope
 * under the feet on a tall bamboo tower (`scene.highRope`), sky lanterns
 * rising for every hold kept to the last beat, and fireworks at the end.
 *
 * `demo` asks for no camera and loads no pose model: a scripted player in a
 * plain room stands in for the camera and everything after that is the real
 * code. Used by /dev/pushkar only.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  createFsbCalibrationEngine, type FsbCalibration, type FsbCalibrationEngine, type FsbFrameCallback,
} from '@/lib/four-stage/fsb-calibration';
import {
  initialFsbHud, type FsbHud, type FsbLevelScript, type FsbRoundCallbacks, type FsbRoundEngine, type FsbRoundOptions, type FsbView,
} from '@/lib/four-stage/fsb-round';
import { FULL_FRAME, toScreenLen, toScreenX, toScreenY, visibleFrame, type Lm, type VisibleFrame } from '@/lib/four-stage/fsb-geometry';
import {
  cancelAllSpeech, setFairCrowd, sfxCrowdCheer, sfxFireworks, sfxMarigolds, sfxSkyLanterns, sfxTurban, startFair, stopFair,
} from '@/lib/four-stage/fsb-audio';
import { createFsbPerformer, DEMO_FRAME, type FsbPerformerOptions } from '@/lib/four-stage/fsb-test-body';
import type { StanceId } from '@/lib/four-stage/fsb-stances';
import type { GameResult } from '@/lib/game/use-game-store';
import { acquireWakeLock, releaseWakeLock } from '@/lib/game/wake-lock';
import { drawDemoFigure } from '@/lib/tea-garden/tea-demo-figure';
import { CalibrationOverlay } from './calibration-overlay-iso';
import PushkarWorld, { PUSHKAR_WORLD_CSS } from './pushkar-world';
import { DadiNat, Drummer, PUSHKAR_CAST_CSS, RedSafa, type DadiPose } from './pushkar-cast';
import {
  BeatBadge, EndingCard, GuideCard, MarigoldShower, PUSHKAR_LAYER_ATTR, PushkarChrome, Sparkle, StanceDiagram, StoryCaption, TitlePlate,
} from './pushkar-overlay';
import { BRASS_LIGHT, CREAM, INDIGO_DEEP, MARIGOLD, rgba } from './pushkar-palette';
import { CROWD_GROUPS, CrowdDefs, CrowdGroup, PUSHKAR_CROWD_CSS } from './pushkar-crowd';
import { ChapterCaption, Garland, PUSHKAR_ROPE_CSS, ropeRibbon, trestlePaths } from './pushkar-rope-scene';
import PushkarNightWorld, { PUSHKAR_NIGHT_WORLD_CSS } from './pushkar-night-world';
import { ArmsChip, Fireworks, Kandil, NightDefs, PUSHKAR_NIGHT_CSS, SkyLanterns } from './pushkar-night-scene';
import { PK_BODY } from './pushkar-fonts';

type Phase = 'init' | 'loading' | 'calib' | 'playing' | 'done';

export interface GameLayerProps {
  age: number;
  gender: string;
  onComplete: (result: GameResult) => void;
  /** Development preview: no camera, no pose model, a scripted player. */
  demo?: boolean;
}

/** Who is standing, as the player gave it before the activity. */
export interface FsbLayerPlayer {
  age: number;
  gender?: string;
}

/** What a level hands the shared layer. */
export interface FsbLevelSpec<Raw extends { elapsedSec: number }> {
  gameId: string;
  gameName: string;
  levelNumber: number;
  levelName: string;
  /** The story moment shown once as the fair appears. */
  story: { title: string; line: string };
  script: FsbLevelScript;
  createActivityEngine: (cb: FsbRoundCallbacks<Raw>, opts: FsbRoundOptions, player: FsbLayerPlayer) => FsbRoundEngine;
  /** The layer's `rawScore` for a finished run. */
  rawScore: (raw: Raw) => number;
  /** The line on the ending card: every stance held, or not. */
  next: { done: string; notDone: string };
  /** What this level adds to the fair (Level 1 adds nothing). */
  scene?: FsbSceneSpec;
}

/** A level's additions to the Pushkar fair. */
export interface FsbSceneSpec {
  /** A crowd gathers: one group to start, one more with every stance held. */
  crowd?: boolean;
  /** The low rope appears under the feet from this stance on. */
  lowRopeFrom?: StanceId;
  /** The story moment shown as a stance is taught. */
  chapters?: Partial<Record<StanceId, { script: string; title: string; line: string }>>;
  /** What an apprentice who held every stance is given (default the red turban). */
  reward?: 'turban' | 'garland' | 'lanterns';
  /** Level 3: the night show, seen from the high rope. */
  night?: boolean;
  /** The rope under the feet is the high rope: its near tower runs down off the screen. */
  highRope?: boolean;
  /** The story moment for each slot as it is taught (Level 3: each foot), and on its second try. */
  slotChapters?: readonly { script: string; title: string; line: string; retryTitle?: string; retryLine?: string }[];
  /** A tag under each slot's footprint on the title plate (Level 3: "L", "R"). */
  slotTags?: readonly string[];
  /** The ending card's title when not every slot was held, and a small line under its rows. */
  restTitle?: string;
  endingNote?: string;
}

export interface FourStageGameLayerProps<Raw extends { elapsedSec: number }> extends GameLayerProps {
  spec: FsbLevelSpec<Raw>;
}

const STORY_MS = 4400;

/** The crowd's groups, back to front, so the nearer ones stand in front. */
const CROWD_DRAW_ORDER: readonly number[] = CROWD_GROUPS.map((_, i) => i).sort((a, b) => CROWD_GROUPS[b].depth - CROWD_GROUPS[a].depth);

/** Development only: a URL flag such as `?debugPose=1`. */
function devFlag(name: string): boolean {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get(name) === '1';
}

/** Development only: the demo performer's options from the URL (`?demoStep=sideBySide:6000`, `?demoSway=0.03`, `?demoWall=halfForward:4000`, Level 3 by turn below). */
function demoOptions(): FsbPerformerOptions {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return {};
  const q = new URLSearchParams(window.location.search);
  const pair = (v: string | null): Partial<Record<StanceId, number>> | undefined => {
    if (!v) return undefined;
    const [k, ms] = v.split(':');
    return { [k as StanceId]: Number(ms) };
  };
  // Level 3, by turn: `?demoUncross=0:12000`, `?demoStepTurn=1:18000`, `?demoWallTurn=0:9000`.
  const turnPair = (v: string | null): Partial<Record<number, number>> | undefined => {
    if (!v) return undefined;
    const [k, ms] = v.split(':');
    return { [Number(k)]: Number(ms) };
  };
  return {
    sway: Number(q.get('demoSway') ?? '') || undefined,
    stepAt: pair(q.get('demoStep')),
    wallAt: pair(q.get('demoWall')),
    uncrossAt: turnPair(q.get('demoUncross')),
    stepAtTurn: turnPair(q.get('demoStepTurn')),
    wallAtTurn: turnPair(q.get('demoWallTurn')),
  };
}

/** Development only: `?demoFrame=landscape` gives the demo a laptop camera's shape (portrait otherwise). */
function demoFrameOf(): { w: number; h: number } {
  if (process.env.NODE_ENV !== 'production' && typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).get('demoFrame') === 'landscape') return { w: 1280, h: 720 };
  return { w: DEMO_FRAME.w, h: DEMO_FRAME.h };
}

interface Rect { x: number; y: number; w: number; h: number }

/** Where the camera stage sits: the whole screen during the check, then the camera's own shape between the bands. */
function stageRect(W: number, H: number, aspect: number, revealed: boolean): { rect: Rect; portrait: boolean; top: number; bottom: number } {
  const portrait = W / Math.max(1, H) < 0.9;
  if (!revealed || !W || !H || !aspect) return { rect: { x: 0, y: 0, w: W, h: H }, portrait, top: 0, bottom: 0 };
  const top = portrait ? Math.max(74, Math.round(H * 0.085)) : 0;
  const bottom = portrait ? Math.round(Math.min(220, Math.max(150, H * 0.2))) : 0;
  const availW = W;
  const availH = Math.max(100, H - top - bottom);
  let w = Math.min(availW, availH * aspect);
  let h = w / aspect;
  if (h > availH) {
    h = availH;
    w = h * aspect;
  }
  return { rect: { x: (W - w) / 2, y: top + (availH - h) / 2, w, h }, portrait, top, bottom };
}

/** A soft spring for the rope. */
interface Spring { x: number; v: number }

function stepSpring(s: Spring, target: number, dt: number, k = 36, damp = 5.5): void {
  const t = Math.min(0.05, dt / 1000);
  s.v += ((target - s.x) * k - s.v * damp) * t;
  s.x += s.v * t;
}

export function FourStageGameLayer<Raw extends { elapsedSec: number }>({ spec, age, gender, onComplete, demo = false }: FourStageGameLayerProps<Raw>) {
  const [demoFrame] = useState(demoFrameOf);
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const figureRef = useRef<HTMLCanvasElement>(null);
  const ropeRef = useRef<SVGPathElement>(null);
  const ropeShadowRef = useRef<SVGPathElement>(null);
  const ropeTwistRef = useRef<SVGPathElement>(null);
  const poleRefs = useRef<(SVGPathElement | null)[]>([]);
  const pennantRefs = useRef<(SVGGElement | null)[]>([]);
  const lanternGlowRefs = useRef<(SVGCircleElement | null)[]>([]);
  const lanternBodyRefs = useRef<(SVGGElement | null)[]>([]);
  const beamRefs = useRef<(SVGPathElement | null)[]>([]);
  const poolRef = useRef<SVGEllipseElement>(null);
  const dadiRef = useRef<HTMLDivElement>(null);
  const drummerRef = useRef<HTMLDivElement>(null);
  const safaRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const crowdRefs = useRef<(HTMLDivElement | null)[]>([]);
  const garlandRef = useRef<HTMLDivElement>(null);
  const lowRopeRefs = useRef<Record<'shadow' | 'tail' | 'poleA' | 'poleB' | 'body' | 'weave' | 'twist' | 'knot', SVGPathElement | SVGCircleElement | null>>({
    shadow: null, tail: null, poleA: null, poleB: null, body: null, weave: null, twist: null, knot: null,
  });

  const onCompleteRef = useRef(onComplete);
  useEffect(() => { onCompleteRef.current = onComplete; });
  const playerRef = useRef<FsbLayerPlayer>({ age, gender });
  const viewRef = useRef<FsbView | null>(null);
  const hudRef = useRef<FsbHud>(initialFsbHud(spec.script.stances, spec.script.levelName, spec.script));
  const phaseRef = useRef<Phase>('init');
  const revealRef = useRef<{ on: boolean; at: number }>({ on: false, at: 0 });
  const frameRef = useRef<{ w: number; h: number }>({ w: demo ? demoFrame.w : 0, h: demo ? demoFrame.h : 0 });

  const [phase, setPhaseState] = useState<Phase>('init');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [calibMsg, setCalibMsg] = useState('Setting up the camera…');
  const [calibProgress, setCalibProgress] = useState(0);
  const [calibTimeout, setCalibTimeout] = useState(false);
  const [hud, setHud] = useState<FsbHud>(hudRef.current);
  const [size, setSize] = useState({ W: 0, H: 0 });
  const [aspect, setAspect] = useState(demo ? demoFrame.w / demoFrame.h : 9 / 16);
  const [revealed, setRevealed] = useState(false);
  const [storyOn, setStoryOn] = useState(false);
  const [showerKey, setShowerKey] = useState(0);
  const [cheerKey, setCheerKey] = useState(0);
  const [lanternKey, setLanternKey] = useState(0);
  const [lanternCount, setLanternCount] = useState(4);
  const [fireworksKey, setFireworksKey] = useState(0);
  const reward = spec.scene?.reward ?? 'turban';
  const night = !!spec.scene?.night;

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

  // A held stance: marigolds from the crowd (and, where a crowd has gathered, a cheer that grows with it).
  const lastEventRef = useRef(0);
  const heldCount = hud.results.filter(r => r?.held).length;
  useEffect(() => {
    if (hud.eventKey === lastEventRef.current) return;
    lastEventRef.current = hud.eventKey;
    if (hud.stage === 'held') {
      setShowerKey(k => k + 1);
      if (spec.scene?.night) {
        setLanternCount(5);
        setLanternKey(k => k + 1);
        setTimeout(() => { sfxSkyLanterns(false); }, 700);
      }
      if (spec.scene?.crowd) {
        setCheerKey(k => k + 1);
        sfxCrowdCheer(0.5 + 0.2 * heldCount);
        setFairCrowd(heldCount);
      }
    }
  }, [hud.eventKey, hud.stage, heldCount, spec.scene?.crowd, spec.scene?.night]);

  // The reward, once, when every stance was held: the red turban, or the crowd's garland.
  const turbanRef = useRef(false);
  useEffect(() => {
    if (hud.stage === 'ending' && hud.completed && !turbanRef.current) {
      turbanRef.current = true;
      sfxTurban();
      setTimeout(() => { sfxMarigolds(); }, 900);
      setShowerKey(k => k + 1);
      if (spec.scene?.crowd) setCheerKey(k => k + 1);
      if (spec.scene?.night) {
        // The finale: a whole flight of sky lanterns and fireworks over the fair.
        setLanternCount(22);
        setLanternKey(k => k + 1);
        setFireworksKey(k => k + 1);
        setTimeout(() => { sfxSkyLanterns(true); }, 400);
        setTimeout(() => { sfxFireworks(6); }, 1200);
        sfxCrowdCheer(1.2);
      }
    }
  }, [hud.stage, hud.completed, spec.scene?.crowd, spec.scene?.night]);

  // ── camera, pose model, engines, and the per-frame picture ──────────────
  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let poseLandmarker: any = null;
    let stream: MediaStream | null = null;
    let animFrameId: number | null = null;
    let paintId: number | null = null;
    let detecting = false;
    let frameCallback: FsbFrameCallback | null = null;
    let lastLandmarks: Lm[] | null = null;
    let lastVideoTime = -1;
    let storyTimer: ReturnType<typeof setTimeout> | null = null;
    const performer = demo ? createFsbPerformer({ ...demoOptions(), aspect: demoFrame.w / demoFrame.h, stature: demoFrame.w > demoFrame.h ? 0.74 : 0.76 }) : null;
    const engines: { calib?: FsbCalibrationEngine; activity?: FsbRoundEngine } = {};

    // ── the per-frame picture: window, rope, cast, turban ───────────────
    const box = { cx: 0, top: 0, bottom: 0, half: 0, ok: false };
    const win = { cx: 0, cy: 0, rx: 0, ry: 0 };
    const head = { x: 0, y: 0, r: 0, tilt: 0, ok: false };
    const rope: Spring = { x: 0, v: 0 };
    const ropeY: Spring = { x: 0, v: 0 };
    const feet = { x: 0, y: 0, ok: false };
    const shoulders = { lx: 0, ly: 0, rx: 0, ry: 0, ok: false };
    const lowRopeIdx = spec.scene?.lowRopeFrom ? spec.script.stances.indexOf(spec.scene.lowRopeFrom) : -1;
    let lastPaint = 0;
    let wasRevealed = false;
    let lastMask = '';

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

    function paint(now: number) {
      paintId = requestAnimationFrame(paint);
      const dt = lastPaint ? Math.min(80, now - lastPaint) : 16;
      lastPaint = now;
      const g = geom();
      const stage = stageRef.current;
      if (!g || !stage) return;
      const view = viewRef.current;
      const fresh = !!view && performance.now() - view.at < 700 && !!view.body;

      // The player's box on screen, smoothed.
      if (fresh && view?.body) {
        const b = view.body;
        const cx = g.sx + toScreenX(b.cx, g.vf, g.sw);
        const top = g.sy + toScreenY(b.top, g.vf, g.sh);
        const bottom = g.sy + toScreenY(b.bottom, g.vf, g.sh);
        const half = toScreenLen(b.half, g.vf, g.sh);
        const k = box.ok ? 1 - Math.exp(-dt / 140) : 1;
        box.cx += (cx - box.cx) * k;
        box.top += (top - box.top) * k;
        box.bottom += (bottom - box.bottom) * k;
        box.half += (half - box.half) * k;
        box.ok = true;
      }
      if (fresh && view?.head) {
        const hd = view.head;
        const x = g.sx + toScreenX(hd.x, g.vf, g.sw);
        const y = g.sy + toScreenY(hd.y, g.vf, g.sh);
        const r = toScreenLen(hd.r, g.vf, g.sh);
        const k = head.ok ? 1 - Math.exp(-dt / 90) : 1;
        head.x += (x - head.x) * k;
        head.y += (y - head.y) * k;
        head.r += (r - head.r) * k;
        // The picture is mirrored: a tilt in the raw picture is the opposite tilt on screen.
        head.tilt += (-hd.tilt - head.tilt) * k;
        head.ok = true;
      }

      const revealedNow = revealRef.current.on;
      // The window round the player.
      if (!revealedNow) {
        stage.style.webkitMaskImage = '';
        stage.style.maskImage = '';
        stage.style.removeProperty('-webkit-mask-composite');
        stage.style.removeProperty('mask-composite');
        lastMask = '';
        wasRevealed = false;
      } else {
        if (!wasRevealed) {
          wasRevealed = true;
          win.cx = g.sw / 2;
          win.cy = g.sh / 2;
          win.rx = Math.max(g.sw, g.sh);
          win.ry = Math.max(g.sw, g.sh);
        }
        const since = now - revealRef.current.at;
        const tauR = since < 2200 ? 520 : 200;
        const kR = 1 - Math.exp(-dt / tauR);
        const kP = 1 - Math.exp(-dt / 120);
        if (box.ok) {
          // A little low, so the feet sit well inside the clear middle of the window.
          const cy = (box.top + box.bottom) / 2 + (box.bottom - box.top) * 0.05 - g.sy;
          const ry = ((box.bottom - box.top) / 2) * 1.2;
          const rx = Math.min(g.sw * 0.62, Math.max(box.half * 1.35, ry * 0.5));
          win.cx += (box.cx - g.sx - win.cx) * kP;
          win.cy += (cy - win.cy) * kP;
          win.rx += (rx - win.rx) * kR;
          win.ry += (ry - win.ry) * kR;
        } else {
          // Nobody seen: a wide, soft window on the middle of the stage.
          win.cx += (g.sw / 2 - win.cx) * kP;
          win.cy += (g.sh / 2 - win.cy) * kP;
          win.rx += (g.sw * 0.5 - win.rx) * kR;
          win.ry += (g.sh * 0.55 - win.ry) * kR;
        }
        // The window, softened at the stage's own edges too, so no straight line of camera picture ever shows.
        const mask = `radial-gradient(${win.rx.toFixed(0)}px ${win.ry.toFixed(0)}px at ${win.cx.toFixed(0)}px ${win.cy.toFixed(0)}px, #000 0%, #000 60%, rgba(0,0,0,0.62) 77%, rgba(0,0,0,0.18) 90%, rgba(0,0,0,0) 100%), `
          + 'linear-gradient(180deg, transparent 0%, #000 5%, #000 93%, transparent 100%), '
          + 'linear-gradient(90deg, transparent 0%, #000 4%, #000 96%, transparent 100%)';
        // Only when it changed: a new mask repaints the camera picture.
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

      const portrait = g.W / Math.max(1, g.H) < 0.9;
      const H = g.H;
      const W = g.W;
      const pH = box.ok ? Math.max(60, box.bottom - box.top) : H * 0.7;
      const floor = box.ok ? box.bottom : g.sy + g.sh * 0.95;
      const left = box.ok ? box.cx - box.half : W * 0.4;
      const right = box.ok ? box.cx + box.half : W * 0.6;

      // Night: two follow-spots from the masts above, converging on the player, and their pool on the floor.
      if (spec.scene?.night && revealedNow) {
        const top = box.ok ? box.top : H * 0.2;
        const bottom = box.ok ? box.bottom : H * 0.9;
        const cxB = box.ok ? box.cx : W / 2;
        const halfB = box.ok ? box.half : W * 0.15;
        const apexes: [number, number][] = [[W * 0.06, -H * 0.06], [W * 0.94, -H * 0.06]];
        beamRefs.current.forEach((el, i) => {
          if (!el) return;
          const [ax, ay] = apexes[i];
          const w0 = Math.max(6, W * 0.008);
          const near = i === 0 ? cxB - halfB * 1.05 : cxB + halfB * 1.05;
          const far = i === 0 ? cxB + halfB * 0.55 : cxB - halfB * 0.55;
          el.setAttribute('d', `M${(ax - w0).toFixed(1)} ${ay.toFixed(1)} L ${(ax + w0).toFixed(1)} ${ay.toFixed(1)} L ${(i === 0 ? far : near).toFixed(1)} ${(bottom + (bottom - top) * 0.04).toFixed(1)} L ${(i === 0 ? near : far).toFixed(1)} ${(bottom + (bottom - top) * 0.04).toFixed(1)} Z`);
        });
        const pool = poolRef.current;
        if (pool) {
          pool.setAttribute('cx', cxB.toFixed(1));
          pool.setAttribute('cy', (bottom - (bottom - top) * 0.02).toFixed(1));
          pool.setAttribute('rx', (halfB * 1.9).toFixed(1));
          pool.setAttribute('ry', (halfB * 0.42).toFixed(1));
        }
      }

      // The rope above the player, between two bamboo trestles.
      const holding = !!view?.holding;
      const swayTarget = holding ? (view?.sway ?? 0) : 0;
      stepSpring(rope, swayTarget, dt);
      const topBand = portrait ? Math.max(74, H * 0.085) : 0;
      // At night the lanterns hang below their string: it is strung higher, so none of them hangs in front of the face.
      const lanternHang = spec.scene?.night ? 64 * (portrait ? 0.62 : 0.86) + W * 0.022 : 0;
      const ropeTarget = Math.max(topBand + 10, (box.ok ? box.top : g.sy) - H * 0.025 - lanternHang);
      if (!ropeY.x) ropeY.x = ropeTarget;
      stepSpring(ropeY, ropeTarget, dt, 10, 6);
      const nightNow = !!spec.scene?.night;
      // At night the lanterns hang on a string across the whole screen, from masts beyond its edges.
      const xa = nightNow ? -14 : portrait ? W * 0.035 : Math.max(W * 0.03, (left + right) / 2 - pH * 0.62);
      const xb = nightNow ? W + 14 : portrait ? W * 0.965 : Math.min(W * 0.97, (left + right) / 2 + pH * 0.62);
      const span = xb - xa;
      const idle = Math.sin(now / 900) * 0.25 + Math.sin(now / 370) * 0.1;
      const wob = (rope.x + idle * 0.4) * span * 0.035;
      const sag = span * (nightNow ? 0.022 : 0.05) + Math.abs(rope.x) * span * 0.012;
      const ry = ropeY.x;
      const cxr = (xa + xb) / 2 + wob;
      const cyr = ry + sag * 2;
      const ropeD = `M${xa.toFixed(1)} ${ry.toFixed(1)} Q ${cxr.toFixed(1)} ${cyr.toFixed(1)} ${xb.toFixed(1)} ${ry.toFixed(1)}`;
      ropeRef.current?.setAttribute('d', ropeD);
      ropeTwistRef.current?.setAttribute('d', ropeD);
      ropeShadowRef.current?.setAttribute('d', `M${xa.toFixed(1)} ${(ry + 3).toFixed(1)} Q ${cxr.toFixed(1)} ${(cyr + 3).toFixed(1)} ${xb.toFixed(1)} ${(ry + 3).toFixed(1)}`);
      const groundY = floor - H * 0.01;
      const spread = Math.min(W * 0.04, 26) + (groundY - ry) * 0.08;
      const legs: [number, number, number, number][] = [
        [xa - spread, groundY, xa + 4, ry - 12],
        [xa + spread, groundY, xa - 4, ry - 12],
        [xb - spread, groundY, xb + 4, ry - 12],
        [xb + spread, groundY, xb - 4, ry - 12],
      ];
      legs.forEach((l, i) => poleRefs.current[i]?.setAttribute('d', `M${l[0].toFixed(1)} ${l[1].toFixed(1)} L ${l[2].toFixed(1)} ${l[3].toFixed(1)}`));
      // Little pennants hung along the rope swing with it.
      const n = pennantRefs.current.length;
      pennantRefs.current.forEach((el, i) => {
        if (!el) return;
        const t = (i + 1) / (n + 1);
        const x = (1 - t) * (1 - t) * xa + 2 * (1 - t) * t * cxr + t * t * xb;
        const y = (1 - t) * (1 - t) * ry + 2 * (1 - t) * t * cyr + t * t * ry;
        const swing = rope.v * 0.6 + Math.sin(now / 500 + i) * 4;
        el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${Math.max(-40, Math.min(40, swing)).toFixed(1)})`);
      });
      // At night the lanterns light one by one as the drum roll goes on, all of them at its last beat.
      if (nightNow) {
        const frac = view?.holding ? view.holdFrac : view && view.holdFrac >= 1 ? 1 : -1;
        lanternGlowRefs.current.forEach((el, i) => {
          if (!el) return;
          // Between holds they burn low; during a hold each one lights as its share of the roll is held.
          const lit = frac < 0 ? 0.45 : frac * n > i + 0.02 ? 1 : 0;
          el.setAttribute('opacity', (lit * (0.88 + 0.12 * Math.sin(now / 180 + i * 1.7))).toFixed(2));
          lanternBodyRefs.current[i]?.setAttribute('opacity', (0.38 + 0.62 * lit).toFixed(2));
        });
      }

      // Dadi Nat and the drummer, standing beside the player.
      const dadi = dadiRef.current;
      if (dadi) {
        const h = portrait ? Math.min(pH * 0.4, H * 0.24) : Math.min(pH * 0.68, H * 0.62);
        const w = (h * 230) / 520;
        let x = portrait ? 4 : left - W * 0.025 - w;
        if (!portrait && x < -w * 0.3) x = -w * 0.3;
        const y = (portrait ? Math.min(floor, g.sy + g.sh) : floor - H * 0.012) - h;
        dadi.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        dadi.style.width = `${w.toFixed(1)}px`;
        dadi.style.height = `${h.toFixed(1)}px`;
      }
      const drummer = drummerRef.current;
      if (drummer) {
        const h = portrait ? Math.min(pH * 0.22, H * 0.14) : Math.min(pH * 0.36, H * 0.34);
        const w = (h * 300) / 330;
        let x = portrait ? W - w - 2 : right + W * 0.025;
        if (!portrait && x + w > W + w * 0.25) x = W + w * 0.25 - w;
        const y = (portrait ? Math.min(floor, g.sy + g.sh) + h * 0.06 : floor + H * 0.02) - h;
        drummer.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        drummer.style.width = `${w.toFixed(1)}px`;
        drummer.style.height = `${h.toFixed(1)}px`;
      }

      // The red turban, on the head.
      const safa = safaRef.current;
      if (safa && head.ok) {
        const s = Math.max(0.2, head.r / 50);
        safa.style.transform = `translate(${(head.x - 80 * s).toFixed(1)}px, ${(head.y - 140 * s).toFixed(1)}px) rotate(${((head.tilt * 180) / Math.PI).toFixed(1)}deg)`;
        safa.style.transformOrigin = `${(80 * s).toFixed(1)}px ${(140 * s).toFixed(1)}px`;
        safa.style.width = `${(160 * s).toFixed(1)}px`;
        safa.style.height = `${(200 * s).toFixed(1)}px`;
      }

      // ── what a level adds to the fair ────────────────────────────────
      const sc = spec.scene;
      if (!sc) return;
      if (fresh && view?.feet) {
        const fx = g.sx + toScreenX(view.feet.x, g.vf, g.sw);
        const fy = g.sy + toScreenY(view.feet.y, g.vf, g.sh);
        const k = feet.ok ? 1 - Math.exp(-dt / 120) : 1;
        feet.x += (fx - feet.x) * k;
        feet.y += (fy - feet.y) * k;
        feet.ok = true;
      }
      if (fresh && view?.shoulders) {
        const sh = view.shoulders;
        const lx = g.sx + toScreenX(sh.l.x, g.vf, g.sw);
        const ly = g.sy + toScreenY(sh.l.y, g.vf, g.sh);
        const rx = g.sx + toScreenX(sh.r.x, g.vf, g.sw);
        const ry2 = g.sy + toScreenY(sh.r.y, g.vf, g.sh);
        const k = shoulders.ok ? 1 - Math.exp(-dt / 90) : 1;
        shoulders.lx += (lx - shoulders.lx) * k;
        shoulders.ly += (ly - shoulders.ly) * k;
        shoulders.rx += (rx - shoulders.rx) * k;
        shoulders.ry += (ry2 - shoulders.ry) * k;
        shoulders.ok = true;
      }

      // The crowd, gathered round the edge of the light on both sides.
      if (sc.crowd && revealedNow) {
        const ccx = box.ok ? box.cx : W / 2;
        // On a phone held upright the screen is narrow: smaller, and closer in, so they show above Dadi Nat and the drummer.
        const inner = portrait ? Math.max(pH * 0.17, win.rx * 0.5) : Math.max(pH * 0.2, win.rx * 0.62);
        const baseH = pH * (portrait ? 0.42 : 0.56);
        CROWD_GROUPS.forEach((def, i) => {
          const el = crowdRefs.current[i];
          if (!el) return;
          const h = baseH * [1, 0.85, 0.72][def.depth];
          const w = (h * def.w) / 300;
          const off = [0, 0.42, 0.8][def.depth] * baseH;
          const lift = [0.03, 0.085, 0.14][def.depth] * pH;
          const x = def.side === 'left' ? ccx - inner - off - w : ccx + inner + off;
          el.style.transform = `translate(${x.toFixed(1)}px, ${(floor - lift - h).toFixed(1)}px)`;
          el.style.width = `${w.toFixed(1)}px`;
          el.style.height = `${h.toFixed(1)}px`;
        });
      }

      // The low rope: from under the feet towards the camera, over a bamboo trestle and down to its stake.
      const lr = lowRopeRefs.current;
      if (lowRopeIdx >= 0 && lr.body && feet.ok) {
        const fx = feet.x;
        const fy = feet.y + pH * 0.03;
        const persp = (fx - W / 2) * 0.38;
        // The floor in view below the feet: above Dadi Nat's card on a phone held upright.
        const bandB = portrait ? Math.round(Math.min(220, Math.max(150, H * 0.2))) : 0;
        const below = Math.max(0, H - bandB - fy);
        // Room for the near trestle; otherwise the rope just runs off the bottom of the screen towards the camera.
        const trestle = below > 80;
        const wob = (rope.x + idle * 0.3) * pH * 0.018;
        const tx = trestle ? fx + persp * 0.72 + wob * 0.4 : fx + persp + wob * 0.4;
        const ty = trestle ? fy + below * 0.66 : H + 40;
        const run = ty - fy;
        const mx = (fx + tx) / 2 + wob;
        const my = (fy + ty) / 2 + run * 0.03;
        const w0 = Math.max(5, pH * 0.02);
        const w1 = trestle ? Math.max(12, pH * 0.06) : Math.max(16, pH * 0.08);
        const ribbon = ropeRibbon(fx, fy, mx, my, tx, ty, w0, w1);
        lr.body.setAttribute('d', ribbon);
        lr.weave?.setAttribute('d', ribbon);
        // A sheen down one side, so the rope looks round.
        const hx = -w0 * 0.18;
        lr.twist?.setAttribute('d', `M${(fx + hx).toFixed(1)} ${fy.toFixed(1)} Q ${(mx + hx * 2).toFixed(1)} ${my.toFixed(1)} ${(tx + hx * 3).toFixed(1)} ${ty.toFixed(1)}`);
        lr.twist?.setAttribute('stroke-width', (w0 * 0.3).toFixed(1));
        lr.shadow?.setAttribute('d', ropeRibbon(fx - w0 * 0.6, fy + 3, mx - w1 * 0.45, my + run * 0.04, tx - w1 * 0.8, ty + run * 0.06, w0 * 1.3, w1 * 1.2));
        const vis = trestle ? 'visible' : 'hidden';
        for (const el of [lr.tail, lr.poleA, lr.poleB, lr.knot]) el?.setAttribute('visibility', vis);
        if (trestle) {
          lr.tail?.setAttribute('d', ropeRibbon(tx, ty, tx + persp * 0.12, ty + below * 0.25, tx + persp * 0.2, H + 60, w1, w1 * 1.2));
          const ts = Math.min(pH * 0.1, Math.max(18, below * 0.4));
          const tp = trestlePaths(tx, ty, ts);
          if (sc.highRope) {
            // The high rope: the near trestle is the top of a tall tower whose legs run down off the screen.
            const spread = ts * 1.1;
            tp.a = `M${(tx - spread).toFixed(1)} ${(H + 80).toFixed(1)} L ${(tx + ts * 0.32).toFixed(1)} ${(ty - ts * 0.62).toFixed(1)}`;
            tp.b = `M${(tx + spread).toFixed(1)} ${(H + 80).toFixed(1)} L ${(tx - ts * 0.32).toFixed(1)} ${(ty - ts * 0.62).toFixed(1)}`;
          }
          lr.poleA?.setAttribute('d', tp.a);
          lr.poleB?.setAttribute('d', tp.b);
          lr.poleA?.setAttribute('stroke-width', (ts * 0.18).toFixed(1));
          lr.poleB?.setAttribute('stroke-width', (ts * 0.18).toFixed(1));
          if (lr.knot) {
            lr.knot.setAttribute('cx', tx.toFixed(1));
            lr.knot.setAttribute('cy', (ty + ts * 0.04).toFixed(1));
            lr.knot.setAttribute('r', (ts * 0.17).toFixed(1));
          }
        }
      }

      // The crowd's garland, round the shoulders.
      const gEl = garlandRef.current;
      if (gEl && shoulders.ok) {
        let ax = shoulders.lx;
        let ay = shoulders.ly;
        let bx = shoulders.rx;
        let by = shoulders.ry;
        if (bx < ax) [ax, ay, bx, by] = [bx, by, ax, ay];
        const s = Math.max(0.2, (Math.hypot(bx - ax, by - ay) * 0.9) / 156);
        const mx = (ax + bx) / 2;
        const my = (ay + by) / 2 - pH * 0.012;
        gEl.style.transform = `translate(${(mx - 100 * s).toFixed(1)}px, ${(my - 30 * s).toFixed(1)}px) rotate(${Math.atan2(by - ay, bx - ax).toFixed(3)}rad)`;
        gEl.style.transformOrigin = `${(100 * s).toFixed(1)}px ${(30 * s).toFixed(1)}px`;
        gEl.style.width = `${(200 * s).toFixed(1)}px`;
        gEl.style.height = `${(190 * s).toFixed(1)}px`;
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
          stance: phaseRef.current === 'playing' ? h.stance : null,
          now: performance.now(),
          turn: h.turn,
          front: phaseRef.current === 'playing' ? h.front : null,
        });
        const fig = figureRef.current?.getContext('2d');
        if (fig) drawDemoFigure(fig, lm, demoFrame.w, demoFrame.h);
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
        const fresh = result?.landmarks?.length > 0;
        if (fresh) lastLandmarks = result.landmarks[0];
        frameCallback?.(fresh ? lastLandmarks : null, ctx, canvas.width, canvas.height);
      } catch {
        frameCallback?.(null, ctx, canvas.width, canvas.height);
      }
    }

    function startDetLoop(cb: FsbFrameCallback) {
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
      stopFair();
      releaseWakeLock();
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      setPhase('done');
      onCompleteRef.current({
        rawScore: spec.rawScore(rawData),
        duration: Math.round(rawData.elapsedSec),
        rawData: rawData as unknown as Record<string, unknown>,
      });
    }

    engines.calib = createFsbCalibrationEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onMessageUpdate: msg => { if (alive) setCalibMsg(msg); },
      onChecklistUpdate: () => {},
      onProgressUpdate: frac => { if (alive) setCalibProgress(frac); },
      onTimeout: () => { if (alive) setCalibTimeout(true); },
      onLocked: () => {},
      onComplete: (cal: FsbCalibration) => {
        if (!alive) return;
        setPhase('playing');
        revealRef.current = { on: true, at: performance.now() };
        setRevealed(true);
        setStoryOn(true);
        if (storyTimer) clearTimeout(storyTimer);
        storyTimer = setTimeout(() => { if (alive) setStoryOn(false); }, STORY_MS);
        startFair(spec.scene?.night ? 'night' : 'day');
        acquireWakeLock();
        engines.activity!.startGame(cal);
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
      onComplete: raw => { if (alive) finishGame(raw); },
    }, { debugPose: devFlag('debugPose') }, playerRef.current);

    async function init() {
      setPhase('loading');
      if (demo) {
        const canvas = canvasRef.current;
        if (canvas) { canvas.width = demoFrame.w; canvas.height = demoFrame.h; }
        frameRef.current = { w: demoFrame.w, h: demoFrame.h };
        pushVisibleFrame();
        setPhase('calib');
        setCalibMsg('Stand where the camera sees you from head to feet.');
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
        // The picture can change shape when the phone is turned.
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
        setCalibMsg('Stand where the camera sees you from head to feet.');
        engines.calib!.start();
      } catch (err) {
        console.error(`[FourStageBalanceL${spec.levelNumber}] Init failed:`, err);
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
      stopFair();
      releaseWakeLock();
      try { poseLandmarker?.close?.(); } catch { /* already closed */ }
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const { W, H } = size;
  const layout = stageRect(W, H, aspect, revealed);
  const portrait = layout.portrait;
  const playing = phase === 'playing' || phase === 'done';
  const showCalib = (phase === 'init' || phase === 'loading' || phase === 'calib') && !cameraError;
  const stage = hud.stage;
  const ending = stage === 'ending';
  const dadiPose: DadiPose = stage === 'show' ? 'show' : stage === 'held' ? 'cheer' : stage === 'broke' ? 'rest' : ending && hud.completed ? 'cheer' : 'idle';
  const drumBeat = stage === 'hold' ? hud.beat : 0;
  const rolling = stage === 'hold' && hud.beat === 0;
  const slotStance = stage === 'show' || stage === 'set';
  const slotSize = portrait ? Math.min(96, Math.max(78, W * 0.22)) : Math.min(150, Math.max(104, H * 0.18));
  const showGuide = playing && !storyOn && !ending && stage !== 'intro';
  const lowRopeIdx = spec.scene?.lowRopeFrom ? spec.script.stances.indexOf(spec.scene.lowRopeFrom) : -1;
  const lowRopeOn = revealed && playing && lowRopeIdx >= 0 && hud.stanceIdx >= lowRopeIdx && stage !== 'intro';
  const slotChapter = spec.scene?.slotChapters?.[hud.stanceIdx];
  const chapter = slotChapter
    ? (hud.tryNo > 1
      ? { script: slotChapter.script, title: slotChapter.retryTitle ?? slotChapter.title, line: slotChapter.retryLine ?? slotChapter.line }
      : slotChapter)
    : spec.scene?.chapters?.[hud.stance];
  const armsChipOn = playing && !!spec.script.armsCrossed && stage === 'set' && hud.armsOk !== null && !storyOn;

  return (
    <div
      ref={rootRef}
      {...{ [PUSHKAR_LAYER_ATTR]: '' }}
      className="relative w-full overflow-hidden"
      style={{ height: '100dvh', background: INDIGO_DEEP }}
      data-pk-demo={demo ? 'on' : undefined}
      data-pk-phase={demo ? phase : undefined}
      data-pk-stage={demo ? stage : undefined}
      data-pk-stance={demo ? hud.stance : undefined}
      data-pk-beat={demo ? String(hud.beat) : undefined}
      data-pk-turn={demo ? String(hud.turn) : undefined}
    >
      <PushkarChrome />
      <style>{(night ? PUSHKAR_NIGHT_WORLD_CSS + PUSHKAR_NIGHT_CSS : PUSHKAR_WORLD_CSS) + PUSHKAR_CAST_CSS + (spec.scene ? PUSHKAR_CROWD_CSS + PUSHKAR_ROPE_CSS : '')}</style>
      {night ? <NightDefs /> : null}

      {/* The Pushkar fair, under the camera picture. */}
      {revealed ? (night ? <PushkarNightWorld shown /> : <PushkarWorld shown />) : null}

      {/* Night: sky lanterns and fireworks over the fair, behind the player. */}
      {night ? <SkyLanterns burstKey={lanternKey} count={lanternCount} /> : null}
      {night ? <Fireworks burstKey={fireworksKey} /> : null}

      {/* Night: the follow-spots and their pool of light, under the camera picture so they meet round the player. */}
      {revealed && night ? (
        <svg className="absolute inset-0 pointer-events-none" width={W} height={H} viewBox={`0 0 ${W || 1} ${H || 1}`} aria-hidden="true">
          <defs>
            <linearGradient id="pk-beam" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FFF4D8" stopOpacity="0.34" />
              <stop offset="0.6" stopColor="#FFE2A8" stopOpacity="0.13" />
              <stop offset="1" stopColor="#FFD08A" stopOpacity="0.05" />
            </linearGradient>
            <radialGradient id="pk-pool" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#FFE8BC" stopOpacity="0.5" />
              <stop offset="0.6" stopColor="#FFC27A" stopOpacity="0.16" />
              <stop offset="1" stopColor="#FFB060" stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse ref={poolRef} fill="url(#pk-pool)" />
          {[0, 1].map(i => <path key={i} ref={el => { beamRefs.current[i] = el; }} fill="url(#pk-beam)" />)}
        </svg>
      ) : null}

      {/* Warm light round the window, so the player stands in the golden hour. */}
      {revealed ? (
        <div
          ref={glowRef}
          className="absolute left-0 top-0 pointer-events-none"
          style={{ background: night
            ? `radial-gradient(closest-side, ${rgba('#FFF0CC', 0.0)} 60%, ${rgba('#FFE2A8', 0.34)} 79%, ${rgba('#FFD08A', 0)} 100%)`
            : `radial-gradient(closest-side, ${rgba('#FFD9A0', 0.0)} 62%, ${rgba('#FFC27A', 0.32)} 80%, ${rgba('#FFC27A', 0)} 100%)`, mixBlendMode: 'screen', willChange: 'transform' }}
        />
      ) : null}

      {/* The crowd that gathers (Level 2): under the camera picture, so it never hides the player. */}
      {revealed && spec.scene?.crowd ? <CrowdDefs /> : null}
      {revealed && spec.scene?.crowd ? CROWD_DRAW_ORDER.map(i => {
        const def = CROWD_GROUPS[i];
        return (
          <div key={i} ref={el => { crowdRefs.current[i] = el; }} className="absolute left-0 top-0 pointer-events-none" style={{ willChange: 'transform' }}>
            <div style={{ width: '100%', height: '100%', transform: def.side === 'right' ? 'scaleX(-1)' : undefined }}>
              <CrowdGroup def={def} cheerKey={cheerKey} arrived={ending && hud.completed ? true : i <= heldCount} />
            </div>
          </div>
        );
      }) : null}

      {/* The camera picture: the whole screen during the check, then the stage. */}
      <div
        ref={stageRef}
        className="absolute"
        style={{
          left: layout.rect.x,
          top: layout.rect.y,
          width: layout.rect.w || '100%',
          height: layout.rect.h || '100%',
          transition: revealed ? 'left 1.1s cubic-bezier(.2,.7,.2,1), top 1.1s cubic-bezier(.2,.7,.2,1), width 1.1s cubic-bezier(.2,.7,.2,1), height 1.1s cubic-bezier(.2,.7,.2,1)' : undefined,
          willChange: 'mask-image',
        }}
      >
        {demo ? (
          <canvas ref={figureRef} width={demoFrame.w} height={demoFrame.h}
            className="absolute inset-0 w-full h-full object-cover" style={{ transform: 'scaleX(-1)' }} />
        ) : (
          <video ref={videoRef} autoPlay playsInline muted
            className="absolute inset-0 w-full h-full object-cover"
            style={{ transform: 'scaleX(-1)', filter: revealed ? (night ? 'sepia(0.08) saturate(0.96) contrast(1.07) brightness(0.98)' : 'sepia(0.14) saturate(1.06) contrast(1.04) brightness(1.03)') : undefined }} />
        )}
        {revealed ? (
          <div className="absolute inset-0 pointer-events-none"
            style={{ background: night ? 'linear-gradient(180deg, rgba(110,130,255,0.16), rgba(255,180,100,0.12))' : 'linear-gradient(180deg, rgba(255,170,90,0.10), rgba(160,60,90,0.10))', mixBlendMode: 'soft-light' }} />
        ) : null}
        <canvas ref={canvasRef}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          style={{ transform: 'scaleX(-1)' }} />
      </div>

      {/* The rope they will one day walk, above them: it wobbles as they sway. */}
      {revealed ? (
        <svg className="absolute inset-0 pointer-events-none" width={W} height={H} viewBox={`0 0 ${W || 1} ${H || 1}`} aria-hidden="true">
          <defs>
            <linearGradient id="pk-bamboo" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#8A6A2E" />
              <stop offset="0.5" stopColor="#E3C27A" />
              <stop offset="1" stopColor="#9A7432" />
            </linearGradient>
          </defs>
          {night ? null : [0, 1, 2, 3].map(i => (
            <path key={i} ref={el => { poleRefs.current[i] = el; }} stroke="url(#pk-bamboo)" strokeWidth={portrait ? 6 : 9} strokeLinecap="round" fill="none" />
          ))}
          <path ref={ropeShadowRef} stroke={night ? 'rgba(2, 2, 16, 0.4)' : 'rgba(40, 14, 6, 0.35)'} strokeWidth={night ? 3 : portrait ? 6 : 9} fill="none" strokeLinecap="round" />
          {/* A twisted hemp rope (by day), or the cord the lanterns hang from (at night). */}
          <path ref={ropeRef} stroke={night ? '#2A1A12' : '#B8894A'} strokeWidth={night ? 2.2 : portrait ? 5.5 : 8} fill="none" strokeLinecap="round" />
          <path ref={ropeTwistRef} stroke={night ? 'rgba(255, 214, 150, 0.35)' : '#F2D9A2'} strokeWidth={night ? 0.8 : portrait ? 2.6 : 3.6} fill="none" strokeLinecap="round" strokeDasharray={night ? undefined : portrait ? '4 4' : '6 6'} />
          {Array.from({ length: night ? 9 : 7 }, (_, i) => (
            <g key={i} ref={el => { pennantRefs.current[i] = el; }}>
              {night ? (
                <>
                  <circle ref={el => { lanternGlowRefs.current[i] = el; }} cx={0} cy={(portrait ? 0.62 : 0.86) * 34} r={(portrait ? 0.62 : 0.86) * 46} fill="url(#pkn-halo)" opacity={0.45} />
                  <g ref={el => { lanternBodyRefs.current[i] = el; }} opacity={0.66}>
                    <Kandil s={portrait ? 0.62 : 0.86} tone={i} />
                  </g>
                </>
              ) : (
                <>
                  <path d={portrait ? 'M-6 0 L 6 0 L 0 14 Z' : 'M-9 0 L 9 0 L 0 20 Z'} fill={['#D6266E', MARIGOLD, '#1FA6A0', '#E2572A'][i % 4]} />
                  <circle cx={0} cy={portrait ? 4 : 6} r={portrait ? 1.6 : 2.4} fill={CREAM} />
                </>
              )}
            </g>
          ))}
          {/* The low rope (Level 2), under the feet from heel to toe on. */}
          {lowRopeOn ? (
            <g className="pkr-rope-in">
              <defs>
                <linearGradient id="pk-lowrope" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0" stopColor="#6E4A22" />
                  <stop offset="0.42" stopColor="#D2A464" />
                  <stop offset="0.56" stopColor="#F2D49A" />
                  <stop offset="1" stopColor="#7E5628" />
                </linearGradient>
                {/* The twist of hemp strands, across the rope. */}
                <pattern id="pk-rope-weave" x="0" y="0" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
                  <rect width="9" height="3.4" fill="rgba(84, 50, 18, 0.5)" />
                  <rect y="3.4" width="9" height="1" fill="rgba(255, 236, 196, 0.35)" />
                </pattern>
              </defs>
              <path ref={el => { lowRopeRefs.current.shadow = el; }} fill="rgba(60, 20, 8, 0.14)" />
              <path ref={el => { lowRopeRefs.current.tail = el; }} fill="url(#pk-lowrope)" />
              <path ref={el => { lowRopeRefs.current.poleA = el; }} stroke="url(#pk-bamboo)" strokeLinecap="round" fill="none" />
              <path ref={el => { lowRopeRefs.current.body = el; }} fill="url(#pk-lowrope)" stroke="rgba(70, 40, 14, 0.55)" strokeWidth={0.8} />
              <path ref={el => { lowRopeRefs.current.weave = el; }} fill="url(#pk-rope-weave)" />
              <path ref={el => { lowRopeRefs.current.twist = el; }} stroke="#FFF1CF" fill="none" strokeLinecap="round" opacity={0.5} />
              <path ref={el => { lowRopeRefs.current.poleB = el; }} stroke="url(#pk-bamboo)" strokeLinecap="round" fill="none" />
              <circle ref={el => { lowRopeRefs.current.knot = el; }} fill={night ? '#FFD27A' : '#B3223A'} stroke={night ? '#FFF4D0' : '#F3D58D'} strokeWidth={1.2} />
            </g>
          ) : null}
        </svg>
      ) : null}

      {/* Dadi Nat and the drummer. */}
      {revealed ? (
        <div ref={dadiRef} className="absolute left-0 top-0 pointer-events-none" style={{ willChange: 'transform' }}>
          <DadiNat pose={dadiPose} height={100} style={{ width: '100%', height: '100%' }} />
        </div>
      ) : null}
      {revealed ? (
        <div ref={drummerRef} className="absolute left-0 top-0 pointer-events-none" style={{ willChange: 'transform' }}>
          <Drummer beat={drumBeat} rolling={rolling} height={100} style={{ width: '100%', height: '100%' }} />
          {!portrait && playing && (stage === 'hold' || stage === 'held' || stage === 'set') ? (
            <div style={{ position: 'absolute', left: '50%', bottom: '100%', transform: 'translate(-50%, -8px)' }}>
              <BeatBadge beat={hud.beat} stage={stage} setFrac={hud.setFrac} size={slotSize} total={hud.holdSec} />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* The crowd's garland round the neck of an apprentice who held every stance (Level 2). */}
      {ending && hud.completed && reward === 'garland' ? (
        <div ref={garlandRef} className="absolute left-0 top-0 pointer-events-none z-20" style={{ willChange: 'transform' }}>
          <svg viewBox="-100 -30 200 190" width="100%" height="100%" style={{ overflow: 'visible', filter: 'drop-shadow(0 6px 10px rgba(60, 20, 6, 0.45))' }} aria-hidden="true">
            <Garland />
          </svg>
          <Sparkle x={10} y={20} size={24} delay={0.6} />
          <Sparkle x={90} y={110} size={20} delay={0.85} />
          <Sparkle x={170} y={24} size={22} delay={1.05} />
        </div>
      ) : null}

      {/* The red turban on the head of an apprentice who held every stance. */}
      {ending && hud.completed && reward === 'turban' ? (
        <div ref={safaRef} className="absolute left-0 top-0 pointer-events-none z-20" style={{ willChange: 'transform' }}>
          <svg className="pk-safa" viewBox="-80 -140 160 200" width="100%" height="100%" style={{ overflow: 'visible', filter: 'drop-shadow(0 6px 10px rgba(60, 10, 10, 0.45))' }} aria-hidden="true">
            <RedSafa />
          </svg>
          <Sparkle x={20} y={10} size={26} delay={0.5} />
          <Sparkle x={70} y={-6} size={20} delay={0.7} />
          <Sparkle x={120} y={14} size={24} delay={0.9} />
        </div>
      ) : null}

      {/* The HUD. */}
      {playing ? (
        <TitlePlate
          levelNumber={spec.levelNumber}
          levelName={spec.levelName}
          stanceCount={hud.stanceCount}
          stanceIdx={ending ? -1 : hud.stanceIdx}
          results={hud.results}
          compact={portrait || W < 700}
          tags={spec.scene?.slotTags}
          note={spec.scene?.slotTags && hud.tries > 1 ? `Try ${hud.tryNo} of ${hud.tries}` : null}
        />
      ) : null}

      {showGuide && portrait ? (
        <div className="absolute z-20 pointer-events-none" style={{ left: 10, right: 10, bottom: 'calc(10px + env(safe-area-inset-bottom, 0px))', display: 'flex', gap: 8, alignItems: 'flex-end' }}>
          <GuideCard
            eyebrow={hud.eyebrow}
            message={hud.message}
            tone={hud.tone}
            stance={hud.stance}
            showStance={false}
            stage={stage}
            width={Math.max(160, W - 20 - slotSize - 8)}
            compact
          />
          <div style={{ width: slotSize, display: 'flex', justifyContent: 'center' }}>
            {slotStance ? (
              <div className="pk-pop" style={{ filter: 'drop-shadow(0 10px 18px rgba(40, 12, 4, 0.45))' }}>
                <StanceDiagram stance={hud.stance} size={slotSize * 0.86} front={hud.front} armsOk={stage === 'set' ? hud.armsOk : null} />
              </div>
            ) : (
              <BeatBadge beat={hud.beat} stage={stage} setFrac={hud.setFrac} size={slotSize} total={hud.holdSec} />
            )}
          </div>
        </div>
      ) : null}

      {showGuide && !portrait ? (
        <div className="absolute z-20 pointer-events-none" style={{ left: 20, bottom: 'calc(20px + env(safe-area-inset-bottom, 0px))' }}>
          <GuideCard
            eyebrow={hud.eyebrow}
            message={hud.message}
            tone={hud.tone}
            stance={hud.stance}
            showStance={slotStance}
            stage={stage}
            width={Math.min(460, Math.max(280, W * 0.34))}
            compact={H < 520}
            front={hud.front}
            armsOk={stage === 'set' ? hud.armsOk : null}
          />
        </div>
      ) : null}

      {storyOn && playing ? <StoryCaption title="The Rope Walkers of Pushkar" level={spec.levelName} line={spec.story.line} /> : null}

      {playing && stage === 'show' && chapter ? (
        <ChapterCaption key={hud.turn} script={chapter.script} title={chapter.title} line={chapter.line} compact={portrait || W < 700} />
      ) : null}

      {armsChipOn ? <ArmsChip ok={hud.armsOk === true} top={portrait ? layout.top + 8 : 'calc(84px + env(safe-area-inset-top, 0px))'} /> : null}

      <MarigoldShower burstKey={showerKey} count={night ? (ending && hud.completed ? 30 : 18) : ending && hud.completed ? 48 : 34} />

      {ending ? (
        <EndingCard
          completed={hud.completed === true}
          results={hud.results}
          stances={spec.script.stances}
          next={hud.completed ? spec.next.done : spec.next.notDone}
          compact={portrait || H < 520}
          levelName={spec.levelName}
          reward={reward}
          holdSec={hud.holdSec}
          slotNames={spec.script.slotNames}
          restTitle={spec.scene?.restTitle}
          note={spec.scene?.endingNote}
        />
      ) : null}

      {!hud.tracking && playing && (stage === 'hold' || stage === 'set') ? (
        <div className="absolute z-30 pointer-events-none pk-in" style={{ left: '50%', top: '40%', transform: 'translate(-50%, -50%)', padding: '12px 18px', borderRadius: 16, background: rgba(INDIGO_DEEP, 0.88), color: CREAM, fontFamily: PK_BODY, fontWeight: 800, fontSize: 18, boxShadow: `0 0 0 1.5px ${BRASS_LIGHT}` }}>
          Step back into the picture
        </div>
      ) : null}

      {showCalib ? (
        <CalibrationOverlay
          gameName={spec.gameName}
          message={calibMsg}
          checklist={[]}
          progress={calibProgress}
          showTimeout={calibTimeout}
          timeoutMessage="The camera could not see you from head to feet. Stand the phone upright about two and a half metres away, then try again."
          onRetry={() => { if (typeof window !== 'undefined') window.location.reload(); }}
        />
      ) : null}

      {cameraError ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-50 gap-5 px-6" style={{ background: INDIGO_DEEP }}>
          <p className="text-[14px] text-center max-w-xs leading-relaxed" style={{ color: '#FFB4A8' }}>{cameraError}</p>
          <button type="button"
            onClick={() => { if (typeof window !== 'undefined') window.location.reload(); }}
            className="px-6 py-2.5 rounded-lg font-bold text-[14px]"
            style={{ background: MARIGOLD, color: INDIGO_DEEP }}>
            Retry
          </button>
        </div>
      ) : null}
    </div>
  );
}
