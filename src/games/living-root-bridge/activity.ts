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
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';

const GAME = {
  DURATION_MS: 30000,
  PHASE_BOUNDARIES_MS: [0, 10000, 20000, 30000],
  // Even split (was [6, 8, 10]) — with the WINDOW_SLACK_MIN floor below, every
  // gap this produces is >=1175ms, comfortably clearing the HOLD_MS + slack
  // floor. Still sums to the hard-capped 24 (build spec §4.4).
  PHASE_STEP_COUNTS: [8, 8, 8],
  STREAK_WINDOW: 5,
  MAX_PEARLS: 4,                       // practically reachable — see build prompt §4.3
  // With STREAK_WINDOW=5, a stride of 6 (was 4) leaves at least one clean run
  // of 5 consecutive real steps reachable between decoys in every stretch —
  // a stride of 4 could land a decoy inside every 5-step pearl window.
  DECOY_STRIDE: 6,
  PTS_REAL: 5,
  PTS_PEARL: 5,
  HOLD_MS: 450,                        // "held briefly" — build spec §4.2
  // A dropped or noisy frame must not discard the hold the player has already
  // earned. Hold time accumulates (see ActiveStep.holdAccumMs) and only decays
  // after a lapse longer than this.
  HOLD_LAPSE_GRACE_MS: 150,
  // Toe-lift / heel-stay gates, scaled to the player's own on-screen foot
  // length (cal.footLen) rather than an absolute fraction of frame height —
  // otherwise the gates mean something different depending on how far back
  // the player stands. A normal standing toe raise clears roughly a third to
  // half of the foot's own length; do not tune further without a real capture.
  TOE_LIFT_K: 0.35,
  HEEL_STAY_K: 0.45,
  EMA_LIFT: 0.35,
  // Fraction of shoulderW the non-stepping foot's ankle may drift sideways
  // before the wet-root decoy counts as stepped-on. Raised from 0.20 because
  // the vertical ankle travel produced by the toe raise itself (the movement
  // being tested) is not a weight-shift fault — see _checkSupportShift.
  SUPPORT_SHIFT_TOL_K: 0.35,
  SUPPORT_SHIFT_DWELL_MS: 200,         // shift must persist this long before it counts — one noisy frame can't fault the player
  // Slow re-baseline of the resting toe/heel/ankle position, updated only
  // between steps. Absorbs postural drift over the 30s round; too slow for a
  // single toe lift or decoy shift to move it.
  REST_BASELINE_EMA: 0.03,
  VIS_MIN: 0.4,
  // pose_landmarker_lite under-reports foot confidence at the standing
  // distance this activity requires; the heel/foot-index landmarks get their
  // own, lower visibility floor rather than the general one.
  FOOT_VIS_MIN: 0.25,
  WINDOW_MS_MAX: 1900,
  // Every scheduled step's window must clear HOLD_MS with this much slack —
  // a window with less than a full hold's worth of margin means one noisy
  // frame fails the step. See _buildRealSchedule.
  WINDOW_SLACK_MIN: 450,
  DECOY_WINDOW_MS: 900,
};

// Exported so scoring.ts can derive BONUS_CEILING from the engine's actual
// reachable pearl count instead of restating it — see build fix §6.
export const MAX_PEARLS = GAME.MAX_PEARLS;
export const PTS_PEARL = GAME.PTS_PEARL;

interface ScheduledStep { timeMs: number; windowMs: number; side: 'RIGHT' | 'LEFT'; }
interface ScheduledDecoy { timeMs: number; windowMs: number; }

interface ActiveStep {
  idx: number;
  side: 'RIGHT' | 'LEFT';
  markPos: Vec2;
  startMs: number;
  deadlineMs: number;
  holdAccumMs: number;
  lastInHoldMs: number;    // timestamp of the last frame with inHold true; 0 = no run in progress
  lastSeenMs: number;      // timestamp of the last frame with sighted landmarks
  resolved: boolean;
}

interface ActiveDecoy {
  pos: Vec2;
  deadlineMs: number;
  lastSeenMs: number;
  shiftStartMs: number;    // timestamp the current support-shift dwell started; 0 = not shifted
  resolved: boolean;
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const visFoot = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.FOOT_VIS_MIN;
  const la = lm[27], ra = lm[28], lHeel = lm[29], rHeel = lm[30];
  const lToe = lm[31], rToe = lm[32];
  // Only the landmarks the engine actually reads at runtime: ankles for the
  // decoy's support-shift check, heel/foot-index for the toe-lift check.
  // Hips, knees and shoulders are not gated on — see the LandmarkRoles
  // comment in types.ts.
  if (!vis(la) || !vis(ra)) return null;
  if (![lHeel, rHeel, lToe, rToe].every(visFoot)) return null;
  return {
    leftAnkle: la, rightAnkle: ra, leftHeel: lHeel, rightHeel: rHeel,
    leftFootIndex: lToe, rightFootIndex: rToe,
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
    const windowMs = Math.max(GAME.HOLD_MS + GAME.WINDOW_SLACK_MIN, Math.min(GAME.WINDOW_MS_MAX, Math.round(gap * 0.65)));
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
  let cal: CalibrationData | null = null;

  let leftToeLiftEma: number | null = null;
  let rightToeLiftEma: number | null = null;

  // Slow-rebaselined resting positions (defect §5) — primed from cal on the
  // first sighted frame, then drift with the player's posture between steps.
  let leftToeRestLive = 0;
  let rightToeRestLive = 0;
  let leftHeelRestLive = 0;
  let rightHeelRestLive = 0;
  let leftAnkleRestLive: Vec2 = { x: 0, y: 0 };
  let rightAnkleRestLive: Vec2 = { x: 0, y: 0 };
  let restLivePrimed = false;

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

    restLivePrimed = false;
    leftToeRestLive = rightToeRestLive = leftHeelRestLive = rightHeelRestLive = 0;
    leftAnkleRestLive = { x: 0, y: 0 };
    rightAnkleRestLive = { x: 0, y: 0 };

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

  function _primeRestBaseline() {
    if (!cal) return;
    leftToeRestLive = cal.leftToeRestY;
    rightToeRestLive = cal.rightToeRestY;
    leftHeelRestLive = cal.leftHeelRestY;
    rightHeelRestLive = cal.rightHeelRestY;
    leftAnkleRestLive = { ...cal.leftAnkleRest };
    rightAnkleRestLive = { ...cal.rightAnkleRest };
    restLivePrimed = true;
  }

  function _updateRestBaseline(roles: LandmarkRoles) {
    const k = GAME.REST_BASELINE_EMA;
    leftToeRestLive = k * roles.leftFootIndex.y + (1 - k) * leftToeRestLive;
    rightToeRestLive = k * roles.rightFootIndex.y + (1 - k) * rightToeRestLive;
    leftHeelRestLive = k * roles.leftHeel.y + (1 - k) * leftHeelRestLive;
    rightHeelRestLive = k * roles.rightHeel.y + (1 - k) * rightHeelRestLive;
    leftAnkleRestLive = {
      x: k * roles.leftAnkle.x + (1 - k) * leftAnkleRestLive.x,
      y: k * roles.leftAnkle.y + (1 - k) * leftAnkleRestLive.y,
    };
    rightAnkleRestLive = {
      x: k * roles.rightAnkle.x + (1 - k) * rightAnkleRestLive.x,
      y: k * roles.rightAnkle.y + (1 - k) * rightAnkleRestLive.y,
    };
  }

  function _activateStep(idx: number, now: number) {
    if (!cal) return;
    const s = realSchedule[idx];
    activeStep = {
      idx, side: s.side, markPos: _markOriginForSide(s.side),
      startMs: now, deadlineMs: now + s.windowMs,
      holdAccumMs: 0, lastInHoldMs: 0, lastSeenMs: now, resolved: false,
    };
    sfxMarkAppear();
  }

  function _footLift(roles: LandmarkRoles, side: 'RIGHT' | 'LEFT'): { lifted: boolean; heelsDown: boolean } {
    const bl = cal!;
    const toeY = side === 'RIGHT' ? roles.rightFootIndex.y : roles.leftFootIndex.y;
    const heelY = side === 'RIGHT' ? roles.rightHeel.y : roles.leftHeel.y;
    const toeRestY = side === 'RIGHT' ? rightToeRestLive : leftToeRestLive;
    const heelRestY = side === 'RIGHT' ? rightHeelRestLive : leftHeelRestLive;

    const liftRaw = toeRestY - toeY;
    const ema = side === 'RIGHT'
      ? (rightToeLiftEma = rightToeLiftEma === null ? liftRaw : GAME.EMA_LIFT * liftRaw + (1 - GAME.EMA_LIFT) * rightToeLiftEma)
      : (leftToeLiftEma = leftToeLiftEma === null ? liftRaw : GAME.EMA_LIFT * liftRaw + (1 - GAME.EMA_LIFT) * leftToeLiftEma);

    const heelsDown = Math.abs(heelY - heelRestY) < bl.footLen * GAME.HEEL_STAY_K;
    return { lifted: ema > bl.footLen * GAME.TOE_LIFT_K, heelsDown };
  }

  function _resolveStepClean(a: ActiveStep) {
    cleanStepsCompleted++;
    if (a.idx < realSchedule.length / 2) earlySteps++; else lateSteps++;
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

  function _processReal(roles: LandmarkRoles | null, now: number, elapsed: number) {
    // Scheduling and deadline expiry must run on every frame — a frame the
    // camera could not read is not a step the player failed. A sustained
    // blind stretch can still cross a later step's scheduled activation time
    // (real time keeps moving so the round can progress once vision
    // returns); when that happens with no vision THIS frame, the abandoned
    // step is retired neutrally rather than stumbled — the camera couldn't
    // see it fail.
    while (realIdx < realSchedule.length && realSchedule[realIdx].timeMs <= elapsed) {
      if (activeStep && !activeStep.resolved) {
        if (roles) _resolveStepStumble(activeStep);
        else activeStep.resolved = true;
      }
      _activateStep(realIdx, now);
      realIdx++;
    }
    const a = activeStep;
    if (!a || a.resolved) return;

    if (!roles) {
      // A blind frame must not restart or fail the hold: push the deadline
      // out by exactly the blind interval, and freeze the hold-lapse clock
      // the same way so an in-progress hold isn't silently decayed.
      const dt = Math.max(0, now - a.lastSeenMs);
      a.deadlineMs += dt;
      if (a.lastInHoldMs > 0 && now - a.lastInHoldMs <= GAME.HOLD_LAPSE_GRACE_MS) a.lastInHoldMs += dt;
      a.lastSeenMs = now;
      return;
    }
    a.lastSeenMs = now;

    const { lifted, heelsDown } = _footLift(roles, a.side);
    const inHold = lifted && heelsDown;

    if (inHold) {
      // Accumulate hold time rather than requiring an unbroken run — a lapse
      // under HOLD_LAPSE_GRACE_MS keeps the progress already earned; a longer
      // one starts the hold over.
      const gap = a.lastInHoldMs > 0 ? now - a.lastInHoldMs : 0;
      a.holdAccumMs = gap > GAME.HOLD_LAPSE_GRACE_MS ? 0 : a.holdAccumMs + gap;
      a.lastInHoldMs = now;
      if (a.holdAccumMs >= GAME.HOLD_MS) {
        _resolveStepClean(a);
        return;
      }
    } else if (a.lastInHoldMs > 0 && now - a.lastInHoldMs > GAME.HOLD_LAPSE_GRACE_MS) {
      a.holdAccumMs = 0;
      a.lastInHoldMs = 0;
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
    activeDecoy = { pos, deadlineMs: now + s.windowMs, lastSeenMs: now, shiftStartMs: 0, resolved: false };
  }

  function _checkSupportShift(roles: LandmarkRoles, now: number, d: ActiveDecoy): boolean {
    const bl = cal!;
    const tol = bl.shoulderW * GAME.SUPPORT_SHIFT_TOL_K;
    // A wet-root fault is a sideways weight transfer onto the other foot, not
    // the vertical ankle travel that the toe raise itself produces. Compare
    // the horizontal axis only, and only on the foot that is NOT stepping —
    // when no real step is active, fall back to whichever ankle has drifted
    // more, since neither foot is "the stepping foot" in that case.
    const activeSide = activeStep && !activeStep.resolved ? activeStep.side : null;
    const supportSide: 'LEFT' | 'RIGHT' | null = activeSide === 'RIGHT' ? 'LEFT' : activeSide === 'LEFT' ? 'RIGHT' : null;

    const leftShiftX = Math.abs(roles.leftAnkle.x - leftAnkleRestLive.x);
    const rightShiftX = Math.abs(roles.rightAnkle.x - rightAnkleRestLive.x);
    const shiftX = supportSide === 'LEFT' ? leftShiftX : supportSide === 'RIGHT' ? rightShiftX : Math.max(leftShiftX, rightShiftX);

    if (shiftX <= tol) { d.shiftStartMs = 0; return false; }
    if (d.shiftStartMs === 0) d.shiftStartMs = now;
    return now - d.shiftStartMs >= GAME.SUPPORT_SHIFT_DWELL_MS;
  }

  function _processDecoy(roles: LandmarkRoles | null, now: number, elapsed: number) {
    while (decoyIdx < decoySchedule.length && decoySchedule[decoyIdx].timeMs <= elapsed) {
      if (activeDecoy && !activeDecoy.resolved) { wetRootMarksAvoided++; activeDecoy.resolved = true; }
      _activateDecoy(decoyIdx, now);
      decoyIdx++;
    }
    const d = activeDecoy;
    if (!d || d.resolved) return;

    if (!roles) {
      const dt = Math.max(0, now - d.lastSeenMs);
      d.deadlineMs += dt;
      d.lastSeenMs = now;
      return;
    }
    d.lastSeenMs = now;

    if (_checkSupportShift(roles, now, d)) {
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
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('Steady crossing. Heel down, toes up, every time.', 'high');
    callbacks.onComplete(_getRawData());
  }

  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!running || !cal) return;

    framingProbe.sample(performance.now(), !!lm && lm.length > 0);
    if (clock.isPaused()) return;

    const now = clock.nowMs();
    const elapsed = now - startTime;

    if (elapsed >= GAME.DURATION_MS) { _endGame(); return; }

    if (!lm && !isPoseLost) { isPoseLost = true; callbacks.onPoseLost(true); }
    else if (lm && isPoseLost) { isPoseLost = false; callbacks.onPoseLost(false); }

    ctx.clearRect(0, 0, w, h);

    if (lm) drawSkeleton(lm, ctx, w, h);
    const roles = lm ? _getRoles(lm) : null;

    if (roles) {
      // Rebaseline only between steps, so a toe lift or decoy shift in
      // progress can never drag its own resting reference.
      if (!restLivePrimed) _primeRestBaseline();
      if (!activeStep || activeStep.resolved) _updateRestBaseline(roles);
    }

    // Scheduling and deadline expiry must run on every frame — a frame the
    // camera could not read is not a step the player failed.
    _processReal(roles, now, elapsed);
    _processDecoy(roles, now, elapsed);

    if (activeStep && !activeStep.resolved) {
      const holdFrac = Math.min(1, activeStep.holdAccumMs / GAME.HOLD_MS);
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
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: cleanStepsCompleted,
      countTotal: 24,
      streakLit: cleanStreak % GAME.STREAK_WINDOW,
      streakSize: GAME.STREAK_WINDOW,
      bonusCount: rainPearlsCollected,
    });
  }

  const engine: ActivityEngine = {
    startGame(calData: CalibrationData) {
      running = true;
      clock.start();
      framingProbe.reset();
      startTime = clock.nowMs();
      registerPausableActivity(engine);
      cal = calData;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s', stepsText: '0/24', streakText: '0', pearlsText: `0/${GAME.MAX_PEARLS}`,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: 24,
        streakLit: 0,
        streakSize: GAME.STREAK_WINDOW,
        bonusCount: 0,
      });

      speak('The bridge is waiting. Heel down, toes lifted, every step.', 'high');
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
