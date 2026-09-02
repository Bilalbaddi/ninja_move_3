// activity.ts — The Kadai Stir of Chandni Chowk: stir scheduler, alternating
// single-arm elbow-curl detection, a unified cross-arm streak, and the
// unconditional Jalebi Rush.
//
// 30-second round. A hard counter of 20 non-rush full curl-and-return stirs
// is scheduled across [0, ~20000ms) — the cadence numbers below (roughly
// every 2.1s tightening to 1.7s) are pacing flavour only, not a formula to
// derive the count from (the Rush eats 8 of the last 10 seconds, so cadence
// math alone would undershoot 20) — same shape as The Baisakhi Harvest and
// The Mango Orchards of Andhra. Unlike those two games, only ONE arm is
// "active" at a time: a glowing ladle-mark appears near the shoulder of the
// active arm, and the player curls that forearm up to meet it (elbow
// flexion, wrist toward shoulder) then lowers with control (elbow
// extension). The active arm alternates every REPS_PER_ARM_BLOCK reps — an
// easily adjustable constant below. The source spec only said "alternating
// arms every few reps", not a precise number, so 2 is an assumption here.
//
// A full clean stir requires two consecutive positions on the ACTIVE arm:
// curling up until the elbow angle drops at or below FULL_CURL_MAX_DEG
// (wrist near the shoulder), then lowering back until the elbow angle rises
// at or above RETURN_MIN_DEG (arm straight again). A curl that never drops
// past SHALLOW_CURL_MAX_DEG is a partial-curl fault — the stir is only
// half-done and doesn't count. This mirrors The Mango Orchards of Andhra's
// _angleDeg extension/return phase machine, but inverted: LOW elbow angle is
// the "worked" position here, not HIGH.
//
// At exactly 0:20, UNCONDITIONALLY (no streak gate), the pan starts
// sizzling faster — the Jalebi Rush begins: stirs are called every 1 second,
// up to 8 rapid stirs, each still gated by the SAME full-curl requirement
// (no leniency), ending at 0:28. The active-arm alternation continues
// smoothly through the Rush (it's one sequence spanning base + rush, not two
// separate counters). The game ends at 0:30.
//
// See ./scoring.ts and src/lib/scoring/ten-worlds-spine.ts for how base/bonus
// points resolve to a Musculage. The streak-every-5 bonus reconciles exactly
// against 20 base stirs (20/5 = 4 complete streaks) — no per-arm cap needed.
//
// CRITICAL streak note: the sugar-swirl bonus streak is a SINGLE counter
// unified across BOTH arms combined, not tracked per-arm. The working arm
// alternates every REPS_PER_ARM_BLOCK reps, but every clean stir counts
// toward this one streak regardless of which arm performed it — a per-arm
// streak would never reach 5 given reps alternate arms every 2 (see
// _onStreakHit below). Same pattern as The Baisakhi Harvest's
// _onCleanRep/segmentCount, for the same reason: a per-side streak wouldn't
// reconcile against the total rep count once sides alternate.

import {
  drawSkeleton, drawLadleMark, drawActiveArmIndicator, drawSugarSwirlTally,
  drawJalebiRushPulse, drawStirProgressLabel,
} from './ui';
import {
  sfxLadleMarkAppear, sfxStirScored, sfxPartialCurlFault, sfxSwirlCollected,
  sfxJalebiRushStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, Baseline, RawGameData, LandmarkRoles, FrameCallback, HUDState, Vec2,
} from './types';

const GAME = {
  DURATION_MS:              30000,
  REP_COUNT:                   20,
  REPS_PER_ARM_BLOCK:           2, // ASSUMPTION: source spec said "every few reps", not a precise number.
  STREAK_FOR_SWIRL:              5,
  MAX_SWIRLS:                    4,
  RUSH_START_MS:             20000,
  RUSH_END_MS:                28000,
  RUSH_INTERVAL_MS:            1000,
  RUSH_STIRS:                     8,
  PTS_STIR:                       6,
  PTS_SWIRL:                      5,
  PTS_RUSH:                       8,
  VIS_MIN:                      0.4,
  FULL_CURL_MAX_DEG:             70, // elbow angle at/below this → full curl (wrist near shoulder)
  SHALLOW_CURL_MAX_DEG:         110, // elbow angle at/below this (but above FULL_CURL_MAX_DEG) → partial curl
  RETURN_MIN_DEG:                150, // elbow angle at/above this → returned/lowered, arm straight
  WINDOW_FLOOR_BASE:            700,
  WINDOW_CAP_BASE:              2600,
  WINDOW_FLOOR_RUSH:            450,
  WINDOW_CAP_RUSH:               900,
};

type Side = 'left' | 'right';
type Position = 'curled' | 'shallow' | 'returned' | 'transition';

interface ScheduledStir { timeMs: number; isRush: boolean; side: Side; }

interface ActiveStir {
  idx: number;
  side: Side;
  isRush: boolean;
  startMs: number;
  deadlineMs: number;
  phase: 'awaiting-curl' | 'awaiting-return';
  earlyFlag: boolean;
  shallowFlagged: boolean;
  resolved: boolean;
}

function _clampFrac(v: number): number {
  return Math.max(0.05, Math.min(0.95, v));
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

function _elbowAngleForSide(roles: LandmarkRoles, side: Side): number {
  return side === 'left'
    ? _angleDeg(roles.leftShoulder, roles.leftElbow, roles.leftWrist)
    : _angleDeg(roles.rightShoulder, roles.rightElbow, roles.rightWrist);
}

function _classifyPosition(angle: number): Position {
  if (angle <= GAME.FULL_CURL_MAX_DEG) return 'curled';
  if (angle <= GAME.SHALLOW_CURL_MAX_DEG) return 'shallow';
  if (angle >= GAME.RETURN_MIN_DEG) return 'returned';
  return 'transition';
}

function _buildSchedule(): ScheduledStir[] {
  const raw: { timeMs: number; isRush: boolean }[] = [];

  const n = GAME.REP_COUNT;
  const start = 500;
  const end = GAME.RUSH_START_MS - 1500;
  const span = end - start;
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    raw.push({ timeMs: Math.round(start + span * Math.pow(frac, 0.85)), isRush: false });
  }

  for (let i = 0; i < GAME.RUSH_STIRS; i++) {
    raw.push({ timeMs: GAME.RUSH_START_MS + i * GAME.RUSH_INTERVAL_MS, isRush: true });
  }

  // One alternation sequence spanning base + rush — the arm keeps
  // alternating smoothly straight through the Rush rather than resetting.
  return raw.map((t, idx) => ({
    ...t,
    side: (Math.floor(idx / GAME.REPS_PER_ARM_BLOCK) % 2 === 0 ? 'left' : 'right') as Side,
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

  let schedule: ScheduledStir[] = [];
  let stirIdx = 0;
  let activeStir: ActiveStir | null = null;

  let rushAnnounced = false;

  let cleanStirsCompleted = 0;
  let stirsIncompleteOrPartialCurl = 0;
  let sugarSwirlsCollected = 0;
  let jalebiRushStirsCompleted = 0;
  let earlyStirs = 0;
  let lateStirs = 0;

  let currentStreak = 0;
  let longestCleanStreak = 0;
  let missedWindowRun = 0;
  let longestMissedWindowRun = 0;

  let isPoseLost = false;

  function _resetState() {
    schedule = _buildSchedule();
    stirIdx = 0;
    activeStir = null;
    rushAnnounced = false;
    cleanStirsCompleted = 0;
    stirsIncompleteOrPartialCurl = 0;
    sugarSwirlsCollected = 0;
    jalebiRushStirsCompleted = 0;
    earlyStirs = 0;
    lateStirs = 0;
    currentStreak = 0;
    longestCleanStreak = 0;
    missedWindowRun = 0;
    longestMissedWindowRun = 0;
    isPoseLost = false;
  }

  // Unified across BOTH arms — see file header. Do NOT split this per-side.
  function _onStreakHit() {
    currentStreak++;
    if (currentStreak > longestCleanStreak) longestCleanStreak = currentStreak;
    if (currentStreak >= GAME.STREAK_FOR_SWIRL) {
      if (sugarSwirlsCollected < GAME.MAX_SWIRLS) {
        sugarSwirlsCollected++;
        sfxSwirlCollected();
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

  function _resolveCompleted(p: ActiveStir) {
    p.resolved = true;

    if (p.isRush) {
      jalebiRushStirsCompleted = Math.min(GAME.RUSH_STIRS, jalebiRushStirsCompleted + 1);
      sfxStirScored();
      return;
    }

    if (p.earlyFlag) {
      stirsIncompleteOrPartialCurl++;
      sfxPartialCurlFault();
      _onStreakBreak();
      return;
    }

    cleanStirsCompleted++;
    if (p.idx < 10) earlyStirs++; else lateStirs++;
    sfxStirScored();
    _onStreakHit();
  }

  function _resolveMissed(p: ActiveStir) {
    p.resolved = true;
    if (p.isRush) return;
    stirsIncompleteOrPartialCurl++;
    sfxPartialCurlFault();
    _onStreakBreak();
  }

  function _activateStir(idx: number, now: number, position: Position) {
    const c = schedule[idx];
    const next = schedule[idx + 1];
    const gap = next ? next.timeMs - c.timeMs : (c.isRush ? GAME.RUSH_INTERVAL_MS : 1400);
    const floor = c.isRush ? GAME.WINDOW_FLOOR_RUSH : GAME.WINDOW_FLOOR_BASE;
    const cap   = c.isRush ? GAME.WINDOW_CAP_RUSH : GAME.WINDOW_CAP_BASE;
    const windowMs = Math.max(floor, Math.min(cap, gap - 60));

    const startingCurled = position === 'curled';

    activeStir = {
      idx,
      side: c.side,
      isRush: c.isRush,
      startMs: now,
      deadlineMs: now + windowMs,
      phase: startingCurled ? 'awaiting-return' : 'awaiting-curl',
      earlyFlag: startingCurled,
      shallowFlagged: false,
      resolved: false,
    };

    sfxLadleMarkAppear();
  }

  function _evaluateActiveStir(position: Position, now: number) {
    const p = activeStir;
    if (!p || p.resolved) return;

    if (p.phase === 'awaiting-curl') {
      if (position === 'curled') { p.phase = 'awaiting-return'; return; }
      if (position === 'shallow') p.shallowFlagged = true;
      if (now >= p.deadlineMs) _resolveMissed(p);
      return;
    }

    if (position === 'returned') { _resolveCompleted(p); return; }
    if (now >= p.deadlineMs) _resolveMissed(p);
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanStirsCompleted * GAME.PTS_STIR));
    const bonusScore = sugarSwirlsCollected * GAME.PTS_SWIRL + jalebiRushStirsCompleted * GAME.PTS_RUSH;
    return {
      cleanStirsCompleted, stirsIncompleteOrPartialCurl, sugarSwirlsCollected, jalebiRushStirsCompleted,
      longestCleanStreak, consecutiveMissedSwirlWindows: longestMissedWindowRun,
      baseScore, bonusScore, earlyStirs, lateStirs,
    };
  }

  function _endGame() {
    running = false;
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    if (activeStir && !activeStir.resolved) _resolveMissed(activeStir);
    playCompleteChime();
    speak('The syrup is set. A slower, steadier stir, the ladle never quite leaving the pan.', 'high');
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
    const currentSide: Side = activeStir ? activeStir.side : (schedule[stirIdx]?.side ?? 'left');

    let position: Position = 'transition';
    if (roles) {
      position = _classifyPosition(_elbowAngleForSide(roles, currentSide));
    }

    while (stirIdx < schedule.length && schedule[stirIdx].timeMs <= elapsed) {
      if (activeStir && !activeStir.resolved) _resolveMissed(activeStir);
      _activateStir(stirIdx, now, position);
      stirIdx++;
    }

    _evaluateActiveStir(position, now);

    const rushActive = elapsed >= GAME.RUSH_START_MS && elapsed < GAME.RUSH_END_MS;
    if (rushActive && !rushAnnounced) {
      rushAnnounced = true;
      sfxJalebiRushStart();
      speak('The pan is hot — the Jalebi Rush! Full curls, quick as you can.', 'high');
    }

    if (lm) drawSkeleton(lm, ctx, w, h);
    if (rushActive) drawJalebiRushPulse(ctx, w, h, now);

    if (roles) {
      const shoulder = currentSide === 'left' ? roles.leftShoulder : roles.rightShoulder;
      const sign = currentSide === 'left' ? -1 : 1;
      const shoulderPos: Vec2 = { x: shoulder.x, y: shoulder.y };
      const markPos: Vec2 = {
        x: _clampFrac(shoulder.x + sign * bl.targetOffsetX),
        y: _clampFrac(shoulder.y - bl.targetOffsetY),
      };
      drawActiveArmIndicator(ctx, shoulderPos, w, h, bl.targetRadius);
      if (activeStir && !activeStir.resolved) {
        const elapsedInWindow = now - activeStir.startMs;
        const windowMs = activeStir.deadlineMs - activeStir.startMs;
        const reached = activeStir.phase === 'awaiting-return';
        drawLadleMark(ctx, markPos, w, h, bl.targetRadius, elapsedInWindow, windowMs, reached);
      }
    }

    drawSugarSwirlTally(ctx, w, sugarSwirlsCollected, GAME.MAX_SWIRLS);
    const label = rushActive
      ? `Jalebi Rush ${jalebiRushStirsCompleted}/${GAME.RUSH_STIRS}`
      : `The Kadai Stir · stir ${Math.min(cleanStirsCompleted + stirsIncompleteOrPartialCurl, GAME.REP_COUNT)}/${GAME.REP_COUNT}`;
    drawStirProgressLabel(ctx, w, h, label);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      stirsText: `${cleanStirsCompleted}/${GAME.REP_COUNT}`,
      streakText: `${currentStreak}/${GAME.STREAK_FOR_SWIRL}`,
      swirlsText: `${sugarSwirlsCollected}/${GAME.MAX_SWIRLS}`,
      armText: currentSide === 'left' ? 'LEFT ARM' : 'RIGHT ARM',
      rushActive,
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
        stirsText: `0/${GAME.REP_COUNT}`,
        streakText: `0/${GAME.STREAK_FOR_SWIRL}`,
        swirlsText: `0/${GAME.MAX_SWIRLS}`,
        armText: 'LEFT ARM',
        rushActive: false,
      });

      speak('The kadai is on the fire. Curl one arm fully up to the mark, then lower with control.', 'high');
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
