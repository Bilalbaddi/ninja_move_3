// activity.ts — The Mallakhamb Pole: table-hold scheduler, hip-sag detection,
// streak tracking, and the Kolhapur Exhibition.
//
// A hard counter of 15 base table-hold opportunities is scheduled across
// roughly the first two-thirds of the round (before the Exhibition begins at
// 0:20) — the 3.5s/3s/2.5s cadence numbers in the build spec §4.5 are pacing
// flavour only, not a formula this scheduler derives its count from (the
// spec's own implementation note admits its cadence only gives "roughly
// 12-13" against the hard-required 15). Each base hold requires 2 continuous
// seconds at full height (§4.3, an inferred placeholder — the source doc
// never states the base duration outright, only that the Exhibition
// "extends" it to 4 seconds).
//
// At 0:20 the guru signals the Kolhapur Exhibition (§4.4): for 8 seconds,
// up to 3 SEPARATE hold opportunities require 4 continuous seconds each,
// each scored as its own exhibition-grade bonus on top of the base layer —
// not a replacement of any base slot. Unlike this platform's standing/
// quadruped Balance games, this game is performed flat on the floor
// throughout, including through the Exhibition, so the usual no-rush,
// fall-risk rule does not apply here (§4.4's own design note).
//
// A sag below the hip-height line during a hold ends that attempt
// immediately as unscored (build spec §4.5's fault handling) — the attempt
// still consumes one of the scheduled slots; there is no free retry.

import {
  drawSkeleton, drawHipLine, drawRopeHUD, drawHoldProgressLabel,
} from './ui';
import {
  sfxHoldCallout, sfxHoldScored, sfxSagFault, sfxKnotCollected, sfxExhibitionStart,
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
  EXHIBITION_START_MS: 20000,
  EXHIBITION_END_MS: 28000,
  BASE_HOLD_COUNT: 15,
  EXHIBITION_HOLD_COUNT: 3,
  BASE_HOLD_MS: 2000,        // §4.3 — inferred placeholder, flag to Govind
  EXHIBITION_HOLD_MS: 4000,  // §4.4
  STREAK_WINDOW: 5,
  MAX_KNOTS: 3,
  PTS_BASE: 8,
  PTS_KNOT: 5,
  PTS_EXHIBITION: 15,
  VIS_MIN: 0.4,
  BASE_WINDOW_MIN_BUFFER: 500,
  BASE_WINDOW_CAP: 3400,
  EXH_WINDOW_MIN_BUFFER: 500,
  EXH_WINDOW_CAP: 5200,
  FAULT_FLASH_MS: 350,
};

interface ScheduledHold { timeMs: number; windowMs: number; }

interface ActiveHold {
  idx: number;
  startMs: number;
  deadlineMs: number;
  holding: boolean;
  holdStartMs: number;
  resolved: boolean;
}

function _buildBaseSchedule(): ScheduledHold[] {
  const n = GAME.BASE_HOLD_COUNT;
  const start = 500;
  const end = GAME.EXHIBITION_START_MS - 1500;
  const span = Math.max(0, end - start);

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * frac));
  }

  const out: ScheduledHold[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : end + GAME.BASE_HOLD_MS + GAME.BASE_WINDOW_MIN_BUFFER;
    const gap = nextT - times[i];
    const windowMs = Math.max(
      GAME.BASE_HOLD_MS + GAME.BASE_WINDOW_MIN_BUFFER,
      Math.min(GAME.BASE_WINDOW_CAP, gap),
    );
    out.push({ timeMs: times[i], windowMs });
  }
  return out;
}

function _buildExhibitionSchedule(): ScheduledHold[] {
  const n = GAME.EXHIBITION_HOLD_COUNT;
  const start = GAME.EXHIBITION_START_MS;
  const end = GAME.EXHIBITION_END_MS;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 0 ? i / n : 0;
    times.push(Math.round(start + span * frac));
  }

  const out: ScheduledHold[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : end + GAME.EXHIBITION_HOLD_MS + GAME.EXH_WINDOW_MIN_BUFFER;
    const gap = nextT - times[i];
    const windowMs = Math.max(
      GAME.EXHIBITION_HOLD_MS + GAME.EXH_WINDOW_MIN_BUFFER,
      Math.min(GAME.EXH_WINDOW_CAP, gap),
    );
    out.push({ timeMs: times[i], windowMs });
  }
  return out;
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const lw = lm[15], rw = lm[16], le = lm[13], re = lm[14];
  const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24];
  const lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  if (![lw, rw, le, re, ls, rs, lh, rh, lk, rk, la, ra].every(vis)) return null;
  return {
    leftWrist: lw, rightWrist: rw, leftElbow: le, rightElbow: re,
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

  const clock = new PausableClock();
  const framingProbe = new FramingProbe();
  let cal: CalibrationData | null = null;

  let baseSchedule: ScheduledHold[] = [];
  let baseIdx = 0;
  let activeBase: ActiveHold | null = null;

  let exhSchedule: ScheduledHold[] = [];
  let exhIdx = 0;
  let activeExh: ActiveHold | null = null;
  let exhibitionTriggered = false;
  let exhibitionEnded = false;

  let cleanHoldsCompleted = 0;
  let sagFaults = 0;
  let ropeKnotsCollected = 0;
  let exhibitionHoldsCompleted = 0;
  let earlyHolds = 0;
  let lateHolds = 0;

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
    exhSchedule = _buildExhibitionSchedule();
    exhIdx = 0; activeExh = null;
    exhibitionTriggered = false; exhibitionEnded = false;

    cleanHoldsCompleted = 0; sagFaults = 0;
    ropeKnotsCollected = 0; exhibitionHoldsCompleted = 0;
    earlyHolds = 0; lateHolds = 0;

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

  function _onCleanBaseHold() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (ropeKnotsCollected < GAME.MAX_KNOTS) {
        ropeKnotsCollected++;
        sfxKnotCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _activateBase(idx: number, now: number) {
    const s = baseSchedule[idx];
    activeBase = { idx, startMs: now, deadlineMs: now + s.windowMs, holding: false, holdStartMs: 0, resolved: false };
    sfxHoldCallout();
  }

  function _resolveBaseClean(a: ActiveHold, now: number) {
    cleanHoldsCompleted++;
    if (a.idx < 7) earlyHolds++; else lateHolds++;
    _onCleanBaseHold();
    sfxHoldScored();
    a.resolved = true;
    void now;
  }

  function _resolveBaseFault(a: ActiveHold) {
    sagFaults++;
    _breakStreak();
    sfxSagFault();
    lastFaultMs = clock.nowMs();
    a.resolved = true;
  }

  function _processBase(hipMidY: number, now: number, elapsed: number) {
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase);
      _activateBase(baseIdx, now);
      baseIdx++;
    }
    const a = activeBase;
    if (!a || a.resolved || !cal) return;

    const atHeight = hipMidY <= cal.targetHipY + cal.lineTol;
    if (atHeight) {
      if (!a.holding) { a.holding = true; a.holdStartMs = now; }
      if (now - a.holdStartMs >= GAME.BASE_HOLD_MS) { _resolveBaseClean(a, now); return; }
    } else if (a.holding) {
      _resolveBaseFault(a);
      return;
    }
    if (now >= a.deadlineMs) _resolveBaseFault(a);
  }

  function _activateExh(idx: number, now: number) {
    const s = exhSchedule[idx];
    activeExh = { idx, startMs: now, deadlineMs: now + s.windowMs, holding: false, holdStartMs: 0, resolved: false };
    sfxHoldCallout();
  }

  function _resolveExhClean(a: ActiveHold) {
    exhibitionHoldsCompleted++;
    sfxHoldScored();
    a.resolved = true;
  }

  function _resolveExhFault(a: ActiveHold) {
    sagFaults++;
    sfxSagFault();
    lastFaultMs = clock.nowMs();
    a.resolved = true;
  }

  function _processExhibition(hipMidY: number, now: number, elapsed: number) {
    while (exhIdx < exhSchedule.length && exhSchedule[exhIdx].timeMs <= elapsed) {
      if (activeExh && !activeExh.resolved) _resolveExhFault(activeExh);
      _activateExh(exhIdx, now);
      exhIdx++;
    }
    const a = activeExh;
    if (!a || a.resolved || !cal) return;

    const atHeight = hipMidY <= cal.targetHipY + cal.lineTol;
    if (atHeight) {
      if (!a.holding) { a.holding = true; a.holdStartMs = now; }
      if (now - a.holdStartMs >= GAME.EXHIBITION_HOLD_MS) { _resolveExhClean(a); return; }
    } else if (a.holding) {
      _resolveExhFault(a);
      return;
    }
    if (now >= a.deadlineMs) _resolveExhFault(a);
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanHoldsCompleted * GAME.PTS_BASE));
    const bonusScore = ropeKnotsCollected * GAME.PTS_KNOT + exhibitionHoldsCompleted * GAME.PTS_EXHIBITION;
    return {
      cleanHoldsCompleted, sagFaults, ropeKnotsCollected, exhibitionHoldsCompleted,
      longestCleanStreak, consecutiveMissedKnotWindows: longestWindowMissRun,
      baseScore, bonusScore, earlyHolds, lateHolds,
    };
  }

  function _endGame() {
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('The rope is knotted. A steady table, held true.', 'high');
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

    let hipMidY: number | null = null;
    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      const roles = _getRoles(lm);
      if (roles) hipMidY = (roles.leftHip.y + roles.rightHip.y) / 2;
    }

    if (!exhibitionTriggered && elapsed >= GAME.EXHIBITION_START_MS) {
      exhibitionTriggered = true;
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase);
      sfxExhibitionStart();
      speak('The guru signals the Kolhapur Exhibition. Hold for four seconds now.', 'high');
    }
    if (exhibitionTriggered && !exhibitionEnded && elapsed >= GAME.EXHIBITION_END_MS) {
      exhibitionEnded = true;
      if (activeExh && !activeExh.resolved) _resolveExhFault(activeExh);
    }

    if (hipMidY !== null) {
      if (!exhibitionTriggered) {
        _processBase(hipMidY, now, elapsed);
      } else if (!exhibitionEnded) {
        _processExhibition(hipMidY, now, elapsed);
      }
    }

    const active = !exhibitionTriggered ? activeBase : (!exhibitionEnded ? activeExh : null);
    const requiredMs = !exhibitionTriggered ? GAME.BASE_HOLD_MS : GAME.EXHIBITION_HOLD_MS;
    const holdFrac = active?.holding ? Math.min(1, (now - active.holdStartMs) / requiredMs) : 0;
    const faultFlashAlpha = Math.max(0, 1 - (now - lastFaultMs) / GAME.FAULT_FLASH_MS);

    drawHipLine(ctx, w, h, cal.targetHipY, cal.shoulderMidX, cal.shoulderW * 1.3, exhibitionTriggered && !exhibitionEnded, holdFrac, faultFlashAlpha);
    drawRopeHUD(ctx, w, ropeKnotsCollected, GAME.MAX_KNOTS);

    const label = exhibitionTriggered && !exhibitionEnded
      ? `Kolhapur Exhibition · ${exhibitionHoldsCompleted}/${GAME.EXHIBITION_HOLD_COUNT}`
      : `Hold ${Math.min(cleanHoldsCompleted + sagFaults + (exhibitionTriggered ? 0 : 1), GAME.BASE_HOLD_COUNT)}/${GAME.BASE_HOLD_COUNT}`;
    drawHoldProgressLabel(ctx, w, h, label);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      holdsText: `${cleanHoldsCompleted}/${GAME.BASE_HOLD_COUNT}`,
      streakText: `${cleanStreak}`,
      knotsText: `${ropeKnotsCollected}/${GAME.MAX_KNOTS}`,
      exhibitionActive: exhibitionTriggered && !exhibitionEnded,
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: cleanHoldsCompleted,
      countTotal: GAME.BASE_HOLD_COUNT,
      streakLit: cleanStreak % GAME.STREAK_WINDOW,
      streakSize: GAME.STREAK_WINDOW,
      bonusCount: ropeKnotsCollected,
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
        timerText: '30s', holdsText: `0/${GAME.BASE_HOLD_COUNT}`,
        streakText: '0', knotsText: `0/${GAME.MAX_KNOTS}`, exhibitionActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.BASE_HOLD_COUNT,
        streakLit: 0,
        streakSize: GAME.STREAK_WINDOW,
        bonusCount: 0,
      });

      speak('Lift into the table. Full height, held steady, every time.', 'high');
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
