'use client';

/**
 * WalkGameLayer — the game layer every Walk Speed level plays through
 * ("Evening on the Ghats"). A level hands it its id, name, script and engine
 * factory; the camera, the pose model, the two-line camera check, the painted
 * ghat and the finish are one piece of code for all three levels.
 *
 * Phase machine: init → loading → calib → playing → done
 *
 * The picture. The camera stands on its side about 3 m from the player; nothing
 * is marked on the floor. The player gives their height first (in the game);
 * during the camera check they see the whole camera picture, and two lamp posts
 * rise 2 m either side of them once they stand still. Once both posts stand, the evening on the ghats fades in round them:
 * the camera picture is cut down to a soft, lamplit window that follows the
 * walker, so the world is painted everywhere else and the walker is always
 * the real person. The window lives on a wrapper (not on the mirrored video),
 * so its position is plain screen pixels.
 *
 * Mirror convention: CSS scaleX(-1) on video and canvas; raw lm.x * w in the
 * engines; `toScreenX` maps raw to the mirrored, object-cover crop.
 *
 * `demo` asks for no camera and loads no pose model: a scripted walker in a
 * plain room stands in for the camera and everything after that is the real
 * code. Used by /dev/ghats only.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_STATURE_CM, MAX_STATURE_CM, MIN_STATURE_CM, MSG_POST1_FIND, clampStature, createWalkCalibrationEngine,
  type CheckItem, type PostMark, type Station, type WalkCalibration, type WalkCalibrationEngine, type WalkFrameCallback,
} from '@/lib/walk-speed/walk-calibration';
import {
  initialWalkHud, paceOf, planHas, type WalkHudState, type WalkLevelScript, type WalkRoundOptions, type WalkerView,
} from '@/lib/walk-speed/walk-round';
import {
  FULL_FRAME, toScreenLen, toScreenX, toScreenY, visibleFrame, type VisibleFrame,
} from '@/lib/walk-speed/walk-geometry';
import { ghatGeo, type GhatMood, type ScreenMarks } from '@/lib/walk-speed/ghat-paint';
import {
  cancelAllSpeech, sfxAgain, sfxBellPeal, sfxBellsSwing, sfxConch, sfxDiya, sfxLampLit, sfxPlant, sfxRowLit, sfxTing, speak, startRiver, stopRiver,
} from '@/lib/walk-speed/walk-audio';
import { createWalkPerformer, DEMO_GEOM, DEMO_STATURE_CM } from '@/lib/walk-speed/walk-test-body';
import { BRASS, CREAM, MARIGOLD } from '@/lib/walk-speed/ghat-palette';
import type { GameResult } from '@/lib/game/use-game-store';
import { acquireWakeLock, releaseWakeLock } from '@/lib/game/wake-lock';
import { drawDemoFigure } from '@/lib/tea-garden/tea-demo-figure';
import GhatWorld, { GHAT_WORLD_CSS } from './ghat-world';
import {
  CalibMarker, DiyaRow, GHAT_PROPS_CSS, LampPost, LightPool, StartMark, createFrameStore, postHeight, type MarkerView,
} from './ghat-props';
import {
  BellCountdown, EndingCard, GHAT_LAYER_ATTR, GhatChrome, GuideBanner, HeightCard, RotateNotice, TitlePlate, WalkFlash, type BannerTone,
} from './ghat-overlay';
import { GHAT_BODY, GHAT_DISPLAY } from './ghat-fonts';
import {
  GHAT_AARTI_CSS, Pujari, ScoredEnding, StoryCaption, TaperFlame, pujariLampAt, type FlameBurst, type FlamePoint,
} from './ghat-aarti';
import {
  AartiIgnition, BellFestoon, GHAT_CONCH_CSS, PetalWake, ReserveEnding, type WakePoint,
} from './ghat-conch';

type Phase = 'init' | 'loading' | 'calib' | 'playing' | 'done';

export interface GameLayerProps {
  age: number;
  gender: string;
  onComplete: (result: GameResult) => void;
  /** Development preview: no camera, no pose model, a scripted walker. */
  demo?: boolean;
}

/** What a level's engine must offer the layer. */
export interface WalkLayerEngine {
  startGame: (cal: WalkCalibration) => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

export interface WalkLayerCallbacks<Raw> {
  startDetectionLoop: (cb: WalkFrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: WalkHudState) => void;
  onWalker: (view: WalkerView | null) => void;
  onComplete: (raw: Raw) => void;
}

/** Who is walking, as the player gave it before the activity. */
export interface WalkLayerPlayer {
  age: number;
  gender: string;
}

/** How a level dresses the ghat. Level 1 leaves all of it out. */
export interface WalkSceneSpec {
  /** The hour the ghat is painted at (default 'sunset'). */
  mood?: GhatMood;
  /** The priest on his chowki at the start of the path. */
  priest?: boolean;
  /** The flame the walker carries from the priest along the path. */
  taper?: boolean;
  /** The steps on the title plate (default Level 1's four). */
  steps?: readonly string[];
  /** The tag on the title plate, e.g. "BEST OF 2". */
  badge?: string;
  /** The story moment shown once as the ghat appears. */
  story?: { title: string; line: string };
  /** The Devanagari word over the story moment (default दीप, "lamp"). */
  glyph?: string;
  /** Brass bells on a marigold garland between the umbrellas: they ring as each walk is read (Level 3). */
  bells?: boolean;
  /** The far bank's great aarti lamps, dark at the start, lit a share at a time as the walks are read (Level 3). */
  ignite?: boolean;
  /** Marigold petals and a sweep of light in the walker's wake on a fast walk (Level 3). */
  wake?: boolean;
  /** The ending card: 'reserve' shows the everyday walk, the fast walks and the reserve (Level 3). */
  ending?: 'reserve';
}

/** What a level hands the shared layer. */
export interface WalkLevelSpec<Raw extends { elapsedSec: number }> {
  gameId: string;
  gameName: string;
  script: WalkLevelScript;
  createActivityEngine: (cb: WalkLayerCallbacks<Raw>, opts: WalkRoundOptions, player: WalkLayerPlayer) => WalkLayerEngine;
  scene?: WalkSceneSpec;
  /** The layer's `rawScore` for a finished run (practice levels: 0). */
  rawScore: (raw: Raw) => number;
}

export interface WalkGameLayerProps<Raw extends { elapsedSec: number }> extends GameLayerProps {
  spec: WalkLevelSpec<Raw>;
}

const DEMO_W = 1280;
const DEMO_H = 720;
/** Diyas in the row between the posts. */
const ROW_COUNT = 9;

/** Development only: a URL flag such as `?debugPose=1`. */
function devFlag(name: string): boolean {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get(name) === '1';
}

interface FrameGeom { vf: VisibleFrame; fw: number; fh: number; bw: number; bh: number }

/** The window round the walker, in screen px. */
interface Win { cx: number; cy: number; rx: number; ry: number }

/** Where the player's height is remembered on this device. */
const STATURE_KEY = 'kriya.walkSpeed.statureCm';

/** The remembered height, or a typical one for the gender given. */
function initialStature(gender: string): number {
  try {
    const v = Number(window.localStorage.getItem(STATURE_KEY));
    if (v >= MIN_STATURE_CM && v <= MAX_STATURE_CM) return clampStature(v);
  } catch { /* storage unavailable */ }
  const g = gender.toLowerCase();
  return g.startsWith('f') || g.startsWith('w') ? 155 : g.startsWith('m') ? 167 : DEFAULT_STATURE_CM;
}

/** How long the story moment stays up after the reveal, ms. */
const STORY_MS = 6200;

export function WalkGameLayer<Raw extends { elapsedSec: number }>({ spec, age, gender, onComplete, demo = false }: WalkGameLayerProps<Raw>) {
  const { script: SCRIPT } = spec;
  const scene = spec.scene ?? {};
  const mood: GhatMood = scene.mood ?? 'sunset';
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const rimRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const figureRef = useRef<HTMLCanvasElement>(null);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => { onCompleteRef.current = onComplete; });
  const phaseRef = useRef<Phase>('init');
  const hudRef = useRef<WalkHudState>(initialWalkHud(SCRIPT.maxAttempts));
  const stationRef = useRef<Station | null>(1);
  const geomRef = useRef<FrameGeom>({ vf: FULL_FRAME, fw: DEMO_W, fh: DEMO_H, bw: 0, bh: 0 });
  const walkerRef = useRef<{ view: WalkerView | null; at: number }>({ view: null, at: 0 });
  const revealRef = useRef<{ on: boolean; at: number }>({ on: false, at: 0 });
  const markerStore = useMemo(() => createFrameStore<MarkerView | null>(null), []);
  /** Where the walker's flame should be this frame (screen px), for TaperFlame. */
  const flameRef = useRef<FlamePoint | null>(null);
  /** Where the walker's feet are this frame (screen px), for PetalWake. */
  const wakeRef = useRef<WakePoint | null>(null);
  /** +1 when the walk goes left to right on the screen, −1 right to left. */
  const dirRef = useRef<1 | -1>(1);
  const playerRef = useRef<WalkLayerPlayer>({ age, gender });
  // The player's height: asked in the game, once per run (remembered), before the camera check.
  const [stature, setStature] = useState<number>(() => (demo ? DEMO_STATURE_CM : initialStature(gender)));
  const statureRef = useRef(stature);
  // The demo skips the height card unless `?askHeight=1` (development only).
  const [heightOk, setHeightOk] = useState(() => demo && !devFlag('askHeight'));
  const heightOkRef = useRef(heightOk);
  const startCalibRef = useRef<() => void>(() => {});

  const [phase, setPhaseState] = useState<Phase>('init');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [calibMsg, setCalibMsg] = useState('Setting up the camera…');
  const [station, setStation] = useState<Station | null>(1);
  const [timedOut, setTimedOut] = useState(false);
  const [posts, setPosts] = useState<{ 1?: PostMark; 2?: PostMark }>({});
  const [cal, setCal] = useState<WalkCalibration | null>(null);
  const [hud, setHud] = useState<WalkHudState>(() => initialWalkHud(SCRIPT.maxAttempts));
  const [frameGeom, setFrameGeom] = useState<FrameGeom>(geomRef.current);
  const [portrait, setPortrait] = useState(false);
  const [flashKey, setFlashKey] = useState(0);
  const [storyOn, setStoryOn] = useState(false);
  const [burst, setBurst] = useState<FlameBurst | null>(null);
  const [, setChecklist] = useState<CheckItem[]>([]);

  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let poseLandmarker: any = null;
    let stream: MediaStream | null = null;
    let animFrameId: number | null = null;
    let detecting = false;
    let frameCallback: WalkFrameCallback | null = null;
    let lastDetectionTime = 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let lastLandmarks: any = null;
    let fpsBuffer: number[] = [];
    let adaptiveSkip = 1;
    let frameCount = 0;
    let winAnim: number | null = null;
    let storyTimer: ReturnType<typeof setTimeout> | null = null;

    // Development only: `?demoPace=<m/s>` sets the walker's pace; `?demoStop=<ms>` stops half-way.
    const q = typeof window !== 'undefined' && process.env.NODE_ENV !== 'production' ? new URLSearchParams(window.location.search) : null;
    const performer = demo ? createWalkPerformer({
      geom: DEMO_GEOM,
      paceMps: Number(q?.get('demoPace') ?? '') || 1.1,
      stopMs: Number(q?.get('demoStop') ?? '') || 0,
      // `?demoPaces=1.05,1.2` gives each walk its own pace.
      paces: (q?.get('demoPaces') ?? '').split(',').map(Number).filter(v => v > 0),
    }) : null;

    const engines: { calib?: WalkCalibrationEngine; activity?: WalkLayerEngine } = {};

    function setPhase(p: Phase) {
      phaseRef.current = p;
      setPhaseState(p);
    }

    function pushVisibleFrame() {
      const root = rootRef.current;
      if (!root) return;
      const video = videoRef.current;
      const fw = demo ? DEMO_W : video?.videoWidth ?? 0;
      const fh = demo ? DEMO_H : video?.videoHeight ?? 0;
      const bw = root.clientWidth;
      const bh = root.clientHeight;
      if (alive) setPortrait(bh > bw * 1.05);
      if (!fw || !fh) return;
      const vf = visibleFrame(fw, fh, bw, bh);
      engines.calib?.setVisibleFrame(vf);
      engines.activity?.setVisibleFrame(vf);
      geomRef.current = { vf, fw, fh, bw, bh };
      if (alive) setFrameGeom(geomRef.current);
    }

    // ── the lamplit window round the walker ──
    const win: Win = { cx: 0, cy: 0, rx: 0, ry: 0 };
    let lastWinT = 0;
    let wasRevealed = false;
    function windowTarget(): Win | null {
      const { view, at } = walkerRef.current;
      const g = geomRef.current;
      if (!view || performance.now() - at > 450 || !g.bw) return null;
      const b = view.box;
      const cx = toScreenX(b.cx, g.vf, g.bw);
      const cy = toScreenY(b.cy, g.vf, g.bh);
      const hh = toScreenLen(b.hh, g.vf, g.bh);
      const hw = ((b.hw * (g.fw / g.fh)) / Math.max(1e-6, g.vf.y1 - g.vf.y0)) * g.bh;
      return { cx, cy, rx: Math.max(hw * 1.3, hh * 0.52), ry: hh * 1.24 };
    }
    /** The flame is carried just in front of the walker, at the height of the hands held before the chest. */
    function updateFlame() {
      const { view, at } = walkerRef.current;
      const g = geomRef.current;
      if (!view || performance.now() - at > 450 || !g.bw) { flameRef.current = null; wakeRef.current = null; return; }
      const b = view.box;
      const hh = toScreenLen(b.hh, g.vf, g.bh);
      wakeRef.current = { x: toScreenX(b.cx, g.vf, g.bw), y: toScreenY(b.cy, g.vf, g.bh) + hh * 0.96, s: hh * 2 };
      flameRef.current = {
        x: toScreenX(b.cx, g.vf, g.bw) + dirRef.current * hh * 0.34,
        y: toScreenY(b.cy, g.vf, g.bh) - hh * 0.1,
        s: Math.max(7, hh * 0.16),
      };
    }
    function paintWindow(now: number) {
      winAnim = requestAnimationFrame(paintWindow);
      updateFlame();
      const el = windowRef.current;
      const rim = rimRef.current;
      if (!el) return;
      const g = geomRef.current;
      if (!revealRef.current.on) {
        el.style.webkitMaskImage = '';
        el.style.maskImage = '';
        if (rim) rim.style.opacity = '0';
        lastWinT = now;
        return;
      }
      if (!wasRevealed) {
        // The window starts as the whole picture and closes in round the walker.
        wasRevealed = true;
        win.cx = g.bw / 2;
        win.cy = g.bh / 2;
        win.rx = Math.max(g.bw, g.bh) * 1.25;
        win.ry = Math.max(g.bw, g.bh) * 1.25;
      }
      const dt = lastWinT ? Math.min(100, now - lastWinT) : 16;
      lastWinT = now;
      const sinceReveal = now - revealRef.current.at;
      const target = windowTarget();
      // During the reveal the window closes in slowly from the whole picture.
      const tauR = sinceReveal < 2200 ? 520 : 180;
      const kR = 1 - Math.exp(-dt / tauR);
      const kP = 1 - Math.exp(-dt / 90);
      if (target) {
        win.cx += (target.cx - win.cx) * kP;
        win.cy += (target.cy - win.cy) * kP;
        win.rx += (target.rx - win.rx) * kR;
        win.ry += (target.ry - win.ry) * kR;
      } else {
        win.rx += (0 - win.rx) * kR;
        win.ry += (0 - win.ry) * kR;
      }
      const mask = win.rx < 2 || win.ry < 2
        ? 'linear-gradient(transparent, transparent)'
        : `radial-gradient(${win.rx.toFixed(1)}px ${win.ry.toFixed(1)}px at ${win.cx.toFixed(1)}px ${win.cy.toFixed(1)}px, #000 0%, #000 52%, rgba(0,0,0,0.55) 72%, rgba(0,0,0,0.15) 88%, rgba(0,0,0,0) 100%)`;
      el.style.webkitMaskImage = mask;
      el.style.maskImage = mask;
      if (rim) {
        const show = win.rx > 8 && g.bw > 0 && win.rx < g.bw * 0.6;
        rim.style.opacity = show ? '1' : '0';
        rim.style.transform = `translate(${(win.cx - win.rx * 1.08).toFixed(1)}px, ${(win.cy - win.ry * 1.08).toFixed(1)}px)`;
        rim.style.width = `${(win.rx * 2.16).toFixed(1)}px`;
        rim.style.height = `${(win.ry * 2.16).toFixed(1)}px`;
      }
    }

    function detectFrame() {
      if (!detecting) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      animFrameId = requestAnimationFrame(detectFrame);
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      frameCount++;
      if (frameCount % adaptiveSkip !== 0) return;

      const now = performance.now();
      if (lastDetectionTime > 0) {
        const dt = now - lastDetectionTime;
        fpsBuffer.push(dt);
        if (fpsBuffer.length > 30) fpsBuffer.shift();
        if (fpsBuffer.length >= 10) {
          const avg = fpsBuffer.reduce((a, b) => a + b, 0) / fpsBuffer.length;
          const fps = 1000 / avg;
          // Capped at 2: crossings are interpolated, but the stop window needs a few frames.
          if (fps < 12 && adaptiveSkip < 2) adaptiveSkip++;
          else if (fps > 20 && adaptiveSkip > 1) adaptiveSkip--;
        }
      }

      if (performer) {
        const p = phaseRef.current;
        const f = performer.frame({
          mode: p === 'playing' || p === 'done' ? 'play' : 'calib',
          station: stationRef.current,
          stage: p === 'playing' || p === 'done' ? hudRef.current.stage : null,
          now,
        });
        const fig = figureRef.current?.getContext('2d');
        if (fig) {
          try { drawDemoFigure(fig, f, DEMO_W, DEMO_H); } catch { /* preview only */ }
        }
        frameCallback?.(f, ctx, canvas.width, canvas.height);
        lastDetectionTime = now;
        return;
      }

      if (!poseLandmarker || !video || video.readyState < 2) {
        frameCallback?.(null, ctx, canvas.width, canvas.height);
        lastDetectionTime = now;
        return;
      }

      try {
        const result = poseLandmarker.detectForVideo(video, now);
        let fresh = false;
        if (result?.landmarks?.length > 0) { lastLandmarks = result.landmarks[0]; fresh = true; }
        frameCallback?.(fresh ? lastLandmarks : null, ctx, canvas.width, canvas.height);
      } catch {
        frameCallback?.(null, ctx, canvas.width, canvas.height);
      }
      lastDetectionTime = now;
    }

    function startDetLoop(cb: WalkFrameCallback) {
      frameCallback = cb; detecting = true; frameCount = 0;
      fpsBuffer = []; adaptiveSkip = 1; lastDetectionTime = 0;
      if (animFrameId !== null) cancelAnimationFrame(animFrameId);
      detectFrame();
    }
    function stopDetLoop() {
      detecting = false; frameCallback = null;
      if (animFrameId !== null) { cancelAnimationFrame(animFrameId); animFrameId = null; }
    }

    function finishGame(rawData: Raw) {
      if (!alive) return;
      stopDetLoop();
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      stopRiver();
      releaseWakeLock();
      setPhase('done');
      onCompleteRef.current({
        rawScore: spec.rawScore(rawData),
        duration: Math.round(rawData.elapsedSec),
        rawData: rawData as unknown as Record<string, unknown>,
      });
    }

    engines.calib = createWalkCalibrationEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onMessageUpdate: msg => { if (alive) setCalibMsg(msg); },
      onChecklistUpdate: items => { if (alive) setChecklist(items); },
      onProgressUpdate: () => {},
      onStationChange: s => {
        stationRef.current = s;
        if (!alive) return;
        setStation(s);
        if (s === 1) setPosts({});
      },
      onPostPlanted: (s, mark) => {
        if (!alive) return;
        setPosts(p => ({ ...p, [s]: mark }));
        markerStore.set(null);
      },
      onTimeout: () => { if (alive) setTimedOut(true); },
      onView: view => {
        const g = geomRef.current;
        if (!view.feet || !view.station || !g.bw || view.height <= 0) { markerStore.set(null); return; }
        const fx = toScreenX(view.feet.x, g.vf, g.bw);
        const lines = view.lines
          ? { x1: toScreenX(view.lines.x1, g.vf, g.bw), x2: toScreenX(view.lines.x2, g.vf, g.bw), start: toScreenX(view.lines.start, g.vf, g.bw) }
          : null;
        const pad = g.bw * 0.03;
        markerStore.set({
          x: fx,
          y: toScreenY(view.feet.y, g.vf, g.bh),
          bodyH: toScreenLen(view.height, g.vf, g.bh),
          progress: view.progress,
          lines,
          fits: !!lines && Math.min(lines.start, lines.x2) > pad && Math.max(lines.start, lines.x2) < g.bw - pad,
        });
      },
      onComplete: calData => {
        if (!alive) return;
        stationRef.current = null;
        markerStore.set(null);
        setStation(null);
        setCal(calData);
        setPhase('playing');
        revealRef.current = { on: true, at: performance.now() };
        if (scene.story) {
          setStoryOn(true);
          if (storyTimer) clearTimeout(storyTimer);
          storyTimer = setTimeout(() => { if (alive) setStoryOn(false); }, STORY_MS);
        }
        acquireWakeLock();
        engines.activity!.startGame(calData);
      },
    }, { speak: text => speak(text), beep: () => sfxPlant(), statureCm: () => statureRef.current });

    engines.activity = spec.createActivityEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onHUDUpdate: h => {
        const prev = hudRef.current;
        hudRef.current = h;
        if (!alive) return;
        if (h.stage === 'walking' && prev.stage !== 'walking') setFlashKey(k => k + 1);
        setHud(h);
      },
      onWalker: view => { walkerRef.current = { view, at: performance.now() }; },
      onComplete: rawData => { if (alive) finishGame(rawData); },
    }, {
      speak: (text, priority) => speak(text, priority),
      debugPose: devFlag('debugPose'),
      rowCount: ROW_COUNT,
      sounds: {
        ting: sfxTing, conch: sfxConch, lampLit: sfxLampLit, rowLit: sfxRowLit, diya: sfxDiya, again: sfxAgain,
        startRiver, stopRiver,
      },
    }, playerRef.current);

    // The camera check starts once the pose model is loaded and the height is given.
    let modelReady = false;
    let calibStarted = false;
    function maybeStartCalib() {
      if (!alive || calibStarted || !modelReady || !heightOkRef.current) return;
      calibStarted = true;
      setPhase('calib');
      setCalibMsg(MSG_POST1_FIND);
      engines.calib!.start();
    }
    startCalibRef.current = maybeStartCalib;

    async function init() {
      setPhase('loading');
      winAnim = requestAnimationFrame(paintWindow);
      if (demo) {
        const canvas = canvasRef.current;
        if (canvas) { canvas.width = DEMO_W; canvas.height = DEMO_H; }
        pushVisibleFrame();
        modelReady = true;
        maybeStartCalib();
        return;
      }
      try {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          });
        }

        if (!alive) { stream?.getTracks().forEach(t => t.stop()); return; }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await new Promise<void>(r => { video.onloadedmetadata = () => { video.play().catch(() => {}); r(); }; });

        const canvas = canvasRef.current;
        if (canvas) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
        if (!alive) return;
        pushVisibleFrame();
        // The picture can change shape when the phone is turned.
        video.onresize = () => {
          if (canvas && video.videoWidth && video.videoHeight) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
          pushVisibleFrame();
        };

        setCalibMsg('Loading the pose model…');
        const { PoseLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
        if (!alive) return;

        const resolver = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
        );
        if (!alive) return;

        const make = (delegate: 'GPU' | 'CPU') => PoseLandmarker.createFromOptions(resolver, {
          baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
            delegate,
          },
          runningMode: 'VIDEO', numPoses: 1,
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
        modelReady = true;
        maybeStartCalib();
      } catch (err) {
        console.error(`[WalkSpeedL${SCRIPT.level}] Init failed:`, err);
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
      if (winAnim !== null) cancelAnimationFrame(winAnim);
      if (storyTimer) clearTimeout(storyTimer);
      engines.calib?.stop();
      engines.activity?.stop();
      stopDetLoop();
      cancelAllSpeech();
      stopRiver();
      releaseWakeLock();
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── where things stand on this screen ──
  const g = frameGeom;
  const screenPost = (m: PostMark | undefined) => {
    if (!m || !g.bw) return null;
    const x = toScreenX(m.hipX, g.vf, g.bw);
    const bodyH = toScreenLen(m.height, g.vf, g.bh);
    // The post stands on its line: crossing it starts (or ends) the timed walk.
    return { lineX: x, x, baseY: toScreenY(m.ankleY, g.vf, g.bh) + bodyH * 0.02, bodyH };
  };
  const p1 = screenPost(posts[1]);
  const p2 = screenPost(posts[2]);

  const marks: ScreenMarks | null = useMemo(() => {
    if (!cal || !g.bw) return null;
    const a = cal.post1;
    const b = cal.post2;
    return {
      floorY: toScreenY((a.ankleY + b.ankleY) / 2, g.vf, g.bh),
      bodyH: toScreenLen((a.height + b.height) / 2, g.vf, g.bh),
      post1X: toScreenX(cal.line1X, g.vf, g.bw),
      post2X: toScreenX(cal.line2X, g.vf, g.bw),
    };
  }, [cal, g]);
  const geo = useMemo(() => (g.bw && g.bh ? ghatGeo(g.bw, g.bh, marks, mood) : null), [g.bw, g.bh, marks, mood]);
  useEffect(() => {
    if (marks) dirRef.current = marks.post2X >= marks.post1X ? 1 : -1;
  }, [marks]);

  // The priest stands at the back of the path just inside the first lamp post,
  // where the timed walk begins, turned towards the start to hand over the flame.
  // (Beyond the post there is often no room left on the screen.)
  const priest = useMemo(() => {
    if (!scene.priest || !geo || !marks) return null;
    const dir: 1 | -1 = marks.post2X >= marks.post1X ? 1 : -1;
    const height = marks.bodyH * 0.8;
    const x = Math.max(geo.w * 0.1, Math.min(geo.w * 0.9, marks.post1X + dir * marks.bodyH * 0.5));
    const baseY = geo.pathBackY + marks.bodyH * 0.03;
    const facing: 1 | -1 = dir === 1 ? -1 : 1;
    return { x, baseY, height, facing };
  }, [scene.priest, geo, marks]);
  const flameHome: FlamePoint | null = useMemo(() => {
    if (!priest) return null;
    const at = pujariLampAt(priest);
    return { x: at.x, y: at.y, s: Math.max(7, priest.height * 0.08) };
  }, [priest]);

  const playing = phase === 'playing';
  const showWorld = (playing || phase === 'done') && !!geo;
  const compact = g.bw > 0 && (g.bw < 760 || g.bh < 420);

  const steps = scene.steps;
  const multi = SCRIPT.walks > 1;
  const stepsDone = phase === 'calib' || phase === 'loading' || phase === 'init'
    ? (heightOk ? 1 : 0)
    : multi
      ? (hud.stage === 'ending' ? 2 + SCRIPT.walks : 2 + Math.min(SCRIPT.walks, hud.walksRead))
      : hud.stage === 'walking' || hud.stage === 'finishing' ? 3 : hud.stage === 'ending' ? 4 : 2;
  const walkNo = Math.min(SCRIPT.walks, hud.walksRead + 1);
  // A level with fast walks names each walk by its pace: "Everyday walk", "Fast walk 1 of 2".
  const paced = planHas(SCRIPT, 'fast');
  const fastTotal = (SCRIPT.plan ?? []).filter(p => p === 'fast').length;
  const fastNo = (SCRIPT.plan ?? []).slice(0, walkNo).filter(p => p === 'fast').length;
  const walkWord = paced
    ? (paceOf(SCRIPT, walkNo - 1) === 'fast' ? `Fast walk ${fastNo} of ${fastTotal}` : 'Everyday walk')
    : walkNo === 1 ? 'First walk' : walkNo === 2 ? 'Second walk' : `Walk ${walkNo}`;
  const fastNow = hud.pace === 'fast';

  let eyebrow = '';
  let message = '';
  let tone: BannerTone = 'guide';
  if (!playing) {
    eyebrow = 'Camera check · stand in the middle';
    message = calibMsg;
  } else {
    message = hud.message;
    switch (hud.stage) {
      case 'toStart':
        eyebrow = multi
          ? `${walkWord}${paced ? '' : ` of ${SCRIPT.walks}`} · back to the start`
          : hud.attempt > 0 ? `Walk ${hud.attempt + 1} of ${hud.maxAttempts} · back to the start` : 'Back to the start';
        break;
      case 'ready': eyebrow = multi ? `${walkWord} · at the start` : 'At the start'; break;
      case 'countdown': eyebrow = fastNow ? 'Listen for the bell · then walk fast' : 'Listen for the bell'; break;
      case 'walking':
        eyebrow = fastNow ? `${walkWord} · as fast as is safe` : multi ? `${walkWord} · your everyday pace` : 'Your walk · your everyday pace';
        tone = 'go';
        break;
      case 'finishing': eyebrow = 'The lamps are lit'; tone = 'go'; break;
      case 'again': eyebrow = 'Once more'; tone = 'again'; break;
      default: eyebrow = '';
    }
  }
  const showBanner = !cameraError && !timedOut && phase !== 'done' && !(playing && hud.stage === 'ending') && phase !== 'init';

  const flameActive = !!scene.taper && playing
    && (hud.stage === 'ready' || hud.stage === 'countdown' || hud.stage === 'walking' || hud.stage === 'finishing');

  // Each lamp post bursts into flame as the walker's taper passes it.
  const p1Lantern = p1 ? { x: p1.x, y: p1.baseY - postHeight(p1.bodyH) * 0.86, s: p1.bodyH * 0.12 } : null;
  const p2Lantern = p2 ? { x: p2.x, y: p2.baseY - postHeight(p2.bodyH) * 0.86, s: p2.bodyH * 0.12 } : null;
  const litKey = hud.litKey;
  const l1 = hud.lamp1Lit;
  const l2 = hud.lamp2Lit;
  const l1x = p1Lantern?.x;
  const l2x = p2Lantern?.x;
  useEffect(() => {
    if (!scene.taper || litKey === 0) return;
    const at = l2 ? p2Lantern : l1 ? p1Lantern : null;
    if (at) setBurst({ ...at, key: litKey });
    // Only a new lighting (litKey) fires a burst.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [litKey, l1, l2, l1x, l2x, scene.taper]);

  // Level 3: the far bank's lamps light a share at a time as the walks are read; all of them when the aarti begins.
  const aartiBegun = playing && hud.stage === 'ending' && hud.completed === true;
  const farLit = Math.round((9 * Math.min(hud.walksRead, SCRIPT.walks)) / Math.max(1, SCRIPT.walks));
  const walksRead = hud.walksRead;
  const ringBells = !!scene.bells;
  useEffect(() => {
    if (ringBells && walksRead > 0) sfxBellsSwing();
  }, [ringBells, walksRead]);
  useEffect(() => {
    if (ringBells && aartiBegun) sfxBellPeal();
  }, [ringBells, aartiBegun]);
  const wakeActive = !!scene.wake && playing && fastNow && (hud.stage === 'walking' || hud.stage === 'finishing');

  const rowFrom = marks ? marks.post1X : 0;
  const rowTo = marks ? marks.post2X : 0;
  const midBodyH = marks?.bodyH ?? 0;

  return (
    <div
      ref={rootRef}
      {...{ [GHAT_LAYER_ATTR]: '' }}
      className="relative w-full overflow-hidden"
      style={{ height: '100dvh', background: '#0E0814' }}
      data-ghat-demo={demo ? 'on' : undefined}
      data-ghat-phase={demo ? phase : undefined}
      data-ghat-station={demo ? String(station ?? '') : undefined}
      data-ghat-stage={demo ? hud.stage : undefined}
      data-ghat-lamp1={demo ? (hud.lamp1Lit ? '1' : '0') : undefined}
      data-ghat-lamp2={demo ? (hud.lamp2Lit ? '1' : '0') : undefined}
      data-ghat-posts={demo ? String((posts[1] ? 1 : 0) + (posts[2] ? 1 : 0)) : undefined}
      data-ghat-walks={demo ? String(hud.walksRead) : undefined}
    >
      <GhatChrome />
      <style>{GHAT_WORLD_CSS + GHAT_PROPS_CSS + (scene.priest || scene.taper || scene.story ? GHAT_AARTI_CSS : '') + (scene.bells || scene.ignite || scene.wake || scene.ending ? GHAT_CONCH_CSS : '')}</style>

      {/* The evening on the ghats, under the camera picture. */}
      {showWorld && geo ? <GhatWorld geo={geo} shown={showWorld} diyas={hud.diyas} lampsLit={!scene.ignite || aartiBegun} /> : null}
      {showWorld && geo && scene.ignite ? <AartiIgnition geo={geo} lit={farLit} all={aartiBegun} /> : null}
      {showWorld && geo && scene.bells ? <BellFestoon geo={geo} ringKey={walksRead} pealing={aartiBegun} /> : null}
      {showWorld && priest ? (
        <div className="gh-fade-in absolute inset-0 pointer-events-none">
          <Pujari x={priest.x} baseY={priest.baseY} height={priest.height} facing={priest.facing} aarti={hud.stage === 'ending' && hud.completed === true} />
        </div>
      ) : null}

      {/* The camera picture: the whole of it during the check, then a lamplit window round the walker. */}
      <div ref={windowRef} className="absolute inset-0" style={{ willChange: 'mask-image' }}>
        {demo ? (
          <canvas ref={figureRef} width={DEMO_W} height={DEMO_H}
            className="absolute inset-0 w-full h-full object-cover"
            style={{ transform: 'scaleX(-1)', background: '#5A5660' }} />
        ) : (
          <video ref={videoRef} autoPlay playsInline muted
            className="absolute inset-0 w-full h-full object-cover"
            style={{
              transform: 'scaleX(-1)',
              filter: !playing ? 'saturate(0.96) contrast(1.03)'
                : mood === 'conch' ? 'saturate(0.86) contrast(1.07) brightness(0.9)'
                  : mood === 'aarti' ? 'saturate(0.9) contrast(1.06) brightness(0.9) sepia(0.18)' : 'saturate(0.94) contrast(1.05) brightness(0.98) sepia(0.14)',
            }} />
        )}
        {/* Lamplight on the walker. */}
        {playing ? (
          <div
            className="absolute inset-0"
            style={{
              // At the blue hour the walker is lit by the moon from above and the lamps from below.
              background: mood === 'conch'
                ? 'linear-gradient(180deg, rgba(120,150,255,0.16), rgba(70,60,140,0.08) 55%, rgba(255,150,80,0.12))'
                : 'linear-gradient(180deg, rgba(255,150,80,0.10), rgba(120,40,90,0.14))',
              mixBlendMode: 'soft-light',
            }}
          />
        ) : (
          <div className="absolute inset-0" style={{ background: 'radial-gradient(130% 100% at 50% 45%, rgba(0,0,0,0) 55%, rgba(16,6,20,0.55) 100%)' }} />
        )}
      </div>

      {/* A warm rim of light round the window, so the walker sits in the scene. */}
      <div
        ref={rimRef}
        aria-hidden="true"
        className="absolute left-0 top-0 rounded-full pointer-events-none"
        style={{
          opacity: 0, transition: 'opacity 0.5s',
          background: 'radial-gradient(closest-side, rgba(255,190,110,0) 62%, rgba(255,170,90,0.22) 80%, rgba(255,150,80,0) 100%)',
          mixBlendMode: 'screen',
        }}
      />

      {/* The lamp posts and the row of diyas, in front. */}
      {playing && geo && marks ? (
        <DiyaRow fromX={rowFrom} toX={rowTo} y={geo.floorY + midBodyH * 0.11} size={Math.max(16, midBodyH * 0.075)} count={ROW_COUNT} lit={hud.rowLit} shown />
      ) : null}
      {p1 ? (
        <>
          {playing && hud.lamp1Lit ? <LightPool x={p1.x} y={p1.baseY} w={p1.bodyH * 1.3} /> : null}
          <LampPost x={p1.x} baseY={p1.baseY} height={postHeight(p1.bodyH)} lit={playing && hud.lamp1Lit} n={1} />
        </>
      ) : null}
      {p2 ? (
        <>
          {playing && hud.lamp2Lit ? <LightPool x={p2.x} y={p2.baseY} w={p2.bodyH * 1.3} /> : null}
          <LampPost x={p2.x} baseY={p2.baseY} height={postHeight(p2.bodyH)} lit={playing && hud.lamp2Lit} n={2} />
        </>
      ) : null}
      {playing && hud.rowLit && geo && marks ? (
        <div
          aria-hidden="true"
          className="gp-pool absolute pointer-events-none"
          style={{
            left: (rowFrom + rowTo) / 2, top: geo.floorY + midBodyH * 0.06,
            width: Math.abs(rowTo - rowFrom) * 1.15, height: midBodyH * 0.5,
            background: 'radial-gradient(ellipse, rgba(255,190,110,0.32) 0%, rgba(255,150,70,0.1) 50%, rgba(255,140,60,0) 75%)',
            mixBlendMode: 'screen',
          }}
        />
      ) : null}

      {phase === 'calib' ? <CalibMarker store={markerStore} /> : null}

      {/* The start mark, in the picture: where the player waits for the bell. */}
      {playing && cal && marks && hud.stage !== 'ending' ? (
        <StartMark
          x={toScreenX(cal.startX, g.vf, g.bw)}
          y={marks.floorY}
          bodyH={marks.bodyH}
          active={hud.stage === 'toStart' || hud.stage === 'ready' || hud.stage === 'countdown' || hud.stage === 'again'}
        />
      ) : null}

      {/* The taper's flame, carried in front of the walker. */}
      {scene.taper && showWorld ? <TaperFlame sourceRef={flameRef} home={flameHome} active={flameActive} burst={burst} /> : null}

      {/* Quick feet: petals lifted in the wake of a fast walk. */}
      {scene.wake && showWorld ? <PetalWake sourceRef={wakeRef} active={wakeActive} /> : null}

      {/* The story moment, once, as the ghat appears. */}
      {scene.story && storyOn && playing && geo ? (
        <StoryCaption title={scene.story.title} line={scene.story.line} glyph={scene.glyph} y={Math.max(compact ? 132 : 176, geo.horizonY * 0.6 - (compact ? 24 : 56))} compact={compact} />
      ) : null}

      <canvas ref={canvasRef}
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        style={{ transform: 'scaleX(-1)' }} />

      {/* The words. */}
      {phase !== 'init' && !cameraError ? (
        <div
          className="absolute left-0 right-0 pointer-events-none flex items-start gap-3"
          style={{ top: 'calc(12px + env(safe-area-inset-top, 0px))', paddingLeft: 96, paddingRight: 60, zIndex: 40 }}
        >
          <div style={{ flex: '0 0 auto' }}>
            <TitlePlate levelNumber={SCRIPT.level} levelName={SCRIPT.levelName} practice={!SCRIPT.scored} stepsDone={stepsDone} compact={compact} steps={steps} badge={scene.badge ?? null} />
          </div>
          <div style={{ flex: '1 1 auto', minWidth: 0 }}>
            {showBanner && heightOk && message ? (
              <GuideBanner
                eyebrow={eyebrow}
                message={message}
                tone={tone}
                sketch={!playing && station === 1}
                shakeKey={hud.againKey}
                compact={compact}
              />
            ) : null}
            {playing && hud.stage === 'ending' ? (
              scene.ending === 'reserve'
                ? <ReserveEnding results={hud.results} completed={hud.completed === true} compact={compact} />
                : SCRIPT.scored
                  ? <ScoredEnding results={hud.results} walksNeeded={hud.walksNeeded} completed={hud.completed === true} compact={compact} />
                  : <EndingCard completed={hud.completed === true} diya={hud.diya} />
            ) : null}
          </div>
        </div>
      ) : null}

      {playing && hud.stage === 'countdown' ? <BellCountdown n={hud.countdown} /> : null}
      {playing && hud.stage === 'walking' && flashKey > 0 ? (
        fastNow ? <WalkFlash key={flashKey} word="Walk fast" sub="No running" /> : <WalkFlash key={flashKey} />
      ) : null}

      {heightOk && (phase === 'loading' || phase === 'init') ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 pointer-events-none" style={{ zIndex: 30 }}>
          <div className="go-glow"><svg width="44" height="48" viewBox="0 0 40 44" aria-hidden="true"><path d="M20 40 C 8 40, 4 30, 6 28 L 34 28 C 36 30, 32 40, 20 40 Z" fill="#B5562F" /><path d="M20 26 C 26 18, 23 10, 20 4 C 17 10, 14 18, 20 26 Z" fill={MARIGOLD} /></svg></div>
          <div style={{ fontFamily: GHAT_DISPLAY, fontWeight: 600, fontSize: 22, color: CREAM }}>{calibMsg}</div>
        </div>
      ) : null}

      {timedOut ? (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-5 px-6 text-center" style={{ background: 'rgba(14, 6, 18, 0.88)' }}>
          <div style={{ fontFamily: GHAT_DISPLAY, fontWeight: 700, fontSize: 28, color: CREAM }}>The camera check timed out</div>
          <p style={{ fontFamily: GHAT_BODY, fontSize: 15, color: 'rgba(255,243,220,0.8)', maxWidth: 460, lineHeight: 1.55 }}>
            Set the camera on its side and step about three metres back, so it sees you from head to feet with room either side. Then stand still in the middle of the picture until both lamp posts rise.
          </p>
          <button type="button" onClick={() => { if (typeof window !== 'undefined') window.location.reload(); }}
            className="px-7 py-3 rounded-full font-bold text-[15px]"
            style={{ background: `linear-gradient(180deg, #FFD36E, ${MARIGOLD})`, color: '#1A0A10', boxShadow: `0 0 0 2px ${BRASS}` }}>
            Try again
          </button>
        </div>
      ) : null}

      {cameraError ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-50 gap-5 px-6" style={{ background: '#160A18' }}>
          <p className="text-[15px] text-center max-w-xs leading-relaxed" style={{ color: '#FFB4A0', fontFamily: GHAT_BODY }}>{cameraError}</p>
          <button type="button"
            onClick={() => { if (typeof window !== 'undefined') window.location.reload(); }}
            className="px-6 py-2.5 rounded-full font-bold text-[14px]"
            style={{ background: MARIGOLD, color: '#1A0A10' }}>
            Retry
          </button>
        </div>
      ) : null}

      {/* The one thing set up before the walk, set up in the game: the player's height. */}
      {!heightOk && !cameraError ? (
        <HeightCard
          cm={stature}
          min={MIN_STATURE_CM}
          max={MAX_STATURE_CM}
          compact={compact}
          onChange={v => {
            const c = clampStature(v);
            statureRef.current = c;
            setStature(c);
          }}
          onConfirm={() => {
            try { window.localStorage.setItem(STATURE_KEY, String(statureRef.current)); } catch { /* storage unavailable */ }
            heightOkRef.current = true;
            setHeightOk(true);
            startCalibRef.current();
          }}
        />
      ) : null}

      {portrait && !cameraError ? <RotateNotice /> : null}
    </div>
  );
}
