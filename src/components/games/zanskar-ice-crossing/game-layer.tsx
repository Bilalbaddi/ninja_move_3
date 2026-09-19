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
import {
  createActivityEngine, GAME, REACHABLE_FROZEN_MARCHES, type ActivityEngine,
} from '@/games/zanskar-ice-crossing/activity';
import { cancelAllSpeech, speak, setMuted as setAudioMuted, preloadAudioAssets, sfxActChange } from '@/games/zanskar-ice-crossing/audio';
import { TEN_WORLDS_BASE_CEILING } from '@/lib/scoring/ten-worlds-spine';
import { BONUS_CEILING, REACHABLE_CRYSTALS } from '@/games/zanskar-ice-crossing/scoring';
import { acquireWakeLock, releaseWakeLock } from '@/lib/game/wake-lock';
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
import { arcFillFrom, drawRangeArc } from '@/lib/joint-focus/range-arc';
import { createWorldRuntime, type WorldRuntime } from '@/lib/fun/scene/world-runtime';
import { isSceneEnabled } from '@/lib/fun/scene/scene-flag';
import { WorldOverlay } from '@/components/games/shared/world/world-overlay';
import { WorldEndScreen } from '@/components/games/shared/world/end-screen';
import { useWorldUi } from '@/components/games/shared/world/use-world-ui';
import { createOrbRuntime, type OrbRuntime } from '@/lib/joint-focus/orb-runtime';
import { setOrbTonesMuted } from '@/lib/joint-focus/orb-tones';
import { withPairsSwapped } from '@/lib/joint-focus/pair-identity';
import { createZanskarOrbRules, zanskarOrbScale } from '@/config/games/zanskar-ice-crossing.orbs';
import { bodyMapStateFor, BODY_MAP_IDLE, type BodyMapState } from '@/lib/joint-focus/body-map';

/** Every left/right pair the engine reads — shoulders, hips, knees, ankles. */
const SWAP_PAIRS = [[11, 12], [23, 24], [25, 26], [27, 28]] as const;
const swappedView = <T,>(lm: readonly T[], swapped: boolean): readonly T[] => withPairsSwapped(lm, SWAP_PAIRS, swapped);

type Phase = 'init' | 'loading' | 'calib' | 'playing' | 'done';

const TROPHY_SHELF_GAME_ID = 'zanskar-ice-crossing';

/** Derived total ceiling — never a stale hard-coded literal (see scoring.ts's
 *  own doc comment on why BONUS_CEILING is 76, not the spec's nominal 84). */
const TOTAL_CEILING = TEN_WORLDS_BASE_CEILING + BONUS_CEILING;

/** Camera-stopped copy (G3) — encouraging, never an error code. */
export const CAMERA_LOST_MESSAGE = 'The camera stopped — check it and tap Retry';
/** Timeout tip shown on the calibration timeout screen (asserted in tests). */
export const CALIBRATION_TIMEOUT_TIP =
  'Place the phone on the floor to your side, about 2 metres away. Lie on your back, knees bent, and lift your hips.';

const AMBER = '#E8B04B';
const ICE = '#7DD8F0';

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
    timerText: `${GAME.DURATION_MS / 1000}s`, marchesText: `0/${GAME.BASE_MARCH_COUNT}`, streakText: '0',
    crystalsText: `0/${GAME.MAX_CRYSTALS}`, frozenCrossingActive: false,
    remainingMs: GAME.DURATION_MS, countValue: 0, countTotal: GAME.BASE_MARCH_COUNT,
    streakLit: 0, streakSize: GAME.STREAK_WINDOW, bonusCount: 0,
    liveLiftFrac: null, activeSide: null, hipLineDown: false, kneesSwapped: false,
  });
  const [poseLost, setPoseLost] = useState(false);
  const [cameraLost, setCameraLost] = useState(false);

  const [funEnabled] = useState(() => isFunLayerEnabled());
  const [actState, setActState] = useState<ActBannerState>({ actIndex: 0, showBanner: false });
  const [streakState, setStreakState] = useState<StreakMeterState>({ progress: 0, collections: 0 });
  const [hipMessage, setHipMessage] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [bodyMapState, setBodyMapState] = useState<BodyMapState>(BODY_MAP_IDLE);
  const [endScreenExtra, setEndScreenExtra] = useState<{
    shelf: TrophyShelfRecord; scarfEarned: boolean; crystals: number; score: number; isNewBest: boolean;
  } | null>(null);
  const worldUi = useWorldUi();
  const [sceneEnabled] = useState(() => isSceneEnabled());
  const pendingResultRef = useRef<GameResult | null>(null);
  const deliveredRef = useRef(false);

  // ?debug=1 — the diagnostics overlay and window.__KRIYA_DIAG(). Read once.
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
  /** One seed per run, printed in the diagnostics dump so a session can be
   *  identified/reproduced. Never read by anything that scores. */
  const [runSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000));

  const mutedRef = useRef(muted);
  useEffect(() => { mutedRef.current = muted; setAudioMuted(muted); setOrbTonesMuted(muted); }, [muted]);
  // Never leak the module-level orb mute flag into the next mount.
  useEffect(() => () => setOrbTonesMuted(false), []);

  const hudRef = useRef(hud);
  useEffect(() => { hudRef.current = hud; }, [hud]);
  const lastLandmarksRef = useRef<NormalizedLandmark[] | null>(null);
  // When the newest pose sample was taken — the orb layer refuses to draw from a sample > 500 ms old.
  const lastLandmarksAtRef = useRef(0);
  const reducedMotionRef = useRef(reducedMotion);
  useEffect(() => { reducedMotionRef.current = reducedMotion; }, [reducedMotion]);

  // Read-only diagnostics state — written on completion / during calibration,
  // never read back by any scoring or detection decision.
  const lastRawDataRef = useRef<RawGameData | null>(null);
  const calibLogRef = useRef<{ atMs: number; message: string }[]>([]);

  // window.__KRIYA_DIAG() — per-rep log, calibration log, seed and ceilings.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const w = window as unknown as Record<string, unknown>;
    w.__KRIYA_DIAG = () => ({
      game: 'zanskar-ice-crossing',
      seed: runSeed,
      funEnabled,
      reducedMotion,
      phase,
      ceilings: { base: TEN_WORLDS_BASE_CEILING, bonus: BONUS_CEILING, total: TOTAL_CEILING },
      baseMarches: GAME.BASE_MARCH_COUNT,
      reachableCrystals: REACHABLE_CRYSTALS,
      reachableFrozenMarches: REACHABLE_FROZEN_MARCHES,
      calibrationLog: calibLogRef.current,
      repLog: lastRawDataRef.current?.repLog ?? [],
      rawData: lastRawDataRef.current,
    });
    return () => { delete w.__KRIYA_DIAG; };
  }, [runSeed, funEnabled, reducedMotion, phase]);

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
    let roundStarted               = false;
    let cameraGone                 = false;
    let trackEndedCleanup: (() => void) | null = null;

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
    // The painted world: reacts to the same bus events, draws behind the spotlight/orbs/particles.
    let world: WorldRuntime | null = null;
    if (funEnabled) {
      world = createWorldRuntime({
        bus, scene: ZANSKAR_ICE_CROSSING_THEME.scene, particles,
        reducedMotion: () => reducedMotionRef.current, sceneEnabled,
        getJoint: () => {
          const lm = lastLandmarksRef.current; const side = hudRef.current.activeSide;
          if (!lm || !side) return null;
          const k = swappedView(lm, hudRef.current.kneesSwapped)[side === 'left' ? 25 : 26];
          return k ? { x: k.x, y: k.y } : null;
        },
        onCaption: worldUi.onCaption, onCollectArrive: worldUi.onCollectArrive,
        cosmeticSeed: runSeed,
      });
    }
    // Green orb / red hip line — built at calibration (it needs the patient's scale),
    // and only when the fun layer is on. A picture of engine events, never a source of them.
    let orbRuntime: OrbRuntime | null = null;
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
        if (next.showBanner) {
          sfxActChange(); // a distinct sting for the act change, then the voice line
          audioManager.play(ZANSKAR_ICE_CROSSING_THEME.voiceLineKeys.actChange);
        }
      });
      bus.on('repScored', () => {
        streakMeter.onClean(); // the burst itself now bursts from the orb (orb-runtime.ts)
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
      bus.on('specialEnd', () => {
        setBodyMapState(BODY_MAP_IDLE);
        speak('The wind eases. First light on the gorge.', 'normal'); // pre-recorded line: the special moment has ended
      });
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
          world?.frame(ctx, canvas.width, canvas.height, performance.now());
          const activeSide = hudRef.current.activeSide;
          // The engine's own left/right assignment (it corrects a transient label swap).
          const swapped = hudRef.current.kneesSwapped;
          if (lm && activeSide) {
            const kneeIdx = activeSide === 'left' ? 25 : 26;
            const jointIds = ZANSKAR_ICE_CROSSING_THEME.jointMap[activeSide].spotlightJointIds;
            const view = swappedView(lm, swapped);
            const samples = [
              { jointId: jointIds[0], x: view[kneeIdx]?.x ?? 0, y: view[kneeIdx]?.y ?? 0, visibility: view[kneeIdx]?.visibility ?? 0 },
            ];
            const rendered = spotlight.update(performance.now(), jointIds, samples);
            for (const r of rendered) {
              const cx = r.x * canvas.width;
              const cy = r.y * canvas.height;
              ctx.save();
              ctx.globalAlpha = r.alpha;
              ctx.beginPath();
              ctx.arc(cx, cy, Math.max(10, canvas.width * 0.02), 0, Math.PI * 2);
              ctx.strokeStyle = ZANSKAR_ICE_CROSSING_THEME.scene.spotlightColor;
              ctx.lineWidth = 3;
              // prefers-reduced-motion: a plain ring, no glow.
              if (!reducedMotionRef.current) {
                ctx.shadowColor = ZANSKAR_ICE_CROSSING_THEME.scene.spotlightColor;
                ctx.shadowBlur = 12;
              }
              ctx.stroke();
              ctx.restore();
            }
            // The arc beside the working knee — the engine's own live lift fraction, unchanged.
            const fill = arcFillFrom(hudRef.current.liveLiftFrac);
            const knee = rendered[0];
            if (fill !== null && knee) {
              drawRangeArc(ctx, knee.x * canvas.width, knee.y * canvas.height, canvas.width * 0.045, fill,
                ZANSKAR_ICE_CROSSING_THEME.scene.spotlightColor, knee.alpha, reducedMotionRef.current);
            }
          }
          if (orbRuntime) {
            const sample = lm
              ? { lm: swappedView(lm, swapped), atMs: lastLandmarksAtRef.current }
              : null;
            orbRuntime.frame(ctx, canvas.width, canvas.height, performance.now(), sample);
          }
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
        if (fresh) lastLandmarksAtRef.current = now;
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
      void releaseWakeLock();
      lastRawDataRef.current = rawData; // read-only, for window.__KRIYA_DIAG()
      // rawScore: simple percentage of the ACTUAL reachable ceiling for the
      // store — derived from the same scoring.ts constants the report uses,
      // never a hard-coded divisor. Real Ten Worlds pipeline is computed in
      // ReportView via computeZanskarIceCrossingScore.
      const totalPoints = rawData.baseScore + rawData.bonusScore;
      const rawScore = Math.round(Math.min(100, Math.max(0, (totalPoints / TOTAL_CEILING) * 100)));
      setPhase('done');
      const result: GameResult = {
        rawScore,
        duration: GAME.DURATION_MS / 1000,
        rawData: rawData as unknown as Record<string, unknown>,
      };
      if (funEnabled) {
        const scarfEarned = rawData.iceCrystalsCollected >= ZANSKAR_ICE_CROSSING_THEME.chadarScarfThreshold;
        const prevBest = getTrophyShelf(TROPHY_SHELF_GAME_ID).bestScore;
        let shelf: TrophyShelfRecord;
        try {
          shelf = recordRun(TROPHY_SHELF_GAME_ID, { score: rawScore, pinsEarnedThisRun: scarfEarned ? 1 : 0 });
        } catch {
          shelf = getTrophyShelf(TROPHY_SHELF_GAME_ID);
        }
        setEndScreenExtra({ shelf, scarfEarned, crystals: rawData.iceCrystalsCollected, score: rawScore, isNewBest: rawScore > prevBest });
        // The end screen is shown first; the results card follows when it hands over.
        pendingResultRef.current = result;
        return;
      }
      onCompleteRef.current(result);
    }

    engines.calib = createCalibrationEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop:  stopDetLoop,
      onMessageUpdate:   msg   => {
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
      onProgressUpdate:  frac  => { if (alive) setCalibUI(p => ({ ...p, progress: frac })); },
      onTimerUpdate:     text  => { if (alive) setCalibUI(p => ({ ...p, timerText: text })); },
      onTimeout:         ()    => { if (alive) setCalibUI(p => ({ ...p, showTimeout: true })); },
      onComplete: (calData) => {
        if (!alive || roundStarted) return; // G4 — start exactly once
        roundStarted = true;
        setPhase('playing');
        if (funEnabled) {
          orbRuntime = createOrbRuntime({
            bus, rules: createZanskarOrbRules(calData), scale: zanskarOrbScale(calData),
            reducedMotion: () => reducedMotionRef.current, isMuted: () => mutedRef.current, particles,
          });
        }
        void acquireWakeLock();
        if (funEnabled) speak('Lift your hips — let\'s cross the ice.', 'normal');
        engines.activity!.startGame(calData);
        if (funEnabled) { world?.start(performance.now()); animFrameId = requestAnimationFrame(funRenderLoop); }
      },
    }, bus);

    engines.activity = createActivityEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop:  stopDetLoop,
      onHUDUpdate: hudState => { if (alive) setHud(hudState); },
      onPoseLost:  lost     => { if (alive) setPoseLost(lost); },
      onComplete:  rawData  => { if (alive) finishGame(rawData); },
      orbsActive: funEnabled, // the orb layer draws the hip line + knee target
    }, bus);

    // Tab-hidden auto-pause — THIS game's own layer only (never the shared
    // shell). Wires straight to the activity engine's existing pause()/
    // resume(), which is idempotent, so a double-fire from a fast tab
    // switch cannot lose or double a cue.
    function onVisibilityChange() {
      if (!engines.activity) return;
      if (document.hidden) engines.activity.pause();
      else if (!cameraGone) engines.activity.resume(); // a lost camera stays paused until Retry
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
        // G3 — the camera stopped mid-session (unplugged, revoked, taken by
        // another app): pause, say so kindly, offer Retry.
        const tracks = stream?.getVideoTracks?.() ?? [];
        const onTrackEnded = () => {
          if (!alive) return;
          cameraGone = true;
          engines.activity?.pause();
          cancelAllSpeech();
          setCameraLost(true);
        };
        tracks.forEach((t) => t.addEventListener('ended', onTrackEnded));
        trackEndedCleanup = () => tracks.forEach((t) => t.removeEventListener('ended', onTrackEnded));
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

    preloadAudioAssets(); // the real audio files load during calibration
    init();
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      trackEndedCleanup?.();
      trackEndedCleanup = null;
      void releaseWakeLock();
      engines.activity?.stop();
      stopDetLoop();
      if (animFrameId !== null) { cancelAnimationFrame(animFrameId); animFrameId = null; }
      orbRuntime?.dispose();
      world?.dispose();
      bus.removeAllListeners();
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, [funEnabled]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Hands the finished round to the parent (the results card) — once, after the end screen. */
  function deliverResult(): void {
    if (deliveredRef.current) return;
    const r = pendingResultRef.current;
    if (!r) return;
    deliveredRef.current = true;
    onCompleteRef.current(r);
  }

  const showCalibOverlay = phase === 'init' || phase === 'loading' || phase === 'calib';
  const showHUD          = phase === 'playing';
  const currentAct = ZANSKAR_ICE_CROSSING_THEME.acts[actState.actIndex];
  const elapsedMs = GAME.DURATION_MS - hud.remainingMs;

  // Body map: hips below the bridge line shade the hips (display only, driven
  // by the same hysteresis-smoothed hud.hipLineDown signal as the status chip).
  const bodyMapShown: BodyMapState = hud.hipLineDown
    ? bodyMapStateFor(
        [...ZANSKAR_ICE_CROSSING_THEME.hipsDownBodyMap.bodyRegions],
        ZANSKAR_ICE_CROSSING_THEME.hipsDownBodyMap.bodyLabel,
      )
    : bodyMapState;

  return (
    <div className="relative w-full bg-black overflow-hidden" style={{ height: '100dvh' }}>

      {(cameraError || cameraLost) && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center bg-[#0A0E17] z-50 gap-5 px-6"
          role="alert"
        >
          <p className="text-[20px] text-center max-w-xs leading-relaxed font-semibold" style={{ color: '#FFD27A' }}>
            <span aria-hidden="true">⚠ </span>
            {cameraLost ? CAMERA_LOST_MESSAGE : cameraError}
          </p>
          <button type="button"
            onClick={() => { if (typeof window !== 'undefined') window.location.reload(); }}
            className="px-6 py-2.5 rounded-lg bg-accent-teal text-[#0A0E17] font-bold text-[18px]">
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

      {showCalibOverlay && !cameraError && !cameraLost && (
        <>
          <CalibrationOverlay
            gameName={GAME_NAME}
            message={calibUI.message}
            checklist={calibUI.checklist}
            progress={calibUI.progress}
            showTimeout={calibUI.showTimeout}
            timeoutMessage={CALIBRATION_TIMEOUT_TIP}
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
                    color: item.pass ? '#22C55E' : AMBER,
                    border: `1px solid ${item.pass ? '#22C55E' : AMBER}`,
                  }}
                >
                  {item.pass ? '✓ ' : '• '}{item.jointLabel}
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
            tally={{ value: hud.countValue, total: hud.countTotal, label: 'marches' }}
            chips={[{ id: 'bonus', count: hud.bonusCount, label: 'Ice crystal', tone: 'gain' }]}
            paused={false}
            scoreRightCss={HUD_SCORE_RIGHT_CSS}
            row2TopCss={HUD_ROW2_TOP_CSS}
            belowMessageTopCss={`calc(${HUD_BELOW_MESSAGE_PX}px + env(safe-area-inset-top, 0px))`}
          />
          {hud.frozenCrossingActive && (
            <p
              className="absolute left-1/2 -translate-x-1/2 z-20 text-[18px] font-black uppercase tracking-widest pointer-events-none"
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
                  className="text-[18px] font-bold px-3 py-1 rounded-full"
                  style={{
                    background: hud.hipLineDown ? 'rgba(232,176,75,0.28)' : 'rgba(125,216,240,0.2)',
                    color: hud.hipLineDown ? AMBER : ICE,
                  }}
                >
                  {hud.hipLineDown ? 'Lift your hips' : 'Hips up — steady'}
                </span>
              </div>

              {/* Act banner (visual only; timings are the frozen 0/10000/20000
                  boundaries). Skipped under prefers-reduced-motion. */}
              {actState.showBanner && currentAct && !reducedMotion && (
                <p
                  className="absolute inset-x-0 top-1/3 z-20 text-center text-[20px] font-black uppercase tracking-widest text-white pointer-events-none"
                  style={{ textShadow: '0 2px 12px rgba(0,0,0,0.8)' }}
                >
                  {currentAct.label}
                </p>
              )}

              {/* The world's DOM pieces: body map (front + back), charging warmth meter,
                  crystal tally that pops, and the short encouraging caption. The range
                  arc is drawn on the fun canvas beside the working knee. */}
              <WorldOverlay
                scene={ZANSKAR_ICE_CROSSING_THEME.scene}
                bodyMap={bodyMapShown}
                streak={{ progress: streakState.progress, window: ZANSKAR_ICE_CROSSING_THEME.streakWindow }}
                streakLabel="Warmth"
                collect={{ count: worldUi.collectCount, max: REACHABLE_CRYSTALS, popKey: worldUi.popKey }}
                caption={worldUi.caption}
                reducedMotion={reducedMotion}
              />

              {/* Hip-drop encouragement — display only, throttled by the
                  engine's own repMissed events, never a score input. */}
              {hipMessage && (
                <p className="absolute inset-x-0 bottom-24 z-20 text-center text-[18px] font-semibold text-white bg-black/60 mx-auto max-w-xs rounded-lg py-2 px-3 pointer-events-none">
                  {hipMessage}
                </p>
              )}

              {/* Mute toggle, always visible — silences everything. */}
              <button
                type="button"
                onClick={() => { setMuted((m) => !m); cancelAllSpeech(); }}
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
        <WorldEndScreen
          scene={ZANSKAR_ICE_CROSSING_THEME.scene}
          gameName={GAME_NAME}
          haul={{ count: endScreenExtra.crystals, max: REACHABLE_CRYSTALS }}
          earned={endScreenExtra.scarfEarned ? ZANSKAR_ICE_CROSSING_THEME.earnedItem : null}
          best={{ bestScore: endScreenExtra.shelf.bestScore, thisScore: endScreenExtra.score, isNewBest: endScreenExtra.isNewBest }}
          reducedMotion={reducedMotion}
          onPerformAgain={() => { if (typeof window !== 'undefined') window.location.reload(); }}
          onContinue={deliverResult}
        />
      )}

      {/* ?debug=1 — diagnostics overlay. Read-only; window.__KRIYA_DIAG()
          returns the same data plus the full per-rep and calibration logs. */}
      {debugEnabled && (
        <pre
          className="absolute z-40 rounded bg-black/75 px-2 py-1.5 text-[11px] leading-tight text-[#7CFFB2] pointer-events-none"
          style={{ top: 'calc(56px + env(safe-area-inset-top, 0px))', left: '8px', maxWidth: '62%' }}
        >
{`phase      ${phase}
fun        ${funEnabled ? 'on' : 'off (?fun=0)'}
seed       ${runSeed}
reduced    ${reducedMotion}
elapsed    ${Math.max(0, Math.round(elapsedMs))}ms
marches    ${hud.marchesText}
crystals   ${hud.crystalsText}
streak     ${hud.streakText}
side       ${hud.activeSide ?? '-'}
lift       ${hud.liveLiftFrac === null ? '-' : `${Math.round(hud.liveLiftFrac * 100)}%`}
hips down  ${hud.hipLineDown}
frozen     ${hud.frozenCrossingActive} (reachable ${REACHABLE_FROZEN_MARCHES}/${GAME.FROZEN_MARCH_COUNT})
ceilings   ${TEN_WORLDS_BASE_CEILING}/${BONUS_CEILING}/${TOTAL_CEILING}
reps       ${lastRawDataRef.current?.repLog.length ?? 0} logged
__KRIYA_DIAG() for the full dump`}
        </pre>
      )}

      {poseLost && !cameraLost && (
        <div
          className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-black/75 backdrop-blur-sm text-[18px] font-semibold px-4 py-2 rounded-lg shadow-lg pointer-events-none flex items-center gap-2"
          style={{ color: '#FFD27A', border: `2px solid ${AMBER}` }}
        >
          <span aria-hidden="true">⚠</span>
          <span>Come back into view — we lost sight of you</span>
        </div>
      )}
    </div>
  );
}
