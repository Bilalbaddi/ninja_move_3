// activity.ts — The Hojagiri Dance: circle scheduler, full-path leg-circle
// trace detection, standing-leg stability gate, streak tracking, and the
// unconditional Pitcher Turn.
//
// 30-second round. A hard counter of 15 base-layer circles is scheduled
// across [0, ~18s) — the cadence numbers in the build spec §4.5 (2.6s, then
// 2.1s, then 1.7s) are pacing flavour only, not a formula to derive the
// count from (same class of gap already handled throughout this program —
// see net-menders-goa/activity.ts and sonmarg-snow-signal/activity.ts).
//
// A circle is a four-phase rep — FORWARD, UP, BACK, DOWN — resolved in
// strict order within one scheduled window (build spec §4.2's "a
// start-to-end path completion through all four directional phases, not
// just a peak-position check"). Each phase transition, and the final DOWN
// hit, only registers while the standing leg reads as stable (build spec
// §4.2's "the standing leg staying planted and stable throughout").
//
// At exactly 0:20 the Pitcher Turn begins UNCONDITIONALLY (build spec §4.4,
// same unconditional-trigger pattern as net-menders-goa's Evening Tide and
// sonmarg-snow-signal's Snowstorm Rush) — 6 rapid circles over 8 seconds,
// same four-phase + standing-leg-stability gate as the base layer ("still-
// controlled" per §4.4). Pitcher Turn circles don't feed the streak (only
// base-layer circles do), matching the Evening Tide / Snowstorm Rush
// precedent.

import {
  drawSkeleton, drawCircleTarget, drawStandingLegIndicator,
  drawAnkletTally, drawPitcherBalanceCue, drawProgressLabel,
} from './ui';
import {
  sfxRingAppear, sfxCircleScored, sfxIncompletePathFault, sfxRingCollected,
  sfxPitcherTurnStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  LandmarkRoles, Vec2, CirclePhase,
} from './types';

const GAME = {
  DURATION_MS:             30000,
  PITCHER_TURN_START_MS:   20000,
  PITCHER_TURN_END_MS:     28000,
  BASE_CIRCLE_COUNT:           15,
  STREAK_WINDOW:                5,
  MAX_RINGS:                    3,
  PITCHER_TURN_COUNT:           6,
  PTS_BASE:                     8,
  PTS_RING:                     5,
  PTS_PITCHER_TURN:            10,
  VIS_MIN:                    0.4,
  WINDOW_MS_FIRST:            2200,
  WINDOW_MS_LAST:             1500,
  PITCHER_WINDOW_MS_FIRST:    1200,
  PITCHER_WINDOW_MS_LAST:      900,
  EMA_ANKLE:                  0.45,
  FORWARD_BACK_K:             0.55,
  UP_K:                       0.55,
  LATERAL_TOL_K:              0.85,
  RETURN_K:                   0.65,
};

interface ScheduledCircle { timeMs: number; windowMs: number; }
interface ActiveCircle {
  idx: number;
  startMs: number;
  deadlineMs: number;
  phase: CirclePhase;
  resolved: boolean;
}

function _dist2d(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function _buildBaseSchedule(): ScheduledCircle[] {
  const n = GAME.BASE_CIRCLE_COUNT;
  const start = 500;
  // Last circle resolves well before the 0:20 checkpoint, leaving room for
  // the Pitcher Turn's own lead-in.
  const end = GAME.PITCHER_TURN_START_MS - 2000;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * frac));
  }

  const out: ScheduledCircle[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.WINDOW_MS_FIRST + 300;
    const gap = nextT - times[i];
    const windowMs = Math.max(GAME.WINDOW_MS_LAST, Math.min(GAME.WINDOW_MS_FIRST, Math.round(gap * 0.9)));
    out.push({ timeMs: times[i], windowMs });
  }
  return out;
}

function _buildPitcherTurnSchedule(): ScheduledCircle[] {
  const n = GAME.PITCHER_TURN_COUNT;
  const span = GAME.PITCHER_TURN_END_MS - GAME.PITCHER_TURN_START_MS;
  const out: ScheduledCircle[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.PITCHER_TURN_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(GAME.PITCHER_WINDOW_MS_FIRST + (GAME.PITCHER_WINDOW_MS_LAST - GAME.PITCHER_WINDOW_MS_FIRST) * frac);
    out.push({ timeMs: t, windowMs });
  }
  return out;
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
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

export interface ActivityEngine {
  startGame: (calData: CalibrationData) => void;
  stop:      () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running   = false;
  let startTime = 0;
  let cal: CalibrationData | null = null;

  const testedAnkleEma = { x: 0, y: 0, primed: false };
  const standingAnkleEma = { x: 0, y: 0, primed: false };
  const standingKneeEma = { x: 0, y: 0, primed: false };

  let baseSchedule: ScheduledCircle[] = [];
  let baseIdx = 0;
  let activeBase: ActiveCircle | null = null;

  let pitcherSchedule: ScheduledCircle[] = [];
  let pitcherIdx = 0;
  let activePitcher: ActiveCircle | null = null;
  let mode: 'base' | 'pitcher' | 'idle' = 'base';
  let pitcherChecked = false;
  let pitcherStartMs = 0;
  const PITCHER_CUE_MS = 8500;

  let cleanCirclesCompleted = 0;
  let circlesIncompleteOrStandingLegUnstable = 0;
  let pitcherRingsCollected = 0;
  let pitcherTurnCirclesCompleted = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let isPoseLost = false;

  function _resetState() {
    testedAnkleEma.x = 0; testedAnkleEma.y = 0; testedAnkleEma.primed = false;
    standingAnkleEma.x = 0; standingAnkleEma.y = 0; standingAnkleEma.primed = false;
    standingKneeEma.x = 0; standingKneeEma.y = 0; standingKneeEma.primed = false;

    baseSchedule = _buildBaseSchedule();
    pitcherSchedule = _buildPitcherTurnSchedule();
    baseIdx = 0; activeBase = null;
    pitcherIdx = 0; activePitcher = null;
    pitcherChecked = false;
    mode = 'base';
    pitcherStartMs = 0;

    cleanCirclesCompleted = 0; circlesIncompleteOrStandingLegUnstable = 0;
    pitcherRingsCollected = 0; pitcherTurnCirclesCompleted = 0;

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

  function _onCleanBaseCircle() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (pitcherRingsCollected < GAME.MAX_RINGS) {
        pitcherRingsCollected++;
        sfxRingCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _standingStable(): boolean {
    if (!cal) return false;
    const ankleDrift = _dist2d(standingAnkleEma, cal.standingAnkleRest);
    const kneeDrift  = _dist2d(standingKneeEma, cal.standingKneeRest);
    return ankleDrift < cal.standingStabilityTol && kneeDrift < cal.standingStabilityTol;
  }

  function _activateBase(idx: number, now: number) {
    activeBase = { idx, startMs: now, deadlineMs: now + baseSchedule[idx].windowMs, phase: 'FORWARD', resolved: false };
    sfxRingAppear();
  }

  function _resolveBaseHit(a: ActiveCircle) {
    cleanCirclesCompleted++;
    _onCleanBaseCircle();
    sfxCircleScored();
    a.resolved = true;
  }

  function _resolveBaseFault(a: ActiveCircle) {
    circlesIncompleteOrStandingLegUnstable++;
    _breakStreak();
    sfxIncompletePathFault();
    a.resolved = true;
  }

  function _processRep(
    a: ActiveCircle | null,
    testedAnklePos: Vec2,
    standingStable: boolean,
    now: number,
    onHit: (a: ActiveCircle) => void,
    onFault: (a: ActiveCircle) => void,
  ) {
    if (!a || a.resolved || !cal) return;

    const dx = testedAnklePos.x - cal.ringCenter.x;
    const dy = testedAnklePos.y - cal.ringCenter.y;
    const r  = cal.ringRadius;

    if (standingStable) {
      switch (a.phase) {
        case 'FORWARD':
          if (dx * cal.outwardSign > r * GAME.FORWARD_BACK_K && Math.abs(dy) < r * GAME.LATERAL_TOL_K) {
            a.phase = 'UP';
            return;
          }
          break;
        case 'UP':
          if (dy < -r * GAME.UP_K && Math.abs(dx) < r * GAME.LATERAL_TOL_K) {
            a.phase = 'BACK';
            return;
          }
          break;
        case 'BACK':
          if (dx * cal.outwardSign < -r * GAME.FORWARD_BACK_K && Math.abs(dy) < r * GAME.LATERAL_TOL_K) {
            a.phase = 'DOWN';
            return;
          }
          break;
        case 'DOWN':
          if (_dist2d(testedAnklePos, cal.testedAnkleRest) < r * GAME.RETURN_K) {
            onHit(a);
            return;
          }
          break;
      }
    }

    if (now >= a.deadlineMs) { onFault(a); return; }
  }

  function _processBase(testedAnklePos: Vec2, standingStable: boolean, now: number, elapsed: number) {
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase);
      _activateBase(baseIdx, now);
      baseIdx++;
    }
    _processRep(activeBase, testedAnklePos, standingStable, now, _resolveBaseHit, _resolveBaseFault);
  }

  function _activatePitcher(idx: number, now: number) {
    activePitcher = { idx, startMs: now, deadlineMs: now + pitcherSchedule[idx].windowMs, phase: 'FORWARD', resolved: false };
    sfxRingAppear();
  }

  function _resolvePitcherHit(a: ActiveCircle) {
    pitcherTurnCirclesCompleted++;
    sfxCircleScored();
    a.resolved = true;
  }

  function _resolvePitcherFault(a: ActiveCircle) {
    sfxIncompletePathFault();
    a.resolved = true;
  }

  function _processPitcher(testedAnklePos: Vec2, standingStable: boolean, now: number, elapsed: number) {
    if (mode !== 'pitcher') return;
    while (pitcherIdx < pitcherSchedule.length && pitcherSchedule[pitcherIdx].timeMs <= elapsed) {
      if (activePitcher && !activePitcher.resolved) { activePitcher.resolved = true; }
      _activatePitcher(pitcherIdx, now);
      pitcherIdx++;
    }
    _processRep(activePitcher, testedAnklePos, standingStable, now, _resolvePitcherHit, _resolvePitcherFault);

    if (pitcherIdx >= pitcherSchedule.length && (!activePitcher || activePitcher.resolved)) {
      mode = 'idle';
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanCirclesCompleted * GAME.PTS_BASE));
    const bonusScore = pitcherRingsCollected * GAME.PTS_RING + pitcherTurnCirclesCompleted * GAME.PTS_PITCHER_TURN;
    return {
      legTested: cal ? cal.legTested : 'left',
      cleanCirclesCompleted, circlesIncompleteOrStandingLegUnstable,
      pitcherRingsCollected, pitcherTurnCirclesCompleted,
      longestCleanStreak, consecutiveMissedRingWindows: longestWindowMissRun,
      baseScore, bonusScore,
    };
  }

  function _endGame() {
    running = false;
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase);
    if (activePitcher && !activePitcher.resolved) { activePitcher.resolved = true; }
    playCompleteChime();
    speak('The dance is done. Your leg control is getting stronger.', 'high');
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
    let testedAnklePos: Vec2 = testedAnkleEma.primed
      ? { x: testedAnkleEma.x, y: testedAnkleEma.y }
      : { x: cal.testedAnkleRest.x, y: cal.testedAnkleRest.y };

    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      roles = _getRoles(lm);
      if (roles) {
        const testedAnkle = cal.legTested === 'left' ? roles.leftAnkle : roles.rightAnkle;
        const standingAnkle = cal.legTested === 'left' ? roles.rightAnkle : roles.leftAnkle;
        const standingKnee = cal.legTested === 'left' ? roles.rightKnee : roles.leftKnee;

        if (!testedAnkleEma.primed) {
          testedAnkleEma.x = testedAnkle.x; testedAnkleEma.y = testedAnkle.y;
          standingAnkleEma.x = standingAnkle.x; standingAnkleEma.y = standingAnkle.y;
          standingKneeEma.x = standingKnee.x; standingKneeEma.y = standingKnee.y;
          testedAnkleEma.primed = true; standingAnkleEma.primed = true; standingKneeEma.primed = true;
        } else {
          testedAnkleEma.x = GAME.EMA_ANKLE * testedAnkle.x + (1 - GAME.EMA_ANKLE) * testedAnkleEma.x;
          testedAnkleEma.y = GAME.EMA_ANKLE * testedAnkle.y + (1 - GAME.EMA_ANKLE) * testedAnkleEma.y;
          standingAnkleEma.x = GAME.EMA_ANKLE * standingAnkle.x + (1 - GAME.EMA_ANKLE) * standingAnkleEma.x;
          standingAnkleEma.y = GAME.EMA_ANKLE * standingAnkle.y + (1 - GAME.EMA_ANKLE) * standingAnkleEma.y;
          standingKneeEma.x = GAME.EMA_ANKLE * standingKnee.x + (1 - GAME.EMA_ANKLE) * standingKneeEma.x;
          standingKneeEma.y = GAME.EMA_ANKLE * standingKnee.y + (1 - GAME.EMA_ANKLE) * standingKneeEma.y;
        }
        testedAnklePos = { x: testedAnkleEma.x, y: testedAnkleEma.y };
      }
    }

    const standingStable = roles ? _standingStable() : false;

    // Pitcher Turn trigger — unconditional, evaluated exactly once at 0:20.
    if (!pitcherChecked && elapsed >= GAME.PITCHER_TURN_START_MS) {
      pitcherChecked = true;
      mode = 'pitcher';
      pitcherStartMs = now;
      sfxPitcherTurnStart();
      speak('The Pitcher Turn — circle fast, but still controlled.', 'high');
    }

    const active = mode === 'pitcher' ? activePitcher : activeBase;

    if (mode === 'base') {
      _processBase(testedAnklePos, standingStable, now, elapsed);
    } else if (mode === 'pitcher') {
      _processPitcher(testedAnklePos, standingStable, now, elapsed);
    }

    if (active && !active.resolved) {
      const windowFrac = Math.max(0, 1 - (now - active.startMs) / (active.deadlineMs - active.startMs));
      drawCircleTarget(ctx, w, h, cal.ringCenter, cal.ringRadius, cal.outwardSign, active.phase, windowFrac);
    }

    drawStandingLegIndicator(ctx, w, h,
      standingAnkleEma.primed ? { x: standingAnkleEma.x, y: standingAnkleEma.y } : cal.standingAnkleRest,
      standingStable);

    const cueFade = pitcherStartMs > 0 ? Math.max(0, 1 - (now - pitcherStartMs) / PITCHER_CUE_MS) : 0;
    drawPitcherBalanceCue(ctx, w, h, mode === 'pitcher' || cueFade > 0);

    drawAnkletTally(ctx, w, pitcherRingsCollected, GAME.MAX_RINGS);
    const circleLabel = mode === 'pitcher' || (mode === 'idle' && elapsed < GAME.PITCHER_TURN_END_MS)
      ? `Pitcher Turn · ${pitcherTurnCirclesCompleted}/${GAME.PITCHER_TURN_COUNT}`
      : `Circle ${Math.min(cleanCirclesCompleted + circlesIncompleteOrStandingLegUnstable, GAME.BASE_CIRCLE_COUNT)}/${GAME.BASE_CIRCLE_COUNT}`;
    drawProgressLabel(ctx, w, h, circleLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      circlesText: `${cleanCirclesCompleted}/${GAME.BASE_CIRCLE_COUNT}`,
      streakText: `${cleanStreak}`,
      ringsText: `${pitcherRingsCollected}/${GAME.MAX_RINGS}`,
      pitcherTurnActive: mode === 'pitcher',
    });
  }

  return {
    startGame(calData: CalibrationData) {
      running = true;
      startTime = performance.now();
      cal = calData;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s', circlesText: `0/${GAME.BASE_CIRCLE_COUNT}`,
        streakText: '0', ringsText: `0/${GAME.MAX_RINGS}`, pitcherTurnActive: false,
      });

      speak('Trace your straight leg forward, up, back and down through the glowing ring.', 'high');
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
