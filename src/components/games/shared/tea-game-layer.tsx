'use client';

/**
 * TeaGameLayer — the game layer every Tea Garden of Darjeeling level plays
 * through. A level hands it its id, name, script and engine factory; the
 * camera, the pose model, calibration, the countdown, the painted garden and
 * the finish are one piece of code for all three levels, so a fix for a real
 * camera reaches every level at once (the same shape as the Shikara and
 * Monsoon Lane layers).
 *
 * Phase machine: init → loading → calib → countdown → playing → done
 * Mirror convention: CSS scaleX(-1) on video and canvas; raw lm.x * w in the
 * engines. The canvas is `object-cover`, the same crop as the video, so the
 * sprig lies exactly in the player's hand; both engines are told the visible
 * frame on metadata load and on every resize. The painted bushes are fitted
 * to the body the camera check measured, through the same crop and mirror
 * (`screenRig`).
 *
 * `demo` asks for no camera and loads no pose model: a scripted performer
 * stands in front of a plain backdrop and everything after that (calibration,
 * countdown, round, finish) is the real code. Used by /dev/tea-garden only.
 *
 * No clock is shown and nothing rewards speed. A framing problem is a pause,
 * never a penalty.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  createTeaCalibrationEngine, MSG_NO_BODY, type CheckItem, type TeaCalibrationEngine as CalibrationEngine,
} from '@/lib/tea-garden/tea-calibration';
import { cancelAllSpeech, stopGarden } from '@/lib/tea-garden/tea-audio';
import type { TeaCalibration, TeaFrameCallback as FrameCallback } from '@/lib/tea-garden/tea-types';
import type { GameResult } from '@/lib/game/use-game-store';
import { acquireWakeLock, releaseWakeLock } from '@/lib/game/wake-lock';
import { CalibrationOverlay } from '@/components/games/shared/calibration-overlay-iso';
import TeaScene from '@/components/games/shared/tea-scene';
import { TEA_LAYER_ATTR, TeaChrome, TeaPlayHud } from '@/components/games/shared/tea-overlay';
import { initialTeaHud, type TeaHudState as HUDState } from '@/lib/tea-garden/tea-hud';
import { FULL_FRAME, visibleFrame, type VisibleFrame } from '@/lib/tea-garden/tea-geometry';
import type { TeaCaption, TeaLevelScript } from '@/lib/tea-garden/tea-round';
import { rigFromCal, screenRig } from '@/lib/tea-garden/tea-rig';
import { recordTeaCleanRun } from '@/lib/tea-garden/tea-lock';
import { LABEL_GREEN_DEEP, LEAF_GOLD } from '@/lib/tea-garden/tea-palette';
import { createPerformer } from '@/lib/tea-garden/tea-test-body';
import { drawDemoFigure } from '@/lib/tea-garden/tea-demo-figure';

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
export interface TeaRawCore {
  cleanRun: 0 | 1;
  plucksMade: number;
  plucksPlanned: number;
  elapsedSec: number;
}

export interface TeaLayerCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (rawData: TeaRawCore) => void;
}

export interface TeaLayerEngine {
  startGame: (cal: TeaCalibration) => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

/** What a level hands the shared layer. */
export interface TeaLevelSpec {
  gameId: string;
  gameName: string;
  script: TeaLevelScript;
  createActivityEngine: (cb: TeaLayerCallbacks, opts: { debugPose?: boolean; debugPluck?: boolean }) => TeaLayerEngine;
}

export interface TeaGameLayerProps extends GameLayerProps {
  spec: TeaLevelSpec;
}

/** The demo's frame: portrait, or landscape for `?wide=1` (development only). */
const WIDE_DEMO = typeof window !== 'undefined' && process.env.NODE_ENV !== 'production'
  && new URLSearchParams(window.location.search).get('wide') === '1';
const DEMO_W = WIDE_DEMO ? 1280 : 720;
const DEMO_H = WIDE_DEMO ? 720 : 1280;
const DEMO_BASE = WIDE_DEMO ? { aspect: 1280 / 720, SW: 0.13, HW: 0.09, TRv: 0.19, arm: 0.2, leg: 0.33, hipY: 0.5 } : {};

/** Development only: a URL flag such as `?debugPluck=1`. */
function devFlag(name: string): boolean {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get(name) === '1';
}

function captionFor(script: TeaLevelScript, hud: HUDState): TeaCaption | null {
  if (hud.beat === 'garden') return script.introCaption;
  if (hud.beat === 'ending') return hud.allClean ? script.endingCaptionAll : script.endingCaptionSome;
  return null;
}

export function TeaGameLayer({ spec, onComplete, demo = false }: TeaGameLayerProps) {
  const { gameId: GAME_ID, gameName: GAME_NAME, script: SCRIPT } = spec;
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /** Demo only: the stand-in figure, where the camera picture would be. */
  const figureRef = useRef<HTMLCanvasElement>(null);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => { onCompleteRef.current = onComplete; });
  const hudRef = useRef<HUDState>(initialTeaHud(SCRIPT.plan.length, SCRIPT.stance));
  const phaseRef = useRef<Phase>('init');

  const [phase, setPhaseState] = useState<Phase>('init');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [calibUI, setCalibUI] = useState<CalibrationUIState>({
    message: 'Setting up camera…',
    checklist: [],
    progress: 0,
    showTimeout: false,
  });
  const [hud, setHud] = useState<HUDState>(() => initialTeaHud(SCRIPT.plan.length, SCRIPT.stance));
  const [poseLost, setPoseLost] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);
  /** The body the camera check measured, and the picture's geometry, for fitting the bushes. */
  const [cal, setCal] = useState<TeaCalibration | null>(null);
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

    // Development only: `?demoSlip=<n>` slides a foot out on pluck n; `?demoMiss=<n>` leaves pluck n out of reach;
    // `?demoNoTurn=<n>` skips the turn after pluck n; `?demoHop=<n>` hops during the turn of pluck n.
    const q = typeof window !== 'undefined' && process.env.NODE_ENV !== 'production' ? new URLSearchParams(window.location.search) : null;
    const num = (k: string) => Number(q?.get(k) ?? '0');
    const slipAt = num('demoSlip');
    const missAt = num('demoMiss');
    const noTurnAt = num('demoNoTurn');
    const hopAt = num('demoHop');
    // On one leg: `?demoTouch=<n>` puts the lifted foot down too soon on pluck n; `?demoNoLift=<n>` never lifts it on pluck n.
    const touchAt = num('demoTouch');
    const noLiftAt = num('demoNoLift');
    // On the Ridge: `?demoDownTurn=<n>` puts the lifted foot down halfway through the turn of pluck n.
    const downTurnAt = num('demoDownTurn');
    // `?demoPace=<k>` slows the performer down k times (for screenshots).
    const pace = Math.max(1, Math.min(5, num('demoPace') || 1));
    const performer = demo ? createPerformer({
      base: DEMO_BASE,
      reactMs: 700 * pace,
      reachMs: 900 * pace,
      turnMs: 800 * pace,
      backMs: 700 * pace,
      ...(slipAt > 0 ? { slipAt: [slipAt] } : {}),
      ...(missAt > 0 ? { miss: [missAt] } : {}),
      ...(noTurnAt > 0 ? { noTurn: [noTurnAt] } : {}),
      ...(hopAt > 0 ? { hopAt: [hopAt] } : {}),
      ...(touchAt > 0 ? { touchDownAt: [touchAt] } : {}),
      ...(noLiftAt > 0 ? { noLift: [noLiftAt] } : {}),
      ...(downTurnAt > 0 ? { downInTurnAt: [downTurnAt] } : {}),
    }) : null;
    const demoStart = performance.now();

    const engines: { calib?: CalibrationEngine; activity?: TeaLayerEngine } = {};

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
          // Capped at 2: a reach and a turn need frequent frames.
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
          try { drawDemoFigure(fig, f, DEMO_W, DEMO_H); } catch { /* preview only */ }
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

    function finishGame(rawData: TeaRawCore) {
      if (!alive) return;
      stopDetLoop();
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      stopGarden();
      releaseWakeLock();
      if (rawData.cleanRun === 1 && !demo) recordTeaCleanRun(GAME_ID);

      setPhase('done');
      onCompleteRef.current({
        rawScore: Math.round((rawData.plucksMade / Math.max(1, rawData.plucksPlanned)) * 100),
        duration: Math.round(rawData.elapsedSec),
        rawData: rawData as unknown as Record<string, unknown>,
      });
    }

    engines.calib = createTeaCalibrationEngine({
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
    }, { countdownLine: SCRIPT.countdownLine });

    engines.activity = spec.createActivityEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onHUDUpdate: hudState => {
        hudRef.current = hudState;
        if (alive) setHud(hudState);
      },
      onPoseLost: lost => { if (alive) setPoseLost(lost); },
      onComplete: rawData => { if (alive) finishGame(rawData); },
    }, { debugPose: devFlag('debugPose'), debugPluck: devFlag('debugPluck') });

    async function init() {
      setPhase('loading');
      if (demo) {
        const canvas = canvasRef.current;
        if (canvas) { canvas.width = DEMO_W; canvas.height = DEMO_H; }
        pushVisibleFrame();
        setPhase('calib');
        setCalibUI({ message: MSG_NO_BODY, checklist: [], progress: 0, showTimeout: false });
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
        setCalibUI({ message: MSG_NO_BODY, checklist: [], progress: 0, showTimeout: false });
        engines.calib!.start();
      } catch (err) {
        console.error(`[TeaGardenL${SCRIPT.level}] Init failed:`, err);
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
      stopGarden();
      releaseWakeLock();
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The garden, fitted to the measured body on this screen.
  const rig = useMemo(() => {
    if (!cal || !frameGeom.bw || !frameGeom.bh || !frameGeom.fw || !frameGeom.fh) return null;
    try {
      return screenRig(rigFromCal(cal, frameGeom.fw / frameGeom.fh), frameGeom.vf, frameGeom.bw, frameGeom.bh);
    } catch {
      return null;
    }
  }, [cal, frameGeom]);

  const showCalibOverlay = phase === 'init' || phase === 'loading' || phase === 'calib';
  const showGarden = phase === 'countdown' || phase === 'playing' || phase === 'done';
  const showHUD = phase === 'playing';
  const playing = phase === 'playing';

  return (
    <div
      ref={rootRef}
      {...{ [TEA_LAYER_ATTR]: '' }}
      className="relative w-full bg-black overflow-hidden"
      style={{ height: '100dvh' }}
      data-tea-demo={demo ? (demoRunning ? 'running' : 'starting') : undefined}
      data-tea-stage={demo ? hud.stage : undefined}
      data-tea-n={demo ? hud.n : undefined}
      data-tea-leaf={demo ? hud.leafState ?? '' : undefined}
      data-tea-beat={demo ? hud.beat ?? '' : undefined}
      data-tea-phase={demo ? phase : undefined}
      data-tea-slips={demo ? hud.slips : undefined}
      data-tea-basket={demo ? hud.basket : undefined}
    >
      <TeaChrome />

      {demo ? (
        <canvas ref={figureRef} width={DEMO_W} height={DEMO_H}
          className="absolute inset-0 w-full h-full object-cover"
          style={{ transform: 'scaleX(-1)', background: '#5A5660' }} />
      ) : (
        <video ref={videoRef} autoPlay playsInline muted
          className="absolute inset-0 w-full h-full object-cover"
          style={{ transform: 'scaleX(-1)' }} />
      )}

      {showGarden && (
        <TeaScene
          rig={rig}
          caption={playing ? captionFor(SCRIPT, hud) : null}
          stage={playing ? hud.stage : 'intro'}
          side={hud.side}
          leafState={hud.leafState}
          callKey={hud.callKey}
          pluckKey={hud.pluckKey}
          slipKey={hud.slipKey}
          fadeKey={hud.fadeKey}
          steady={hud.steady}
          ending={hud.stage === 'ending'}
          allClean={hud.allClean}
          held={hud.held}
          look={SCRIPT.look}
          lifting={hud.stage === 'lift' && !hud.footUp}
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
          timeoutMessage="Calibration timed out. Stand about three metres back with your whole body and feet in view, feet together and arms by your sides."
          onRetry={() => { if (typeof window !== 'undefined') window.location.reload(); }}
        />
      )}

      {showHUD && (
        <TeaPlayHud hud={hud} poseLost={poseLost} levelNumber={SCRIPT.level} levelName={SCRIPT.levelName} speak={!demo} />
      )}

      {cameraError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-50 gap-5 px-6"
          style={{ background: LABEL_GREEN_DEEP }}>
          <p className="text-red-200 text-[14px] text-center max-w-xs leading-relaxed">{cameraError}</p>
          <button type="button"
            onClick={() => { if (typeof window !== 'undefined') window.location.reload(); }}
            className="px-6 py-2.5 rounded-lg text-black font-bold text-[14px]"
            style={{ background: LEAF_GOLD }}>
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
