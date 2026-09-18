// activity.ts — The Kandi Bearers of Kedarnath: shrug scheduler, shoulder-to-hip
// elevation detection with an arm-stillness gate, streak tracking, and the
// unconditional Final Ascent.
//
// 30-second round. A hard counter of 24 base-layer shrugs is scheduled across
// [0, ~18s) — the cadence numbers in the build spec §4.5 (1.3s, then 1s, then
// 0.8s) are pacing flavour only, not a formula to derive the count from (same
// class of gap already handled throughout this program — see
// ghat-akhada/activity.ts and yakshagana-count/activity.ts for precedent).
//
// A shrug is a two-phase rep: UP (shoulders rise to meet the glowing height
// bar) then DOWN (a controlled settle back toward neutral), both resolved
// within one scheduled window, with the arms required to stay still (elbow +
// wrist position roughly fixed relative to the shoulder midpoint) throughout
// — any drift beyond tolerance immediately faults the rep as an arm swing,
// same as build spec §4.2.
//
// SPEC NOTE (flag to Govind, implemented faithfully to physical reality
// rather than guessed at): build spec §4.2 describes the scoring metric as
// the shoulder-to-hip vertical distance "shortening" by a threshold amount.
// Physically a shrug raises the shoulder joint up and away from the (fixed)
// hip, which LENGTHENS this vertical span, not shortens it — the hips don't
// move during a shrug, so there is no way for the span to shorten. This is
// implemented as an INCREASE in the shoulder-to-hip span past
// cal.elevationThreshold, which is the only physically consistent reading of
// "shoulder elevation measured against a stable hip reference."
//
// At exactly 0:20 the Final Ascent begins UNCONDITIONALLY (build spec §4.4,
// same unconditional-trigger pattern as yakshagana-count's performance beat,
// not the streak-gated pattern used by ghat-akhada's Guru's Challenge) — 10
// rapid resets over 8 seconds. Final Ascent resets don't feed the streak
// (only base-layer shrugs do), matching the precedent set in
// yakshagana-count/activity.ts.

import {
  drawSkeleton, drawShoulderHeightBar, drawArmStillnessIndicator,
  drawFlagTally, drawFinalAscentTrail, drawShrugProgressLabel,
} from './ui';
import {
  sfxHeightBarAppear, sfxShrugScored, sfxHalfEffortFault, sfxFlagCollected,
  sfxFinalAscentStart, playCompleteChime, speak, cancelAllSpeech,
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
  DURATION_MS:            30000,
  FINAL_ASCENT_START_MS:  20000,
  FINAL_ASCENT_END_MS:    28000,
  BASE_SHRUG_COUNT:           24,
  STREAK_WINDOW:               5,
  MAX_FLAGS:                   4,
  FINAL_ASCENT_COUNT:         10,
  PTS_SHRUG:                   5,
  PTS_FLAG:                    5,
  PTS_FINAL_ASCENT:            9,
  VIS_MIN:                   0.4,
  WINDOW_MS_FIRST:           1600,
  WINDOW_MS_LAST:             900,
  FA_WINDOW_FIRST:            700,
  FA_WINDOW_LAST:             420,
  EMA_TORSO:                  0.4,
};

interface ScheduledShrug { timeMs: number; windowMs: number; }
interface ActiveShrug {
  idx: number;
  startMs: number;
  deadlineMs: number;
  phase: 'UP' | 'DOWN';
  armBaseline: { lw: Vec2; rw: Vec2; le: Vec2; re: Vec2 };
  resolved: boolean;
  isFinalAscent: boolean;
}

function _dist2d(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function _midpt(a: NormalizedLandmark, b: NormalizedLandmark): Vec2 {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function _offset(p: NormalizedLandmark, origin: Vec2): Vec2 {
  return { x: p.x - origin.x, y: p.y - origin.y };
}

function _buildBaseSchedule(): ScheduledShrug[] {
  const n = GAME.BASE_SHRUG_COUNT;
  const start = 500;
  // Last shrug resolves well before the 0:20 checkpoint, leaving room for
  // the Final Ascent's own lead-in.
  const end = GAME.FINAL_ASCENT_START_MS - 2000;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * frac));
  }

  const out: ScheduledShrug[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.WINDOW_MS_FIRST + 300;
    const gap = nextT - times[i];
    const windowMs = Math.max(GAME.WINDOW_MS_LAST, Math.min(GAME.WINDOW_MS_FIRST, Math.round(gap * 0.9)));
    out.push({ timeMs: times[i], windowMs });
  }
  return out;
}

function _buildFinalAscentSchedule(): ScheduledShrug[] {
  const n = GAME.FINAL_ASCENT_COUNT;
  const span = GAME.FINAL_ASCENT_END_MS - GAME.FINAL_ASCENT_START_MS;
  const out: ScheduledShrug[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.FINAL_ASCENT_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(GAME.FA_WINDOW_FIRST + (GAME.FA_WINDOW_LAST - GAME.FA_WINDOW_FIRST) * frac);
    out.push({ timeMs: t, windowMs });
  }
  return out;
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const ls = lm[11], rs = lm[12], le = lm[13], re = lm[14], lw = lm[15], rw = lm[16], lh = lm[23], rh = lm[24];
  if (![ls, rs, le, re, lw, rw, lh, rh].every(vis)) return null;
  return {
    leftShoulder: ls, rightShoulder: rs, leftElbow: le, rightElbow: re,
    leftWrist: lw, rightWrist: rw, leftHip: lh, rightHip: rh,
  };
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
  let cal: CalibrationData | null = null;
  const clock = new PausableClock();
  const framingProbe = new FramingProbe();

  const shoulderEma = { x: 0, y: 0, primed: false };
  const hipEma       = { x: 0, y: 0, primed: false };

  let baseSchedule: ScheduledShrug[] = [];
  let baseIdx = 0;
  let activeBase: ActiveShrug | null = null;

  let finalSchedule: ScheduledShrug[] = [];
  let finalIdx = 0;
  let activeFinal: ActiveShrug | null = null;
  let finalChecked = false;
  let mode: 'base' | 'final' | 'idle' = 'base';
  let finalStartMs = 0;
  const FINAL_TRAIL_MS = 8500;

  let cleanShrugsCompleted = 0;
  let shrugsHalfEffortOrArmSwing = 0;
  let prayerFlagsCollected = 0;
  let finalAscentShrugsCompleted = 0;
  let earlyCleanShrugs = 0;
  let lateCleanShrugs = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let isPoseLost = false;

  function _resetState() {
    shoulderEma.x = 0; shoulderEma.y = 0; shoulderEma.primed = false;
    hipEma.x = 0; hipEma.y = 0; hipEma.primed = false;

    baseSchedule = _buildBaseSchedule();
    finalSchedule = _buildFinalAscentSchedule();
    baseIdx = 0; activeBase = null;
    finalIdx = 0; activeFinal = null;
    finalChecked = false;
    mode = 'base';
    finalStartMs = 0;

    cleanShrugsCompleted = 0; shrugsHalfEffortOrArmSwing = 0;
    prayerFlagsCollected = 0; finalAscentShrugsCompleted = 0;
    earlyCleanShrugs = 0; lateCleanShrugs = 0;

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

  function _onCleanBaseShrug() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (prayerFlagsCollected < GAME.MAX_FLAGS) {
        prayerFlagsCollected++;
        sfxFlagCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _armBaseline(roles: LandmarkRoles, shoulderMid: Vec2): { lw: Vec2; rw: Vec2; le: Vec2; re: Vec2 } {
    return {
      lw: _offset(roles.leftWrist, shoulderMid),
      rw: _offset(roles.rightWrist, shoulderMid),
      le: _offset(roles.leftElbow, shoulderMid),
      re: _offset(roles.rightElbow, shoulderMid),
    };
  }

  function _armsStill(roles: LandmarkRoles, shoulderMid: Vec2, baseline: ActiveShrug['armBaseline']): boolean {
    if (!cal) return false;
    const tol = cal.armStillTolerance;
    const lw = _offset(roles.leftWrist, shoulderMid);
    const rw = _offset(roles.rightWrist, shoulderMid);
    const le = _offset(roles.leftElbow, shoulderMid);
    const re = _offset(roles.rightElbow, shoulderMid);
    return (
      _dist2d(lw, baseline.lw) < tol &&
      _dist2d(rw, baseline.rw) < tol &&
      _dist2d(le, baseline.le) < tol &&
      _dist2d(re, baseline.re) < tol
    );
  }

  function _activateBase(idx: number, now: number, roles: LandmarkRoles | null, shoulderMid: Vec2) {
    if (!roles) return;
    const s = baseSchedule[idx];
    activeBase = {
      idx, startMs: now, deadlineMs: now + s.windowMs, phase: 'UP',
      armBaseline: _armBaseline(roles, shoulderMid), resolved: false, isFinalAscent: false,
    };
    sfxHeightBarAppear();
  }

  function _resolveBaseHit(a: ActiveShrug) {
    cleanShrugsCompleted++;
    if (a.idx < 12) earlyCleanShrugs++; else lateCleanShrugs++;
    _onCleanBaseShrug();
    sfxShrugScored();
    a.resolved = true;
  }

  function _resolveBaseFault(a: ActiveShrug) {
    shrugsHalfEffortOrArmSwing++;
    _breakStreak();
    a.resolved = true;
  }

  function _processRep(
    a: ActiveShrug | null,
    torsoLen: number,
    roles: LandmarkRoles | null,
    shoulderMid: Vec2,
    now: number,
    onHit: (a: ActiveShrug) => void,
    onFault: (a: ActiveShrug) => void,
  ) {
    if (!a || a.resolved || !cal) return;

    if (roles && !_armsStill(roles, shoulderMid, a.armBaseline)) {
      sfxHalfEffortFault();
      onFault(a);
      return;
    }

    if (a.phase === 'UP') {
      if (torsoLen >= cal.torsoLenNeutral + cal.elevationThreshold) {
        a.phase = 'DOWN';
        return;
      }
      if (now >= a.deadlineMs) { onFault(a); return; }
    } else {
      if (torsoLen <= cal.torsoLenNeutral + cal.returnThreshold) { onHit(a); return; }
      if (now >= a.deadlineMs) { onFault(a); return; }
    }
  }

  function _processBase(torsoLen: number, roles: LandmarkRoles | null, shoulderMid: Vec2, now: number, elapsed: number) {
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase);
      _activateBase(baseIdx, now, roles, shoulderMid);
      baseIdx++;
    }
    _processRep(activeBase, torsoLen, roles, shoulderMid, now, _resolveBaseHit, _resolveBaseFault);
  }

  function _activateFinal(idx: number, now: number, roles: LandmarkRoles | null, shoulderMid: Vec2) {
    if (!roles) return;
    const s = finalSchedule[idx];
    activeFinal = {
      idx, startMs: now, deadlineMs: now + s.windowMs, phase: 'UP',
      armBaseline: _armBaseline(roles, shoulderMid), resolved: false, isFinalAscent: true,
    };
    sfxHeightBarAppear();
  }

  function _resolveFinalHit(a: ActiveShrug) {
    finalAscentShrugsCompleted++;
    sfxShrugScored();
    a.resolved = true;
  }

  function _resolveFinalFault(a: ActiveShrug) {
    sfxHalfEffortFault();
    a.resolved = true;
  }

  function _processFinal(torsoLen: number, roles: LandmarkRoles | null, shoulderMid: Vec2, now: number, elapsed: number) {
    if (mode !== 'final') return;
    while (finalIdx < finalSchedule.length && finalSchedule[finalIdx].timeMs <= elapsed) {
      if (activeFinal && !activeFinal.resolved) { activeFinal.resolved = true; }
      _activateFinal(finalIdx, now, roles, shoulderMid);
      finalIdx++;
    }
    _processRep(activeFinal, torsoLen, roles, shoulderMid, now, _resolveFinalHit, _resolveFinalFault);

    if (finalIdx >= finalSchedule.length && (!activeFinal || activeFinal.resolved)) {
      mode = 'idle';
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanShrugsCompleted * GAME.PTS_SHRUG));
    const bonusScore = prayerFlagsCollected * GAME.PTS_FLAG + finalAscentShrugsCompleted * GAME.PTS_FINAL_ASCENT;
    return {
      cleanShrugsCompleted, shrugsHalfEffortOrArmSwing,
      prayerFlagsCollected, finalAscentShrugsCompleted,
      longestCleanStreak, consecutiveMissedFlagWindows: longestWindowMissRun,
      baseScore, bonusScore,
      earlyCleanShrugs, lateCleanShrugs,
    };
  }

  function _endGame() {
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase);
    if (activeFinal && !activeFinal.resolved) { activeFinal.resolved = true; }
    playCompleteChime();
    speak('The load is settled. You carried it well.', 'high');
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

    let roles: LandmarkRoles | null = null;
    let shoulderMid: Vec2 = { x: shoulderEma.x, y: shoulderEma.y };
    // Carries forward the last smoothed reading (like shoulderMid above) so a
    // frame with a partially-occluded pose doesn't snap torsoLen back to the
    // neutral baseline and spuriously fail an in-progress elevation check.
    let torsoLen = hipEma.primed ? hipEma.y - shoulderEma.y : cal.torsoLenNeutral;

    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      roles = _getRoles(lm);
      if (roles) {
        const rawShoulder = _midpt(roles.leftShoulder, roles.rightShoulder);
        const rawHip = _midpt(roles.leftHip, roles.rightHip);
        if (!shoulderEma.primed) {
          shoulderEma.x = rawShoulder.x; shoulderEma.y = rawShoulder.y; shoulderEma.primed = true;
          hipEma.x = rawHip.x; hipEma.y = rawHip.y; hipEma.primed = true;
        } else {
          shoulderEma.x = GAME.EMA_TORSO * rawShoulder.x + (1 - GAME.EMA_TORSO) * shoulderEma.x;
          shoulderEma.y = GAME.EMA_TORSO * rawShoulder.y + (1 - GAME.EMA_TORSO) * shoulderEma.y;
          hipEma.x = GAME.EMA_TORSO * rawHip.x + (1 - GAME.EMA_TORSO) * hipEma.x;
          hipEma.y = GAME.EMA_TORSO * rawHip.y + (1 - GAME.EMA_TORSO) * hipEma.y;
        }
        shoulderMid = { x: shoulderEma.x, y: shoulderEma.y };
        torsoLen = hipEma.y - shoulderEma.y;
      }
    }

    // Final Ascent trigger — unconditional, evaluated exactly once at 0:20.
    if (!finalChecked && elapsed >= GAME.FINAL_ASCENT_START_MS) {
      finalChecked = true;
      mode = 'final';
      finalStartMs = now;
      sfxFinalAscentStart();
      speak('The trail steepens — the Final Ascent. Shrug and reset, as fast as you can.', 'high');
    }

    const active = mode === 'final' ? activeFinal : activeBase;

    if (mode === 'base') {
      _processBase(torsoLen, roles, shoulderMid, now, elapsed);
    } else if (mode === 'final') {
      _processFinal(torsoLen, roles, shoulderMid, now, elapsed);
    }

    if (active && !active.resolved) {
      const liftFrac = cal.elevationThreshold > 0
        ? (torsoLen - cal.torsoLenNeutral) / cal.elevationThreshold
        : 0;
      const barPhase = active.phase === 'UP' ? 'UP' : 'DOWN';
      drawShoulderHeightBar(ctx, w, h, cal.shoulderMidNeutral, cal.elevationThreshold, liftFrac, barPhase);
      if (roles) {
        const armsStillNow = _armsStill(roles, shoulderMid, active.armBaseline);
        drawArmStillnessIndicator(
          ctx, w, h,
          { x: roles.leftWrist.x, y: roles.leftWrist.y },
          { x: roles.rightWrist.x, y: roles.rightWrist.y },
          armsStillNow,
        );
      }
    }

    const trailFade = finalStartMs > 0 ? Math.max(0, 1 - (now - finalStartMs) / FINAL_TRAIL_MS) : 0;
    if (mode === 'final' || trailFade > 0) drawFinalAscentTrail(ctx, w, h, mode === 'final' ? 1 : trailFade);

    drawFlagTally(ctx, w, prayerFlagsCollected, GAME.MAX_FLAGS);
    const shrugLabel = mode === 'final' || (mode === 'idle' && elapsed < GAME.FINAL_ASCENT_END_MS)
      ? `Final Ascent · ${finalAscentShrugsCompleted}/${GAME.FINAL_ASCENT_COUNT}`
      : `Shrug ${Math.min(cleanShrugsCompleted + shrugsHalfEffortOrArmSwing, GAME.BASE_SHRUG_COUNT)}/${GAME.BASE_SHRUG_COUNT}`;
    drawShrugProgressLabel(ctx, w, h, shrugLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      shrugsText: `${cleanShrugsCompleted}/${GAME.BASE_SHRUG_COUNT}`,
      streakText: `${cleanStreak}`,
      flagsText: `${prayerFlagsCollected}/${GAME.MAX_FLAGS}`,
      finalAscentActive: mode === 'final',
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: cleanShrugsCompleted,
      countTotal: GAME.BASE_SHRUG_COUNT,
      streakLit: cleanStreak % GAME.STREAK_WINDOW,
      streakSize: GAME.STREAK_WINDOW,
      bonusCount: prayerFlagsCollected,
    });
  }

  const engine: ActivityEngine = {
    startGame(calData: CalibrationData) {
      running = true;
      clock.start();
      framingProbe.reset();
      startTime = clock.nowMs();
      cal = calData;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s', shrugsText: `0/${GAME.BASE_SHRUG_COUNT}`,
        streakText: '0', flagsText: `0/${GAME.MAX_FLAGS}`, finalAscentActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.BASE_SHRUG_COUNT,
        streakLit: 0,
        streakSize: GAME.STREAK_WINDOW,
        bonusCount: 0,
      });

      speak('Rest stop. Shrug up to the light, then settle down with control — arms still, shoulders only.', 'high');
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
