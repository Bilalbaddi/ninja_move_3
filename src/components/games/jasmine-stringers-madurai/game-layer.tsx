'use client';

/**
 * GameLayer — The Jasmine Stringers of Madurai (NG38 — Finger Bloom).
 *
 * Phase machine: init → loading → calib → playing → done
 * Mirror convention: CSS scaleX(-1) on canvas; raw lm.x * w in game engine.
 *
 * Unlike every other game in this repo, this uses MediaPipe's HandLandmarker
 * (21 landmarks/hand), not PoseLandmarker — see the build prompt §0 ground
 * rule 1. numHands: 2, since one or both hands may be in view.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Flower2 } from 'lucide-react';
import { createCalibrationEngine, type CalibrationEngine } from '@/games/jasmine-stringers-madurai/calibration';
import { createActivityEngine, type ActivityEngine } from '@/games/jasmine-stringers-madurai/activity';
import { cancelAllSpeech } from '@/games/jasmine-stringers-madurai/audio';
import type {
  RawGameData, HandFrameCallback, CalibrationUIState, HUDState,
} from '@/games/jasmine-stringers-madurai/types';
import type { GameResult } from '@/lib/game/use-game-store';
import { CalibrationOverlay } from '@/components/games/calibration-overlay';

type Phase = 'init' | 'loading' | 'calib' | 'playing' | 'done';

export interface GameLayerProps {
  age: number;
  gender: string;
  onComplete: (result: GameResult) => void;
}

const GAME_NAME = 'The Jasmine Stringers of Madurai';

export function GameLayer({ onComplete }: GameLayerProps) {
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
  const [hud, setHud] = useState<HUDState>({
    timerText: '30s', catchesText: '0/20', streakText: '0', malaiText: '0/4', rushActive: false,
  });
  const [handsLost, setHandsLost] = useState(false);

  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let handLandmarker: any = null;
    let stream: MediaStream | null = null;
    let animFrameId: number | null = null;
    let detecting = false;
    let frameCallback: HandFrameCallback | null = null;
    let lastDetectionTime = 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let lastHands: any = null;
    let fpsBuffer: number[] = [];
    let adaptiveSkip = 1;
    let frameCount = 0;

    const engines: { calib?: CalibrationEngine; activity?: ActivityEngine } = {};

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
          if (fps < 12 && adaptiveSkip < 3) adaptiveSkip++;
          else if (fps > 20 && adaptiveSkip > 1) adaptiveSkip--;
        }
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (!handLandmarker || !video || video.readyState < 2) {
        frameCallback?.(null, ctx, canvas.width, canvas.height);
        lastDetectionTime = now;
        return;
      }

      try {
        const result = handLandmarker.detectForVideo(video, now);
        let fresh = false;
        if (result?.landmarks?.length > 0) { lastHands = result.landmarks; fresh = true; }
        frameCallback?.(fresh ? lastHands : null, ctx, canvas.width, canvas.height);
      } catch {
        frameCallback?.(null, ctx, canvas.width, canvas.height);
      }
      lastDetectionTime = now;
    }

    function startDetLoop(cb: HandFrameCallback) {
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
      cancelAllSpeech();
      // rawScore: simple percentage of the pre-conditioned ceiling for the store.
      // Real Ten Worlds pipeline is computed in ReportView via computeJasmineStringersMaduraiScore.
      const totalPoints = rawData.baseScore + rawData.bonusScore;
      const rawScore = Math.round(Math.min(100, Math.max(0, (totalPoints / 233) * 100)));
      setPhase('done');
      onCompleteRef.current({
        rawScore,
        duration: 30,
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
      onPoseLost: lost => { if (alive) setHandsLost(lost); },
      onComplete: rawData => { if (alive) finishGame(rawData); },
    });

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

        setCalibUI(p => ({ ...p, message: 'Loading hand model…' }));
        const { HandLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
        if (!alive) return;

        const resolver = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
        );
        if (!alive) return;

        handLandmarker = await HandLandmarker.createFromOptions(resolver, {
          baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO', numHands: 2,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        if (!alive) return;
        setPhase('calib');
        setCalibUI({
          message: 'Hold one or both hands up, clearly lit and in frame',
          checklist: [],
          progress: 0,
          timerText: '',
          showTimeout: false,
        });
        engines.calib!.start();
      } catch (err) {
        console.error('[JasmineStringersMadurai] Init failed:', err);
        if (alive) setCameraError('Camera access denied or unavailable. Please allow camera access and try again.');
      }
    }

    init();
    return () => {
      alive = false;
      stopDetLoop();
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const showCalibOverlay = phase === 'init' || phase === 'loading' || phase === 'calib';
  const showHUD = phase === 'playing';

  return (
    <div className="relative w-full bg-black overflow-hidden" style={{ height: '100dvh' }}>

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

      <video ref={videoRef} autoPlay playsInline muted
        className="absolute inset-0 w-full h-full object-cover"
        style={{ transform: 'scaleX(-1)' }} />
      <canvas ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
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
        <>
          {/* Timer — top centre */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 pointer-events-none">
            <p className="text-white font-bold text-[20px] tabular-nums drop-shadow-lg">{hud.timerText}</p>
          </div>

          {/* Streak — top left */}
          <div className="absolute top-4 left-4 pointer-events-none">
            <p className="text-[#00E5CC] text-[13px] font-bold drop-shadow">Streak {hud.streakText}</p>
          </div>

          {/* Malai tally — top right */}
          <div className="absolute top-3 right-4 text-right pointer-events-none">
            <div className="flex items-center gap-2 bg-black/50 backdrop-blur-sm rounded-lg px-2.5 py-1.5">
              <Flower2 size={14} className="text-[#F2C879]" />
              <span className="text-[#F2C879] font-bold text-[14px] tabular-nums">{hud.malaiText}</span>
            </div>
          </div>

          {/* Thousand-Petal Rush banner */}
          {hud.rushActive && (
            <div className="absolute top-16 left-1/2 -translate-x-1/2 pointer-events-none">
              <p className="text-white text-[13px] font-black uppercase tracking-widest drop-shadow-lg animate-pulse">
                Thousand-Petal Rush
              </p>
            </div>
          )}
        </>
      )}

      {handsLost && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-red-600/90 backdrop-blur-sm text-white text-[14px] font-bold px-4 py-2 rounded-lg shadow-lg pointer-events-none">
          Show your hand to the camera!
        </div>
      )}
    </div>
  );
}
