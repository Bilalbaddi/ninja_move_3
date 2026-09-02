// activity.ts — The Seraikella Chhau: nod scheduler, downward-nod +
// centre-return detection via nose/ear/shoulder landmarks, streak tracking,
// and the unconditional Mask Reveal.
//
// 30-second round. A hard counter of 20 base nod opportunities is scheduled
// across [0, ~18.5s) — the 2.1s/1.7s/1.3s cadence numbers in the build spec
// §4.5 are pacing flavour only, not a formula this scheduler derives its
// count from (the spec's own note: "roughly 20 nods" already matches the
// required count) — a hard counter is still used for the same consistency
// reason as every sibling game in this program.
//
// Each nod is a two-part gate (§4.2): DOWN — the head nods fully downward,
// past the neutral gap threshold, without a side-tilt — then RETURN — the
// head comes back close to centre, again without a side-tilt. Only
// completing both parts within the scheduled window, with no side-tilt at
// the moment either part resolves, scores a clean nod.
//
// At exactly 0:20 the Mask Reveal fires UNCONDITIONALLY — 8 rapid nods over
// 8 seconds, one every ~1 second, each worth more than a normal nod and
// gated by a tighter side-tilt tolerance.

import {
  drawSkeleton, drawDrumMark, drawNodGauge, drawSideTiltFaultLight,
  drawMaskNodTally, drawMaskRevealOverlay, drawNodProgressLabel,
} from './ui';
import {
  sfxDrumMarkAppear, sfxNodScored, sfxSideTiltFault, sfxMaskNodCollected,
  sfxMaskRevealStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, Baseline, RawGameData, HUDState, FrameCallback,
  LandmarkRoles,
} from './types';

const GAME = {
  DURATION_MS: 30000,
  REVEAL_START_MS: 20000,
  REVEAL_END_MS: 28000,
  BASE_NOD_COUNT: 20,
  STREAK_WINDOW: 5,
  MAX_MASK_NODS: 4,
  REVEAL_NOD_COUNT: 8,
  PTS_BASE: 6,
  PTS_MASK_NOD: 5,
  PTS_REVEAL: 8,
  VIS_MIN: 0.4,
  DOWN_WINDOW_FIRST: 2200,
  RETURN_WINDOW_MS: 900,
  REVEAL_DOWN_WINDOW_FIRST: 1000,
  REVEAL_DOWN_WINDOW_LAST: 750,
  REVEAL_RETURN_WINDOW_MS: 500,
  REVEAL_FLASH_MS: 900,
  SIDE_TILT_TOL_K: 0.16,        // fraction of shoulderW
  REVEAL_SIDE_TILT_TOL_K: 0.09, // tighter — "precisely centred" (§4.4)
  EMA_NOSE: 0.5,
};

interface ScheduledNod { timeMs: number; windowMs: number; }
interface ActiveNod {
  idx: number;
  startMs: number;
  deadlineMs: number;      // DOWN-phase deadline
  phase: 'DOWN' | 'RETURN';
  phaseStartMs: number;
  returnDeadlineMs: number;
  resolved: boolean;
}

function _buildBaseSchedule(): ScheduledNod[] {
  const n = GAME.BASE_NOD_COUNT;
  const start = 500;
  const end = GAME.REVEAL_START_MS - 1500;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * Math.pow(frac, 0.85)));
  }

  const out: ScheduledNod[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.DOWN_WINDOW_FIRST + 300;
    const gap = nextT - times[i];
    const windowMs = Math.max(900, Math.min(GAME.DOWN_WINDOW_FIRST, Math.round(gap * 0.85)));
    out.push({ timeMs: times[i], windowMs });
  }
  return out;
}

function _buildRevealSchedule(): ScheduledNod[] {
  const n = GAME.REVEAL_NOD_COUNT;
  const span = GAME.REVEAL_END_MS - GAME.REVEAL_START_MS;
  const out: ScheduledNod[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.REVEAL_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(
      GAME.REVEAL_DOWN_WINDOW_FIRST + (GAME.REVEAL_DOWN_WINDOW_LAST - GAME.REVEAL_DOWN_WINDOW_FIRST) * frac,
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

  let baseSchedule: ScheduledNod[] = [];
  let baseIdx = 0;
  let activeBase: ActiveNod | null = null;

  let revealSchedule: ScheduledNod[] = [];
  let revealIdx = 0;
  let activeReveal: ActiveNod | null = null;
  let mode: 'base' | 'reveal' | 'idle' = 'base';
  let revealChecked = false;
  let revealFlashStartMs = 0;

  let cleanNodsCompleted = 0;
  let nodsIncompleteOrSideTilt = 0;
  let maskNodsCollected = 0;
  let maskRevealNodsCompleted = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let lastResolveMs = -9999;
  let prevSideTilt = false;
  let isPoseLost = false;

  function _resetState() {
    noseYEma.y = 0; noseYEma.primed = false;

    baseSchedule = _buildBaseSchedule();
    revealSchedule = _buildRevealSchedule();
    baseIdx = 0; activeBase = null;
    revealIdx = 0; activeReveal = null;
    mode = 'base'; revealChecked = false; revealFlashStartMs = 0;

    cleanNodsCompleted = 0; nodsIncompleteOrSideTilt = 0;
    maskNodsCollected = 0; maskRevealNodsCompleted = 0;

    cleanStreak = 0; longestCleanStreak = 0;
    segmentCount = 0; windowMissRun = 0; longestWindowMissRun = 0;

    lastResolveMs = -9999;
    prevSideTilt = false;
    isPoseLost = false;
  }

  function _breakStreak() {
    cleanStreak = 0;
    segmentCount = 0;
    windowMissRun++;
    if (windowMissRun > longestWindowMissRun) longestWindowMissRun = windowMissRun;
  }

  function _onCleanNod() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (maskNodsCollected < GAME.MAX_MASK_NODS) {
        maskNodsCollected++;
        sfxMaskNodCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _activateBase(idx: number, now: number) {
    const s = baseSchedule[idx];
    activeBase = {
      idx, startMs: now, deadlineMs: now + s.windowMs, phase: 'DOWN',
      phaseStartMs: now, returnDeadlineMs: 0, resolved: false,
    };
    sfxDrumMarkAppear();
  }

  function _resolveBaseClean(a: ActiveNod, now: number) {
    cleanNodsCompleted++;
    _onCleanNod();
    sfxNodScored();
    lastResolveMs = now;
    a.resolved = true;
  }

  function _resolveBaseFault(a: ActiveNod, now: number) {
    nodsIncompleteOrSideTilt++;
    _breakStreak();
    lastResolveMs = now;
    a.resolved = true;
  }

  function _processBase(roles: LandmarkRoles | null, sideTilt: boolean, now: number, elapsed: number) {
    if (!bl) return;
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase, now);
      _activateBase(baseIdx, now);
      baseIdx++;
    }
    const a = activeBase;
    if (!a || a.resolved) return;
    if (!roles) {
      const deadline = a.phase === 'DOWN' ? a.deadlineMs : a.returnDeadlineMs;
      if (now >= deadline) _resolveBaseFault(a, now);
      return;
    }

    const gap = _gapNow(roles);

    if (a.phase === 'DOWN') {
      const isDown = (bl.noseGapNeutral - gap) > bl.downReach;
      if (isDown && !sideTilt) {
        a.phase = 'RETURN';
        a.phaseStartMs = now;
        a.returnDeadlineMs = now + GAME.RETURN_WINDOW_MS;
        return;
      }
      if (now >= a.deadlineMs) { _resolveBaseFault(a, now); return; }
    } else {
      const isBack = Math.abs(gap - bl.noseGapNeutral) < bl.returnTolerance;
      if (isBack && !sideTilt) { _resolveBaseClean(a, now); return; }
      if (now >= a.returnDeadlineMs) { _resolveBaseFault(a, now); return; }
    }
  }

  function _activateReveal(idx: number, now: number) {
    const s = revealSchedule[idx];
    activeReveal = {
      idx, startMs: now, deadlineMs: now + s.windowMs, phase: 'DOWN',
      phaseStartMs: now, returnDeadlineMs: 0, resolved: false,
    };
    sfxDrumMarkAppear();
  }

  function _processReveal(roles: LandmarkRoles | null, sideTiltTight: boolean, now: number, elapsed: number) {
    if (!bl || mode !== 'reveal') return;
    while (revealIdx < revealSchedule.length && revealSchedule[revealIdx].timeMs <= elapsed) {
      if (activeReveal && !activeReveal.resolved) activeReveal.resolved = true;
      _activateReveal(revealIdx, now);
      revealIdx++;
    }
    const a = activeReveal;
    if (a && !a.resolved && roles) {
      const gap = _gapNow(roles);
      if (a.phase === 'DOWN') {
        const isDown = (bl.noseGapNeutral - gap) > bl.downReach;
        if (isDown && !sideTiltTight) {
          a.phase = 'RETURN';
          a.phaseStartMs = now;
          a.returnDeadlineMs = now + GAME.REVEAL_RETURN_WINDOW_MS;
        } else if (now >= a.deadlineMs) {
          a.resolved = true;
        }
      } else {
        const isBack = Math.abs(gap - bl.noseGapNeutral) < bl.returnTolerance;
        if (isBack && !sideTiltTight) {
          maskRevealNodsCompleted++;
          sfxNodScored();
          lastResolveMs = now;
          a.resolved = true;
        } else if (now >= a.returnDeadlineMs) {
          a.resolved = true;
        }
      }
    } else if (a && !a.resolved && now >= (a.phase === 'DOWN' ? a.deadlineMs : a.returnDeadlineMs)) {
      a.resolved = true;
    }
    if (revealIdx >= revealSchedule.length && (!activeReveal || activeReveal.resolved)) {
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
    const baseScore = Math.max(0, Math.min(120, cleanNodsCompleted * GAME.PTS_BASE));
    const bonusScore = maskNodsCollected * GAME.PTS_MASK_NOD + maskRevealNodsCompleted * GAME.PTS_REVEAL;
    return {
      cleanNodsCompleted, nodsIncompleteOrSideTilt,
      maskNodsCollected, maskRevealNodsCompleted,
      longestCleanStreak, consecutiveMissedMaskNodWindows: longestWindowMissRun,
      baseScore, bonusScore,
    };
  }

  function _endGame() {
    running = false;
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('The mask is trusted now. A clean, controlled nod, right to the end.', 'high');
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
    let sideTilt = false;
    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      roles = _getRoles(lm);
      if (roles) {
        const earLevel = roles.leftEar.y - roles.rightEar.y;
        const tolK = mode === 'reveal' ? GAME.REVEAL_SIDE_TILT_TOL_K : GAME.SIDE_TILT_TOL_K;
        sideTilt = Math.abs(earLevel - bl.earLevelBaseline) > bl.shoulderW * tolK;
      }
    }

    if (sideTilt && !prevSideTilt) sfxSideTiltFault();
    prevSideTilt = sideTilt;

    // The Mask Reveal — evaluated exactly once, unconditionally, at 0:20.
    if (!revealChecked && elapsed >= GAME.REVEAL_START_MS) {
      revealChecked = true;
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase, now);
      mode = 'reveal';
      revealFlashStartMs = now;
      sfxMaskRevealStart();
      speak('The drummers pick up the tempo! Nod fast and centred — the Mask Reveal is here!', 'high');
    }

    const activeNod = mode === 'reveal' ? activeReveal : mode === 'base' ? activeBase : null;

    if (mode === 'base') {
      _processBase(roles, sideTilt, now, elapsed);
    } else if (mode === 'reveal') {
      _processReveal(roles, sideTilt, now, elapsed);
    }

    if (activeNod && !activeNod.resolved && bl) {
      const deadline = activeNod.phase === 'DOWN' ? activeNod.deadlineMs : activeNod.returnDeadlineMs;
      const windowFrac = Math.max(0, 1 - (now - activeNod.phaseStartMs) / Math.max(1, deadline - activeNod.phaseStartMs));
      const flashAlpha = now - lastResolveMs < 250 ? Math.max(0, 1 - (now - lastResolveMs) / 250) : 0;
      drawDrumMark(ctx, w, h, activeNod.phase, windowFrac, flashAlpha);

      if (roles) {
        const gap = _gapNow(roles);
        const needleFrac = Math.max(0, Math.min(1, (bl.noseGapNeutral - gap) / (bl.downReach * 1.4)));
        drawNodGauge(ctx, w, h, needleFrac, activeNod.phase);
      }
    }

    const revealFade = revealFlashStartMs > 0 && mode === 'reveal'
      ? Math.max(0, 1 - (now - revealFlashStartMs) / GAME.REVEAL_FLASH_MS)
      : 0;
    if (mode === 'reveal') drawMaskRevealOverlay(ctx, w, h, now, revealFade);

    drawSideTiltFaultLight(ctx, w * 0.5, h * 0.9, !!roles && sideTilt);
    drawMaskNodTally(ctx, w, maskNodsCollected, GAME.MAX_MASK_NODS);

    const label = mode === 'reveal' || (mode === 'idle' && elapsed < GAME.REVEAL_END_MS)
      ? `Mask Reveal · ${maskRevealNodsCompleted}/${GAME.REVEAL_NOD_COUNT}`
      : `Nod ${Math.min(cleanNodsCompleted + nodsIncompleteOrSideTilt, GAME.BASE_NOD_COUNT)}/${GAME.BASE_NOD_COUNT}`;
    drawNodProgressLabel(ctx, w, h, label);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      nodsText: `${cleanNodsCompleted}/${GAME.BASE_NOD_COUNT}`,
      streakText: `${cleanStreak}`,
      maskNodsText: `${maskNodsCollected}/${GAME.MAX_MASK_NODS}`,
      maskRevealActive: mode === 'reveal',
    });
  }

  return {
    startGame(baseline: Baseline) {
      running = true;
      startTime = performance.now();
      bl = baseline;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s', nodsText: `0/${GAME.BASE_NOD_COUNT}`,
        streakText: '0', maskNodsText: `0/${GAME.MAX_MASK_NODS}`, maskRevealActive: false,
      });

      speak('Nod your head fully downward to meet the mark, then return to centre — no tilting to either side.', 'high');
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
