// activity.ts — The Potter's Wheel of Auroville: kick scheduler, alternating
// single-leg knee-lift detection, a unified cross-leg streak, and the
// unconditional Firing Deadline.
//
// 30-second round. A hard counter of 20 non-Firing-Deadline full
// lift-and-controlled-lower kicks is scheduled across [0, ~20000ms) — the
// cadence numbers in the build spec (roughly every 2.1s tightening to 1.7s)
// are pacing flavour only, not a formula to derive the count from (the
// Firing Deadline eats 8 of the last 10 seconds, so cadence math alone would
// undershoot 20) — same shape as The Kadai Stir of Chandni Chowk. A glowing
// mark lights up above one knee at a time; the player lifts that knee
// straight up to meet it (hip flexion), then lowers with control. The
// active leg alternates every kick — the spec's own wording ("...then a
// mark lights above the other knee") describes a strict every-kick
// alternation, unlike The Kadai Stir's "every few reps" arm alternation.
//
// A full clean kick requires two consecutive positions on the ACTIVE leg:
// lifting until the knee rises at or above FULL_LIFT_MIN_RATIO of thigh
// length above its expected resting height, then lowering back until it
// falls at or below RETURN_MAX_RATIO — AND that lowering must take at least
// MIN_CONTROLLED_DESCENT_MS, or it's a fast-drop fault (the spec's own
// "lowering with control" and "controlled (not fast-dropping) return"
// language). A lift that never clears SHALLOW_LIFT_MIN_RATIO is a shallow
// fault. All three fault kinds (never reached, already lifted when the mark
// appeared, dropped too fast) share one sound and one raw-data bucket
// (kicksIncompleteOrFastDrop) per the build spec's file list.
//
// At exactly 0:20, UNCONDITIONALLY (no streak gate), the Firing Deadline
// begins — the clay starts to dry: marks come every 1 second, up to 8 rapid
// kicks, each still gated by the SAME full-lift + controlled-lower
// requirement (no leniency), ending at 0:28. The leg alternation continues
// smoothly through the Firing Deadline (one sequence spanning base + rush,
// not two separate counters). The game ends at 0:30.
//
// See ./scoring.ts and src/lib/scoring/ten-worlds-spine.ts for how base/bonus
// points resolve to a Musculage. The streak-every-5 bonus reconciles exactly
// against 20 base kicks (20/5 = 4 complete streaks) — no per-leg cap needed.
//
// CRITICAL streak note: the clay-coil bonus streak is a SINGLE counter
// unified across BOTH legs combined, not tracked per-leg. The active leg
// alternates every kick, but every clean kick counts toward this one streak
// regardless of which leg performed it. Same pattern as The Kadai Stir's
// unified cross-arm streak, for the same reason.

import {
  drawSkeleton, drawKneeTargetMark, drawActiveLegIndicator, drawClayCoilTally,
  drawPottersWheel, drawFiringDeadlinePulse, drawKickProgressLabel,
} from './ui';
import {
  sfxMarkAppear, sfxKickScored, sfxFastDropFault, sfxCoilCollected,
  sfxFiringDeadlineStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, Baseline, RawGameData, LandmarkRoles, FrameCallback, HUDState, Vec2,
} from './types';

const GAME = {
  DURATION_MS:              30000,
  KICK_COUNT:                  20,
  STREAK_FOR_COIL:               5,
  MAX_COILS:                     4,
  FIRING_START_MS:           20000,
  FIRING_END_MS:             28000,
  FIRING_INTERVAL_MS:         1000,
  FIRING_KICKS:                  8,
  PTS_KICK:                      6,
  PTS_COIL:                      5,
  PTS_FIRING:                    8,
  VIS_MIN:                     0.4,
  FULL_LIFT_MIN_RATIO:         0.55, // knee height above expected rest, as a fraction of thigh length, to count as fully lifted
  SHALLOW_LIFT_MIN_RATIO:      0.25, // below this → never left the rest position in any meaningful way
  RETURN_MAX_RATIO:            0.12, // at/below this → returned to rest
  MIN_CONTROLLED_DESCENT_MS:    220, // lift→return faster than this → fast-drop fault
  WINDOW_FLOOR_BASE:            700,
  WINDOW_CAP_BASE:             2600,
  WINDOW_FLOOR_RUSH:            450,
  WINDOW_CAP_RUSH:              900,
};

type Side = 'left' | 'right';
type Position = 'lifted' | 'shallow' | 'returned' | 'transition';

interface ScheduledKick { timeMs: number; isRush: boolean; side: Side; }

interface ActiveKick {
  idx: number;
  side: Side;
  isRush: boolean;
  startMs: number;
  deadlineMs: number;
  phase: 'awaiting-lift' | 'awaiting-return';
  earlyFlag: boolean;
  liftReachedMs: number;
  resolved: boolean;
}

function _clampFrac(v: number): number {
  return Math.max(0.05, Math.min(0.95, v));
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  if (![lh, rh, lk, rk, la, ra].every(vis)) return null;
  return {
    leftHip: lh, rightHip: rh,
    leftKnee: lk, rightKnee: rk,
    leftAnkle: la, rightAnkle: ra,
  };
}

function _liftRatioForSide(roles: LandmarkRoles, side: Side, bl: Baseline): number {
  const hip  = side === 'left' ? roles.leftHip : roles.rightHip;
  const knee = side === 'left' ? roles.leftKnee : roles.rightKnee;
  const offsetY = side === 'left' ? bl.leftHipKneeOffsetY : bl.rightHipKneeOffsetY;
  const thigh   = side === 'left' ? bl.leftThighLength : bl.rightThighLength;
  const expectedRestY = hip.y + offsetY;
  return (expectedRestY - knee.y) / thigh;
}

function _classifyPosition(ratio: number): Position {
  if (ratio >= GAME.FULL_LIFT_MIN_RATIO) return 'lifted';
  if (ratio >= GAME.SHALLOW_LIFT_MIN_RATIO) return 'shallow';
  if (ratio <= GAME.RETURN_MAX_RATIO) return 'returned';
  return 'transition';
}

function _buildSchedule(): ScheduledKick[] {
  const raw: { timeMs: number; isRush: boolean }[] = [];

  const n = GAME.KICK_COUNT;
  const start = 500;
  const end = GAME.FIRING_START_MS - 1500;
  const span = end - start;
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    raw.push({ timeMs: Math.round(start + span * Math.pow(frac, 0.85)), isRush: false });
  }

  for (let i = 0; i < GAME.FIRING_KICKS; i++) {
    raw.push({ timeMs: GAME.FIRING_START_MS + i * GAME.FIRING_INTERVAL_MS, isRush: true });
  }

  // One alternation sequence spanning base + Firing Deadline — the active
  // leg keeps alternating smoothly straight through, every single kick.
  return raw.map((t, idx) => ({
    ...t,
    side: (idx % 2 === 0 ? 'left' : 'right') as Side,
  }));
}

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop:  () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost:  (lost: boolean) => void;
  onComplete:  (rawData: RawGameData) => void;
}

export interface ActivityEngine {
  startGame: (calData: Baseline) => void;
  stop:      () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running   = false;
  let startTime = 0;
  let bl: Baseline | null = null;

  let schedule: ScheduledKick[] = [];
  let kickIdx = 0;
  let activeKick: ActiveKick | null = null;

  let firingAnnounced = false;

  let cleanKicksCompleted = 0;
  let kicksIncompleteOrFastDrop = 0;
  let clayCoilsCollected = 0;
  let firingDeadlineKicksCompleted = 0;
  let earlyKicks = 0;
  let lateKicks = 0;

  let currentStreak = 0;
  let longestCleanStreak = 0;
  let missedWindowRun = 0;
  let longestMissedWindowRun = 0;

  let isPoseLost = false;

  function _resetState() {
    schedule = _buildSchedule();
    kickIdx = 0;
    activeKick = null;
    firingAnnounced = false;
    cleanKicksCompleted = 0;
    kicksIncompleteOrFastDrop = 0;
    clayCoilsCollected = 0;
    firingDeadlineKicksCompleted = 0;
    earlyKicks = 0;
    lateKicks = 0;
    currentStreak = 0;
    longestCleanStreak = 0;
    missedWindowRun = 0;
    longestMissedWindowRun = 0;
    isPoseLost = false;
  }

  // Unified across BOTH legs — see file header. Do NOT split this per-side.
  function _onStreakHit() {
    currentStreak++;
    if (currentStreak > longestCleanStreak) longestCleanStreak = currentStreak;
    if (currentStreak >= GAME.STREAK_FOR_COIL) {
      if (clayCoilsCollected < GAME.MAX_COILS) {
        clayCoilsCollected++;
        sfxCoilCollected();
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

  // Shared fault path for every failure mode (never reached, already
  // lifted when the mark appeared, or dropped too fast). Rush kicks that
  // fail simply don't count — no stat bump, no sound, no streak effect.
  function _resolveFault(p: ActiveKick) {
    p.resolved = true;
    if (p.isRush) return;
    kicksIncompleteOrFastDrop++;
    sfxFastDropFault();
    _onStreakBreak();
  }

  function _resolveCompleted(p: ActiveKick) {
    p.resolved = true;

    if (p.isRush) {
      firingDeadlineKicksCompleted = Math.min(GAME.FIRING_KICKS, firingDeadlineKicksCompleted + 1);
      sfxKickScored();
      return;
    }

    if (p.earlyFlag) {
      _resolveFault(p);
      return;
    }

    cleanKicksCompleted++;
    if (p.idx < 10) earlyKicks++; else lateKicks++;
    sfxKickScored();
    _onStreakHit();
  }

  function _activateKick(idx: number, now: number, position: Position) {
    const c = schedule[idx];
    const next = schedule[idx + 1];
    const gap = next ? next.timeMs - c.timeMs : (c.isRush ? GAME.FIRING_INTERVAL_MS : 1400);
    const floor = c.isRush ? GAME.WINDOW_FLOOR_RUSH : GAME.WINDOW_FLOOR_BASE;
    const cap   = c.isRush ? GAME.WINDOW_CAP_RUSH : GAME.WINDOW_CAP_BASE;
    const windowMs = Math.max(floor, Math.min(cap, gap - 60));

    const startingLifted = position === 'lifted';

    activeKick = {
      idx,
      side: c.side,
      isRush: c.isRush,
      startMs: now,
      deadlineMs: now + windowMs,
      phase: startingLifted ? 'awaiting-return' : 'awaiting-lift',
      earlyFlag: startingLifted,
      liftReachedMs: startingLifted ? now : 0,
      resolved: false,
    };

    sfxMarkAppear();
  }

  function _evaluateActiveKick(position: Position, now: number) {
    const p = activeKick;
    if (!p || p.resolved) return;

    if (p.phase === 'awaiting-lift') {
      if (position === 'lifted') {
        p.phase = 'awaiting-return';
        p.liftReachedMs = now;
        return;
      }
      if (now >= p.deadlineMs) _resolveFault(p);
      return;
    }

    if (position === 'returned') {
      const descentMs = now - p.liftReachedMs;
      if (descentMs < GAME.MIN_CONTROLLED_DESCENT_MS) { _resolveFault(p); return; }
      _resolveCompleted(p);
      return;
    }
    if (now >= p.deadlineMs) _resolveFault(p);
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanKicksCompleted * GAME.PTS_KICK));
    const bonusScore = clayCoilsCollected * GAME.PTS_COIL + firingDeadlineKicksCompleted * GAME.PTS_FIRING;
    return {
      cleanKicksCompleted, kicksIncompleteOrFastDrop, clayCoilsCollected, firingDeadlineKicksCompleted,
      longestCleanStreak, consecutiveMissedCoilWindows: longestMissedWindowRun,
      baseScore, bonusScore, earlyKicks, lateKicks,
    };
  }

  function _endGame() {
    running = false;
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    if (activeKick && !activeKick.resolved) _resolveFault(activeKick);
    playCompleteChime();
    speak('The wheel settles. A steady kick, the knee never quite dropping too fast.', 'high');
    callbacks.onComplete(_getRawData());
  }

  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!running || !bl) return;

    const now     = performance.now();
    const elapsed = now - startTime;

    if (elapsed >= GAME.DURATION_MS) { _endGame(); return; }

    if (!lm && !isPoseLost) { isPoseLost = true; callbacks.onPoseLost(true); }
    else if (lm && isPoseLost) { isPoseLost = false; callbacks.onPoseLost(false); }

    ctx.clearRect(0, 0, w, h);

    const roles: LandmarkRoles | null = lm ? _getRoles(lm) : null;
    const currentSide: Side = activeKick ? activeKick.side : (schedule[kickIdx]?.side ?? 'left');

    let position: Position = 'transition';
    if (roles) {
      position = _classifyPosition(_liftRatioForSide(roles, currentSide, bl));
    }

    while (kickIdx < schedule.length && schedule[kickIdx].timeMs <= elapsed) {
      if (activeKick && !activeKick.resolved) _resolveFault(activeKick);
      _activateKick(kickIdx, now, position);
      kickIdx++;
    }

    _evaluateActiveKick(position, now);

    const firingActive = elapsed >= GAME.FIRING_START_MS && elapsed < GAME.FIRING_END_MS;
    if (firingActive && !firingAnnounced) {
      firingAnnounced = true;
      sfxFiringDeadlineStart();
      speak('The clay is drying — the Firing Deadline! Full lifts, quick as you can.', 'high');
    }

    if (lm) drawSkeleton(lm, ctx, w, h);
    if (firingActive) drawFiringDeadlinePulse(ctx, w, h, now);

    if (roles && bl) {
      const hip = currentSide === 'left' ? roles.leftHip : roles.rightHip;
      const knee = currentSide === 'left' ? roles.leftKnee : roles.rightKnee;
      const offsetX = currentSide === 'left' ? bl.leftHipKneeOffsetX : bl.rightHipKneeOffsetX;
      const offsetY = currentSide === 'left' ? bl.leftHipKneeOffsetY : bl.rightHipKneeOffsetY;
      const liftReachY = currentSide === 'left' ? bl.leftLiftReachY : bl.rightLiftReachY;
      const radius = (currentSide === 'left' ? bl.leftThighLength : bl.rightThighLength) * 0.22;

      const kneePos: Vec2 = { x: knee.x, y: knee.y };
      const markPos: Vec2 = {
        x: _clampFrac(hip.x + offsetX),
        y: _clampFrac(hip.y + offsetY - liftReachY),
      };
      drawActiveLegIndicator(ctx, kneePos, w, h, radius);
      if (activeKick && !activeKick.resolved) {
        const elapsedInWindow = now - activeKick.startMs;
        const windowMs = activeKick.deadlineMs - activeKick.startMs;
        const reached = activeKick.phase === 'awaiting-return';
        drawKneeTargetMark(ctx, markPos, w, h, radius, elapsedInWindow, windowMs, reached);
      }
    }

    drawClayCoilTally(ctx, w, clayCoilsCollected, GAME.MAX_COILS);
    drawPottersWheel(ctx, w, h, now, cleanKicksCompleted, GAME.KICK_COUNT);
    const label = firingActive
      ? `Firing Deadline ${firingDeadlineKicksCompleted}/${GAME.FIRING_KICKS}`
      : `The Potter's Wheel · kick ${Math.min(cleanKicksCompleted + kicksIncompleteOrFastDrop, GAME.KICK_COUNT)}/${GAME.KICK_COUNT}`;
    drawKickProgressLabel(ctx, w, h, label);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      kicksText: `${cleanKicksCompleted}/${GAME.KICK_COUNT}`,
      streakText: `${currentStreak}/${GAME.STREAK_FOR_COIL}`,
      coilsText: `${clayCoilsCollected}/${GAME.MAX_COILS}`,
      legText: currentSide === 'left' ? 'LEFT KNEE' : 'RIGHT KNEE',
      firingActive,
    });
  }

  return {
    startGame(calData: Baseline) {
      running = true;
      startTime = performance.now();
      bl = calData;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s',
        kicksText: `0/${GAME.KICK_COUNT}`,
        streakText: `0/${GAME.STREAK_FOR_COIL}`,
        coilsText: `0/${GAME.MAX_COILS}`,
        legText: 'LEFT KNEE',
        firingActive: false,
      });

      speak('The wheel is turning. Lift one knee fully up to the mark, then lower with control.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop() {
      running = false;
      callbacks.stopDetectionLoop();
    },

    getRawData() {
      return _getRawData();
    },
  };
}
