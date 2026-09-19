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
import { cancelAllSpeech, speak, setMuted as setAudioMuted } from '@/games/zanskar-ice-crossing/audio';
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
import { rangeGaugePercent } from '@/lib/joint-focus/range-gauge';
import { createOrbRuntime, type OrbRuntime } from '@/lib/joint-focus/orb-runtime';
import { setOrbTonesMuted } from '@/lib/joint-focus/orb-tones';
import { withPairsSwapped } from '@/lib/joint-focus/pair-identity';
import { createZanskarOrbRules, zanskarOrbScale } from '@/config/games/zanskar-ice-crossing.orbs';
import { bodyMapStateFor, BODY_MAP_IDLE, type BodyMapState, type BodyRegion } from '@/lib/joint-focus/body-map';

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

/** Range gauge: a bar that fills as the knee travels toward the mark, with the
 *  numeric percentage alongside (text + shape, never colour alone). */
function RangeGauge({ frac }: { frac: number }) {
  const pct = Math.round(rangeGaugePercent(frac, 1) ?? 0);
  return (
    <div
      className="absolute z-20 rounded-lg bg-black/60 px-3 py-1.5 pointer-events-none flex items-center gap-2"
      style={{ bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))', right: '16px' }}
      role="img"
      aria-label={`Knee lift ${pct} percent of the way to the mark`}
      data-testid="range-gauge"
    >
      <svg width="72" height="16" viewBox="0 0 72 16" aria-hidden="true">
        <rect x="1" y="3" width="70" height="10" rx="5" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.55)" strokeWidth="1" />
        <rect x="1" y="3" width={Math.max(0, Math.min(70, (70 * pct) / 100))} height="10" rx="5" fill={pct >= 100 ? '#22C55E' : ICE} />
        <line x1="71" y1="0" x2="71" y2="16" stroke="#FFFFFF" strokeWidth="2" />
      </svg>
      <span className="text-[18px] font-semibold text-white">{pct}%</span>
    </div>
  );
}

type RegionShape = { cx?: number; cy?: number; r?: number; x?: number; y?: number; w?: number; h?: number };
const REGION_SHAPES: Record<BodyRegion, RegionShape> = {
  'neck': { x: 27, y: 15, w: 6, h: 5 },
  'left-shoulder': { cx: 16, cy: 24, r: 5 },
  'right-shoulder': { cx: 44, cy: 24, r: 5 },
  'left-arm': { x: 8, y: 26, w: 6, h: 22 },
  'right-arm': { x: 46, y: 26, w: 6, h: 22 },
  'core': { x: 21, y: 24, w: 18, h: 22 },
  'left-hip': { cx: 24, cy: 52, r: 6 },
  'right-hip': { cx: 36, cy: 52, r: 6 },
  'left-leg': { x: 19, y: 58, w: 9, h: 30 },
  'right-leg': { x: 32, y: 58, w: 9, h: 30 },
};

/** Small human figure with the active region(s) shaded (patient's own left on
 *  the screen's left — the camera view is mirrored). The text label stays. */
function BodyMap({ state }: { state: BodyMapState }) {
  const active = new Set<BodyRegion>(state.regions);
  const all = Object.keys(REGION_SHAPES) as BodyRegion[];
  return (
    <div
      className="absolute z-20 rounded-lg bg-black/60 px-3 py-2 pointer-events-none flex items-center gap-2"
      style={{ bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))', left: '16px' }}
      data-testid="body-map"
    >
      <svg width="34" height="52" viewBox="0 0 60 92" aria-hidden="true">
        <circle cx="30" cy="9" r="7" fill="rgba(255,255,255,0.25)" stroke="rgba(255,255,255,0.6)" strokeWidth="1.5" />
        {all.map((region) => {
          const sh = REGION_SHAPES[region];
          const on = active.has(region);
          const fill = on ? '#FFA552' : 'rgba(255,255,255,0.18)';
          const stroke = on ? '#FFFFFF' : 'rgba(255,255,255,0.45)';
          const strokeWidth = on ? 2 : 1;
          return sh.r !== undefined
            ? <circle key={region} cx={sh.cx} cy={sh.cy} r={sh.r} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
            : <rect key={region} x={sh.x} y={sh.y} width={sh.w} height={sh.h} rx={3} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />;
        })}
      </svg>
      <p className="text-[18px] font-semibold text-white">{state.label}</p>
    </div>
  );
}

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
    shelf: TrophyShelfRecord; scarfEarned: boolean; crystals: number;
  } | null>(null);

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
        if (next.showBanner) audioManager.play(ZANSKAR_ICE_CROSSING_THEME.voiceLineKeys.actChange);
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
              ctx.strokeStyle = ICE;
              ctx.lineWidth = 3;
              // prefers-reduced-motion: a plain ring, no glow.
              if (!reducedMotionRef.current) {
                ctx.shadowColor = ICE;
                ctx.shadowBlur = 12;
              }
              ctx.stroke();
              ctx.restore();
            }
          }
          if (orbRuntime) {
            const sample = lm
              ? { lm: swappedView(lm, swapped), atMs: lastLandmarksAtRef.current }
              : null;
            orbRuntime.frame(ctx, canvas.width, canvas.height, performance.now(), sample);
          }
          if (!reducedMotionRef.current) particles.update(16);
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
      if (funEnabled) {
        const scarfEarned = rawData.iceCrystalsCollected >= ZANSKAR_ICE_CROSSING_THEME.chadarScarfThreshold;
        try {
          const shelf = recordRun(TROPHY_SHELF_GAME_ID, { score: rawScore, pinsEarnedThisRun: scarfEarned ? 1 : 0 });
          setEndScreenExtra({ shelf, scarfEarned, crystals: rawData.iceCrystalsCollected });
        } catch {
          setEndScreenExtra({ shelf: getTrophyShelf(TROPHY_SHELF_GAME_ID), scarfEarned, crystals: rawData.iceCrystalsCollected });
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
        if (funEnabled) { animFrameId = requestAnimationFrame(funRenderLoop); }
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
      bus.removeAllListeners();
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, [funEnabled]); // eslint-disable-line react-hooks/exhaustive-deps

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

              {/* Mini body map, always visible even in poor framing. */}
              <BodyMap state={bodyMapShown} />

              {/* Range gauge — how far the knee has travelled toward the mark,
                  the SAME signal detection reads. */}
              {hud.liveLiftFrac !== null && <RangeGauge frac={hud.liveLiftFrac} />}

              {/* Streak meter dots — "body-warmth" toward the next ice
                  crystal. Shape AND fill, never colour alone. */}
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
                      border: i < streakState.progress ? '1px solid #FFFFFF' : '1px solid rgba(255,255,255,0.35)',
                    }}
                  />
                ))}
              </div>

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
        <div
          className="absolute inset-x-0 bottom-28 z-30 flex flex-col items-center gap-2 px-6"
          data-testid="trophy-shelf"
        >
          {endScreenExtra.scarfEarned && (
            <p className="text-[18px] font-black text-[color:var(--gold)]">The Chadar Scarf earned!</p>
          )}
          <div className="flex flex-col items-center gap-1.5 rounded-xl bg-black/65 px-4 py-3 border border-white/25">
            <div className="flex items-center gap-1.5" role="img" aria-label={`${endScreenExtra.crystals} of ${REACHABLE_CRYSTALS} ice crystals collected`}>
              {Array.from({ length: REACHABLE_CRYSTALS }, (_, i) => {
                const on = i < endScreenExtra.crystals;
                return (
                  <svg key={i} width="22" height="26" viewBox="0 0 22 26" aria-hidden="true">
                    <polygon points="11,1 20,9 16,25 6,25 2,9" fill={on ? ICE : 'rgba(255,255,255,0.12)'}
                      stroke={on ? '#FFFFFF' : 'rgba(255,255,255,0.5)'} strokeWidth={on ? 2 : 1.5}
                      strokeDasharray={on ? undefined : '3 2'} />
                  </svg>
                );
              })}
            </div>
            <p className="text-[18px] text-white">
              Ice crystals: {endScreenExtra.crystals} of {REACHABLE_CRYSTALS}
            </p>
            <p className="text-[18px] text-white/85">
              Best so far: {endScreenExtra.shelf.bestScore} · Crystals collected in all: {endScreenExtra.shelf.pinsCollected}
            </p>
          </div>
          <p className="text-[18px] font-semibold text-white text-center">
            Ready for another go? Tap Perform again to build on it.
          </p>
        </div>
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
