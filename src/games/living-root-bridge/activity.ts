// activity.ts — The Living Root Bridge: heel-walk step scheduler, heel-plant /
// toes-lifted detection, streak tracking, and rain-pearl collection.
//
// 30-second round. A hard counter of 24 clean-step opportunities is scheduled
// across three cadence phases (0-10s / 10-20s / 20-30s) — the interval numbers
// in the build spec §4.4 are pacing flavour only, not a formula to derive the
// count from (its own implementation note: 5.5+7+9 ≈ 21-22, close to but not
// exactly 24). Steps alternate feet (heel-walk gait), each requiring the
// scheduled foot's heel to stay near its calibrated rest height while its toes
// lift clear of it, held briefly — the same heel-plant/toe-lift read used by
// this platform's ankle-rocker engine, applied to one foot at a time here.
//
// This game has NO fast bonus / rush mechanic by explicit design (build spec
// ground rule 3) — a standing/walking balance assessment must never be
// time-pressured. Difficulty is the avoid-marks plus the cosmetic building
// rain/mist overlay drawn in ui.ts, never time pressure.
//
// The wet-root decoy is scheduled as its own independent event in the gaps
// between real steps (build spec §4.2's "sometimes appears alongside" is
// implemented as a nearby-in-time event, the same technique ghat-akhada uses
// for its shallow decoy print). Because this is an in-place heel-walk (the
// camera cannot track real forward translation across a room), "stepping on"
// the wet root is read as either foot's ankle drifting away from its
// calibrated rest position — an incidental weight-shift fault — rather than a
// literal screen-position hit test.

import {
  drawSkeleton, drawFootprintMark, drawWetRootDecoy, drawGourdHUD,
  drawStepProgressLabel, drawRainMist,
} from './ui';
import {
  sfxMarkAppear, sfxCleanStep, sfxStumble, sfxWetRootStepped, sfxPearlCollected,
  playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  LandmarkRoles, Vec2,
} from './types';

const GAME = {
  DURATION_MS: 30000,
  PHASE_BOUNDARIES_MS: [0, 10000, 20000, 30000],
  PHASE_STEP_COUNTS: [6, 8, 10],       // sums to the hard-capped 24 (build spec §4.4)
  STREAK_WINDOW: 5,
  MAX_PEARLS: 4,                       // practically reachable — see build prompt §4.3
  DECOY_STRIDE: 4,                     // roughly one wet-root mark per four real ones
  PTS_REAL: 5,
  PTS_PEARL: 5,
  HOLD_MS: 450,                        // "held briefly" — build spec §4.2
  TOE_LIFT_THRESH: 0.028,
  HEEL_STAY_TOL: 0.02,
  EMA_LIFT: 0.35,
  SUPPORT_SHIFT_TOL_K: 0.20,           // fraction of shoulderW — decoy weight-shift tolerance
  VIS_MIN: 0.4,
  WINDOW_MS_MIN: 550,
  WINDOW_MS_MAX: 1900,
  DECOY_WINDOW_MS: 900,
};

interface ScheduledStep { timeMs: number; windowMs: number; side: 'RIGHT' | 'LEFT'; }
interface ScheduledDecoy { timeMs: number; windowMs: number; }

interface ActiveStep {
  idx: number;
  side: 'RIGHT' | 'LEFT';
  markPos: Vec2;
  startMs: number;
  deadlineMs: number;
  holding: boolean;
  holdStartMs: number;
  resolved: boolean;
}

interface ActiveDecoy {
  pos: Vec2;
  deadlineMs: number;
  resolved: boolean;
}

function _dist2d(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26];
  const la = lm[27], ra = lm[28], lHeel = lm[29], rHeel = lm[30];
  const lToe = lm[31], rToe = lm[32], ls = lm[11], rs = lm[12];
  if (![lh, rh, lk, rk, la, ra, lHeel, rHeel, lToe, rToe, ls, rs].every(vis)) return null;
  return {
    leftHip: lh, rightHip: rh, leftKnee: lk, rightKnee: rk,
    leftAnkle: la, rightAnkle: ra, leftHeel: lHeel, rightHeel: rHeel,
    leftFootIndex: lToe, rightFootIndex: rToe, leftShoulder: ls, rightShoulder: rs,
  };
}

function _buildRealSchedule(): ScheduledStep[] {
  const times: number[] = [];
  const sides: ('RIGHT' | 'LEFT')[] = [];
  const boundaries = GAME.PHASE_BOUNDARIES_MS;
  const counts = GAME.PHASE_STEP_COUNTS;
  let globalIdx = 0;

  for (let p = 0; p < counts.length; p++) {
    const n = counts[p];
    const start = boundaries[p] + 400;
    const end = boundaries[p + 1] - 200;
    const span = Math.max(0, end - start);
    for (let i = 0; i < n; i++) {
      const frac = n > 0 ? i / n : 0;
      times.push(Math.round(start + span * frac));
      sides.push(globalIdx % 2 === 0 ? 'RIGHT' : 'LEFT');
      globalIdx++;
    }
  }

  const out: ScheduledStep[] = [];
  for (let i = 0; i < times.length; i++) {
    const nextT = i + 1 < times.length ? times[i + 1] : times[i] + 1300;
    const gap = nextT - times[i];
    const windowMs = Math.max(GAME.WINDOW_MS_MIN, Math.min(GAME.WINDOW_MS_MAX, Math.round(gap * 0.65)));
    out.push({ timeMs: times[i], windowMs, side: sides[i] });
  }
  return out;
}

function _buildDecoySchedule(real: ScheduledStep[]): ScheduledDecoy[] {
  const out: ScheduledDecoy[] = [];
  for (let i = 0; i < real.length - 1; i++) {
    if (i % GAME.DECOY_STRIDE === GAME.DECOY_STRIDE - 1) {
      const a = real[i].timeMs + real[i].windowMs + 80;
      const b = real[i + 1].timeMs - 80;
      if (b > a + 150) {
        const t = Math.round((a + b) / 2);
        out.push({ timeMs: t, windowMs: Math.min(GAME.DECOY_WINDOW_MS, b - t) });
      }
    }
  }
  return out;
}

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (rawData: RawGameData) => void;
}

export interface ActivityEngine {
  startGame: (calData: CalibrationData) => void;
  stop: () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running = false;
  let startTime = 0;
  let cal: CalibrationData | null = null;

  let leftToeLiftEma: number | null = null;
  let rightToeLiftEma: number | null = null;

  let realSchedule: ScheduledStep[] = [];
  let realIdx = 0;
  let activeStep: ActiveStep | null = null;

  let decoySchedule: ScheduledDecoy[] = [];
  let decoyIdx = 0;
  let activeDecoy: ActiveDecoy | null = null;

  let cleanStepsCompleted = 0;
  let flatFootedStumbles = 0;
  let wetRootMarksAvoided = 0;
  let wetRootMarksSteppedOn = 0;
  let rainPearlsCollected = 0;
  let earlySteps = 0;
  let lateSteps = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let isPoseLost = false;

  function _resetState() {
    leftToeLiftEma = null;
    rightToeLiftEma = null;

    realSchedule = _buildRealSchedule();
    decoySchedule = _buildDecoySchedule(realSchedule);
    realIdx = 0; activeStep = null;
    decoyIdx = 0; activeDecoy = null;

    cleanStepsCompleted = 0; flatFootedStumbles = 0;
    wetRootMarksAvoided = 0; wetRootMarksSteppedOn = 0;
    rainPearlsCollected = 0;
    earlySteps = 0; lateSteps = 0;

    cleanStreak = 0; longestCleanStreak = 0;
    segmentCount = 0; windowMissRun = 0; longestWindowMissRun = 0;

    isPoseLost = false;
  }

  function _breakStreak() {
    cleanStreak = 0;
    segmentCount = 0;
    windowMissRun++;
    if (windowMissRun > longestWindowMissRun) longestWindowMissRun = windowMissRun;
  }

  function _onCleanStep() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (rainPearlsCollected < GAME.MAX_PEARLS) {
        rainPearlsCollected++;
        sfxPearlCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _markOriginForSide(side: 'RIGHT' | 'LEFT'): Vec2 {
    const bl = cal!;
    const offset = bl.shoulderW * 0.6;
    return {
      x: Math.max(0.05, Math.min(0.95, bl.markOriginX + (side === 'RIGHT' ? offset : -offset))),
      y: Math.max(0.10, Math.min(0.9, bl.floorY - bl.legLength * 0.08)),
    };
  }

  function _activateStep(idx: number, now: number) {
    if (!cal) return;
    const s = realSchedule[idx];
    activeStep = {
      idx, side: s.side, markPos: _markOriginForSide(s.side),
      startMs: now, deadlineMs: now + s.windowMs,
      holding: false, holdStartMs: 0, resolved: false,
    };
    sfxMarkAppear();
  }

  function _footLift(roles: LandmarkRoles, side: 'RIGHT' | 'LEFT'): { lifted: boolean; heelsDown: boolean } {
    const bl = cal!;
    const toeY = side === 'RIGHT' ? roles.rightFootIndex.y : roles.leftFootIndex.y;
    const heelY = side === 'RIGHT' ? roles.rightHeel.y : roles.leftHeel.y;
    const toeRestY = side === 'RIGHT' ? bl.rightToeRestY : bl.leftToeRestY;
    const heelRestY = side === 'RIGHT' ? bl.rightHeelRestY : bl.leftHeelRestY;

    const liftRaw = toeRestY - toeY;
    const ema = side === 'RIGHT'
      ? (rightToeLiftEma = rightToeLiftEma === null ? liftRaw : GAME.EMA_LIFT * liftRaw + (1 - GAME.EMA_LIFT) * rightToeLiftEma)
      : (leftToeLiftEma = leftToeLiftEma === null ? liftRaw : GAME.EMA_LIFT * liftRaw + (1 - GAME.EMA_LIFT) * leftToeLiftEma);

    const heelsDown = Math.abs(heelY - heelRestY) < GAME.HEEL_STAY_TOL;
    return { lifted: ema > GAME.TOE_LIFT_THRESH, heelsDown };
  }

  function _resolveStepClean(a: ActiveStep) {
    cleanStepsCompleted++;
    if (a.idx < 12) earlySteps++; else lateSteps++;
    _onCleanStep();
    sfxCleanStep();
    a.resolved = true;
  }

  function _resolveStepStumble(a: ActiveStep) {
    flatFootedStumbles++;
    _breakStreak();
    sfxStumble();
    a.resolved = true;
  }

  function _processReal(roles: LandmarkRoles, now: number, elapsed: number) {
    while (realIdx < realSchedule.length && realSchedule[realIdx].timeMs <= elapsed) {
      if (activeStep && !activeStep.resolved) _resolveStepStumble(activeStep);
      _activateStep(realIdx, now);
      realIdx++;
    }
    const a = activeStep;
    if (!a || a.resolved) return;

    const { lifted, heelsDown } = _footLift(roles, a.side);
    const inHold = lifted && heelsDown;

    if (inHold) {
      if (!a.holding) { a.holding = true; a.holdStartMs = now; }
      if (now - a.holdStartMs >= GAME.HOLD_MS) {
        _resolveStepClean(a);
        return;
      }
    } else {
      a.holding = false;
    }

    if (now >= a.deadlineMs) {
      _resolveStepStumble(a);
    }
  }

  function _activateDecoy(idx: number, now: number) {
    if (!cal) return;
    const s = decoySchedule[idx];
    const bl = cal;
    const pos: Vec2 = {
      x: Math.max(0.05, Math.min(0.95, bl.markOriginX + (realSchedule[Math.min(realIdx, realSchedule.length - 1)]?.side === 'RIGHT' ? -bl.shoulderW * 0.5 : bl.shoulderW * 0.5))),
      y: Math.max(0.10, Math.min(0.9, bl.floorY - bl.legLength * 0.05)),
    };
    activeDecoy = { pos, deadlineMs: now + s.windowMs, resolved: false };
  }

  function _checkSupportShift(roles: LandmarkRoles): boolean {
    const bl = cal!;
    const tol = bl.shoulderW * GAME.SUPPORT_SHIFT_TOL_K;
    const lShift = _dist2d(roles.leftAnkle, bl.leftAnkleRest);
    const rShift = _dist2d(roles.rightAnkle, bl.rightAnkleRest);
    return lShift > tol || rShift > tol;
  }

  function _processDecoy(roles: LandmarkRoles, now: number, elapsed: number) {
    while (decoyIdx < decoySchedule.length && decoySchedule[decoyIdx].timeMs <= elapsed) {
      if (activeDecoy && !activeDecoy.resolved) { wetRootMarksAvoided++; activeDecoy.resolved = true; }
      _activateDecoy(decoyIdx, now);
      decoyIdx++;
    }
    const d = activeDecoy;
    if (!d || d.resolved) return;

    if (_checkSupportShift(roles)) {
      wetRootMarksSteppedOn++;
      sfxWetRootStepped();
      _breakStreak();
      d.resolved = true;
      return;
    }
    if (now >= d.deadlineMs) {
      wetRootMarksAvoided++;
      d.resolved = true;
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanStepsCompleted * GAME.PTS_REAL));
    const bonusScore = rainPearlsCollected * GAME.PTS_PEARL;
    return {
      cleanStepsCompleted, flatFootedStumbles, wetRootMarksAvoided, wetRootMarksSteppedOn,
      rainPearlsCollected, longestCleanStreak, consecutiveMissedPearlWindows: longestWindowMissRun,
      baseScore, bonusScore, earlySteps, lateSteps,
    };
  }

  function _endGame() {
    running = false;
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('Steady crossing. Heel down, toes up, every time.', 'high');
    callbacks.onComplete(_getRawData());
  }

  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!running || !cal) return;

    const now = performance.now();
    const elapsed = now - startTime;

    if (elapsed >= GAME.DURATION_MS) { _endGame(); return; }

    if (!lm && !isPoseLost) { isPoseLost = true; callbacks.onPoseLost(true); }
    else if (lm && isPoseLost) { isPoseLost = false; callbacks.onPoseLost(false); }

    ctx.clearRect(0, 0, w, h);

    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      const roles = _getRoles(lm);
      if (roles) {
        _processReal(roles, now, elapsed);
        _processDecoy(roles, now, elapsed);
      }
    }

    if (activeStep && !activeStep.resolved) {
      const holdFrac = activeStep.holding ? Math.min(1, (now - activeStep.holdStartMs) / GAME.HOLD_MS) : 0;
      drawFootprintMark(ctx, activeStep.markPos, w, h, cal.markRadius, activeStep.side, holdFrac);
    }
    if (activeDecoy && !activeDecoy.resolved) {
      drawWetRootDecoy(ctx, activeDecoy.pos, w, h, cal.markRadius);
    }

    drawRainMist(ctx, w, h, elapsed / GAME.DURATION_MS, now);
    drawGourdHUD(ctx, w, rainPearlsCollected, GAME.MAX_PEARLS);
    drawStepProgressLabel(ctx, w, h, `Step ${Math.min(cleanStepsCompleted + flatFootedStumbles + 1, 24)}/24`);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      stepsText: `${cleanStepsCompleted}/24`,
      streakText: `${cleanStreak}`,
      pearlsText: `${rainPearlsCollected}/${GAME.MAX_PEARLS}`,
    });
  }

  return {
    startGame(calData: CalibrationData) {
      running = true;
      startTime = performance.now();
      cal = calData;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s', stepsText: '0/24', streakText: '0', pearlsText: `0/${GAME.MAX_PEARLS}`,
      });

      speak('The bridge is waiting. Heel down, toes lifted, every step.', 'high');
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
