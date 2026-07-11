'use client';

/**
 * GameLayer — NN8 Snake Strike · Level 1.
 *
 * Phase machine: init → loading → calib → playing → done
 * Mirror convention: CSS scaleX(-1) on canvas; raw lm.x * w in game engine.
 * Low coil-stance calibration. Recoil gate: must retract hand between strikes.
 * Red traps appear randomly.
 */

import React, { useEffect, useRef, useState } from 'react';
import { createCalibrationEngine, type CalibrationEngine } from '@/games/snake-strike-l1/calibration';
import { createActivityEngine, type ActivityEngine } from '@/games/snake-strike-l1/activity';
import { cancelAllSpeech } from '@/games/snake-strike-l1/audio';
import type {
  RawGameData,
  FrameCallback,
  CalibrationUIState,
  HUDState,
} from '@/games/snake-strike-l1/types';
import type { GameLayerProps } from '@/components/games/registry';
import type { GameResult } from '@/lib/game/use-game-store';
import { CalibrationOverlay } from '@/components/games/calibration-overlay';

type Phase = 'init' | 'loading' | 'calib' | 'playing' | 'done';

const GAME_NAME = 'Snake Strike · Level 1';

export function GameLayer({ age, gender, onComplete }: GameLayerProps) {
  void age;
  void gender;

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
    hudScore:    0,
    tierName:    'Coil',
    tierIndex:   0,
    greenBusts:  0,
    redBusts:    0,
    remaining:   15,
    recoilReady: true,
  });
  const [poseLost, setPoseLost]         = useState(false);
  const [tierBanner, setTierBanner]     = useState('');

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

    // ── Detection loop ───────────────────────────────────────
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
      // Raw score: display score percentage based on green busts out of 5
      const rawScore = Math.round(Math.min(100, Math.max(0, (rawData.greenBusts / 5) * 100)));
      setPhase('done');
      onCompleteRef.current({
        rawScore,
        duration: 15,
        rawData: rawData as unknown as Record<string, unknown>,
      } as GameResult);
    }

    engines.calib = createCalibrationEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop:  stopDetLoop,
      onMessage:     msg   => { if (alive) setCalibUI(p => ({ ...p, message: msg })); },
      onChecklist:   items => { if (alive) setCalibUI(p => ({ ...p, checklist: items })); },
      onProgress:    frac  => { if (alive) setCalibUI(p => ({ ...p, progress: frac })); },
      onTimerText:   text  => { if (alive) setCalibUI(p => ({ ...p, timerText: text })); },
      onTimeout:     ()    => { if (alive) setCalibUI(p => ({ ...p, showTimeout: true })); },
      onComplete: (calData) => {
        if (!alive) return;
        setPhase('playing');
        engines.activity!.start(calData);
      },
    });

    engines.activity = createActivityEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop:  stopDetLoop,
      onHUDUpdate:  hudState => { if (alive) setHud(hudState); },
      onPoseLost:   lost     => { if (alive) setPoseLost(lost); },
      onTierBanner: name     => { if (alive) setTierBanner(name); },
      onComplete:   rawData  => { if (alive) finishGame(rawData); },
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
          message:     'Adopt a low coiled stance — knees bent, hands at sides, ready to strike',
          checklist:   [],
          progress:    0,
          timerText:   '',
          showTimeout: false,
        });
        engines.calib!.start();
      } catch (err) {
        console.error('[SnakeStrike] Init failed:', err);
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

  const remain    = Math.ceil(Math.max(0, hud.remaining));
  const remMins   = Math.floor(remain / 60);
  const remSecs   = remain % 60;
  const timerText = `${remMins}:${String(remSecs).padStart(2, '0')}`;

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

      {/* Video + canvas — CSS scaleX(-1) mirror */}
      <video ref={videoRef} autoPlay playsInline muted
        className="absolute inset-0 w-full h-full object-cover"
        style={{ transform: 'scaleX(-1)' }} />
      <canvas ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
        style={{ transform: 'scaleX(-1)' }} />

      {/* ── Calibration overlay ── */}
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

      {/* ── Tier transition banner ── */}
      {tierBanner !== '' && showHUD && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
          <div className="bg-black/75 backdrop-blur-sm rounded-2xl px-8 py-4 text-center">
            <p className="text-[28px] font-black text-[#00E5CC] font-heading">{tierBanner}</p>
            <p className="text-[13px] text-slate-400 mt-1">mode — faster!</p>
          </div>
        </div>
      )}

      {/* ── Activity HUD ── */}
      {showHUD && (
        <>
          {/* Timer — top center */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 pointer-events-none">
            <p className="text-white font-bold text-[20px] tabular-nums drop-shadow-lg">{timerText}</p>
          </div>

          {/* Tier pill — top left */}
          <div className="absolute top-4 left-4 pointer-events-none">
            <div className={`px-2.5 py-1 rounded-full text-[12px] font-bold uppercase tracking-wider ${
              hud.tierName === 'Venom'  ? 'bg-red-500/30 text-red-300' :
              hud.tierName === 'Strike' ? 'bg-amber-500/30 text-amber-300' :
                                          'bg-teal-500/30 text-teal-300'
            }`}>
              {hud.tierName}
            </div>
          </div>

          {/* Score — top right */}
          <div className="absolute top-3 right-4 text-right pointer-events-none">
            <p className="text-[9px] text-slate-400 uppercase tracking-wider">SCORE</p>
            <p className="text-white font-bold text-[17px] tabular-nums">{hud.hudScore}</p>
          </div>

          {/* Green strikes — bottom left */}
          <div className="absolute bottom-5 left-4 pointer-events-none">
            <div className="flex items-center gap-2 bg-black/50 backdrop-blur-sm rounded-lg px-2.5 py-1.5">
              <span className="text-[9px] text-slate-400 uppercase tracking-wider">HITS</span>
              <span className="text-emerald-400 font-bold text-[14px] tabular-nums">{hud.greenBusts}/5</span>
            </div>
          </div>

          {/* Red events — bottom right */}
          <div className="absolute bottom-5 right-4 pointer-events-none">
            <div className="flex items-center gap-2 bg-black/50 backdrop-blur-sm rounded-lg px-2.5 py-1.5">
              <span className="text-[9px] text-slate-400 uppercase tracking-wider">RED</span>
              <span className="text-red-400 font-bold text-[14px] tabular-nums">{hud.redBusts}</span>
            </div>
          </div>

          {/* Recoil ready indicator — bottom center */}
          <div className="absolute bottom-5 left-1/2 -translate-x-1/2 pointer-events-none">
            <div className={`w-2.5 h-2.5 rounded-full transition-colors duration-200 ${
              hud.recoilReady ? 'bg-emerald-400 shadow-[0_0_8px_#4ade80]' : 'bg-slate-600'
            }`} />
          </div>
        </>
      )}

      {/* ── Pose-lost banner ── */}
      {poseLost && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-red-600/90 backdrop-blur-sm text-white text-[14px] font-bold px-4 py-2 rounded-lg shadow-lg pointer-events-none">
          Get back in frame!
        </div>
      )}
    </div>
  );
}
