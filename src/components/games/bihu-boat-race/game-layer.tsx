'use client';

/**
 * GameLayer — The Bihu Boat Race (NG47 — Superman Pull).
 *
 * Phase machine: init → loading → calib → playing → done
 * Mirror convention: CSS scaleX(-1) on canvas; raw lm.x * w in game engine.
 *
 * Fun layer + Joint Focus wiring ("Win the race"): a `GameEventBus` is
 * always created and passed to both engines — the kill switch (`?fun=0`)
 * controls only whether anything LISTENS to it, never whether the engines
 * emit. The fun/Joint Focus code reads events and draws a second, purely
 * cosmetic canvas layer; nothing here ever calls back into the activity or
 * calibration engines' scoring.
 *
 * Tab-hidden auto-pause is wired here (this game's own layer only, never the
 * shared shell) via `document.visibilitychange` → the engine's existing
 * pause()/resume().
 */

import React, { useEffect, useRef, useState } from 'react';
import { createCalibrationEngine, type CalibrationEngine } from '@/games/bihu-boat-race/calibration';
import {
  createActivityEngine, GAME, REACHABLE_REEDS, _buildSchedule, roundTimerText, type ActivityEngine,
} from '@/games/bihu-boat-race/activity';
import { BONUS_CEILING } from '@/games/bihu-boat-race/scoring';
import { TEN_WORLDS_BASE_CEILING } from '@/lib/scoring/ten-worlds-spine';
import { cancelAllSpeech, speak, setMuted as setAudioMuted } from '@/games/bihu-boat-race/audio';
import { acquireWakeLock, releaseWakeLock } from '@/lib/game/wake-lock';
import type {
  RawGameData, FrameCallback, CalibrationUIState, HUDState, JointCheckItem, NormalizedLandmark,
} from '@/games/bihu-boat-race/types';
import type { GameResult } from '@/lib/game/use-game-store';
import { CalibrationOverlay } from '@/components/games/shared/calibration-overlay-iso';
import ActivityHud from '@/components/games/shared/activity-hud';
import { HUD_BELOW_MESSAGE_PX, HUD_ROW2_TOP_CSS, HUD_SCORE_RIGHT_CSS } from '@/lib/game/hud-regions';
import { BIHU_BOAT_RACE_THEME } from '@/config/games/bihu-boat-race.theme';
import { isFunLayerEnabled } from '@/lib/fun/kill-switch';
import { GameEventBus } from '@/lib/fun/event-bus';
import { StreakMeter, type StreakMeterState } from '@/lib/fun/streak-meter';
import { ActBannerTracker, type ActBannerState } from '@/lib/fun/act-banner';
import { ParticlePool } from '@/lib/fun/particles';
import { AudioManager } from '@/lib/fun/audio-manager';
import { recordRun, getTrophyShelf, type TrophyShelfRecord } from '@/lib/fun/trophy-shelf';
import { pickCosmetics, type CosmeticPick, type SafeWindow } from '@/lib/fun/cosmetic-scheduler';
import { SpotlightRenderer } from '@/lib/joint-focus/spotlight';
import { rangeGaugePercent } from '@/lib/joint-focus/range-gauge';
import { createOrbRuntime, type OrbRuntime } from '@/lib/joint-focus/orb-runtime';
import { setOrbTonesMuted } from '@/lib/joint-focus/orb-tones';
import { createBihuOrbRules, bihuOrbScale } from '@/config/games/bihu-boat-race.orbs';
import { BODY_MAP_IDLE, type BodyMapState, type BodyRegion } from '@/lib/joint-focus/body-map';

type Phase = 'init' | 'loading' | 'calib' | 'playing' | 'done';

const TROPHY_SHELF_GAME_ID = 'bihu-boat-race';

/** Derived total ceiling — never a stale hard-coded literal. */
const TOTAL_CEILING = TEN_WORLDS_BASE_CEILING + BONUS_CEILING;

/** Only ever shown first-run-of-session (sessionStorage, try/catch). */
const INTRO_SEEN_KEY = 'kriya:bihu-boat-race:intro-seen';

/**
 * Windows in which a cosmetic surprise may appear: strictly BETWEEN cue
 * windows and never once the Final Stretch has begun. Derived from the real
 * schedule, so it can never drift into a cue.
 */
const COSMETIC_SAFE_WINDOWS: SafeWindow[] = _buildSchedule()
  .filter((cue) => !cue.isFinalStretch)
  .map((cue, i, all) => ({
    startMs: cue.timeMs + 400,
    endMs: i + 1 < all.length ? all[i + 1].timeMs : GAME.FINAL_STRETCH_START_MS,
  }))
  .filter((w) => w.endMs - w.startMs > 400 && w.endMs <= GAME.FINAL_STRETCH_START_MS);

/** How long one cosmetic stays on screen. */
const COSMETIC_VISIBLE_MS = 1600;

const COSMETIC_LABELS: Record<string, string> = {
  'river-dolphin': 'A river dolphin surfaces downstream',
  'egrets-taking-off': 'Egrets lift off from the far bank',
  'ferry-crossing-far-behind': 'A ferry crosses far behind',
  'tea-garden-hills': 'Tea-garden hills catch the light on the bank',
  'fisherman-casting-net': 'A fisherman casts his net upriver',
  'rhino-grazing-far-bank': 'A rhino grazes on the far bank',
};

const TROPHY_ICON_CAP = 6;

/** A small oar: blade + shaft + handle. Shape carries the meaning; it is also
 *  named in text next to it. */
function OarIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <line x1="5" y1="19" x2="17" y2="7" stroke="#E8B04B" strokeWidth="2.5" strokeLinecap="round" />
      <ellipse cx="18.5" cy="5.5" rx="2.2" ry="4.2" transform="rotate(45 18.5 5.5)" fill="#E8B04B" stroke="#FFFFFF" strokeWidth="1" />
      <circle cx="4.5" cy="19.5" r="2" fill="#FFFFFF" />
    </svg>
  );
}

/** Small front-view figure; working regions are filled AND outlined. */
function BodyMapFigure({ regions }: { regions: BodyRegion[] }) {
  const on = (r: BodyRegion) => regions.includes(r);
  const part = (r: BodyRegion) => ({
    fill: on(r) ? '#E8B04B' : 'rgba(255,255,255,0.18)',
    stroke: on(r) ? '#FFFFFF' : 'rgba(255,255,255,0.5)',
    strokeWidth: on(r) ? 2 : 1,
  });
  return (
    <svg width="34" height="44" viewBox="0 0 34 44" role="img" aria-label={`Working: ${regions.join(', ')}`}>
      <circle cx="17" cy="5" r="4" {...part('neck')} />
      <rect x="11" y="11" width="12" height="15" rx="3" {...part('core')} />
      <circle cx="9" cy="12" r="3.2" {...part('left-shoulder')} />
      <circle cx="25" cy="12" r="3.2" {...part('right-shoulder')} />
      <rect x="3" y="15" width="4" height="12" rx="2" {...part('left-arm')} />
      <rect x="27" y="15" width="4" height="12" rx="2" {...part('right-arm')} />
      <circle cx="13" cy="28" r="2.8" {...part('left-hip')} />
      <circle cx="21" cy="28" r="2.8" {...part('right-hip')} />
      <rect x="10.5" y="31" width="5" height="12" rx="2" {...part('left-leg')} />
      <rect x="18.5" y="31" width="5" height="12" rx="2" {...part('right-leg')} />
    </svg>
  );
}

export interface GameLayerProps {
  age: number;
  gender: string;
  onComplete: (result: GameResult) => void;
}

const GAME_NAME = 'The Bihu Boat Race';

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
    timerText: roundTimerText(GAME.DURATION_MS), reedsText: `0/${GAME.MAX_REEDS}`, streakText: `0/${GAME.STREAK_TARGET}`,
    finalStretchActive: false,
    remainingMs: GAME.DURATION_MS, countValue: 0, countTotal: GAME.BASE_STROKES,
    streakLit: 0, streakSize: GAME.STREAK_TARGET, bonusCount: 0,
    liveRangeFrac: null, activePhase: null,
  });
  const [poseLost, setPoseLost] = useState(false);

  // Fun layer / Joint Focus is present only once per mount, per the kill
  // switch — read once, not re-checked every render.
  const [funEnabled] = useState(() => isFunLayerEnabled());
  const [actState, setActState] = useState<ActBannerState>({ actIndex: 0, showBanner: false });
  const [streakState, setStreakState] = useState<StreakMeterState>({ progress: 0, collections: 0 });
  const [missMessage, setMissMessage] = useState<string | null>(null);
  const [rivalAheadBy, setRivalAheadBy] = useState(0);
  const [muted, setMuted] = useState(false);
  const [bodyMapState, setBodyMapState] = useState<BodyMapState>(BODY_MAP_IDLE);
  const [endScreenExtra, setEndScreenExtra] = useState<{
    shelf: TrophyShelfRecord; bihuOarEarned: boolean; reeds: number; cleanStrokes: number;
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
  /** One seed per run: replayed cosmetics are deterministic for a given seed,
   *  and the seed is printed in the diagnostics dump so a session can be
   *  reproduced exactly. Never read by anything that scores. */
  const [cosmeticSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000));
  const [cosmetics] = useState<CosmeticPick[]>(() => pickCosmetics(
    cosmeticSeed,
    [...BIHU_BOAT_RACE_THEME.cosmeticsPool],
    COSMETIC_SAFE_WINDOWS,
    3,
  ));

  const mutedRef = useRef(muted);
  useEffect(() => {
    mutedRef.current = muted;
    // Module-level flag in audio.ts: silences the engines' direct sfx/speech
    // too, and cancels any speech already in flight.
    setAudioMuted(muted);
    setOrbTonesMuted(muted); // and the orb tones
  }, [muted]);
  // Never leak the module-level orb mute flag into the next mount.
  useEffect(() => () => setOrbTonesMuted(false), []);

  // Read fresh each frame by the fun-layer's own rAF loop below — kept out of
  // React state so per-frame updates never trigger a re-render.
  const hudRef = useRef(hud);
  useEffect(() => { hudRef.current = hud; }, [hud]);
  const lastLandmarksRef = useRef<NormalizedLandmark[] | null>(null);
  // When the newest pose sample was taken — the orb layer refuses to draw from one > 500 ms old.
  const lastLandmarksAtRef = useRef(0);
  const reducedMotionRef = useRef(reducedMotion);
  useEffect(() => { reducedMotionRef.current = reducedMotion; }, [reducedMotion]);

  // Read-only diagnostics state — written on completion / during calibration,
  // never read back by any scoring or detection decision.
  const lastRawDataRef = useRef<RawGameData | null>(null);
  const activityRef = useRef<ActivityEngine | null>(null);
  const calibLogRef = useRef<{ atMs: number; message: string }[]>([]);

  // window.__KRIYA_DIAG() — per-rep log, calibration log and the run's seed.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const w = window as unknown as Record<string, unknown>;
    w.__KRIYA_DIAG = () => ({
      game: 'bihu-boat-race',
      seed: cosmeticSeed,
      funEnabled,
      reducedMotion,
      phase,
      ceilings: { base: TEN_WORLDS_BASE_CEILING, bonus: BONUS_CEILING, total: TOTAL_CEILING },
      reachableReeds: REACHABLE_REEDS,
      baseStrokeCount: GAME.BASE_STROKES,
      finalStretchStrokeCount: GAME.FINAL_STRETCH_STROKES,
      cosmetics,
      calibrationLog: calibLogRef.current,
      // Live while playing (the engine's own read-only snapshot), else the last run's.
      repLog: activityRef.current?.getRawData().repLog ?? lastRawDataRef.current?.repLog ?? [],
      rawData: lastRawDataRef.current,
    });
    return () => { delete w.__KRIYA_DIAG; };
  }, [cosmeticSeed, funEnabled, reducedMotion, phase, cosmetics]);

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
    let cameraEnded                = false;
    let videoTrack: MediaStreamTrack | null = null;

    const engines: { calib?: CalibrationEngine; activity?: ActivityEngine } = {};

    // ── Fun layer + Joint Focus wiring ──────────────────────────────────
    const bus = new GameEventBus();
    const streakMeter = new StreakMeter({
      windowSize: BIHU_BOAT_RACE_THEME.streakWindow,
      maxCollections: BIHU_BOAT_RACE_THEME.maxCollectibles,
    });
    const acts = new ActBannerTracker({
      actStartBoundariesMs: BIHU_BOAT_RACE_THEME.acts.map((a) => a.startMs),
    });
    const particles = new ParticlePool(48);
    // Green orbs / red zone — built at calibration (needs the patient's scale) and only
    // when the fun layer is on. A picture of engine events, never a source of them.
    let orbRuntime: OrbRuntime | null = null;
    const spotlight = new SpotlightRenderer();
    // Every sound this game already fires directly from audio.ts (target
    // appear, stroke scored, rhythm break, reed collected, Final Stretch
    // start, complete chime) keeps firing from there unchanged — wiring the
    // same sound here too would double-play it. No assetUrl anywhere yet, so
    // every key falls back to the existing speak()/tone helpers.
    const audioManager = new AudioManager({
      assets: {
        [BIHU_BOAT_RACE_THEME.voiceLineKeys.actChange]: {
          kind: 'voice',
          synthFallback: () => { if (!mutedRef.current) speak('The river widens ahead.', 'normal'); },
        },
        [BIHU_BOAT_RACE_THEME.voiceLineKeys.reedCollected]: {
          kind: 'voice',
          synthFallback: () => { if (!mutedRef.current) speak('A river reed, tied onto the cord!', 'normal'); },
        },
        [BIHU_BOAT_RACE_THEME.voiceLineKeys.finalStretchEnd]: {
          kind: 'voice',
          synthFallback: () => { if (!mutedRef.current) speak('Across the line — the crew is cheering.', 'normal'); },
        },
        collect: {
          kind: 'sfx',
          synthFallback: () => {}, // sfxReedCollected() already fires from activity.ts
        },
      },
    });

    if (funEnabled) {
      bus.on('phaseChanged', (p) => {
        const next = acts.update(p.phaseIndex * 10000);
        setActState(next);
        if (next.showBanner) audioManager.play(BIHU_BOAT_RACE_THEME.voiceLineKeys.actChange);
      });
      bus.on('cue', () => {
        // The oar-handle ring lights up on wrists+shoulders (reach) or
        // elbows+shoulders (pull) — set from the HUD's own activePhase below,
        // since the cue event alone doesn't say which half is starting.
      });
      bus.on('repScored', () => {
        // A clean stroke: every oar dips together and the boat surges
        // forward. Display only — never a score input.
        streakMeter.onClean();
        setRivalAheadBy((n) => Math.max(0, n - 1)); // the burst itself now bursts from the orb (orb-runtime.ts)
      });
      bus.on('repMissed', () => {
        streakMeter.onMiss();
        setMissMessage(BIHU_BOAT_RACE_THEME.missLine);
        setTimeout(() => { if (alive) setMissMessage(null); }, 1800);
        // Soft catch-up — the rival edges ahead a little, never runaway.
        setRivalAheadBy((n) => Math.min(3, n + 1));
      });
      streakMeter.onEvent((e) => {
        setStreakState(streakMeter.state);
        if (e.type === 'filled') {
          audioManager.play('collect'); // no-op fallback; sfxReedCollected already played
          audioManager.play(BIHU_BOAT_RACE_THEME.voiceLineKeys.reedCollected);
        }
      });
      bus.on('specialStart', () => { setBodyMapState(BODY_MAP_IDLE); });
      bus.on('specialEnd', () => {
        setBodyMapState(BODY_MAP_IDLE);
        audioManager.play(BIHU_BOAT_RACE_THEME.voiceLineKeys.finalStretchEnd);
      });
      bus.on('gameEnd', () => {
        // Recorded in finishGame() (display-only) — never read back into any
        // score.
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
          const activePhase = hudRef.current.activePhase;
          if (lm && activePhase) {
            // Side-on prone the two wrists (and the two elbows, and the two
            // shoulders) overlap, so ONE merged ring is drawn per PAIR —
            // never four jittering rings.
            const mid = (a: number, b: number) => ({
              x: ((lm[a]?.x ?? 0) + (lm[b]?.x ?? 0)) / 2,
              y: ((lm[a]?.y ?? 0) + (lm[b]?.y ?? 0)) / 2,
              visibility: Math.max(lm[a]?.visibility ?? 0, lm[b]?.visibility ?? 0),
            });
            const wristMid = mid(15, 16);
            const elbowMid = mid(13, 14);
            const shoulderMid = mid(11, 12);
            const byId: Record<string, { x: number; y: number; visibility: number }> = {
              wristPair: wristMid, elbowPair: elbowMid, shoulderPair: shoulderMid,
            };
            const jointIds = BIHU_BOAT_RACE_THEME.jointMap[activePhase].spotlightJointIds;
            const samples = jointIds.map((jointId) => ({ jointId, ...byId[jointId] }));
            // Arms at full reach may leave the frame: the spotlight renderer
            // fades those rings out and the body map below stays up.
            const rendered = spotlight.update(performance.now(), jointIds, samples);
            for (const r of rendered) {
              const cx = r.x * canvas.width;
              const cy = r.y * canvas.height;
              ctx.save();
              const calm = reducedMotionRef.current;
              ctx.globalAlpha = (calm ? 1 : r.alpha) * (activePhase === 'pull' ? 0.6 : 1);
              ctx.beginPath();
              ctx.arc(cx, cy, Math.max(10, canvas.width * 0.025), 0, Math.PI * 2);
              ctx.strokeStyle = '#7DE3FF';
              ctx.lineWidth = 3;
              ctx.shadowColor = '#7DE3FF';
              ctx.shadowBlur = calm ? 0 : 12; // reduced motion: no glow
              ctx.stroke();
              ctx.restore();
            }
          }
          if (orbRuntime) {
            const sample = lm ? { lm, atMs: lastLandmarksAtRef.current } : null;
            orbRuntime.frame(ctx, canvas.width, canvas.height, performance.now(), sample);
          }
          if (!reducedMotionRef.current) particles.update(16);
          particles.forEachActive((p) => {
            ctx.save();
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = '#00E5CC';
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
        lastLandmarksRef.current = fresh ? lastLandmarks : null; // read-only, for the fun-layer rAF loop only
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
      void releaseWakeLock();
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      cancelAllSpeech();
      lastRawDataRef.current = rawData; // read-only, for window.__KRIYA_DIAG()
      // rawScore: percentage of the ACTUAL reachable ceiling for the store —
      // derived from the same scoring.ts constants the report uses, never a
      // hard-coded divisor.
      // Real Ten Worlds pipeline is computed in ReportView via computeBihuBoatRaceScore.
      const totalPoints = rawData.baseScore + rawData.bonusScore;
      const rawScore = Math.round(Math.min(100, Math.max(0, (totalPoints / TOTAL_CEILING) * 100)));
      setPhase('done');
      if (funEnabled) {
        const bihuOarEarned = rawData.riverReedsCollected >= BIHU_BOAT_RACE_THEME.bihuOarThreshold;
        const extra = {
          bihuOarEarned,
          reeds: rawData.riverReedsCollected,
          cleanStrokes: rawData.cleanStrokesCompleted,
        };
        try {
          const shelf = recordRun(TROPHY_SHELF_GAME_ID, { score: rawScore, pinsEarnedThisRun: bihuOarEarned ? 1 : 0 });
          setEndScreenExtra({ shelf, ...extra });
        } catch {
          setEndScreenExtra({ shelf: getTrophyShelf(TROPHY_SHELF_GAME_ID), ...extra });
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
        // Read-only calibration log for window.__KRIYA_DIAG() — one entry per
        // distinct message, so a stuck calibration can be read back later.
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
        if (!alive) return;
        // A double-tapped Start / duplicate completion starts the round once.
        if (roundStarted) return;
        roundStarted = true;
        setPhase('playing');
        if (funEnabled) {
          orbRuntime = createOrbRuntime({
            bus, rules: createBihuOrbRules(calData), scale: bihuOrbScale(calData),
            reducedMotion: () => reducedMotionRef.current, isMuted: () => mutedRef.current, particles,
          });
        }
        void acquireWakeLock();
        // The intro line, once per session: short, skippable (the Mute button
        // is already on screen), and never repeated on a replay.
        if (funEnabled) {
          let introSeen = false;
          try { introSeen = window.sessionStorage.getItem(INTRO_SEEN_KEY) === '1'; } catch { introSeen = false; }
          if (!introSeen) {
            speak('Lie face down with the camera at your side, and move gently. Stop if you feel any pain.', 'normal');
            try { window.sessionStorage.setItem(INTRO_SEEN_KEY, '1'); } catch { /* private mode */ }
          }
        }
        engines.activity!.startGame(calData);
        if (funEnabled) { animFrameId = requestAnimationFrame(funRenderLoop); }
      },
    }, bus);

    engines.activity = createActivityEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop:  stopDetLoop,
      onHUDUpdate: hudState => { if (alive) setHud(hudState); },
      onPoseLost:  lost     => { if (alive) setPoseLost(lost); },
      isReducedMotion: () => reducedMotionRef.current,
      orbsActive: funEnabled, // the orb replaces the engine's own stroke target
      onComplete:  rawData  => { if (alive) finishGame(rawData); },
    }, bus);
    activityRef.current = engines.activity;

    // Tab-hidden auto-pause — THIS game's own layer only (never the shared
    // shell). Wires straight to the activity engine's existing pause()/
    // resume(), which is idempotent, so a double-fire from a fast tab switch
    // cannot lose or double a cue.
    function onVisibilityChange() {
      if (!engines.activity) return;
      if (document.hidden) engines.activity.pause();
      else if (!cameraEnded) engines.activity.resume();
    }
    document.addEventListener('visibilitychange', onVisibilityChange);

    // The camera can be lost mid-session (unplugged, revoked, taken by another
    // app). Pause the round and say so kindly, with a way to retry.
    function onTrackEnded() {
      if (!alive || cameraEnded) return;
      cameraEnded = true;
      engines.activity?.pause();
      setCameraError('The camera stopped — check it and tap Retry.');
    }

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
        videoTrack = stream?.getVideoTracks?.()[0] ?? null;
        videoTrack?.addEventListener('ended', onTrackEnded);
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
          message:     'Lie face down on a mat, camera propped low to your side',
          checklist:   [],
          jointChecklist: [],
          progress:    0,
          timerText:   '',
          showTimeout: false,
        });
        engines.calib!.start();
      } catch (err) {
        console.error('[BihuBoatRace] Init failed:', err);
        if (alive) setCameraError('Camera access denied or unavailable. Please allow camera access and try again.');
      }
    }

    init();
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      videoTrack?.removeEventListener('ended', onTrackEnded);
      videoTrack = null;
      activityRef.current = null;
      void releaseWakeLock();
      cancelAllSpeech();
      setAudioMuted(false);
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
  const currentAct = BIHU_BOAT_RACE_THEME.acts[actState.actIndex];

  // Cosmetic surprises: purely presentational, driven off the HUD's own round
  // clock, confined to COSMETIC_SAFE_WINDOWS (between cues, never in the
  // Final Stretch) and drawn off-centre. Never read by anything that scores.
  const elapsedMs = GAME.DURATION_MS - hud.remainingMs;
  const activeCosmetic = cosmetics.find(
    (c) => elapsedMs >= c.atMs && elapsedMs < c.atMs + COSMETIC_VISIBLE_MS,
  );

  const gaugePercent = hud.liveRangeFrac === null ? null : rangeGaugePercent(hud.liveRangeFrac, 1);
  const activeRegions: BodyRegion[] = hud.activePhase
    ? [...BIHU_BOAT_RACE_THEME.jointMap[hud.activePhase].bodyRegions]
    : bodyMapState.regions;
  const bodyLabel = hud.activePhase
    ? BIHU_BOAT_RACE_THEME.jointMap[hud.activePhase].bodyLabel
    : bodyMapState.label;

  return (
    <div className="relative w-full bg-black overflow-hidden" style={{ height: '100dvh' }}>

      {cameraError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0A0E17] z-50 gap-5 px-6">
          <p className="flex items-start gap-2 text-white text-[18px] text-center max-w-xs leading-relaxed">
            <span aria-hidden="true" className="mt-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[#E8B04B] text-[14px] font-black text-[#E8B04B]">i</span>
            <span>{cameraError}</span>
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

      {showCalibOverlay && !cameraError && (
        <>
          <CalibrationOverlay
            gameName={GAME_NAME}
            message={calibUI.message}
            checklist={calibUI.checklist}
            progress={calibUI.progress}
            showTimeout={calibUI.showTimeout}
            timeoutMessage="Put the phone on the floor to your side, about 2 metres away. Lie face down with your elbows bent in close, and keep your shoulders, elbows and wrists in view."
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
            tally={{ value: hud.countValue, total: hud.countTotal, label: 'strokes' }}
            chips={[{ id: 'bonus', count: hud.bonusCount, label: 'River reed', tone: 'gain' }]}
            paused={false}
            scoreRightCss={HUD_SCORE_RIGHT_CSS}
            row2TopCss={HUD_ROW2_TOP_CSS}
            belowMessageTopCss={`calc(${HUD_BELOW_MESSAGE_PX}px + env(safe-area-inset-top, 0px))`}
          />
          {hud.finalStretchActive && (
            <p
              className="absolute left-1/2 -translate-x-1/2 z-20 text-[18px] font-black uppercase tracking-widest pointer-events-none"
              style={{ top: `calc(${HUD_BELOW_MESSAGE_PX + 44}px + env(safe-area-inset-top, 0px))`, color: 'var(--gold)' }}
            >
              Final Stretch
            </p>
          )}

          {funEnabled && (
            <>
              {/* Act banner (visual only; timings are the frozen
                  0/10000/20000 boundaries — no cue timing changes). */}
              {actState.showBanner && currentAct && !reducedMotion && (
                <p
                  className="absolute inset-x-0 top-1/3 z-20 text-center text-[20px] font-black uppercase tracking-widest text-white pointer-events-none"
                  style={{ textShadow: '0 2px 12px rgba(0,0,0,0.8)' }}
                >
                  {currentAct.label}
                </p>
              )}

              {/* Mini body map — always visible, even when the arms leave
                  the frame at full reach and the spotlight ring has faded.
                  A small figure with the working regions filled AND ringed,
                  plus the plain-language label (never colour alone). */}
              <div
                className="absolute z-20 flex items-center gap-2 rounded-lg bg-black/50 px-3 py-2 pointer-events-none"
                style={{ bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))', left: '16px' }}
              >
                <BodyMapFigure regions={activeRegions} />
                <p className="text-[18px] font-semibold text-white">{bodyLabel}</p>
              </div>

              {/* Range gauge — how far the reach/pull has travelled toward the
                  target, the SAME signal detection reads. A filled bar with a
                  target tick, plus the percentage in text. */}
              {gaugePercent !== null && (
                <div
                  className="absolute z-20 flex items-center gap-2 rounded-lg bg-black/50 px-3 py-1 pointer-events-none"
                  style={{ bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))', right: '16px' }}
                >
                  <div
                    role="img"
                    aria-label={`Reach ${Math.round(gaugePercent)} percent`}
                    className="relative h-4 w-24 overflow-hidden rounded-full border-2 border-white/80 bg-white/10"
                  >
                    <div className="h-full bg-[#7DE3FF]" style={{ width: `${gaugePercent}%` }} />
                    <div className="absolute right-0 top-0 h-full w-[3px] bg-white" />
                  </div>
                  <p className="text-[18px] font-semibold text-white">{Math.round(gaugePercent)}%</p>
                </div>
              )}

              {/* Streak meter — charging toward the next river reed. Shape
                  AND fill, never colour alone. */}
              <div
                className="absolute z-20 flex items-center gap-1.5 pointer-events-none"
                style={{ top: `calc(${HUD_ROW2_TOP_CSS} + 40px)`, left: '16px' }}
              >
                {Array.from({ length: BIHU_BOAT_RACE_THEME.streakWindow }, (_, i) => (
                  <span
                    key={i}
                    className="block rounded-full"
                    style={{
                      width: 8, height: 8,
                      background: i < streakState.progress ? '#4CAF7D' : 'rgba(255,255,255,0.25)',
                      border: i < streakState.progress ? '1px solid #FFFFFF' : '1px solid rgba(255,255,255,0.35)',
                    }}
                  />
                ))}
              </div>

              {/* Rival boat gap — display only, never a score. Soft
                  catch-up: never runs away, never lets the patient win by
                  doing nothing. */}
              <p
                className="absolute z-20 text-[18px] font-bold text-white bg-black/50 rounded-lg px-3 py-1 pointer-events-none"
                style={{ top: `calc(${HUD_BELOW_MESSAGE_PX + 70}px + env(safe-area-inset-top, 0px))`, right: '16px' }}
              >
                {rivalAheadBy === 0 ? 'Neck and neck!' : `Rival ahead by ${rivalAheadBy}`}
              </p>

              {/* A miss: never "OUT", never red, never a cross. */}
              {missMessage && (
                <p className="absolute inset-x-0 bottom-24 z-20 text-center text-[18px] font-semibold text-white bg-black/60 mx-auto max-w-xs rounded-lg py-2 px-3 pointer-events-none">
                  {missMessage}
                </p>
              )}

              {/* Replay variety: 2-3 seeded cosmetic events per run, only in
                  the gaps between cue windows, never during the Final
                  Stretch, never at screen centre, never loud. */}
              {activeCosmetic && (
                <p
                  className="absolute z-10 text-[18px] font-medium text-white/85 bg-black/40 rounded-lg px-3 py-1.5 pointer-events-none"
                  style={{ top: `calc(${HUD_ROW2_TOP_CSS} + 92px)`, right: '16px', maxWidth: '58%' }}
                >
                  {COSMETIC_LABELS[activeCosmetic.cosmeticId] ?? activeCosmetic.cosmeticId}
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
        <div className="absolute inset-x-0 bottom-28 z-30 flex flex-col items-center gap-2 px-6 text-center">
          <div className="flex max-w-sm flex-col items-center gap-2 rounded-xl bg-black/60 px-4 py-3">
            {endScreenExtra.bihuOarEarned && (
              <p className="flex items-center gap-2 text-[18px] font-black text-[color:var(--gold)]">
                <OarIcon size={28} />
                The Bihu Oar earned!
              </p>
            )}
            <p className="text-[18px] text-white">
              {endScreenExtra.reeds} river {endScreenExtra.reeds === 1 ? 'reed' : 'reeds'} ·{' '}
              {endScreenExtra.cleanStrokes} clean {endScreenExtra.cleanStrokes === 1 ? 'stroke' : 'strokes'} in rhythm
            </p>
            <p className="text-[18px] text-white/90">Your best so far: {endScreenExtra.shelf.bestScore}</p>
            {/* Trophy shelf: one oar icon per oar collected, plus the count. */}
            <div className="flex items-center gap-1.5" aria-label={`Oars collected: ${endScreenExtra.shelf.pinsCollected}`}>
              {Array.from({ length: Math.min(endScreenExtra.shelf.pinsCollected, TROPHY_ICON_CAP) }, (_, i) => (
                <OarIcon key={i} size={26} />
              ))}
              <span className="text-[18px] text-white/90">
                Oars collected: {endScreenExtra.shelf.pinsCollected}
              </span>
            </div>
          </div>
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
seed       ${cosmeticSeed}
reduced    ${reducedMotion}
elapsed    ${Math.max(0, Math.round(elapsedMs))}ms
strokes    ${hud.countValue}/${hud.countTotal}
reeds      ${hud.reedsText}
streak     ${hud.streakText}
rep phase  ${hud.activePhase ?? '-'}
range      ${hud.liveRangeFrac === null ? '-' : `${Math.round(hud.liveRangeFrac * 100)}%`}
final str. ${hud.finalStretchActive}
ceilings   ${TEN_WORLDS_BASE_CEILING}/${BONUS_CEILING}/${TOTAL_CEILING}
cosmetics  ${cosmetics.map((c) => `${c.cosmeticId}@${Math.round(c.atMs)}`).join(', ') || '-'}
reps       ${lastRawDataRef.current?.repLog.length ?? 0} logged
__KRIYA_DIAG() for the full dump`}
        </pre>
      )}

      {poseLost && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-black/70 backdrop-blur-sm text-white text-[18px] font-semibold px-4 py-2 rounded-lg shadow-lg pointer-events-none">
          Come back into view
        </div>
      )}
    </div>
  );
}
