// activity.ts — The Hornbill Watch: sighting scheduler, upward-tilt +
// centre-return detection via nose/ear/shoulder landmarks, streak tracking,
// and the unconditional Flock Pass.
//
// 30-second round. A hard counter of 20 base sighting opportunities is
// scheduled across [0, ~18.5s) — the 2.1s/1.7s/1.3s cadence numbers in the
// build spec §4.5 are pacing flavour only, not a formula this scheduler
// derives its count from (the spec's own note: "roughly 20 sightings"
// already matches the required count) — a hard counter is still used for the
// same consistency reason as every sibling game in this program.
//
// Each sighting is a two-part gate (§4.2): UP — the head tilts fully upward,
// past the neutral gap threshold, without a side-lean — then RETURN — the
// head comes back close to centre, again without a side-lean. Only
// completing both parts within the scheduled window, with no side-lean at
// the moment either part resolves, scores a clean sighting.
//
// At exactly 0:20 the Flock Pass fires UNCONDITIONALLY — 8 rapid sightings
// over 8 seconds, one every ~1 second, each worth more than a normal
// sighting and gated by a tighter side-lean tolerance.

import {
  drawSkeleton, drawHornbillSilhouette, drawTiltGauge, drawSideLeanFaultLight,
  drawFeatherTally, drawFlockPassOverlay, drawTiltProgressLabel,
} from './ui';
import {
  sfxSilhouetteAppear, sfxTiltScored, sfxSideLeanFault, sfxSightingCollected,
  sfxFlockPassStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, Baseline, RawGameData, HUDState, FrameCallback,
  LandmarkRoles,
} from './types';

const GAME = {
  DURATION_MS: 30000,
  FLOCK_START_MS: 20000,
  FLOCK_END_MS: 28000,
  BASE_TILT_COUNT: 20,
  STREAK_WINDOW: 5,
  MAX_FEATHERS: 4,
  FLOCK_TILT_COUNT: 8,
  PTS_BASE: 6,
  PTS_FEATHER: 5,
  PTS_FLOCK: 8,
  VIS_MIN: 0.4,
  UP_WINDOW_FIRST: 2200,
  RETURN_WINDOW_MS: 900,
  FLOCK_UP_WINDOW_FIRST: 1000,
  FLOCK_UP_WINDOW_LAST: 750,
  FLOCK_RETURN_WINDOW_MS: 500,
  FLOCK_FLASH_MS: 900,
  SIDE_LEAN_TOL_K: 0.16,        // fraction of shoulderW
  FLOCK_SIDE_LEAN_TOL_K: 0.09,  // tighter — "precisely centred" (§4.4)
  EMA_NOSE: 0.5,
};

interface ScheduledTilt { timeMs: number; windowMs: number; }
interface ActiveTilt {
  idx: number;
  startMs: number;
  deadlineMs: number;      // UP-phase deadline
  phase: 'UP' | 'RETURN';
  phaseStartMs: number;
  returnDeadlineMs: number;
  resolved: boolean;
  heightFrac: number;      // cosmetic silhouette height — no scoring effect
}

function _buildBaseSchedule(): ScheduledTilt[] {
  const n = GAME.BASE_TILT_COUNT;
  const start = 500;
  const end = GAME.FLOCK_START_MS - 1500;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * Math.pow(frac, 0.85)));
  }

  const out: ScheduledTilt[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.UP_WINDOW_FIRST + 300;
    const gap = nextT - times[i];
    const windowMs = Math.max(900, Math.min(GAME.UP_WINDOW_FIRST, Math.round(gap * 0.85)));
    out.push({ timeMs: times[i], windowMs });
  }
  return out;
}

function _buildFlockSchedule(): ScheduledTilt[] {
  const n = GAME.FLOCK_TILT_COUNT;
  const span = GAME.FLOCK_END_MS - GAME.FLOCK_START_MS;
  const out: ScheduledTilt[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.FLOCK_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(
      GAME.FLOCK_UP_WINDOW_FIRST + (GAME.FLOCK_UP_WINDOW_LAST - GAME.FLOCK_UP_WINDOW_FIRST) * frac,
    );
    out.push({ timeMs: t, windowMs });
  }
  return out;
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const nose = lm[0], le = lm[7], re = lm[8], ls = lm[11], rs = lm[12];
  if (![nose, le, re, ls, rs].every(vis)) return null;
  return { nose, leftEar: le, rightEar: re, leftShoulder: ls, rightShoulder: rs };
}

function _randomHeightFrac(): number {
  return 0.08 + Math.random() * 0.14;
}

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (rawData: RawGameData) => void;
}

export interface ActivityEngine {
  startGame: (baseline: Baseline) => void;
  stop: () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running = false;
  let startTime = 0;
  let bl: Baseline | null = null;

  const noseYEma = { y: 0, primed: false };

  let baseSchedule: ScheduledTilt[] = [];
  let baseIdx = 0;
  let activeBase: ActiveTilt | null = null;

  let flockSchedule: ScheduledTilt[] = [];
  let flockIdx = 0;
  let activeFlock: ActiveTilt | null = null;
  let mode: 'base' | 'flock' | 'idle' = 'base';
  let flockChecked = false;
  let flockFlashStartMs = 0;

  let cleanTiltsCompleted = 0;
  let tiltsIncompleteOrSideLean = 0;
  let featherSightingsCollected = 0;
  let flockPassTiltsCompleted = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let lastResolveMs = -9999;
  let prevSideLean = false;
  let isPoseLost = false;

  function _resetState() {
    noseYEma.y = 0; noseYEma.primed = false;

    baseSchedule = _buildBaseSchedule();
    flockSchedule = _buildFlockSchedule();
    baseIdx = 0; activeBase = null;
    flockIdx = 0; activeFlock = null;
    mode = 'base'; flockChecked = false; flockFlashStartMs = 0;

    cleanTiltsCompleted = 0; tiltsIncompleteOrSideLean = 0;
    featherSightingsCollected = 0; flockPassTiltsCompleted = 0;

    cleanStreak = 0; longestCleanStreak = 0;
    segmentCount = 0; windowMissRun = 0; longestWindowMissRun = 0;

    lastResolveMs = -9999;
    prevSideLean = false;
    isPoseLost = false;
  }

  function _breakStreak() {
    cleanStreak = 0;
    segmentCount = 0;
    windowMissRun++;
    if (windowMissRun > longestWindowMissRun) longestWindowMissRun = windowMissRun;
  }

  function _onCleanTilt() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (featherSightingsCollected < GAME.MAX_FEATHERS) {
        featherSightingsCollected++;
        sfxSightingCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _activateBase(idx: number, now: number) {
    const s = baseSchedule[idx];
    activeBase = {
      idx, startMs: now, deadlineMs: now + s.windowMs, phase: 'UP',
      phaseStartMs: now, returnDeadlineMs: 0, resolved: false, heightFrac: _randomHeightFrac(),
    };
    sfxSilhouetteAppear();
  }

  function _resolveBaseClean(a: ActiveTilt, now: number) {
    cleanTiltsCompleted++;
    _onCleanTilt();
    sfxTiltScored();
    lastResolveMs = now;
    a.resolved = true;
  }

  function _resolveBaseFault(a: ActiveTilt, now: number) {
    tiltsIncompleteOrSideLean++;
    _breakStreak();
    lastResolveMs = now;
    a.resolved = true;
  }

  function _processBase(roles: LandmarkRoles | null, sideLean: boolean, now: number, elapsed: number) {
    if (!bl) return;
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase, now);
      _activateBase(baseIdx, now);
      baseIdx++;
    }
    const a = activeBase;
    if (!a || a.resolved) return;
    if (!roles) {
      const deadline = a.phase === 'UP' ? a.deadlineMs : a.returnDeadlineMs;
      if (now >= deadline) _resolveBaseFault(a, now);
      return;
    }

    const gap = _gapNow(roles);

    if (a.phase === 'UP') {
      const isUp = (gap - bl.noseGapNeutral) > bl.upReach;
      if (isUp && !sideLean) {
        a.phase = 'RETURN';
        a.phaseStartMs = now;
        a.returnDeadlineMs = now + GAME.RETURN_WINDOW_MS;
        return;
      }
      if (now >= a.deadlineMs) { _resolveBaseFault(a, now); return; }
    } else {
      const isBack = Math.abs(gap - bl.noseGapNeutral) < bl.returnTolerance;
      if (isBack && !sideLean) { _resolveBaseClean(a, now); return; }
      if (now >= a.returnDeadlineMs) { _resolveBaseFault(a, now); return; }
    }
  }

  function _activateFlock(idx: number, now: number) {
    const s = flockSchedule[idx];
    activeFlock = {
      idx, startMs: now, deadlineMs: now + s.windowMs, phase: 'UP',
      phaseStartMs: now, returnDeadlineMs: 0, resolved: false, heightFrac: _randomHeightFrac(),
    };
    sfxSilhouetteAppear();
  }

  function _processFlock(roles: LandmarkRoles | null, sideLeanTight: boolean, now: number, elapsed: number) {
    if (!bl || mode !== 'flock') return;
    while (flockIdx < flockSchedule.length && flockSchedule[flockIdx].timeMs <= elapsed) {
      if (activeFlock && !activeFlock.resolved) activeFlock.resolved = true;
      _activateFlock(flockIdx, now);
      flockIdx++;
    }
    const a = activeFlock;
    if (a && !a.resolved && roles) {
      const gap = _gapNow(roles);
      if (a.phase === 'UP') {
        const isUp = (gap - bl.noseGapNeutral) > bl.upReach;
        if (isUp && !sideLeanTight) {
          a.phase = 'RETURN';
          a.phaseStartMs = now;
          a.returnDeadlineMs = now + GAME.FLOCK_RETURN_WINDOW_MS;
        } else if (now >= a.deadlineMs) {
          a.resolved = true;
        }
      } else {
        const isBack = Math.abs(gap - bl.noseGapNeutral) < bl.returnTolerance;
        if (isBack && !sideLeanTight) {
          flockPassTiltsCompleted++;
          sfxTiltScored();
          lastResolveMs = now;
          a.resolved = true;
        } else if (now >= a.returnDeadlineMs) {
          a.resolved = true;
        }
      }
    } else if (a && !a.resolved && now >= (a.phase === 'UP' ? a.deadlineMs : a.returnDeadlineMs)) {
      a.resolved = true;
    }
    if (flockIdx >= flockSchedule.length && (!activeFlock || activeFlock.resolved)) {
      mode = 'idle';
    }
  }

  function _gapNow(roles: LandmarkRoles): number {
    const rawShoulderMidY = (roles.leftShoulder.y + roles.rightShoulder.y) / 2;
    const rawNoseY = roles.nose.y;
    if (!noseYEma.primed) { noseYEma.y = rawNoseY; noseYEma.primed = true; }
    else { noseYEma.y = GAME.EMA_NOSE * rawNoseY + (1 - GAME.EMA_NOSE) * noseYEma.y; }
    return rawShoulderMidY - noseYEma.y;
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanTiltsCompleted * GAME.PTS_BASE));
    const bonusScore = featherSightingsCollected * GAME.PTS_FEATHER + flockPassTiltsCompleted * GAME.PTS_FLOCK;
    return {
      cleanTiltsCompleted, tiltsIncompleteOrSideLean,
      featherSightingsCollected, flockPassTiltsCompleted,
      longestCleanStreak, consecutiveMissedSightingWindows: longestWindowMissRun,
      baseScore, bonusScore,
    };
  }

  function _endGame() {
    running = false;
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('The last hornbill clears the tree line. A clean, quiet log, right to the end.', 'high');
    callbacks.onComplete(_getRawData());
  }

  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!running || !bl) return;

    const now = performance.now();
    const elapsed = now - startTime;

    if (elapsed >= GAME.DURATION_MS) { _endGame(); return; }

    if (!lm && !isPoseLost) { isPoseLost = true; callbacks.onPoseLost(true); }
    else if (lm && isPoseLost) { isPoseLost = false; callbacks.onPoseLost(false); }

    ctx.clearRect(0, 0, w, h);

    let roles: LandmarkRoles | null = null;
    let sideLean = false;
    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      roles = _getRoles(lm);
      if (roles) {
        const earLevel = roles.leftEar.y - roles.rightEar.y;
        const tolK = mode === 'flock' ? GAME.FLOCK_SIDE_LEAN_TOL_K : GAME.SIDE_LEAN_TOL_K;
        sideLean = Math.abs(earLevel - bl.earLevelBaseline) > bl.shoulderW * tolK;
      }
    }

    if (sideLean && !prevSideLean) sfxSideLeanFault();
    prevSideLean = sideLean;

    // The Flock Pass — evaluated exactly once, unconditionally, at 0:20.
    if (!flockChecked && elapsed >= GAME.FLOCK_START_MS) {
      flockChecked = true;
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase, now);
      mode = 'flock';
      flockFlashStartMs = now;
      sfxFlockPassStart();
      speak('The flock is overhead! Tilt fast and centred — the Flock Pass is here!', 'high');
    }

    const activeTilt = mode === 'flock' ? activeFlock : mode === 'base' ? activeBase : null;

    if (mode === 'base') {
      _processBase(roles, sideLean, now, elapsed);
    } else if (mode === 'flock') {
      _processFlock(roles, sideLean, now, elapsed);
    }

    if (activeTilt && !activeTilt.resolved && bl) {
      const deadline = activeTilt.phase === 'UP' ? activeTilt.deadlineMs : activeTilt.returnDeadlineMs;
      const windowFrac = Math.max(0, 1 - (now - activeTilt.phaseStartMs) / Math.max(1, deadline - activeTilt.phaseStartMs));
      const flashAlpha = now - lastResolveMs < 250 ? Math.max(0, 1 - (now - lastResolveMs) / 250) : 0;
      drawHornbillSilhouette(ctx, w, h, activeTilt.heightFrac, activeTilt.phase, windowFrac, flashAlpha);

      if (roles) {
        const gap = _gapNow(roles);
        const needleFrac = Math.max(0, Math.min(1, (gap - bl.noseGapNeutral) / (bl.upReach * 1.4)));
        drawTiltGauge(ctx, w, h, needleFrac, activeTilt.phase);
      }
    }

    const flockFade = flockFlashStartMs > 0 && mode === 'flock'
      ? Math.max(0, 1 - (now - flockFlashStartMs) / GAME.FLOCK_FLASH_MS)
      : 0;
    if (mode === 'flock') drawFlockPassOverlay(ctx, w, h, now, flockFade);

    drawSideLeanFaultLight(ctx, w * 0.5, h * 0.9, !!roles && sideLean);
    drawFeatherTally(ctx, w, featherSightingsCollected, GAME.MAX_FEATHERS);

    const label = mode === 'flock' || (mode === 'idle' && elapsed < GAME.FLOCK_END_MS)
      ? `Flock Pass · ${flockPassTiltsCompleted}/${GAME.FLOCK_TILT_COUNT}`
      : `Sighting ${Math.min(cleanTiltsCompleted + tiltsIncompleteOrSideLean, GAME.BASE_TILT_COUNT)}/${GAME.BASE_TILT_COUNT}`;
    drawTiltProgressLabel(ctx, w, h, label);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      tiltsText: `${cleanTiltsCompleted}/${GAME.BASE_TILT_COUNT}`,
      streakText: `${cleanStreak}`,
      feathersText: `${featherSightingsCollected}/${GAME.MAX_FEATHERS}`,
      flockPassActive: mode === 'flock',
    });
  }

  return {
    startGame(baseline: Baseline) {
      running = true;
      startTime = performance.now();
      bl = baseline;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s', tiltsText: `0/${GAME.BASE_TILT_COUNT}`,
        streakText: '0', feathersText: `0/${GAME.MAX_FEATHERS}`, flockPassActive: false,
      });

      speak('Tilt your head fully upward to spot the hornbill, then return to centre — no leaning to either side.', 'high');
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
