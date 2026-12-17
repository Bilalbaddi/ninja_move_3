'use client';

/**
 * ShikaraGameLayer — the game layer every Shikara on Dal Lake level plays
 * through. A level hands it its id, name, script and engine factory; the
 * camera, the pose model, calibration, the countdown, the painted lake and
 * the finish are one piece of code for all three levels, so a fix for a real
 * camera reaches every level at once (the same shape as the Monsoon Lane and
 * Mango Season layers).
 *
 * Phase machine: init → loading → calib → countdown → playing → done
 * Mirror convention: CSS scaleX(-1) on video and canvas; raw lm.x * w in the
 * engines. The canvas is `object-cover`, the same crop as the video, so the
 * paddle lies exactly in the player's hands; both engines are told the
 * visible frame on metadata load and on every resize. The painted boat is
 * fitted to the body the camera check measured, through the same crop and
 * mirror (`screenRig`).
 *
 * `demo` asks for no camera and loads no pose model: a scripted performer
 * sits in front of a dusky backdrop and everything after that (calibration,
 * countdown, round, finish) is the real code. Used by /dev/shikara only. At
 * Level 2 the performer lifts both feet through every stretch; at Level 3 it
 * stands for the camera check and sinks into the held sit for every stretch.
 *
 * Level 3 has no chair: its camera check is taken standing (the standing
 * thigh is what the sit is read against).
 *
 * No clock is shown and nothing rewards speed. A framing problem is a pause,
 * never a penalty.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  createShikaraCalibrationEngine, type CheckItem, type ShikaraCalibrationEngine as CalibrationEngine,
} from '@/lib/shikara/shikara-calibration';
import { cancelAllSpeech, stopLake } from '@/lib/shikara/shikara-audio';
import type { ShikaraCalibration, ShikaraFrameCallback as FrameCallback } from '@/lib/shikara/shikara-types';
import type { GameResult } from '@/lib/game/use-game-store';
import { acquireWakeLock, releaseWakeLock } from '@/lib/game/wake-lock';
import { CalibrationOverlay } from '@/components/games/shared/calibration-overlay-iso';
import ShikaraScene from '@/components/games/shared/shikara-scene';
import { SHIKARA_LAYER_ATTR, ShikaraChrome, ShikaraPlayHud } from '@/components/games/shared/shikara-overlay';
import { initialShikaraHud, type ShikaraHudState as HUDState } from '@/lib/shikara/shikara-hud';
import { FULL_FRAME, visibleFrame, type VisibleFrame } from '@/lib/shikara/shikara-geometry';
import type { ShikaraCaption, ShikaraLevelScript } from '@/lib/shikara/shikara-round';
import { rigFromCal, screenRig } from '@/lib/shikara/shikara-rig';
import { recordShikaraCleanRun } from '@/lib/shikara/shikara-lock';
import { PAPIER_TEAL_DEEP, STEADY_GOLD } from '@/lib/shikara/shikara-palette';
import { createPerformer } from '@/lib/shikara/shikara-test-body';
import { drawDemoFigure } from '@/lib/shikara/shikara-demo-figure';

type Phase = 'init' | 'loading' | 'calib' | 'countdown' | 'playing' | 'done';

interface CalibrationUIState {
  message: string;
  checklist: CheckItem[];
  progress: number;
  showTimeout: boolean;
}

export interface GameLayerProps {
  age: number;
  gender: string;
  onComplete: (result: GameResult) => void;
  /** Development preview: no camera, no pose model, a scripted performer. */
  demo?: boolean;
}

/** The fields of a level's raw data the layer itself reads. */
export interface ShikaraRawCore {
  cleanRun: 0 | 1;
  strokesMade: number;
  strokesPlanned: number;
  elapsedSec: number;
}

export interface ShikaraLayerCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (rawData: ShikaraRawCore) => void;
}

export interface ShikaraLayerEngine {
  startGame: (cal: ShikaraCalibration) => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

/** What a level hands the shared layer. */
export interface ShikaraLevelSpec {
  gameId: string;
  gameName: string;
  script: ShikaraLevelScript;
  createActivityEngine: (cb: ShikaraLayerCallbacks, opts: { debugPose?: boolean; debugStroke?: boolean }) => ShikaraLayerEngine;
}

export interface ShikaraGameLayerProps extends GameLayerProps {
  spec: ShikaraLevelSpec;
}

/** The demo's frame: portrait, or landscape for `?wide=1` (development only). */
const WIDE_DEMO = typeof window !== 'undefined' && process.env.NODE_ENV !== 'production'
  && new URLSearchParams(window.location.search).get('wide') === '1';
const DEMO_W = WIDE_DEMO ? 1280 : 720;
const DEMO_H = WIDE_DEMO ? 720 : 1280;
const DEMO_BASE = WIDE_DEMO ? { aspect: 1280 / 720, SW: 0.13, TRv: 0.22, hipY: 0.58 } : {};
/** Level 3's demo: where the performer's hips are, standing tall. */
const DEMO_STAND_HIP = WIDE_DEMO ? 0.37 : 0.48;
const FIRST_MESSAGE = 'Sit facing the camera, your whole body in view';
const FIRST_MESSAGE_STANDING = 'Stand facing the camera, your whole body in view';

/** Development only: a URL flag such as `?debugStroke=1`. */
function devFlag(name: string): boolean {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get(name) === '1';
}

function captionFor(script: ShikaraLevelScript, hud: HUDState): ShikaraCaption | null {
  if (hud.beat === 'lake') return script.introCaption;
  if (hud.beat === 'ending') return hud.allSteady ? script.endingCaptionAll : script.endingCaptionSome;
  return null;
}

function basketsIn(script: ShikaraLevelScript): number {
  return script.plan.reduce((a, s) => a + s.filter(c => c.kind === 'basket').length, 0);
}

function firstHud(script: ShikaraLevelScript): HUDState {
  return initialShikaraHud(script.plan.length, script.plan[0]?.length ?? 0, basketsIn(script), script.support === 'seat', script.support === 'none');
}

export function ShikaraGameLayer({ spec, onComplete, demo = false }: ShikaraGameLayerProps) {
  const { gameId: GAME_ID, gameName: GAME_NAME, script: SCRIPT } = spec;
  /** Level 3: no chair, a sitting position held in the air; the camera check is taken standing. */
  const sitRule = SCRIPT.support === 'none';
  const firstMessage = sitRule ? FIRST_MESSAGE_STANDING : FIRST_MESSAGE;
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /** Demo only: the stand-in figure, where the camera picture would be. */
  const figureRef = useRef<HTMLCanvasElement>(null);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => { onCompleteRef.current = onComplete; });
  const hudRef = useRef<HUDState>(firstHud(SCRIPT));
  const phaseRef = useRef<Phase>('init');

  const [phase, setPhaseState] = useState<Phase>('init');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [calibUI, setCalibUI] = useState<CalibrationUIState>({
    message: 'Setting up camera…',
    checklist: [],
    progress: 0,
    showTimeout: false,
  });
  const [hud, setHud] = useState<HUDState>(() => firstHud(SCRIPT));
  const [poseLost, setPoseLost] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);
  /** The body the camera check measured, and the picture's geometry, for fitting the boat. */
  const [cal, setCal] = useState<ShikaraCalibration | null>(null);
  const [frameGeom, setFrameGeom] = useState<{ vf: VisibleFrame; fw: number; fh: number; bw: number; bh: number }>({
    vf: FULL_FRAME, fw: DEMO_W, fh: DEMO_H, bw: 0, bh: 0,
  });

  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let poseLandmarker: any = null;
    let stream: MediaStream | null = null;
    let animFrameId: number | null = null;
    let detecting = false;
    let frameCallback: FrameCallback | null = null;
    let lastDetectionTime = 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let lastLandmarks: any = null;
    let fpsBuffer: number[] = [];
    let adaptiveSkip = 1;
    let frameCount = 0;

    // Development only: `?demoMiss=<n>` makes the scripted performer let stroke n pass; `?demoTip=<n>` tips the trunk on
    // stroke n; at Level 2, `?demoFoot=<n>` puts a foot down on stroke n; at Level 3, `?demoStand=<n>` stands up on
    // stroke n and `?demoThighs=<n>` rests the hands on the thighs on stroke n.
    const q = typeof window !== 'undefined' && process.env.NODE_ENV !== 'production' ? new URLSearchParams(window.location.search) : null;
    const missAt = Number(q?.get('demoMiss') ?? '0');
    const tipAt = Number(q?.get('demoTip') ?? '0');
    const footAt = Number(q?.get('demoFoot') ?? '0');
    const standAt = Number(q?.get('demoStand') ?? '0');
    const thighsAt = Number(q?.get('demoThighs') ?? '0');
    const feetRule = SCRIPT.support === 'seat';
    const performer = demo ? createPerformer({
      base: DEMO_BASE,
      ...(missAt > 0 ? { miss: [missAt] } : {}),
      ...(tipAt > 0 ? { tipFor: { [tipAt]: 26 } } : {}),
      ...(feetRule ? { feetLift: 0.22, liftAfterMs: 1200 } : {}),
      ...(feetRule && footAt > 0 ? { footDownAt: [footAt], footDownMs: 1400 } : {}),
      ...(sitRule ? {
        sit: {
          depth: 0.58, standHipY: DEMO_STAND_HIP, sinkAfterMs: 1100,
          ...(standAt > 0 ? { standAt: [standAt], standMs: 1800 } : {}),
          ...(thighsAt > 0 ? { thighsAt: [thighsAt], thighsMs: 1400 } : {}),
        },
      } : {}),
    }) : null;
    const demoStart = performance.now();

    const engines: { calib?: CalibrationEngine; activity?: ShikaraLayerEngine } = {};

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
      if (!fw || !fh) return;
      const vf = visibleFrame(fw, fh, root.clientWidth, root.clientHeight);
      engines.calib?.setVisibleFrame(vf);
      engines.activity?.setVisibleFrame(vf);
      if (alive) setFrameGeom({ vf, fw, fh, bw: root.clientWidth, bh: root.clientHeight });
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
          // Capped at 2: a sweep of the hands needs frequent frames.
          if (fps < 12 && adaptiveSkip < 2) adaptiveSkip++;
          else if (fps > 20 && adaptiveSkip > 1) adaptiveSkip--;
        }
      }

      if (performer) {
        const p = phaseRef.current;
        const f = performer.frame({
          phase: p === 'playing' || p === 'done' ? 'play' : 'calib',
          hud: hudRef.current,
          now: now - demoStart,
        });
        const fig = figureRef.current?.getContext('2d');
        if (fig) {
          try { drawDemoFigure(fig, f, DEMO_W, DEMO_H, { chair: !sitRule }); } catch { /* preview only */ }
        }
        frameCallback?.(f, ctx, canvas.width, canvas.height);
        lastDetectionTime = now;
        return;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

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

    function startDetLoop(cb: FrameCallback) {
      frameCallback = cb; detecting = true; frameCount = 0;
      fpsBuffer = []; adaptiveSkip = 1; lastDetectionTime = 0;
      if (demo && alive) setDemoRunning(true);
      detectFrame();
    }
    function stopDetLoop() {
      detecting = false; frameCallback = null;
      if (animFrameId !== null) { cancelAnimationFrame(animFrameId); animFrameId = null; }
    }

    function finishGame(rawData: ShikaraRawCore) {
      if (!alive) return;
      stopDetLoop();
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      stopLake();
      releaseWakeLock();
      if (rawData.cleanRun === 1 && !demo) recordShikaraCleanRun(GAME_ID);

      setPhase('done');
      onCompleteRef.current({
        rawScore: Math.round((rawData.strokesMade / Math.max(1, rawData.strokesPlanned)) * 100),
        duration: Math.round(rawData.elapsedSec),
        rawData: rawData as unknown as Record<string, unknown>,
      });
    }

    engines.calib = createShikaraCalibrationEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onMessageUpdate: msg => { if (alive) setCalibUI(p => ({ ...p, message: msg })); },
      onChecklistUpdate: items => { if (alive) setCalibUI(p => ({ ...p, checklist: items })); },
      onProgressUpdate: frac => { if (alive) setCalibUI(p => ({ ...p, progress: frac })); },
      onTimerUpdate: () => {},
      onTimeout: () => { if (alive) setCalibUI(p => ({ ...p, showTimeout: true })); },
      onLocked: calData => {
        if (!alive) return;
        setCal(calData);
        setPhase('countdown');
      },
      onComplete: calData => {
        if (!alive) return;
        setCal(calData);
        setPhase('playing');
        acquireWakeLock();
        engines.activity!.startGame(calData);
      },
    }, { ...(SCRIPT.countdownLine ? { countdownLine: SCRIPT.countdownLine } : {}), posture: sitRule ? 'standing' : 'seated' });

    engines.activity = spec.createActivityEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onHUDUpdate: hudState => {
        hudRef.current = hudState;
        if (alive) setHud(hudState);
      },
      onPoseLost: lost => { if (alive) setPoseLost(lost); },
      onComplete: rawData => { if (alive) finishGame(rawData); },
    }, { debugPose: devFlag('debugPose'), debugStroke: devFlag('debugStroke') });

    async function init() {
      setPhase('loading');
      if (demo) {
        const canvas = canvasRef.current;
        if (canvas) { canvas.width = DEMO_W; canvas.height = DEMO_H; }
        pushVisibleFrame();
        setPhase('calib');
        setCalibUI({ message: firstMessage, checklist: [], progress: 0, showTimeout: false });
        engines.calib!.start();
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
        await new Promise<void>(r => { video.onloadedmetadata = () => { video.play(); r(); }; });

        const canvas = canvasRef.current;
        if (canvas) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
        if (!alive) return;
        pushVisibleFrame();

        setCalibUI(p => ({ ...p, message: 'Loading pose model…' }));
        const { PoseLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
        if (!alive) return;

        const resolver = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
        );
        if (!alive) return;

        poseLandmarker = await PoseLandmarker.createFromOptions(resolver, {
          baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO', numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        if (!alive) return;
        setPhase('calib');
        setCalibUI({ message: firstMessage, checklist: [], progress: 0, showTimeout: false });
        engines.calib!.start();
      } catch (err) {
        console.error(`[ShikaraL${SCRIPT.level}] Init failed:`, err);
        if (alive) setCameraError('Camera access denied or unavailable. Please allow camera access and try again.');
      }
    }

    window.addEventListener('resize', pushVisibleFrame);

    init();
    return () => {
      alive = false;
      window.removeEventListener('resize', pushVisibleFrame);
      engines.calib?.stop();
      engines.activity?.stop();
      stopDetLoop();
      cancelAllSpeech();
      stopLake();
      releaseWakeLock();
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The boat, fitted to the measured body on this screen.
  const rig = useMemo(() => {
    if (!cal || !frameGeom.bw || !frameGeom.bh || !frameGeom.fw || !frameGeom.fh) return null;
    try {
      return screenRig(rigFromCal(cal, frameGeom.fw / frameGeom.fh), frameGeom.vf, frameGeom.bw, frameGeom.bh);
    } catch {
      return null;
    }
  }, [cal, frameGeom]);

  const showCalibOverlay = phase === 'init' || phase === 'loading' || phase === 'calib';
  const showLake = phase === 'countdown' || phase === 'playing' || phase === 'done';
  const showHUD = phase === 'playing';
  const playing = phase === 'playing';

  return (
    <div
      ref={rootRef}
      {...{ [SHIKARA_LAYER_ATTR]: '' }}
      className="relative w-full bg-black overflow-hidden"
      style={{ height: '100dvh' }}
      data-shikara-demo={demo ? (demoRunning ? 'running' : 'starting') : undefined}
      data-shikara-stage={demo ? hud.stage : undefined}
      data-shikara-stretch={demo ? hud.stretch : undefined}
      data-shikara-cue={demo ? hud.cueN : undefined}
      data-shikara-cue-state={demo ? hud.cueState ?? '' : undefined}
      data-shikara-beat={demo ? hud.beat ?? '' : undefined}
      data-shikara-phase={demo ? phase : undefined}
      data-shikara-feet={demo && hud.feetRule ? hud.feetState : undefined}
      data-shikara-foot-downs={demo && hud.feetRule ? hud.footDowns : undefined}
      data-shikara-sit={demo && hud.sitRule ? hud.sitState : undefined}
      data-shikara-stand-ups={demo && hud.sitRule ? hud.standUps : undefined}
    >
      <ShikaraChrome />

      {demo ? (
        <canvas ref={figureRef} width={DEMO_W} height={DEMO_H}
          className="absolute inset-0 w-full h-full object-cover"
          style={{ transform: 'scaleX(-1)', background: '#5A5660' }} />
      ) : (
        <video ref={videoRef} autoPlay playsInline muted
          className="absolute inset-0 w-full h-full object-cover"
          style={{ transform: 'scaleX(-1)' }} />
      )}

      {showLake && (
        <ShikaraScene
          rig={rig}
          caption={playing ? captionFor(SCRIPT, hud) : null}
          stage={playing ? hud.stage : 'intro'}
          cueKey={hud.cueKey}
          cueSide={hud.cueSide}
          cueKind={hud.cueKind}
          cueState={hud.cueState}
          missKey={hud.missKey + hud.standUpKey + hud.handsKey}
          baskets={hud.baskets}
          tipLevel={hud.tipLevel}
          tipSide={hud.tipSide}
          kingfisherOn={hud.kingfisherOn}
          ending={hud.stage === 'ending'}
          allSteady={hud.allSteady}
          held={hud.held}
          look={SCRIPT.look}
          feetState={hud.feetRule && playing ? hud.feetState : undefined}
          footDownKey={hud.footDownKey}
        />
      )}

      <canvas ref={canvasRef}
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        style={{ transform: 'scaleX(-1)' }} />

      {showCalibOverlay && !cameraError && (
        <CalibrationOverlay
          gameName={GAME_NAME}
          message={calibUI.message}
          checklist={calibUI.checklist}
          progress={calibUI.progress}
          showTimeout={calibUI.showTimeout}
          onRetry={() => { if (typeof window !== 'undefined') window.location.reload(); }}
        />
      )}

      {showHUD && (
        <ShikaraPlayHud hud={hud} poseLost={poseLost} levelNumber={SCRIPT.level} levelName={SCRIPT.levelName} speak={!demo} />
      )}

      {cameraError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-50 gap-5 px-6"
          style={{ background: PAPIER_TEAL_DEEP }}>
          <p className="text-red-200 text-[14px] text-center max-w-xs leading-relaxed">{cameraError}</p>
          <button type="button"
            onClick={() => { if (typeof window !== 'undefined') window.location.reload(); }}
            className="px-6 py-2.5 rounded-lg text-black font-bold text-[14px]"
            style={{ background: STEADY_GOLD }}>
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
