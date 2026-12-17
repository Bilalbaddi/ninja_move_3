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
 * The one listener that runs with `?fun=0` too is the spoken "Lift your
 * hips" FORM cue — a correction, not narration (see voice-budget.test.ts).
 *
 * In-play story (zanskar-ice-crossing.narrative.ts): three acts as the light
 * comes up the gorge (lower-third ActCards), a continuous light ramp painted
 * under everything, frost that creeps in from the edges while the hips are
 * down and is pushed back by warmth, one glint per ice crystal, and the
 * Frozen Crossing in two beats (hold, then the wind). All of it is paint:
 * none of it can reach rawData, GameResult or the score
 * (narrative-is-inert.test.ts).
 *
 * Tab-hidden auto-pause is wired here (this game's own layer only, never
 * the shared shell) via `document.visibilitychange` → the engine's existing
 * pause()/resume().
 */

import React, { useEffect, useRef, useState } from 'react';
import { createCalibrationEngine, type CalibrationEngine } from '@/games/zanskar-ice-crossing/calibration';
import {
  createActivityEngine, GAME, REACHABLE_FROZEN_MARCHES, _buildBaseSchedule, type ActivityEngine,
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
import { GameMessageSlot } from '@/components/games/shared/game-message-slot';
import { pickMessage, trackingLostMessage, type GameMessage } from '@/lib/game/game-message';
import { PlaySafetyLine } from '@/components/games/shared/play-safety-line';
import { getGamePalette } from '@/config/games/palette';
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
import { ActCard } from '@/components/games/shared/world/act-card';
import { TallyVessel } from '@/components/games/shared/world/diegetic';
import type { ChipVariant } from '@/components/games/shared/chip-shell';
import { actWeights, type ActId, type ActWeights } from '@/lib/fun/narrative/acts';
import { finaleWindows, isHeldBeat, isRush, shouldShowHold } from '@/lib/fun/narrative/finale';
import { hexToRgb, rgbCss } from '@/lib/fun/narrative/light-ramp';
import {
  createVoiceGateState, canSpeakAmbient, canRepeat, noteAmbientSpoken, noteLineSpoken,
} from '@/lib/fun/narrative/voice-budget';
import {
  ZANSKAR_ACTS, ZANSKAR_FINALE_CARDS, ZANSKAR_MISS_LINE, ZANSKAR_VOICE_LINES, ZANSKAR_VOICE_BUDGET,
  CAMERA_LOST_MESSAGE, CALIBRATION_TIMEOUT_TIP,
} from '@/config/games/zanskar-ice-crossing.narrative';
import { ZANSKAR_BRIGHT_SKY_START, ZANSKAR_FROST, ZANSKAR_LIGHT } from '@/config/games/zanskar-ice-crossing.scene';
import { createGorgePainter, type GorgePainter } from './gorge-painter';

/** Lower-third act/finale card state — mounted on a transition, self-unmounted by ActCard's own `onDone`. */
interface CardState { key: string; numeral: string; name: string; beat: string; accent: string; eyebrow?: string }

/** Every left/right pair the engine reads — shoulders, hips, knees, ankles. */
const SWAP_PAIRS = [[11, 12], [23, 24], [25, 26], [27, 28]] as const;
const swappedView = <T,>(lm: readonly T[], swapped: boolean): readonly T[] => withPairsSwapped(lm, SWAP_PAIRS, swapped);

type Phase = 'init' | 'loading' | 'calib' | 'playing' | 'done';

const TROPHY_SHELF_GAME_ID = 'zanskar-ice-crossing';

/** Derived total ceiling — never a stale hard-coded literal (see scoring.ts's
 *  own doc comment on why BONUS_CEILING is 76, not the spec's nominal 84). */
const TOTAL_CEILING = TEN_WORLDS_BASE_CEILING + BONUS_CEILING;

/** The camera-stopped copy (G3) and the calibration timeout tip now live in
 *  zanskar-ice-crossing.narrative.ts (unchanged text); re-exported here so
 *  every existing import of them keeps working. */
export { CAMERA_LOST_MESSAGE, CALIBRATION_TIMEOUT_TIP };

/** Only ever spoken first-run-of-session (sessionStorage, try/catch). */
export const INTRO_SEEN_KEY = 'kriya:zanskar-ice-crossing:intro-seen';

/**
 * The run-start line's once-per-session gate: true (and the flag set) the
 * first time in a session, false after — and false, silently, wherever
 * storage throws (private mode, blocked site data). Never read by anything
 * that scores.
 */
export function claimRunStartLine(storage: Pick<Storage, 'getItem' | 'setItem'> | null | undefined): boolean {
  if (!storage) return false;
  try {
    if (storage.getItem(INTRO_SEEN_KEY) === '1') return false;
    storage.setItem(INTRO_SEEN_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

/** The run's final march — the engine's own last REACHABLE Frozen Crossing
 *  cue id, derived, never hand-typed. When it resolves, the frost settles. */
export const FINAL_MARCH_CUE_ID = `frozen-${REACHABLE_FROZEN_MARCHES - 1}`;

/**
 * The real quiet gap before the Frozen Crossing: from the moment the LAST
 * base march's response window closes to FROZEN_START_MS, measured from the
 * engine's own schedule (never re-declared). The hold card renders only if
 * this is >= HOLD_MIN_GAP_MS — see finale-windows.test.ts for the value.
 */
export const LAST_BASE_WINDOW_END_MS = Math.max(..._buildBaseSchedule().map((m) => m.timeMs + m.windowMs));
export const PRE_CROSSING_GAP_MS = GAME.FROZEN_START_MS - LAST_BASE_WINDOW_END_MS;
export const SHOW_HOLD_CARD = shouldShowHold(PRE_CROSSING_GAP_MS);

/** The scarf the crystals gather on — a vessel that fills, never a numeral. */
const SCARF_SHAPE = 'M0.08 0.28 L0.92 0.28 L0.94 0.46 L0.64 0.5 L0.7 0.94 L0.52 0.96 L0.46 0.5 L0.06 0.46 Z';

const ACT_ACCENTS = [ZANSKAR_ACTS[1].accent, ZANSKAR_ACTS[2].accent, ZANSKAR_ACTS[3].accent].map(hexToRgb);

/** The act accent, cross-faded with the acts (thirds of run progress) — never a hard swap. */
function actAccentAt(progress: number, w: ActWeights): string {
  actWeights(progress, w);
  const [a, b, c] = ACT_ACCENTS;
  return rgbCss({
    r: a.r * w.w1 + b.r * w.w2 + c.r * w.w3,
    g: a.g * w.w1 + b.g * w.w2 + c.g * w.w3,
    b: a.b * w.w1 + b.b * w.w2 + c.b * w.w3,
  });
}

/**
 * Both were hex literals; `--color-accent-amber` is the shared token that
 * replaces them (a slightly different shade of amber — one shared token
 * beats a per-activity one).
 */
const AMBER = 'var(--color-accent-amber)';
const PALETTE = getGamePalette('zanskar-ice-crossing');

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
  const [, setActState] = useState<ActBannerState>({ actIndex: 0, showBanner: false });
  const [streakState, setStreakState] = useState<StreakMeterState>({ progress: 0, collections: 0 });
  const [muted, setMuted] = useState(false);
  const [card, setCard] = useState<CardState | null>(null);
  const [missMessage, setMissMessage] = useState<string | null>(null);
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
    // The working knee, canvas-normalised — where a crystal catches the light.
    const workingKnee = (): { x: number; y: number } | null => {
      const lm = lastLandmarksRef.current; const side = hudRef.current.activeSide;
      if (!lm || !side) return null;
      const k = swappedView(lm, hudRef.current.kneesSwapped)[side === 'left' ? 25 : 26];
      return k ? { x: k.x, y: k.y } : null;
    };
    // Run progress on the GAME clock (a paused round holds its light), 0..1.
    const runProgressNow = (): number => (GAME.DURATION_MS - hudRef.current.remainingMs) / GAME.DURATION_MS;
    // The painted world: reacts to the same bus events, draws behind the spotlight/orbs/particles.
    // The gorge painter adds the continuous light ramp under it and the frost over it — PAINT
    // ONLY: it reads the display-only hud.hipLineDown / hud.liveLiftFrac and never writes
    // anything any engine or score reads.
    let world: WorldRuntime | null = null;
    let gorge: GorgePainter | null = null;
    if (funEnabled) {
      gorge = createGorgePainter({
        light: ZANSKAR_LIGHT, frost: ZANSKAR_FROST,
        hipLineDown: () => hudRef.current.hipLineDown,
        liveLiftFrac: () => hudRef.current.liveLiftFrac,
      });
      world = createWorldRuntime({
        bus, scene: ZANSKAR_ICE_CROSSING_THEME.scene, particles,
        reducedMotion: () => reducedMotionRef.current, sceneEnabled,
        getJoint: workingKnee,
        onCaption: worldUi.onCaption, onCollectArrive: worldUi.onCollectArrive,
        cosmeticSeed: runSeed,
        progress: runProgressNow,
        painter: gorge,
        collectBurst: false, // one glint, not a burst — the painter draws it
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
    // speak()/tone helpers. Act-change, crystal and finale speech are
    // budgeted narration (the voice gate below) and are spoken directly.
    const audioManager = new AudioManager({
      assets: {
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

    // "Lift your hips" is a FORM cue, not narration: registered whatever the
    // kill switch says (so it fires with ?fun=0), throttled by its own 5 s
    // gap only — never routed through the voice gate below and never
    // suppressed by its ambient budget. The tier-2 message itself is derived
    // straight from the continuous hud.hipLineDown signal (see `message`);
    // this keeps the throttled voice cue, since tier 2 is never auto-spoken.
    bus.on('repMissed', (p) => {
      if (p.reason !== 'hip-sag') return;
      const now = performance.now();
      if (now - lastHipsDroppedSpeechMs >= 5000) {
        lastHipsDroppedSpeechMs = now;
        audioManager.play(ZANSKAR_ICE_CROSSING_THEME.voiceLineKeys.hipsDropped);
      }
    });

    // ── Narration budget (see voice-budget.ts): always redundant to what is
    // already on screen, and a new line always replaces (cancelAllSpeech())
    // rather than queues. Never narrates a miss. Entirely separate from the
    // form cue above and the "Left"/"Right" side calls below.
    const voiceGate = createVoiceGateState();
    let lastCardActIndex = -1;
    let firstCrystalSpoken = false;
    const elapsedNowMs = (): number => GAME.DURATION_MS - hudRef.current.remainingMs;
    const insideCrossing = (ms: number): boolean => ms >= GAME.FROZEN_START_MS && ms < GAME.FROZEN_END_MS;
    function speakAmbient(text: string, lineKey: string, nowS: number, inCrossing: boolean): void {
      if (mutedRef.current) return;
      if (!canSpeakAmbient(ZANSKAR_VOICE_BUDGET, voiceGate, nowS, inCrossing)) return;
      if (!canRepeat(ZANSKAR_VOICE_BUDGET, voiceGate, lineKey, nowS)) return;
      cancelAllSpeech(); // replace, never queue
      speak(text, 'normal');
      noteAmbientSpoken(voiceGate, nowS);
      noteLineSpoken(voiceGate, lineKey, nowS);
    }
    function speakAlways(text: string, lineKey: string, nowS: number): void {
      if (mutedRef.current) return;
      if (!canRepeat(ZANSKAR_VOICE_BUDGET, voiceGate, lineKey, nowS)) return;
      cancelAllSpeech(); // may interrupt — the Frozen Crossing's own beats always speak
      speak(text, 'normal');
      noteLineSpoken(voiceGate, lineKey, nowS);
    }

    // The Frozen Crossing's two beats. The window is the engine's own
    // (FROZEN_START_MS/FROZEN_END_MS, read, never re-declared); the hold sits
    // in the measured quiet gap before it and renders only if that gap is
    // >= 900 ms (SHOW_HOLD_CARD). Neither can move a march, the march count
    // or a point value.
    const finaleWindow = finaleWindows(GAME.DURATION_MS, GAME.FROZEN_START_MS, GAME.FROZEN_END_MS);
    let holdCardArmed = false;

    /** The final march has resolved: the frost settles where it ended and holds. */
    function onMarchResolved(cueId: string): void {
      if (cueId === FINAL_MARCH_CUE_ID) gorge?.settle();
    }

    if (funEnabled) {
      bus.on('phaseChanged', (p) => {
        const next = acts.update(p.phaseIndex * 10000);
        setActState(next);
        const meta = ZANSKAR_ACTS[(next.actIndex + 1) as ActId];
        if (next.actIndex !== lastCardActIndex && meta) {
          lastCardActIndex = next.actIndex;
          setCard({ key: `act-${meta.id}`, numeral: meta.numeral, name: meta.name, beat: meta.beat, accent: meta.accent });
          // Act I opens the run (the run-start line covers it); only a real
          // act CHANGE gets the sting and — budget permitting, never inside
          // the Frozen Crossing — its beat spoken.
          if (meta.id !== 1) {
            sfxActChange();
            const ms = elapsedNowMs();
            speakAmbient(meta.beat, `act-${meta.id}`, ms / 1000, insideCrossing(ms));
          }
        }
      });
      bus.on('repScored', (p) => {
        streakMeter.onClean(); // the burst itself now bursts from the orb (orb-runtime.ts)
        gorge?.warm(performance.now()); // warmth from a clean march pushes the frost back
        onMarchResolved(p.cueId);
      });
      bus.on('repMissed', (p) => {
        streakMeter.onMiss();
        // The hip-line fault is a prompt to lift, never a failure — tier 3,
        // after the tier-2 "Lift your hips" has had its say.
        if (p.reason === 'hip-sag') {
          setMissMessage(ZANSKAR_MISS_LINE);
          setTimeout(() => { if (alive) setMissMessage(null); }, 1800);
        }
        onMarchResolved(p.cueId);
      });
      streakMeter.onEvent((e) => {
        setStreakState(streakMeter.state);
        if (e.type === 'filled') {
          audioManager.play('collect');
          if (!firstCrystalSpoken) {
            firstCrystalSpoken = true;
            speakAlways(ZANSKAR_VOICE_LINES.firstCrystal, 'first-crystal', elapsedNowMs() / 1000);
          }
        }
      });
      bus.on('collectibleEarned', () => {
        // On the 5th clean march a crystal catches the light: one glint where
        // the knee is, tinted from the current light, then it flies to the scarf.
        gorge?.glint(workingKnee(), performance.now());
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
        gorge?.setHold(0);
        gorge?.settle(); // no march is left to answer: the frost holds where it ended
        speak(ZANSKAR_VOICE_LINES.frozenCrossingEnd, 'normal'); // pre-recorded line: the special moment has ended
      });
      bus.on('specialStart', () => {
        setBodyMapState(BODY_MAP_IDLE);
        gorge?.setHold(0);
        const meta = ZANSKAR_ACTS[3];
        setCard({
          key: 'frozen-crossing', numeral: meta.numeral, name: ZANSKAR_FINALE_CARDS.rush.name,
          beat: ZANSKAR_FINALE_CARDS.rush.beat, accent: meta.accent, eyebrow: ZANSKAR_FINALE_CARDS.rush.eyebrow,
        });
        speakAlways(ZANSKAR_FINALE_CARDS.rush.beat, 'frozen-crossing', GAME.FROZEN_START_MS / 1000);
      });
      bus.on('gameEnd', () => {
        // Display-only: the frost settles for good. Never read back into any score.
        gorge?.settle();
      });
    }

    function funRenderLoop(): void {
      if (!alive || !funEnabled) return;
      const canvas = funCanvasRef.current;
      const lm = lastLandmarksRef.current;
      // The hold: only if the real quiet gap before the Frozen Crossing
      // measured out at >= 900 ms (finale-windows.test.ts) — never invented,
      // and timed against nothing but the engine's own clock.
      const elapsedNow = elapsedNowMs();
      if (SHOW_HOLD_CARD && !holdCardArmed && isHeldBeat(elapsedNow, finaleWindow)) {
        holdCardArmed = true;
        gorge?.setHold(1); // the gorge goes quiet; snow lifts off the ice ahead
        const meta = ZANSKAR_ACTS[3];
        setCard({
          key: 'frozen-crossing-hold', numeral: meta.numeral, name: ZANSKAR_FINALE_CARDS.hold.name,
          beat: ZANSKAR_FINALE_CARDS.hold.beat, accent: meta.accent, eyebrow: ZANSKAR_FINALE_CARDS.hold.eyebrow,
        });
        speakAlways(ZANSKAR_FINALE_CARDS.hold.beat, 'frozen-crossing-hold', elapsedNow / 1000);
      }
      if (holdCardArmed && isRush(elapsedNow, finaleWindow)) gorge?.setHold(0);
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
        // The run-start line, once per session — never repeated on a replay.
        if (funEnabled) {
          let storage: Storage | null = null;
          try { storage = window.sessionStorage; } catch { storage = null; }
          if (claimRunStartLine(storage)) speak(ZANSKAR_VOICE_LINES.runStart, 'normal');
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
  const elapsedMs = GAME.DURATION_MS - hud.remainingMs;
  const runProgress = Math.max(0, Math.min(1, elapsedMs / GAME.DURATION_MS));
  // The act accent, cross-faded across the act boundaries (ACT_BLEND_BAND), for the strip and scarf.
  const actAccent = actAccentAt(runProgress, { w1: 1, w2: 0, w3: 0 });
  // Chrome firms up as the light comes up — the switch point is DERIVED from the light ramp
  // (ZANSKAR_BRIGHT_SKY_START), never a hard-coded time.
  const chipVariant: ChipVariant = runProgress >= ZANSKAR_BRIGHT_SKY_START ? 'bright' : 'dark';
  const chipBg = chipVariant === 'bright' ? 'bg-black/78 ring-1 ring-black/65' : 'bg-black/50';

  // Body map: hips below the bridge line shade the hips (display only, driven
  // by the same hysteresis-smoothed hud.hipLineDown signal as the status chip).
  const bodyMapShown: BodyMapState = hud.hipLineDown
    ? bodyMapStateFor(
        [...ZANSKAR_ICE_CROSSING_THEME.hipsDownBodyMap.bodyRegions],
        ZANSKAR_ICE_CROSSING_THEME.hipsDownBodyMap.bodyLabel,
      )
    : bodyMapState;

  // One message slot, arbitrated by tier — see game-message.ts. Tier 1
  // (tracking lost) beats tier 2 (the hip-lift action cue, the same
  // hysteresis-smoothed hud.hipLineDown signal the canvas bar already
  // draws from). Silent when hips are up — a quiet moment is a quiet screen.
  const message: GameMessage | null = pickMessage([
    poseLost && !cameraLost && trackingLostMessage(),
    hud.hipLineDown ? { tier: 2, key: 'hip-lift', text: 'Lift your hips', tone: 'action' } : null,
    missMessage ? { tier: 3, key: 'miss', text: missMessage, tone: 'nudge' } : null,
  ]);

  return (
    <div className="relative w-full bg-black overflow-hidden" style={{ height: '100dvh' }}>

      {(cameraError || cameraLost) && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center bg-background z-50 gap-5 px-6"
          role="alert"
        >
          <p className="text-[20px] text-center max-w-xs leading-relaxed font-semibold" style={{ color: AMBER }}>
            <span aria-hidden="true">⚠ </span>
            {cameraLost ? CAMERA_LOST_MESSAGE : cameraError}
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
                    background: item.pass ? 'color-mix(in srgb, var(--color-accent-green) 25%, transparent)' : 'color-mix(in srgb, var(--color-accent-amber) 25%, transparent)',
                    color: item.pass ? 'var(--color-accent-green)' : AMBER,
                    border: `1px solid ${item.pass ? 'var(--color-accent-green)' : AMBER}`,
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
          {/* With the fun layer on, the streak is the world's own Warmth meter
              (WorldOverlay) — the HUD's duplicate dot row comes off. */}
          <ActivityHud
            remainMs={hud.remainingMs}
            durationMs={GAME.DURATION_MS}
            phase={funEnabled ? null : { label: 'Warmth', count: hud.streakSize, lit: hud.streakLit }}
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
              style={{ top: `calc(${HUD_BELOW_MESSAGE_PX + 44}px + env(safe-area-inset-top, 0px))`, color: PALETTE.secondary }}
            >
              {/* A shadow keeps the label legible on Act III's near-white sky;
                  reduced motion drops the glow, never the label. */}
              <span style={reducedMotion ? undefined : { textShadow: '0 1px 8px rgba(0,0,0,0.85)' }}>Frozen Crossing</span>
            </p>
          )}

          <PlaySafetyLine elapsedMs={elapsedMs} />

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
                  <span className={`text-[18px] font-black text-white rounded-lg px-3 py-1.5 ${chipBg}`}>
                    {hud.activeSide === 'left' ? '← LEFT' : 'RIGHT →'}
                  </span>
                </div>
              )}

              {/* The always-on hip status readout is gone: the canvas already
                  draws the bar, and the corrective wording now lives in the
                  ONE message slot below (tier 2, only while hips are down —
                  see `message`, derived from this same hud.hipLineDown
                  signal). Silence when hips are up is the "steady" state. */}

              {/* Act / finale card — lower third, pointer-events-none, clear of the
                  cue-reading area, self-unmounting on its own animationend (an
                  opacity-only keyframe of the same length under reduced motion).
                  It replaces the old centre-screen act banner: the timings are
                  still the frozen 0/10000/20000 boundaries and the engine's own
                  Frozen Crossing window — nothing here changes cue timing. */}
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

              {/* The world's DOM pieces: body map (front + back), charging warmth meter,
                  the Chadar Scarf the ice crystals gather on (a vessel that fills — the
                  "Ice crystal" chip above carries the count), and the short encouraging
                  caption. The range arc is drawn on the fun canvas beside the working knee. */}
              <WorldOverlay
                scene={ZANSKAR_ICE_CROSSING_THEME.scene}
                bodyMap={bodyMapShown}
                streak={{ progress: streakState.progress, window: ZANSKAR_ICE_CROSSING_THEME.streakWindow }}
                streakLabel="Warmth"
                collect={{ count: worldUi.collectCount, max: REACHABLE_CRYSTALS, popKey: worldUi.popKey }}
                caption={worldUi.caption}
                reducedMotion={reducedMotion}
                tallyArt={(
                  <TallyVessel
                    fill={REACHABLE_CRYSTALS > 0 ? worldUi.collectCount / REACHABLE_CRYSTALS : 0}
                    sprite={SCARF_SHAPE}
                    size={40}
                    color={actAccent}
                  />
                )}
              />

              {/* Mute toggle, always visible — silences everything. */}
              <button
                type="button"
                onClick={() => { setMuted((m) => !m); cancelAllSpeech(); }}
                className={`absolute z-30 rounded-full px-3 py-1.5 text-[18px] font-semibold text-white ${chipBg}`}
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
          className="absolute z-40 rounded bg-black/75 px-2 py-1.5 text-[11px] leading-tight text-accent-green pointer-events-none"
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

      <GameMessageSlot message={message} />
    </div>
  );
}
