// activity.ts — The Bhangra Kickback: kickback scheduler, hip-extension
// detection, alternating-leg tracking, streak tracking, and the
// unconditional Baisakhi Beat.
//
// 30-second round. A hard counter of 20 base kickback opportunities is
// scheduled across [0, ~18.5s) — the build spec's 2.1s/1.7s/1.3s three-phase
// cadence numbers are pacing flavour only, not a formula this scheduler
// derives its count from (the spec's own note: "roughly 20 kicks" already
// matches the required count) — a hard counter is used instead, for the same
// consistency reason as every sibling game in this program (see
// pung-cholom-drummers/kalari-cat-and-cow/pearl-divers-tuticorin/
// kumbhars-kick-wheel/kalbelia-knee-open's activity.ts header comments, and
// this series' gaur-dance-bastar, which resolves the identical ambiguity the
// same way).
//
// Each kickback is a two-part gate: KICK — the target leg (alternating
// side-to-side) drives backward and up, read as vertical knee lift relative
// to its standing rest position (see types.ts's CalibrationData note on why
// a single vertical axis stands in for the true backward swing — only hips
// and knees are tracked, so there is no ankle/heel landmark to measure the
// literal backward travel, the same single-axis simplification the sibling
// Kalbelia Knee Open game applies on its lateral axis) — to meet the glowing
// mark, then LOWER — the knee returns close to its resting height with
// control. Only completing both parts within the scheduled window scores a
// clean kickback.
//
// Belly/core tracking: the build spec lists "belly" among the tracked
// landmarks and calls out "core stability sustained at rising tempo" as the
// clinical target, but gives no numeric fault threshold for a compensation
// gate. Per the build prompt's "don't invent a number that isn't written
// here," the derived hip-midpoint belly reference (see types.ts) is tracked
// through calibration and drawn during play as a core indicator, but is NOT
// used as a hard fault gate.
//
// At exactly 0:20 the Baisakhi Beat fires UNCONDITIONALLY — 8 rapid
// kickbacks over 8 seconds, one every ~1 second, each worth more than a
// normal kickback.

import {
  drawSkeleton, drawKickMark, drawKickIndicator, drawDholBeatTallyHUD,
  drawBaisakhiBeatFlash, drawKickProgressLabel,
} from './ui';
import {
  sfxMarkAppear, sfxKickScored, sfxKickIncomplete, sfxBeatCollected,
  sfxBaisakhiBeatStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  LandmarkRoles, Vec2,
} from './types';

const GAME = {
  DURATION_MS: 30000,
  BAISAKHI_BEAT_START_MS: 20000,
  BAISAKHI_BEAT_END_MS: 28000,
  BASE_KICK_COUNT: 20,
  STREAK_WINDOW: 5,
  MAX_BEATS: 4,
  BAISAKHI_KICK_COUNT: 8,
  PTS_BASE: 6,
  PTS_BEAT: 5,
  PTS_BAISAKHI: 8,
  VIS_MIN: 0.4,
  KICK_WINDOW_FIRST: 2200,
  LOWER_WINDOW_MS: 900,
  BAISAKHI_KICK_WINDOW_FIRST: 1000,
  BAISAKHI_KICK_WINDOW_LAST: 750,
  BAISAKHI_LOWER_WINDOW_MS: 500,
  BAISAKHI_FLASH_MS: 900,
  EMA_LIMB: 0.5,
};

interface ScheduledKick { timeMs: number; windowMs: number; }
interface ActiveKick {
  idx: number;
  leg: 'LEFT' | 'RIGHT';
  startMs: number;
  deadlineMs: number;
  phase: 'KICK' | 'LOWER';
  phaseStartMs: number;
  lowerDeadlineMs: number;
  resolved: boolean;
}

function _buildBaseSchedule(): ScheduledKick[] {
  const n = GAME.BASE_KICK_COUNT;
  const start = 500;
  const end = GAME.BAISAKHI_BEAT_START_MS - 1500;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * Math.pow(frac, 0.85)));
  }

  const out: ScheduledKick[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.KICK_WINDOW_FIRST + 300;
    const gap = nextT - times[i];
    const windowMs = Math.max(900, Math.min(GAME.KICK_WINDOW_FIRST, Math.round(gap * 0.85)));
    out.push({ timeMs: times[i], windowMs });
  }
  return out;
}

function _buildBaisakhiSchedule(): ScheduledKick[] {
  const n = GAME.BAISAKHI_KICK_COUNT;
  const span = GAME.BAISAKHI_BEAT_END_MS - GAME.BAISAKHI_BEAT_START_MS;
  const out: ScheduledKick[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.BAISAKHI_BEAT_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(
      GAME.BAISAKHI_KICK_WINDOW_FIRST + (GAME.BAISAKHI_KICK_WINDOW_LAST - GAME.BAISAKHI_KICK_WINDOW_FIRST) * frac,
    );
    out.push({ timeMs: t, windowMs });
  }
  return out;
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26];
  if (![lh, rh, lk, rk].every(vis)) return null;
  return { leftHip: lh, rightHip: rh, leftKnee: lk, rightKnee: rk };
}

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (rawData: RawGameData) => void;
}

export interface ActivityEngine {
  startGame: (calData: CalibrationData) => void;
  stop: () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running = false;
  let startTime = 0;
  let cal: CalibrationData | null = null;

  const limbEma = {
    lHipX: 0, lHipY: 0, rHipX: 0, rHipY: 0,
    lKneeX: 0, lKneeY: 0, rKneeX: 0, rKneeY: 0,
    primed: false,
  };

  let baseSchedule: ScheduledKick[] = [];
  let baseIdx = 0;
  let activeBase: ActiveKick | null = null;

  let baisakhiSchedule: ScheduledKick[] = [];
  let baisakhiIdx = 0;
  let activeBaisakhi: ActiveKick | null = null;
  let mode: 'base' | 'baisakhi' | 'idle' = 'base';
  let baisakhiChecked = false;
  let baisakhiFlashStartMs = 0;

  let globalRepIndex = 0;

  let cleanKicksCompleted = 0;
  let kicksIncomplete = 0;
  let dholBeatsCollected = 0;
  let baisakhiBeatKicksCompleted = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let lastResolveMs = -9999;
  let isPoseLost = false;

  function _resetState() {
    limbEma.lHipX = limbEma.lHipY = limbEma.rHipX = limbEma.rHipY = 0;
    limbEma.lKneeX = limbEma.lKneeY = limbEma.rKneeX = limbEma.rKneeY = 0;
    limbEma.primed = false;

    baseSchedule = _buildBaseSchedule();
    baisakhiSchedule = _buildBaisakhiSchedule();
    baseIdx = 0; activeBase = null;
    baisakhiIdx = 0; activeBaisakhi = null;
    mode = 'base'; baisakhiChecked = false; baisakhiFlashStartMs = 0;

    globalRepIndex = 0;

    cleanKicksCompleted = 0; kicksIncomplete = 0;
    dholBeatsCollected = 0; baisakhiBeatKicksCompleted = 0;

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

  function _onCleanKick() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (dholBeatsCollected < GAME.MAX_BEATS) {
        dholBeatsCollected++;
        sfxBeatCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _nextLeg(): 'LEFT' | 'RIGHT' {
    const leg = globalRepIndex % 2 === 0 ? 'RIGHT' : 'LEFT';
    globalRepIndex++;
    return leg;
  }

  function _legLandmarks(roles: LandmarkRoles, leg: 'LEFT' | 'RIGHT') {
    return leg === 'RIGHT'
      ? { hip: roles.rightHip, knee: roles.rightKnee }
      : { hip: roles.leftHip, knee: roles.leftKnee };
  }

  function _restKnee(leg: 'LEFT' | 'RIGHT'): Vec2 {
    return leg === 'RIGHT' ? cal!.rightKneeRest : cal!.leftKneeRest;
  }

  function _markPos(leg: 'LEFT' | 'RIGHT'): Vec2 {
    const rest = _restKnee(leg);
    return { x: rest.x, y: rest.y - cal!.kickReachY };
  }

  function _activateBase(idx: number, now: number) {
    const s = baseSchedule[idx];
    const leg = _nextLeg();
    activeBase = { idx, leg, startMs: now, deadlineMs: now + s.windowMs, phase: 'KICK', phaseStartMs: now, lowerDeadlineMs: 0, resolved: false };
    sfxMarkAppear();
  }

  function _resolveBaseClean(a: ActiveKick, now: number) {
    cleanKicksCompleted++;
    _onCleanKick();
    sfxKickScored();
    lastResolveMs = now;
    a.resolved = true;
  }

  function _resolveBaseFault(a: ActiveKick, now: number) {
    kicksIncomplete++;
    _breakStreak();
    sfxKickIncomplete();
    lastResolveMs = now;
    a.resolved = true;
  }

  function _processBase(roles: LandmarkRoles | null, now: number, elapsed: number) {
    if (!cal) return;
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase, now);
      _activateBase(baseIdx, now);
      baseIdx++;
    }
    const a = activeBase;
    if (!a || a.resolved) return;
    if (!roles) {
      const deadline = a.phase === 'KICK' ? a.deadlineMs : a.lowerDeadlineMs;
      if (now >= deadline) _resolveBaseFault(a, now);
      return;
    }

    const { knee } = _legLandmarks(roles, a.leg);
    const restKnee = _restKnee(a.leg);
    const mark = _markPos(a.leg);

    if (a.phase === 'KICK') {
      const reached = knee.y <= mark.y;
      if (reached) {
        a.phase = 'LOWER';
        a.phaseStartMs = now;
        a.lowerDeadlineMs = now + GAME.LOWER_WINDOW_MS;
        return;
      }
      if (now >= a.deadlineMs) { _resolveBaseFault(a, now); return; }
    } else {
      const lowered = Math.abs(knee.y - restKnee.y) <= cal.lowerToleranceY;
      if (lowered) { _resolveBaseClean(a, now); return; }
      if (now >= a.lowerDeadlineMs) { _resolveBaseFault(a, now); return; }
    }
  }

  function _activateBaisakhi(idx: number, now: number) {
    const s = baisakhiSchedule[idx];
    const leg = _nextLeg();
    activeBaisakhi = { idx, leg, startMs: now, deadlineMs: now + s.windowMs, phase: 'KICK', phaseStartMs: now, lowerDeadlineMs: 0, resolved: false };
    sfxMarkAppear();
  }

  function _processBaisakhi(roles: LandmarkRoles | null, now: number, elapsed: number) {
    if (!cal || mode !== 'baisakhi') return;
    while (baisakhiIdx < baisakhiSchedule.length && baisakhiSchedule[baisakhiIdx].timeMs <= elapsed) {
      if (activeBaisakhi && !activeBaisakhi.resolved) activeBaisakhi.resolved = true;
      _activateBaisakhi(baisakhiIdx, now);
      baisakhiIdx++;
    }
    const a = activeBaisakhi;
    if (a && !a.resolved && roles) {
      const { knee } = _legLandmarks(roles, a.leg);
      const restKnee = _restKnee(a.leg);
      const mark = _markPos(a.leg);
      if (a.phase === 'KICK') {
        const reached = knee.y <= mark.y;
        if (reached) {
          a.phase = 'LOWER';
          a.phaseStartMs = now;
          a.lowerDeadlineMs = now + GAME.BAISAKHI_LOWER_WINDOW_MS;
        } else if (now >= a.deadlineMs) {
          a.resolved = true;
        }
      } else {
        const lowered = Math.abs(knee.y - restKnee.y) <= cal.lowerToleranceY;
        if (lowered) {
          baisakhiBeatKicksCompleted++;
          sfxKickScored();
          lastResolveMs = now;
          a.resolved = true;
        } else if (now >= a.lowerDeadlineMs) {
          a.resolved = true;
        }
      }
    } else if (a && !a.resolved && now >= (a.phase === 'KICK' ? a.deadlineMs : a.lowerDeadlineMs)) {
      a.resolved = true;
    }
    if (baisakhiIdx >= baisakhiSchedule.length && (!activeBaisakhi || activeBaisakhi.resolved)) {
      mode = 'idle';
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanKicksCompleted * GAME.PTS_BASE));
    const bonusScore = dholBeatsCollected * GAME.PTS_BEAT + baisakhiBeatKicksCompleted * GAME.PTS_BAISAKHI;
    return {
      cleanKicksCompleted, kicksIncomplete,
      dholBeatsCollected, baisakhiBeatKicksCompleted,
      longestCleanStreak, consecutiveMissedBeatWindows: longestWindowMissRun,
      baseScore, bonusScore,
    };
  }

  function _endGame() {
    running = false;
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('The dhol settles. A clean kickback, sharp and true.', 'high');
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
    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      const rawRoles = _getRoles(lm);
      if (rawRoles) {
        if (!limbEma.primed) {
          limbEma.lHipX = rawRoles.leftHip.x; limbEma.lHipY = rawRoles.leftHip.y;
          limbEma.rHipX = rawRoles.rightHip.x; limbEma.rHipY = rawRoles.rightHip.y;
          limbEma.lKneeX = rawRoles.leftKnee.x; limbEma.lKneeY = rawRoles.leftKnee.y;
          limbEma.rKneeX = rawRoles.rightKnee.x; limbEma.rKneeY = rawRoles.rightKnee.y;
          limbEma.primed = true;
        } else {
          const a = GAME.EMA_LIMB;
          limbEma.lHipX = a * rawRoles.leftHip.x + (1 - a) * limbEma.lHipX;
          limbEma.lHipY = a * rawRoles.leftHip.y + (1 - a) * limbEma.lHipY;
          limbEma.rHipX = a * rawRoles.rightHip.x + (1 - a) * limbEma.rHipX;
          limbEma.rHipY = a * rawRoles.rightHip.y + (1 - a) * limbEma.rHipY;
          limbEma.lKneeX = a * rawRoles.leftKnee.x + (1 - a) * limbEma.lKneeX;
          limbEma.lKneeY = a * rawRoles.leftKnee.y + (1 - a) * limbEma.lKneeY;
          limbEma.rKneeX = a * rawRoles.rightKnee.x + (1 - a) * limbEma.rKneeX;
          limbEma.rKneeY = a * rawRoles.rightKnee.y + (1 - a) * limbEma.rKneeY;
        }
        roles = {
          leftHip: { ...rawRoles.leftHip, x: limbEma.lHipX, y: limbEma.lHipY },
          rightHip: { ...rawRoles.rightHip, x: limbEma.rHipX, y: limbEma.rHipY },
          leftKnee: { ...rawRoles.leftKnee, x: limbEma.lKneeX, y: limbEma.lKneeY },
          rightKnee: { ...rawRoles.rightKnee, x: limbEma.rKneeX, y: limbEma.rKneeY },
        };
      }
    }

    // Baisakhi Beat trigger — unconditional, evaluated exactly once at 0:20.
    if (!baisakhiChecked && elapsed >= GAME.BAISAKHI_BEAT_START_MS) {
      baisakhiChecked = true;
      mode = 'baisakhi';
      baisakhiFlashStartMs = now;
      sfxBaisakhiBeatStart();
      speak('The dhol builds! Kick back fast — the Baisakhi Beat is here!', 'high');
    }

    const activeKick = mode === 'baisakhi' ? activeBaisakhi : mode === 'base' ? activeBase : null;

    if (mode === 'base') {
      _processBase(roles, now, elapsed);
    } else if (mode === 'baisakhi') {
      _processBaisakhi(roles, now, elapsed);
    }

    if (activeKick && !activeKick.resolved && cal) {
      const deadline = activeKick.phase === 'KICK' ? activeKick.deadlineMs : activeKick.lowerDeadlineMs;
      const windowFrac = Math.max(0, 1 - (now - activeKick.phaseStartMs) / Math.max(1, deadline - activeKick.phaseStartMs));
      const flashAlpha = now - lastResolveMs < 250 ? Math.max(0, 1 - (now - lastResolveMs) / 250) : 0;
      const mark = _markPos(activeKick.leg);
      drawKickMark(ctx, w, h, mark.x, mark.y, cal.markRadius, activeKick.phase, windowFrac, flashAlpha);

      if (roles) {
        const { hip, knee } = _legLandmarks(roles, activeKick.leg);
        const restKnee = _restKnee(activeKick.leg);
        const travelled = restKnee.y - knee.y;
        const kickFrac = Math.max(0, Math.min(1, travelled / cal.kickReachY));
        const reached = knee.y <= mark.y;
        drawKickIndicator(ctx, w, h, hip.x, hip.y, kickFrac, reached);
      }
    }

    const baisakhiFade = baisakhiFlashStartMs > 0 ? Math.max(0, 1 - (now - baisakhiFlashStartMs) / GAME.BAISAKHI_FLASH_MS) : 0;
    if (baisakhiFade > 0) drawBaisakhiBeatFlash(ctx, w, h, baisakhiFade);

    drawDholBeatTallyHUD(ctx, w, dholBeatsCollected, GAME.MAX_BEATS);
    const kickLabel = mode === 'baisakhi' || (mode === 'idle' && elapsed < GAME.BAISAKHI_BEAT_END_MS)
      ? `Baisakhi Beat · ${baisakhiBeatKicksCompleted}/${GAME.BAISAKHI_KICK_COUNT}`
      : `Kick ${Math.min(cleanKicksCompleted + kicksIncomplete, GAME.BASE_KICK_COUNT)}/${GAME.BASE_KICK_COUNT}`;
    drawKickProgressLabel(ctx, w, h, kickLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      kicksText: `${cleanKicksCompleted}/${GAME.BASE_KICK_COUNT}`,
      streakText: `${cleanStreak}`,
      beatsText: `${dholBeatsCollected}/${GAME.MAX_BEATS}`,
      baisakhiBeatActive: mode === 'baisakhi',
    });
  }

  return {
    startGame(calData: CalibrationData) {
      running = true;
      startTime = performance.now();
      cal = calData;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s', kicksText: `0/${GAME.BASE_KICK_COUNT}`,
        streakText: '0', beatsText: `0/${GAME.MAX_BEATS}`, baisakhiBeatActive: false,
      });

      speak('The dhol is calling. Kick your bent leg back and up to the mark, then lower it with control.', 'high');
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
