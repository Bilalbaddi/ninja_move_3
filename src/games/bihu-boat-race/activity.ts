// activity.ts — The Bihu Boat Race: stroke scheduler, reach-then-pull detection,
// rhythm (early/late) detection, streak/reed tracking.
//
// 30-second round. 15 base strokes are scheduled across [0, 20000ms) — a hard
// count, not derived purely from the source doc's per-phase interval maths
// (2.6s / 2.1s / 1.7s over three 10s bands gives ~14.5 raw slots, and the
// third band's window is consumed by the Final Stretch below; see build
// spec §4.5). The Final Stretch is a fully separate overlay
// of exactly 6 rapid strokes fired every 1.3s from 20000ms to 26500ms (build
// spec §4.4) and is scored as bonus, never folded into the 15 base strokes.

import {
  drawSkeleton, drawStrokeTarget, drawReedCord, drawFinalStretchOverlay, drawStreakLabel,
} from './ui';
import {
  sfxTargetAppear, sfxStrokeScored, sfxRhythmBreak, sfxReedCollected, sfxFinalStretchStart,
  playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback, StrokePosition,
} from './types';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';

const GAME = {
  DURATION_MS:               30000,
  FINAL_STRETCH_START_MS:    20000,
  FINAL_STRETCH_END_MS:      28000,
  FINAL_STRETCH_INTERVAL_MS:  1300,
  FINAL_STRETCH_STROKES:         6,
  BASE_STROKES:                 15,
  STREAK_TARGET:                  5,
  MAX_REEDS:                      3,
  PTS_STROKE:                     8,
  PTS_REED:                       5,
  PTS_FINAL:                     10,
  VIS_MIN:                      0.4,
  REACH_ANGLE_MIN:              150, // straight arms — reaching for the oar handle
  PULL_ANGLE_MAX:                100, // elbows bent in to the hip — pull complete
  LATE_MARGIN_FRAC:             0.25, // last quarter of a stroke's window counts as late
};

// Front-loaded slower, back-loaded faster, per the build spec's stated pacing
// flavour (2.6s cadence easing to 2.1s) — counts are a hard total, not pure
// interval division (see file header).
const BASE_BUCKETS = [
  { startS: 0,  endS: 10, count: 7 },
  { startS: 10, endS: 20, count: 8 },
];

interface ScheduledStroke {
  timeMs: number;
  isFinalStretch: boolean;
}

interface ActiveStroke {
  idx: number;
  isFinalStretch: boolean;
  startMs: number;
  deadlineMs: number;
  phase: 'awaiting-reach' | 'awaiting-pull';
  earlyFlag: boolean;
  resolved: boolean;
}

function _angleDeg(
  A: { x: number; y: number },
  B: { x: number; y: number },
  C: { x: number; y: number },
): number {
  const v1 = { x: A.x - B.x, y: A.y - B.y };
  const v2 = { x: C.x - B.x, y: C.y - B.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const mag = Math.sqrt((v1.x * v1.x + v1.y * v1.y) * (v2.x * v2.x + v2.y * v2.y));
  if (mag < 0.0001) return 180;
  return Math.acos(Math.max(-1, Math.min(1, dot / mag))) * 180 / Math.PI;
}

function _classifyPosition(lm: NormalizedLandmark[] | null): StrokePosition {
  if (!lm) return 'transition';
  const ls = lm[11], rs = lm[12], le = lm[13], re = lm[14], lw = lm[15], rw = lm[16];
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  if (![ls, rs, le, re, lw, rw].every(vis)) return 'transition';

  const leftAngle  = _angleDeg(ls, le, lw);
  const rightAngle = _angleDeg(rs, re, rw);
  const avg        = (leftAngle + rightAngle) / 2;

  if (avg >= GAME.REACH_ANGLE_MIN) return 'reach';
  if (avg <= GAME.PULL_ANGLE_MAX) return 'pull';
  return 'transition';
}

function _buildSchedule(): ScheduledStroke[] {
  const schedule: ScheduledStroke[] = [];

  for (const b of BASE_BUCKETS) {
    const dur = b.endS - b.startS;
    for (let i = 0; i < b.count; i++) {
      const t = b.startS + (i + 0.5) * dur / b.count;
      schedule.push({ timeMs: Math.round(t * 1000), isFinalStretch: false });
    }
  }

  for (let i = 0; i < GAME.FINAL_STRETCH_STROKES; i++) {
    const t = GAME.FINAL_STRETCH_START_MS + i * GAME.FINAL_STRETCH_INTERVAL_MS;
    schedule.push({ timeMs: t, isFinalStretch: true });
  }

  schedule.sort((a, b) => a.timeMs - b.timeMs);
  return schedule;
}

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop:  () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost:  (lost: boolean) => void;
  onComplete:  (rawData: RawGameData) => void;
}

export interface ActivityEngine extends PausableActivity {
  startGame: (calData: CalibrationData) => void;
  stop:      () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running   = false;
  let startTime = 0;
  const clock = new PausableClock();
  const framingProbe = new FramingProbe();

  let schedule: ScheduledStroke[] = [];
  let strokeIdx = 0;
  let activeStroke: ActiveStroke | null = null;

  let finalStretchAnnounced = false;

  let cleanStrokesCompleted = 0;
  let strokesEarlyOrLate = 0;
  let riverReedsCollected = 0;
  let finalStretchStrokesCompleted = 0;

  let currentStreak = 0;
  let longestCleanStreak = 0;
  let missedWindowRun = 0;
  let longestMissedWindowRun = 0;

  let isPoseLost = false;

  function _resetState() {
    schedule = _buildSchedule();
    strokeIdx = 0;
    activeStroke = null;
    finalStretchAnnounced = false;
    cleanStrokesCompleted = 0;
    strokesEarlyOrLate = 0;
    riverReedsCollected = 0;
    finalStretchStrokesCompleted = 0;
    currentStreak = 0;
    longestCleanStreak = 0;
    missedWindowRun = 0;
    longestMissedWindowRun = 0;
    isPoseLost = false;
  }

  function _onStreakHit() {
    currentStreak++;
    if (currentStreak > longestCleanStreak) longestCleanStreak = currentStreak;
    if (currentStreak >= GAME.STREAK_TARGET) {
      if (riverReedsCollected < GAME.MAX_REEDS) {
        riverReedsCollected++;
        sfxReedCollected();
      }
      currentStreak = 0;
      missedWindowRun = 0;
    }
  }

  function _onStreakBreak() {
    missedWindowRun++;
    if (missedWindowRun > longestMissedWindowRun) longestMissedWindowRun = missedWindowRun;
    currentStreak = 0;
  }

  function _resolveCompleted(s: ActiveStroke, now: number) {
    s.resolved = true;

    if (s.isFinalStretch) {
      finalStretchStrokesCompleted = Math.min(GAME.FINAL_STRETCH_STROKES, finalStretchStrokesCompleted + 1);
      sfxStrokeScored();
      return;
    }

    const windowMs = s.deadlineMs - s.startMs;
    const lateMargin = windowMs * GAME.LATE_MARGIN_FRAC;
    const isLate = now >= s.deadlineMs - lateMargin;

    if (s.earlyFlag || isLate) {
      strokesEarlyOrLate++;
      sfxRhythmBreak();
      _onStreakBreak();
    } else {
      cleanStrokesCompleted++;
      sfxStrokeScored();
      _onStreakHit();
    }
  }

  function _resolveMissed(s: ActiveStroke) {
    s.resolved = true;
    sfxRhythmBreak();
    if (!s.isFinalStretch) {
      strokesEarlyOrLate++;
      _onStreakBreak();
    }
  }

  function _activateStroke(idx: number, now: number, position: StrokePosition) {
    const c = schedule[idx];
    const next = schedule[idx + 1];
    const gap = next ? next.timeMs - c.timeMs : (c.isFinalStretch ? GAME.FINAL_STRETCH_INTERVAL_MS : 1400);
    const floor = c.isFinalStretch ? 500 : 700;
    const cap   = c.isFinalStretch ? 1100 : 2200;
    const windowMs = Math.max(floor, Math.min(cap, gap - 60));

    const startingInReach = position === 'reach';

    activeStroke = {
      idx,
      isFinalStretch: c.isFinalStretch,
      startMs: now,
      deadlineMs: now + windowMs,
      phase: startingInReach ? 'awaiting-pull' : 'awaiting-reach',
      earlyFlag: startingInReach,
      resolved: false,
    };

    sfxTargetAppear();
  }

  function _evaluateActiveStroke(position: StrokePosition, now: number) {
    const s = activeStroke;
    if (!s || s.resolved) return;

    if (s.phase === 'awaiting-reach') {
      if (position === 'reach') { s.phase = 'awaiting-pull'; return; }
      if (now >= s.deadlineMs) _resolveMissed(s);
      return;
    }

    if (position === 'pull') { _resolveCompleted(s, now); return; }
    if (now >= s.deadlineMs) _resolveMissed(s);
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanStrokesCompleted * GAME.PTS_STROKE));
    const bonusScore = riverReedsCollected * GAME.PTS_REED + finalStretchStrokesCompleted * GAME.PTS_FINAL;
    return {
      cleanStrokesCompleted, strokesEarlyOrLate, riverReedsCollected, finalStretchStrokesCompleted,
      longestCleanStreak, consecutiveMissedReedWindows: longestMissedWindowRun,
      baseScore, bonusScore,
    };
  }

  function _endGame() {
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    if (activeStroke && !activeStroke.resolved) _resolveMissed(activeStroke);
    playCompleteChime();
    speak('The race is won. Let the boat show your strength.', 'high');
    callbacks.onComplete(_getRawData());
  }

  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!running) return;

    framingProbe.sample(performance.now(), !!lm && lm.length > 0);
    if (clock.isPaused()) return;

    const now     = clock.nowMs();
    const elapsed = now - startTime;

    if (elapsed >= GAME.DURATION_MS) { _endGame(); return; }

    if (!lm && !isPoseLost) { isPoseLost = true; callbacks.onPoseLost(true); }
    else if (lm && isPoseLost) { isPoseLost = false; callbacks.onPoseLost(false); }

    const position = _classifyPosition(lm);

    while (strokeIdx < schedule.length && schedule[strokeIdx].timeMs <= elapsed) {
      if (activeStroke && !activeStroke.resolved) _resolveMissed(activeStroke);
      _activateStroke(strokeIdx, now, position);
      strokeIdx++;
    }

    _evaluateActiveStroke(position, now);

    const finalStretchActive = elapsed >= GAME.FINAL_STRETCH_START_MS && elapsed < GAME.FINAL_STRETCH_END_MS;
    if (finalStretchActive && !finalStretchAnnounced) {
      finalStretchAnnounced = true;
      sfxFinalStretchStart();
      speak('Final stretch! Pull for the line!', 'high');
    }

    ctx.clearRect(0, 0, w, h);
    if (finalStretchActive) drawFinalStretchOverlay(ctx, w, h, now);
    if (lm) drawSkeleton(lm, ctx, w, h);

    if (activeStroke && !activeStroke.resolved) {
      const driftFrac = activeStroke.isFinalStretch
        ? 1
        : activeStroke.idx / Math.max(1, GAME.BASE_STROKES - 1);
      drawStrokeTarget(ctx, w, h, position, driftFrac, now);
    }

    drawReedCord(ctx, w, h, riverReedsCollected, GAME.MAX_REEDS);
    drawStreakLabel(ctx, w, h, currentStreak, GAME.STREAK_TARGET);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      reedsText: `${riverReedsCollected}/${GAME.MAX_REEDS}`,
      streakText: `${currentStreak}/${GAME.STREAK_TARGET}`,
      finalStretchActive,
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: cleanStrokesCompleted,
      countTotal: GAME.BASE_STROKES,
      streakLit: currentStreak % GAME.STREAK_TARGET,
      streakSize: GAME.STREAK_TARGET,
      bonusCount: riverReedsCollected,
    });
  }

  const engine: ActivityEngine = {
    startGame(calData: CalibrationData) {
      void calData;
      running = true;
      clock.start();
      framingProbe.reset();
      startTime = clock.nowMs();
      registerPausableActivity(engine);
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s',
        reedsText: `0/${GAME.MAX_REEDS}`,
        streakText: `0/${GAME.STREAK_TARGET}`,
        finalStretchActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.BASE_STROKES,
        streakLit: 0,
        streakSize: GAME.STREAK_TARGET,
        bonusCount: 0,
      });

      speak('The race begins. Reach forward with straight arms, then pull your elbows back to your hips.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop() {
      running = false;
      callbacks.stopDetectionLoop();
      unregisterPausableActivity(engine);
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
