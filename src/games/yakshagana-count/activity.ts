// activity.ts — The Yakshagana Count: touch scheduler, thumb-to-fingertip
// distance classification, in-order sequence tracking, and the unconditional
// performance beat.
//
// 30-second round. A hard counter of 24 base-layer touches is scheduled
// across [0, ~20s) — the cadence numbers in the build spec §4.3 (1s, then
// 0.8s, then 0.65s) are pacing flavour only, not a formula to derive the
// count from (same class of gap already handled in the other Ten Worlds
// games — see jasmine-stringers-madurai/activity.ts for precedent).
//
// A single glowing fingertip target cycles index→middle→ring→little→repeat,
// continuously across the whole 30s (base layer and performance beat share
// one uninterrupted sequence counter). The player must touch the lit
// fingertip with their thumb before the light dims. Touching any OTHER
// fingertip first, or letting the deadline pass, breaks the current position
// in the sequence — that touch doesn't score, and it breaks the streak.
//
// At exactly 0:20 the night's first performance drumbeat sounds
// UNCONDITIONALLY — 11 rapid touches over 8 seconds, each worth more than a
// normal touch.
//
// The five-clean-streak rule is counted over TOUCHES, not full 4-touch
// sequences (see build spec §4.4) — a run of 5 consecutive correct touches
// can span a sequence boundary, and only base-layer touches feed the streak
// (performance-beat touches have their own higher per-touch value and don't
// feed the streak, matching the game's own reconciled bonus ceiling math).

import {
  drawHandSkeleton, drawFingertipTarget, drawPerformanceBeatFlash,
  drawKireetaTally, drawTouchProgressLabel,
} from './ui';
import {
  sfxFingertipLight, sfxTouchScored, sfxSkippedFinger, sfxBeatCountCollected,
  sfxPerformanceBeatStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  HandLandmark, CalibrationData, RawGameData, HUDState, HandFrameCallback,
} from './types';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';

type FingerKey = 'index' | 'middle' | 'ring' | 'pinky';

const FINGER_ORDER: FingerKey[] = ['index', 'middle', 'ring', 'pinky'];
const FINGER_TIP_IDX: Record<FingerKey, number> = { index: 8, middle: 12, ring: 16, pinky: 20 };

const GAME = {
  DURATION_MS: 30000,
  PERF_BEAT_START_MS: 20000,
  PERF_BEAT_END_MS: 28000,
  BASE_TOUCH_COUNT: 24,
  STREAK_WINDOW: 5,
  MAX_BEAT_COUNTS: 4,
  PERF_BEAT_TOUCHES: 11,
  PTS_TOUCH: 5,
  PTS_BEAT_COUNT: 5,
  PTS_PERF_TOUCH: 8,
  TOUCH_THRESHOLD: 0.55, // thumb-tip-to-fingertip distance / handSize — counts as touching
  WINDOW_MS_FIRST: 1150,
  WINDOW_MS_LAST: 550,
  PERF_WINDOW_FIRST: 650,
  PERF_WINDOW_LAST: 450,
  EMA_DIST: 0.5,
};

interface ScheduledTouch { timeMs: number; windowMs: number; finger: FingerKey; }
interface ActiveTouch {
  idx: number;
  startMs: number;
  deadlineMs: number;
  finger: FingerKey;
  resolved: boolean;
}

type FingerDistances = Record<FingerKey, number>;

function _buildBaseSchedule(): ScheduledTouch[] {
  const n = GAME.BASE_TOUCH_COUNT;
  const start = 500;
  // Last touch resolves well before the 0:20 checkpoint, leaving room for
  // the performance beat's own lead-in.
  const end = GAME.PERF_BEAT_START_MS - 2000;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * frac));
  }

  const out: ScheduledTouch[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.WINDOW_MS_FIRST + 300;
    const gap = nextT - times[i];
    const windowMs = Math.max(GAME.WINDOW_MS_LAST, Math.min(GAME.WINDOW_MS_FIRST, Math.round(gap * 0.85)));
    out.push({ timeMs: times[i], windowMs, finger: FINGER_ORDER[i % 4] });
  }
  return out;
}

function _buildPerfBeatSchedule(startFingerIdx: number): ScheduledTouch[] {
  const n = GAME.PERF_BEAT_TOUCHES;
  const span = GAME.PERF_BEAT_END_MS - GAME.PERF_BEAT_START_MS;
  const out: ScheduledTouch[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.PERF_BEAT_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(GAME.PERF_WINDOW_FIRST + (GAME.PERF_WINDOW_LAST - GAME.PERF_WINDOW_FIRST) * frac);
    out.push({ timeMs: t, windowMs, finger: FINGER_ORDER[(startFingerIdx + i) % 4] });
  }
  return out;
}

function _handSize(hand: HandLandmark[]): number {
  const wrist = hand[0];
  const middleMcp = hand[9];
  if (!wrist || !middleMcp) return 0;
  return Math.max(0.02, Math.hypot(wrist.x - middleMcp.x, wrist.y - middleMcp.y));
}

function _fingerDistances(hand: HandLandmark[]): FingerDistances | null {
  const thumb = hand[4];
  const wrist = hand[0];
  const middleMcp = hand[9];
  if (!thumb || !wrist || !middleMcp) return null;
  const handSize = _handSize(hand);
  const out = {} as FingerDistances;
  for (const f of FINGER_ORDER) {
    const tip = hand[FINGER_TIP_IDX[f]];
    out[f] = tip ? Math.hypot(tip.x - thumb.x, tip.y - thumb.y) / handSize : Infinity;
  }
  return out;
}

export interface ActivityCallbacks {
  startDetectionLoop: (cb: HandFrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (rawData: RawGameData) => void;
}

export interface ActivityEngine extends PausableActivity {
  startGame: (calData: CalibrationData) => void;
  stop: () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running = false;
  let startTime = 0;
  const clock = new PausableClock();
  const framingProbe = new FramingProbe();

  const distEma: { v: FingerDistances | null; primed: boolean } = { v: null, primed: false };

  let baseSchedule: ScheduledTouch[] = [];
  let baseIdx = 0;
  let activeBase: ActiveTouch | null = null;

  let perfSchedule: ScheduledTouch[] = [];
  let perfIdx = 0;
  let activePerf: ActiveTouch | null = null;
  let mode: 'base' | 'perf' | 'idle' = 'base';
  let perfChecked = false;
  let flashStartMs = 0;
  const FLASH_MS = 900;

  let correctTouchesCompleted = 0;
  let touchesSkippedOrOutOfOrder = 0;
  let beatCountsCollected = 0;
  let performanceBeatTouchesCompleted = 0;
  let handEverDetected = false;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let isHandLost = false;

  function _resetState() {
    distEma.v = null;
    distEma.primed = false;

    baseSchedule = _buildBaseSchedule();
    perfSchedule = _buildPerfBeatSchedule(GAME.BASE_TOUCH_COUNT % 4);
    baseIdx = 0; activeBase = null;
    perfIdx = 0; activePerf = null;
    mode = 'base'; perfChecked = false; flashStartMs = 0;

    correctTouchesCompleted = 0; touchesSkippedOrOutOfOrder = 0;
    beatCountsCollected = 0; performanceBeatTouchesCompleted = 0;
    handEverDetected = false;

    cleanStreak = 0; longestCleanStreak = 0;
    segmentCount = 0; windowMissRun = 0; longestWindowMissRun = 0;

    isHandLost = false;
  }

  function _breakStreak() {
    cleanStreak = 0;
    segmentCount = 0;
    windowMissRun++;
    if (windowMissRun > longestWindowMissRun) longestWindowMissRun = windowMissRun;
  }

  function _onCleanTouch() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (beatCountsCollected < GAME.MAX_BEAT_COUNTS) {
        beatCountsCollected++;
        sfxBeatCountCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _activateBase(idx: number, now: number) {
    const s = baseSchedule[idx];
    activeBase = { idx, startMs: now, deadlineMs: now + s.windowMs, finger: s.finger, resolved: false };
    sfxFingertipLight();
  }

  function _resolveBaseHit(a: ActiveTouch) {
    correctTouchesCompleted++;
    _onCleanTouch();
    sfxTouchScored();
    a.resolved = true;
  }

  function _resolveBaseMiss(a: ActiveTouch) {
    touchesSkippedOrOutOfOrder++;
    _breakStreak();
    a.resolved = true;
  }

  function _processBase(distances: FingerDistances | null, now: number, elapsed: number) {
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _resolveBaseMiss(activeBase);
      _activateBase(baseIdx, now);
      baseIdx++;
    }
    const a = activeBase;
    if (!a || a.resolved) return;

    if (distances) {
      if (distances[a.finger] <= GAME.TOUCH_THRESHOLD) { _resolveBaseHit(a); return; }
      const wrongTouch = FINGER_ORDER.some(f => f !== a.finger && distances[f] <= GAME.TOUCH_THRESHOLD);
      if (wrongTouch) { sfxSkippedFinger(); _resolveBaseMiss(a); return; }
    }
    if (now >= a.deadlineMs) { _resolveBaseMiss(a); return; }
  }

  function _activatePerf(idx: number, now: number) {
    const s = perfSchedule[idx];
    activePerf = { idx, startMs: now, deadlineMs: now + s.windowMs, finger: s.finger, resolved: false };
    sfxFingertipLight();
  }

  function _processPerf(distances: FingerDistances | null, now: number, elapsed: number) {
    if (mode !== 'perf') return;
    while (perfIdx < perfSchedule.length && perfSchedule[perfIdx].timeMs <= elapsed) {
      if (activePerf && !activePerf.resolved) { touchesSkippedOrOutOfOrder++; activePerf.resolved = true; }
      _activatePerf(perfIdx, now);
      perfIdx++;
    }
    const a = activePerf;
    if (a && !a.resolved) {
      if (distances) {
        if (distances[a.finger] <= GAME.TOUCH_THRESHOLD) {
          performanceBeatTouchesCompleted++;
          sfxTouchScored();
          a.resolved = true;
        } else if (FINGER_ORDER.some(f => f !== a.finger && distances[f] <= GAME.TOUCH_THRESHOLD)) {
          touchesSkippedOrOutOfOrder++;
          sfxSkippedFinger();
          a.resolved = true;
        }
      }
      if (!a.resolved && now >= a.deadlineMs) {
        touchesSkippedOrOutOfOrder++;
        a.resolved = true;
      }
    }
    if (perfIdx >= perfSchedule.length && (!activePerf || activePerf.resolved)) {
      mode = 'idle';
    }
  }

  function _targetFrac(hand: HandLandmark[] | null, finger: FingerKey): { x: number; y: number } | null {
    if (!hand) return null;
    const tip = hand[FINGER_TIP_IDX[finger]];
    if (!tip) return null;
    return { x: tip.x, y: tip.y };
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, correctTouchesCompleted * GAME.PTS_TOUCH));
    const bonusScore = beatCountsCollected * GAME.PTS_BEAT_COUNT + performanceBeatTouchesCompleted * GAME.PTS_PERF_TOUCH;
    return {
      correctTouchesCompleted, touchesSkippedOrOutOfOrder,
      fullSequencesCompleted: Math.floor(correctTouchesCompleted / 4),
      beatCountsCollected, performanceBeatTouchesCompleted,
      handDetected: handEverDetected,
      longestCleanStreak, consecutiveMissedBeatCountWindows: longestWindowMissRun,
      baseScore, bonusScore,
    };
  }

  function _endGame() {
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    if (activeBase && !activeBase.resolved) _resolveBaseMiss(activeBase);
    if (activePerf && !activePerf.resolved) { touchesSkippedOrOutOfOrder++; activePerf.resolved = true; }
    playCompleteChime();
    speak('The count is clean. The oil lamps are lit — it is time for your first entrance.', 'high');
    callbacks.onComplete(_getRawData());
  }

  function _onFrame(hands: HandLandmark[][] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!running) return;

    framingProbe.sample(performance.now(), !!hands && hands.length > 0);
    if (clock.isPaused()) return;

    const now = clock.nowMs();
    const elapsed = now - startTime;

    if (elapsed >= GAME.DURATION_MS) { _endGame(); return; }

    const hand = hands && hands.length > 0 ? hands[0] : null;
    const handNowVisible = !!hand;
    if (!handNowVisible && !isHandLost) { isHandLost = true; callbacks.onPoseLost(true); }
    else if (handNowVisible && isHandLost) { isHandLost = false; callbacks.onPoseLost(false); }
    if (handNowVisible) handEverDetected = true;

    ctx.clearRect(0, 0, w, h);
    if (hands) drawHandSkeleton(hands, ctx, w, h);

    const rawDist = hand ? _fingerDistances(hand) : null;
    let distances: FingerDistances | null = null;
    if (rawDist) {
      if (distEma.primed && distEma.v) {
        const smoothed = {} as FingerDistances;
        for (const f of FINGER_ORDER) {
          smoothed[f] = GAME.EMA_DIST * rawDist[f] + (1 - GAME.EMA_DIST) * distEma.v[f];
        }
        distEma.v = smoothed;
      } else {
        distEma.v = rawDist;
        distEma.primed = true;
      }
      distances = distEma.v;
    } else {
      distEma.primed = false;
    }

    // Performance beat trigger — unconditional, evaluated exactly once at 0:20.
    if (!perfChecked && elapsed >= GAME.PERF_BEAT_START_MS) {
      perfChecked = true;
      mode = 'perf';
      flashStartMs = now;
      sfxPerformanceBeatStart();
      speak('The night\'s first drumbeat sounds — as fast as you can, thumb to every fingertip.', 'high');
    }

    if (mode === 'base') {
      _processBase(distances, now, elapsed);
      if (activeBase && !activeBase.resolved) {
        const windowFrac = Math.max(0, 1 - (now - activeBase.startMs) / Math.max(1, activeBase.deadlineMs - activeBase.startMs));
        const target = _targetFrac(hand, activeBase.finger);
        if (target) drawFingertipTarget(ctx, w, h, target.x, target.y, windowFrac, 0);
      }
    } else if (mode === 'perf') {
      _processPerf(distances, now, elapsed);
      if (activePerf && !activePerf.resolved) {
        const windowFrac = Math.max(0, 1 - (now - activePerf.startMs) / Math.max(1, activePerf.deadlineMs - activePerf.startMs));
        const target = _targetFrac(hand, activePerf.finger);
        if (target) drawFingertipTarget(ctx, w, h, target.x, target.y, windowFrac, 0);
      }
    }

    const flashFade = flashStartMs > 0 ? Math.max(0, 1 - (now - flashStartMs) / FLASH_MS) : 0;
    if (flashFade > 0) drawPerformanceBeatFlash(ctx, w, h, flashFade);

    drawKireetaTally(ctx, w, beatCountsCollected, GAME.MAX_BEAT_COUNTS);
    const touchLabel = mode === 'perf' || (mode === 'idle' && elapsed < GAME.PERF_BEAT_END_MS)
      ? `Performance Beat · ${performanceBeatTouchesCompleted}/${GAME.PERF_BEAT_TOUCHES}`
      : `Beat ${Math.min(correctTouchesCompleted + touchesSkippedOrOutOfOrder, GAME.BASE_TOUCH_COUNT)}/${GAME.BASE_TOUCH_COUNT}`;
    drawTouchProgressLabel(ctx, w, h, touchLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      touchesText: `${correctTouchesCompleted}/${GAME.BASE_TOUCH_COUNT}`,
      streakText: `${cleanStreak}`,
      kireetaText: `${beatCountsCollected}/${GAME.MAX_BEAT_COUNTS}`,
      performanceBeatActive: mode === 'perf',
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: correctTouchesCompleted,
      countTotal: GAME.BASE_TOUCH_COUNT,
      streakLit: cleanStreak % GAME.STREAK_WINDOW,
      streakSize: GAME.STREAK_WINDOW,
      bonusCount: beatCountsCollected,
    });
  }

  const engine: ActivityEngine = {
    startGame(calData: CalibrationData) {
      running = true;
      clock.start();
      framingProbe.reset();
      startTime = clock.nowMs();
      _resetState();
      handEverDetected = calData.handDetected;

      callbacks.onHUDUpdate({
        timerText: '30s', touchesText: `0/${GAME.BASE_TOUCH_COUNT}`,
        streakText: '0', kireetaText: `0/${GAME.MAX_BEAT_COUNTS}`, performanceBeatActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.BASE_TOUCH_COUNT,
        streakLit: 0,
        streakSize: GAME.STREAK_WINDOW,
        bonusCount: 0,
      });

      speak('The counting begins. Touch your thumb to each fingertip in order — index, middle, ring, little.', 'high');
      callbacks.startDetectionLoop(_onFrame);
      registerPausableActivity(engine);
    },

    stop() {
      running = false;
      unregisterPausableActivity(engine);
      callbacks.stopDetectionLoop();
    },

    getRawData() {
      return _getRawData();
    },

    pause() {
      if (!running) return;
      clock.pause();
      cancelAllSpeech();
    },

    resume() {
      if (!running) return;
      clock.resume();
    },

    isPaused() {
      return clock.isPaused();
    },

    framing(): FramingState {
      return framingProbe.state(performance.now());
    },
  };
  return engine;
}
