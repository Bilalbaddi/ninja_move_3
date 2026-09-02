// activity.ts — The Net Menders of Goa: lift scheduler, top-hip elevation
// detection with a controlled-lowering-speed gate, streak tracking, and the
// unconditional Evening Tide.
//
// 30-second round. A hard counter of 12 base-layer lifts is scheduled across
// [0, ~18s) — the cadence numbers in the build spec §4.5 (2.8s, then 2.3s,
// then 1.9s) are pacing flavour only, not a formula to derive the count from
// (same class of gap already handled throughout this program — see
// coral-divers-lakshadweep/activity.ts for precedent).
//
// A lift is a two-phase rep: UP (top hip rises to meet the glowing target
// band) then DOWN (a controlled lower back toward the floor line), both
// resolved within one scheduled window. The DOWN phase is gated on SPEED —
// the per-frame descent rate of the top hip is checked every frame, and any
// single frame that drops faster than cal.maxLowerRate immediately faults
// the rep as an uncontrolled drop, matching build spec §4.2's "gate on a
// controlled (not fast-dropping) return."
//
// At exactly 0:20 the Evening Tide begins UNCONDITIONALLY (build spec §4.4,
// same unconditional-trigger pattern as coral-divers-lakshadweep's Reef
// Call) — 6 rapid lifts over 8 seconds, same UP/DOWN + lowering-speed gate
// as the base layer ("still-controlled" per §4.4). This is a floor-based
// Balance game (like mallakhamb-pole), not a standing/quadruped one, so the
// usual no-rush fall-risk rule does not apply (build spec §0.2). Evening
// Tide lifts don't feed the streak (only base-layer lifts do), matching the
// Reef Call precedent.

import {
  drawSkeleton, drawHipTargetBand, drawLoweringSpeedIndicator,
  drawSeaGlassTally, drawTideTrail, drawLiftProgressLabel,
} from './ui';
import {
  sfxBandAppear, sfxLiftScored, sfxShallowOrFastDropFault, sfxSeaGlassCollected,
  sfxEveningTideStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  LandmarkRoles, Vec2, BodySide,
} from './types';

const GAME = {
  DURATION_MS:            30000,
  EVENING_TIDE_START_MS:  20000,
  EVENING_TIDE_END_MS:    28000,
  BASE_LIFT_COUNT:            12,
  STREAK_WINDOW:                5,
  MAX_SEA_GLASS:                2,
  EVENING_TIDE_COUNT:           6,
  PTS_LIFT:                    10,
  PTS_SEA_GLASS:                5,
  PTS_EVENING_TIDE:            10,
  VIS_MIN:                    0.4,
  WINDOW_MS_FIRST:            2400,
  WINDOW_MS_LAST:             1600,
  TIDE_WINDOW_MS_FIRST:       1500,
  TIDE_WINDOW_MS_LAST:        1200,
  EMA_HIP:                    0.4,
};

interface ScheduledLift { timeMs: number; windowMs: number; }
interface ActiveLift {
  idx: number;
  startMs: number;
  deadlineMs: number;
  phase: 'UP' | 'DOWN';
  resolved: boolean;
  isEveningTide: boolean;
  lastY: number;
  lastT: number;
}

function _buildBaseSchedule(): ScheduledLift[] {
  const n = GAME.BASE_LIFT_COUNT;
  const start = 500;
  // Last lift resolves well before the 0:20 checkpoint, leaving room for the
  // Evening Tide's own lead-in.
  const end = GAME.EVENING_TIDE_START_MS - 2000;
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

function _buildEveningTideSchedule(): ScheduledLift[] {
  const n = GAME.EVENING_TIDE_COUNT;
  const span = GAME.EVENING_TIDE_END_MS - GAME.EVENING_TIDE_START_MS;
  const out: ScheduledLift[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.EVENING_TIDE_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(GAME.TIDE_WINDOW_MS_FIRST + (GAME.TIDE_WINDOW_MS_LAST - GAME.TIDE_WINDOW_MS_FIRST) * frac);
    out.push({ timeMs: t, windowMs });
  }
  return out;
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const ls = lm[11], rs = lm[12], le = lm[13], re = lm[14];
  const lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  if (![ls, rs, le, re, lh, rh, lk, rk, la, ra].every(vis)) return null;
  return {
    leftShoulder: ls, rightShoulder: rs, leftElbow: le, rightElbow: re,
    leftHip: lh, rightHip: rh, leftKnee: lk, rightKnee: rk, leftAnkle: la, rightAnkle: ra,
  };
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

  const topHipEma = { x: 0, y: 0, primed: false };

  let baseSchedule: ScheduledLift[] = [];
  let baseIdx = 0;
  let activeBase: ActiveLift | null = null;

  let tideSchedule: ScheduledLift[] = [];
  let tideIdx = 0;
  let activeTide: ActiveLift | null = null;
  let tideChecked = false;
  let mode: 'base' | 'tide' | 'idle' = 'base';
  let tideStartMs = 0;
  const TIDE_TRAIL_MS = 8500;

  let cleanLiftsCompleted = 0;
  let liftsShallowOrFastDrop = 0;
  let seaGlassCollected = 0;
  let eveningTideLiftsCompleted = 0;
  let earlyCleanLifts = 0;
  let lateCleanLifts = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let isPoseLost = false;

  function _resetState() {
    topHipEma.x = 0; topHipEma.y = 0; topHipEma.primed = false;

    baseSchedule = _buildBaseSchedule();
    tideSchedule = _buildEveningTideSchedule();
    baseIdx = 0; activeBase = null;
    tideIdx = 0; activeTide = null;
    tideChecked = false;
    mode = 'base';
    tideStartMs = 0;

    cleanLiftsCompleted = 0; liftsShallowOrFastDrop = 0;
    seaGlassCollected = 0; eveningTideLiftsCompleted = 0;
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
      if (seaGlassCollected < GAME.MAX_SEA_GLASS) {
        seaGlassCollected++;
        sfxSeaGlassCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _topHip(roles: LandmarkRoles): NormalizedLandmark {
    return cal!.topIsLeftLandmark ? roles.leftHip : roles.rightHip;
  }

  function _activateBase(idx: number, now: number) {
    activeBase = {
      idx, startMs: now, deadlineMs: now + baseSchedule[idx].windowMs,
      phase: 'UP', resolved: false, isEveningTide: false,
      lastY: topHipEma.y, lastT: now,
    };
    sfxBandAppear();
  }

  function _resolveBaseHit(a: ActiveLift) {
    cleanLiftsCompleted++;
    if (a.idx < 6) earlyCleanLifts++; else lateCleanLifts++;
    _onCleanBaseLift();
    sfxLiftScored();
    a.resolved = true;
  }

  function _resolveBaseFault(a: ActiveLift) {
    liftsShallowOrFastDrop++;
    _breakStreak();
    a.resolved = true;
  }

  function _processRep(
    a: ActiveLift | null,
    hipY: number,
    now: number,
    onHit: (a: ActiveLift) => void,
    onFault: (a: ActiveLift, quickDrop: boolean) => void,
  ) {
    if (!a || a.resolved || !cal) return;

    if (a.phase === 'UP') {
      if ((cal.topHipRest.y - hipY) >= cal.liftThreshold) {
        a.phase = 'DOWN';
        a.lastY = hipY;
        a.lastT = now;
        return;
      }
      if (now >= a.deadlineMs) { onFault(a, false); return; }
    } else {
      const dt = (now - a.lastT) / 1000;
      if (dt > 0) {
        const dy = hipY - a.lastY; // positive = descending (y grows downward)
        const rate = dy / dt;
        if (rate > cal.maxLowerRate) {
          sfxShallowOrFastDropFault();
          onFault(a, true);
          return;
        }
      }
      a.lastY = hipY;
      a.lastT = now;

      if ((hipY - cal.topHipRest.y) <= cal.returnThreshold) { onHit(a); return; }
      if (now >= a.deadlineMs) { onFault(a, false); return; }
    }
  }

  function _processBase(hipY: number, now: number, elapsed: number) {
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase);
      _activateBase(baseIdx, now);
      baseIdx++;
    }
    _processRep(activeBase, hipY, now, _resolveBaseHit, _resolveBaseFault);
  }

  function _activateTide(idx: number, now: number) {
    activeTide = {
      idx, startMs: now, deadlineMs: now + tideSchedule[idx].windowMs,
      phase: 'UP', resolved: false, isEveningTide: true,
      lastY: topHipEma.y, lastT: now,
    };
    sfxBandAppear();
  }

  function _resolveTideHit(a: ActiveLift) {
    eveningTideLiftsCompleted++;
    sfxLiftScored();
    a.resolved = true;
  }

  function _resolveTideFault(a: ActiveLift) {
    sfxShallowOrFastDropFault();
    a.resolved = true;
  }

  function _processTide(hipY: number, now: number, elapsed: number) {
    if (mode !== 'tide') return;
    while (tideIdx < tideSchedule.length && tideSchedule[tideIdx].timeMs <= elapsed) {
      if (activeTide && !activeTide.resolved) { activeTide.resolved = true; }
      _activateTide(tideIdx, now);
      tideIdx++;
    }
    _processRep(activeTide, hipY, now, _resolveTideHit, _resolveTideFault);

    if (tideIdx >= tideSchedule.length && (!activeTide || activeTide.resolved)) {
      mode = 'idle';
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanLiftsCompleted * GAME.PTS_LIFT));
    const bonusScore = seaGlassCollected * GAME.PTS_SEA_GLASS + eveningTideLiftsCompleted * GAME.PTS_EVENING_TIDE;
    return {
      sideTested,
      cleanLiftsCompleted, liftsShallowOrFastDrop,
      seaGlassCollected, eveningTideLiftsCompleted,
      longestCleanStreak, consecutiveMissedSeaGlassWindows: longestWindowMissRun,
      baseScore, bonusScore,
      earlyCleanLifts, lateCleanLifts,
    };
  }

  function _endGame() {
    running = false;
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase);
    if (activeTide && !activeTide.resolved) { activeTide.resolved = true; }
    playCompleteChime();
    speak('Nets mended. Your hip lift is getting stronger.', 'high');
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
    let hipY = topHipEma.primed ? topHipEma.y : cal.topHipRest.y;
    let topHipPos: Vec2 = { x: cal.topHipRest.x, y: hipY };

    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      roles = _getRoles(lm);
      if (roles) {
        const rawHip = _topHip(roles);
        if (!topHipEma.primed) {
          topHipEma.x = rawHip.x; topHipEma.y = rawHip.y; topHipEma.primed = true;
        } else {
          topHipEma.x = GAME.EMA_HIP * rawHip.x + (1 - GAME.EMA_HIP) * topHipEma.x;
          topHipEma.y = GAME.EMA_HIP * rawHip.y + (1 - GAME.EMA_HIP) * topHipEma.y;
        }
        hipY = topHipEma.y;
        topHipPos = { x: topHipEma.x, y: topHipEma.y };
      }
    }

    // Evening Tide trigger — unconditional, evaluated exactly once at 0:20.
    if (!tideChecked && elapsed >= GAME.EVENING_TIDE_START_MS) {
      tideChecked = true;
      mode = 'tide';
      tideStartMs = now;
      sfxEveningTideStart();
      speak('The Evening Tide — lift and lower fast, but still controlled.', 'high');
    }

    const active = mode === 'tide' ? activeTide : activeBase;

    if (mode === 'base') {
      _processBase(hipY, now, elapsed);
    } else if (mode === 'tide') {
      _processTide(hipY, now, elapsed);
    }

    if (active && !active.resolved) {
      const liftFrac = cal.liftThreshold > 0
        ? (cal.topHipRest.y - hipY) / cal.liftThreshold
        : 0;
      drawHipTargetBand(ctx, w, h, cal.topHipRest, cal.liftThreshold, liftFrac, active.phase);
      if (active.phase === 'DOWN') {
        const dt = (now - active.lastT) / 1000;
        const rate = dt > 0 ? (hipY - active.lastY) / dt : 0;
        drawLoweringSpeedIndicator(ctx, w, h, topHipPos, rate <= cal.maxLowerRate);
      }
    }

    const trailFade = tideStartMs > 0 ? Math.max(0, 1 - (now - tideStartMs) / TIDE_TRAIL_MS) : 0;
    if (mode === 'tide' || trailFade > 0) drawTideTrail(ctx, w, h, mode === 'tide' ? 1 : trailFade);

    drawSeaGlassTally(ctx, w, seaGlassCollected, GAME.MAX_SEA_GLASS);
    const liftLabel = mode === 'tide' || (mode === 'idle' && elapsed < GAME.EVENING_TIDE_END_MS)
      ? `Evening Tide · ${eveningTideLiftsCompleted}/${GAME.EVENING_TIDE_COUNT}`
      : `Lift ${Math.min(cleanLiftsCompleted + liftsShallowOrFastDrop, GAME.BASE_LIFT_COUNT)}/${GAME.BASE_LIFT_COUNT}`;
    drawLiftProgressLabel(ctx, w, h, liftLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      liftsText: `${cleanLiftsCompleted}/${GAME.BASE_LIFT_COUNT}`,
      streakText: `${cleanStreak}`,
      seaGlassText: `${seaGlassCollected}/${GAME.MAX_SEA_GLASS}`,
      eveningTideActive: mode === 'tide',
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
        streakText: '0', seaGlassText: `0/${GAME.MAX_SEA_GLASS}`, eveningTideActive: false,
      });

      speak('Lift your top hip straight up to the glowing band, hold briefly, then lower with control.', 'high');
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
