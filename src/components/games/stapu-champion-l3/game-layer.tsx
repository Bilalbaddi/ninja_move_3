'use client';

/**
 * GameLayer — Stapu Champion · Level 3 (The Final).
 *
 * Phase machine: init → loading → calib → countdown → playing → done
 * Mirror convention: CSS scaleX(-1) on video and canvas; raw lm.x * w in the
 * engines. Unlike the other layers the canvas is `object-cover`, the same crop
 * as the video, so the chalk boxes sit at the player's real feet; both engines
 * are told the visible frame on metadata load and on every resize.
 *
 * No clock is shown and nothing rewards speed: a one-leg hop and a still
 * landing, with a chair within reach. A framing problem is a pause, never a
 * penalty. This level is reached through the lock (`StapuLevelGate`), which
 * opens only after a clean Level 2 on this device.
 */

import React, { useEffect, useRef, useState } from 'react';
import { createCalibrationEngine, type CalibrationEngine } from '@/games/stapu-champion-l3/calibration';
import { createActivityEngine, type ActivityEngine } from '@/games/stapu-champion-l3/activity';
import { cancelAllSpeech } from '@/games/stapu-champion-l3/audio';
import type { RawGameData, FrameCallback, HUDState, CheckItem } from '@/games/stapu-champion-l3/types';
import type { GameResult } from '@/lib/game/use-game-store';
import { CalibrationOverlay } from '@/components/games/shared/calibration-overlay-iso';
import StapuLane from '@/components/games/shared/stapu-lane';
import { StapuChrome, StapuPlayHud } from '@/components/games/shared/stapu-overlay';
import { StapuFinalBoard } from '@/components/games/shared/stapu-final-board';
import { initialStapuHud } from '@/lib/stapu/stapu-hud';
import { visibleFrame } from '@/lib/stapu/stapu-geometry';
import { STAPU_DUSK_INDIGO, STAPU_MARIGOLD } from '@/lib/stapu/stapu-palette';

type Phase = 'init' | 'loading' | 'calib' | 'countdown' | 'playing' | 'done';

interface CalibrationUIState {
  message: string;
  checklist: CheckItem[];
  progress: number;
  timerText: string;
  showTimeout: boolean;
}

export interface GameLayerProps {
  age: number;
  gender: string;
  onComplete: (result: GameResult) => void;
  /** A scripted run (the preview page). Nothing is read or written either way. */
  demo?: boolean;
}

const GAME_NAME = 'Stapu Champion · Level 3';
const LEVEL_NAME = 'The Final';
const TOTAL_LANDINGS = 20;
const CHAMPION_LANDINGS = 20;
const FIRST_MESSAGE = 'Stand so your whole body is visible, hands on your hips';
export const SWITCH_TITLE_L3 = 'Now hop on your left leg';
export const SWITCH_SUBTITLE_L3 = 'Move your chair to your other side';

/** Development only: `?debugPose=1` draws the full pose skeleton during play. */
function debugPoseRequested(): boolean {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('debugPose') === '1';
}

export function initialL3Hud(): HUDState {
  return {
    ...initialStapuHud(TOTAL_LANDINGS),
    switchGemsTotal: TOTAL_LANDINGS / 2,
    cleanLandings: 0, bigCheerKey: 0, resting: false, restSecs: 0, storyKey: 0, holding: false,
  };
}

export function GameLayer({ onComplete }: GameLayerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => { onCompleteRef.current = onComplete; });

  const [phase, setPhase] = useState<Phase>('init');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [calibUI, setCalibUI] = useState<CalibrationUIState>({
    message: 'Setting up camera…',
    checklist: [],
    progress: 0,
    timerText: '',
    showTimeout: false,
  });
  const [hud, setHud] = useState<HUDState>(initialL3Hud);
  const [poseLost, setPoseLost] = useState(false);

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

    const engines: { calib?: CalibrationEngine; activity?: ActivityEngine } = {};

    function pushVisibleFrame() {
      const video = videoRef.current;
      const root = rootRef.current;
      if (!video || !root || !video.videoWidth || !video.videoHeight) return;
      const vf = visibleFrame(video.videoWidth, video.videoHeight, root.clientWidth, root.clientHeight);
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
          // Capped at 2: the 80 ms landing and extra-hop windows need frequent frames.
          if (fps < 12 && adaptiveSkip < 2) adaptiveSkip++;
          else if (fps > 20 && adaptiveSkip > 1) adaptiveSkip--;
        }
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

      setPhase('done');
      onCompleteRef.current({
        rawScore: Math.round((rawData.cleanLandings / TOTAL_LANDINGS) * 100),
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
      onTimerUpdate: text => { if (alive) setCalibUI(p => ({ ...p, timerText: text })); },
      onTimeout: () => { if (alive) setCalibUI(p => ({ ...p, showTimeout: true })); },
      onLocked: () => { if (alive) setPhase('countdown'); },
      onComplete: (calData) => {
        if (!alive) return;
        setPhase('playing');
        engines.activity!.startGame(calData);
      },
    });

    engines.activity = createActivityEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onHUDUpdate: hudState => { if (alive) setHud(hudState); },
      onPoseLost: lost => { if (alive) setPoseLost(lost); },
      onComplete: rawData => { if (alive) finishGame(rawData); },
    }, { debugPose: debugPoseRequested() });

    window.addEventListener('resize', pushVisibleFrame);

    async function init() {
      setPhase('loading');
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
        setCalibUI({
          message: FIRST_MESSAGE,
          checklist: [],
          progress: 0,
          timerText: '',
          showTimeout: false,
        });
        engines.calib!.start();
      } catch (err) {
        console.error('[StapuChampionL3] Init failed:', err);
        if (alive) setCameraError('Camera access denied or unavailable. Please allow camera access and try again.');
      }
    }

    init();
    return () => {
      alive = false;
      window.removeEventListener('resize', pushVisibleFrame);
      engines.calib?.stop();
      engines.activity?.stop();
      stopDetLoop();
      cancelAllSpeech();
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const showCalibOverlay = phase === 'init' || phase === 'loading' || phase === 'calib';
  const showLane = phase === 'countdown' || phase === 'playing' || phase === 'done';
  const showHUD = phase === 'playing';

  return (
    <div ref={rootRef} data-stapu-layer="" data-stapu-final="" className="relative w-full bg-black overflow-hidden" style={{ height: '100dvh' }}>
      <StapuChrome />

      <video ref={videoRef} autoPlay playsInline muted
        className="absolute inset-0 w-full h-full object-cover"
        style={{ transform: 'scaleX(-1)' }} />

      {showLane && (
        <StapuLane
          scene="dusk"
          cheerKey={hud.cheerKey}
          slipKey={hud.slipKey}
          held={hud.held}
          bigCheerKey={hud.bigCheerKey}
          storyKey={hud.storyKey}
          storyLeg={hud.leg}
          holding={hud.holding}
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
        <StapuPlayHud
          hud={hud}
          poseLost={poseLost}
          levelNumber={3}
          levelName={LEVEL_NAME}
          perLeg={0}
          champion={CHAMPION_LANDINGS}
          tally={{ value: hud.cleanLandings, label: 'landings' }}
          switchTitle={SWITCH_TITLE_L3}
          switchSubtitle={SWITCH_SUBTITLE_L3}
          restSecs={hud.resting ? hud.restSecs : null}
          board={(
            <StapuFinalBoard
              outcomes={[hud.outcomesLeg1, hud.outcomesLeg2]}
              perLeg={TOTAL_LANDINGS / 2}
              leg={hud.leg}
              legs={['right', 'left']}
              active={hud.stage === 'playing'}
              you={hud.cleanLandings}
              champion={CHAMPION_LANDINGS}
            />
          )}
        />
      )}

      {cameraError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-50 gap-5 px-6"
          style={{ background: STAPU_DUSK_INDIGO }}>
          <p className="text-red-400 text-[14px] text-center max-w-xs leading-relaxed">{cameraError}</p>
          <button type="button"
            onClick={() => { if (typeof window !== 'undefined') window.location.reload(); }}
            className="px-6 py-2.5 rounded-lg text-black font-bold text-[14px]"
            style={{ background: STAPU_MARIGOLD }}>
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
