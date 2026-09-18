'use client';

/**
 * GameLayer — The Zanskar Ice Crossing (NG29 — Bridge March).
 *
 * Phase machine: init → loading → calib → playing → done
 * Mirror convention: CSS scaleX(-1) on canvas; raw lm.x * w in game engine.
 *
 * Fun layer + Joint Focus wiring (mirrors bhangra-kickback's game-layer.tsx
 * Phase 3 pattern): a `GameEventBus` is always created and passed to both
 * engines — the kill switch (`?fun=0`) controls only whether anything
 * LISTENS to it, never whether the engines emit. The fun/Joint Focus code
 * reads events and draws a second, purely cosmetic canvas layer; nothing
 * here ever calls back into the activity/calibration engines' scoring.
 *
 * Tab-hidden auto-pause is wired here (this game's own layer only, never
 * the shared shell) via `document.visibilitychange` → the engine's existing
 * pause()/resume().
 */

import React, { useEffect, useRef, useState } from 'react';
import { createCalibrationEngine, type CalibrationEngine } from '@/games/zanskar-ice-crossing/calibration';
import { createActivityEngine, type ActivityEngine } from '@/games/zanskar-ice-crossing/activity';
import { cancelAllSpeech, speak } from '@/games/zanskar-ice-crossing/audio';
import { TEN_WORLDS_BASE_CEILING } from '@/lib/scoring/ten-worlds-spine';
import { BONUS_CEILING } from '@/games/zanskar-ice-crossing/scoring';
import type {
  RawGameData, FrameCallback, CalibrationUIState, HUDState, JointCheckItem, NormalizedLandmark,
} from '@/games/zanskar-ice-crossing/types';
import type { GameResult } from '@/lib/game/use-game-store';
import { CalibrationOverlay } from '@/components/games/shared/calibration-overlay-iso';
import ActivityHud from '@/components/games/shared/activity-hud';
import { HUD_BELOW_MESSAGE_PX, HUD_ROW2_TOP_CSS, HUD_SCORE_RIGHT_CSS } from '@/lib/game/hud-regions';
import { ZANSKAR_ICE_CROSSING_THEME } from '@/config/games/zanskar-ice-crossing.theme';
import { isFunLayerEnabled } from '@/lib/fun/kill-switch';
import { GameEventBus } from '@/lib/fun/event-bus';
import { StreakMeter, type StreakMeterState } from '@/lib/fun/streak-meter';
import { ActBannerTracker, type ActBannerState } from '@/lib/fun/act-banner';
import { ParticlePool } from '@/lib/fun/particles';
import { AudioManager } from '@/lib/fun/audio-manager';
import { recordRun, getTrophyShelf, type TrophyShelfRecord } from '@/lib/fun/trophy-shelf';
import { SpotlightRenderer } from '@/lib/joint-focus/spotlight';
import { rangeGaugePercent } from '@/lib/joint-focus/range-gauge';
import { bodyMapStateFor, BODY_MAP_IDLE, type BodyMapState } from '@/lib/joint-focus/body-map';

type Phase = 'init' | 'loading' | 'calib' | 'playing' | 'done';

const TROPHY_SHELF_GAME_ID = 'zanskar-ice-crossing';

/** Derived total ceiling — never a stale hard-coded literal (see scoring.ts's
 *  own doc comment on why BONUS_CEILING is 76, not the spec's nominal 84). */
const TOTAL_CEILING = TEN_WORLDS_BASE_CEILING + BONUS_CEILING;

export interface GameLayerProps {
  age: number;
  gender: string;
  onComplete: (result: GameResult) => void;
}

const GAME_NAME = 'The Zanskar Ice Crossing';

export function GameLayer({ onComplete }: GameLayerProps) {
  const videoRef  = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const funCanvasRef = useRef<HTMLCanvasElement>(null);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => { onCompleteRef.current = onComplete; });

  const [phase, setPhase]             = useState<Phase>('init');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [calibUI, setCalibUI]         = useState<CalibrationUIState>({
    message:     'Setting up camera…',
    checklist:   [],
    jointChecklist: [],
    progress:    0,
    timerText:   '',
    showTimeout: false,
  });
  const [hud, setHud] = useState<HUDState>({
    timerText: '30s', marchesText: '0/20', streakText: '0', crystalsText: '0/4', frozenCrossingActive: false,
    remainingMs: 30000, countValue: 0, countTotal: 20, streakLit: 0, streakSize: 5, bonusCount: 0,
    liveLiftFrac: null, activeSide: null, hipLineDown: false,
  });
  const [poseLost, setPoseLost] = useState(false);

  const [funEnabled] = useState(() => isFunLayerEnabled());
  const [actState, setActState] = useState<ActBannerState>({ actIndex: 0, showBanner: false });
  const [streakState, setStreakState] = useState<StreakMeterState>({ progress: 0, collections: 0 });
  const [hipMessage, setHipMessage] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [bodyMapState, setBodyMapState] = useState<BodyMapState>(BODY_MAP_IDLE);
  const [endScreenExtra, setEndScreenExtra] = useState<{ shelf: TrophyShelfRecord; scarfEarned: boolean } | null>(null);

  const mutedRef = useRef(muted);
  useEffect(() => { mutedRef.current = muted; }, [muted]);

  const hudRef = useRef(hud);
  useEffect(() => { hudRef.current = hud; }, [hud]);
  const lastLandmarksRef = useRef<NormalizedLandmark[] | null>(null);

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

    // ── Fun layer + Joint Focus wiring ──────────────────────────────────
    const bus = new GameEventBus();
    const streakMeter = new StreakMeter({
      windowSize: ZANSKAR_ICE_CROSSING_THEME.streakWindow,
      maxCollections: ZANSKAR_ICE_CROSSING_THEME.maxCollectibles,
    });
    const acts = new ActBannerTracker({
      actStartBoundariesMs: ZANSKAR_ICE_CROSSING_THEME.acts.map((a) => a.startMs),
    });
    const particles = new ParticlePool(48);
    const spotlight = new SpotlightRenderer();
    // Every sound Section 5 asks for that already has a direct call in
    // audio.ts (mark-appear, march scored, hip-sag fault, crystal collected,
    // Frozen Crossing start, complete chime) keeps firing from there
    // unchanged — wiring the same sound here too would double-play it. No
    // assetUrl anywhere yet — every key falls back to the existing
    // speak()/tone helpers.
    const audioManager = new AudioManager({
      assets: {
        [ZANSKAR_ICE_CROSSING_THEME.voiceLineKeys.actChange]: {
          kind: 'voice',
          synthFallback: () => { if (!mutedRef.current) speak('The light changes on the ice.', 'normal'); },
        },
        [ZANSKAR_ICE_CROSSING_THEME.voiceLineKeys.hipsDropped]: {
          kind: 'voice',
          synthFallback: () => { if (!mutedRef.current) speak('Lift your hips', 'normal'); },
        },
        collect: {
          kind: 'sfx',
          synthFallback: () => {}, // sfxCrystalCollected() already fires directly from activity.ts
        },
      },
    });

    let lastHipsDroppedSpeechMs = -Infinity;
    let firstTwoSideCallsSpoken = 0;

    if (funEnabled) {
      bus.on('phaseChanged', (p) => {
        const next = acts.update(p.phaseIndex * 10000);
        setActState(next);
        if (next.showBanner) audioManager.play(ZANSKAR_ICE_CROSSING_THEME.voiceLineKeys.actChange);
      });
      bus.on('repScored', () => {
        streakMeter.onClean();
        particles.spawn({ x: 0.5, y: 0.5, vx: 0, vy: -30, lifeMs: 700, kind: 'warm-pulse' });
      });
      bus.on('repMissed', (p) => {
        streakMeter.onMiss();
        if (p.reason === 'hip-sag') {
          const now = performance.now();
          setHipMessage('Lift your hips');
          setTimeout(() => { if (alive) setHipMessage(null); }, 1500);
          if (now - lastHipsDroppedSpeechMs >= 5000) {
            lastHipsDroppedSpeechMs = now;
            audioManager.play(ZANSKAR_ICE_CROSSING_THEME.voiceLineKeys.hipsDropped);
          }
        }
      });
      streakMeter.onEvent((e) => {
        setStreakState(streakMeter.state);
        if (e.type === 'filled') audioManager.play('collect');
      });
      bus.on('sideCalled', (p) => {
        const side = p.side === 'LEFT' ? 'left' : 'right';
        setBodyMapState(bodyMapStateFor(
          ZANSKAR_ICE_CROSSING_THEME.jointMap[side].bodyRegions,
          ZANSKAR_ICE_CROSSING_THEME.jointMap[side].bodyLabel,
        ));
        // "Left"/"Right" spoken for the first 2 marches only.
        if (firstTwoSideCallsSpoken < 2 && !mutedRef.current) {
          firstTwoSideCallsSpoken++;
          speak(p.side === 'LEFT' ? 'Left' : 'Right', 'normal');
        }
      });
      bus.on('specialEnd', () => { setBodyMapState(BODY_MAP_IDLE); });
      bus.on('specialStart', () => {
        setBodyMapState(BODY_MAP_IDLE);
      });
      bus.on('gameEnd', () => {
        // Recorded here (display-only) rather than in _getRawData/scoring —
        // never read back into any score.
      });
    }

    function funRenderLoop(): void {
      if (!alive || !funEnabled) return;
      const canvas = funCanvasRef.current;
      const lm = lastLandmarksRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          const activeSide = hudRef.current.activeSide;
          if (lm && activeSide) {
            const kneeIdx = activeSide === 'left' ? 25 : 26;
            const jointIds = ZANSKAR_ICE_CROSSING_THEME.jointMap[activeSide].spotlightJointIds;
            const samples = [
              { jointId: jointIds[0], x: lm[kneeIdx]?.x ?? 0, y: lm[kneeIdx]?.y ?? 0, visibility: lm[kneeIdx]?.visibility ?? 0 },
            ];
            const rendered = spotlight.update(performance.now(), jointIds, samples);
            for (const r of rendered) {
              const cx = r.x * canvas.width;
              const cy = r.y * canvas.height;
              ctx.save();
              ctx.globalAlpha = r.alpha;
              ctx.beginPath();
              ctx.arc(cx, cy, Math.max(10, canvas.width * 0.02), 0, Math.PI * 2);
              ctx.strokeStyle = '#7DD8F0';
              ctx.lineWidth = 3;
              ctx.shadowColor = '#7DD8F0';
              ctx.shadowBlur = 12;
              ctx.stroke();
              ctx.restore();
            }
          }
          particles.update(16);
          particles.forEachActive((p) => {
            ctx.save();
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = '#FFA552';
            ctx.beginPath();
            ctx.arc(p.x * canvas.width, p.y * canvas.height, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          });
        }
      }
      animFrameId = requestAnimationFrame(funRenderLoop);
    }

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
        lastLandmarksRef.current = fresh ? lastLandmarks : null;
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
      // rawScore: simple percentage of the ACTUAL reachable ceiling for the
      // store — derived from the same scoring.ts constants the report uses,
      // never a hard-coded divisor. Real Ten Worlds pipeline is computed in
      // ReportView via computeZanskarIceCrossingScore.
      const totalPoints = rawData.baseScore + rawData.bonusScore;
      const rawScore = Math.round(Math.min(100, Math.max(0, (totalPoints / TOTAL_CEILING) * 100)));
      setPhase('done');
      if (funEnabled) {
        const scarfEarned = rawData.iceCrystalsCollected >= ZANSKAR_ICE_CROSSING_THEME.chadarScarfThreshold;
        try {
          const shelf = recordRun(TROPHY_SHELF_GAME_ID, { score: rawScore, pinsEarnedThisRun: scarfEarned ? 1 : 0 });
          setEndScreenExtra({ shelf, scarfEarned });
        } catch {
          setEndScreenExtra({ shelf: getTrophyShelf(TROPHY_SHELF_GAME_ID), scarfEarned });
        }
      }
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
      onJointChecklistUpdate: (items: JointCheckItem[]) => { if (alive) setCalibUI(p => ({ ...p, jointChecklist: items })); },
      onProgressUpdate:  frac  => { if (alive) setCalibUI(p => ({ ...p, progress: frac })); },
      onTimerUpdate:     text  => { if (alive) setCalibUI(p => ({ ...p, timerText: text })); },
      onTimeout:         ()    => { if (alive) setCalibUI(p => ({ ...p, showTimeout: true })); },
      onComplete: (calData) => {
        if (!alive) return;
        setPhase('playing');
        if (funEnabled) speak('Lift your hips — let\'s cross the ice.', 'normal');
        engines.activity!.startGame(calData);
        if (funEnabled) { animFrameId = requestAnimationFrame(funRenderLoop); }
      },
    }, bus);

    engines.activity = createActivityEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop:  stopDetLoop,
      onHUDUpdate: hudState => { if (alive) setHud(hudState); },
      onPoseLost:  lost     => { if (alive) setPoseLost(lost); },
      onComplete:  rawData  => { if (alive) finishGame(rawData); },
    }, bus);

    // Tab-hidden auto-pause — THIS game's own layer only (never the shared
    // shell). Wires straight to the activity engine's existing pause()/
    // resume(), which is idempotent, so a double-fire from a fast tab
    // switch cannot lose or double a cue.
    function onVisibilityChange() {
      if (!engines.activity) return;
      if (document.hidden) engines.activity.pause();
      else engines.activity.resume();
    }
    document.addEventListener('visibilitychange', onVisibilityChange);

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
        const funCanvas = funCanvasRef.current;
        if (funCanvas) { funCanvas.width = video.videoWidth; funCanvas.height = video.videoHeight; }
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
          message:     'Lie on your back facing sideways to the camera, knees bent, feet planted, full body in frame',
          checklist:   [],
          jointChecklist: [],
          progress:    0,
          timerText:   '',
          showTimeout: false,
        });
        engines.calib!.start();
      } catch (err) {
        console.error('[ZanskarIceCrossing] Init failed:', err);
        if (alive) setCameraError('Camera access denied or unavailable. Please allow camera access and try again.');
      }
    }

    init();
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      engines.activity?.stop();
      stopDetLoop();
      if (animFrameId !== null) { cancelAnimationFrame(animFrameId); animFrameId = null; }
      bus.removeAllListeners();
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, [funEnabled]); // eslint-disable-line react-hooks/exhaustive-deps

  const showCalibOverlay = phase === 'init' || phase === 'loading' || phase === 'calib';
  const showHUD          = phase === 'playing';
  const currentAct = ZANSKAR_ICE_CROSSING_THEME.acts[actState.actIndex];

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
      {funEnabled && (
        <canvas ref={funCanvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ transform: 'scaleX(-1)' }} />
      )}

      {showCalibOverlay && !cameraError && (
        <>
          <CalibrationOverlay
            gameName={GAME_NAME}
            message={calibUI.message}
            checklist={calibUI.checklist}
            progress={calibUI.progress}
            showTimeout={calibUI.showTimeout}
            timeoutMessage="Place the phone on the floor to your side, about 2 metres away. Lie on your back, knees bent, and lift your hips."
            onRetry={() => { if (typeof window !== 'undefined') window.location.reload(); }}
          />
          {funEnabled && phase === 'calib' && calibUI.jointChecklist.length > 0 && (
            <div
              className="absolute left-1/2 -translate-x-1/2 z-40 flex flex-wrap justify-center gap-2 px-4"
              style={{ bottom: 'calc(96px + env(safe-area-inset-bottom, 0px))' }}
            >
              {calibUI.jointChecklist.map((item: JointCheckItem) => (
                <span
                  key={item.jointLabel}
                  className="rounded-full px-3 py-1 text-[13px] font-semibold"
                  style={{
                    background: item.pass ? 'rgba(34,197,94,0.25)' : 'rgba(232,176,75,0.25)',
                    color: item.pass ? '#22C55E' : '#E8B04B',
                    border: `1px solid ${item.pass ? '#22C55E' : '#E8B04B'}`,
                  }}
                >
                  {item.jointLabel}
                </span>
              ))}
            </div>
          )}
        </>
      )}

      {showHUD && (
        <>
          <ActivityHud
            remainMs={hud.remainingMs}
            durationMs={30000}
            phase={{ label: 'Streak', count: hud.streakSize, lit: hud.streakLit }}
            score={null}
            tally={{ value: hud.countValue, total: hud.countTotal, label: 'marches' }}
            chips={[{ id: 'bonus', count: hud.bonusCount, label: 'Ice crystal', tone: 'gain' }]}
            paused={false}
            scoreRightCss={HUD_SCORE_RIGHT_CSS}
            row2TopCss={HUD_ROW2_TOP_CSS}
            belowMessageTopCss={`calc(${HUD_BELOW_MESSAGE_PX}px + env(safe-area-inset-top, 0px))`}
          />
          {hud.frozenCrossingActive && (
            <p
              className="absolute left-1/2 -translate-x-1/2 z-20 text-[13px] font-black uppercase tracking-widest pointer-events-none"
              style={{ top: `calc(${HUD_BELOW_MESSAGE_PX + 44}px + env(safe-area-inset-top, 0px))`, color: 'var(--gold)' }}
            >
              Frozen Crossing
            </p>
          )}

          {funEnabled && (
            <>
              {/* LEFT/RIGHT indicator, from the person's own POV. */}
              {hud.activeSide && (
                <div
                  className="absolute z-20 flex items-center gap-2 pointer-events-none"
                  style={{
                    top: `calc(${HUD_BELOW_MESSAGE_PX + 70}px + env(safe-area-inset-top, 0px))`,
                    [hud.activeSide === 'left' ? 'left' : 'right']: '16px',
                  }}
                >
                  <span className="text-[18px] font-black text-white bg-black/50 rounded-lg px-3 py-1.5">
                    {hud.activeSide === 'left' ? '← LEFT' : 'RIGHT →'}
                  </span>
                </div>
              )}

              {/* Always-on hip line status readout — canvas already draws
                  the bar itself; this is the text/colour companion, driven
                  by the SAME hysteresis-smoothed hud.hipLineDown signal. */}
              <div
                className="absolute inset-x-0 z-20 flex justify-center pointer-events-none"
                style={{ top: `calc(${HUD_BELOW_MESSAGE_PX + 100}px + env(safe-area-inset-top, 0px))` }}
              >
                <span
                  className="text-[13px] font-bold px-3 py-1 rounded-full"
                  style={{
                    background: hud.hipLineDown ? 'rgba(232,176,75,0.28)' : 'rgba(125,216,240,0.2)',
                    color: hud.hipLineDown ? '#E8B04B' : '#7DD8F0',
                  }}
                >
                  {hud.hipLineDown ? 'Lift your hips' : 'Hips up — steady'}
                </span>
              </div>

              {/* Act banner (visual only; timings are the frozen 0/10000/20000 boundaries). */}
              {actState.showBanner && currentAct && (
                <p
                  className="absolute inset-x-0 top-1/3 z-20 text-center text-[20px] font-black uppercase tracking-widest text-white pointer-events-none"
                  style={{ textShadow: '0 2px 12px rgba(0,0,0,0.8)' }}
                >
                  {currentAct.label}
                </p>
              )}

              {/* Mini body map, always visible even in poor framing. */}
              <div
                className="absolute z-20 rounded-lg bg-black/50 px-3 py-2 pointer-events-none"
                style={{ bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))', left: '16px' }}
              >
                <p className="text-[13px] font-semibold text-white">{bodyMapState.label}</p>
              </div>

              {/* Range gauge readout (numeric; the ring itself is drawn on
                  funCanvasRef, same coordinate transform as the game). */}
              {hud.liveLiftFrac !== null && (
                <div
                  className="absolute z-20 rounded-lg bg-black/50 px-3 py-1 pointer-events-none"
                  style={{ bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))', right: '16px' }}
                >
                  <p className="text-[13px] font-semibold text-white">
                    {Math.round(rangeGaugePercent(hud.liveLiftFrac, 1) ?? 0)}%
                  </p>
                </div>
              )}

              {/* Streak meter dots — "body-warmth" toward the next ice crystal. */}
              <div
                className="absolute z-20 flex items-center gap-1.5 pointer-events-none"
                style={{ top: `calc(${HUD_ROW2_TOP_CSS} + 40px)`, left: '16px' }}
              >
                {Array.from({ length: ZANSKAR_ICE_CROSSING_THEME.streakWindow }, (_, i) => (
                  <span
                    key={i}
                    className="block rounded-full"
                    style={{
                      width: 8, height: 8,
                      background: i < streakState.progress ? '#FFA552' : 'rgba(255,255,255,0.25)',
                    }}
                  />
                ))}
              </div>

              {/* Hip-drop encouragement — display only, throttled by the
                  engine's own repMissed events, never a score input. */}
              {hipMessage && (
                <p className="absolute inset-x-0 bottom-24 z-20 text-center text-[15px] font-semibold text-white bg-black/60 mx-auto max-w-xs rounded-lg py-2 px-3 pointer-events-none">
                  {hipMessage}
                </p>
              )}

              {/* Mute toggle, always visible. */}
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="absolute z-30 rounded-full bg-black/50 px-3 py-1.5 text-[13px] font-semibold text-white"
                style={{ top: 'calc(12px + env(safe-area-inset-top, 0px))', right: '12px' }}
              >
                {muted ? 'Unmute' : 'Mute'}
              </button>
            </>
          )}
        </>
      )}

      {phase === 'done' && funEnabled && endScreenExtra && (
        <div className="absolute inset-x-0 bottom-28 z-30 flex flex-col items-center gap-1 pointer-events-none">
          {endScreenExtra.scarfEarned && (
            <p className="text-[15px] font-black text-[color:var(--gold)]">The Chadar Scarf earned!</p>
          )}
          <p className="text-[13px] text-white/80">
            Best so far: {endScreenExtra.shelf.bestScore} · Crystals collected: {endScreenExtra.shelf.pinsCollected}
          </p>
        </div>
      )}

      {poseLost && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-red-600/90 backdrop-blur-sm text-white text-[14px] font-bold px-4 py-2 rounded-lg shadow-lg pointer-events-none">
          Come back into view
        </div>
      )}
    </div>
  );
}
