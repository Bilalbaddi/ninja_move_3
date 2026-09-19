'use client';

/**
 * GameLayer — The Nagada Duel (NG6 — Plank-Up Reaction).
 *
 * Phase machine: init → loading → calib → playing → done
 * Mirror convention: CSS scaleX(-1) on canvas; raw lm.x * w in game engine.
 *
 * Fun layer + Joint Focus wiring ("Out-drum the champion"): a `GameEventBus`
 * is always created and passed to both engines — the kill switch (`?fun=0`)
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
import { createCalibrationEngine, type CalibrationEngine } from '@/games/nagada-duel/calibration';
import {
  createActivityEngine, GAME, LIVE_CUES, REACHABLE_EMBERS, _buildSchedule, type ActivityEngine,
} from '@/games/nagada-duel/activity';
import { BONUS_CEILING } from '@/games/nagada-duel/scoring';
import { TEN_WORLDS_BASE_CEILING } from '@/lib/scoring/ten-worlds-spine';
import { cancelAllSpeech, speak, setMuted as setAudioMuted } from '@/games/nagada-duel/audio';
import { acquireWakeLock, releaseWakeLock } from '@/lib/game/wake-lock';
import type {
  RawGameData, FrameCallback, CalibrationUIState, HUDState, JointCheckItem, NormalizedLandmark,
  WorldLandmark,
} from '@/games/nagada-duel/types';
import type { GameResult } from '@/lib/game/use-game-store';
import { CalibrationOverlay } from '@/components/games/shared/calibration-overlay-iso';
import ActivityHud from '@/components/games/shared/activity-hud';
import { HUD_BELOW_MESSAGE_PX, HUD_ROW2_TOP_CSS, HUD_SCORE_RIGHT_CSS } from '@/lib/game/hud-regions';
import { NAGADA_DUEL_THEME } from '@/config/games/nagada-duel.theme';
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
import { BODY_MAP_IDLE, type BodyMapState } from '@/lib/joint-focus/body-map';

type Phase = 'init' | 'loading' | 'calib' | 'playing' | 'done';

const TROPHY_SHELF_GAME_ID = 'nagada-duel';

/** Derived total ceiling — never a stale hard-coded literal. */
const TOTAL_CEILING = TEN_WORLDS_BASE_CEILING + BONUS_CEILING;

/** Only ever shown first-run-of-session (sessionStorage, try/catch). */
const INTRO_SEEN_KEY = 'kriya:nagada-duel:intro-seen';

/**
 * Windows in which a cosmetic surprise may appear: strictly BETWEEN cue
 * windows and never once the Chingari Toofan storm has begun (or is still
 * running). Derived from the real FULL schedule (live, decoy and storm cues
 * together) so a gap can never straddle into the storm, so it can never
 * drift into a cue.
 */
const _FULL_SCHEDULE = _buildSchedule();
const COSMETIC_SAFE_WINDOWS: SafeWindow[] = _FULL_SCHEDULE
  .map((cue, i) => ({
    isStorm: cue.isStorm,
    startMs: cue.timeMs + 400,
    endMs: i + 1 < _FULL_SCHEDULE.length ? _FULL_SCHEDULE[i + 1].timeMs : GAME.DURATION_MS,
  }))
  .filter((w) => !w.isStorm && w.endMs - w.startMs > 400 && w.endMs <= GAME.DURATION_MS)
  .map(({ startMs, endMs }) => ({ startMs, endMs }));

/** How long one cosmetic stays on screen. */
const COSMETIC_VISIBLE_MS = 1600;

const COSMETIC_LABELS: Record<string, string> = {
  'camel-caravan': 'A camel caravan crosses the dunes',
  'shooting-star': 'A shooting star crosses the sky',
  'sky-lantern': 'A sky lantern rises over the fort',
  'desert-fox': 'A desert fox peeks from behind a dune',
  'sand-ripples': 'Wind ripples the sand',
  'fort-wall-peacock': 'A peacock struts along the fort wall',
};

/** Reaction-time label only — never a score input (measured against the
 *  time the last `cue` event fired). */
function reactionLabel(ms: number): string {
  if (ms < 350) return 'Lightning!';
  if (ms < 600) return 'Quick!';
  return 'Good';
}

export interface GameLayerProps {
  age: number;
  gender: string;
  onComplete: (result: GameResult) => void;
}

const GAME_NAME = 'The Nagada Duel';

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
    timerText: `${GAME.DURATION_MS / 1000}s`, embersText: `0/${GAME.MAX_EMBERS}`, streakText: `0/${GAME.STREAK_TARGET}`,
    stormActive: false,
    remainingMs: GAME.DURATION_MS, countValue: 0, countTotal: GAME.MAX_EMBERS,
    streakLit: 0, streakSize: GAME.STREAK_TARGET, bonusCount: 0,
    liveRangeFrac: null, activeCueType: null,
  });
  const [poseLost, setPoseLost] = useState(false);

  // Fun layer / Joint Focus is present only once per mount, per the kill
  // switch — read once, not re-checked every render.
  const [funEnabled] = useState(() => isFunLayerEnabled());
  const [actState, setActState] = useState<ActBannerState>({ actIndex: 0, showBanner: false });
  const [streakState, setStreakState] = useState<StreakMeterState>({ progress: 0, collections: 0 });
  const [missMessage, setMissMessage] = useState<string | null>(null);
  const [reactionMessage, setReactionMessage] = useState<string | null>(null);
  const [fireToward, setFireToward] = useState(0); // 0..100, how far the fire has pushed toward the champion
  const [muted, setMuted] = useState(false);
  const [bodyMapState, setBodyMapState] = useState<BodyMapState>(BODY_MAP_IDLE);
  const [endScreenExtra, setEndScreenExtra] = useState<{
    shelf: TrophyShelfRecord; rangaTilakEarned: boolean; embers: number; liveAnswered: number;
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
    [...NAGADA_DUEL_THEME.cosmeticsPool],
    COSMETIC_SAFE_WINDOWS,
    3,
  ));

  const mutedRef = useRef(muted);
  useEffect(() => {
    mutedRef.current = muted;
    setAudioMuted(muted); // silences the engine's own sfx/speech too
  }, [muted]);
  // Never leak the module-level mute flag into the next mount.
  useEffect(() => () => setAudioMuted(false), []);

  // Read fresh each frame by the fun-layer's own rAF loop below — kept out of
  // React state so per-frame updates never trigger a re-render.
  const hudRef = useRef(hud);
  useEffect(() => { hudRef.current = hud; }, [hud]);
  const lastLandmarksRef = useRef<NormalizedLandmark[] | null>(null);
  const reducedMotionRef = useRef(reducedMotion);
  useEffect(() => { reducedMotionRef.current = reducedMotion; }, [reducedMotion]);

  // Read-only diagnostics state — written on completion / during calibration,
  // never read back by any scoring or detection decision.
  const lastRawDataRef = useRef<RawGameData | null>(null);
  const liveRepLogRef = useRef<(() => RawGameData['repLog']) | null>(null);
  const calibLogRef = useRef<{ atMs: number; message: string }[]>([]);

  // window.__KRIYA_DIAG() — per-rep log, calibration log and the run's seed.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const w = window as unknown as Record<string, unknown>;
    w.__KRIYA_DIAG = () => ({
      game: 'nagada-duel',
      seed: cosmeticSeed,
      funEnabled,
      reducedMotion,
      phase,
      ceilings: { base: TEN_WORLDS_BASE_CEILING, bonus: BONUS_CEILING, total: TOTAL_CEILING },
      reachableEmbers: REACHABLE_EMBERS,
      liveCueCount: LIVE_CUES,
      stormCueCount: GAME.STORM_CUES,
      cosmetics,
      calibrationLog: calibLogRef.current,
      repLog: lastRawDataRef.current?.repLog ?? liveRepLogRef.current?.() ?? [],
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
    let lastWorldLandmarks: WorldLandmark[] | null = null;
    let fpsBuffer: number[]        = [];
    let adaptiveSkip               = 1;
    let frameCount                 = 0;

    let activityStarted = false;
    const engines: { calib?: CalibrationEngine; activity?: ActivityEngine } = {};

    // ── Fun layer + Joint Focus wiring ──────────────────────────────────
    const bus = new GameEventBus();
    const streakMeter = new StreakMeter({
      windowSize: NAGADA_DUEL_THEME.streakWindow,
      maxCollections: NAGADA_DUEL_THEME.maxCollectibles,
    });
    const acts = new ActBannerTracker({
      actStartBoundariesMs: NAGADA_DUEL_THEME.acts.map((a) => a.startMs),
    });
    const particles = new ParticlePool(48);
    const spotlight = new SpotlightRenderer();
    let lastCueAtPerf = 0;
    // Every sound this game already fires directly from audio.ts (DHA/TA/
    // decoy cue, correct/wrong answer, ember collected, storm start,
    // complete chime) keeps firing from there unchanged — wiring the same
    // sound here too would double-play it. No assetUrl anywhere yet, so
    // every key falls back to the existing speak()/tone helpers.
    const audioManager = new AudioManager({
      assets: {
        [NAGADA_DUEL_THEME.voiceLineKeys.actChange]: {
          kind: 'voice',
          synthFallback: () => { if (!mutedRef.current) speak('The crowd stirs.', 'normal'); },
        },
        [NAGADA_DUEL_THEME.voiceLineKeys.emberCollected]: {
          kind: 'voice',
          synthFallback: () => { if (!mutedRef.current) speak('A spark, into the jar!', 'normal'); },
        },
        [NAGADA_DUEL_THEME.voiceLineKeys.stormEnd]: {
          kind: 'voice',
          synthFallback: () => { if (!mutedRef.current) speak('The storm passes — the champion nods.', 'normal'); },
        },
        collect: {
          kind: 'sfx',
          synthFallback: () => {}, // sfxEmberCollected() already fires from activity.ts
        },
      },
    });

    if (funEnabled) {
      bus.on('phaseChanged', (p) => {
        const next = acts.update(p.phaseIndex * 10000);
        setActState(next);
        if (next.showBanner) audioManager.play(NAGADA_DUEL_THEME.voiceLineKeys.actChange);
      });
      bus.on('cue', () => {
        lastCueAtPerf = performance.now();
        // Spotlight/body-map targeting reads the HUD's own activeCueType
        // below — the cue event alone doesn't say DHA vs TA vs decoy.
      });
      bus.on('repScored', (p) => {
        const isDecoy = p.cueId.startsWith('decoy-');
        if (isDecoy) {
          // The champion feints on a decoy: staying still is the correct
          // answer — a small "Steady!" rather than the drum-strike fanfare.
          setReactionMessage(NAGADA_DUEL_THEME.steadyLine);
          setTimeout(() => { if (alive) setReactionMessage(null); }, 1200);
          return;
        }
        streakMeter.onClean();
        setFireToward((n) => Math.min(100, n + 8));
        const reactionMs = Math.max(0, performance.now() - lastCueAtPerf);
        setReactionMessage(reactionLabel(reactionMs));
        setTimeout(() => { if (alive) setReactionMessage(null); }, 900);
        if (!reducedMotionRef.current) {
          particles.spawn({ x: 0.5, y: 0.45, vx: 0, vy: -18, lifeMs: 500, kind: 'burst' });
        }
      });
      bus.on('repMissed', (p) => {
        const isDecoy = p.reason === 'moved-on-decoy';
        streakMeter.onMiss();
        setMissMessage(isDecoy ? NAGADA_DUEL_THEME.missLine : NAGADA_DUEL_THEME.missLine);
        setTimeout(() => { if (alive) setMissMessage(null); }, 1800);
        // Soft catch-up — the fire drifts back a little, never runaway.
        setFireToward((n) => Math.max(0, n - 4));
      });
      streakMeter.onEvent((e) => {
        setStreakState(streakMeter.state);
        if (e.type === 'filled') {
          audioManager.play('collect'); // no-op fallback; sfxEmberCollected already played
          audioManager.play(NAGADA_DUEL_THEME.voiceLineKeys.emberCollected);
        }
      });
      bus.on('specialStart', () => { setBodyMapState(BODY_MAP_IDLE); });
      bus.on('specialEnd', () => {
        setBodyMapState(BODY_MAP_IDLE);
        audioManager.play(NAGADA_DUEL_THEME.voiceLineKeys.stormEnd);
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
          const cueType = hudRef.current.activeCueType;
          if (lm && cueType && cueType !== 'decoy') {
            // Side-on prone the two wrists/elbows/shoulders overlap, so ONE
            // merged ring is drawn per PAIR — never four jittering rings.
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
            const jointIds = NAGADA_DUEL_THEME.jointMap[cueType].spotlightJointIds;
            const samples = jointIds.map((jointId) => ({ jointId, ...byId[jointId] }));
            const rendered = spotlight.update(performance.now(), jointIds, samples);
            for (const r of rendered) {
              const cx = r.x * canvas.width;
              const cy = r.y * canvas.height;
              ctx.save();
              ctx.globalAlpha = r.alpha;
              ctx.beginPath();
              ctx.arc(cx, cy, Math.max(10, canvas.width * 0.025), 0, Math.PI * 2);
              ctx.strokeStyle = cueType === 'low' ? '#FF7A45' : '#7DE3FF';
              ctx.lineWidth = 3;
              if (!reducedMotionRef.current) {
                ctx.shadowColor = ctx.strokeStyle;
                ctx.shadowBlur = 12;
              }
              ctx.stroke();
              ctx.restore();
            }
          }
          if (!reducedMotionRef.current) particles.update(16);
          particles.forEachActive((p) => {
            ctx.save();
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = '#FFC15E';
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
        frameCallback?.(null, ctx, canvas.width, canvas.height, null);
        lastDetectionTime = now;
        return;
      }

      try {
        const result = poseLandmarker.detectForVideo(video, now);
        let fresh = false;
        if (result?.landmarks?.length > 0) {
          lastLandmarks = result.landmarks[0];
          lastWorldLandmarks = result.worldLandmarks?.[0] ?? null;
          fresh = true;
        }
        lastLandmarksRef.current = fresh ? lastLandmarks : null; // read-only, for the fun-layer rAF loop only
        frameCallback?.(
          fresh ? lastLandmarks : null,
          ctx, canvas.width, canvas.height,
          fresh ? lastWorldLandmarks : null,
        );
      } catch {
        frameCallback?.(null, ctx, canvas.width, canvas.height, null);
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
      };
      track.addEventListener('ended', onEnded);
      trackEndedCleanup = () => track.removeEventListener('ended', onEnded);
    }

    function finishGame(rawData: RawGameData) {
      if (!alive) return;
      stopDetLoop();
      void releaseWakeLock();
      detachTrackListener();
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      cancelAllSpeech();
      lastRawDataRef.current = rawData; // read-only, for window.__KRIYA_DIAG()
      // rawScore: percentage of the ACTUAL reachable ceiling for the store —
      // derived from the same scoring.ts constants the report uses, never a
      // hard-coded divisor.
      // Real Ten Worlds pipeline is computed in ReportView via computeNagadaDuelScore.
      const totalPoints = rawData.baseScore + rawData.bonusScore;
      const rawScore = Math.round(Math.min(100, Math.max(0, (totalPoints / TOTAL_CEILING) * 100)));
      setPhase('done');
      if (funEnabled) {
        const rangaTilakEarned = rawData.embersCollected >= NAGADA_DUEL_THEME.rangaTilakThreshold;
        const extra = {
          rangaTilakEarned,
          embers: rawData.embersCollected,
          liveAnswered: rawData.liveCuesAnswered + rawData.stormCuesAnswered,
        };
        try {
          const shelf = recordRun(TROPHY_SHELF_GAME_ID, { score: rawScore, pinsEarnedThisRun: rangaTilakEarned ? 1 : 0 });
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
        if (!alive || activityStarted) return;
        setPhase('playing');
        // The intro line, once per session: short, skippable (the Mute button
        // is already on screen), and never repeated on a replay.
        if (funEnabled) {
          let introSeen = false;
          try { introSeen = window.sessionStorage.getItem(INTRO_SEEN_KEY) === '1'; } catch { introSeen = false; }
          if (!introSeen) {
            speak('Answer clean and fast, and the fire throws a spark.', 'normal');
            try { window.sessionStorage.setItem(INTRO_SEEN_KEY, '1'); } catch { /* private mode */ }
          }
        }
        // Double-tap guard: a second completion must not restart the round.
        if (activityStarted) return;
        activityStarted = true;
        void acquireWakeLock();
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
    liveRepLogRef.current = () => engines.activity?.getRawData().repLog ?? [];

    // Tab-hidden auto-pause — THIS game's own layer only (never the shared
    // shell). Wires straight to the activity engine's existing pause()/
    // resume(), which is idempotent, so a double-fire from a fast tab switch
    // cannot lose or double a cue.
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
          minPosePresenceConfidence:  0.5,
          minTrackingConfidence:      0.5,
        });

        if (!alive) return;
        setPhase('calib');
        setCalibUI({
          message:     'Get into a plank — full body in frame, arms straight',
          checklist:   [],
          jointChecklist: [],
          progress:    0,
          timerText:   '',
          showTimeout: false,
        });
        engines.calib!.start();
      } catch (err) {
        console.error('[NagadaDuel] Init failed:', err);
        if (alive) setCameraError('Camera access denied or unavailable. Please allow camera access and try again.');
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
      bus.removeAllListeners();
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, [funEnabled]); // eslint-disable-line react-hooks/exhaustive-deps

  const showCalibOverlay = phase === 'init' || phase === 'loading' || phase === 'calib';
  const showHUD          = phase === 'playing';
  const currentAct = NAGADA_DUEL_THEME.acts[actState.actIndex];

  // Cosmetic surprises: purely presentational, driven off the HUD's own round
  // clock, confined to COSMETIC_SAFE_WINDOWS (between cues, never in the
  // storm) and drawn off-centre. Never read by anything that scores.
  const elapsedMs = GAME.DURATION_MS - hud.remainingMs;
  const activeCosmetic = cosmetics.find(
    (c) => elapsedMs >= c.atMs && elapsedMs < c.atMs + COSMETIC_VISIBLE_MS,
  );

  return (
    <div className="relative w-full bg-black overflow-hidden" style={{ height: '100dvh' }}>

      {cameraError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0A0E17] z-50 gap-5 px-6">
          <p className="text-[#E8B04B] text-[18px] font-semibold text-center max-w-xs leading-relaxed">
            <span aria-hidden="true">⚠ </span>{cameraError}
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
            timeoutMessage="Place the phone on the floor about 2 metres to your side. Get into a plank on your hands so we can see your shoulders, elbows and wrists."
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
            tally={{ value: hud.countValue, total: hud.countTotal, label: 'embers' }}
            chips={[{ id: 'bonus', count: hud.bonusCount, label: 'Storm hit', tone: 'gain' }]}
            paused={false}
            scoreRightCss={HUD_SCORE_RIGHT_CSS}
            row2TopCss={HUD_ROW2_TOP_CSS}
            belowMessageTopCss={`calc(${HUD_BELOW_MESSAGE_PX}px + env(safe-area-inset-top, 0px))`}
          />
          {hud.stormActive && (
            <p
              className="absolute left-1/2 -translate-x-1/2 z-20 text-[18px] font-black uppercase tracking-widest pointer-events-none"
              style={{ top: `calc(${HUD_BELOW_MESSAGE_PX + 44}px + env(safe-area-inset-top, 0px))`, color: 'var(--gold)' }}
            >
              Chingari Toofan
            </p>
          )}

          {funEnabled && (
            <>
              {/* Act banner (visual only; timings are the frozen
                  0/10000/20000 boundaries — no cue timing changes). */}
              {actState.showBanner && currentAct && (
                <p
                  className="absolute inset-x-0 top-1/3 z-20 text-center text-[20px] font-black uppercase tracking-widest text-white pointer-events-none"
                  style={{ textShadow: '0 2px 12px rgba(0,0,0,0.8)' }}
                >
                  {currentAct.label}
                </p>
              )}

              {/* Mini body map — always visible, even during a decoy (when
                  the spotlight ring is off entirely). */}
              <div
                className="absolute z-20 rounded-lg bg-black/50 px-3 py-2 pointer-events-none"
                style={{ bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))', left: '16px' }}
              >
                <p className="text-[18px] font-semibold text-white">
                  {hud.activeCueType === 'decoy'
                    ? NAGADA_DUEL_THEME.decoyBodyMap.bodyLabel
                    : hud.activeCueType === 'low'
                      ? NAGADA_DUEL_THEME.jointMap.low.bodyLabel
                      : hud.activeCueType === 'high'
                        ? NAGADA_DUEL_THEME.jointMap.high.bodyLabel
                        : bodyMapState.label}
                </p>
              </div>

              {/* Range gauge readout — how far the position has travelled
                  toward the active cue's target, the SAME signal detection
                  reads. Never shown during a decoy (no target to gauge
                  toward). The ring itself is drawn on funCanvasRef with the
                  same transform. */}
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

              {/* Streak meter — charging toward the next ember. Shape AND
                  fill, never colour alone. */}
              <div
                className="absolute z-20 flex items-center gap-1.5 pointer-events-none"
                style={{ top: `calc(${HUD_ROW2_TOP_CSS} + 40px)`, left: '16px' }}
              >
                {Array.from({ length: NAGADA_DUEL_THEME.streakWindow }, (_, i) => (
                  <span
                    key={i}
                    className="block rounded-full"
                    style={{
                      width: 8, height: 8,
                      background: i < streakState.progress ? '#FF7A45' : 'rgba(255,255,255,0.25)',
                      border: i < streakState.progress ? '1px solid #FFFFFF' : '1px solid rgba(255,255,255,0.35)',
                    }}
                  />
                ))}
              </div>

              {/* Fire tug-of-war — display only, never a score. Soft
                  catch-up: every clean answer pushes it toward the
                  champion; a miss lets it drift back a little. */}
              <p
                className="absolute z-20 text-[18px] font-bold text-white bg-black/50 rounded-lg px-3 py-1 pointer-events-none"
                style={{ top: `calc(${HUD_BELOW_MESSAGE_PX + 70}px + env(safe-area-inset-top, 0px))`, right: '16px' }}
              >
                {fireToward === 0 ? 'The fire holds steady' : `Fire pushing toward the champion: ${fireToward}%`}
              </p>

              {/* A reaction label ("Lightning!"/"Quick!"/"Good") or the
                  decoy "Steady!" — label only, never points. */}
              {reactionMessage && (
                <p className="absolute inset-x-0 top-1/2 z-20 text-center text-[22px] font-black text-[color:var(--gold)] pointer-events-none"
                  style={{ textShadow: '0 2px 10px rgba(0,0,0,0.85)' }}>
                  {reactionMessage}
                </p>
              )}

              {/* A miss: never "OUT", never red, never a cross. */}
              {missMessage && (
                <p className="absolute inset-x-0 bottom-24 z-20 text-center text-[18px] font-semibold text-white bg-black/60 mx-auto max-w-xs rounded-lg py-2 px-3 pointer-events-none">
                  {missMessage}
                </p>
              )}

              {/* Replay variety: 2-3 seeded cosmetic events per run, only in
                  the gaps between cue windows, never during the Chingari
                  Toofan storm, never at screen centre, never loud. */}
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
        <div
          className="absolute inset-x-4 bottom-28 z-30 flex flex-col items-center gap-1 rounded-xl bg-black/70 px-4 py-3 text-center pointer-events-none"
          data-testid="nagada-end-screen"
        >
          {endScreenExtra.rangaTilakEarned && (
            <p className="text-[18px] font-black text-[color:var(--gold)]">The Ranga Tilak earned!</p>
          )}
          <p className="text-[18px] text-white">
            {endScreenExtra.embers} {endScreenExtra.embers === 1 ? 'ember' : 'embers'} ·{' '}
            {endScreenExtra.liveAnswered} clean {endScreenExtra.liveAnswered === 1 ? 'answer' : 'answers'}
          </p>
          <p className="text-[18px] text-white/90" aria-label={`Trophy shelf: ${endScreenExtra.shelf.pinsCollected} Tilaks earned, best score ${endScreenExtra.shelf.bestScore}`}>
            <span aria-hidden="true" className="mr-1 text-[color:var(--gold)]">
              {'●'.repeat(Math.min(endScreenExtra.shelf.pinsCollected, 10))}
              {endScreenExtra.shelf.pinsCollected > 10 ? ` +${endScreenExtra.shelf.pinsCollected - 10}` : ''}
            </span>
            Tilaks earned: {endScreenExtra.shelf.pinsCollected} · Your best so far: {endScreenExtra.shelf.bestScore}
          </p>
          <p className="text-[18px] text-white/80">Perform again to beat your best.</p>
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
embers     ${hud.embersText}
streak     ${hud.streakText}
cue type   ${hud.activeCueType ?? '-'}
range      ${hud.liveRangeFrac === null ? '-' : `${Math.round(hud.liveRangeFrac * 100)}%`}
storm      ${hud.stormActive}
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
