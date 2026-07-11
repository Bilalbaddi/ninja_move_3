'use client';

/**
 * GameLayer — KS5-L4 Wave Sweep (Compass).
 *
 * Phase machine: init → loading → calib → playing → done
 * Mirror convention: CSS scaleX(-1) on canvas; raw lm.x * w in game engine.
 * 4 waves × 5 zones — top→bottom, left→right, bottom→top, right→left, each its own axis.
 * 3-second countdown before first wave.
 */

import React, { useEffect, useRef, useState } from 'react';
import { createCalibrationEngine, type CalibrationEngine } from '@/games/wave-sweep-l4/calibration';
import { createActivityEngine, type ActivityEngine } from '@/games/wave-sweep-l4/activity';
import { cancelAllSpeech } from '@/games/wave-sweep-l4/audio';
import type {
  RawGameData, FrameCallback, CalibrationUIState, HUDState,
} from '@/games/wave-sweep-l4/types';
import type { GameLayerProps } from '@/components/games/registry';
import type { GameResult } from '@/lib/game/use-game-store';
import { CalibrationOverlay } from '@/components/games/calibration-overlay';

type Phase = 'init' | 'loading' | 'calib' | 'playing' | 'done';

const GAME_NAME = 'Wave Sweep · Level 4';
const WAVE_ARROWS = ['↓', '→', '↑', '←'];

function bannerSubTextFor(arrow: string): string {
  if (arrow === '↓') return 'Reach overhead and start from there';
  if (arrow === '→') return 'Sweep left to right at chest height';
  if (arrow === '↑') return 'Drop your arms and start from the knees';
  return 'Sweep right to left at chest height';
}

export function GameLayer({ age, gender, onComplete }: GameLayerProps) {
  void age; void gender;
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
    wave: 0, greenBusts: 0, redBusts: 0, hudScore: 0, remaining: 120,
  });
  const [poseLost, setPoseLost]     = useState(false);
  const [waveBanner, setWaveBanner] = useState<{ visible: boolean; waveNum: number }>({
    visible: false, waveNum: 1,
  });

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
      // displayScore from computeCDE, but we pass rawScore as greenBusts/20 * 100 for store
      const rawScore = Math.round(Math.min(100, Math.max(0, (rawData.greenBusts / 20) * 100)));
      const result: GameResult = {
        rawScore,
        duration: 120,
        rawData: rawData as unknown as Record<string, unknown>,
      };
      setPhase('done');
      onCompleteRef.current(result);
    }

    engines.calib = createCalibrationEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop:  stopDetLoop,
      onMessage:   msg   => { if (alive) setCalibUI(p => ({ ...p, message: msg })); },
      onChecklist: items => { if (alive) setCalibUI(p => ({ ...p, checklist: items })); },
      onProgress:  frac  => { if (alive) setCalibUI(p => ({ ...p, progress: frac })); },
      onTimerText: text  => { if (alive) setCalibUI(p => ({ ...p, timerText: text })); },
      onTimeout:   ()    => { if (alive) setCalibUI(p => ({ ...p, showTimeout: true })); },
      onComplete: (calData) => {
        if (!alive) return;
        setPhase('playing');
        engines.activity!.start(calData);
      },
    });

    engines.activity = createActivityEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop:  stopDetLoop,
      onHUDUpdate:   hudState => { if (alive) setHud(hudState); },
      onPoseLost:    lost     => { if (alive) setPoseLost(lost); },
      onWaveBanner:  (visible, waveNum) => { if (alive) setWaveBanner({ visible, waveNum }); },
      onComplete:    rawData  => { if (alive) finishGame(rawData); },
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
        setPhase('calib');
        setCalibUI({
          message:     'Stand upright — arms at sides, feet flat on the floor',
          checklist:   [],
          progress:    0,
          timerText:   '',
          showTimeout: false,
        });
        engines.calib!.start();
      } catch (err) {
        console.error('[WaveSweepL4] Init failed:', err);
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
  const showHUD          = phase === 'playing';

  const waveArrow  = WAVE_ARROWS[Math.min(hud.wave, 3)];
  const waveLabel  = `Wave ${hud.wave + 1}/${4} ${waveArrow}`;
  const remainSecs = Math.max(0, Math.floor(hud.remaining));
  const remainMins = Math.floor(remainSecs / 60);
  const remainSecsDisp = remainSecs % 60;
  const timerLabel = remainMins + ':' + String(remainSecsDisp).padStart(2, '0');

  const bannerArrow   = WAVE_ARROWS[Math.min(waveBanner.waveNum - 1, 3)];
  const bannerSubText = bannerSubTextFor(bannerArrow);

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

      {/* Video + canvas both use CSS scaleX(-1) */}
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
          {/* Timer */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 pointer-events-none">
            <p className="text-white font-bold text-[20px] tabular-nums drop-shadow-lg">{timerLabel}</p>
          </div>
          {/* Wave */}
          <div className="absolute top-4 left-4 pointer-events-none">
            <p className="text-[#00E5CC] text-[13px] font-bold drop-shadow">{waveLabel}</p>
          </div>
          {/* Score */}
          <div className="absolute top-3 right-4 text-right pointer-events-none">
            <p className="text-[9px] text-slate-400 uppercase tracking-wider">SCORE</p>
            <p className="text-white font-bold text-[17px] tabular-nums">{hud.hudScore}</p>
          </div>
          {/* Zones done */}
          <div className="absolute bottom-12 left-4 pointer-events-none">
            <div className="flex items-center gap-2 bg-black/50 backdrop-blur-sm rounded-lg px-2.5 py-1.5">
              <span className="text-[9px] text-slate-400 uppercase tracking-wider">ZONES</span>
              <span className="text-emerald-400 font-bold text-[14px] tabular-nums">{hud.greenBusts}</span>
            </div>
          </div>
          {/* Breaks */}
          <div className="absolute bottom-5 left-4 pointer-events-none">
            <div className="flex items-center gap-2 bg-black/50 backdrop-blur-sm rounded-lg px-2.5 py-1.5">
              <span className="text-[9px] text-slate-400 uppercase tracking-wider">BREAKS</span>
              <span className="text-red-400 font-bold text-[14px] tabular-nums">{hud.redBusts}</span>
            </div>
          </div>
        </>
      )}

      {/* Wave banner (inter-wave) */}
      {waveBanner.visible && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="bg-black/80 backdrop-blur-sm rounded-2xl px-8 py-6 text-center space-y-2 border border-[#00E5CC]/30">
            <p className="text-[#00E5CC] text-[11px] font-semibold uppercase tracking-widest">Next Up</p>
            <p className="text-white font-black text-[28px] font-heading">
              Wave {waveBanner.waveNum} / 4 {bannerArrow}
            </p>
            <p className="text-slate-300 text-[13px]">{bannerSubText}</p>
          </div>
        </div>
      )}

      {poseLost && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-red-600/90 backdrop-blur-sm text-white text-[14px] font-bold px-4 py-2 rounded-lg shadow-lg pointer-events-none">
          Get back in frame!
        </div>
      )}
    </div>
  );
}
