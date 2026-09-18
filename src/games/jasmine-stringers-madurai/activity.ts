// activity.ts — The Jasmine Stringers of Madurai: catch scheduler, spread/close
// classification via fingertip-to-palm distances, streak/bud tracking, and the
// unconditional Thousand-Petal Rush.
//
// 30-second round. A hard counter of 20 fresh-bud catches is scheduled across
// [0, ~18s) — the cadence numbers in the build spec §4.3 are pacing flavour
// only, not a formula to derive the count from (see the spec's implementation
// note, same class of gap already handled in the other Ten Worlds games).
// Wilted decoys are scheduled as their OWN independent events in the gaps
// between fresh catches (roughly one wilted bud per four fresh ones), so
// catching a wilted bud breaks the clean-catch streak without ever touching
// the freshCatchesCompleted/Missed counters.
//
// At exactly 0:20 the Thousand-Petal Rush fires UNCONDITIONALLY — 11 rapid
// full spread-to-close catches over 8 seconds, no decoys, each worth more
// than a normal catch.
//
// Spread/close is classified from fingertip-to-wrist distance normalized by
// the wrist→MIDDLE_FINGER_MCP distance (a per-frame, per-hand size reference
// that keeps the thresholds stable regardless of how close the hand is to
// the camera). When one or two hands are visible, the classification is the
// average across all currently-visible hands — this is one shared catch
// sequence, not independent per-hand streams (build spec §4.1).

import {
  drawHandSkeleton, drawBudTarget, drawWiltedBud, drawBasketRushFlash,
  drawMalaiTally, drawCatchProgressLabel,
} from './ui';
import {
  sfxBudFalling, sfxCatchScored, sfxWiltedCaught, sfxBudCollected,
  sfxRushStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  HandLandmark, CalibrationData, RawGameData, HUDState, HandFrameCallback,
} from './types';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';

const GAME = {
  DURATION_MS: 30000,
  RUSH_START_MS: 20000,
  RUSH_END_MS: 28000,
  FRESH_CATCH_COUNT: 20,
  STREAK_WINDOW: 5,
  MAX_BUDS: 4,
  DECOY_STRIDE: 4,
  RUSH_CATCHES: 11,
  PTS_REAL: 6,
  PTS_BUD: 5,
  PTS_RUSH_CATCH: 8,
  FULL_SPREAD_MIN: 2.0, // avg fingertip-to-wrist / wrist→MIDDLE_MCP ratio — full spread
  FULL_CLOSE_MAX: 1.3, // same ratio — full fist
  WINDOW_MS_FIRST: 2100,
  DECOY_WINDOW_MS: 700,
  RUSH_WINDOW_FIRST: 650,
  RUSH_WINDOW_LAST: 450,
  FLASH_MS: 900,
  EMA_OPENNESS: 0.5,
};

interface ScheduledCatch { timeMs: number; windowMs: number; }
interface ActiveCatch {
  idx: number;
  startMs: number;
  deadlineMs: number;
  phase: 'SPREAD' | 'CLOSE';
  resolved: boolean;
  xFrac: number;
}
interface ActiveDecoy { deadlineMs: number; resolved: boolean; xFrac: number; }

function _buildRealSchedule(): ScheduledCatch[] {
  const n = GAME.FRESH_CATCH_COUNT;
  const start = 500;
  // Last catch resolves well before the 0:20 check, leaving room for the
  // trailing decoy built in _buildDecoySchedule below.
  const end = GAME.RUSH_START_MS - 2200;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * Math.pow(frac, 0.85)));
  }

  const out: ScheduledCatch[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.WINDOW_MS_FIRST + 300;
    const gap = nextT - times[i];
    const windowMs = Math.max(900, Math.min(GAME.WINDOW_MS_FIRST, Math.round(gap * 0.85)));
    out.push({ timeMs: times[i], windowMs });
  }
  return out;
}

function _buildDecoySchedule(realSchedule: ScheduledCatch[]): ScheduledCatch[] {
  const out: ScheduledCatch[] = [];
  for (let i = 0; i < realSchedule.length - 1; i++) {
    if (i % GAME.DECOY_STRIDE === GAME.DECOY_STRIDE - 1) {
      const a = realSchedule[i].timeMs + realSchedule[i].windowMs + 100;
      const b = realSchedule[i + 1].timeMs - 100;
      if (b > a + 150) {
        const t = Math.round((a + b) / 2);
        out.push({ timeMs: t, windowMs: Math.min(GAME.DECOY_WINDOW_MS, b - t) });
      }
    }
  }
  // One more possible decoy in the gap after the very last fresh catch — this
  // is what lets a fully-clean 20/20 run still have its streak broken right
  // at the 0:20 checkpoint.
  const last = realSchedule[realSchedule.length - 1];
  const lastEnd = last.timeMs + last.windowMs + 200;
  if (GAME.RUSH_START_MS - lastEnd > 600) {
    const t = Math.round((lastEnd + GAME.RUSH_START_MS) / 2);
    out.push({ timeMs: t, windowMs: Math.min(700, GAME.RUSH_START_MS - t - 150) });
  }
  return out;
}

function _buildRushSchedule(): ScheduledCatch[] {
  const n = GAME.RUSH_CATCHES;
  const span = GAME.RUSH_END_MS - GAME.RUSH_START_MS;
  const out: ScheduledCatch[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.RUSH_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(GAME.RUSH_WINDOW_FIRST + (GAME.RUSH_WINDOW_LAST - GAME.RUSH_WINDOW_FIRST) * frac);
    out.push({ timeMs: t, windowMs });
  }
  return out;
}

function _handOpenness(hand: HandLandmark[]): number {
  const wrist = hand[0];
  const middleMcp = hand[9];
  if (!wrist || !middleMcp) return 0;
  const handSize = Math.max(0.02, Math.hypot(wrist.x - middleMcp.x, wrist.y - middleMcp.y));
  const tips = [4, 8, 12, 16, 20];
  let sum = 0;
  let count = 0;
  for (const i of tips) {
    const tip = hand[i];
    if (!tip) continue;
    sum += Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
    count++;
  }
  return count > 0 ? (sum / count) / handSize : 0;
}

function _combinedOpenness(hands: HandLandmark[][] | null): number | null {
  if (!hands || hands.length === 0) return null;
  const values = hands.map(_handOpenness).filter(v => v > 0);
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function _catchDrawY(a: ActiveCatch, now: number): number {
  if (a.phase === 'CLOSE') return 0.55;
  const t = Math.min(1, (now - a.startMs) / Math.max(1, a.deadlineMs - a.startMs));
  return 0.12 + (0.55 - 0.12) * t;
}

function _randomXFrac(): number {
  return 0.5 + (Math.random() - 0.5) * 0.3;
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

  const opennessEma = { v: 0, primed: false };

  let realSchedule: ScheduledCatch[] = [];
  let realIdx = 0;
  let activeReal: ActiveCatch | null = null;

  let decoySchedule: ScheduledCatch[] = [];
  let decoyIdx = 0;
  let activeDecoy: ActiveDecoy | null = null;

  let rushSchedule: ScheduledCatch[] = [];
  let rushIdx = 0;
  let activeRush: ActiveCatch | null = null;
  let mode: 'base' | 'rush' | 'idle' = 'base';
  let rushChecked = false;
  let flashStartMs = 0;

  let freshCatchesCompleted = 0;
  let freshCatchesMissed = 0;
  let wiltedBudsCorrectlyIgnored = 0;
  let wiltedBudsIncorrectlyCaught = 0;
  let jasmineBudsCollected = 0;
  let rushCatchesCompleted = 0;
  let maxHandsSeen: 0 | 1 | 2 = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let isHandsLost = false;

  function _resetState() {
    opennessEma.v = 0;
    opennessEma.primed = false;

    realSchedule = _buildRealSchedule();
    decoySchedule = _buildDecoySchedule(realSchedule);
    rushSchedule = _buildRushSchedule();
    realIdx = 0; activeReal = null;
    decoyIdx = 0; activeDecoy = null;
    rushIdx = 0; activeRush = null;
    mode = 'base'; rushChecked = false; flashStartMs = 0;

    freshCatchesCompleted = 0; freshCatchesMissed = 0;
    wiltedBudsCorrectlyIgnored = 0; wiltedBudsIncorrectlyCaught = 0;
    jasmineBudsCollected = 0; rushCatchesCompleted = 0;
    maxHandsSeen = 0;

    cleanStreak = 0; longestCleanStreak = 0;
    segmentCount = 0; windowMissRun = 0; longestWindowMissRun = 0;

    isHandsLost = false;
  }

  function _breakStreak() {
    cleanStreak = 0;
    segmentCount = 0;
    windowMissRun++;
    if (windowMissRun > longestWindowMissRun) longestWindowMissRun = windowMissRun;
  }

  function _onCleanCatch() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (jasmineBudsCollected < GAME.MAX_BUDS) {
        jasmineBudsCollected++;
        sfxBudCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _activateReal(idx: number, now: number) {
    const s = realSchedule[idx];
    activeReal = { idx, startMs: now, deadlineMs: now + s.windowMs, phase: 'SPREAD', resolved: false, xFrac: _randomXFrac() };
    sfxBudFalling();
  }

  function _resolveRealHit(a: ActiveCatch) {
    freshCatchesCompleted++;
    _onCleanCatch();
    sfxCatchScored();
    a.resolved = true;
  }

  function _resolveRealMiss(a: ActiveCatch) {
    freshCatchesMissed++;
    _breakStreak();
    a.resolved = true;
  }

  function _processReal(openness: number | null, now: number, elapsed: number) {
    while (realIdx < realSchedule.length && realSchedule[realIdx].timeMs <= elapsed) {
      if (activeReal && !activeReal.resolved) _resolveRealMiss(activeReal);
      _activateReal(realIdx, now);
      realIdx++;
    }
    const a = activeReal;
    if (!a || a.resolved) return;

    if (a.phase === 'SPREAD') {
      if (openness !== null && openness >= GAME.FULL_SPREAD_MIN) { a.phase = 'CLOSE'; return; }
      if (now >= a.deadlineMs) { _resolveRealMiss(a); return; }
    } else {
      if (openness !== null && openness <= GAME.FULL_CLOSE_MAX) { _resolveRealHit(a); return; }
      if (now >= a.deadlineMs) { _resolveRealMiss(a); return; }
    }
  }

  function _activateDecoy(idx: number, now: number) {
    const s = decoySchedule[idx];
    activeDecoy = { deadlineMs: now + s.windowMs, resolved: false, xFrac: _randomXFrac() };
  }

  function _processDecoy(openness: number | null, now: number, elapsed: number) {
    while (decoyIdx < decoySchedule.length && decoySchedule[decoyIdx].timeMs <= elapsed) {
      if (activeDecoy && !activeDecoy.resolved) { wiltedBudsCorrectlyIgnored++; activeDecoy.resolved = true; }
      _activateDecoy(decoyIdx, now);
      decoyIdx++;
    }
    const d = activeDecoy;
    if (!d || d.resolved) return;

    if (openness !== null && openness <= GAME.FULL_CLOSE_MAX) {
      wiltedBudsIncorrectlyCaught++;
      sfxWiltedCaught();
      _breakStreak();
      d.resolved = true;
      return;
    }
    if (now >= d.deadlineMs) {
      wiltedBudsCorrectlyIgnored++;
      d.resolved = true;
    }
  }

  function _activateRush(idx: number, now: number) {
    const s = rushSchedule[idx];
    activeRush = { idx, startMs: now, deadlineMs: now + s.windowMs, phase: 'SPREAD', resolved: false, xFrac: _randomXFrac() };
    sfxBudFalling();
  }

  function _processRush(openness: number | null, now: number, elapsed: number) {
    if (mode !== 'rush') return;
    while (rushIdx < rushSchedule.length && rushSchedule[rushIdx].timeMs <= elapsed) {
      if (activeRush && !activeRush.resolved) activeRush.resolved = true;
      _activateRush(rushIdx, now);
      rushIdx++;
    }
    const a = activeRush;
    if (a && !a.resolved) {
      if (a.phase === 'SPREAD') {
        if (openness !== null && openness >= GAME.FULL_SPREAD_MIN) {
          a.phase = 'CLOSE';
        } else if (now >= a.deadlineMs) {
          a.resolved = true;
        }
      } else {
        if (openness !== null && openness <= GAME.FULL_CLOSE_MAX) {
          rushCatchesCompleted++;
          sfxCatchScored();
          a.resolved = true;
        } else if (now >= a.deadlineMs) {
          a.resolved = true;
        }
      }
    }
    if (rushIdx >= rushSchedule.length && (!activeRush || activeRush.resolved)) {
      mode = 'idle';
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, freshCatchesCompleted * GAME.PTS_REAL));
    const bonusScore = jasmineBudsCollected * GAME.PTS_BUD + rushCatchesCompleted * GAME.PTS_RUSH_CATCH;
    return {
      freshCatchesCompleted, freshCatchesMissed,
      wiltedBudsCorrectlyIgnored, wiltedBudsIncorrectlyCaught,
      jasmineBudsCollected, rushCatchesCompleted,
      handsDetected: maxHandsSeen,
      longestCleanStreak, consecutiveMissedBudWindows: longestWindowMissRun,
      baseScore, bonusScore,
    };
  }

  function _endGame() {
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    if (activeReal && !activeReal.resolved) _resolveRealMiss(activeReal);
    if (activeDecoy && !activeDecoy.resolved) { wiltedBudsCorrectlyIgnored++; activeDecoy.resolved = true; }
    playCompleteChime();
    speak('The first garland is strung. Your morning at the stall is done.', 'high');
    callbacks.onComplete(_getRawData());
  }

  function _onFrame(hands: HandLandmark[][] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!running) return;

    framingProbe.sample(performance.now(), !!hands && hands.length > 0);
    if (clock.isPaused()) return;

    const now = clock.nowMs();
    const elapsed = now - startTime;

    if (elapsed >= GAME.DURATION_MS) { _endGame(); return; }

    const handsNowVisible = !!hands && hands.length > 0;
    if (!handsNowVisible && !isHandsLost) { isHandsLost = true; callbacks.onPoseLost(true); }
    else if (handsNowVisible && isHandsLost) { isHandsLost = false; callbacks.onPoseLost(false); }

    if (handsNowVisible && hands) {
      const count: 1 | 2 = hands.length >= 2 ? 2 : 1;
      if (count > maxHandsSeen) maxHandsSeen = count;
    }

    ctx.clearRect(0, 0, w, h);
    if (hands) drawHandSkeleton(hands, ctx, w, h);

    const rawOpenness = _combinedOpenness(hands);
    let openness: number | null = null;
    if (rawOpenness !== null) {
      opennessEma.v = opennessEma.primed
        ? GAME.EMA_OPENNESS * rawOpenness + (1 - GAME.EMA_OPENNESS) * opennessEma.v
        : rawOpenness;
      opennessEma.primed = true;
      openness = opennessEma.v;
    } else {
      opennessEma.primed = false;
    }

    // Thousand-Petal Rush trigger — unconditional, evaluated exactly once at 0:20.
    if (!rushChecked && elapsed >= GAME.RUSH_START_MS) {
      rushChecked = true;
      mode = 'rush';
      flashStartMs = now;
      sfxRushStart();
      speak('The basket upends — full spread, full close, as fast as you can. The Thousand-Petal Rush is here.', 'high');
    }

    if (mode === 'base') {
      _processReal(openness, now, elapsed);
      _processDecoy(openness, now, elapsed);

      if (activeReal && !activeReal.resolved) {
        const windowFrac = Math.max(0, 1 - (now - activeReal.startMs) / Math.max(1, activeReal.deadlineMs - activeReal.startMs));
        drawBudTarget(ctx, w, h, activeReal.xFrac, _catchDrawY(activeReal, now), activeReal.phase, windowFrac, 0);
      }
      if (activeDecoy && !activeDecoy.resolved) {
        drawWiltedBud(ctx, w, h, activeDecoy.xFrac, 0.55);
      }
    } else if (mode === 'rush') {
      _processRush(openness, now, elapsed);
      if (activeRush && !activeRush.resolved) {
        const windowFrac = Math.max(0, 1 - (now - activeRush.startMs) / Math.max(1, activeRush.deadlineMs - activeRush.startMs));
        drawBudTarget(ctx, w, h, activeRush.xFrac, _catchDrawY(activeRush, now), activeRush.phase, windowFrac, 0);
      }
    }

    const flashFade = flashStartMs > 0 ? Math.max(0, 1 - (now - flashStartMs) / GAME.FLASH_MS) : 0;
    if (flashFade > 0) drawBasketRushFlash(ctx, w, h, flashFade);

    drawMalaiTally(ctx, w, jasmineBudsCollected, GAME.MAX_BUDS);
    const catchLabel = mode === 'rush' || (mode === 'idle' && elapsed < GAME.RUSH_END_MS)
      ? `Thousand-Petal Rush · ${rushCatchesCompleted}/${GAME.RUSH_CATCHES}`
      : `Bud ${Math.min(freshCatchesCompleted + freshCatchesMissed, GAME.FRESH_CATCH_COUNT)}/${GAME.FRESH_CATCH_COUNT}`;
    drawCatchProgressLabel(ctx, w, h, catchLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      catchesText: `${freshCatchesCompleted}/${GAME.FRESH_CATCH_COUNT}`,
      streakText: `${cleanStreak}`,
      malaiText: `${jasmineBudsCollected}/${GAME.MAX_BUDS}`,
      rushActive: mode === 'rush',
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: freshCatchesCompleted,
      countTotal: GAME.FRESH_CATCH_COUNT,
      streakLit: cleanStreak % GAME.STREAK_WINDOW,
      streakSize: GAME.STREAK_WINDOW,
      bonusCount: jasmineBudsCollected,
    });
  }

  const engine: ActivityEngine = {
    startGame(calData: CalibrationData) {
      running = true;
      clock.start();
      framingProbe.reset();
      startTime = clock.nowMs();
      registerPausableActivity(engine);
      _resetState();
      maxHandsSeen = calData.handsDetected;

      callbacks.onHUDUpdate({
        timerText: '30s', catchesText: `0/${GAME.FRESH_CATCH_COUNT}`,
        streakText: '0', malaiText: `0/${GAME.MAX_BUDS}`, rushActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.FRESH_CATCH_COUNT,
        streakLit: 0,
        streakSize: GAME.STREAK_WINDOW,
        bonusCount: 0,
      });

      speak('The stringing begins. Spread your fingers wide to catch, close to a full fist to gather.', 'high');
      callbacks.startDetectionLoop(_onFrame);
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
