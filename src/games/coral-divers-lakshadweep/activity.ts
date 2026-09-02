// activity.ts — The Coral Divers of Lakshadweep: lift scheduler, top-ankle
// elevation detection with a controlled-lowering-speed gate, streak tracking,
// and the unconditional Reef Call.
//
// 30-second round. A hard counter of 12 base-layer lifts is scheduled across
// [0, ~18s) — the cadence numbers in the build spec §4.5 (3.3s, then 2.8s,
// then 2.3s) are pacing flavour only, not a formula to derive the count from
// (same class of gap already handled throughout this program — see
// kandi-bearers-kedarnath/activity.ts for precedent).
//
// A lift is a two-phase rep: UP (top ankle rises to meet the glowing target
// mark) then DOWN (a controlled lower back toward rest), both resolved within
// one scheduled window. Unlike a stillness gate, the DOWN phase here is
// gated on SPEED — the per-frame descent rate of the top ankle is checked
// every frame, and any single frame that drops faster than
// cal.maxLowerRate immediately faults the rep as an uncontrolled drop,
// matching build spec §4.2's "gate on the lowering phase's speed, not just
// whether the peak height was reached."
//
// At exactly 0:20 the Reef Call begins UNCONDITIONALLY (build spec §4.4,
// same unconditional-trigger pattern as kandi-bearers-kedarnath's Final
// Ascent) — 6 rapid lifts over 8 seconds, same UP/DOWN + lowering-speed gate
// as the base layer ("still-controlled" per §4.4). Reef Call lifts don't feed
// the streak (only base-layer lifts do), matching the Final Ascent precedent.

import {
  drawSkeleton, drawLiftTargetMark, drawLoweringSpeedIndicator,
  drawCoralTally, drawReefCallTrail, drawLiftProgressLabel,
} from './ui';
import {
  sfxMarkAppear, sfxLiftScored, sfxQuickDropFault, sfxFragmentCollected,
  sfxReefCallStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  LandmarkRoles, Vec2, BodySide,
} from './types';

const GAME = {
  DURATION_MS:          30000,
  REEF_CALL_START_MS:   20000,
  REEF_CALL_END_MS:     28000,
  BASE_LIFT_COUNT:          12,
  STREAK_WINDOW:             5,
  MAX_FRAGMENTS:             2,
  REEF_CALL_COUNT:           6,
  PTS_LIFT:                 10,
  PTS_FRAGMENT:               5,
  PTS_REEF_CALL:             10,
  VIS_MIN:                 0.4,
  WINDOW_MS_FIRST:         2400,
  WINDOW_MS_LAST:          1600,
  RC_WINDOW_MS_FIRST:      1500,
  RC_WINDOW_MS_LAST:       1200,
  EMA_ANKLE:               0.4,
};

interface ScheduledLift { timeMs: number; windowMs: number; }
interface ActiveLift {
  idx: number;
  startMs: number;
  deadlineMs: number;
  phase: 'UP' | 'DOWN';
  resolved: boolean;
  isReefCall: boolean;
  lastY: number;
  lastT: number;
}

function _buildBaseSchedule(): ScheduledLift[] {
  const n = GAME.BASE_LIFT_COUNT;
  const start = 500;
  // Last lift resolves well before the 0:20 checkpoint, leaving room for the
  // Reef Call's own lead-in.
  const end = GAME.REEF_CALL_START_MS - 2000;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * frac));
  }

  const out: ScheduledLift[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.WINDOW_MS_FIRST + 300;
    const gap = nextT - times[i];
    const windowMs = Math.max(GAME.WINDOW_MS_LAST, Math.min(GAME.WINDOW_MS_FIRST, Math.round(gap * 0.9)));
    out.push({ timeMs: times[i], windowMs });
  }
  return out;
}

function _buildReefCallSchedule(): ScheduledLift[] {
  const n = GAME.REEF_CALL_COUNT;
  const span = GAME.REEF_CALL_END_MS - GAME.REEF_CALL_START_MS;
  const out: ScheduledLift[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.REEF_CALL_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(GAME.RC_WINDOW_MS_FIRST + (GAME.RC_WINDOW_MS_LAST - GAME.RC_WINDOW_MS_FIRST) * frac);
    out.push({ timeMs: t, windowMs });
  }
  return out;
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  if (![lh, rh, lk, rk, la, ra].every(vis)) return null;
  return { leftHip: lh, rightHip: rh, leftKnee: lk, rightKnee: rk, leftAnkle: la, rightAnkle: ra };
}

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop:  () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost:  (lost: boolean) => void;
  onComplete:  (rawData: RawGameData) => void;
}

export interface ActivityEngine {
  startGame: (calData: CalibrationData, sideTested: BodySide) => void;
  stop:      () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running   = false;
  let startTime = 0;
  let cal: CalibrationData | null = null;
  let sideTested: BodySide = 'left';

  const topAnkleEma = { x: 0, y: 0, primed: false };

  let baseSchedule: ScheduledLift[] = [];
  let baseIdx = 0;
  let activeBase: ActiveLift | null = null;

  let reefSchedule: ScheduledLift[] = [];
  let reefIdx = 0;
  let activeReef: ActiveLift | null = null;
  let reefChecked = false;
  let mode: 'base' | 'reef' | 'idle' = 'base';
  let reefStartMs = 0;
  const REEF_TRAIL_MS = 8500;

  let cleanLiftsCompleted = 0;
  let liftsDroppedQuickly = 0;
  let coralFragmentsCollected = 0;
  let reefCallLiftsCompleted = 0;
  let earlyCleanLifts = 0;
  let lateCleanLifts = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let isPoseLost = false;

  function _resetState() {
    topAnkleEma.x = 0; topAnkleEma.y = 0; topAnkleEma.primed = false;

    baseSchedule = _buildBaseSchedule();
    reefSchedule = _buildReefCallSchedule();
    baseIdx = 0; activeBase = null;
    reefIdx = 0; activeReef = null;
    reefChecked = false;
    mode = 'base';
    reefStartMs = 0;

    cleanLiftsCompleted = 0; liftsDroppedQuickly = 0;
    coralFragmentsCollected = 0; reefCallLiftsCompleted = 0;
    earlyCleanLifts = 0; lateCleanLifts = 0;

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

  function _onCleanBaseLift() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (coralFragmentsCollected < GAME.MAX_FRAGMENTS) {
        coralFragmentsCollected++;
        sfxFragmentCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _topAnkle(roles: LandmarkRoles): NormalizedLandmark {
    return cal!.topIsLeftLandmark ? roles.leftAnkle : roles.rightAnkle;
  }

  function _activateBase(idx: number, now: number) {
    activeBase = {
      idx, startMs: now, deadlineMs: now + baseSchedule[idx].windowMs,
      phase: 'UP', resolved: false, isReefCall: false,
      lastY: topAnkleEma.y, lastT: now,
    };
    sfxMarkAppear();
  }

  function _resolveBaseHit(a: ActiveLift) {
    cleanLiftsCompleted++;
    if (a.idx < 6) earlyCleanLifts++; else lateCleanLifts++;
    _onCleanBaseLift();
    sfxLiftScored();
    a.resolved = true;
  }

  function _resolveBaseFault(a: ActiveLift) {
    liftsDroppedQuickly++;
    _breakStreak();
    a.resolved = true;
  }

  function _processRep(
    a: ActiveLift | null,
    ankleY: number,
    now: number,
    onHit: (a: ActiveLift) => void,
    onFault: (a: ActiveLift, quickDrop: boolean) => void,
  ) {
    if (!a || a.resolved || !cal) return;

    if (a.phase === 'UP') {
      if ((cal.topAnkleRest.y - ankleY) >= cal.liftThreshold) {
        a.phase = 'DOWN';
        a.lastY = ankleY;
        a.lastT = now;
        return;
      }
      if (now >= a.deadlineMs) { onFault(a, false); return; }
    } else {
      const dt = (now - a.lastT) / 1000;
      if (dt > 0) {
        const dy = ankleY - a.lastY; // positive = descending (y grows downward)
        const rate = dy / dt;
        if (rate > cal.maxLowerRate) {
          sfxQuickDropFault();
          onFault(a, true);
          return;
        }
      }
      a.lastY = ankleY;
      a.lastT = now;

      if ((ankleY - cal.topAnkleRest.y) <= cal.returnThreshold) { onHit(a); return; }
      if (now >= a.deadlineMs) { onFault(a, false); return; }
    }
  }

  function _processBase(ankleY: number, now: number, elapsed: number) {
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase);
      _activateBase(baseIdx, now);
      baseIdx++;
    }
    _processRep(activeBase, ankleY, now, _resolveBaseHit, _resolveBaseFault);
  }

  function _activateReef(idx: number, now: number) {
    activeReef = {
      idx, startMs: now, deadlineMs: now + reefSchedule[idx].windowMs,
      phase: 'UP', resolved: false, isReefCall: true,
      lastY: topAnkleEma.y, lastT: now,
    };
    sfxMarkAppear();
  }

  function _resolveReefHit(a: ActiveLift) {
    reefCallLiftsCompleted++;
    sfxLiftScored();
    a.resolved = true;
  }

  function _resolveReefFault(a: ActiveLift) {
    sfxQuickDropFault();
    a.resolved = true;
  }

  function _processReef(ankleY: number, now: number, elapsed: number) {
    if (mode !== 'reef') return;
    while (reefIdx < reefSchedule.length && reefSchedule[reefIdx].timeMs <= elapsed) {
      if (activeReef && !activeReef.resolved) { activeReef.resolved = true; }
      _activateReef(reefIdx, now);
      reefIdx++;
    }
    _processRep(activeReef, ankleY, now, _resolveReefHit, _resolveReefFault);

    if (reefIdx >= reefSchedule.length && (!activeReef || activeReef.resolved)) {
      mode = 'idle';
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanLiftsCompleted * GAME.PTS_LIFT));
    const bonusScore = coralFragmentsCollected * GAME.PTS_FRAGMENT + reefCallLiftsCompleted * GAME.PTS_REEF_CALL;
    return {
      sideTested,
      cleanLiftsCompleted, liftsDroppedQuickly,
      coralFragmentsCollected, reefCallLiftsCompleted,
      longestCleanStreak, consecutiveMissedFragmentWindows: longestWindowMissRun,
      baseScore, bonusScore,
      earlyCleanLifts, lateCleanLifts,
    };
  }

  function _endGame() {
    running = false;
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase);
    if (activeReef && !activeReef.resolved) { activeReef.resolved = true; }
    playCompleteChime();
    speak('Dive complete. Your fin-kick is getting stronger.', 'high');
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

    let roles: LandmarkRoles | null = null;
    let ankleY = topAnkleEma.primed ? topAnkleEma.y : cal.topAnkleRest.y;
    let topAnklePos: Vec2 = { x: cal.topAnkleRest.x, y: ankleY };

    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      roles = _getRoles(lm);
      if (roles) {
        const rawAnkle = _topAnkle(roles);
        if (!topAnkleEma.primed) {
          topAnkleEma.x = rawAnkle.x; topAnkleEma.y = rawAnkle.y; topAnkleEma.primed = true;
        } else {
          topAnkleEma.x = GAME.EMA_ANKLE * rawAnkle.x + (1 - GAME.EMA_ANKLE) * topAnkleEma.x;
          topAnkleEma.y = GAME.EMA_ANKLE * rawAnkle.y + (1 - GAME.EMA_ANKLE) * topAnkleEma.y;
        }
        ankleY = topAnkleEma.y;
        topAnklePos = { x: topAnkleEma.x, y: topAnkleEma.y };
      }
    }

    // Reef Call trigger — unconditional, evaluated exactly once at 0:20.
    if (!reefChecked && elapsed >= GAME.REEF_CALL_START_MS) {
      reefChecked = true;
      mode = 'reef';
      reefStartMs = now;
      sfxReefCallStart();
      speak('The Reef Call — lift and lower fast, but still controlled.', 'high');
    }

    const active = mode === 'reef' ? activeReef : activeBase;

    if (mode === 'base') {
      _processBase(ankleY, now, elapsed);
    } else if (mode === 'reef') {
      _processReef(ankleY, now, elapsed);
    }

    if (active && !active.resolved) {
      const liftFrac = cal.liftThreshold > 0
        ? (cal.topAnkleRest.y - ankleY) / cal.liftThreshold
        : 0;
      drawLiftTargetMark(ctx, w, h, cal.topAnkleRest, cal.liftThreshold, liftFrac, active.phase);
      if (active.phase === 'DOWN') {
        const dt = (now - active.lastT) / 1000;
        const rate = dt > 0 ? (ankleY - active.lastY) / dt : 0;
        drawLoweringSpeedIndicator(ctx, w, h, topAnklePos, rate <= cal.maxLowerRate);
      }
    }

    const trailFade = reefStartMs > 0 ? Math.max(0, 1 - (now - reefStartMs) / REEF_TRAIL_MS) : 0;
    if (mode === 'reef' || trailFade > 0) drawReefCallTrail(ctx, w, h, mode === 'reef' ? 1 : trailFade);

    drawCoralTally(ctx, w, coralFragmentsCollected, GAME.MAX_FRAGMENTS);
    const liftLabel = mode === 'reef' || (mode === 'idle' && elapsed < GAME.REEF_CALL_END_MS)
      ? `Reef Call · ${reefCallLiftsCompleted}/${GAME.REEF_CALL_COUNT}`
      : `Lift ${Math.min(cleanLiftsCompleted + liftsDroppedQuickly, GAME.BASE_LIFT_COUNT)}/${GAME.BASE_LIFT_COUNT}`;
    drawLiftProgressLabel(ctx, w, h, liftLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      liftsText: `${cleanLiftsCompleted}/${GAME.BASE_LIFT_COUNT}`,
      streakText: `${cleanStreak}`,
      coralText: `${coralFragmentsCollected}/${GAME.MAX_FRAGMENTS}`,
      reefCallActive: mode === 'reef',
    });
  }

  return {
    startGame(calData: CalibrationData, chosenSide: BodySide) {
      running = true;
      startTime = performance.now();
      cal = calData;
      sideTested = chosenSide;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s', liftsText: `0/${GAME.BASE_LIFT_COUNT}`,
        streakText: '0', coralText: `0/${GAME.MAX_FRAGMENTS}`, reefCallActive: false,
      });

      speak('Lift your top leg straight up to the glowing mark, hold briefly, then lower with control.', 'high');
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
