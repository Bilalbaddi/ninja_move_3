// activity.ts — The Baisakhi Harvest: side-slide scheduler, lateral-squat
// full-depth detection, streak tracking, and the unconditional Golden
// Harvest Rush.
//
// 30-second round. A hard counter of 20 non-rush full-depth side-slide reps
// is scheduled across [0, ~20s) — the cadence numbers below are pacing
// flavour only, not a formula to derive the count from (the Rush eats 8 of
// the last 10 seconds, so cadence math alone would undershoot 20). Marks
// alternate sides. Roughly the first 10 seconds space marks every ~2.1s with
// about 1 decoy per 4 real marks; the next 10 seconds tighten to ~1.7s, same
// decoy ratio.
//
// At exactly 0:20, UNCONDITIONALLY (no streak gate), the dhol drums roll and
// the Golden Harvest Rush begins: marks appear on BOTH sides at once, and
// the player must slide fully from one side to the other — full depth on
// both the left and right mark, shoulders level the whole time — within each
// window, for up to 8 double-reps, ending at 0:28. The game ends at 0:30.
//
// See ./scoring.ts and src/lib/scoring/ten-worlds-spine.ts for how base/bonus
// points resolve to a Musculage. The streak-every-5 bonus reconciles exactly
// against 20 base reps (20/5 = 4 complete streaks) — no per-side or extra
// cap needed here, same shape as this game's closest sibling, The Konark
// Wheel.

import {
  drawSkeleton, drawWheatMark, drawDecoyMark, drawShoulderFaultLight,
  drawWheatBundleTally, drawHarvestRushPulse, drawRepProgressLabel,
} from './ui';
import {
  sfxMarkAppear, sfxRepScored, sfxDecoySlidTo, sfxSheafCollected,
  sfxRushStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, Baseline, RawGameData,
  LandmarkRoles, FrameCallback, HUDState, Vec2,
} from './types';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';

const GAME = {
  DURATION_MS:           30000,
  REP_COUNT:                 20,
  STREAK_FOR_SHEAF:            5,
  MAX_SHEAVES:                4,
  RUSH_START_MS:          20000,
  RUSH_END_MS:             28000,
  RUSH_DOUBLE_COUNT:          8,
  PTS_REP:                    6,
  PTS_SHEAF:                  5,
  PTS_RUSH_DOUBLE:             8,
  VIS_MIN:                  0.4,
  HIT_K:                    1.15,
  SHOULDER_TILT_TOL_K:      0.16, // fraction of shoulderW
  DEPTH_FULL_DROP_DEG:         38, // knee angle must drop at least this much below standing for full depth
  DEPTH_SHALLOW_DROP_DEG:      14, // knee angle must drop at least this much below standing for a decoy-shallow bend
  DECOY_EVERY_N:                4, // ~1 decoy per 4 real marks
  WINDOW_MS_PHASE1:         2100,
  WINDOW_MS_PHASE2:         1700,
  PHASE1_END_MS:           10000,
  PHASE2_END_MS:           20000,
  RUSH_WINDOW_FIRST:         900,
  RUSH_WINDOW_LAST:          700,
  EMA_HIP:                   0.5,
};

type Side = 'left' | 'right';

interface ScheduledRep { timeMs: number; windowMs: number; side: Side; hasDecoy: boolean; }
interface ScheduledRush { timeMs: number; windowMs: number; }

interface ActiveRep {
  idx: number;
  side: Side;
  hasDecoy: boolean;
  realTarget: Vec2;
  decoyTarget: Vec2;
  startMs: number;
  deadlineMs: number;
  resolved: boolean;
  shallowFlagged: boolean;
}

interface ActiveRush {
  idx: number;
  leftReal: Vec2;
  rightReal: Vec2;
  startMs: number;
  deadlineMs: number;
  leftHit: boolean;
  rightHit: boolean;
  resolved: boolean;
}

function _midpt(a: NormalizedLandmark, b: NormalizedLandmark): Vec2 {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function _clampFrac(v: number): number {
  return Math.max(0.05, Math.min(0.95, v));
}

function _angleDeg(A: Vec2, B: Vec2, C: Vec2): number {
  const v1 = { x: A.x - B.x, y: A.y - B.y };
  const v2 = { x: C.x - B.x, y: C.y - B.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const mag = Math.sqrt((v1.x * v1.x + v1.y * v1.y) * (v2.x * v2.x + v2.y * v2.y));
  if (mag < 0.0001) return 180;
  return Math.acos(Math.max(-1, Math.min(1, dot / mag))) * 180 / Math.PI;
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24];
  const lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  if (![ls, rs, lh, rh, lk, rk, la, ra].every(vis)) return null;
  return {
    leftShoulder: ls, rightShoulder: rs, leftHip: lh, rightHip: rh,
    leftKnee: lk, rightKnee: rk, leftAnkle: la, rightAnkle: ra,
  };
}

function _phaseWindow(t: number): number {
  if (t < GAME.PHASE1_END_MS) return GAME.WINDOW_MS_PHASE1;
  return GAME.WINDOW_MS_PHASE2;
}

function _buildBaseSchedule(): ScheduledRep[] {
  const n = GAME.REP_COUNT;
  const start = 500;
  const end = GAME.RUSH_START_MS - 1500;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * Math.pow(frac, 0.85)));
  }

  const out: ScheduledRep[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.WINDOW_MS_PHASE1 + 200;
    const gap = nextT - times[i];
    const windowMs = Math.max(300, Math.min(_phaseWindow(times[i]), Math.round(gap * 0.6)));
    const side: Side = i % 2 === 0 ? 'left' : 'right';
    const hasDecoy = i % GAME.DECOY_EVERY_N === (GAME.DECOY_EVERY_N - 1);
    out.push({ timeMs: times[i], windowMs, side, hasDecoy });
  }
  return out;
}

function _buildRushSchedule(): ScheduledRush[] {
  const n = GAME.RUSH_DOUBLE_COUNT;
  const span = GAME.RUSH_END_MS - GAME.RUSH_START_MS;
  const out: ScheduledRush[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.RUSH_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(GAME.RUSH_WINDOW_FIRST + (GAME.RUSH_WINDOW_LAST - GAME.RUSH_WINDOW_FIRST) * frac);
    out.push({ timeMs: t, windowMs });
  }
  return out;
}

function _realTarget(bl: Baseline, side: Side): Vec2 {
  const sign = side === 'left' ? -1 : 1;
  return {
    x: _clampFrac(bl.hipMidNeutral.x + sign * bl.markOffsetX),
    y: _clampFrac(bl.hipMidNeutral.y + bl.squatDropY),
  };
}

function _decoyTarget(bl: Baseline, side: Side): Vec2 {
  const sign = side === 'left' ? -1 : 1;
  return {
    x: _clampFrac(bl.hipMidNeutral.x + sign * bl.markOffsetX),
    y: _clampFrac(bl.hipMidNeutral.y + bl.squatDropY * 0.5),
  };
}

function _shoulderLevel(roles: LandmarkRoles, bl: Baseline): boolean {
  const tilt = roles.leftShoulder.y - roles.rightShoulder.y;
  const tol = bl.shoulderW * GAME.SHOULDER_TILT_TOL_K;
  return Math.abs(tilt - bl.shoulderTiltBaseline) < tol;
}

export interface ActivityCallbacks {
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost:  (lost: boolean) => void;
  onComplete:  (rawData: RawGameData) => void;
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop:  () => void;
}

export interface ActivityEngine extends PausableActivity {
  startGame: (baseline: Baseline) => void;
  stop:      () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running   = false;
  let startTime = 0;
  let bl: Baseline | null = null;
  const clock = new PausableClock();
  const framingProbe = new FramingProbe();

  let mode: 'base' | 'rush' | 'idle' = 'base';
  let rushChecked = false;

  let baseSchedule: ScheduledRep[] = [];
  let baseIdx = 0;
  let activeRep: ActiveRep | null = null;

  let rushSchedule: ScheduledRush[] = [];
  let rushIdx = 0;
  let activeRush: ActiveRush | null = null;

  const hipEma = { x: 0, y: 0, primed: false };

  let fullDepthRepsCompleted = 0;
  let repsMissedOrShallow = 0;
  let decoysCorrectlyIgnored = 0;
  let decoysIncorrectlySlidTo = 0;
  let wheatSheavesCollected = 0;
  let rushDoubleRepsCompleted = 0;
  let earlyReps = 0;
  let lateReps = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let isPoseLost = false;

  function _resetState() {
    mode = 'base';
    rushChecked = false;

    baseSchedule = _buildBaseSchedule();
    baseIdx = 0;
    activeRep = null;

    rushSchedule = _buildRushSchedule();
    rushIdx = 0;
    activeRush = null;

    hipEma.x = 0; hipEma.y = 0; hipEma.primed = false;

    fullDepthRepsCompleted = 0;
    repsMissedOrShallow = 0;
    decoysCorrectlyIgnored = 0;
    decoysIncorrectlySlidTo = 0;
    wheatSheavesCollected = 0;
    rushDoubleRepsCompleted = 0;
    earlyReps = 0;
    lateReps = 0;

    cleanStreak = 0;
    longestCleanStreak = 0;
    segmentCount = 0;
    windowMissRun = 0;
    longestWindowMissRun = 0;

    isPoseLost = false;
  }

  function _breakStreak() {
    cleanStreak = 0;
    segmentCount = 0;
    windowMissRun++;
    if (windowMissRun > longestWindowMissRun) longestWindowMissRun = windowMissRun;
  }

  function _onCleanRep() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_FOR_SHEAF) {
      if (wheatSheavesCollected < GAME.MAX_SHEAVES) {
        wheatSheavesCollected++;
        sfxSheafCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _resolveRepClean(a: ActiveRep) {
    fullDepthRepsCompleted++;
    if (a.idx < 10) earlyReps++; else lateReps++;
    if (a.hasDecoy) decoysCorrectlyIgnored++;
    _onCleanRep();
    sfxRepScored();
    a.resolved = true;
  }

  function _resolveRepShallow(a: ActiveRep) {
    repsMissedOrShallow++;
    if (a.hasDecoy) {
      decoysIncorrectlySlidTo++;
      sfxDecoySlidTo();
    }
    _breakStreak();
    a.resolved = true;
  }

  function _resolveRepMiss(a: ActiveRep) {
    repsMissedOrShallow++;
    _breakStreak();
    a.resolved = true;
  }

  function _activateRep(idx: number, now: number) {
    if (!bl) return;
    const s = baseSchedule[idx];
    activeRep = {
      idx, side: s.side, hasDecoy: s.hasDecoy,
      realTarget: _realTarget(bl, s.side), decoyTarget: _decoyTarget(bl, s.side),
      startMs: now, deadlineMs: now + s.windowMs, resolved: false, shallowFlagged: false,
    };
    sfxMarkAppear();
  }

  // Advances the base-rep schedule and resolves whichever rep is active once
  // its window expires. The actual full-depth / shallow hit test runs once
  // per frame in _onFrame (it needs this frame's knee angles), and simply
  // flags the active rep as clean or shallow-flagged before this runs.
  function _processBase(now: number, elapsed: number) {
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeRep && !activeRep.resolved) _resolveRepMiss(activeRep);
      _activateRep(baseIdx, now);
      baseIdx++;
    }
    const a = activeRep;
    if (!a || a.resolved) return;

    if (now >= a.deadlineMs) {
      if (a.shallowFlagged) _resolveRepShallow(a);
      else _resolveRepMiss(a);
    }
  }

  function _resolveRushClean(u: ActiveRush) {
    rushDoubleRepsCompleted++;
    sfxRepScored();
    u.resolved = true;
  }

  function _resolveRushMiss(u: ActiveRush) {
    u.resolved = true;
  }

  function _activateRush(idx: number, now: number) {
    if (!bl) return;
    const s = rushSchedule[idx];
    activeRush = {
      idx, leftReal: _realTarget(bl, 'left'), rightReal: _realTarget(bl, 'right'),
      startMs: now, deadlineMs: now + s.windowMs, leftHit: false, rightHit: false, resolved: false,
    };
  }

  function _processRush(hipPos: Vec2, shoulderOk: boolean, leftFullDepth: boolean, rightFullDepth: boolean, now: number, elapsed: number) {
    if (!bl) return;
    while (rushIdx < rushSchedule.length && rushSchedule[rushIdx].timeMs <= elapsed) {
      if (activeRush && !activeRush.resolved) _resolveRushMiss(activeRush);
      _activateRush(rushIdx, now);
      rushIdx++;
    }
    const u = activeRush;
    if (!u || u.resolved) return;

    if (shoulderOk) {
      if (!u.leftHit && Math.abs(hipPos.x - u.leftReal.x) < bl.markRadius * GAME.HIT_K && leftFullDepth) u.leftHit = true;
      if (!u.rightHit && Math.abs(hipPos.x - u.rightReal.x) < bl.markRadius * GAME.HIT_K && rightFullDepth) u.rightHit = true;
    }
    if (u.leftHit && u.rightHit) {
      _resolveRushClean(u);
      return;
    }
    if (now >= u.deadlineMs) {
      _resolveRushMiss(u);
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, fullDepthRepsCompleted * GAME.PTS_REP));
    const bonusScore = wheatSheavesCollected * GAME.PTS_SHEAF + rushDoubleRepsCompleted * GAME.PTS_RUSH_DOUBLE;
    return {
      fullDepthRepsCompleted, repsMissedOrShallow, decoysCorrectlyIgnored, decoysIncorrectlySlidTo,
      wheatSheavesCollected, rushDoubleRepsCompleted,
      longestCleanStreak, consecutiveMissedSheafWindows: longestWindowMissRun,
      baseScore, bonusScore, earlyReps, lateReps,
    };
  }

  function _endGame() {
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('The grain is in. Low, driving, full depth, all the way through.', 'high');
    callbacks.onComplete(_getRawData());
  }

  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!running || !bl) return;

    framingProbe.sample(performance.now(), !!lm && lm.length > 0);
    if (clock.isPaused()) return;

    const now = clock.nowMs();
    const elapsed = now - startTime;

    if (elapsed >= GAME.DURATION_MS) { _endGame(); return; }

    if (!lm && !isPoseLost) { isPoseLost = true; callbacks.onPoseLost(true); }
    else if (lm && isPoseLost) { isPoseLost = false; callbacks.onPoseLost(false); }

    ctx.clearRect(0, 0, w, h);

    let hipPos: Vec2 = { x: hipEma.x, y: hipEma.y };
    let shoulderOk = true;
    let roles: LandmarkRoles | null = null;
    let leftAngle = 180;
    let rightAngle = 180;

    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      roles = _getRoles(lm);
      if (roles) {
        const raw = _midpt(roles.leftHip, roles.rightHip);
        if (!hipEma.primed) {
          hipEma.x = raw.x; hipEma.y = raw.y; hipEma.primed = true;
        } else {
          hipEma.x = GAME.EMA_HIP * raw.x + (1 - GAME.EMA_HIP) * hipEma.x;
          hipEma.y = GAME.EMA_HIP * raw.y + (1 - GAME.EMA_HIP) * hipEma.y;
        }
        hipPos = { x: hipEma.x, y: hipEma.y };
        shoulderOk = _shoulderLevel(roles, bl);
        leftAngle = _angleDeg(roles.leftHip, roles.leftKnee, roles.leftAnkle);
        rightAngle = _angleDeg(roles.rightHip, roles.rightKnee, roles.rightAnkle);
      }
    }

    const fullDropThreshold = bl.standingKneeAngle - GAME.DEPTH_FULL_DROP_DEG;
    const shallowDropThreshold = bl.standingKneeAngle - GAME.DEPTH_SHALLOW_DROP_DEG;
    const leftFullDepth = leftAngle < fullDropThreshold;
    const rightFullDepth = rightAngle < fullDropThreshold;
    const leftShallow = leftAngle < shallowDropThreshold && !leftFullDepth;
    const rightShallow = rightAngle < shallowDropThreshold && !rightFullDepth;

    // The Golden Harvest Rush — evaluated exactly once, unconditionally, at 0:20.
    if (!rushChecked && elapsed >= GAME.RUSH_START_MS) {
      rushChecked = true;
      if (activeRep && !activeRep.resolved) {
        if (activeRep.shallowFlagged) _resolveRepShallow(activeRep);
        else _resolveRepMiss(activeRep);
      }
      mode = 'rush';
      sfxRushStart();
      speak('The dhol drums roll. Both sides, together, full depth.', 'high');
    }

    if (mode === 'base' && roles) {
      const a = activeRep;
      if (a && !a.resolved) {
        const loadingFull = a.side === 'left' ? leftFullDepth : rightFullDepth;
        const loadingShallow = a.side === 'left' ? leftShallow : rightShallow;
        const laterally = Math.abs(hipPos.x - a.realTarget.x) < bl.markRadius * GAME.HIT_K;
        if (laterally && shoulderOk && loadingFull) {
          _resolveRepClean(a);
        } else if (laterally && loadingShallow) {
          a.shallowFlagged = true;
        }
      }
      _processBase(now, elapsed);
    } else if (mode === 'rush' && roles) {
      _processRush(hipPos, shoulderOk, leftFullDepth, rightFullDepth, now, elapsed);
      if (rushIdx >= rushSchedule.length && (!activeRush || activeRush.resolved)) {
        mode = 'idle';
      }
    }

    if (mode === 'base' && activeRep && !activeRep.resolved) {
      drawWheatMark(
        ctx, activeRep.realTarget, w, h, bl.markRadius,
        now - activeRep.startMs, activeRep.deadlineMs - activeRep.startMs, false,
      );
      if (activeRep.hasDecoy) {
        drawDecoyMark(ctx, activeRep.decoyTarget, w, h, bl.markRadius);
      }
    }
    if (mode === 'rush') {
      drawHarvestRushPulse(ctx, w, h, now);
      if (activeRush && !activeRush.resolved) {
        const windowMs = activeRush.deadlineMs - activeRush.startMs;
        const elapsedInWindow = now - activeRush.startMs;
        drawWheatMark(ctx, activeRush.leftReal, w, h, bl.markRadius, elapsedInWindow, windowMs, activeRush.leftHit);
        drawWheatMark(ctx, activeRush.rightReal, w, h, bl.markRadius, elapsedInWindow, windowMs, activeRush.rightHit);
      }
    }

    drawShoulderFaultLight(ctx, w * 0.5, h * 0.9, !!roles && !shoulderOk);
    drawWheatBundleTally(ctx, w, wheatSheavesCollected, GAME.MAX_SHEAVES);
    const label = mode === 'rush'
      ? `Golden Harvest Rush ${rushDoubleRepsCompleted}/${GAME.RUSH_DOUBLE_COUNT}`
      : `The Baisakhi Harvest · rep ${Math.min(fullDepthRepsCompleted + repsMissedOrShallow, GAME.REP_COUNT)}/${GAME.REP_COUNT}`;
    drawRepProgressLabel(ctx, w, h, label);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      repsText: `${fullDepthRepsCompleted}/${GAME.REP_COUNT}`,
      streakText: `${cleanStreak}`,
      sheavesText: `${wheatSheavesCollected}/${GAME.MAX_SHEAVES}`,
      rushActive: mode === 'rush',
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: fullDepthRepsCompleted,
      countTotal: GAME.REP_COUNT,
      streakLit: cleanStreak % GAME.STREAK_FOR_SHEAF,
      streakSize: GAME.STREAK_FOR_SHEAF,
      bonusCount: wheatSheavesCollected,
    });
  }

  const engine: ActivityEngine = {
    startGame(baseline: Baseline) {
      running = true;
      clock.start();
      framingProbe.reset();
      startTime = clock.nowMs();
      registerPausableActivity(engine);
      bl = baseline;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s', repsText: `0/${GAME.REP_COUNT}`, streakText: '0',
        sheavesText: `0/${GAME.MAX_SHEAVES}`, rushActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.REP_COUNT,
        streakLit: 0,
        streakSize: GAME.STREAK_FOR_SHEAF,
        bonusCount: 0,
      });

      speak('Slide low from side to side, full depth toward the glowing mark, shoulders still.', 'high');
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
