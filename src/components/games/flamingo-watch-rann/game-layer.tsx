'use client';

/**
 * GameLayer — The Flamingo Watch of the Rann (NG8 — Single-Leg Hamstring Reach).
 *
 * Phase machine: init → loading → calibRight → playRight → switch → calibLeft → playLeft → done
 * Mirror convention: CSS scaleX(-1) on canvas; raw lm.x * w in game engine.
 *
 * No fast bonus / rush mechanic — this is a single-leg standing balance
 * assessment and the build spec is explicit that a rush mechanic raises real
 * fall risk here. Difficulty is reach depth plus the cosmetic heat-shimmer
 * distraction drawn in ui.ts, never time pressure.
 */

import React, { useEffect, useRef, useState } from 'react';
import { createCalibrationEngine, type CalibrationEngine } from '@/games/flamingo-watch-rann/calibration';
import { createActivityEngine, type ActivityEngine } from '@/games/flamingo-watch-rann/activity';
import { sfxLegSwitch, cancelAllSpeech, speak } from '@/games/flamingo-watch-rann/audio';
import type {
  RawGameData, FrameCallback, CalibrationUIState, HUDState, LegResult,
} from '@/games/flamingo-watch-rann/types';
import type { GameResult } from '@/lib/game/use-game-store';
import { CalibrationOverlay } from '@/components/games/shared/calibration-overlay-iso';
import ActivityHud from '@/components/games/shared/activity-hud';
import { HUD_BELOW_MESSAGE_PX, HUD_ROW2_TOP_CSS, HUD_SCORE_RIGHT_CSS } from '@/lib/game/hud-regions';

type Phase = 'init' | 'loading' | 'calibRight' | 'playRight' | 'switch' | 'calibLeft' | 'playLeft' | 'done';

export interface GameLayerProps {
  age: number;
  gender: string;
  onComplete: (result: GameResult) => void;
}

const GAME_NAME = 'The Flamingo Watch of the Rann';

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
    timerText: '10s', legLabel: 'Right leg watch', marksText: '0 / 4', feathersText: '0/2',
    remainingMs: 10000, countValue: 0, countTotal: 4, streakLit: 0, streakSize: 4, bonusCount: 0,
  });
  const [switchCountdown, setSwitchCountdown] = useState(4);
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
    let switchIntervalId: ReturnType<typeof setInterval> | null = null;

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
      // Real Ten Worlds pipeline is computed in ReportView via computeFlamingoWatchScore.
      const totalPoints = rawData.baseScore + rawData.bonusScore;
      const rawScore = Math.round(Math.min(100, Math.max(0, (totalPoints / 150) * 100)));

      setPhase('done');
      onCompleteRef.current({
        rawScore,
        duration: 20,
        rawData: rawData as unknown as Record<string, unknown>,
      });
    }

    function startCalibLeft() {
      if (!alive) return;
      setPhase('calibLeft');
      setCalibUI({
        message: 'Now lift your RIGHT foot and balance on your left leg.',
        checklist: [],
        progress: 0,
        timerText: '',
        showTimeout: false,
      });
      engines.calib!.start(1);
    }

    function showSwitchOverlay() {
      if (!alive) return;
      setPhase('switch');
      sfxLegSwitch();
      cancelAllSpeech();
      speak('Right leg watch complete. Now balance on your left leg.', 'high');

      let secs = 4;
      setSwitchCountdown(secs);
      switchIntervalId = setInterval(() => {
        secs--;
        setSwitchCountdown(Math.max(0, secs));
        if (secs <= 0) {
          if (switchIntervalId) clearInterval(switchIntervalId);
          startCalibLeft();
        }
      }, 1000);
    }

    function startCalibRight() {
      if (!alive) return;
      setPhase('calibRight');
      setCalibUI({
        message: 'Stand so your full body is visible — arms relaxed, feet level.',
        checklist: [],
        progress: 0,
        timerText: '',
        showTimeout: false,
      });
      engines.calib!.start(0);
    }

    engines.calib = createCalibrationEngine({
      onMessageUpdate: msg => { if (alive) setCalibUI(p => ({ ...p, message: msg })); },
      onChecklistUpdate: items => { if (alive) setCalibUI(p => ({ ...p, checklist: items })); },
      onProgressUpdate: frac => { if (alive) setCalibUI(p => ({ ...p, progress: frac })); },
      onTimerUpdate: text => { if (alive) setCalibUI(p => ({ ...p, timerText: text })); },
      onTimeout: () => { if (alive) setCalibUI(p => ({ ...p, showTimeout: true })); },
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onComplete: (legIdx, baseline) => {
        if (!alive) return;
        if (legIdx === 0) {
          setPhase('playRight');
          engines.activity!.startLeg(0, baseline);
        } else {
          setPhase('playLeft');
          engines.activity!.startLeg(1, baseline);
        }
      },
    });

    engines.activity = createActivityEngine({
      onLegComplete: (legIndex: 0 | 1, legResult: LegResult) => {
        if (!alive) return;
        void legResult;
        if (legIndex === 0) {
          showSwitchOverlay();
        } else {
          finishGame(engines.activity!.getRawData());
        }
      },
      onHUDUpdate: hudState => { if (alive) setHud(hudState); },
      onPoseLost: lost => { if (alive) setPoseLost(lost); },
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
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

        if (!alive) { stream.getTracks().forEach(t => t.stop()); return; }
        const video = videoRef.current;
        if (!video) return;

        video.srcObject = stream;
        await new Promise<void>(resolve => {
          video.onloadedmetadata = () => { video.play(); resolve(); };
        });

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
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        if (!alive) return;
        startCalibRight();
      } catch (err) {
        console.error('[FlamingoWatchRann] Init failed:', err);
        if (alive) setCameraError('Camera access denied or unavailable. Please allow camera access and try again.');
      }
    }

    init();

    return () => {
      alive = false;
      engines.activity?.stopLeg();
      if (switchIntervalId) clearInterval(switchIntervalId);
      stopDetLoop();
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const showCalibOverlay = phase === 'init' || phase === 'loading' || phase === 'calibRight' || phase === 'calibLeft';
  const showHUD = phase === 'playRight' || phase === 'playLeft';
  const showSwitch = phase === 'switch';

  return (
    <div className="relative w-full bg-black overflow-hidden" style={{ height: '100dvh' }}>

      {cameraError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0A0E17] z-50 gap-5 px-6">
          <p className="text-red-400 text-[14px] text-center max-w-xs leading-relaxed">
            {cameraError}
          </p>
          <button
            type="button"
            onClick={() => { if (typeof window !== 'undefined') window.location.reload(); }}
            className="px-6 py-2.5 rounded-lg bg-accent-teal text-[#0A0E17] font-bold text-[14px]"
          >
            Retry
          </button>
        </div>
      )}

      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="absolute inset-0 w-full h-full object-cover"
        style={{ transform: 'scaleX(-1)' }}
      />

      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
        style={{ transform: 'scaleX(-1)' }}
      />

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

      {showSwitch && (
        <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center">
          <div className="text-center space-y-5 px-6">
            <p className="text-[11px] text-slate-400 uppercase tracking-[0.18em] font-semibold">
              Right Leg Watch Complete!
            </p>
            <p className="text-white text-[20px] font-semibold leading-snug">
              Lift your <span className="text-accent-teal">right foot</span>
              <br />
              Balance on your left leg
            </p>
            <div className="text-7xl font-black text-accent-teal tabular-nums leading-none">
              {switchCountdown}
            </div>
          </div>
        </div>
      )}

      {showHUD && (
        <>
          <ActivityHud
            remainMs={hud.remainingMs}
            durationMs={10000}
            phase={{ label: hud.legLabel, count: hud.streakSize, lit: hud.streakLit }}
            score={null}
            tally={{ value: hud.countValue, total: hud.countTotal, label: 'marks' }}
            chips={[{ id: 'bonus', count: hud.bonusCount, label: 'Feather', tone: 'gain' }]}
            paused={false}
            scoreRightCss={HUD_SCORE_RIGHT_CSS}
            row2TopCss={HUD_ROW2_TOP_CSS}
            belowMessageTopCss={`calc(${HUD_BELOW_MESSAGE_PX}px + env(safe-area-inset-top, 0px))`}
          />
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
