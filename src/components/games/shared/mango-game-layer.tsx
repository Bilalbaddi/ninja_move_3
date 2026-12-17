'use client';

/**
 * MangoGameLayer — the game layer every Mango Season level plays through. A
 * level hands it its id, name, script, engine factory and painted scene;
 * the camera, the pose model, calibration, the countdown and the finish are
 * one piece of code for all three levels, so a fix for a real camera reaches
 * every level at once.
 *
 * Phase machine: init → loading → calib → countdown → playing → done
 * Mirror convention: CSS scaleX(-1) on video and canvas; raw lm.x * w in the
 * engines. Like Stapu Champion, the canvas is `object-cover`, the same crop as
 * the video, so the mango hangs exactly above the player's head and the ring
 * of stillness sits at their real feet; both engines are told the visible
 * frame on metadata load and on every resize.
 *
 * `demo` asks for no camera and loads no pose model: a scripted performer
 * stands in front of a warm backdrop and everything after that (calibration,
 * countdown, round, finish) is the real code. Used by /dev/mango only.
 *
 * No clock is shown and nothing rewards speed. A framing problem is a pause,
 * never a penalty.
 */

import React, { useEffect, useRef, useState, type ComponentType } from 'react';
import {
  createMangoCalibrationEngine, type CheckItem, type MangoCalibrationEngine as CalibrationEngine,
} from '@/lib/mango-season/mango-calibration';
import { cancelAllSpeech, stopOrchard } from '@/lib/mango-season/mango-audio';
import type { MangoCalibration, MangoFrameCallback as FrameCallback } from '@/lib/mango-season/mango-types';
import type { GameResult } from '@/lib/game/use-game-store';
import { acquireWakeLock, releaseWakeLock } from '@/lib/game/wake-lock';
import { CalibrationOverlay } from '@/components/games/shared/calibration-overlay-iso';
import type { MangoOrchardProps, MangoScene } from '@/components/games/shared/mango-orchard';
import { MANGO_LAYER_ATTR, MangoChrome, MangoPlayHud } from '@/components/games/shared/mango-overlay';
import { initialMangoHud, type MangoHudState as HUDState } from '@/lib/mango-season/mango-hud';
import { visibleFrame, type VisibleFrame } from '@/lib/mango-season/mango-geometry';
import type { MangoCaption, MangoLevelScript } from '@/lib/mango-season/mango-round';
import { recordCleanRun } from '@/lib/mango-season/mango-lock';
import { LEAF_DEEP, MANGO_SAFFRON } from '@/lib/mango-season/mango-palette';
import { createPerformer } from '@/lib/mango-season/mango-test-body';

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
export interface MangoRawCore {
  cleanRun: 0 | 1;
  goldenLandings: number;
  mangoesPlanned: number;
  elapsedSec: number;
}

export interface MangoLayerCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (rawData: MangoRawCore) => void;
}

export interface MangoLayerEngine {
  startGame: (cal: MangoCalibration) => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

/** What a level hands the shared layer. */
export interface MangoLevelSpec {
  gameId: string;
  gameName: string;
  script: MangoLevelScript;
  createActivityEngine: (cb: MangoLayerCallbacks, opts: { debugPose?: boolean; debugJump?: boolean }) => MangoLayerEngine;
  /** The level's painted orchard, and its scene name. */
  Scene: ComponentType<MangoOrchardProps>;
  scene: MangoScene;
}

export interface MangoGameLayerProps extends GameLayerProps {
  spec: MangoLevelSpec;
}
const DEMO_W = 720;
const DEMO_H = 1280;
const FIRST_MESSAGE = 'Stand so your whole body is visible, arms relaxed';

/** Development only: a URL flag such as `?debugJump=1`. */
function devFlag(name: string): boolean {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get(name) === '1';
}

function captionFor(script: MangoLevelScript, hud: HUDState): MangoCaption | null {
  if (hud.beat === 'orchard') return script.introCaption;
  if (hud.beat === 'ending') return hud.allGolden ? script.endingCaptionAll : script.endingCaptionSome;
  return null;
}

export function MangoGameLayer({ spec, onComplete, demo = false }: MangoGameLayerProps) {
  const { gameId: GAME_ID, gameName: GAME_NAME, script: SCRIPT, Scene } = spec;
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => { onCompleteRef.current = onComplete; });
  const hudRef = useRef<HUDState>(initialMangoHud(SCRIPT.reps));
  const calibMessageRef = useRef(FIRST_MESSAGE);
  const phaseRef = useRef<Phase>('init');

  const [phase, setPhaseState] = useState<Phase>('init');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [calibUI, setCalibUI] = useState<CalibrationUIState>({
    message: 'Setting up camera…',
    checklist: [],
    progress: 0,
    showTimeout: false,
  });
  const [hud, setHud] = useState<HUDState>(() => initialMangoHud(SCRIPT.reps));
  const [poseLost, setPoseLost] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);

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

    const performer = demo ? createPerformer() : null;
    const demoStart = performance.now();

    const engines: { calib?: CalibrationEngine; activity?: MangoLayerEngine } = {};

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
          // Capped at 2: a landing needs frequent frames.
          if (fps < 12 && adaptiveSkip < 2) adaptiveSkip++;
          else if (fps > 20 && adaptiveSkip > 1) adaptiveSkip--;
        }
      }

      if (performer) {
        const p = phaseRef.current;
        frameCallback?.(performer.frame({
          phase: p === 'playing' || p === 'done' ? 'play' : 'calib',
          calibMessage: calibMessageRef.current,
          hud: hudRef.current,
          now: now - demoStart,
        }), ctx, canvas.width, canvas.height);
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

    function finishGame(rawData: MangoRawCore) {
      if (!alive) return;
      stopDetLoop();
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      stopOrchard();
      releaseWakeLock();
      if (rawData.cleanRun === 1 && !demo) recordCleanRun(GAME_ID);

      setPhase('done');
      onCompleteRef.current({
        rawScore: Math.round((rawData.goldenLandings / rawData.mangoesPlanned) * 100),
        duration: Math.round(rawData.elapsedSec),
        rawData: rawData as unknown as Record<string, unknown>,
      });
    }

    engines.calib = createMangoCalibrationEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onMessageUpdate: msg => {
        calibMessageRef.current = msg;
        if (alive) setCalibUI(p => ({ ...p, message: msg }));
      },
      onChecklistUpdate: items => { if (alive) setCalibUI(p => ({ ...p, checklist: items })); },
      onProgressUpdate: frac => { if (alive) setCalibUI(p => ({ ...p, progress: frac })); },
      onTimerUpdate: () => {},
      onTimeout: () => { if (alive) setCalibUI(p => ({ ...p, showTimeout: true })); },
      onLocked: () => { if (alive) setPhase('countdown'); },
      onComplete: calData => {
        if (!alive) return;
        setPhase('playing');
        acquireWakeLock();
        engines.activity!.startGame(calData);
      },
    });

    engines.activity = spec.createActivityEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onHUDUpdate: hudState => {
        hudRef.current = hudState;
        if (alive) setHud(hudState);
      },
      onPoseLost: lost => { if (alive) setPoseLost(lost); },
      onComplete: rawData => { if (alive) finishGame(rawData); },
    }, { debugPose: devFlag('debugPose'), debugJump: devFlag('debugJump') });

    async function init() {
      setPhase('loading');
      if (demo) {
        const canvas = canvasRef.current;
        if (canvas) { canvas.width = DEMO_W; canvas.height = DEMO_H; }
        pushVisibleFrame();
        setPhase('calib');
        setCalibUI({ message: FIRST_MESSAGE, checklist: [], progress: 0, showTimeout: false });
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
        setCalibUI({ message: FIRST_MESSAGE, checklist: [], progress: 0, showTimeout: false });
        engines.calib!.start();
      } catch (err) {
        console.error(`[MangoSeasonL${SCRIPT.level}] Init failed:`, err);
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
      stopOrchard();
      releaseWakeLock();
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const showCalibOverlay = phase === 'init' || phase === 'loading' || phase === 'calib';
  const showOrchard = phase === 'countdown' || phase === 'playing' || phase === 'done';
  const showHUD = phase === 'playing';

  return (
    <div
      ref={rootRef}
      {...{ [MANGO_LAYER_ATTR]: '' }}
      className="relative w-full bg-black overflow-hidden"
      style={{ height: '100dvh' }}
      data-mango-demo={demo ? (demoRunning ? 'running' : 'starting') : undefined}
      data-mango-stage={demo ? hud.stage : undefined}
      data-mango-beat={demo ? hud.beat ?? '' : undefined}
      data-mango-phase={demo ? phase : undefined}
    >
      <MangoChrome />

      {demo ? (
        <div
          className="absolute inset-0"
          style={{ background: 'radial-gradient(ellipse at 40% 30%, #6B5A48 0%, #3A3026 60%, #221C16 100%)' }}
        />
      ) : (
        <video ref={videoRef} autoPlay playsInline muted
          className="absolute inset-0 w-full h-full object-cover"
          style={{ transform: 'scaleX(-1)' }} />
      )}

      {showOrchard && (
        <Scene
          scene={spec.scene}
          caption={phase === 'playing' ? captionFor(SCRIPT, hud) : null}
          allGolden={hud.allGolden}
          ending={hud.stage === 'ending'}
          basket={hud.basket}
          snatchKey={hud.snatchKey}
          snatchFrom={hud.snatchFrom}
          goldenKey={hud.goldenKey}
          basketKey={hud.basketKey}
          held={hud.held}
          mango={hud.mango}
          total={hud.total}
          snatched={hud.snatched}
          stage={phase === 'playing' ? hud.stage : 'intro'}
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
        <MangoPlayHud hud={hud} poseLost={poseLost} levelNumber={SCRIPT.level} levelName={SCRIPT.levelName} speak={!demo} />
      )}

      {cameraError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-50 gap-5 px-6"
          style={{ background: LEAF_DEEP }}>
          <p className="text-red-300 text-[14px] text-center max-w-xs leading-relaxed">{cameraError}</p>
          <button type="button"
            onClick={() => { if (typeof window !== 'undefined') window.location.reload(); }}
            className="px-6 py-2.5 rounded-lg text-black font-bold text-[14px]"
            style={{ background: MANGO_SAFFRON }}>
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
