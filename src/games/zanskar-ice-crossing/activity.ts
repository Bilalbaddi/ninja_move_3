// activity.ts — The Zanskar Ice Crossing: march scheduler, continuous hip-sag
// detection, alternating-leg knee-lift detection, streak tracking, and the
// Frozen Crossing.
//
// A hard counter of 20 base march opportunities is scheduled evenly across
// the first 20 seconds of the round (the 2.6s/2.1s cadence numbers in the
// build spec §4.5 are pacing flavour, matched here only in aggregate — the
// spec's own count of "roughly 20" is what the hard counter targets exactly,
// per §4.5's own instruction to use a hard counter rather than interval
// arithmetic alone). Marks alternate strictly left/right/left/right (§4.2).
//
// Unlike a duration hold, a march resolves the instant the target-side knee
// rises far enough above its calibrated resting height and stays there for a
// brief confirm window (MARCH_HOLD_MS — an inferred placeholder, the source
// doc never states a minimum lift duration, only that the knee must lift
// "toward" the mark; flag to Govind if a stricter reading is wanted). The
// hip-height gate against the shoulder-hip-ankle bridge plane is checked
// EVERY frame a mark is active, not just at resolution — the moment the hips
// sag below the bridge line, the current march is faulted immediately and
// consumes its scheduled slot, exactly as build spec §4.2 requires ("at any
// point during a march").
//
// At 0:20 the wind picks up (§4.4): for 8 seconds, up to 8 rapid marches are
// called, hips held raised throughout, each an extra-value Frozen Crossing
// march on top of the base layer — not a replacement of any base slot.
// Unlike this platform's standing/quadruped Balance games, this game is
// performed flat on the floor throughout, including through the Frozen
// Crossing, so the usual no-rush, fall-risk rule does not apply here (build
// spec's Ground Rule 2).
//
// A streak (and its ice crystal) only ever counts BASE marches — the Frozen
// Crossing does not feed the streak counter, matching the build spec §4.3
// reconciliation (20 base / 5-per-streak = exactly 4 crystals, with no
// contribution from the 8 Frozen Crossing marches).

import {
  drawSkeleton, drawHipLine, drawKneeMark, drawCrystalHUD, drawMarchProgressLabel, drawWindCue,
} from './ui';
import {
  sfxMarkAppear, sfxMarchScored, sfxHipSagFault, sfxCrystalCollected, sfxFrozenCrossingStart,
  playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  LandmarkRoles,
} from './types';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';

const GAME = {
  DURATION_MS: 30000,
  FROZEN_START_MS: 20000,
  FROZEN_END_MS: 28000,
  BASE_MARCH_COUNT: 20,
  FROZEN_MARCH_COUNT: 8,
  MARCH_HOLD_MS: 150,    // §4.2 — inferred placeholder brief-confirm dwell, flag to Govind
  STREAK_WINDOW: 5,
  MAX_CRYSTALS: 4,
  PTS_BASE: 6,
  PTS_CRYSTAL: 5,
  PTS_FROZEN: 8,
  VIS_MIN: 0.4,
  BASE_WINDOW_MIN_BUFFER: 400,
  BASE_WINDOW_CAP: 2600,
  FROZEN_WINDOW_MIN_BUFFER: 300,
  FROZEN_WINDOW_CAP: 1900,
  FAULT_FLASH_MS: 350,
};

type Side = 'left' | 'right';

interface ScheduledMark { timeMs: number; windowMs: number; side: Side; }

interface ActiveMark {
  idx: number;
  side: Side;
  startMs: number;
  deadlineMs: number;
  lifting: boolean;
  liftStartMs: number;
  resolved: boolean;
}

function _buildSchedule(n: number, startMs: number, endMs: number, minBuffer: number, cap: number): ScheduledMark[] {
  const span = Math.max(0, endMs - startMs);
  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(startMs + span * frac));
  }

  const out: ScheduledMark[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : endMs + GAME.MARCH_HOLD_MS + minBuffer;
    const gap = nextT - times[i];
    const windowMs = Math.max(GAME.MARCH_HOLD_MS + minBuffer, Math.min(cap, gap));
    out.push({ timeMs: times[i], windowMs, side: i % 2 === 0 ? 'left' : 'right' });
  }
  return out;
}

function _buildBaseSchedule(): ScheduledMark[] {
  return _buildSchedule(GAME.BASE_MARCH_COUNT, 500, GAME.FROZEN_START_MS - 1500, GAME.BASE_WINDOW_MIN_BUFFER, GAME.BASE_WINDOW_CAP);
}

function _buildFrozenSchedule(): ScheduledMark[] {
  return _buildSchedule(GAME.FROZEN_MARCH_COUNT, GAME.FROZEN_START_MS, GAME.FROZEN_END_MS, GAME.FROZEN_WINDOW_MIN_BUFFER, GAME.FROZEN_WINDOW_CAP);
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

  let baseSchedule: ScheduledMark[] = [];
  let baseIdx = 0;
  let activeBase: ActiveMark | null = null;

  let frozenSchedule: ScheduledMark[] = [];
  let frozenIdx = 0;
  let activeFrozen: ActiveMark | null = null;
  let frozenTriggered = false;
  let frozenEnded = false;

  let cleanMarchesCompleted = 0;
  let hipSagFaults = 0;
  let iceCrystalsCollected = 0;
  let frozenCrossingMarchesCompleted = 0;
  let earlyMarches = 0;
  let lateMarches = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let lastFaultMs = -9999;
  let isPoseLost = false;

  function _resetState() {
    baseSchedule = _buildBaseSchedule();
    baseIdx = 0; activeBase = null;
    frozenSchedule = _buildFrozenSchedule();
    frozenIdx = 0; activeFrozen = null;
    frozenTriggered = false; frozenEnded = false;

    cleanMarchesCompleted = 0; hipSagFaults = 0;
    iceCrystalsCollected = 0; frozenCrossingMarchesCompleted = 0;
    earlyMarches = 0; lateMarches = 0;

    cleanStreak = 0; longestCleanStreak = 0;
    segmentCount = 0; windowMissRun = 0; longestWindowMissRun = 0;

    lastFaultMs = -9999;
    isPoseLost = false;
  }

  function _breakStreak() {
    cleanStreak = 0;
    segmentCount = 0;
    windowMissRun++;
    if (windowMissRun > longestWindowMissRun) longestWindowMissRun = windowMissRun;
  }

  function _onCleanBaseMarch() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (iceCrystalsCollected < GAME.MAX_CRYSTALS) {
        iceCrystalsCollected++;
        sfxCrystalCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _activateBase(idx: number, now: number) {
    const s = baseSchedule[idx];
    activeBase = { idx, side: s.side, startMs: now, deadlineMs: now + s.windowMs, lifting: false, liftStartMs: 0, resolved: false };
    sfxMarkAppear();
  }

  function _resolveBaseClean(a: ActiveMark) {
    cleanMarchesCompleted++;
    if (a.idx < 10) earlyMarches++; else lateMarches++;
    _onCleanBaseMarch();
    sfxMarchScored();
    a.resolved = true;
  }

  function _resolveBaseFault(a: ActiveMark) {
    hipSagFaults++;
    _breakStreak();
    sfxHipSagFault();
    lastFaultMs = clock.nowMs();
    a.resolved = true;
  }

  function _kneeY(roles: LandmarkRoles, side: Side): number {
    return side === 'left' ? roles.leftKnee.y : roles.rightKnee.y;
  }
  function _kneeBaseY(side: Side): number {
    if (!cal) return 0;
    return side === 'left' ? cal.leftKneeBaseY : cal.rightKneeBaseY;
  }

  function _processBase(roles: LandmarkRoles, hipMidY: number, now: number, elapsed: number) {
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase);
      _activateBase(baseIdx, now);
      baseIdx++;
    }
    const a = activeBase;
    if (!a || a.resolved || !cal) return;

    const hipOk = hipMidY <= cal.targetHipY + cal.lineTol;
    if (!hipOk) { _resolveBaseFault(a); return; }

    const liftAmt = _kneeBaseY(a.side) - _kneeY(roles, a.side);
    const lifted = liftAmt >= cal.kneeLiftThreshold;
    if (lifted) {
      if (!a.lifting) { a.lifting = true; a.liftStartMs = now; }
      if (now - a.liftStartMs >= GAME.MARCH_HOLD_MS) { _resolveBaseClean(a); return; }
    } else {
      a.lifting = false;
    }
    if (now >= a.deadlineMs) _resolveBaseFault(a);
  }

  function _activateFrozen(idx: number, now: number) {
    const s = frozenSchedule[idx];
    activeFrozen = { idx, side: s.side, startMs: now, deadlineMs: now + s.windowMs, lifting: false, liftStartMs: 0, resolved: false };
    sfxMarkAppear();
  }

  function _resolveFrozenClean(a: ActiveMark) {
    frozenCrossingMarchesCompleted++;
    sfxMarchScored();
    a.resolved = true;
  }

  function _resolveFrozenFault(a: ActiveMark) {
    hipSagFaults++;
    sfxHipSagFault();
    lastFaultMs = clock.nowMs();
    a.resolved = true;
  }

  function _processFrozen(roles: LandmarkRoles, hipMidY: number, now: number, elapsed: number) {
    while (frozenIdx < frozenSchedule.length && frozenSchedule[frozenIdx].timeMs <= elapsed) {
      if (activeFrozen && !activeFrozen.resolved) _resolveFrozenFault(activeFrozen);
      _activateFrozen(frozenIdx, now);
      frozenIdx++;
    }
    const a = activeFrozen;
    if (!a || a.resolved || !cal) return;

    const hipOk = hipMidY <= cal.targetHipY + cal.lineTol;
    if (!hipOk) { _resolveFrozenFault(a); return; }

    const liftAmt = _kneeBaseY(a.side) - _kneeY(roles, a.side);
    const lifted = liftAmt >= cal.kneeLiftThreshold;
    if (lifted) {
      if (!a.lifting) { a.lifting = true; a.liftStartMs = now; }
      if (now - a.liftStartMs >= GAME.MARCH_HOLD_MS) { _resolveFrozenClean(a); return; }
    } else {
      a.lifting = false;
    }
    if (now >= a.deadlineMs) _resolveFrozenFault(a);
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanMarchesCompleted * GAME.PTS_BASE));
    const bonusScore = iceCrystalsCollected * GAME.PTS_CRYSTAL + frozenCrossingMarchesCompleted * GAME.PTS_FROZEN;
    return {
      cleanMarchesCompleted, hipSagFaults, iceCrystalsCollected, frozenCrossingMarchesCompleted,
      longestCleanStreak, consecutiveMissedCrystalWindows: longestWindowMissRun,
      baseScore, bonusScore, earlyMarches, lateMarches,
    };
  }

  function _endGame() {
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('The crossing is done. Steady hips, steady warmth.', 'high');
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

    if (frozenTriggered && !frozenEnded) drawWindCue(ctx, w, h, now / 1000);

    let roles: LandmarkRoles | null = null;
    let hipMidY: number | null = null;
    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      roles = _getRoles(lm);
      if (roles) hipMidY = (roles.leftHip.y + roles.rightHip.y) / 2;
    }

    if (!frozenTriggered && elapsed >= GAME.FROZEN_START_MS) {
      frozenTriggered = true;
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase);
      sfxFrozenCrossingStart();
      speak('The wind picks up across the ice. March fast, hips held high.', 'high');
    }
    if (frozenTriggered && !frozenEnded && elapsed >= GAME.FROZEN_END_MS) {
      frozenEnded = true;
      if (activeFrozen && !activeFrozen.resolved) _resolveFrozenFault(activeFrozen);
    }

    if (roles && hipMidY !== null) {
      if (!frozenTriggered) {
        _processBase(roles, hipMidY, now, elapsed);
      } else if (!frozenEnded) {
        _processFrozen(roles, hipMidY, now, elapsed);
      }
    }

    const active = !frozenTriggered ? activeBase : (!frozenEnded ? activeFrozen : null);
    const requiredMs = GAME.MARCH_HOLD_MS;
    const liftFrac = active?.lifting ? Math.min(1, (now - active.liftStartMs) / requiredMs) : 0;
    const faultFlashAlpha = Math.max(0, 1 - (now - lastFaultMs) / GAME.FAULT_FLASH_MS);

    drawHipLine(ctx, w, h, cal.targetHipY, cal.shoulderMidX, cal.shoulderW * 1.3, frozenTriggered && !frozenEnded, faultFlashAlpha);

    if (roles && active && !active.resolved) {
      const kneeX = active.side === 'left' ? roles.leftKnee.x : roles.rightKnee.x;
      const kneeY = active.side === 'left' ? roles.leftKnee.y : roles.rightKnee.y;
      drawKneeMark(ctx, w, h, kneeX, kneeY, liftFrac, frozenTriggered && !frozenEnded);
    }

    drawCrystalHUD(ctx, w, iceCrystalsCollected, GAME.MAX_CRYSTALS);

    const label = frozenTriggered && !frozenEnded
      ? `The Frozen Crossing · ${frozenCrossingMarchesCompleted}/${GAME.FROZEN_MARCH_COUNT}`
      : `March ${Math.min(cleanMarchesCompleted + hipSagFaults + (frozenTriggered ? 0 : 1), GAME.BASE_MARCH_COUNT)}/${GAME.BASE_MARCH_COUNT}`;
    drawMarchProgressLabel(ctx, w, h, label);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      marchesText: `${cleanMarchesCompleted}/${GAME.BASE_MARCH_COUNT}`,
      streakText: `${cleanStreak}`,
      crystalsText: `${iceCrystalsCollected}/${GAME.MAX_CRYSTALS}`,
      frozenCrossingActive: frozenTriggered && !frozenEnded,
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: cleanMarchesCompleted,
      countTotal: GAME.BASE_MARCH_COUNT,
      streakLit: cleanStreak % GAME.STREAK_WINDOW,
      streakSize: GAME.STREAK_WINDOW,
      bonusCount: iceCrystalsCollected,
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
        timerText: '30s', marchesText: `0/${GAME.BASE_MARCH_COUNT}`,
        streakText: '0', crystalsText: `0/${GAME.MAX_CRYSTALS}`, frozenCrossingActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.BASE_MARCH_COUNT,
        streakLit: 0,
        streakSize: GAME.STREAK_WINDOW,
        bonusCount: 0,
      });

      speak('Hips raised, knees marching. Lift toward the mark, every time.', 'high');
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
