'use client';

/**
 * GameLayer — The Bhangra Kickback (NG32 — Bent-Leg Kickback).
 *
 * Phase machine: init → loading → calib → playing → done
 * Mirror convention: CSS scaleX(-1) on canvas; raw lm.x * w in game engine.
 *
 * Phase 3 additions (fun layer + Joint Focus, Sections 5-6): a `GameEventBus`
 * is always created and passed to both engines — the kill switch (`?fun=0`)
 * controls only whether anything LISTENS to it, never whether the engines
 * emit. This keeps the architecture's one-way data flow real: the fun/Joint
 * Focus code reads events and draws a second, purely cosmetic canvas layer;
 * nothing here ever calls back into the activity/calibration engines.
 */

import React, { useEffect, useRef, useState } from 'react';
import { createCalibrationEngine, type CalibrationEngine } from '@/games/bhangra-kickback/calibration';
import {
  createActivityEngine, GAME, REACHABLE_DHOL_BEATS, REP_OPPORTUNITIES_TOTAL,
  _buildBaseSchedule, _buildBaisakhiSchedule,
  type ActivityEngine,
} from '@/games/bhangra-kickback/activity';
import {
  SessionRecorder, downloadSession, countCheck, type RecordedSession,
} from '@/lib/game/session-recorder';
import { cancelAllSpeech, speak, setMuted as setAudioMuted } from '@/games/bhangra-kickback/audio';
import { setReducedMotion as setUiReducedMotion } from '@/games/bhangra-kickback/ui';
import { BONUS_CEILING, TOTAL_CEILING } from '@/games/bhangra-kickback/scoring';
import { TEN_WORLDS_BASE_CEILING } from '@/lib/scoring/ten-worlds-spine';
import { acquireWakeLock, releaseWakeLock } from '@/lib/game/wake-lock';
import type {
  RawGameData, FrameCallback, CalibrationUIState, HUDState, JointCheckItem, NormalizedLandmark,
} from '@/games/bhangra-kickback/types';
import type { GameResult } from '@/lib/game/use-game-store';
import { CalibrationOverlay } from '@/components/games/shared/calibration-overlay-iso';
import ActivityHud from '@/components/games/shared/activity-hud';
import { HUD_BELOW_MESSAGE_PX, HUD_ROW2_TOP_CSS, HUD_SCORE_RIGHT_CSS } from '@/lib/game/hud-regions';
import { BHANGRA_KICKBACK_THEME } from '@/config/games/bhangra-kickback.theme';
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
import { createOrbRuntime, type OrbRuntime } from '@/lib/joint-focus/orb-runtime';
import { withPairsSwapped } from '@/lib/joint-focus/pair-identity';
import { setOrbTonesMuted } from '@/lib/joint-focus/orb-tones';
import { createBhangraOrbRules, bhangraOrbScale } from '@/config/games/bhangra-kickback.orbs';

/** The left/right pairs the Bhangra engine reads — hips and knees. */
const SWAP_PAIRS = [[23, 24], [25, 26]] as const;

type Phase = 'init' | 'loading' | 'calib' | 'playing' | 'done';

const TROPHY_SHELF_GAME_ID = 'bhangra-kickback';

export interface GameLayerProps {
  age: number;
  gender: string;
  onComplete: (result: GameResult) => void;
}

const GAME_NAME = 'The Bhangra Kickback';

export function GameLayer({ onComplete }: GameLayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const funCanvasRef = useRef<HTMLCanvasElement>(null);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => { onCompleteRef.current = onComplete; });

  const [phase, setPhase] = useState<Phase>('init');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [calibUI, setCalibUI] = useState<CalibrationUIState>({
    message: 'Setting up camera…',
    checklist: [],
    jointChecklist: [],
    progress: 0,
    timerText: '',
    showTimeout: false,
  });
  const [hud, setHud] = useState<HUDState>({
    timerText: `${GAME.DURATION_MS / 1000}s`, kicksText: `0/${REP_OPPORTUNITIES_TOTAL}`, streakText: '0',
    beatsText: `0/${REACHABLE_DHOL_BEATS}`, baisakhiBeatActive: false,
    remainingMs: GAME.DURATION_MS, countValue: 0, countTotal: REP_OPPORTUNITIES_TOTAL,
    streakLit: 0, streakSize: GAME.STREAK_WINDOW, bonusCount: 0,
    liveRangeFrac: null, activeLeg: null, restHint: false, kneesSwapped: false,
  });
  const [poseLost, setPoseLost] = useState(false);

  // Fun layer / Joint Focus is present only once per mount, per the kill
  // switch — read once, not re-checked every render.
  const [funEnabled] = useState(() => isFunLayerEnabled());
  const [actState, setActState] = useState<ActBannerState>({ actIndex: 0, showBanner: false });
  const [streakState, setStreakState] = useState<StreakMeterState>({ progress: 0, collections: 0 });
  const [swayMessage, setSwayMessage] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [bodyMapState, setBodyMapState] = useState<BodyMapState>(BODY_MAP_IDLE);
  const [endScreenExtra, setEndScreenExtra] = useState<{ shelf: TrophyShelfRecord; pinEarned: boolean } | null>(null);

  // Tab-hidden auto-pause state, drives the HUD's paused flag.
  const [paused, setPaused] = useState(false);

  // ?debug=1 — diagnostics overlay and window.__KRIYA_DIAG(). Read once.
  const [debugEnabled] = useState(() => {
    try {
      return typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1';
    } catch { return false; }
  });
  // Respected by the cosmetic layer only — never by anything that scores.
  const [reducedMotion] = useState(() => {
    try {
      return typeof window !== 'undefined'
        && typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch { return false; }
  });
  const [cosmeticSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000));

  const mutedRef = useRef(muted);
  useEffect(() => {
    mutedRef.current = muted;
    setAudioMuted(muted); // silences the engine's own sfx/speech too
    setOrbTonesMuted(muted); // and the orb tones
  }, [muted]);
  // Never leak the module-level mute flag into the next mount.
  useEffect(() => () => { setAudioMuted(false); setOrbTonesMuted(false); }, []);
  const reducedMotionRef = useRef(reducedMotion);
  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
    setUiReducedMotion(reducedMotion);
  }, [reducedMotion]);

  // Read-only diagnostics — never read back by any scoring/detection decision.
  const lastRawDataRef = useRef<RawGameData | null>(null);
  const liveRepLogRef = useRef<(() => RawGameData['repLog']) | null>(null);
  // ?debug=1 only: the raw landmark stream of the round, buffered in memory
  // and written out once at the end (see lib/game/session-recorder.ts). A
  // disabled recorder is inert, so a normal session records nothing.
  const recorderRef = useRef<SessionRecorder | null>(null);
  if (recorderRef.current === null) recorderRef.current = new SessionRecorder('bhangra-kickback', debugEnabled);
  const sessionRef = useRef<RecordedSession | null>(null);
  const calibLogRef = useRef<{ atMs: number; message: string }[]>([]);

  // Read fresh each frame by the fun-layer's own rAF loop below — kept out
  // of React state so per-frame updates never trigger a re-render.
  const hudRef = useRef(hud);
  useEffect(() => { hudRef.current = hud; }, [hud]);
  const lastLandmarksRef = useRef<NormalizedLandmark[] | null>(null);
  // When the newest pose sample was taken — the orb layer refuses to draw from a sample > 500 ms old.
  const lastLandmarksAtRef = useRef(0);

  // window.__KRIYA_DIAG() — per-rep log, calibration log, seed and ceilings.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const w = window as unknown as Record<string, unknown>;
    w.__KRIYA_DIAG = () => ({
      game: 'bhangra-kickback',
      seed: cosmeticSeed,
      funEnabled,
      reducedMotion,
      phase,
      ceilings: { base: TEN_WORLDS_BASE_CEILING, bonus: BONUS_CEILING, total: TOTAL_CEILING },
      reachableDholBeats: REACHABLE_DHOL_BEATS,
      creditedRepsTotal: lastRawDataRef.current?.creditedRepsTotal ?? hudRef.current.countValue,
      repOpportunitiesTotal: REP_OPPORTUNITIES_TOTAL,
      calibrationLog: calibLogRef.current,
      repLog: lastRawDataRef.current?.repLog ?? liveRepLogRef.current?.() ?? [],
      rawData: lastRawDataRef.current,
    });
    // ?debug=1 — the recorded session (available once the round has ended).
    if (debugEnabled) {
      w.__KRIYA_SESSION = () => sessionRef.current;
      w.__KRIYA_DOWNLOAD_SESSION = () => (sessionRef.current ? downloadSession(sessionRef.current) : false);
    }
    return () => { delete w.__KRIYA_DIAG; delete w.__KRIYA_SESSION; delete w.__KRIYA_DOWNLOAD_SESSION; };
  }, [cosmeticSeed, funEnabled, reducedMotion, phase, debugEnabled]);

  useEffect(() => {
    let alive = true;
    let activityStarted = false; // G4: a double-tap on Start starts once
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

    // ── Phase 3 fun layer + Joint Focus wiring ──────────────────────────
    // Always created; the kill switch controls only whether the game's own
    // engines are given the bus below and whether the fun-layer rAF loop
    // runs — never whether the engines themselves emit.
    const bus = new GameEventBus();
    const streakMeter = new StreakMeter({
      windowSize: BHANGRA_KICKBACK_THEME.streakWindow,
      maxCollections: BHANGRA_KICKBACK_THEME.maxCollectibles,
    });
    const acts = new ActBannerTracker({
      actStartBoundariesMs: BHANGRA_KICKBACK_THEME.acts.map((a) => a.startMs),
    });
    const particles = new ParticlePool(48);
    const spotlight = new SpotlightRenderer();
    // Green orb / red band — built at calibration (it needs the patient's scale),
    // and only when the fun layer is on. A picture of engine events, never a source of them.
    let orbRuntime: OrbRuntime | null = null;
    // Only genuinely NEW voice lines go through this manager — every sound
    // Section 5 asks for that already has a direct call in activity.ts
    // (mark-appear, scored, incomplete, beat-collected, Baisakhi start,
    // complete chime) keeps firing from there unchanged, so wiring the same
    // sound here too would double-play it. No assetUrl anywhere yet (Q5) —
    // every key falls back to the existing speak()/tone helpers.
    const audioManager = new AudioManager({
      assets: {
        [BHANGRA_KICKBACK_THEME.voiceLineKeys.actChange]: {
          kind: 'voice',
          synthFallback: () => { if (!mutedRef.current) speak('A new part of the practice begins.', 'normal'); },
        },
        [BHANGRA_KICKBACK_THEME.voiceLineKeys.swayReminder]: {
          kind: 'voice',
          synthFallback: () => { if (!mutedRef.current) speak('Hold your chair for balance.', 'normal'); },
        },
        collect: {
          kind: 'sfx',
          synthFallback: () => {}, // sfxBeatCollected() already fires directly from activity.ts
        },
      },
    });

    if (funEnabled) {
      bus.on('phaseChanged', (p) => {
        const next = acts.update(p.phaseIndex * 10000);
        setActState(next);
        if (next.showBanner) audioManager.play(BHANGRA_KICKBACK_THEME.voiceLineKeys.actChange);
      });
      bus.on('repScored', () => {
        streakMeter.onClean(); // the burst itself now bursts from the orb (orb-runtime.ts)
      });
      bus.on('repMissed', () => { streakMeter.onMiss(); });
      streakMeter.onEvent((e) => {
        setStreakState(streakMeter.state);
        if (e.type === 'filled') audioManager.play('collect'); // no-op fallback; sfxBeatCollected already played
      });
      bus.on('sideCalled', (p) => {
        setBodyMapState(bodyMapStateFor(
          BHANGRA_KICKBACK_THEME.jointMap[p.side].bodyRegions,
          BHANGRA_KICKBACK_THEME.jointMap[p.side].bodyLabel,
        ));
      });
      bus.on('specialEnd', () => { setBodyMapState(BODY_MAP_IDLE); });
      bus.on('swayWarning', () => {
        audioManager.play(BHANGRA_KICKBACK_THEME.voiceLineKeys.swayReminder);
        setSwayMessage('Hold your chair for balance');
        setTimeout(() => { if (alive) setSwayMessage(null); }, 3000);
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
          const activeLeg = hudRef.current.activeLeg;
          // The engine's own knee assignment (it corrects a transient LEFT/RIGHT label swap).
          const swapped = hudRef.current.kneesSwapped;
          if (lm && activeLeg) {
            const hipIdx = activeLeg === 'RIGHT' ? 24 : 23;
            const kneeIdx = activeLeg === 'RIGHT' ? 26 : 25;
            const jointIds = BHANGRA_KICKBACK_THEME.jointMap[activeLeg].spotlightJointIds;
            const view = withPairsSwapped(lm, SWAP_PAIRS, swapped);
            const samples = [
              { jointId: jointIds[0], x: view[hipIdx]?.x ?? 0, y: view[hipIdx]?.y ?? 0, visibility: view[hipIdx]?.visibility ?? 0 },
              { jointId: jointIds[1], x: view[kneeIdx]?.x ?? 0, y: view[kneeIdx]?.y ?? 0, visibility: view[kneeIdx]?.visibility ?? 0 },
            ];
            const rendered = spotlight.update(performance.now(), jointIds, samples);
            for (const r of rendered) {
              const cx = r.x * canvas.width;
              const cy = r.y * canvas.height;
              ctx.save();
              ctx.globalAlpha = r.alpha;
              ctx.beginPath();
              ctx.arc(cx, cy, Math.max(10, canvas.width * 0.02), 0, Math.PI * 2);
              ctx.strokeStyle = '#00E5CC';
              ctx.lineWidth = 3;
              if (!reducedMotionRef.current) {
                ctx.shadowColor = '#00E5CC';
                ctx.shadowBlur = 12;
              }
              ctx.stroke();
              ctx.restore();
            }
          }
          if (orbRuntime) {
            const sample = lm
              ? { lm: withPairsSwapped(lm, SWAP_PAIRS, swapped), atMs: lastLandmarksAtRef.current }
              : null;
            orbRuntime.frame(ctx, canvas.width, canvas.height, performance.now(), sample);
          }
          if (!reducedMotionRef.current) particles.update(16);
          if (!reducedMotionRef.current) particles.forEachActive((p) => {
            ctx.save();
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = '#E8B04B';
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
        deliver(null, ctx, canvas.width, canvas.height);
        lastDetectionTime = now;
        return;
      }

      try {
        const result = poseLandmarker.detectForVideo(video, now);
        let fresh = false;
        if (result?.landmarks?.length > 0) { lastLandmarks = result.landmarks[0]; fresh = true; }
        lastLandmarksRef.current = fresh ? lastLandmarks : null; // read-only, for the fun-layer rAF loop only
        if (fresh) lastLandmarksAtRef.current = now;
        deliver(fresh ? lastLandmarks : null, ctx, canvas.width, canvas.height);
      } catch {
        deliver(null, ctx, canvas.width, canvas.height);
      }
      lastDetectionTime = now;
    }

    // Hands one detection sample to the engine's frame handler. The recorder
    // (debug only; inert otherwise) sees the same sample first, purely to
    // buffer it — it never touches engine state.
    function deliver(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
      recorderRef.current?.frame(lm, w, h);
      frameCallback?.(lm, ctx, w, h);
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

    // Camera lost mid-session: the video track 'ended' (unplugged, revoked,
    // taken by another app). Pause the engine and offer a gentle Retry.
    let trackEndedCleanup: (() => void) | null = null;
    function detachTrackListener() {
      if (trackEndedCleanup) { trackEndedCleanup(); trackEndedCleanup = null; }
    }
    function attachTrackListener(s: MediaStream) {
      detachTrackListener();
      const track = s.getVideoTracks?.()[0];
      if (!track) return;
      const onEnded = () => {
        if (!alive) return;
        engines.activity?.pause();
        setCameraError('The camera stopped — check it and tap Retry.');
        recorderRef.current?.event('pause');
      };
      track.addEventListener('ended', onEnded);
      trackEndedCleanup = () => track.removeEventListener('ended', onEnded);
    }

    function finishGame(rawData: RawGameData) {
      if (!alive) return;
      stopDetLoop();
      void releaseWakeLock();
      detachTrackListener();
      lastRawDataRef.current = rawData; // read-only, for window.__KRIYA_DIAG()
      if (debugEnabled) {
        // Write the buffered stream out once, now — never while playing.
        const rec = recorderRef.current;
        rec?.end();
        sessionRef.current = rec?.toSession(rawData) ?? null;
        if (sessionRef.current) downloadSession(sessionRef.current);
      }
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      cancelAllSpeech();
      // rawScore: percentage of the ACTUAL reachable ceiling for the store,
      // derived from the same scoring.ts constants the report uses (base
      // TEN_WORLDS_BASE_CEILING + BONUS_CEILING) — never a hard-coded divisor.
      // Real Ten Worlds pipeline is computed in ReportView via computeBhangraKickbackScore.
      const totalPoints = rawData.baseScore + rawData.bonusScore;
      const rawScore = Math.round(Math.min(100, Math.max(0, (totalPoints / TOTAL_CEILING) * 100)));
      setPhase('done');
      if (funEnabled) {
        const pinEarned = rawData.dholBeatsCollected >= BHANGRA_KICKBACK_THEME.turbanPinThreshold;
        try {
          const shelf = recordRun(TROPHY_SHELF_GAME_ID, { score: rawScore, pinsEarnedThisRun: pinEarned ? 1 : 0 });
          setEndScreenExtra({ shelf, pinEarned });
        } catch {
          setEndScreenExtra({ shelf: getTrophyShelf(TROPHY_SHELF_GAME_ID), pinEarned });
        }
      }
      onCompleteRef.current({
        rawScore,
        duration: GAME.DURATION_MS / 1000,
        rawData: rawData as unknown as Record<string, unknown>,
      });
    }

    engines.calib = createCalibrationEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onMessageUpdate: msg => {
        if (!alive) return;
        setCalibUI(p => ({ ...p, message: msg }));
        // Read-only calibration log for window.__KRIYA_DIAG().
        const log = calibLogRef.current;
        if (log.length === 0 || log[log.length - 1].message !== msg) {
          log.push({ atMs: Math.round(performance.now()), message: msg });
          if (log.length > 40) log.shift();
        }
      },
      onChecklistUpdate: items => { if (alive) setCalibUI(p => ({ ...p, checklist: items })); },
      onJointChecklistUpdate: (items: JointCheckItem[]) => { if (alive) setCalibUI(p => ({ ...p, jointChecklist: items })); },
      onProgressUpdate: frac => { if (alive) setCalibUI(p => ({ ...p, progress: frac })); },
      onTimerUpdate: text => { if (alive) setCalibUI(p => ({ ...p, timerText: text })); },
      onTimeout: () => { if (alive) setCalibUI(p => ({ ...p, showTimeout: true })); },
      onComplete: (calData) => {
        if (!alive || activityStarted) return; // G4: double-tap guard
        activityStarted = true;
        setPhase('playing');
        if (funEnabled) speak('Let\'s dance!', 'normal');
        recorderRef.current?.begin(calData, { base: _buildBaseSchedule(), baisakhi: _buildBaisakhiSchedule() });
        if (funEnabled) {
          orbRuntime = createOrbRuntime({
            bus, rules: createBhangraOrbRules(calData), scale: bhangraOrbScale(calData),
            reducedMotion: () => reducedMotionRef.current, isMuted: () => mutedRef.current, particles,
          });
        }
        void acquireWakeLock();
        engines.activity!.startGame(calData);
        if (funEnabled) { animFrameId = requestAnimationFrame(funRenderLoop); }
      },
    }, bus);

    engines.activity = createActivityEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop: stopDetLoop,
      onHUDUpdate: hudState => { if (alive) setHud(hudState); },
      onPoseLost: lost => { if (alive) setPoseLost(lost); },
      onComplete: rawData => { if (alive) finishGame(rawData); },
      orbsActive: funEnabled, // the orb replaces the engine's own kick marker
    }, bus);
    liveRepLogRef.current = () => engines.activity?.getRawData().repLog ?? [];

    // Tab-hidden auto-pause — this layer only. Wires to the engine's
    // idempotent pause()/resume(), so a fast tab switch cannot lose a cue.
    function onVisibilityChange() {
      if (!engines.activity) return;
      if (document.hidden) { engines.activity.pause(); recorderRef.current?.event('pause'); setPaused(true); }
      else { engines.activity.resume(); recorderRef.current?.event('resume'); setPaused(false); }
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
        attachTrackListener(stream);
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
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        if (!alive) return;
        setPhase('calib');
        setCalibUI({
          message: 'Turn side-on to the camera, facing the left edge of your screen, with support like a wall or chair nearby — hips, knees and ankles in frame',
          checklist: [],
          jointChecklist: [],
          progress: 0,
          timerText: '',
          showTimeout: false,
        });
        engines.calib!.start();
      } catch (err) {
        console.error('[BhangraKickback] Init failed:', err);
        if (alive) setCameraError('We could not reach the camera. Please allow camera access, then tap Retry.');
      }
    }

    init();
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      detachTrackListener();
      void releaseWakeLock();
      liveRepLogRef.current = null;
      engines.activity?.stop();
      stopDetLoop();
      if (animFrameId !== null) { cancelAnimationFrame(animFrameId); animFrameId = null; }
      orbRuntime?.dispose();
      bus.removeAllListeners();
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, [funEnabled]); // eslint-disable-line react-hooks/exhaustive-deps

  const showCalibOverlay = phase === 'init' || phase === 'loading' || phase === 'calib';
  const showHUD = phase === 'playing';
  const currentAct = BHANGRA_KICKBACK_THEME.acts[actState.actIndex];
  // ?debug=1 "count check": read from the per-rep log — the same log the score
  // is built from — so a person doing the activity sees, cue by cue, whether
  // the rep they just did was credited.
  const check = debugEnabled ? countCheck(lastRawDataRef.current?.repLog ?? liveRepLogRef.current?.() ?? []) : null;

  return (
    <div className="relative w-full bg-black overflow-hidden" style={{ height: '100dvh' }}>

      {cameraError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0A0E17] z-50 gap-5 px-6">
          <p role="alert" className="text-amber-300 text-[18px] text-center max-w-xs leading-relaxed">
            <span aria-hidden="true">⚠ </span>{cameraError}
          </p>
          <button type="button"
            onClick={() => { if (typeof window !== 'undefined') window.location.reload(); }}
            className="px-6 py-3 rounded-lg bg-accent-teal text-[#0A0E17] font-bold text-[18px]">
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
                  className="rounded-full px-3 py-1 text-[18px] font-semibold"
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
            durationMs={GAME.DURATION_MS}
            phase={{ label: 'Streak', count: hud.streakSize, lit: hud.streakLit }}
            score={null}
            tally={{ value: hud.countValue, total: hud.countTotal, label: 'kicks' }}
            chips={[{ id: 'bonus', count: hud.bonusCount, label: 'Dhol beat', tone: 'gain' }]}
            paused={paused}
            scoreRightCss={HUD_SCORE_RIGHT_CSS}
            row2TopCss={HUD_ROW2_TOP_CSS}
            belowMessageTopCss={`calc(${HUD_BELOW_MESSAGE_PX}px + env(safe-area-inset-top, 0px))`}
          />
          {hud.restHint && (
            <p
              className="absolute left-1/2 -translate-x-1/2 z-20 text-[18px] font-semibold text-center pointer-events-none px-4"
              style={{ top: `calc(${HUD_BELOW_MESSAGE_PX + 110}px + env(safe-area-inset-top, 0px))`, color: 'var(--gold)' }}
            >
              Lower your leg all the way down, then kick back again
            </p>
          )}
          {hud.baisakhiBeatActive && (
            <p
              className="absolute left-1/2 -translate-x-1/2 z-20 text-[18px] font-black uppercase tracking-widest pointer-events-none"
              style={{ top: `calc(${HUD_BELOW_MESSAGE_PX + 44}px + env(safe-area-inset-top, 0px))`, color: 'var(--gold)' }}
            >
              Baisakhi Beat
            </p>
          )}

          {funEnabled && (
            <>
              {/* Section 5.1 — LEFT/RIGHT indicator, from the person's own POV
                  (the video/canvas are CSS-mirrored, so "their left" is drawn
                  on their left — no extra flip needed here). */}
              {hud.activeLeg && (
                <div
                  className="absolute z-20 flex items-center gap-2 pointer-events-none"
                  style={{
                    top: `calc(${HUD_BELOW_MESSAGE_PX + 70}px + env(safe-area-inset-top, 0px))`,
                    [hud.activeLeg === 'LEFT' ? 'left' : 'right']: '16px',
                  }}
                >
                  <span className="text-[18px] font-black text-white bg-black/50 rounded-lg px-3 py-1.5">
                    {hud.activeLeg === 'LEFT' ? '← LEFT' : 'RIGHT →'}
                  </span>
                </div>
              )}

              {/* Section 5.2 — act banner (visual only; timings are the
                  frozen 0/10000/20000 boundaries, Q2). */}
              {actState.showBanner && currentAct && (
                <p
                  className="absolute inset-x-0 top-1/3 z-20 text-center text-[20px] font-black uppercase tracking-widest text-white pointer-events-none"
                  style={{ textShadow: '0 2px 12px rgba(0,0,0,0.8)' }}
                >
                  {currentAct.label}
                </p>
              )}

              {/* Section 6 — mini body map, always visible even in poor framing. */}
              <div
                className="absolute z-20 rounded-lg bg-black/50 px-3 py-2 pointer-events-none"
                style={{ bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))', left: '16px' }}
              >
                <p className="text-[18px] font-semibold text-white">{bodyMapState.label}</p>
              </div>

              {/* Section 6 — range gauge readout (numeric; the ring itself is
                  drawn on funCanvasRef, same coordinate transform as the game). */}
              {hud.liveRangeFrac !== null && (
                <div
                  className="absolute z-20 rounded-lg bg-black/50 px-3 py-1 pointer-events-none"
                  style={{ bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))', right: '16px' }}
                >
                  <p className="text-[18px] font-semibold text-white">
                    {Math.round(rangeGaugePercent(hud.liveRangeFrac, 1) ?? 0)}%
                  </p>
                </div>
              )}

              {/* Section 5.3 — streak meter dots. */}
              <div
                className="absolute z-20 flex items-center gap-1.5 pointer-events-none"
                style={{ top: `calc(${HUD_ROW2_TOP_CSS} + 40px)`, left: '16px' }}
              >
                {Array.from({ length: BHANGRA_KICKBACK_THEME.streakWindow }, (_, i) => (
                  <span
                    key={i}
                    className="block rounded-full"
                    style={{
                      width: 8, height: 8,
                      background: i < streakState.progress ? '#22C55E' : 'rgba(255,255,255,0.25)',
                    }}
                  />
                ))}
              </div>

              {/* Section 5.8 — sway reminder: display only, throttled by the
                  engine's own 8s emit gate, never a score input. */}
              {swayMessage && (
                <p
                  className="absolute inset-x-0 bottom-24 z-20 text-center text-[18px] font-semibold text-white bg-black/60 mx-auto max-w-xs rounded-lg py-2 px-3 pointer-events-none"
                >
                  {swayMessage}
                </p>
              )}

              {/* Mute toggle, always visible (Section 5.7). */}
              <button
                type="button"
                onClick={() => { const next = !muted; setMuted(next); setAudioMuted(next); cancelAllSpeech(); }}
                className="absolute z-30 rounded-full bg-black/50 px-3 py-1.5 text-[18px] font-semibold text-white"
                style={{ top: 'calc(12px + env(safe-area-inset-top, 0px))', right: '12px' }}
              >
                {muted ? 'Unmute' : 'Mute'}
              </button>
            </>
          )}
        </>
      )}

      {phase === 'done' && funEnabled && endScreenExtra && (
        <div className="absolute inset-x-4 bottom-28 z-30 flex flex-col items-center gap-1 rounded-xl bg-black/70 px-4 py-3 text-center pointer-events-none">
          {endScreenExtra.pinEarned && (
            <p className="text-[18px] font-black text-[color:var(--gold)]">The Bhangra Turban Pin earned!</p>
          )}
          <p className="text-[18px] text-white/80">
            Best so far: {endScreenExtra.shelf.bestScore} · Pins collected: {endScreenExtra.shelf.pinsCollected}
          </p>
          <p className="text-[18px] text-white/80">Perform again to beat your best.</p>
        </div>
      )}

      {/* ?debug=1 — diagnostics overlay (exempt from the 18px rule). Read-only;
          window.__KRIYA_DIAG() returns the same data plus the full logs. */}
      {debugEnabled && (
        <>
        <pre
          className="absolute z-40 rounded bg-black/75 px-2 py-1.5 text-[11px] leading-tight text-[#7CFFB2] pointer-events-none"
          style={{ top: 'calc(56px + env(safe-area-inset-top, 0px))', left: '8px', maxWidth: '62%' }}
        >
{`cue #      ${check?.cueNumber ?? 1}   credited ${check?.credited ?? 0}   missed ${check?.faulted ?? 0}
last rep   ${check?.last ?? '-'}
phase      ${phase}
fun        ${funEnabled ? 'on' : 'off (?fun=0)'}
seed       ${cosmeticSeed}
reduced    ${reducedMotion}
paused     ${paused}
remaining  ${Math.round(hud.remainingMs)}ms
kicks      ${hud.kicksText}
streak     ${hud.streakText}
beats      ${hud.beatsText}
leg        ${hud.activeLeg ?? '-'}
range      ${hud.liveRangeFrac === null ? '-' : `${Math.round(hud.liveRangeFrac * 100)}%`}
ceilings   ${TEN_WORLDS_BASE_CEILING}/${BONUS_CEILING}/${TOTAL_CEILING}
reps       ${lastRawDataRef.current?.repLog.length ?? 0} logged
__KRIYA_DIAG() for the full dump`}
        </pre>
        {phase === 'done' && sessionRef.current && (
          <button
            type="button"
            onClick={() => { if (sessionRef.current) downloadSession(sessionRef.current); }}
            className="absolute z-40 rounded bg-black/75 px-3 py-2 font-semibold text-[#7CFFB2]"
            style={{ bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))', left: '8px', fontSize: 14 }}
          >
            Download session ({sessionRef.current.frames.length} frames)
          </button>
        )}
        </>
      )}

      {poseLost && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-amber-700/90 backdrop-blur-sm text-white text-[18px] font-bold px-4 py-2 rounded-lg shadow-lg pointer-events-none">
          Step back into view — we will carry on
        </div>
      )}
    </div>
  );
}
