'use client';

/**
 * HampiGameLayer — the game layer every Boulders of Hampi level plays
 * through. A level hands it its id, name, script and engine factory; the
 * camera, the pose model, the camera check, the countdown, the painted river
 * bank and the finish are one piece of code for all three levels, so a fix
 * for a real camera reaches every level at once (the same shape as the Tea
 * Garden and Shikara layers).
 *
 * Phase machine: init → loading → calib → countdown → playing → done
 * Mirror convention: CSS scaleX(-1) on video and canvas; raw lm.x * w in the
 * engines. The canvas is `object-cover`, the same crop as the video, so the
 * glow of a lit rock sits exactly under the player's real foot; both engines
 * are told the visible frame on metadata load and on every resize. The
 * painted bank is fitted to the body the camera check measured, through the
 * same crop and mirror (`hampiScreenRig`).
 *
 * `demo` asks for no camera and loads no pose model: a scripted performer
 * stands in front of a plain backdrop and everything after that (the check,
 * the countdown, the round, the finish) is the real code. Used by /dev/hampi
 * only.
 *
 * No clock is shown and nothing rewards speed. A framing problem is a pause,
 * never a penalty.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  createHampiCalibrationEngine, MSG_NO_BODY, type CheckItem, type HampiCalibrationEngine as CalibrationEngine,
} from '@/lib/hampi/hampi-calibration';
import { cancelAllSpeech, stopRiver } from '@/lib/hampi/hampi-audio';
import type { HampiCalibration, HampiFrameCallback as FrameCallback } from '@/lib/hampi/hampi-types';
import type { GameResult } from '@/lib/game/use-game-store';
import { acquireWakeLock, releaseWakeLock } from '@/lib/game/wake-lock';
import { CalibrationOverlay } from '@/components/games/shared/calibration-overlay-iso';
import HampiScene from '@/components/games/shared/hampi-scene';
import { HAMPI_LAYER_ATTR, HampiChrome, HampiPlayHud } from '@/components/games/shared/hampi-overlay';
import { initialHampiHud, type HampiHudState as HUDState } from '@/lib/hampi/hampi-hud';
import { FULL_FRAME, visibleFrame, type VisibleFrame } from '@/lib/hampi/hampi-geometry';
import type { HampiCaption, HampiLevelScript } from '@/lib/hampi/hampi-round';
import { hampiScreenRig, rockScreenX } from '@/lib/hampi/hampi-rig';
import { recordHampiCleanRun } from '@/lib/hampi/hampi-lock';
import { GOLD, STONE_DEEP } from '@/lib/hampi/hampi-palette';
import { createPerformer } from '@/lib/hampi/hampi-test-body';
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
export interface HampiRawCore {
  cleanRun: 0 | 1;
  stillLandings: number;
  crossingsPlanned: number;
  elapsedSec: number;
}

export interface HampiLayerCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (rawData: HampiRawCore) => void;
}

export interface HampiLayerEngine {
  startGame: (cal: HampiCalibration) => void;
  stop: () => void;
  setVisibleFrame: (vf: VisibleFrame) => void;
}

/** What a level hands the shared layer. */
export interface HampiLevelSpec {
  gameId: string;
  gameName: string;
  script: HampiLevelScript;
  createActivityEngine: (cb: HampiLayerCallbacks, opts: { debugPose?: boolean }) => HampiLayerEngine;
}

export interface HampiGameLayerProps extends GameLayerProps {
  spec: HampiLevelSpec;
}

/** The demo's frame: portrait, or landscape for `?wide=1` (development only). */
const WIDE_DEMO = typeof window !== 'undefined' && process.env.NODE_ENV !== 'production'
  && new URLSearchParams(window.location.search).get('wide') === '1';
const DEMO_W = WIDE_DEMO ? 1280 : 720;
const DEMO_H = WIDE_DEMO ? 720 : 1280;
const DEMO_GEOM = WIDE_DEMO ? { aspect: 1280 / 720, LL: 0.3, SW: 0.115, HW: 0.08, TRv: 0.17, hipY: 0.5 } : {};

/** Development only: a URL flag such as `?debugPose=1`. */
function devFlag(name: string): boolean {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get(name) === '1';
}

function captionFor(script: HampiLevelScript, hud: HUDState): HampiCaption | null {
  if (hud.beat === 'river') return script.introCaption;
  if (hud.beat === 'ending') return hud.allClean ? script.endingCaptionAll : script.endingCaptionSome;
  return null;
}

export function HampiGameLayer({ spec, onComplete, demo = false }: HampiGameLayerProps) {
  const { gameId: GAME_ID, gameName: GAME_NAME, script: SCRIPT } = spec;
  const total = SCRIPT.perLeg * 2;
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /** Demo only: the stand-in figure, where the camera picture would be. */
  const figureRef = useRef<HTMLCanvasElement>(null);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => { onCompleteRef.current = onComplete; });
  const hudRef = useRef<HUDState>(initialHampiHud(total, SCRIPT.mode));
  const phaseRef = useRef<Phase>('init');

  const [phase, setPhaseState] = useState<Phase>('init');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [calibUI, setCalibUI] = useState<CalibrationUIState>({
    message: 'Setting up camera…',
    checklist: [],
    progress: 0,
    showTimeout: false,
  });
  const [hud, setHud] = useState<HUDState>(() => initialHampiHud(total, SCRIPT.mode));
  const [poseLost, setPoseLost] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);
  /** The body the camera check measured, and the picture's geometry, for fitting the river bank. */
  const [cal, setCal] = useState<HampiCalibration | null>(null);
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

    // Development only: `?demoFootDown=<n>` puts the free foot down in the hold of crossing n; `?demoWobble=<n>` never
    // goes still on crossing n; `?demoMiss=<n>` never steps on crossing n; `?demoHands=<n>` takes a hand off the hip in
    // the hold of crossing n; `?demoPace=<k>` slows the performer down k times (for screenshots); on a leap level
    // `?demoStep=<n>` steps across on crossing n instead of leaping.
    const q = typeof window !== 'undefined' && process.env.NODE_ENV !== 'production' ? new URLSearchParams(window.location.search) : null;
    const num = (k: string) => Number(q?.get(k) ?? '0');
    const pace = Math.max(1, Math.min(5, num('demoPace') || 1));
    const one = (k: string) => (num(k) > 0 ? [num(k)] : undefined);
    const performer = demo ? createPerformer({
      geom: DEMO_GEOM,
      reactMs: 500 * pace,
      stepMs: 650 * pace,
      shiftMs: 380 * pace,
      footDownAt: one('demoFootDown'),
      wobbleAt: one('demoWobble'),
      missAt: one('demoMiss'),
      handsAt: one('demoHands'),
      mode: SCRIPT.mode,
      stepAt: one('demoStep'),
    }) : null;
    const demoStart = performance.now();

    const engines: { calib?: CalibrationEngine; activity?: HampiLayerEngine } = {};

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
          // Capped at 2: a landing and its settling need frequent frames.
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

    function finishGame(rawData: HampiRawCore) {
      if (!alive) return;
      stopDetLoop();
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      stopRiver();
      releaseWakeLock();
      if (rawData.cleanRun === 1 && !demo) recordHampiCleanRun(GAME_ID);

      setPhase('done');
      onCompleteRef.current({
        rawScore: Math.round((rawData.stillLandings / Math.max(1, rawData.crossingsPlanned)) * 100),
        duration: Math.round(rawData.elapsedSec),
        rawData: rawData as unknown as Record<string, unknown>,
      });
    }

    engines.calib = createHampiCalibrationEngine({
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
    }, { countdownLine: SCRIPT.countdownLine, gapLL: SCRIPT.gapLL });

    engines.activity = spec.createActivityEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onHUDUpdate: hudState => {
        hudRef.current = hudState;
        if (alive) setHud(hudState);
      },
      onPoseLost: lost => { if (alive) setPoseLost(lost); },
      onComplete: rawData => { if (alive) finishGame(rawData); },
    }, { debugPose: devFlag('debugPose') });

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
        console.error(`[BouldersHampiL${SCRIPT.level}] Init failed:`, err);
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
      stopRiver();
      releaseWakeLock();
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The river bank, fitted to the measured body on this screen.
  const rig = useMemo(() => {
    if (!cal || !frameGeom.bw || !frameGeom.bh || !frameGeom.fw || !frameGeom.fh) return null;
    try {
      return hampiScreenRig(cal, frameGeom.fw, frameGeom.fh, frameGeom.vf, frameGeom.bw, frameGeom.bh);
    } catch {
      return null;
    }
  }, [cal, frameGeom]);

  // Where the two rocks are on the screen: from the engine once the first is placed, else the provisional pair.
  const rocks = useMemo(() => {
    if (!rig || !frameGeom.bw) return null;
    if (hud.rockAX !== null && hud.rockBX !== null) {
      return { a: rockScreenX(hud.rockAX, frameGeom.vf, frameGeom.bw), b: rockScreenX(hud.rockBX, frameGeom.vf, frameGeom.bw) };
    }
    const half = (SCRIPT.gapLL / 2) * rig.LL;
    return { a: rig.cx - half * rig.leftOnScreen, b: rig.cx + half * rig.leftOnScreen };
  }, [rig, frameGeom, hud.rockAX, hud.rockBX, SCRIPT.gapLL]);

  const showCalibOverlay = phase === 'init' || phase === 'loading' || phase === 'calib';
  const showBank = phase === 'countdown' || phase === 'playing' || phase === 'done';
  const showHUD = phase === 'playing';
  const playing = phase === 'playing';

  return (
    <div
      ref={rootRef}
      {...{ [HAMPI_LAYER_ATTR]: '' }}
      className="relative w-full bg-black overflow-hidden"
      style={{ height: '100dvh' }}
      data-hampi-demo={demo ? (demoRunning ? 'running' : 'starting') : undefined}
      data-hampi-stage={demo ? hud.stage : undefined}
      data-hampi-n={demo ? hud.n : undefined}
      data-hampi-beat={demo ? hud.beat ?? '' : undefined}
      data-hampi-phase={demo ? phase : undefined}
      data-hampi-gold={demo ? hud.gold : undefined}
      data-hampi-slides={demo ? hud.slides : undefined}
      data-hampi-steady={demo ? (hud.steady ? '1' : '0') : undefined}
    >
      <HampiChrome />

      {demo ? (
        <canvas ref={figureRef} width={DEMO_W} height={DEMO_H}
          className="absolute inset-0 w-full h-full object-cover"
          style={{ transform: 'scaleX(-1)', background: '#5A5660' }} />
      ) : (
        <video ref={videoRef} autoPlay playsInline muted
          className="absolute inset-0 w-full h-full object-cover"
          style={{ transform: 'scaleX(-1)' }} />
      )}

      {showBank && (
        <HampiScene
          look={SCRIPT.look}
          rig={rig}
          gapLL={SCRIPT.gapLL}
          rocks={rocks}
          rockA={playing ? hud.rockA : 'idle'}
          rockB={playing ? hud.rockB : 'idle'}
          progress={hud.total > 0 ? hud.gold / hud.total : 0}
          slideKey={hud.slideKey}
          goldKey={hud.goldKey}
          caption={playing ? captionFor(SCRIPT, hud) : null}
          ending={hud.stage === 'ending'}
          allClean={hud.allClean}
          held={hud.held}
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
          timeoutMessage="Calibration timed out. Stand about three metres back with your whole body and feet in view, room to step either side, feet under your hips and hands on your hips."
          onRetry={() => { if (typeof window !== 'undefined') window.location.reload(); }}
        />
      )}

      {showHUD && (
        <HampiPlayHud hud={hud} poseLost={poseLost} levelNumber={SCRIPT.level} levelName={SCRIPT.levelName} speak={!demo} />
      )}

      {cameraError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-50 gap-5 px-6"
          style={{ background: STONE_DEEP }}>
          <p className="text-red-200 text-[14px] text-center max-w-xs leading-relaxed">{cameraError}</p>
          <button type="button"
            onClick={() => { if (typeof window !== 'undefined') window.location.reload(); }}
            className="px-6 py-2.5 rounded-lg text-black font-bold text-[14px]"
            style={{ background: GOLD }}>
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
