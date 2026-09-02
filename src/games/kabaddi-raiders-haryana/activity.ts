// activity.ts — The Kabaddi Raiders of Haryana: tuck scheduler, hip-curl
// knee-to-chest travel detection with a shoulder-grounded gate, streak
// tracking, and the unconditional Final Raid.
//
// 30-second round. A hard counter of 20 base tuck opportunities is scheduled
// across [0, ~18.5s) — the 2.1s/1.7s/1.3s cadence numbers in the build spec
// §4.5 are pacing flavour only, not a formula this scheduler derives its
// count from (the spec's own note: "roughly 20 reps" already matches the
// required count) — a hard counter is still used for the same consistency
// reason as every sibling game in this program.
//
// Each tuck is a two-part gate (§4.2): RISE — the knees curl up toward the
// chest until they cross the glowing marker's height, tracked continuously
// against a shoulder-grounded tolerance so a rocking upper body flags the
// rep as momentum-assisted — then LOWER — the knees return close to their
// resting height with control. Only completing both parts within the
// scheduled window, without a momentum fault, scores a clean tuck.
//
// At exactly 0:20 the Final Raid fires UNCONDITIONALLY — 8 rapid tucks over
// 8 seconds, one every ~1 second, each worth more than a normal tuck.

import {
  drawSkeleton, drawKneeMarker, drawShoulderGroundedIndicator, drawRaidPointHUD,
  drawFinalRaidFlash, drawTuckProgressLabel,
} from './ui';
import {
  sfxMarkerAppear, sfxTuckScored, sfxMomentumFault, sfxRaidPointCollected,
  sfxFinalRaidStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  LandmarkRoles, Vec2,
} from './types';

const GAME = {
  DURATION_MS: 30000,
  FINAL_RAID_START_MS: 20000,
  FINAL_RAID_END_MS: 28000,
  BASE_TUCK_COUNT: 20,
  STREAK_WINDOW: 5,
  MAX_RAID_POINTS: 4,
  FINAL_RAID_TUCK_COUNT: 8,
  PTS_BASE: 6,
  PTS_RAID_POINT: 5,
  PTS_FINAL_RAID: 8,
  VIS_MIN: 0.4,
  RISE_WINDOW_FIRST: 2200,
  LOWER_WINDOW_MS: 900,
  FINAL_RAID_RISE_WINDOW_FIRST: 1000,
  FINAL_RAID_RISE_WINDOW_LAST: 750,
  FINAL_RAID_LOWER_WINDOW_MS: 500,
  FINAL_RAID_FLASH_MS: 900,
  EMA_LIMB: 0.5,
};

interface ScheduledTuck { timeMs: number; windowMs: number; }
interface ActiveTuck {
  idx: number;
  startMs: number;
  deadlineMs: number;
  phase: 'RISE' | 'LOWER';
  phaseStartMs: number;
  lowerDeadlineMs: number;
  resolved: boolean;
  shoulderFaulted: boolean;
}

function _buildBaseSchedule(): ScheduledTuck[] {
  const n = GAME.BASE_TUCK_COUNT;
  const start = 500;
  const end = GAME.FINAL_RAID_START_MS - 1500;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * Math.pow(frac, 0.85)));
  }

  const out: ScheduledTuck[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.RISE_WINDOW_FIRST + 300;
    const gap = nextT - times[i];
    const windowMs = Math.max(900, Math.min(GAME.RISE_WINDOW_FIRST, Math.round(gap * 0.85)));
    out.push({ timeMs: times[i], windowMs });
  }
  return out;
}

function _buildFinalRaidSchedule(): ScheduledTuck[] {
  const n = GAME.FINAL_RAID_TUCK_COUNT;
  const span = GAME.FINAL_RAID_END_MS - GAME.FINAL_RAID_START_MS;
  const out: ScheduledTuck[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.FINAL_RAID_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(
      GAME.FINAL_RAID_RISE_WINDOW_FIRST + (GAME.FINAL_RAID_RISE_WINDOW_LAST - GAME.FINAL_RAID_RISE_WINDOW_FIRST) * frac,
    );
    out.push({ timeMs: t, windowMs });
  }
  return out;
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

export interface ActivityEngine {
  startGame: (calData: CalibrationData) => void;
  stop:      () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running   = false;
  let startTime = 0;
  let cal: CalibrationData | null = null;

  const limbEma = {
    kneeX: 0, kneeY: 0, shoulderX: 0, shoulderY: 0,
    primed: false,
  };

  let baseSchedule: ScheduledTuck[] = [];
  let baseIdx = 0;
  let activeBase: ActiveTuck | null = null;

  let finalRaidSchedule: ScheduledTuck[] = [];
  let finalRaidIdx = 0;
  let activeFinalRaid: ActiveTuck | null = null;
  let mode: 'base' | 'final-raid' | 'idle' = 'base';
  let finalRaidChecked = false;
  let finalRaidFlashStartMs = 0;

  let cleanTucksCompleted = 0;
  let tucksIncompleteOrMomentumAssisted = 0;
  let raidPointsCollected = 0;
  let finalRaidTucksCompleted = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let lastResolveMs = -9999;
  let isPoseLost = false;

  function _resetState() {
    limbEma.kneeX = limbEma.kneeY = limbEma.shoulderX = limbEma.shoulderY = 0;
    limbEma.primed = false;

    baseSchedule = _buildBaseSchedule();
    finalRaidSchedule = _buildFinalRaidSchedule();
    baseIdx = 0; activeBase = null;
    finalRaidIdx = 0; activeFinalRaid = null;
    mode = 'base'; finalRaidChecked = false; finalRaidFlashStartMs = 0;

    cleanTucksCompleted = 0; tucksIncompleteOrMomentumAssisted = 0;
    raidPointsCollected = 0; finalRaidTucksCompleted = 0;

    cleanStreak = 0; longestCleanStreak = 0;
    segmentCount = 0; windowMissRun = 0; longestWindowMissRun = 0;

    lastResolveMs = -9999;
    isPoseLost = false;
  }

  function _breakStreak() {
    cleanStreak = 0;
    segmentCount = 0;
    windowMissRun++;
    if (windowMissRun > longestWindowMissRun) longestWindowMissRun = windowMissRun;
  }

  function _onCleanTuck() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (raidPointsCollected < GAME.MAX_RAID_POINTS) {
        raidPointsCollected++;
        sfxRaidPointCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _markPos(): Vec2 {
    if (!cal) return { x: 0, y: 0 };
    return { x: cal.kneeMid.x, y: cal.targetKneeY };
  }

  function _activateBase(idx: number, now: number) {
    activeBase = {
      idx, startMs: now, deadlineMs: now + baseSchedule[idx].windowMs,
      phase: 'RISE', phaseStartMs: now, lowerDeadlineMs: 0, resolved: false, shoulderFaulted: false,
    };
    sfxMarkerAppear();
  }

  function _resolveBaseClean(a: ActiveTuck, now: number) {
    if (a.shoulderFaulted) {
      tucksIncompleteOrMomentumAssisted++;
      sfxMomentumFault();
      speak('Keep your shoulders down', 'normal');
      _breakStreak();
    } else {
      cleanTucksCompleted++;
      sfxTuckScored();
      _onCleanTuck();
    }
    lastResolveMs = now;
    a.resolved = true;
  }

  function _resolveBaseFault(a: ActiveTuck, now: number) {
    tucksIncompleteOrMomentumAssisted++;
    _breakStreak();
    sfxMomentumFault();
    lastResolveMs = now;
    a.resolved = true;
  }

  function _processBase(kneePos: Vec2 | null, shoulderY: number | null, now: number, elapsed: number) {
    if (!cal) return;
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase, now);
      _activateBase(baseIdx, now);
      baseIdx++;
    }
    const a = activeBase;
    if (!a || a.resolved) return;

    if (!kneePos || shoulderY === null) {
      const deadline = a.phase === 'RISE' ? a.deadlineMs : a.lowerDeadlineMs;
      if (now >= deadline) _resolveBaseFault(a, now);
      return;
    }

    if (shoulderY <= cal.restShoulderY - cal.shoulderLiftTol) a.shoulderFaulted = true;

    if (a.phase === 'RISE') {
      if (kneePos.y <= cal.targetKneeY) {
        a.phase = 'LOWER';
        a.phaseStartMs = now;
        a.lowerDeadlineMs = now + GAME.LOWER_WINDOW_MS;
        return;
      }
      if (now >= a.deadlineMs) { _resolveBaseFault(a, now); return; }
    } else {
      const lowered = kneePos.y >= cal.restKneeY - cal.lowerToleranceY;
      if (lowered) { _resolveBaseClean(a, now); return; }
      if (now >= a.lowerDeadlineMs) { _resolveBaseFault(a, now); return; }
    }
  }

  function _activateFinalRaid(idx: number, now: number) {
    activeFinalRaid = {
      idx, startMs: now, deadlineMs: now + finalRaidSchedule[idx].windowMs,
      phase: 'RISE', phaseStartMs: now, lowerDeadlineMs: 0, resolved: false, shoulderFaulted: false,
    };
    sfxMarkerAppear();
  }

  function _processFinalRaid(kneePos: Vec2 | null, shoulderY: number | null, now: number, elapsed: number) {
    if (!cal || mode !== 'final-raid') return;
    while (finalRaidIdx < finalRaidSchedule.length && finalRaidSchedule[finalRaidIdx].timeMs <= elapsed) {
      if (activeFinalRaid && !activeFinalRaid.resolved) activeFinalRaid.resolved = true;
      _activateFinalRaid(finalRaidIdx, now);
      finalRaidIdx++;
    }
    const a = activeFinalRaid;
    if (a && !a.resolved && kneePos && shoulderY !== null) {
      if (shoulderY <= cal.restShoulderY - cal.shoulderLiftTol) a.shoulderFaulted = true;

      if (a.phase === 'RISE') {
        if (kneePos.y <= cal.targetKneeY) {
          a.phase = 'LOWER';
          a.phaseStartMs = now;
          a.lowerDeadlineMs = now + GAME.FINAL_RAID_LOWER_WINDOW_MS;
        } else if (now >= a.deadlineMs) {
          a.resolved = true;
        }
      } else {
        const lowered = kneePos.y >= cal.restKneeY - cal.lowerToleranceY;
        if (lowered) {
          if (!a.shoulderFaulted) {
            finalRaidTucksCompleted++;
            sfxTuckScored();
            lastResolveMs = now;
          } else {
            sfxMomentumFault();
          }
          a.resolved = true;
        } else if (now >= a.lowerDeadlineMs) {
          a.resolved = true;
        }
      }
    } else if (a && !a.resolved && now >= (a.phase === 'RISE' ? a.deadlineMs : a.lowerDeadlineMs)) {
      a.resolved = true;
    }
    if (finalRaidIdx >= finalRaidSchedule.length && (!activeFinalRaid || activeFinalRaid.resolved)) {
      mode = 'idle';
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanTucksCompleted * GAME.PTS_BASE));
    const bonusScore = raidPointsCollected * GAME.PTS_RAID_POINT + finalRaidTucksCompleted * GAME.PTS_FINAL_RAID;
    return {
      cleanTucksCompleted, tucksIncompleteOrMomentumAssisted,
      raidPointsCollected, finalRaidTucksCompleted,
      longestCleanStreak, consecutiveMissedRaidPointWindows: longestWindowMissRun,
      baseScore, bonusScore,
    };
  }

  function _endGame() {
    running = false;
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('The raid is complete. A clean tuck, tight and true.', 'high');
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

    let kneePos: Vec2 | null = null;
    let shoulderY: number | null = null;
    let shoulderX = cal.shoulderMid.x;

    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      const roles = _getRoles(lm);
      if (roles) {
        const rawKneeX = (roles.leftKnee.x + roles.rightKnee.x) / 2;
        const rawKneeY = (roles.leftKnee.y + roles.rightKnee.y) / 2;
        const rawShoulderX = (roles.leftShoulder.x + roles.rightShoulder.x) / 2;
        const rawShoulderY = (roles.leftShoulder.y + roles.rightShoulder.y) / 2;

        if (!limbEma.primed) {
          limbEma.kneeX = rawKneeX; limbEma.kneeY = rawKneeY;
          limbEma.shoulderX = rawShoulderX; limbEma.shoulderY = rawShoulderY;
          limbEma.primed = true;
        } else {
          const a = GAME.EMA_LIMB;
          limbEma.kneeX = a * rawKneeX + (1 - a) * limbEma.kneeX;
          limbEma.kneeY = a * rawKneeY + (1 - a) * limbEma.kneeY;
          limbEma.shoulderX = a * rawShoulderX + (1 - a) * limbEma.shoulderX;
          limbEma.shoulderY = a * rawShoulderY + (1 - a) * limbEma.shoulderY;
        }
        kneePos = { x: limbEma.kneeX, y: limbEma.kneeY };
        shoulderY = limbEma.shoulderY;
        shoulderX = limbEma.shoulderX;
      }
    }

    // Final Raid trigger — unconditional, evaluated exactly once at 0:20.
    if (!finalRaidChecked && elapsed >= GAME.FINAL_RAID_START_MS) {
      finalRaidChecked = true;
      mode = 'final-raid';
      finalRaidFlashStartMs = now;
      sfxFinalRaidStart();
      speak('The clock winds down! Tuck fast — the Final Raid is here!', 'high');
    }

    const activeTuck = mode === 'final-raid' ? activeFinalRaid : mode === 'base' ? activeBase : null;

    if (mode === 'base') {
      _processBase(kneePos, shoulderY, now, elapsed);
    } else if (mode === 'final-raid') {
      _processFinalRaid(kneePos, shoulderY, now, elapsed);
    }

    if (activeTuck && !activeTuck.resolved && cal) {
      const deadline = activeTuck.phase === 'RISE' ? activeTuck.deadlineMs : activeTuck.lowerDeadlineMs;
      const windowFrac = Math.max(0, 1 - (now - activeTuck.phaseStartMs) / Math.max(1, deadline - activeTuck.phaseStartMs));
      const flashAlpha = now - lastResolveMs < 250 ? Math.max(0, 1 - (now - lastResolveMs) / 250) : 0;
      const mark = _markPos();
      drawKneeMarker(ctx, w, h, mark.x, mark.y, cal.markRadius, activeTuck.phase, windowFrac, flashAlpha);
    }

    if (shoulderY !== null) {
      const grounded = shoulderY > cal.restShoulderY - cal.shoulderLiftTol;
      drawShoulderGroundedIndicator(ctx, w, h, shoulderX, shoulderY, grounded);
    }

    const finalRaidFade = finalRaidFlashStartMs > 0 ? Math.max(0, 1 - (now - finalRaidFlashStartMs) / GAME.FINAL_RAID_FLASH_MS) : 0;
    if (finalRaidFade > 0) drawFinalRaidFlash(ctx, w, h, finalRaidFade);

    drawRaidPointHUD(ctx, w, raidPointsCollected, GAME.MAX_RAID_POINTS);
    const tuckLabel = mode === 'final-raid' || (mode === 'idle' && elapsed < GAME.FINAL_RAID_END_MS)
      ? `Final Raid · ${finalRaidTucksCompleted}/${GAME.FINAL_RAID_TUCK_COUNT}`
      : `Tuck ${Math.min(cleanTucksCompleted + tucksIncompleteOrMomentumAssisted, GAME.BASE_TUCK_COUNT)}/${GAME.BASE_TUCK_COUNT}`;
    drawTuckProgressLabel(ctx, w, h, tuckLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      tucksText: `${cleanTucksCompleted}/${GAME.BASE_TUCK_COUNT}`,
      streakText: `${cleanStreak}`,
      raidPointsText: `${raidPointsCollected}/${GAME.MAX_RAID_POINTS}`,
      finalRaidActive: mode === 'final-raid',
    });
  }

  return {
    startGame(calData: CalibrationData) {
      running = true;
      startTime = performance.now();
      cal = calData;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s', tucksText: `0/${GAME.BASE_TUCK_COUNT}`,
        streakText: '0', raidPointsText: `0/${GAME.MAX_RAID_POINTS}`, finalRaidActive: false,
      });

      speak('The raid begins. Curl your knees up to the marker, then lower with control — keep your shoulders down.', 'high');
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
