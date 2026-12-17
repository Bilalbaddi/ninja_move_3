'use client';

/**
 * GameLayer — Kathak Chakkar · Level 3 (Stage Night).
 *
 * Phase machine: init → loading → calib → countdown → playing → done
 * Mirror convention: CSS scaleX(-1) on the video and the canvas; raw lm.x * w
 * in the engine. Unlike most layers the canvas is `object-cover`, the same
 * crop as the video, so the floor circle and the ankle bells sit on the
 * player's real feet; the visible part of the frame is passed to both engines.
 * The scenery is the stage at night; the HUD stage `change` marks the moment
 * between the turning point and the start of the turn back.
 *
 * `demo` asks for no camera and loads no pose model: a scripted performer
 * stands in front of a warm backdrop and everything after that (calibration,
 * countdown, round, finish) is the real code. Used by /dev/kathak only.
 */

import React, { useEffect, useRef, useState } from 'react';
import { COUNTDOWN_LINE_L3, createCalibrationEngine, type CalibrationEngine } from '@/games/kathak-chakkar-l3/calibration';
import { createActivityEngine, type ActivityEngine } from '@/games/kathak-chakkar-l3/activity';
import { cancelAllSpeech, stopTablaRhythm } from '@/games/kathak-chakkar-l3/audio';
import type { RawGameData, FrameCallback, HUDState } from '@/games/kathak-chakkar-l3/types';
import { kathakChakkarL3Config } from '@/config/games/kathak-chakkar-l3.config';
import type { GameResult } from '@/lib/game/use-game-store';
import { pickMessage } from '@/lib/game/game-message';
import { acquireWakeLock, releaseWakeLock } from '@/lib/game/wake-lock';
import { visibleFrame } from '@/lib/kathak/kathak-geometry';
import { initialKathakHud, kathakHudProps, kathakMessageCandidates } from '@/lib/kathak/kathak-hud';
import { KATHAK } from '@/lib/kathak/kathak-palette';
import { createPerformer } from '@/lib/kathak/kathak-test-body';
import { CalibrationOverlay, type CalibrationCheckItem } from '@/components/games/shared/calibration-overlay-iso';
import ActivityHud from '@/components/games/shared/activity-hud';
import { GameMessageSlot } from '@/components/games/shared/game-message-slot';
import KathakStage from '@/components/games/shared/kathak-stage';
import { HUD_BELOW_MESSAGE_PX, HUD_ROW2_TOP_CSS, HUD_SCORE_RIGHT_CSS } from '@/lib/game/hud-regions';

type Phase = 'init' | 'loading' | 'calib' | 'countdown' | 'playing' | 'done';

interface CalibrationUIState {
  message: string;
  checklist: CalibrationCheckItem[];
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

const GAME_NAME = 'Kathak Chakkar · Level 3';
const DEMO_W = 720;
const DEMO_H = 1280;
const FIRST_MESSAGE = 'Stand facing the camera with your arms relaxed';

export function GameLayer({ onComplete, demo = false }: GameLayerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => { onCompleteRef.current = onComplete; });
  const hudRef = useRef<HUDState>(initialKathakHud(6));

  const [phase, setPhase] = useState<Phase>('init');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [calibUI, setCalibUI] = useState<CalibrationUIState>({
    message: FIRST_MESSAGE,
    checklist: [],
    progress: 0,
    showTimeout: false,
  });
  const [hud, setHud] = useState<HUDState>(() => initialKathakHud(6));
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

    // Demo: the scripted performer reads the latest HUD state.
    const performer = demo ? createPerformer({ turnDeg: 360, thenBack: true }) : null;
    let demoKey = '';
    let demoSince = 0;

    const engines: { calib?: CalibrationEngine; activity?: ActivityEngine } = {};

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

    function demoFrame(): ReturnType<NonNullable<typeof performer>['frame']> {
      const h = hudRef.current;
      const now = performance.now();
      const key = `${h.stage}:${h.turn}`;
      if (key !== demoKey) {
        demoKey = key;
        demoSince = now;
      }
      return performer ? performer.frame(h, now - demoSince) : null;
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
          if (fps < 12 && adaptiveSkip < 2) adaptiveSkip++;
          else if (fps > 20 && adaptiveSkip > 1) adaptiveSkip--;
        }
      }

      if (demo) {
        frameCallback?.(demoFrame(), ctx, canvas.width, canvas.height);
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

    function finishGame(rawData: RawGameData) {
      if (!alive) return;
      stopDetLoop();
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      stopTablaRhythm();
      releaseWakeLock();
      // No level follows Stage Night, so this level writes no clean-run record.

      setPhase('done');
      onCompleteRef.current({
        rawScore: Math.round((rawData.steadyFinishes / rawData.turnsPlanned) * 100),
        duration: Math.round(rawData.elapsedSec),
        rawData: rawData as unknown as Record<string, unknown>,
      });
    }

    engines.calib = createCalibrationEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onMessageUpdate: msg => { if (alive) setCalibUI(p => ({ ...p, message: msg })); },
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
    }, { countdownLine: COUNTDOWN_LINE_L3 });

    engines.activity = createActivityEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onHUDUpdate: hudState => {
        hudRef.current = hudState;
        if (alive) setHud(hudState);
      },
      onPoseLost: () => {},
      onComplete: rawData => { if (alive) finishGame(rawData); },
    });

    async function init() {
      setPhase('loading');
      if (demo) {
        const canvas = canvasRef.current;
        if (canvas) { canvas.width = DEMO_W; canvas.height = DEMO_H; }
        pushVisibleFrame();
        setPhase('calib');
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
        pushVisibleFrame();
        if (!alive) return;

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
        console.error('[KathakChakkarL3] Init failed:', err);
        if (alive) setCameraError('Camera access denied or unavailable. Please allow camera access and try again.');
      }
    }

    const onResize = () => pushVisibleFrame();
    window.addEventListener('resize', onResize);

    init();
    return () => {
      alive = false;
      window.removeEventListener('resize', onResize);
      engines.calib?.stop();
      engines.activity?.stop();
      stopDetLoop();
      cancelAllSpeech();
      stopTablaRhythm();
      releaseWakeLock();
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const showCalibOverlay = phase === 'init' || phase === 'loading' || phase === 'calib';
  const showStage = phase === 'countdown' || phase === 'playing' || phase === 'done';
  const showHUD = phase === 'playing';
  const hudProps = kathakHudProps(hud);
  const message = showHUD ? pickMessage(kathakMessageCandidates(hud)) : null;

  return (
    <div
      ref={rootRef}
      className="relative w-full bg-black overflow-hidden"
      style={{ height: '100dvh' }}
      data-kathak-demo={demo ? (demoRunning ? 'running' : 'starting') : undefined}
      data-kathak-stage={demo ? hud.stage : undefined}
      data-kathak-beat={demo ? hud.beat ?? '' : undefined}
    >
      {demo ? (
        <div
          className="absolute inset-0"
          style={{ background: `radial-gradient(ellipse at 30% 25%, ${KATHAK.maroon} 0%, ${KATHAK.indigo} 75%)` }}
        />
      ) : (
        <video ref={videoRef} autoPlay playsInline muted
          className="absolute inset-0 w-full h-full object-cover"
          style={{ transform: 'scaleX(-1)' }} />
      )}

      {showStage && (
        <KathakStage
          scene="stage"
          lampsLit={hud.lampsLit}
          caption={hud.caption}
          reactionKey={hud.reactionKey}
          applauseKey={hud.applauseKey}
          showerKey={hud.showerKey}
          tablaPlaying={hud.tablaPlaying}
          dizzy={hud.dizzy}
          beat={hud.beat}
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
        <ActivityHud
          remainMs={null}
          durationMs={kathakChakkarL3Config.durationSeconds * 1000}
          phase={hudProps.phase}
          score={null}
          tally={hudProps.tally}
          chips={hudProps.chips}
          paused={false}
          scoreRightCss={HUD_SCORE_RIGHT_CSS}
          row2TopCss={HUD_ROW2_TOP_CSS}
          belowMessageTopCss={`calc(${HUD_BELOW_MESSAGE_PX}px + env(safe-area-inset-top, 0px))`}
        />
      )}

      {showHUD && <GameMessageSlot message={message} speak={false} />}

      {cameraError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0A0E17] z-50 gap-5 px-6">
          <p className="text-red-400 text-[14px] text-center max-w-xs leading-relaxed">{cameraError}</p>
          <button type="button"
            onClick={() => { if (typeof window !== 'undefined') window.location.reload(); }}
            className="px-6 py-2.5 rounded-lg bg-accent-teal text-[#0A0E17] font-bold text-[14px]">
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
