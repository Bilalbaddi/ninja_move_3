// activity.ts — The Mango Orchards of Andhra: pick scheduler, full-reach-
// forward-then-return detection, streak tracking, and the unconditional
// Monsoon Rush.
//
// 30-second round. A hard counter of 15 non-rush full-reach picks is
// scheduled across [0, 20000ms) — the cadence numbers in the build spec
// (roughly every 2.6s for the first 10s, easing to every 2.1s for the next
// 10s) are pacing flavour, not a formula to derive the count from; see The
// Bihu Boat Race and The Baisakhi Harvest for the same shape of note. Marks
// are all straight ahead (single target, not alternating sides) — a new
// mango appears slightly further out each time as a purely visual escalation
// (see drawMangoTarget in ./ui) that never changes the hit-detection
// geometry, which runs entirely on elbow-extension angles.
//
// At exactly 0:20, UNCONDITIONALLY (no streak gate), a gust of wind starts
// shaking ripe fruit loose: the Monsoon Rush. Mangoes appear every 1.3s and
// must be caught at full reach before they fall, for up to 6 rapid catches,
// ending at 0:28. The game ends at 0:30.
//
// A full clean pick requires two consecutive positions: reaching both arms
// fully straight forward from the shoulders (full extension, elbow angle at
// or above FULL_EXTEND_MIN, wrists roughly at shoulder height), then
// returning the arms back toward the body (elbow angle at or below
// RETURN_MAX). A reach that never straightens past SHALLOW_MIN is a
// half-stretch fault — the mango is only half-picked and doesn't count.
//
// See ./scoring.ts and src/lib/scoring/ten-worlds-spine.ts for how base/bonus
// points resolve to a Musculage. The streak-every-5 bonus reconciles exactly
// against 15 base picks (15/5 = 3 complete streaks) — no cap needed here.

import {
  drawSkeleton, drawMangoTarget, drawMangoBasketTally, drawMonsoonRushPulse, drawPickProgressLabel,
} from './ui';
import {
  sfxMangoAppear, sfxPickScored, sfxHalfStretchFault, sfxMangoCollected, sfxMonsoonRushStart,
  playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, Baseline, RawGameData, LandmarkRoles, FrameCallback, HUDState,
} from './types';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';

const GAME = {
  DURATION_MS:            30000,
  BASE_PICKS:                 15,
  STREAK_FOR_MANGO:             5,
  MAX_MANGOES:                  3,
  RUSH_START_MS:            20000,
  RUSH_END_MS:               28000,
  RUSH_INTERVAL_MS:           1300,
  RUSH_CATCHES:                  6,
  PTS_PICK:                      8,
  PTS_MANGO:                     5,
  PTS_RUSH:                     10,
  VIS_MIN:                     0.4,
  FULL_EXTEND_MIN:              155, // elbow angle — full straight-arm reach
  SHALLOW_MIN:                  115, // elbow angle — a half-stretch, not full
  RETURN_MAX:                    95, // elbow angle — arms folded back toward the body
  FORWARD_BAND_K:               0.4, // fraction of arm length wrists may drift off shoulder height and still count as "forward"
  WINDOW_FLOOR_BASE:            700,
  WINDOW_CAP_BASE:              2600,
  WINDOW_FLOOR_RUSH:            500,
  WINDOW_CAP_RUSH:              1100,
};

// Front-loaded slower, back-loaded faster, per the build spec's stated pacing
// flavour (2.6s cadence easing to 2.1s) — counts are a hard total, not pure
// interval division (see file header).
const BASE_BUCKETS = [
  { startS: 0,  endS: 10, count: 7 },
  { startS: 10, endS: 20, count: 8 },
];

type Position = 'extended' | 'shallow' | 'returned' | 'transition';

interface ScheduledPick { timeMs: number; isRush: boolean; }

interface ActivePick {
  idx: number;
  isRush: boolean;
  startMs: number;
  deadlineMs: number;
  phase: 'awaiting-reach' | 'awaiting-return';
  earlyFlag: boolean;
  shallowFlagged: boolean;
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

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const ls = lm[11], rs = lm[12], le = lm[13], re = lm[14], lw = lm[15], rw = lm[16];
  if (![ls, rs, le, re, lw, rw].every(vis)) return null;
  return {
    leftShoulder: ls, rightShoulder: rs,
    leftElbow: le, rightElbow: re,
    leftWrist: lw, rightWrist: rw,
  };
}

function _classifyPosition(lm: NormalizedLandmark[] | null, bl: Baseline): Position {
  if (!lm) return 'transition';
  const roles = _getRoles(lm);
  if (!roles) return 'transition';

  const leftAngle  = _angleDeg(roles.leftShoulder, roles.leftElbow, roles.leftWrist);
  const rightAngle = _angleDeg(roles.rightShoulder, roles.rightElbow, roles.rightWrist);
  const avgAngle    = (leftAngle + rightAngle) / 2;

  const shoulderMeanY = (roles.leftShoulder.y + roles.rightShoulder.y) / 2;
  const wristMeanY    = (roles.leftWrist.y + roles.rightWrist.y) / 2;
  const forwardOk     = Math.abs(wristMeanY - shoulderMeanY) < bl.armLength * GAME.FORWARD_BAND_K;

  if (avgAngle >= GAME.FULL_EXTEND_MIN && forwardOk) return 'extended';
  if (avgAngle >= GAME.SHALLOW_MIN && forwardOk) return 'shallow';
  if (avgAngle <= GAME.RETURN_MAX) return 'returned';
  return 'transition';
}

function _buildSchedule(): ScheduledPick[] {
  const schedule: ScheduledPick[] = [];

  for (const b of BASE_BUCKETS) {
    const dur = b.endS - b.startS;
    for (let i = 0; i < b.count; i++) {
      const t = b.startS + (i + 0.5) * dur / b.count;
      schedule.push({ timeMs: Math.round(t * 1000), isRush: false });
    }
  }

  for (let i = 0; i < GAME.RUSH_CATCHES; i++) {
    const t = GAME.RUSH_START_MS + i * GAME.RUSH_INTERVAL_MS;
    schedule.push({ timeMs: t, isRush: true });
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
  startGame: (calData: Baseline) => void;
  stop:      () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running   = false;
  let startTime = 0;
  let bl: Baseline | null = null;
  const clock = new PausableClock();
  const framingProbe = new FramingProbe();

  let schedule: ScheduledPick[] = [];
  let pickIdx = 0;
  let activePick: ActivePick | null = null;

  let rushAnnounced = false;

  let cleanPicksCompleted = 0;
  let picksMissedOrRushed = 0;
  let ripeMangoesCollected = 0;
  let monsoonRushCatchesCompleted = 0;
  let earlyPicks = 0;
  let latePicks = 0;

  let currentStreak = 0;
  let longestCleanStreak = 0;
  let missedWindowRun = 0;
  let longestMissedWindowRun = 0;

  let isPoseLost = false;

  function _resetState() {
    schedule = _buildSchedule();
    pickIdx = 0;
    activePick = null;
    rushAnnounced = false;
    cleanPicksCompleted = 0;
    picksMissedOrRushed = 0;
    ripeMangoesCollected = 0;
    monsoonRushCatchesCompleted = 0;
    earlyPicks = 0;
    latePicks = 0;
    currentStreak = 0;
    longestCleanStreak = 0;
    missedWindowRun = 0;
    longestMissedWindowRun = 0;
    isPoseLost = false;
  }

  function _onStreakHit() {
    currentStreak++;
    if (currentStreak > longestCleanStreak) longestCleanStreak = currentStreak;
    if (currentStreak >= GAME.STREAK_FOR_MANGO) {
      if (ripeMangoesCollected < GAME.MAX_MANGOES) {
        ripeMangoesCollected++;
        sfxMangoCollected();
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

  function _resolveCompleted(p: ActivePick, now: number) {
    p.resolved = true;

    if (p.isRush) {
      monsoonRushCatchesCompleted = Math.min(GAME.RUSH_CATCHES, monsoonRushCatchesCompleted + 1);
      sfxPickScored();
      return;
    }

    if (p.earlyFlag) {
      picksMissedOrRushed++;
      sfxHalfStretchFault();
      _onStreakBreak();
      return;
    }

    cleanPicksCompleted++;
    if (p.idx < 8) earlyPicks++; else latePicks++;
    sfxPickScored();
    _onStreakHit();
    void now;
  }

  function _resolveMissed(p: ActivePick) {
    p.resolved = true;
    if (p.isRush) return;
    picksMissedOrRushed++;
    sfxHalfStretchFault();
    _onStreakBreak();
  }

  function _activatePick(idx: number, now: number, position: Position) {
    const c = schedule[idx];
    const next = schedule[idx + 1];
    const gap = next ? next.timeMs - c.timeMs : (c.isRush ? GAME.RUSH_INTERVAL_MS : 1400);
    const floor = c.isRush ? GAME.WINDOW_FLOOR_RUSH : GAME.WINDOW_FLOOR_BASE;
    const cap   = c.isRush ? GAME.WINDOW_CAP_RUSH : GAME.WINDOW_CAP_BASE;
    const windowMs = Math.max(floor, Math.min(cap, gap - 60));

    const startingExtended = position === 'extended';

    activePick = {
      idx,
      isRush: c.isRush,
      startMs: now,
      deadlineMs: now + windowMs,
      phase: startingExtended ? 'awaiting-return' : 'awaiting-reach',
      earlyFlag: startingExtended,
      shallowFlagged: false,
      resolved: false,
    };

    sfxMangoAppear();
  }

  function _evaluateActivePick(position: Position, now: number) {
    const p = activePick;
    if (!p || p.resolved) return;

    if (p.phase === 'awaiting-reach') {
      if (position === 'extended') { p.phase = 'awaiting-return'; return; }
      if (position === 'shallow') p.shallowFlagged = true;
      if (now >= p.deadlineMs) _resolveMissed(p);
      return;
    }

    if (position === 'returned') { _resolveCompleted(p, now); return; }
    if (now >= p.deadlineMs) _resolveMissed(p);
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanPicksCompleted * GAME.PTS_PICK));
    const bonusScore = ripeMangoesCollected * GAME.PTS_MANGO + monsoonRushCatchesCompleted * GAME.PTS_RUSH;
    return {
      cleanPicksCompleted, picksMissedOrRushed, ripeMangoesCollected, monsoonRushCatchesCompleted,
      longestCleanStreak, consecutiveMissedMangoWindows: longestMissedWindowRun,
      baseScore, bonusScore, earlyPicks, latePicks,
    };
  }

  function _endGame() {
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    if (activePick && !activePick.resolved) _resolveMissed(activePick);
    playCompleteChime();
    speak('The orchard basket is full. A longer, steadier reach, all season.', 'high');
    callbacks.onComplete(_getRawData());
  }

  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!running || !bl) return;

    framingProbe.sample(performance.now(), !!lm && lm.length > 0);
    if (clock.isPaused()) return;

    const now     = clock.nowMs();
    const elapsed = now - startTime;

    if (elapsed >= GAME.DURATION_MS) { _endGame(); return; }

    if (!lm && !isPoseLost) { isPoseLost = true; callbacks.onPoseLost(true); }
    else if (lm && isPoseLost) { isPoseLost = false; callbacks.onPoseLost(false); }

    const position = _classifyPosition(lm, bl);

    while (pickIdx < schedule.length && schedule[pickIdx].timeMs <= elapsed) {
      if (activePick && !activePick.resolved) _resolveMissed(activePick);
      _activatePick(pickIdx, now, position);
      pickIdx++;
    }

    _evaluateActivePick(position, now);

    const rushActive = elapsed >= GAME.RUSH_START_MS && elapsed < GAME.RUSH_END_MS;
    if (rushActive && !rushAnnounced) {
      rushAnnounced = true;
      sfxMonsoonRushStart();
      speak('The wind is up — the Monsoon Rush! Full reach, quick as you can.', 'high');
    }

    ctx.clearRect(0, 0, w, h);
    if (rushActive) drawMonsoonRushPulse(ctx, w, h, now);
    if (lm) drawSkeleton(lm, ctx, w, h);

    if (activePick && !activePick.resolved) {
      const driftFrac = activePick.isRush ? 1 : activePick.idx / Math.max(1, GAME.BASE_PICKS - 1);
      const elapsedInWindow = now - activePick.startMs;
      const windowMs = activePick.deadlineMs - activePick.startMs;
      const reached = activePick.phase === 'awaiting-return';
      drawMangoTarget(ctx, w, h, bl.targetRadius, elapsedInWindow, windowMs, reached, driftFrac);
    }

    drawMangoBasketTally(ctx, w, ripeMangoesCollected, GAME.MAX_MANGOES);
    const label = rushActive
      ? `Monsoon Rush ${monsoonRushCatchesCompleted}/${GAME.RUSH_CATCHES}`
      : `The Mango Orchards of Andhra · pick ${Math.min(cleanPicksCompleted + picksMissedOrRushed, GAME.BASE_PICKS)}/${GAME.BASE_PICKS}`;
    drawPickProgressLabel(ctx, w, h, label);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      picksText: `${cleanPicksCompleted}/${GAME.BASE_PICKS}`,
      streakText: `${currentStreak}/${GAME.STREAK_FOR_MANGO}`,
      basketText: `${ripeMangoesCollected}/${GAME.MAX_MANGOES}`,
      rushActive,
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: cleanPicksCompleted,
      countTotal: GAME.BASE_PICKS,
      streakLit: currentStreak % GAME.STREAK_FOR_MANGO,
      streakSize: GAME.STREAK_FOR_MANGO,
      bonusCount: ripeMangoesCollected,
    });
  }

  const engine: ActivityEngine = {
    startGame(calData: Baseline) {
      running = true;
      clock.start();
      framingProbe.reset();
      startTime = clock.nowMs();
      registerPausableActivity(engine);
      bl = calData;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s',
        picksText: `0/${GAME.BASE_PICKS}`,
        streakText: `0/${GAME.STREAK_FOR_MANGO}`,
        basketText: `0/${GAME.MAX_MANGOES}`,
        rushActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.BASE_PICKS,
        streakLit: 0,
        streakSize: GAME.STREAK_FOR_MANGO,
        bonusCount: 0,
      });

      speak('The harvest begins. Reach both arms fully forward to the mango, then bring them back to your body.', 'high');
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
