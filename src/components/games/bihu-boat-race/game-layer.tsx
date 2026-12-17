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
  createActivityEngine, GAME, REACHABLE_REEDS, roundTimerText, type ActivityEngine,
} from '@/games/bihu-boat-race/activity';
import { BONUS_CEILING } from '@/games/bihu-boat-race/scoring';
import { TEN_WORLDS_BASE_CEILING } from '@/lib/scoring/ten-worlds-spine';
import { cancelAllSpeech, speak, setMuted as setAudioMuted, preloadAudioAssets, sfxActChange } from '@/games/bihu-boat-race/audio';
import { acquireWakeLock, releaseWakeLock } from '@/lib/game/wake-lock';
import type {
  RawGameData, FrameCallback, CalibrationUIState, HUDState, JointCheckItem, NormalizedLandmark,
} from '@/games/bihu-boat-race/types';
import type { GameResult } from '@/lib/game/use-game-store';
import { CalibrationOverlay } from '@/components/games/shared/calibration-overlay-iso';
import ActivityHud from '@/components/games/shared/activity-hud';
import { HUD_BELOW_MESSAGE_PX, HUD_ROW2_TOP_CSS, HUD_SCORE_RIGHT_CSS } from '@/lib/game/hud-regions';
import { GameMessageSlot } from '@/components/games/shared/game-message-slot';
import { pickMessage, trackingLostMessage, type GameMessage } from '@/lib/game/game-message';
import { PlaySafetyLine } from '@/components/games/shared/play-safety-line';
import { getGamePalette } from '@/config/games/palette';
import { BIHU_BOAT_RACE_THEME } from '@/config/games/bihu-boat-race.theme';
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
import { createBihuOrbRules, bihuOrbScale } from '@/config/games/bihu-boat-race.orbs';
import { BODY_MAP_IDLE, bodyMapStateFor, type BodyMapState } from '@/lib/joint-focus/body-map';
import { ActCard } from '@/components/games/shared/world/act-card';
import { ProgressStrip } from '@/components/games/shared/world/diegetic';
import type { ActId } from '@/lib/fun/narrative/acts';
import {
  createVoiceGateState, canSpeakAmbient, canRepeat, noteAmbientSpoken, noteLineSpoken,
} from '@/lib/fun/narrative/voice-budget';
import {
  BIHU_ACTS, BIHU_FINALE_CARDS, BIHU_VOICE_LINES, BIHU_VOICE_BUDGET,
} from '@/config/games/bihu-boat-race.narrative';

/** Lower-third act/finale card state — mounted on a transition, self-unmounted by ActCard's own `onDone`. */
interface CardState { key: string; numeral: string; name: string; beat: string; accent: string; eyebrow?: string }

type Phase = 'init' | 'loading' | 'calib' | 'playing' | 'done';

const TROPHY_SHELF_GAME_ID = 'bihu-boat-race';

/** Derived total ceiling — never a stale hard-coded literal. */
const TOTAL_CEILING = TEN_WORLDS_BASE_CEILING + BONUS_CEILING;

/** Only ever shown first-run-of-session (sessionStorage, try/catch). */
const INTRO_SEEN_KEY = 'kriya:bihu-boat-race:intro-seen';

export interface GameLayerProps {
  age: number;
  gender: string;
  onComplete: (result: GameResult) => void;
}

const GAME_NAME = 'The Bihu Boat Race';
const PALETTE = getGamePalette('bihu-boat-race');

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
  const [muted, setMuted] = useState(false);
  const [card, setCard] = useState<CardState | null>(null);
  const [bodyMapState, setBodyMapState] = useState<BodyMapState>(BODY_MAP_IDLE);
  const [endScreenExtra, setEndScreenExtra] = useState<{
    shelf: TrophyShelfRecord; bihuOarEarned: boolean; reeds: number; cleanStrokes: number; score: number; isNewBest: boolean;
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
  /** One seed per run: replayed cosmetics are deterministic for a given seed,
   *  and the seed is printed in the diagnostics dump so a session can be
   *  reproduced exactly. Never read by anything that scores. */
  const [cosmeticSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000));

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
      calibrationLog: calibLogRef.current,
      // Live while playing (the engine's own read-only snapshot), else the last run's.
      repLog: activityRef.current?.getRawData().repLog ?? lastRawDataRef.current?.repLog ?? [],
      rawData: lastRawDataRef.current,
    });
    return () => { delete w.__KRIYA_DIAG; };
  }, [cosmeticSeed, funEnabled, reducedMotion, phase]);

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
    // The painted world: reacts to the same bus events, draws behind the spotlight/orbs/particles.
    let world: WorldRuntime | null = null;
    if (funEnabled) {
      world = createWorldRuntime({
        bus, scene: BIHU_BOAT_RACE_THEME.scene, particles,
        reducedMotion: () => reducedMotionRef.current, sceneEnabled,
        getJoint: () => {
          const lm = lastLandmarksRef.current;
          if (!lm) return null;
          return { x: ((lm[15]?.x ?? 0) + (lm[16]?.x ?? 0)) / 2, y: ((lm[15]?.y ?? 0) + (lm[16]?.y ?? 0)) / 2 };
        },
        onCaption: worldUi.onCaption, onCollectArrive: worldUi.onCollectArrive,
        cosmeticSeed,
      });
    }
    // Green orbs / red zone — built at calibration (needs the patient's scale) and only
    // when the fun layer is on. A picture of engine events, never a source of them.
    let orbRuntime: OrbRuntime | null = null;
    const spotlight = new SpotlightRenderer();
    // Every sound this game already fires directly from audio.ts (target
    // appear, stroke scored, rhythm break, reed collected, Final Stretch
    // start, complete chime) keeps firing from there unchanged — wiring the
    // same sound here too would double-play it. No assetUrl anywhere yet, so
    // every key falls back to the existing speak()/tone helpers. Act-change
    // speech is budgeted narration (see the voice gate below) and is spoken
    // directly from the act's own beat, never through this manager.
    const audioManager = new AudioManager({
      assets: {
        [BIHU_BOAT_RACE_THEME.voiceLineKeys.reedCollected]: {
          kind: 'voice',
          synthFallback: () => { if (!mutedRef.current) speak(BIHU_VOICE_LINES.firstReed, 'normal'); },
        },
        [BIHU_BOAT_RACE_THEME.voiceLineKeys.finalStretchEnd]: {
          kind: 'voice',
          synthFallback: () => { if (!mutedRef.current) speak(BIHU_VOICE_LINES.finalStretchEnd, 'normal'); },
        },
        collect: {
          kind: 'sfx',
          synthFallback: () => {}, // sfxReedCollected() already fires from activity.ts
        },
      },
    });

    // ── Narration budget (see voice-budget.ts): always redundant to a
    // visual cue that stands on its own, and a new line always replaces
    // (cancelAllSpeech()) rather than queues. Never narrates the rival mid-run.
    const voiceGate = createVoiceGateState();
    let lastCardActIndex = -1;
    let firstReedSpoken = false;
    function speakAmbient(text: string, lineKey: string, nowS: number, insideFinalStretch: boolean): void {
      if (mutedRef.current) return;
      if (!canSpeakAmbient(BIHU_VOICE_BUDGET, voiceGate, nowS, insideFinalStretch)) return;
      if (!canRepeat(BIHU_VOICE_BUDGET, voiceGate, lineKey, nowS)) return;
      cancelAllSpeech(); // replace, never queue
      speak(text, 'normal');
      noteAmbientSpoken(voiceGate, nowS);
      noteLineSpoken(voiceGate, lineKey, nowS);
    }
    function speakAlways(text: string, lineKey: string, nowS: number): void {
      if (mutedRef.current) return;
      if (!canRepeat(BIHU_VOICE_BUDGET, voiceGate, lineKey, nowS)) return;
      cancelAllSpeech(); // may interrupt — the Final Stretch's own beat always speaks
      speak(text, 'normal');
      noteLineSpoken(voiceGate, lineKey, nowS);
    }

    // The candidate hold window (900ms) ending exactly at
    // FINAL_STRETCH_START_MS is NOT wired here: this game's own base
    // schedule leaves only a 625ms gap before the Final Stretch — under the
    // 900ms floor (see finale-windows.test.ts) — so a hold card would never
    // actually render. Nagada Duel's game-layer.tsx omits the same dead
    // branch for the identical reason; mirrored here rather than building
    // untestable, never-taken code.

    if (funEnabled) {
      bus.on('phaseChanged', (p) => {
        const next = acts.update(p.phaseIndex * 10000);
        setActState(next);
        const meta = BIHU_ACTS[(next.actIndex + 1) as ActId];
        if (next.actIndex !== lastCardActIndex && meta) {
          lastCardActIndex = next.actIndex;
          sfxActChange(); // a distinct sting for the act change, then (budget permitting) the voice line
          setCard({ key: `act-${meta.id}`, numeral: meta.numeral, name: meta.name, beat: meta.beat, accent: meta.accent });
          const elapsedNow = GAME.DURATION_MS - hudRef.current.remainingMs;
          const insideFinalStretch = elapsedNow >= GAME.FINAL_STRETCH_START_MS && elapsedNow < GAME.FINAL_STRETCH_END_MS;
          speakAmbient(meta.beat, `act-${meta.id}`, elapsedNow / 1000, insideFinalStretch);
        }
      });
      bus.on('cue', () => {
        // The oar-handle ring lights up on wrists+shoulders (reach) or
        // elbows+shoulders (pull) — set from the HUD's own activePhase below,
        // since the cue event alone doesn't say which half is starting.
      });
      bus.on('repScored', () => {
        // A clean stroke: every oar dips together and the boat surges forward.
        // There is no rival boat and no goal in this scene — see
        // bihu-boat-race.scene.ts.
        streakMeter.onClean(); // the burst itself now bursts from the orb (orb-runtime.ts)
      });
      bus.on('repMissed', () => {
        streakMeter.onMiss();
        setMissMessage(BIHU_BOAT_RACE_THEME.missLine);
        setTimeout(() => { if (alive) setMissMessage(null); }, 1800);
      });
      streakMeter.onEvent((e) => {
        setStreakState(streakMeter.state);
        if (e.type === 'filled') {
          audioManager.play('collect'); // no-op fallback; sfxReedCollected already played
          // "A reed, tied onto your cord" — once, on the first reed only; the
          // cord itself (drawn by activity.ts's drawReedCord) carries every
          // reed after that.
          if (!firstReedSpoken) {
            firstReedSpoken = true;
            audioManager.play(BIHU_BOAT_RACE_THEME.voiceLineKeys.reedCollected);
          }
        }
      });
      bus.on('specialStart', () => {
        setBodyMapState(BODY_MAP_IDLE);
        const meta = BIHU_ACTS[Math.max(1, Math.min(3, lastCardActIndex + 1)) as ActId];
        setCard({
          key: 'final-stretch-rush', numeral: meta.numeral, name: BIHU_FINALE_CARDS.rush.name,
          beat: BIHU_FINALE_CARDS.rush.beat, accent: meta.accent, eyebrow: BIHU_FINALE_CARDS.rush.eyebrow,
        });
        speakAlways(BIHU_FINALE_CARDS.rush.beat, 'final-stretch-rush', GAME.FINAL_STRETCH_START_MS / 1000);
      });
      bus.on('specialEnd', () => {
        setBodyMapState(BODY_MAP_IDLE);
        audioManager.play(BIHU_BOAT_RACE_THEME.voiceLineKeys.finalStretchEnd);
      });
      bus.on('gameEnd', () => {
        // The two boats settle at the positions they earned and hold — the
        // last frame of play says how the race went. Presentation only,
        // resolved entirely inside the shared scene renderer; never read
        // back here. See stake-resolution.test.ts / rival.test.ts.
        world?.renderer.freezeGoal();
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
              ctx.strokeStyle = BIHU_BOAT_RACE_THEME.scene.spotlightColor;
              ctx.lineWidth = 3;
              ctx.shadowColor = BIHU_BOAT_RACE_THEME.scene.spotlightColor;
              ctx.shadowBlur = calm ? 0 : 12; // reduced motion: no glow
              ctx.stroke();
              ctx.restore();
            }
            // The arc beside the working wrists — the engine's own live range fraction, unchanged.
            const fill = arcFillFrom(hudRef.current.liveRangeFrac);
            const ring = rendered[0];
            if (fill !== null && ring) {
              drawRangeArc(ctx, ring.x * canvas.width, ring.y * canvas.height, canvas.width * 0.045, fill,
                BIHU_BOAT_RACE_THEME.scene.spotlightColor, ring.alpha, reducedMotionRef.current);
            }
          }
          if (orbRuntime) {
            const sample = lm ? { lm, atMs: lastLandmarksAtRef.current } : null;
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
      const result: GameResult = {
        rawScore,
        duration: GAME.DURATION_MS / 1000,
        rawData: rawData as unknown as Record<string, unknown>,
      };
      if (funEnabled) {
        const bihuOarEarned = rawData.riverReedsCollected >= BIHU_BOAT_RACE_THEME.bihuOarThreshold;
        const prevBest = getTrophyShelf(TROPHY_SHELF_GAME_ID).bestScore;
        let shelf: TrophyShelfRecord;
        try {
          shelf = recordRun(TROPHY_SHELF_GAME_ID, { score: rawScore, pinsEarnedThisRun: bihuOarEarned ? 1 : 0 });
        } catch {
          shelf = getTrophyShelf(TROPHY_SHELF_GAME_ID);
        }
        setEndScreenExtra({
          shelf, bihuOarEarned, reeds: rawData.riverReedsCollected, cleanStrokes: rawData.cleanStrokesCompleted,
          score: rawScore, isNewBest: rawScore > prevBest,
        });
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
        // is already on screen), and never repeated on a replay. The safety
        // line is NOT story and stays exactly as it is, outside the voice
        // budget entirely; the story line ("Find the drum.") is queued right
        // after it — speak() queues rather than cancels (see audio.ts), so
        // the two play back to back without either being dropped.
        if (funEnabled) {
          let introSeen = false;
          try { introSeen = window.sessionStorage.getItem(INTRO_SEEN_KEY) === '1'; } catch { introSeen = false; }
          if (!introSeen) {
            speak('Lie face down with the camera at your side, and move gently. Stop if you feel any pain.', 'normal');
            speak(BIHU_VOICE_LINES.runStart, 'normal');
            try { window.sessionStorage.setItem(INTRO_SEEN_KEY, '1'); } catch { /* private mode */ }
          }
        }
        engines.activity!.startGame(calData);
        if (funEnabled) { world?.start(performance.now()); animFrameId = requestAnimationFrame(funRenderLoop); }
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

    preloadAudioAssets(); // the real audio files load during calibration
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
  const currentActMeta = BIHU_ACTS[Math.max(1, Math.min(3, actState.actIndex + 1)) as ActId];

  const elapsedMs = GAME.DURATION_MS - hud.remainingMs;
  const runProgress = Math.max(0, Math.min(1, elapsedMs / GAME.DURATION_MS));
  const bodyMapShown: BodyMapState = hud.activePhase
    ? bodyMapStateFor([...BIHU_BOAT_RACE_THEME.jointMap[hud.activePhase].bodyRegions], BIHU_BOAT_RACE_THEME.jointMap[hud.activePhase].bodyLabel)
    : bodyMapState;

  // One message slot, arbitrated by tier — see game-message.ts. Tier 1
  // (tracking lost) beats tier 3 (the encouraging post-miss nudge).
  const message: GameMessage | null = pickMessage([
    poseLost && trackingLostMessage(),
    missMessage ? { tier: 3, key: 'miss', text: missMessage, tone: 'nudge' } : null,
  ]);

  return (
    <div className="relative w-full bg-black overflow-hidden" style={{ height: '100dvh' }}>

      {cameraError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-background z-50 gap-5 px-6">
          <p className="flex items-start gap-2 text-white text-[18px] text-center max-w-xs leading-relaxed">
            <span aria-hidden="true" className="mt-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-accent-amber text-[14px] font-black text-accent-amber">i</span>
            <span>{cameraError}</span>
          </p>
          <button type="button"
            onClick={() => { if (typeof window !== 'undefined') window.location.reload(); }}
            className="px-6 py-2.5 rounded-lg bg-accent-teal text-background font-bold text-[18px]">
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
                    background: item.pass ? 'color-mix(in srgb, var(--color-accent-green) 25%, transparent)' : 'color-mix(in srgb, var(--color-accent-amber) 25%, transparent)',
                    color: item.pass ? 'var(--color-accent-green)' : 'var(--color-accent-amber)',
                    border: `1px solid ${item.pass ? 'var(--color-accent-green)' : 'var(--color-accent-amber)'}`,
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
            // Two streak indicators is one too many (see the world contract):
            // when the fun layer draws its own Rhythm meter in WorldOverlay
            // below, this dot strip steps aside; with `?fun=0` (no
            // WorldOverlay at all) it is the only one, so it stays.
            phase={funEnabled ? null : { label: 'Streak', count: hud.streakSize, lit: hud.streakLit }}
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
              style={{ top: `calc(${HUD_BELOW_MESSAGE_PX + 44}px + env(safe-area-inset-top, 0px))`, color: PALETTE.secondary }}
            >
              Final Stretch
            </p>
          )}

          <PlaySafetyLine elapsedMs={elapsedMs} />

          {funEnabled && (
            <>
              {/* Act / finale card — lower third, pointer-events-none, self-
                  unmounts on its own animationend. Timings are still the
                  frozen 0/10000/20000 boundaries and the engine's own Final
                  Stretch window — nothing here changes cue timing. */}
              {card && (
                <ActCard
                  key={card.key}
                  numeral={card.numeral}
                  name={card.name}
                  beat={card.beat}
                  accent={card.accent}
                  eyebrow={card.eyebrow}
                  reduced={reducedMotion}
                  onDone={() => setCard(null)}
                />
              )}

              {/* Ten short reed marks along the top, filling as the run goes
                  — never a number. */}
              <div
                className="absolute z-20 pointer-events-none"
                style={{ top: `calc(${HUD_BELOW_MESSAGE_PX + 70}px + env(safe-area-inset-top, 0px))`, right: '16px' }}
              >
                <ProgressStrip
                  segments={10}
                  progress={runProgress}
                  palette={{ lit: currentActMeta.accent, unlit: 'rgba(255,255,255,0.18)' }}
                  shape="M0.4 0.05 H0.6 V0.95 H0.4 Z"
                  size={12}
                />
              </div>

              {/* The world's DOM pieces: body map (front + back), the rhythm meter charging toward
                  the next river reed, the reed tally that pops, and the caption. The range arc is
                  drawn on the fun canvas beside the working wrists. There is no rival boat and no
                  rival number anywhere — see stake-resolution.test.ts. This used to also carry its
                  own hand-rolled "Rival" dot chip; removed. */}
              <WorldOverlay
                scene={BIHU_BOAT_RACE_THEME.scene}
                bodyMap={bodyMapShown}
                streak={{ progress: streakState.progress, window: BIHU_BOAT_RACE_THEME.streakWindow }}
                streakLabel="Rhythm"
                collect={{ count: worldUi.collectCount, max: REACHABLE_REEDS, popKey: worldUi.popKey }}
                caption={worldUi.caption}
                reducedMotion={reducedMotion}
              />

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
          scene={BIHU_BOAT_RACE_THEME.scene}
          gameName={GAME_NAME}
          haul={{ count: endScreenExtra.reeds, max: REACHABLE_REEDS }}
          earned={endScreenExtra.bihuOarEarned ? BIHU_BOAT_RACE_THEME.earnedItem : null}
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
          className="absolute z-40 rounded bg-black/75 px-2 py-1.5 text-[11px] leading-tight text-accent-green pointer-events-none"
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
reps       ${lastRawDataRef.current?.repLog.length ?? 0} logged
__KRIYA_DIAG() for the full dump`}
        </pre>
      )}

      <GameMessageSlot message={message} />
    </div>
  );
}
