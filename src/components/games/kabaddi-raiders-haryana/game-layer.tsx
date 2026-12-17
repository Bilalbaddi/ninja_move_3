'use client';

/**
 * GameLayer — The Kabaddi Raiders of Haryana (NG7 — Reverse Crunch).
 *
 * Phase machine: init → loading → calib → playing → done
 * Mirror convention: CSS scaleX(-1) on canvas; raw lm.x * w in game engine.
 *
 * Fun layer + Joint Focus wiring ("Slip the defenders"): a `GameEventBus` is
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
import { createCalibrationEngine, type CalibrationEngine } from '@/games/kabaddi-raiders-haryana/calibration';
import {
  createActivityEngine, GAME, REACHABLE_RAID_POINTS, REP_OPPORTUNITIES_TOTAL, creditedRepsTotal,
  _buildBaseSchedule, _buildFinalRaidSchedule,
  type ActivityEngine,
} from '@/games/kabaddi-raiders-haryana/activity';
import {
  SessionRecorder, downloadSession, countCheck, type RecordedSession,
} from '@/lib/game/session-recorder';
import { BONUS_CEILING } from '@/games/kabaddi-raiders-haryana/scoring';
import { TEN_WORLDS_BASE_CEILING } from '@/lib/scoring/ten-worlds-spine';
import { cancelAllSpeech, speak, setMuted as setAudioMuted, preloadAudioAssets, sfxActChange } from '@/games/kabaddi-raiders-haryana/audio';
import { acquireWakeLock, releaseWakeLock } from '@/lib/game/wake-lock';
import type {
  RawGameData, FrameCallback, CalibrationUIState, HUDState, JointCheckItem, NormalizedLandmark,
} from '@/games/kabaddi-raiders-haryana/types';
import type { GameResult } from '@/lib/game/use-game-store';
import { CalibrationOverlay } from '@/components/games/shared/calibration-overlay-iso';
import ActivityHud from '@/components/games/shared/activity-hud';
import { HUD_BELOW_MESSAGE_PX, HUD_ROW2_TOP_CSS, HUD_SCORE_RIGHT_CSS } from '@/lib/game/hud-regions';
import { GameMessageSlot } from '@/components/games/shared/game-message-slot';
import { pickMessage, trackingLostMessage, type GameMessage } from '@/lib/game/game-message';
import { PlaySafetyLine } from '@/components/games/shared/play-safety-line';
import { getGamePalette } from '@/config/games/palette';
import { KABADDI_RAIDERS_HARYANA_THEME } from '@/config/games/kabaddi-raiders-haryana.theme';
import { isFunLayerEnabled } from '@/lib/fun/kill-switch';
import { GameEventBus } from '@/lib/fun/event-bus';
import { StreakMeter, type StreakMeterState } from '@/lib/fun/streak-meter';
import { ActBannerTracker, type ActBannerState } from '@/lib/fun/act-banner';
import { ParticlePool } from '@/lib/fun/particles';
import { createOrbRuntime, type OrbRuntime } from '@/lib/joint-focus/orb-runtime';
import { setOrbTonesMuted } from '@/lib/joint-focus/orb-tones';
import { createKabaddiOrbRules, kabaddiOrbScale } from '@/config/games/kabaddi-raiders-haryana.orbs';
import { AudioManager } from '@/lib/fun/audio-manager';
import { recordRun, getTrophyShelf, type TrophyShelfRecord } from '@/lib/fun/trophy-shelf';
import type { CosmeticPick, SafeWindow } from '@/lib/fun/cosmetic-scheduler';
import { SpotlightRenderer } from '@/lib/joint-focus/spotlight';
import { arcFillFrom, drawRangeArc } from '@/lib/joint-focus/range-arc';
import { createWorldRuntime, type WorldRuntime } from '@/lib/fun/scene/world-runtime';
import { isSceneEnabled } from '@/lib/fun/scene/scene-flag';
import { WorldOverlay } from '@/components/games/shared/world/world-overlay';
import { WorldEndScreen } from '@/components/games/shared/world/end-screen';
import { useWorldUi } from '@/components/games/shared/world/use-world-ui';
import { bodyMapStateFor, BODY_MAP_IDLE, type BodyMapState } from '@/lib/joint-focus/body-map';
import { ActCard } from '@/components/games/shared/world/act-card';
import { ProgressStrip } from '@/components/games/shared/world/diegetic';
import type { ActId } from '@/lib/fun/narrative/acts';
import { finaleWindows, isHeldBeat, shouldShowHold } from '@/lib/fun/narrative/finale';
import {
  createVoiceGateState, canSpeakAmbient, canRepeat, noteAmbientSpoken, noteLineSpoken,
} from '@/lib/fun/narrative/voice-budget';
import {
  KABADDI_ACTS, KABADDI_FINALE_CARDS, KABADDI_VOICE_LINES, KABADDI_VOICE_BUDGET, pickKabaddiCosmetics,
} from '@/config/games/kabaddi-raiders-haryana.narrative';

/** Lower-third act/finale card state — mounted on a transition, self-unmounted by ActCard's own `onDone`. */
interface CardState { key: string; numeral: string; name: string; beat: string; accent: string; eyebrow?: string }

type Phase = 'init' | 'loading' | 'calib' | 'playing' | 'done';

const TROPHY_SHELF_GAME_ID = 'kabaddi-raiders-haryana';

/** Derived total ceiling — never a hard-coded literal, not even the spec's own total.
 *  See scoring.ts's BONUS_CEILING doc comment. */
const TOTAL_CEILING = TEN_WORLDS_BASE_CEILING + BONUS_CEILING;

/** Only ever shown first-run-of-session (sessionStorage, try/catch). */
const INTRO_SEEN_KEY = 'kriya:kabaddi-raiders-haryana:intro-seen';

/**
 * Windows in which a cosmetic surprise may appear: only in the tail of a cue's
 * window, after the part the patient spends reaching for the marker
 * (COSMETIC_QUIET_FRAC of it) and before the next cue lands — and never once the
 * Final Raid has begun. The cue windows run into each other (a cue's window is
 * the gap to the next cue), so there is no dead time BETWEEN them any more.
 * Derived from the real schedule, so it can never drift into the reach.
 */
export const COSMETIC_QUIET_FRAC = 0.6;
export const COSMETIC_SAFE_WINDOWS: SafeWindow[] = _buildBaseSchedule()
  .map((cue, i, all) => ({
    startMs: cue.timeMs + COSMETIC_QUIET_FRAC * cue.windowMs,
    endMs: i + 1 < all.length ? all[i + 1].timeMs : GAME.FINAL_RAID_START_MS,
  }))
  .filter((w) => w.endMs - w.startMs > 250 && w.endMs <= GAME.FINAL_RAID_START_MS);

export interface GameLayerProps {
  age: number;
  gender: string;
  onComplete: (result: GameResult) => void;
}

const GAME_NAME = 'The Kabaddi Raiders of Haryana';
const PALETTE = getGamePalette('kabaddi-raiders-haryana');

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
    timerText: `${GAME.DURATION_MS / 1000}s`, tucksText: `0/${REP_OPPORTUNITIES_TOTAL}`, streakText: '0',
    raidPointsText: `0/${REACHABLE_RAID_POINTS}`, finalRaidActive: false,
    remainingMs: GAME.DURATION_MS, countValue: 0, countTotal: REP_OPPORTUNITIES_TOTAL,
    streakLit: 0, streakSize: GAME.STREAK_WINDOW, bonusCount: 0,
    liveRangeFrac: null, activePhase: null, restHint: false,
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
    shelf: TrophyShelfRecord; kambalEarned: boolean; raidPoints: number; cleanTucks: number; score: number; isNewBest: boolean;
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
  // Act-scoped, not just seeded: each cosmetic only ever fires in the act
  // it's written for (kabaddi-raiders-haryana.narrative.ts's
  // KABADDI_ACT_COSMETICS) — never floats loose across the whole run.
  const [cosmetics] = useState<CosmeticPick[]>(() => pickKabaddiCosmetics(cosmeticSeed, COSMETIC_SAFE_WINDOWS));

  const mutedRef = useRef(muted);
  // Mute silences EVERYTHING: the module-level flag in audio.ts guards every
  // tone and utterance, including the ones activity.ts/calibration.ts fire
  // directly, and cancels any speech already in flight.
  useEffect(() => { mutedRef.current = muted; setAudioMuted(muted); setOrbTonesMuted(muted); }, [muted]);
  // The live activity engine, for READ-ONLY diagnostics (getRawData()).
  const activityRef = useRef<ActivityEngine | null>(null);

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
  const calibLogRef = useRef<{ atMs: number; message: string }[]>([]);
  // ?debug=1 only: the raw landmark stream of the round, buffered in memory
  // and written out once at the end (see lib/game/session-recorder.ts). A
  // disabled recorder is inert, so a normal session records nothing.
  const recorderRef = useRef<SessionRecorder | null>(null);
  if (recorderRef.current === null) recorderRef.current = new SessionRecorder('kabaddi-raiders-haryana', debugEnabled);
  const sessionRef = useRef<RecordedSession | null>(null);

  // window.__KRIYA_DIAG() — per-rep log, calibration log and the run's seed.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const w = window as unknown as Record<string, unknown>;
    w.__KRIYA_DIAG = () => ({
      game: 'kabaddi-raiders-haryana',
      seed: cosmeticSeed,
      funEnabled,
      reducedMotion,
      phase,
      ceilings: { base: TEN_WORLDS_BASE_CEILING, bonus: BONUS_CEILING, total: TOTAL_CEILING },
      reachableRaidPoints: REACHABLE_RAID_POINTS,
      baseTuckCount: GAME.BASE_TUCK_COUNT,
      finalRaidTuckCount: GAME.FINAL_RAID_TUCK_COUNT,
      creditedRepsTotal: lastRawDataRef.current?.creditedRepsTotal ?? hudRef.current.countValue,
      repOpportunitiesTotal: REP_OPPORTUNITIES_TOTAL,
      cosmetics,
      calibrationLog: calibLogRef.current,
      // Live per-rep log while the round runs (the engine's read-only getter),
      // the final one once it has ended.
      repLog: (phase === 'playing' && activityRef.current
        ? activityRef.current.getRawData().repLog
        : lastRawDataRef.current?.repLog) ?? [],
      rawData: lastRawDataRef.current,
    });
    // ?debug=1 — the recorded session (available once the round has ended).
    if (debugEnabled) {
      w.__KRIYA_SESSION = () => sessionRef.current;
      w.__KRIYA_DOWNLOAD_SESSION = () => (sessionRef.current ? downloadSession(sessionRef.current) : false);
    }
    return () => { delete w.__KRIYA_DIAG; delete w.__KRIYA_SESSION; delete w.__KRIYA_DOWNLOAD_SESSION; };
  }, [cosmeticSeed, funEnabled, reducedMotion, phase, cosmetics, debugEnabled]);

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
    // Double-tap guard: however many times calibration reports "complete",
    // the round starts exactly once.
    let roundStarted = false;
    let wakeLockWanted = false;
    let videoTracks: MediaStreamTrack[] = [];

    // The camera vanishing mid-round (unplugged, revoked, taken by another
    // app): pause the clock and say so kindly, with a way back.
    function onTrackEnded() {
      if (!alive) return;
      engines.activity?.pause();
      recorderRef.current?.event('pause');
      setCameraError('The camera stopped — check it and tap Retry.');
    }
    function detachTrackListeners() {
      videoTracks.forEach(t => t.removeEventListener('ended', onTrackEnded));
      videoTracks = [];
    }

    // ── Fun layer + Joint Focus wiring ──────────────────────────────────
    const bus = new GameEventBus();
    const streakMeter = new StreakMeter({
      windowSize: KABADDI_RAIDERS_HARYANA_THEME.streakWindow,
      maxCollections: KABADDI_RAIDERS_HARYANA_THEME.maxCollectibles,
    });
    const acts = new ActBannerTracker({
      actStartBoundariesMs: KABADDI_RAIDERS_HARYANA_THEME.acts.map((a) => a.startMs),
    });
    const particles = new ParticlePool(48);
    // The painted world: reacts to the same bus events, draws behind the spotlight/orbs/particles.
    let world: WorldRuntime | null = null;
    if (funEnabled) {
      world = createWorldRuntime({
        bus, scene: KABADDI_RAIDERS_HARYANA_THEME.scene, particles,
        reducedMotion: () => reducedMotionRef.current, sceneEnabled,
        getJoint: () => {
          const lm = lastLandmarksRef.current;
          if (!lm) return null;
          return { x: ((lm[25]?.x ?? 0) + (lm[26]?.x ?? 0)) / 2, y: ((lm[25]?.y ?? 0) + (lm[26]?.y ?? 0)) / 2 };
        },
        onCaption: worldUi.onCaption, onCollectArrive: worldUi.onCollectArrive,
        cosmeticSeed, cosmeticPicks: cosmetics,
      });
    }
    const spotlight = new SpotlightRenderer();
    // Green tuck orb / return orb / red shoulder zone — built at calibration (it needs the
    // patient's scale), only when the fun layer is on. A picture of engine events, never a source.
    let orbRuntime: OrbRuntime | null = null;
    // Every sound this game already fires directly from audio.ts (marker
    // appear, tuck scored, momentum fault, raid point, Final Raid start,
    // complete chime) keeps firing from there unchanged — wiring the same
    // sound here too would double-play it. No assetUrl anywhere yet, so
    // every key falls back to the existing speak()/tone helpers. Act-change
    // and raid-point speech are budgeted narration (see the voice gate
    // below) and are spoken directly, never through this manager.
    const audioManager = new AudioManager({
      assets: {
        [KABADDI_RAIDERS_HARYANA_THEME.voiceLineKeys.lowerSlowly]: {
          kind: 'voice',
          synthFallback: () => { if (!mutedRef.current) speak(KABADDI_VOICE_LINES.lowerSlowly, 'normal'); },
        },
        [KABADDI_RAIDERS_HARYANA_THEME.voiceLineKeys.finalRaidEnd]: {
          kind: 'voice',
          synthFallback: () => { if (!mutedRef.current) speak(KABADDI_VOICE_LINES.finalRaidEnd, 'normal'); },
        },
        collect: {
          kind: 'sfx',
          synthFallback: () => {}, // sfxRaidPointCollected() already fires from activity.ts
        },
      },
    });

    let lastLowerSlowlySpeechMs = -Infinity;

    // ── Narration budget (see voice-budget.ts): always redundant to a
    // visual cue that stands on its own, and a new line always replaces
    // (cancelAllSpeech()) rather than queues. Never narrates a miss. This
    // gate is entirely separate from the "Lower slowly" form cue above
    // (still routed through `audioManager`, still exempt from this budget —
    // see voice-budget.test.ts).
    const voiceGate = createVoiceGateState();
    let lastCardActIndex = -1;
    let firstRaidPointSpoken = false;
    function speakAmbient(text: string, lineKey: string, nowS: number, insideFinalRaid: boolean): void {
      if (mutedRef.current) return;
      if (!canSpeakAmbient(KABADDI_VOICE_BUDGET, voiceGate, nowS, insideFinalRaid)) return;
      if (!canRepeat(KABADDI_VOICE_BUDGET, voiceGate, lineKey, nowS)) return;
      cancelAllSpeech(); // replace, never queue
      speak(text, 'normal');
      noteAmbientSpoken(voiceGate, nowS);
      noteLineSpoken(voiceGate, lineKey, nowS);
    }
    function speakAlways(text: string, lineKey: string, nowS: number): void {
      if (mutedRef.current) return;
      if (!canRepeat(KABADDI_VOICE_BUDGET, voiceGate, lineKey, nowS)) return;
      cancelAllSpeech(); // may interrupt — the Final Raid's own beats always speak
      speak(text, 'normal');
      noteLineSpoken(voiceGate, lineKey, nowS);
    }

    // The candidate hold window (900ms) ending exactly at FINAL_RAID_START_MS,
    // and whether the REAL gap in this game's own base cue schedule is long
    // enough to show it at all — see finale-windows.test.ts for the measured
    // value. Neither this nor the raid card below can move a cue timestamp,
    // the tuck count or any point value: the window is read from GAME, never
    // re-declared.
    const finaleWindow = finaleWindows(GAME.DURATION_MS, GAME.FINAL_RAID_START_MS, GAME.FINAL_RAID_END_MS);
    const lastBaseCueMs = Math.max(..._buildBaseSchedule().map((c) => c.timeMs));
    const showHoldCard = shouldShowHold(GAME.FINAL_RAID_START_MS - lastBaseCueMs);
    let holdCardArmed = false;

    if (funEnabled) {
      bus.on('phaseChanged', (p) => {
        const next = acts.update(p.phaseIndex * 10000);
        setActState(next);
        const meta = KABADDI_ACTS[(next.actIndex + 1) as ActId];
        if (next.actIndex !== lastCardActIndex && meta) {
          lastCardActIndex = next.actIndex;
          sfxActChange(); // a distinct sting for the act change, then (budget permitting) the voice line
          setCard({ key: `act-${meta.id}`, numeral: meta.numeral, name: meta.name, beat: meta.beat, accent: meta.accent });
          const elapsedNow = GAME.DURATION_MS - hudRef.current.remainingMs;
          const insideFinalRaid = elapsedNow >= GAME.FINAL_RAID_START_MS && elapsedNow < GAME.FINAL_RAID_END_MS;
          speakAmbient(meta.beat, `act-${meta.id}`, elapsedNow / 1000, insideFinalRaid);
        }
      });
      bus.on('cue', () => {
        // The raider's ring lights up on the knees + hips for the RISE half.
        setBodyMapState(bodyMapStateFor(
          KABADDI_RAIDERS_HARYANA_THEME.jointMap.RISE.bodyRegions,
          KABADDI_RAIDERS_HARYANA_THEME.jointMap.RISE.bodyLabel,
        ));
      });
      bus.on('repScored', () => {
        // Never a second, separately-tracked number here (see stake-resolution.test.ts).
        streakMeter.onClean();
        // prefers-reduced-motion: the whiff burst is the only moving cosmetic
        // here, so it is simply not spawned rather than animated slower.
        // (the burst itself now bursts from the orb — orb-runtime.ts)
      });
      bus.on('repMissed', (p) => {
        streakMeter.onMiss();
        setMissMessage(KABADDI_RAIDERS_HARYANA_THEME.missLine);
        setTimeout(() => { if (alive) setMissMessage(null); }, 1800);
        // "Lower slowly" only when the code actually measured a dropped or
        // uncontrolled return — never a generic nag. A form cue, not
        // narration: never routed through the voice gate above, and never
        // suppressed by its ambient budget (see voice-budget.test.ts).
        if (p.reason === 'lower-timeout') {
          const now = performance.now();
          if (now - lastLowerSlowlySpeechMs >= 6000) {
            lastLowerSlowlySpeechMs = now;
            audioManager.play(KABADDI_RAIDERS_HARYANA_THEME.voiceLineKeys.lowerSlowly);
          }
        }
      });
      streakMeter.onEvent((e) => {
        setStreakState(streakMeter.state);
        if (e.type === 'filled') {
          audioManager.play('collect'); // no-op fallback; sfxRaidPointCollected already played
          // The coach's call, once per run — the chalk board (the shared
          // collect tally) carries every raid point after the first.
          if (!firstRaidPointSpoken) {
            firstRaidPointSpoken = true;
            const nowS = (GAME.DURATION_MS - hudRef.current.remainingMs) / 1000;
            speakAlways(KABADDI_VOICE_LINES.raidPoint, 'raid-point', nowS);
          }
        }
      });
      bus.on('specialStart', () => {
        setBodyMapState(BODY_MAP_IDLE);
        const meta = KABADDI_ACTS[3];
        setCard({
          key: 'final-raid', numeral: meta.numeral, name: KABADDI_FINALE_CARDS.raid.name,
          beat: KABADDI_FINALE_CARDS.raid.beat, accent: meta.accent, eyebrow: KABADDI_FINALE_CARDS.raid.eyebrow,
        });
        speakAlways(KABADDI_FINALE_CARDS.raid.beat, 'final-raid', GAME.FINAL_RAID_START_MS / 1000);
      });
      bus.on('specialEnd', () => {
        setBodyMapState(BODY_MAP_IDLE);
        audioManager.play(KABADDI_RAIDERS_HARYANA_THEME.voiceLineKeys.finalRaidEnd);
      });
      bus.on('gameEnd', () => {
        // No-op for this scene (it has no goal) — kept so the shared
        // resolution path stays uniform across worlds; see stake-resolution.test.ts.
        world?.renderer.freezeGoal();
      });
    }

    function funRenderLoop(): void {
      if (!alive || !funEnabled) return;
      const canvas = funCanvasRef.current;
      const lm = lastLandmarksRef.current;
      // The hold card: only if the real gap before the Final Raid measured
      // out at >= 900ms (see finale-windows.test.ts) — never invented, and
      // never re-timed against anything but the engine's own clock.
      if (showHoldCard && !holdCardArmed) {
        const elapsedNow = GAME.DURATION_MS - hudRef.current.remainingMs;
        if (isHeldBeat(elapsedNow, finaleWindow)) {
          holdCardArmed = true;
          const meta = KABADDI_ACTS[3];
          setCard({
            key: 'final-raid-hold', numeral: meta.numeral, name: KABADDI_FINALE_CARDS.hold.name,
            beat: KABADDI_FINALE_CARDS.hold.beat, accent: meta.accent, eyebrow: KABADDI_FINALE_CARDS.hold.eyebrow,
          });
          speakAlways(KABADDI_FINALE_CARDS.hold.beat, 'final-raid-hold', elapsedNow / 1000);
        }
      }
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          world?.frame(ctx, canvas.width, canvas.height, performance.now());
          const activePhase = hudRef.current.activePhase;
          if (lm && activePhase) {
            // Side-on the two knees (and the two hips) overlap, so ONE merged
            // ring is drawn per PAIR — never four rings fighting each other.
            const kneeMid = {
              x: ((lm[25]?.x ?? 0) + (lm[26]?.x ?? 0)) / 2,
              y: ((lm[25]?.y ?? 0) + (lm[26]?.y ?? 0)) / 2,
              visibility: Math.max(lm[25]?.visibility ?? 0, lm[26]?.visibility ?? 0),
            };
            const hipMid = {
              x: ((lm[23]?.x ?? 0) + (lm[24]?.x ?? 0)) / 2,
              y: ((lm[23]?.y ?? 0) + (lm[24]?.y ?? 0)) / 2,
              visibility: Math.max(lm[23]?.visibility ?? 0, lm[24]?.visibility ?? 0),
            };
            const jointIds = KABADDI_RAIDERS_HARYANA_THEME.jointMap[activePhase].spotlightJointIds;
            const samples = jointIds.map((jointId) => (
              jointId === 'hipPair'
                ? { jointId, x: hipMid.x, y: hipMid.y, visibility: hipMid.visibility }
                : { jointId, x: kneeMid.x, y: kneeMid.y, visibility: kneeMid.visibility }
            ));
            // Arms hugging the knees drop their visibility; the spotlight
            // renderer fades the ring out and the body map below stays up.
            const rendered = spotlight.update(performance.now(), jointIds, samples);
            for (const r of rendered) {
              const cx = r.x * canvas.width;
              const cy = r.y * canvas.height;
              ctx.save();
              ctx.globalAlpha = r.alpha * (activePhase === 'LOWER' ? 0.6 : 1);
              ctx.beginPath();
              ctx.arc(cx, cy, Math.max(10, canvas.width * 0.025), 0, Math.PI * 2);
              ctx.strokeStyle = KABADDI_RAIDERS_HARYANA_THEME.scene.spotlightColor;
              ctx.lineWidth = 3;
              ctx.shadowColor = KABADDI_RAIDERS_HARYANA_THEME.scene.spotlightColor;
              if (!reducedMotionRef.current) ctx.shadowBlur = 12; // glow gated on prefers-reduced-motion
              ctx.stroke();
              ctx.restore();
            }
            // The arc beside the working knees — the engine's own live range fraction, unchanged.
            const fill = arcFillFrom(hudRef.current.liveRangeFrac);
            const ring = rendered[rendered.length - 1];
            if (fill !== null && ring) {
              drawRangeArc(ctx, ring.x * canvas.width, ring.y * canvas.height, canvas.width * 0.045, fill,
                KABADDI_RAIDERS_HARYANA_THEME.scene.spotlightColor, ring.alpha, reducedMotionRef.current);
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

    function finishGame(rawData: RawGameData) {
      if (!alive) return;
      stopDetLoop();
      detachTrackListeners();
      wakeLockWanted = false;
      void releaseWakeLock();
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      cancelAllSpeech();
      lastRawDataRef.current = rawData; // read-only, for window.__KRIYA_DIAG()
      if (debugEnabled) {
        // Write the buffered stream out once, now — never while playing.
        const rec = recorderRef.current;
        rec?.end();
        sessionRef.current = rec?.toSession(rawData) ?? null;
        if (sessionRef.current) downloadSession(sessionRef.current);
      }
      // rawScore: percentage of the ACTUAL reachable ceiling for the store —
      // derived from the same scoring.ts constants the report uses, never a
      // hard-coded divisor.
      // Real Ten Worlds pipeline is computed in ReportView via computeKabaddiRaidersScore.
      const totalPoints = rawData.baseScore + rawData.bonusScore;
      const rawScore = Math.round(Math.min(100, Math.max(0, (totalPoints / TOTAL_CEILING) * 100)));
      setPhase('done');
      const result: GameResult = {
        rawScore,
        duration: GAME.DURATION_MS / 1000,
        rawData: rawData as unknown as Record<string, unknown>,
      };
      if (funEnabled) {
        const kambalEarned = rawData.raidPointsCollected >= KABADDI_RAIDERS_HARYANA_THEME.raidersKambalThreshold;
        const prevBest = getTrophyShelf(TROPHY_SHELF_GAME_ID).bestScore;
        let shelf: TrophyShelfRecord;
        try {
          shelf = recordRun(TROPHY_SHELF_GAME_ID, { score: rawScore, pinsEarnedThisRun: kambalEarned ? 1 : 0 });
        } catch {
          shelf = getTrophyShelf(TROPHY_SHELF_GAME_ID);
        }
        setEndScreenExtra({
          shelf, kambalEarned, raidPoints: rawData.raidPointsCollected, cleanTucks: creditedRepsTotal(rawData),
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
        if (!alive || roundStarted) return;
        roundStarted = true;
        setPhase('playing');
        if (funEnabled) {
          orbRuntime = createOrbRuntime({
            bus, rules: createKabaddiOrbRules(calData), scale: kabaddiOrbScale(calData),
            reducedMotion: () => reducedMotionRef.current, isMuted: () => mutedRef.current, particles,
          });
        }
        wakeLockWanted = true;
        void acquireWakeLock();
        // The intro line, once per session: short, skippable (the Mute button
        // is already on screen), and never repeated on a replay.
        if (funEnabled) {
          let introSeen = false;
          try { introSeen = window.sessionStorage.getItem(INTRO_SEEN_KEY) === '1'; } catch { introSeen = false; }
          if (!introSeen) {
            speak('Keep your lower back gentle on the mat. Raid!', 'normal');
            try { window.sessionStorage.setItem(INTRO_SEEN_KEY, '1'); } catch { /* private mode */ }
          }
        }
        recorderRef.current?.begin(calData, { base: _buildBaseSchedule(), finalRaid: _buildFinalRaidSchedule() });
        engines.activity!.startGame(calData);
        if (funEnabled) { world?.start(performance.now()); animFrameId = requestAnimationFrame(funRenderLoop); }
      },
    }, bus);

    engines.activity = createActivityEngine({
      startDetectionLoop: startDetLoop,
      stopDetectionLoop:  stopDetLoop,
      onHUDUpdate: hudState => { if (alive) setHud(hudState); },
      isReducedMotion: () => reducedMotionRef.current,
      orbsActive: funEnabled, // the orb replaces the engine's own knee marker + shoulder indicator
      onPoseLost:  lost     => { if (alive) setPoseLost(lost); },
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
      else {
        engines.activity.resume();
        // The browser drops the wake lock when the tab is hidden.
        if (wakeLockWanted) void acquireWakeLock();
      }
      recorderRef.current?.event(document.hidden ? 'pause' : 'resume');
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
        videoTracks = stream.getVideoTracks();
        videoTracks.forEach(t => t.addEventListener('ended', onTrackEnded));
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
          message:     'Lie on your back, side-on to the camera, full body in frame',
          checklist:   [],
          jointChecklist: [],
          progress:    0,
          timerText:   '',
          showTimeout: false,
        });
        engines.calib!.start();
      } catch (err) {
        console.error('[KabaddiRaidersHaryana] Init failed:', err);
        if (alive) setCameraError('We could not reach the camera. Please allow camera access, then tap Retry.');
      }
    }

    preloadAudioAssets(); // the real audio files load during calibration
    init();
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      detachTrackListeners();
      wakeLockWanted = false;
      void releaseWakeLock();
      setAudioMuted(false);
      setOrbTonesMuted(false);
      orbRuntime?.dispose();
      world?.dispose();
      activityRef.current = null;
      engines.activity?.stop();
      stopDetLoop();
      if (animFrameId !== null) { cancelAnimationFrame(animFrameId); animFrameId = null; }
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

  const bodyMapShown: BodyMapState = hud.activePhase === 'LOWER'
    ? bodyMapStateFor([...KABADDI_RAIDERS_HARYANA_THEME.jointMap.LOWER.bodyRegions], KABADDI_RAIDERS_HARYANA_THEME.jointMap.LOWER.bodyLabel)
    : hud.activePhase === 'RISE'
      ? bodyMapStateFor([...KABADDI_RAIDERS_HARYANA_THEME.jointMap.RISE.bodyRegions], KABADDI_RAIDERS_HARYANA_THEME.jointMap.RISE.bodyLabel)
      : bodyMapState;

  const showCalibOverlay = phase === 'init' || phase === 'loading' || phase === 'calib';
  const showHUD          = phase === 'playing';
  const currentActMeta = KABADDI_ACTS[Math.max(1, Math.min(3, actState.actIndex + 1)) as ActId];
  // ?debug=1 "count check": read from the per-rep log — the same log the score
  // is built from — so a person doing the activity sees, cue by cue, whether
  // the rep they just did was credited.
  const check = debugEnabled
    ? countCheck(lastRawDataRef.current?.repLog ?? (phase === 'playing' ? activityRef.current?.getRawData().repLog : undefined) ?? [])
    : null;

  const elapsedMs = GAME.DURATION_MS - hud.remainingMs;
  const runProgress = Math.max(0, Math.min(1, elapsedMs / GAME.DURATION_MS));

  // One message slot, arbitrated by tier — see game-message.ts. Tier 1
  // (tracking lost) beats tier 2 (the rest-hint action cue) beats tier 3
  // (the encouraging post-miss nudge).
  const message: GameMessage | null = pickMessage([
    poseLost && trackingLostMessage(),
    hud.restHint
      ? { tier: 2, key: 'rest-hint', text: 'Lower your knees all the way down, then curl up again', tone: 'action' }
      : null,
    missMessage ? { tier: 3, key: 'miss', text: missMessage, tone: 'nudge' } : null,
  ]);

  return (
    <div className="relative w-full bg-black overflow-hidden" style={{ height: '100dvh' }}>

      {cameraError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-background z-50 gap-5 px-6">
          <div role="alert" className="max-w-xs rounded-lg border-2 border-accent-amber bg-black/40 px-4 py-3 text-center">
            <p className="text-[18px] font-bold text-accent-amber">Camera check</p>
            <p className="text-[18px] text-white leading-relaxed">{cameraError}</p>
          </div>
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
            timeoutMessage="Put the phone on the floor to your side, about 2 metres away. Lie on your back with knees bent."
            onRetry={() => { if (typeof window !== 'undefined') window.location.reload(); }}
          />
          {phase === 'calib' && calibUI.jointChecklist.length > 0 && (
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
            phase={{ label: 'Streak', count: hud.streakSize, lit: hud.streakLit }}
            score={null}
            tally={{ value: hud.countValue, total: hud.countTotal, label: 'tucks' }}
            chips={[
              { id: 'bonus', count: hud.bonusCount, label: 'Raid point', tone: 'gain' },
            ]}
            paused={false}
            scoreRightCss={HUD_SCORE_RIGHT_CSS}
            row2TopCss={HUD_ROW2_TOP_CSS}
            belowMessageTopCss={`calc(${HUD_BELOW_MESSAGE_PX}px + env(safe-area-inset-top, 0px))`}
          />
          {hud.finalRaidActive && (
            <p
              className="absolute left-1/2 -translate-x-1/2 z-20 text-[18px] font-black uppercase tracking-widest pointer-events-none"
              style={{ top: `calc(${HUD_BELOW_MESSAGE_PX + 44}px + env(safe-area-inset-top, 0px))`, color: PALETTE.secondary }}
            >
              Final Raid
            </p>
          )}

          <PlaySafetyLine elapsedMs={elapsedMs} />

          {funEnabled && (
            <>
              {/* Act / finale card — lower third, pointer-events-none, self-
                  unmounts on its own animationend. Timings are still the
                  frozen 0/10000/20000 boundaries and the engine's own Final
                  Raid window — nothing here changes cue timing. */}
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

              {/* Ten short chalk ticks along the top, filling as the run
                  goes — never a number. */}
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

              {/* The world's DOM pieces: body map (front + back), the breath meter charging
                  toward the next raid point, the raid-point tally that pops, and the caption.
                  The range arc is drawn on the fun canvas beside the working knees. */}
              <WorldOverlay
                scene={KABADDI_RAIDERS_HARYANA_THEME.scene}
                bodyMap={bodyMapShown}
                streak={{ progress: streakState.progress, window: KABADDI_RAIDERS_HARYANA_THEME.streakWindow }}
                streakLabel="Breath"
                collect={{ count: worldUi.collectCount, max: REACHABLE_RAID_POINTS, popKey: worldUi.popKey }}
                caption={worldUi.caption}
                reducedMotion={reducedMotion}
              />

              {/* Mute toggle, always visible — silences everything. */}
              <button
                type="button"
                aria-pressed={muted}
                onClick={() => { const next = !muted; setMuted(next); mutedRef.current = next; setAudioMuted(next); }}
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
          scene={KABADDI_RAIDERS_HARYANA_THEME.scene}
          gameName={GAME_NAME}
          haul={{ count: endScreenExtra.raidPoints, max: REACHABLE_RAID_POINTS }}
          earned={endScreenExtra.kambalEarned ? KABADDI_RAIDERS_HARYANA_THEME.earnedItem : null}
          best={{ bestScore: endScreenExtra.shelf.bestScore, thisScore: endScreenExtra.score, isNewBest: endScreenExtra.isNewBest }}
          reducedMotion={reducedMotion}
          onPerformAgain={() => { if (typeof window !== 'undefined') window.location.reload(); }}
          onContinue={deliverResult}
        />
      )}

      {/* ?debug=1 — diagnostics overlay. Read-only; window.__KRIYA_DIAG()
          returns the same data plus the full per-rep and calibration logs. */}
      {debugEnabled && (
        <>
        <pre
          className="absolute z-40 rounded bg-black/75 px-2 py-1.5 text-[11px] leading-tight text-accent-green pointer-events-none"
          style={{ top: 'calc(56px + env(safe-area-inset-top, 0px))', left: '8px', maxWidth: '62%' }}
        >
{`cue #      ${check?.cueNumber ?? 1}   credited ${check?.credited ?? 0}   missed ${check?.faulted ?? 0}
last rep   ${check?.last ?? '-'}
phase      ${phase}
fun        ${funEnabled ? 'on' : 'off (?fun=0)'}
seed       ${cosmeticSeed}
reduced    ${reducedMotion}
elapsed    ${Math.max(0, Math.round(elapsedMs))}ms
tucks      ${hud.tucksText}
raid pts   ${hud.raidPointsText}
streak     ${hud.streakText}
rep phase  ${hud.activePhase ?? '-'}
range      ${hud.liveRangeFrac === null ? '-' : `${Math.round(hud.liveRangeFrac * 100)}%`}
final raid ${hud.finalRaidActive}
ceilings   ${TEN_WORLDS_BASE_CEILING}/${BONUS_CEILING}/${TOTAL_CEILING}
cosmetics  ${cosmetics.map((c) => `${c.cosmeticId}@${Math.round(c.atMs)}`).join(', ') || '-'}
reps       ${lastRawDataRef.current?.repLog.length ?? 0} logged
__KRIYA_DIAG() for the full dump`}
        </pre>
        {phase === 'done' && sessionRef.current && (
          <button
            type="button"
            onClick={() => { if (sessionRef.current) downloadSession(sessionRef.current); }}
            className="absolute z-40 rounded bg-black/75 px-3 py-2 font-semibold text-accent-green"
            style={{ bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))', left: '8px', fontSize: 14 }}
          >
            Download session ({sessionRef.current.frames.length} frames)
          </button>
        )}
        </>
      )}

      <GameMessageSlot message={message} />
    </div>
  );
}
