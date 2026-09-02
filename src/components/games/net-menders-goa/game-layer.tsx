'use client';

/**
 * GameLayer — The Net Menders of Goa (Volume 3, Game 3 — Side-Lying
 * Forearm-Propped Hip Lift).
 *
 * Phase machine: init → loading → side-select → calib → playing → done
 * Mirror convention: CSS scaleX(-1) on canvas; raw lm.x * w in game engine.
 *
 * The side-select phase is this game's resolution to build prompt §4.6: since
 * this repo has no persistence layer to alternate sides session-to-session,
 * the player picks which side they're lying on via a simple two-option
 * prompt before calibration starts. That choice only labels `sideTested` for
 * the report — which hip is actually tracked as the "top hip" is determined
 * independently inside calibration.ts from real landmark position (§4.1).
 */

import React, { useEffect, useRef, useState } from 'react';
import { Waves } from 'lucide-react';
import { createCalibrationEngine, type CalibrationEngine } from '@/games/net-menders-goa/calibration';
import { createActivityEngine, type ActivityEngine } from '@/games/net-menders-goa/activity';
import { cancelAllSpeech } from '@/games/net-menders-goa/audio';
import type {
  RawGameData, FrameCallback, CalibrationUIState, HUDState, BodySide,
} from '@/games/net-menders-goa/types';
import type { GameResult } from '@/lib/game/use-game-store';
import { CalibrationOverlay } from '@/components/games/calibration-overlay';

type Phase = 'init' | 'loading' | 'side-select' | 'calib' | 'playing' | 'done';

export interface GameLayerProps {
  age: number;
  gender: string;
  onComplete: (result: GameResult) => void;
}

const GAME_NAME = 'The Net Menders of Goa';

function SideSelectOverlay({ onChoose }: { onChoose: (side: BodySide) => void }) {
  return (
    <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm px-6 gap-6">
      <Waves size={28} className="text-[#00E5CC]" />
      <p className="text-white text-[15px] font-bold text-center">Which side are you lying on?</p>
      <p className="text-slate-400 text-[12px] text-center max-w-xs leading-relaxed">
        Lie down on the floor, propped on your forearm, before choosing — your top hip (facing up) is the one that will lift.
      </p>
      <div className="flex gap-4">
        <button
          type="button"
          onClick={() => onChoose('left')}
          className="px-8 py-3 rounded-lg bg-white/10 border border-white/20 text-white font-bold text-[14px] active:scale-95 transition"
        >
          Left side
        </button>
        <button
          type="button"
          onClick={() => onChoose('right')}
          className="px-8 py-3 rounded-lg bg-white/10 border border-white/20 text-white font-bold text-[14px] active:scale-95 transition"
        >
          Right side
        </button>
      </div>
    </div>
  );
}

export function GameLayer({ onComplete }: GameLayerProps) {
  const videoRef  = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => { onCompleteRef.current = onComplete; });

  const [phase, setPhase]             = useState<Phase>('init');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [calibUI, setCalibUI]         = useState<CalibrationUIState>({
    message:     'Setting up camera…',
    checklist:   [],
    progress:    0,
    timerText:   '',
    showTimeout: false,
  });
  const [hud, setHud] = useState<HUDState>({
    timerText: '30s', liftsText: '0/12', streakText: '0', seaGlassText: '0/2', eveningTideActive: false,
  });
  const [poseLost, setPoseLost] = useState(false);
  const chosenSideRef = useRef<BodySide>('left');
  const calibEngineRef = useRef<CalibrationEngine | null>(null);

  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let poseLandmarker: any        = null;
    let stream: MediaStream | null = null;
    let animFrameId: number | null = null;
    let detecting                  = false;
    let frameCallback: FrameCallback | null = null;
    let lastDetectionTime          = 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let lastLandmarks: any         = null;
    let fpsBuffer: number[]        = [];
    let adaptiveSkip               = 1;
    let frameCount                 = 0;

    const engines: { calib?: CalibrationEngine; activity?: ActivityEngine } = {};

    function detectFrame() {
      if (!detecting) return;
      const video  = videoRef.current;
      const canvas = canvasRef.current;
      animFrameId  = requestAnimationFrame(detectFrame);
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
      cancelAllSpeech();
      // rawScore: simple percentage of the pre-conditioned ceiling for the store.
      // Real Ten Worlds pipeline is computed in ReportView via computeNetMendersScore.
      const totalPoints = rawData.baseScore + rawData.bonusScore;
      const rawScore = Math.round(Math.min(100, Math.max(0, (totalPoints / 190) * 100)));
      setPhase('done');
      onCompleteRef.current({
        rawScore,
        duration: 30,
        rawData: rawData as unknown as Record<string, unknown>,
      });
    }

    engines.calib = createCalibrationEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop:  stopDetLoop,
      onMessageUpdate:   msg   => { if (alive) setCalibUI(p => ({ ...p, message: msg })); },
      onChecklistUpdate: items => { if (alive) setCalibUI(p => ({ ...p, checklist: items })); },
      onProgressUpdate:  frac  => { if (alive) setCalibUI(p => ({ ...p, progress: frac })); },
      onTimerUpdate:     text  => { if (alive) setCalibUI(p => ({ ...p, timerText: text })); },
      onTimeout:         ()    => { if (alive) setCalibUI(p => ({ ...p, showTimeout: true })); },
      onComplete: (calData) => {
        if (!alive) return;
        setPhase('playing');
        engines.activity!.startGame(calData, chosenSideRef.current);
      },
    });
    calibEngineRef.current = engines.calib;

    engines.activity = createActivityEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop:  stopDetLoop,
      onHUDUpdate: hudState => { if (alive) setHud(hudState); },
      onPoseLost:  lost     => { if (alive) setPoseLost(lost); },
      onComplete:  rawData  => { if (alive) finishGame(rawData); },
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
          minPosePresenceConfidence:  0.5,
          minTrackingConfidence:      0.5,
        });

        if (!alive) return;
        setPhase('side-select');
      } catch (err) {
        console.error('[NetMendersGoa] Init failed:', err);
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

  function handleSideChosen(side: BodySide) {
    chosenSideRef.current = side;
    setPhase('calib');
    setCalibUI({
      message:     'Lie on your side, propped on your forearm, front of your body facing the camera',
      checklist:   [],
      progress:    0,
      timerText:   '',
      showTimeout: false,
    });
    calibEngineRef.current?.start();
  }

  const showCalibOverlay = phase === 'init' || phase === 'loading' || phase === 'calib';
  const showSideSelect   = phase === 'side-select';
  const showHUD          = phase === 'playing';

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

      {showSideSelect && !cameraError && (
        <SideSelectOverlay onChoose={handleSideChosen} />
      )}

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

          {/* Sea glass — top right */}
          <div className="absolute top-3 right-4 text-right pointer-events-none">
            <div className="flex items-center gap-2 bg-black/50 backdrop-blur-sm rounded-lg px-2.5 py-1.5">
              <Waves size={14} className="text-[#7FE0C9]" />
              <span className="text-[#7FE0C9] font-bold text-[14px] tabular-nums">{hud.seaGlassText}</span>
            </div>
          </div>

          {/* Evening Tide banner */}
          {hud.eveningTideActive && (
            <div className="absolute top-16 left-1/2 -translate-x-1/2 pointer-events-none">
              <p className="text-[#2FA6C7] text-[13px] font-black uppercase tracking-widest drop-shadow-lg animate-pulse">
                The Evening Tide
              </p>
            </div>
          )}
        </>
      )}

      {poseLost && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-red-600/90 backdrop-blur-sm text-white text-[14px] font-bold px-4 py-2 rounded-lg shadow-lg pointer-events-none">
          Get back in frame!
        </div>
      )}
    </div>
  );
}
