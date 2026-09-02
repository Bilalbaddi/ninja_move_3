// activity.ts — The Slate Roofers of Naggar: push scheduler, elbow-lock + small
// shoulder-displacement detection, streak tracking, and the unconditional storm window.
//
// 30-second round. A hard counter of 15 base pushes is scheduled across
// [0, ~18.2s) — the cadence numbers in the build spec §4.5 are pacing flavour
// only, not a formula to derive the count from (same convention The Ghat Akhada's
// activity.ts uses for its real-print schedule).
//
// ⚠️ THIS IS NOT GHAT AKHADA'S DEPTH DETECTION. The Ghat Akhada scores elbow
// FLEXION depth (a push-up) — the chest drops a large distance as the elbows bend.
// This game scores the OPPOSITE signal: the elbows must stay locked essentially
// straight throughout, and the small vertical chest movement comes from scapular
// protraction/retraction, not elbow bending. Concretely:
//   - `elbowFaulted` gates on elbow ANGLE staying within GAME.ELBOW_LOCK_TOL_DEG of
//     the calibrated baseline for the whole rep — a push-up's large angle swing trips
//     this immediately.
//   - The DOWN/RISE phase gate below still watches the shoulder-midpoint Y position
//     (same chestPos proxy as Ghat Akhada), but against a MUCH smaller depthY offset
//     (see calibration.ts §GAME.DEPTH_K) — a small, controlled press, not a full dip.
//
// At exactly 0:20, UNCONDITIONALLY (no streak gate, unlike Ghat Akhada's Guru's
// Challenge), the storm window fires: 6 rapid pushes over 8 seconds, same
// elbow-lock + displacement gates, just faster cadence (see build spec §4.4).

import {
  drawSkeleton, drawChestBand, drawElbowLockIndicator, drawShoulderDisplacementGauge,
  drawSlateChipHUD, drawStormOverlay, drawPushProgressLabel,
} from './ui';
import {
  sfxBandAppear, sfxPushScored, sfxElbowBentFault, sfxChipCollected,
  sfxStormWindowStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  LandmarkRoles, Vec2,
} from './types';

const GAME = {
  DURATION_MS:          30000,
  STORM_START_MS:       20000,
  STORM_END_MS:         28000,
  BASE_PUSH_COUNT:          15,
  STORM_PUSH_COUNT:          6,
  STREAK_WINDOW:              5,
  MAX_CHIPS:                  3,
  PTS_BASE:                   8,
  PTS_CHIP:                   5,
  PTS_STORM:                 10,
  VIS_MIN:                  0.4,
  ELBOW_LOCK_TOL_DEG:         18, // max allowed drop from the calibrated baseline elbow
                                   // angle before a rep is flagged as elbow-bent (a
                                   // push-up), not a scapular push.
  WINDOW_MS_BASE_FIRST:     2200,
  STORM_WINDOW_FIRST:       1050,
  STORM_WINDOW_LAST:         750,
  EMA_CHEST:                 0.4,
};

interface ScheduledPush { timeMs: number; windowMs: number; }
interface ActivePush {
  idx: number;
  startMs: number;
  deadlineMs: number;
  phase: 'DOWN' | 'RISE';
  resolved: boolean;
  elbowFaulted: boolean;
}

function _midpt(a: NormalizedLandmark, b: NormalizedLandmark): Vec2 {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function _angleDeg(A: Vec2, B: Vec2, C: Vec2): number {
  const v1 = { x: A.x - B.x, y: A.y - B.y };
  const v2 = { x: C.x - B.x, y: C.y - B.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const mag = Math.sqrt((v1.x * v1.x + v1.y * v1.y) * (v2.x * v2.x + v2.y * v2.y));
  if (mag < 0.0001) return 180;
  return Math.acos(Math.max(-1, Math.min(1, dot / mag))) * 180 / Math.PI;
}

function _buildBaseSchedule(): ScheduledPush[] {
  const n = GAME.BASE_PUSH_COUNT;
  const start = 500;
  // Last base push resolves well before the 0:20 storm window, same no-overlap
  // buffer technique Ghat Akhada's real-print scheduler uses.
  const end = GAME.STORM_START_MS - 1800;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * Math.pow(frac, 0.85)));
  }

  const out: ScheduledPush[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.WINDOW_MS_BASE_FIRST + 200;
    const gap = nextT - times[i];
    const windowMs = Math.max(500, Math.min(GAME.WINDOW_MS_BASE_FIRST, Math.round(gap * 0.7)));
    out.push({ timeMs: times[i], windowMs });
  }
  return out;
}

function _buildStormSchedule(): ScheduledPush[] {
  const n = GAME.STORM_PUSH_COUNT;
  const span = GAME.STORM_END_MS - GAME.STORM_START_MS;
  const out: ScheduledPush[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.STORM_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(GAME.STORM_WINDOW_FIRST + (GAME.STORM_WINDOW_LAST - GAME.STORM_WINDOW_FIRST) * frac);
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

export interface ActivityEngine {
  startGame: (calData: CalibrationData) => void;
  stop:      () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running   = false;
  let startTime = 0;
  let cal: CalibrationData | null = null;

  const chestEma = { x: 0, y: 0, primed: false };

  let baseSchedule: ScheduledPush[] = [];
  let baseIdx = 0;
  let activeBase: ActivePush | null = null;

  let stormSchedule: ScheduledPush[] = [];
  let stormIdx = 0;
  let activeStorm: ActivePush | null = null;
  let stormTriggered = false;
  let mode: 'base' | 'storm' | 'idle' = 'base';

  let cleanPushesCompleted = 0;
  let pushesElbowBentOrTooShallow = 0;
  let slateChipsCollected = 0;
  let stormWindowPushesCompleted = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let isPoseLost = false;

  function _resetState() {
    chestEma.x = 0; chestEma.y = 0; chestEma.primed = false;
    baseSchedule = _buildBaseSchedule();
    stormSchedule = _buildStormSchedule();
    baseIdx = 0; activeBase = null;
    stormIdx = 0; activeStorm = null;
    stormTriggered = false;
    mode = 'base';

    cleanPushesCompleted = 0;
    pushesElbowBentOrTooShallow = 0;
    slateChipsCollected = 0;
    stormWindowPushesCompleted = 0;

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

  function _onCleanBaseRep() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (slateChipsCollected < GAME.MAX_CHIPS) {
        slateChipsCollected++;
        sfxChipCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _activateBase(idx: number, now: number) {
    activeBase = {
      idx, startMs: now, deadlineMs: now + baseSchedule[idx].windowMs,
      phase: 'DOWN', resolved: false, elbowFaulted: false,
    };
    sfxBandAppear();
  }

  function _resolveBaseHit(a: ActivePush) {
    if (a.elbowFaulted) {
      pushesElbowBentOrTooShallow++;
      sfxElbowBentFault();
      speak('Keep those elbows locked', 'normal');
      _breakStreak();
    } else {
      cleanPushesCompleted++;
      sfxPushScored();
      _onCleanBaseRep();
    }
    a.resolved = true;
  }

  function _resolveBaseMiss(a: ActivePush) {
    pushesElbowBentOrTooShallow++;
    _breakStreak();
    a.resolved = true;
  }

  function _processBase(chestPos: Vec2, elbowAngle: number, now: number, elapsed: number) {
    if (!cal) return;
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _resolveBaseMiss(activeBase);
      _activateBase(baseIdx, now);
      baseIdx++;
    }
    const a = activeBase;
    if (!a || a.resolved) return;

    if (elbowAngle < cal.baselineElbowAngle - GAME.ELBOW_LOCK_TOL_DEG) a.elbowFaulted = true;

    if (a.phase === 'DOWN') {
      if (chestPos.y >= cal.depthY) { a.phase = 'RISE'; return; }
      if (now >= a.deadlineMs) { _resolveBaseMiss(a); return; }
    } else {
      if (chestPos.y <= cal.riseY) { _resolveBaseHit(a); return; }
      if (now >= a.deadlineMs) { _resolveBaseMiss(a); return; }
    }
  }

  function _activateStorm(idx: number, now: number) {
    activeStorm = {
      idx, startMs: now, deadlineMs: now + stormSchedule[idx].windowMs,
      phase: 'DOWN', resolved: false, elbowFaulted: false,
    };
    sfxBandAppear();
  }

  function _resolveStormHit(a: ActivePush) {
    if (!a.elbowFaulted) {
      stormWindowPushesCompleted++;
      sfxPushScored();
    } else {
      sfxElbowBentFault();
    }
    a.resolved = true;
  }

  function _resolveStormMiss(a: ActivePush) {
    a.resolved = true;
  }

  function _processStorm(chestPos: Vec2, elbowAngle: number, now: number, elapsed: number) {
    if (!cal) return;
    while (stormIdx < stormSchedule.length && stormSchedule[stormIdx].timeMs <= elapsed) {
      if (activeStorm && !activeStorm.resolved) _resolveStormMiss(activeStorm);
      _activateStorm(stormIdx, now);
      stormIdx++;
    }
    const a = activeStorm;
    if (!a || a.resolved) return;

    if (elbowAngle < cal.baselineElbowAngle - GAME.ELBOW_LOCK_TOL_DEG) a.elbowFaulted = true;

    if (a.phase === 'DOWN') {
      if (chestPos.y >= cal.depthY) { a.phase = 'RISE'; return; }
      if (now >= a.deadlineMs) { _resolveStormMiss(a); return; }
    } else {
      if (chestPos.y <= cal.riseY) { _resolveStormHit(a); return; }
      if (now >= a.deadlineMs) { _resolveStormMiss(a); return; }
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanPushesCompleted * GAME.PTS_BASE));
    const bonusScore = slateChipsCollected * GAME.PTS_CHIP + stormWindowPushesCompleted * GAME.PTS_STORM;
    return {
      cleanPushesCompleted, pushesElbowBentOrTooShallow, slateChipsCollected,
      stormWindowPushesCompleted, longestCleanStreak,
      consecutiveMissedChipWindows: longestWindowMissRun,
      baseScore, bonusScore,
    };
  }

  function _endGame() {
    running = false;
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('The roof holds. Every tile pressed clean, before the storm.', 'high');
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

    let chestPos: Vec2 = { x: chestEma.x, y: chestEma.y };
    let elbowAngle = cal.baselineElbowAngle;
    let elbowLocked = true;

    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      const roles = _getRoles(lm);
      if (roles) {
        const raw = _midpt(roles.leftShoulder, roles.rightShoulder);
        if (!chestEma.primed) {
          chestEma.x = raw.x; chestEma.y = raw.y; chestEma.primed = true;
        } else {
          chestEma.x = GAME.EMA_CHEST * raw.x + (1 - GAME.EMA_CHEST) * chestEma.x;
          chestEma.y = GAME.EMA_CHEST * raw.y + (1 - GAME.EMA_CHEST) * chestEma.y;
        }
        chestPos = { x: chestEma.x, y: chestEma.y };

        const leftElbowAngle  = _angleDeg(roles.leftShoulder,  roles.leftElbow,  roles.leftWrist);
        const rightElbowAngle = _angleDeg(roles.rightShoulder, roles.rightElbow, roles.rightWrist);
        elbowAngle = (leftElbowAngle + rightElbowAngle) / 2;
        elbowLocked = elbowAngle >= cal.baselineElbowAngle - GAME.ELBOW_LOCK_TOL_DEG;
      }
    }

    // Storm window trigger — UNCONDITIONAL at 0:20, unlike Ghat Akhada's streak-gated
    // Guru's Challenge (build spec §4.4: "At 0:20, unconditionally...").
    if (!stormTriggered && elapsed >= GAME.STORM_START_MS) {
      stormTriggered = true;
      mode = 'storm';
      sfxStormWindowStart();
      speak('The wind picks up! Six quick, clean presses before the storm.', 'high');
    }

    if (mode === 'base') {
      _processBase(chestPos, elbowAngle, now, elapsed);
      if (activeBase && !activeBase.resolved && cal) {
        const a = activeBase;
        const windowMs = a.deadlineMs - a.startMs;
        drawChestBand(ctx, w, h, cal.depthY, cal.bandThickness, now - a.startMs, windowMs, a.phase, false);
      }
    } else if (mode === 'storm') {
      _processStorm(chestPos, elbowAngle, now, elapsed);
      if (activeStorm && !activeStorm.resolved && cal) {
        const a = activeStorm;
        const windowMs = a.deadlineMs - a.startMs;
        drawChestBand(ctx, w, h, cal.depthY, cal.bandThickness, now - a.startMs, windowMs, a.phase, false);
      }
      drawStormOverlay(ctx, w, h, (elapsed % 2000) / 2000);
      if (elapsed >= GAME.STORM_END_MS) mode = 'idle';
    }

    drawElbowLockIndicator(ctx, w, h, elbowLocked);
    if (cal) {
      const depthOffset = cal.depthY - cal.chestNeutral.y;
      const displacementFrac = depthOffset > 0 ? (chestPos.y - cal.chestNeutral.y) / depthOffset : 0;
      drawShoulderDisplacementGauge(ctx, w, h, displacementFrac);
    }
    drawSlateChipHUD(ctx, w, slateChipsCollected, GAME.MAX_CHIPS);

    const pushLabel = mode === 'storm'
      ? `Storm · ${stormWindowPushesCompleted}/${GAME.STORM_PUSH_COUNT}`
      : `Push ${Math.min(cleanPushesCompleted + pushesElbowBentOrTooShallow, GAME.BASE_PUSH_COUNT)}/${GAME.BASE_PUSH_COUNT}`;
    drawPushProgressLabel(ctx, w, h, pushLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      pushesText: `${cleanPushesCompleted}/${GAME.BASE_PUSH_COUNT}`,
      streakText: `${cleanStreak}`,
      chipsText: `${slateChipsCollected}/${GAME.MAX_CHIPS}`,
      stormActive: mode === 'storm',
    });
  }

  return {
    startGame(calData: CalibrationData) {
      running = true;
      startTime = performance.now();
      cal = calData;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s', pushesText: `0/${GAME.BASE_PUSH_COUNT}`,
        streakText: '0', chipsText: `0/${GAME.MAX_CHIPS}`, stormActive: false,
      });

      speak('The slates are ready. Press through your shoulder blades — elbows locked, small and controlled.', 'high');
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
