// activity.ts — The Pugmark Trail: quadruped opposite-limb reach engine.
//
// 30-second round, a hard counter of 15 reps alternating sides (build spec
// §4.5) — the escalating cadence numbers in §4.5 are pacing flavour used
// only to size each phase's reach window, never a formula the rep count is
// derived from (see the spec's implementation note). No fast bonus / rush
// mechanic by explicit design (Ground rule 3) — the only difficulty lever
// beyond the reach-and-hold itself is the unpredictable langur alarm cue
// (§4.4), which is wired into the SAME hold-stability fault path as an
// ordinary wobble, not a separate scoring mechanism.
//
// Pugmark casts are capped at exactly one per side per game (§4.3) — the
// only reading that reconciles the streak mechanic with the doc's own
// bonus-ceiling arithmetic (2*5 + 20 = 30). See ./scoring.ts and
// src/lib/scoring/ten-worlds-spine.ts for how base/bonus points resolve to
// a Musculage.

import {
  drawSkeleton, drawReachTarget, drawHoldRing, drawHipFaultLight,
  drawPugmarkTally, drawRepProgressLabel,
} from './ui';
import {
  sfxMarksAppear, sfxHoldStart, sfxRepScored, sfxHipFault, sfxLangurAlarm,
  sfxCastCollected, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, Baseline, RawGameData, SideResult,
  LandmarkRoles, FrameCallback, HUDState, Vec2,
} from './types';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';

const GAME = {
  DURATION_MS:          30000,
  REP_COUNT:                15,
  HOLD_MS:                3000,
  STREAK_FOR_CAST:            3,
  PAUSE_MS:                 600,
  REACH_WINDOW_PHASE1:     2600,
  REACH_WINDOW_PHASE2:     2200,
  REACH_WINDOW_PHASE3:     1800,
  PHASE1_END_MS:          10000,
  PHASE2_END_MS:          20000,
  REACH_K:                  0.55,
  HIT_K:                    1.15,
  HIP_ROT_TOL_Y:            0.045,
  HIP_ROT_TOL_Z:            0.06,
  HIP_SAG_TOL:               0.05,
  STABILITY_TOL_K:            1.3, // fraction of markRadius
  FAULT_TRIGGER_FRAMES:         3,
  ALARM_REACT_MS:             1200,
  ALARM_TIMES_MS:      [6000, 15000, 23000],
  ALARM_JITTER_MS:             1500,
  VIS_MIN:                    0.4,
};

type RepPhase = 'WAIT' | 'HOLD' | 'PAUSE';
type Side = 'left' | 'right';

function _emptySide(): SideResult {
  return {
    cleanHolds: 0, longestStreak: 0, castEarned: false,
    wobbleFaults: 0, hipRotationOrSagFaults: 0, startleReactionFaults: 0,
  };
}

function _dist2d(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function _clampFrac(v: number): number {
  return Math.max(0.05, Math.min(0.95, v));
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const ls = lm[11], rs = lm[12], lw = lm[15], rw = lm[16];
  const lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  if (![ls, rs, lw, rw, lh, rh, lk, rk, la, ra].every(vis)) return null;
  return {
    leftShoulder: ls, rightShoulder: rs, leftWrist: lw, rightWrist: rw,
    leftHip: lh, rightHip: rh, leftKnee: lk, rightKnee: rk, leftAnkle: la, rightAnkle: ra,
  };
}

function _reachWindowMs(elapsedTotal: number): number {
  if (elapsedTotal < GAME.PHASE1_END_MS) return GAME.REACH_WINDOW_PHASE1;
  if (elapsedTotal < GAME.PHASE2_END_MS) return GAME.REACH_WINDOW_PHASE2;
  return GAME.REACH_WINDOW_PHASE3;
}

function _computeTargets(bl: Baseline, side: Side): { hand: Vec2; foot: Vec2 } {
  if (side === 'left') {
    return {
      hand: { x: _clampFrac(bl.leftWristRest.x), y: _clampFrac(bl.leftWristRest.y - bl.armLen * GAME.REACH_K) },
      foot: { x: _clampFrac(bl.rightAnkleRest.x), y: _clampFrac(bl.rightAnkleRest.y + bl.legLength * GAME.REACH_K) },
    };
  }
  return {
    hand: { x: _clampFrac(bl.rightWristRest.x), y: _clampFrac(bl.rightWristRest.y - bl.armLen * GAME.REACH_K) },
    foot: { x: _clampFrac(bl.leftAnkleRest.x), y: _clampFrac(bl.leftAnkleRest.y + bl.legLength * GAME.REACH_K) },
  };
}

function _buildAlarmSchedule(): number[] {
  return GAME.ALARM_TIMES_MS
    .map(t => Math.max(1000, t + (Math.random() * GAME.ALARM_JITTER_MS * 2 - GAME.ALARM_JITTER_MS)))
    .sort((a, b) => a - b);
}

interface HoldSnapshot {
  leftWrist: Vec2; rightWrist: Vec2; leftAnkle: Vec2; rightAnkle: Vec2;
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
  const clock = new PausableClock();
  const framingProbe = new FramingProbe();
  let bl: Baseline | null = null;

  let repIdx = 0;
  let side: Side = 'left';
  let phase: RepPhase = 'WAIT';
  let targets: { hand: Vec2; foot: Vec2 } | null = null;
  let reachStartMs = 0;
  let holdStartMs  = 0;
  let pauseStartMs = 0;
  let holdSnapshot: HoldSnapshot | null = null;

  let hipFaultFrames  = 0;
  let stabFaultFrames = 0;
  let hipFaultActive  = false;

  let alarmSchedule: number[] = [];
  let alarmIdx = 0;
  let activeAlarmEndMs = -1;

  const leftSide  = _emptySide();
  const rightSide = _emptySide();
  let leftStreak = 0, rightStreak = 0;
  let leftWindowCount = 0, rightWindowCount = 0;

  let isPoseLost = false;

  function _resetState() {
    repIdx = 0;
    side = 'left';
    phase = 'WAIT';
    targets = null;
    reachStartMs = 0; holdStartMs = 0; pauseStartMs = 0;
    holdSnapshot = null;
    hipFaultFrames = 0; stabFaultFrames = 0; hipFaultActive = false;
    alarmSchedule = _buildAlarmSchedule();
    alarmIdx = 0;
    activeAlarmEndMs = -1;

    Object.assign(leftSide, _emptySide());
    Object.assign(rightSide, _emptySide());
    leftStreak = 0; rightStreak = 0;
    leftWindowCount = 0; rightWindowCount = 0;

    isPoseLost = false;
  }

  function _sideResult(s: Side): SideResult {
    return s === 'left' ? leftSide : rightSide;
  }

  function _spawnRep(now: number) {
    if (!bl) return;
    side = repIdx % 2 === 0 ? 'left' : 'right';
    targets = _computeTargets(bl, side);
    phase = 'WAIT';
    reachStartMs = now;
    sfxMarksAppear();
  }

  function _breakRep(kind: 'hip' | 'wobble' | 'startle', now: number) {
    const s = _sideResult(side);
    if (kind === 'hip') { s.hipRotationOrSagFaults++; sfxHipFault(); }
    else if (kind === 'startle') { s.startleReactionFaults++; }
    else { s.wobbleFaults++; }

    if (side === 'left') leftStreak = 0; else rightStreak = 0;
    if (side === 'left') leftWindowCount = 0; else rightWindowCount = 0;

    phase = 'PAUSE';
    pauseStartMs = now;
  }

  function _completeRep(now: number) {
    const s = _sideResult(side);
    s.cleanHolds++;

    if (side === 'left') { leftStreak++; leftWindowCount++; } else { rightStreak++; rightWindowCount++; }
    const streak = side === 'left' ? leftStreak : rightStreak;
    const windowCount = side === 'left' ? leftWindowCount : rightWindowCount;
    if (streak > s.longestStreak) s.longestStreak = streak;

    if (windowCount >= GAME.STREAK_FOR_CAST) {
      if (side === 'left') leftWindowCount = 0; else rightWindowCount = 0;
      if (!s.castEarned) {
        s.castEarned = true;
        sfxCastCollected();
      } else {
        sfxRepScored();
      }
    } else {
      sfxRepScored();
    }

    phase = 'PAUSE';
    pauseStartMs = now;
  }

  function _processWait(roles: LandmarkRoles, now: number) {
    if (!bl || !targets) return;
    const reachWrist = side === 'left' ? roles.leftWrist : roles.rightWrist;
    const reachAnkle = side === 'left' ? roles.rightAnkle : roles.leftAnkle;

    const handOk = _dist2d(reachWrist, targets.hand) < bl.markRadius * GAME.HIT_K;
    const footOk = _dist2d(reachAnkle, targets.foot) < bl.markRadius * GAME.HIT_K;

    if (handOk && footOk) {
      phase = 'HOLD';
      holdStartMs = now;
      hipFaultFrames = 0;
      stabFaultFrames = 0;
      holdSnapshot = {
        leftWrist: { x: roles.leftWrist.x, y: roles.leftWrist.y },
        rightWrist: { x: roles.rightWrist.x, y: roles.rightWrist.y },
        leftAnkle: { x: roles.leftAnkle.x, y: roles.leftAnkle.y },
        rightAnkle: { x: roles.rightAnkle.x, y: roles.rightAnkle.y },
      };
      sfxHoldStart();
      return;
    }

    const elapsedTotal = now - startTime;
    if (now - reachStartMs > _reachWindowMs(elapsedTotal)) {
      _breakRep('wobble', now);
    }
  }

  function _checkHipFault(roles: LandmarkRoles): boolean {
    if (!bl) return false;
    const hipMidY = (roles.leftHip.y + roles.rightHip.y) / 2;
    const rotY = Math.abs(roles.leftHip.y - roles.rightHip.y) > GAME.HIP_ROT_TOL_Y;
    const rotZ = Math.abs((roles.leftHip.z || 0) - (roles.rightHip.z || 0)) > GAME.HIP_ROT_TOL_Z;
    const sag = (hipMidY - bl.hipMidNeutral.y) > GAME.HIP_SAG_TOL;
    return rotY || rotZ || sag;
  }

  function _checkStability(roles: LandmarkRoles): boolean {
    if (!bl || !holdSnapshot) return false;
    const tol = bl.markRadius * GAME.STABILITY_TOL_K;
    const d1 = _dist2d(roles.leftWrist, holdSnapshot.leftWrist);
    const d2 = _dist2d(roles.rightWrist, holdSnapshot.rightWrist);
    const d3 = _dist2d(roles.leftAnkle, holdSnapshot.leftAnkle);
    const d4 = _dist2d(roles.rightAnkle, holdSnapshot.rightAnkle);
    return Math.max(d1, d2, d3, d4) > tol;
  }

  function _processHold(roles: LandmarkRoles, now: number) {
    const hipRaw = _checkHipFault(roles);
    hipFaultFrames = hipRaw ? hipFaultFrames + 1 : 0;
    hipFaultActive = hipFaultFrames > 0;
    if (hipFaultFrames >= GAME.FAULT_TRIGGER_FRAMES) {
      _breakRep('hip', now);
      return;
    }

    const stabRaw = _checkStability(roles);
    stabFaultFrames = stabRaw ? stabFaultFrames + 1 : 0;
    if (stabFaultFrames >= GAME.FAULT_TRIGGER_FRAMES) {
      const kind = now < activeAlarmEndMs ? 'startle' : 'wobble';
      _breakRep(kind, now);
      return;
    }

    if (now - holdStartMs >= GAME.HOLD_MS) {
      _completeRep(now);
    }
  }

  function _processAlarms(now: number, elapsedTotal: number) {
    if (alarmIdx < alarmSchedule.length && elapsedTotal >= alarmSchedule[alarmIdx]) {
      sfxLangurAlarm();
      activeAlarmEndMs = now + GAME.ALARM_REACT_MS;
      alarmIdx++;
    }
  }

  function _totalCasts(): number {
    return (leftSide.castEarned ? 1 : 0) + (rightSide.castEarned ? 1 : 0);
  }

  function _getRawData(): RawGameData {
    const bothSidesClean = leftSide.castEarned && rightSide.castEarned;
    const baseScore = Math.max(0, Math.min(120, (leftSide.cleanHolds + rightSide.cleanHolds) * 8));
    const bonusScore = (leftSide.castEarned ? 5 : 0) + (rightSide.castEarned ? 5 : 0) + (bothSidesClean ? 20 : 0);
    const consecutiveMissedCollectibleWindows = Math.min(2, (leftSide.castEarned ? 0 : 1) + (rightSide.castEarned ? 0 : 1));
    return {
      leftSide: { ...leftSide },
      rightSide: { ...rightSide },
      bothSidesClean,
      baseScore,
      bonusScore,
      consecutiveMissedCollectibleWindows,
    };
  }

  function _endGame() {
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('The trail holds steady. Good tracking.', 'high');
    callbacks.onComplete(_getRawData());
  }

  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!running || !bl) return;

    framingProbe.sample(performance.now(), !!lm && lm.length > 0);
    if (clock.isPaused()) return;

    const now = clock.nowMs();
    const elapsedTotal = now - startTime;

    if (elapsedTotal >= GAME.DURATION_MS) { _endGame(); return; }

    if (!lm && !isPoseLost) { isPoseLost = true; callbacks.onPoseLost(true); }
    else if (lm && isPoseLost) { isPoseLost = false; callbacks.onPoseLost(false); }

    ctx.clearRect(0, 0, w, h);

    _processAlarms(now, elapsedTotal);

    let roles: LandmarkRoles | null = null;
    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      roles = _getRoles(lm);
    }

    if (roles) {
      if (phase === 'WAIT') {
        _processWait(roles, now);
      } else if (phase === 'HOLD') {
        _processHold(roles, now);
      }
    }

    if (phase === 'PAUSE' && now - pauseStartMs >= GAME.PAUSE_MS) {
      repIdx++;
      if (repIdx >= GAME.REP_COUNT) { _endGame(); return; }
      _spawnRep(now);
    }

    if ((phase === 'WAIT' || phase === 'HOLD') && targets) {
      const elapsedInWindow = phase === 'WAIT' ? now - reachStartMs : 0;
      const windowMs = phase === 'WAIT' ? _reachWindowMs(elapsedTotal) : 0;
      const reached = phase === 'HOLD';
      drawReachTarget(ctx, targets.hand, w, h, bl.markRadius, elapsedInWindow, windowMs, reached);
      drawReachTarget(ctx, targets.foot, w, h, bl.markRadius, elapsedInWindow, windowMs, reached);

      if (phase === 'HOLD') {
        const center: Vec2 = { x: (targets.hand.x + targets.foot.x) / 2, y: (targets.hand.y + targets.foot.y) / 2 };
        const holdFrac = Math.min(1, (now - holdStartMs) / GAME.HOLD_MS);
        drawHoldRing(ctx, center, w, h, bl.markRadius, holdFrac, false);
      }
    }

    drawHipFaultLight(ctx, w * 0.5, h * 0.9, hipFaultActive);
    drawPugmarkTally(ctx, w, _totalCasts(), 2);
    drawRepProgressLabel(ctx, w, h, `Pugmark trail · rep ${Math.min(repIdx + 1, GAME.REP_COUNT)}/${GAME.REP_COUNT}`);

    const streakNow = side === 'left' ? leftStreak : rightStreak;
    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsedTotal) / 1000)) + 's',
      repText: `${Math.min(repIdx + 1, GAME.REP_COUNT)}/${GAME.REP_COUNT}`,
      streakText: `${streakNow}`,
      pugmarkText: `${_totalCasts()}/2`,
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsedTotal),
      countValue: leftSide.cleanHolds + rightSide.cleanHolds,
      countTotal: GAME.REP_COUNT,
      streakLit: streakNow % GAME.STREAK_FOR_CAST,
      streakSize: GAME.STREAK_FOR_CAST,
      bonusCount: _totalCasts(),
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
        timerText: '30s', repText: `0/${GAME.REP_COUNT}`, streakText: '0', pugmarkText: '0/2',
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.REP_COUNT,
        streakLit: 0,
        streakSize: GAME.STREAK_FOR_CAST,
        bonusCount: 0,
      });

      speak('Move low and quiet — reach opposite hand and foot, and hold your ground.', 'high');
      _spawnRep(clock.nowMs());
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
