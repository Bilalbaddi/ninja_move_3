// activity.ts — The Cheraw Bamboo Dance: hover scheduler, both-knees
// lift-height and evenness detection with a brief-hold timer, streak
// tracking, and the unconditional Bamboo Quickstep.
//
// 30-second round. A hard counter of 15 base-layer hovers is scheduled
// across [0, ~18s) — the cadence numbers in the build spec §4.5 (2.8s, then
// 2.3s, then 1.9s) are pacing flavour only, not a formula to derive the
// count from (same class of gap already handled throughout this program —
// see net-menders-goa/activity.ts for precedent).
//
// A hover is a three-phase rep: UP (both knees rise evenly to meet the
// glowing bamboo-line pair), HOLD (a brief hold at height, still even), then
// DOWN (a controlled lower back toward rest), all resolved within one
// scheduled window. Evenness is gated on |leftLift - rightLift| staying
// under cal.evennessTolerance throughout UP and HOLD. The DOWN phase is
// gated on SPEED — the per-frame descent rate of the average knee height is
// checked every frame, and any single frame that drops faster than
// cal.maxLowerRate immediately faults the rep as an uncontrolled drop,
// matching build spec §4.2's "gate on ... a controlled (not fast-dropping)
// return."
//
// At exactly 0:20 the Bamboo Quickstep begins UNCONDITIONALLY (build spec
// §4.4, same unconditional-trigger pattern as net-menders-goa's Evening
// Tide) — 6 rapid hovers over 8 seconds, called every 1.4s, same UP/HOLD/
// DOWN + evenness + lowering-speed gate as the base layer ("speed doesn't
// excuse a lopsided lift" per §4.4). This is a supported seated-or-kneeling
// Balance game (like mallakhamb-pole, zanskar-ice-crossing, net-menders-goa),
// not a standing/quadruped one, so the usual no-rush fall-risk rule does not
// apply (build spec §0.1). Bamboo Quickstep hovers don't feed the streak
// (only base-layer hovers do), matching the Evening Tide precedent.

import {
  drawSkeleton, drawBambooLines, drawEvennessIndicator,
  drawBeadTally, drawPoleClap, drawHoverProgressLabel,
} from './ui';
import {
  sfxBambooLinesAppear, sfxHoverScored, sfxLopsidedFault, sfxBeadCollected,
  sfxQuickstepStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  LandmarkRoles,
} from './types';

const GAME = {
  DURATION_MS:          30000,
  QUICKSTEP_START_MS:   20000,
  QUICKSTEP_END_MS:     28000,
  BASE_HOVER_COUNT:         15,
  STREAK_WINDOW:             5,
  MAX_BEADS:                 3,
  QUICKSTEP_COUNT:           6,
  PTS_HOVER:                 8,
  PTS_BEAD:                  5,
  PTS_QUICKSTEP:            10,
  VIS_MIN:                 0.4,
  WINDOW_MS_FIRST:        2600,
  WINDOW_MS_LAST:         1800,
  QUICKSTEP_WINDOW_MS:   1300,
  HOLD_REQUIRED_MS:        280,
  HOLD_DROP_K:             0.6,  // avgLift below liftThreshold*K during HOLD faults as an early drop
  HOLD_EVEN_K:             1.4,  // asymmetry above evennessTolerance*K during HOLD faults as lopsided
  EMA_KNEE:                0.4,
};

interface ScheduledHover { timeMs: number; windowMs: number; }
interface ActiveHover {
  idx: number;
  deadlineMs: number;
  phase: 'UP' | 'HOLD' | 'DOWN';
  resolved: boolean;
  holdAccumMs: number;
  lastAvgY: number;
  lastT: number;
}

function _buildBaseSchedule(): ScheduledHover[] {
  const n = GAME.BASE_HOVER_COUNT;
  const start = 500;
  const end = GAME.QUICKSTEP_START_MS - 2000;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * frac));
  }

  const out: ScheduledHover[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.WINDOW_MS_FIRST + 300;
    const gap = nextT - times[i];
    const windowMs = Math.max(GAME.WINDOW_MS_LAST, Math.min(GAME.WINDOW_MS_FIRST, Math.round(gap * 0.9)));
    out.push({ timeMs: times[i], windowMs });
  }
  return out;
}

function _buildQuickstepSchedule(): ScheduledHover[] {
  const n = GAME.QUICKSTEP_COUNT;
  const span = GAME.QUICKSTEP_END_MS - GAME.QUICKSTEP_START_MS;
  const out: ScheduledHover[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / n : 0;
    const t = GAME.QUICKSTEP_START_MS + Math.round(span * frac);
    out.push({ timeMs: t, windowMs: GAME.QUICKSTEP_WINDOW_MS });
  }
  return out;
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const ls = lm[11], rs = lm[12];
  const lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  if (![ls, rs, lh, rh, lk, rk, la, ra].every(vis)) return null;
  return {
    leftShoulder: ls, rightShoulder: rs,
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
  startGame: (calData: CalibrationData) => void;
  stop:      () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running   = false;
  let startTime = 0;
  let cal: CalibrationData | null = null;

  const leftKneeEma  = { y: 0, primed: false };
  const rightKneeEma = { y: 0, primed: false };

  let baseSchedule: ScheduledHover[] = [];
  let baseIdx = 0;
  let activeBase: ActiveHover | null = null;

  let quickstepSchedule: ScheduledHover[] = [];
  let quickstepIdx = 0;
  let activeQuickstep: ActiveHover | null = null;
  let quickstepChecked = false;
  let mode: 'base' | 'quickstep' | 'idle' = 'base';
  let quickstepStartMs = 0;
  const CLAP_CYCLE_MS = 1300;

  let cleanHoversCompleted = 0;
  let hoversLopsidedOrFastDrop = 0;
  let bambooBeadsCollected = 0;
  let bambooQuickstepHoversCompleted = 0;
  let earlyCleanHovers = 0;
  let lateCleanHovers = 0;
  let leftLiftFracSum = 0;
  let rightLiftFracSum = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let isPoseLost = false;

  function _resetState() {
    leftKneeEma.y = 0; leftKneeEma.primed = false;
    rightKneeEma.y = 0; rightKneeEma.primed = false;

    baseSchedule = _buildBaseSchedule();
    quickstepSchedule = _buildQuickstepSchedule();
    baseIdx = 0; activeBase = null;
    quickstepIdx = 0; activeQuickstep = null;
    quickstepChecked = false;
    mode = 'base';
    quickstepStartMs = 0;

    cleanHoversCompleted = 0; hoversLopsidedOrFastDrop = 0;
    bambooBeadsCollected = 0; bambooQuickstepHoversCompleted = 0;
    earlyCleanHovers = 0; lateCleanHovers = 0;
    leftLiftFracSum = 0; rightLiftFracSum = 0;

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

  function _onCleanBaseHover() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (bambooBeadsCollected < GAME.MAX_BEADS) {
        bambooBeadsCollected++;
        sfxBeadCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _liftFracs(leftY: number, rightY: number): { leftFrac: number; rightFrac: number; avgLift: number; asym: number } {
    const c = cal!;
    const leftLift = c.leftKneeRestY - leftY;
    const rightLift = c.rightKneeRestY - rightY;
    return {
      leftFrac: leftLift / c.liftThreshold,
      rightFrac: rightLift / c.liftThreshold,
      avgLift: (leftLift + rightLift) / 2,
      asym: Math.abs(leftLift - rightLift),
    };
  }

  function _activateBase(idx: number, now: number) {
    activeBase = {
      idx, deadlineMs: now + baseSchedule[idx].windowMs,
      phase: 'UP', resolved: false, holdAccumMs: 0,
      lastAvgY: (leftKneeEma.y + rightKneeEma.y) / 2, lastT: now,
    };
    sfxBambooLinesAppear();
  }

  function _resolveBaseHit(a: ActiveHover, leftFrac: number, rightFrac: number) {
    cleanHoversCompleted++;
    if (a.idx < 7) earlyCleanHovers++; else lateCleanHovers++;
    leftLiftFracSum += leftFrac;
    rightLiftFracSum += rightFrac;
    _onCleanBaseHover();
    sfxHoverScored();
    a.resolved = true;
  }

  function _resolveBaseFault(a: ActiveHover) {
    hoversLopsidedOrFastDrop++;
    _breakStreak();
    a.resolved = true;
  }

  function _processRep(
    a: ActiveHover | null,
    leftY: number,
    rightY: number,
    now: number,
    onHit: (a: ActiveHover, leftFrac: number, rightFrac: number) => void,
    onFault: (a: ActiveHover) => void,
  ) {
    if (!a || a.resolved || !cal) return;
    const { leftFrac, rightFrac, avgLift, asym } = _liftFracs(leftY, rightY);
    const avgY = (leftY + rightY) / 2;

    if (a.phase === 'UP') {
      if (avgLift >= cal.liftThreshold && asym <= cal.evennessTolerance) {
        a.phase = 'HOLD';
        a.holdAccumMs = 0;
        a.lastT = now;
        return;
      }
      if (now >= a.deadlineMs) { sfxLopsidedFault(); onFault(a); return; }
    } else if (a.phase === 'HOLD') {
      const dt = now - a.lastT;
      a.lastT = now;

      if (avgLift < cal.liftThreshold * GAME.HOLD_DROP_K || asym > cal.evennessTolerance * GAME.HOLD_EVEN_K) {
        sfxLopsidedFault();
        onFault(a);
        return;
      }

      a.holdAccumMs += dt;
      if (a.holdAccumMs >= GAME.HOLD_REQUIRED_MS) {
        a.phase = 'DOWN';
        a.lastAvgY = avgY;
        a.lastT = now;
        return;
      }
      if (now >= a.deadlineMs) { sfxLopsidedFault(); onFault(a); return; }
    } else {
      const dt = (now - a.lastT) / 1000;
      if (dt > 0) {
        const dy = avgY - a.lastAvgY; // positive = descending (y grows downward)
        const rate = dy / dt;
        if (rate > cal.maxLowerRate) {
          sfxLopsidedFault();
          onFault(a);
          return;
        }
      }
      a.lastAvgY = avgY;
      a.lastT = now;

      if (avgLift <= cal.returnThreshold) { onHit(a, leftFrac, rightFrac); return; }
      if (now >= a.deadlineMs) { sfxLopsidedFault(); onFault(a); return; }
    }
  }

  function _processBase(leftY: number, rightY: number, now: number, elapsed: number) {
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase);
      _activateBase(baseIdx, now);
      baseIdx++;
    }
    _processRep(activeBase, leftY, rightY, now, _resolveBaseHit, _resolveBaseFault);
  }

  function _activateQuickstep(idx: number, now: number) {
    activeQuickstep = {
      idx, deadlineMs: now + quickstepSchedule[idx].windowMs,
      phase: 'UP', resolved: false, holdAccumMs: 0,
      lastAvgY: (leftKneeEma.y + rightKneeEma.y) / 2, lastT: now,
    };
    sfxBambooLinesAppear();
  }

  function _resolveQuickstepHit(a: ActiveHover) {
    bambooQuickstepHoversCompleted++;
    sfxHoverScored();
    a.resolved = true;
  }

  function _resolveQuickstepFault(a: ActiveHover) {
    a.resolved = true;
  }

  function _processQuickstep(leftY: number, rightY: number, now: number, elapsed: number) {
    if (mode !== 'quickstep') return;
    while (quickstepIdx < quickstepSchedule.length && quickstepSchedule[quickstepIdx].timeMs <= elapsed) {
      if (activeQuickstep && !activeQuickstep.resolved) { activeQuickstep.resolved = true; }
      _activateQuickstep(quickstepIdx, now);
      quickstepIdx++;
    }
    _processRep(activeQuickstep, leftY, rightY, now, _resolveQuickstepHit, _resolveQuickstepFault);

    if (quickstepIdx >= quickstepSchedule.length && (!activeQuickstep || activeQuickstep.resolved)) {
      mode = 'idle';
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanHoversCompleted * GAME.PTS_HOVER));
    const bonusScore = bambooBeadsCollected * GAME.PTS_BEAD + bambooQuickstepHoversCompleted * GAME.PTS_QUICKSTEP;
    return {
      cleanHoversCompleted, hoversLopsidedOrFastDrop,
      bambooBeadsCollected, bambooQuickstepHoversCompleted,
      longestCleanStreak, consecutiveMissedBeadWindows: longestWindowMissRun,
      baseScore, bonusScore,
      earlyCleanHovers, lateCleanHovers,
      leftLiftAvgFrac: cleanHoversCompleted > 0 ? leftLiftFracSum / cleanHoversCompleted : 0,
      rightLiftAvgFrac: cleanHoversCompleted > 0 ? rightLiftFracSum / cleanHoversCompleted : 0,
    };
  }

  function _endGame() {
    running = false;
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase);
    if (activeQuickstep && !activeQuickstep.resolved) { activeQuickstep.resolved = true; }
    playCompleteChime();
    speak('Dance complete. Your hover is getting stronger.', 'high');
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
    let leftY = leftKneeEma.primed ? leftKneeEma.y : cal.leftKneeRestY;
    let rightY = rightKneeEma.primed ? rightKneeEma.y : cal.rightKneeRestY;

    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      roles = _getRoles(lm);
      if (roles) {
        const rawLeft = roles.leftKnee.y;
        const rawRight = roles.rightKnee.y;
        if (!leftKneeEma.primed) { leftKneeEma.y = rawLeft; leftKneeEma.primed = true; }
        else { leftKneeEma.y = GAME.EMA_KNEE * rawLeft + (1 - GAME.EMA_KNEE) * leftKneeEma.y; }
        if (!rightKneeEma.primed) { rightKneeEma.y = rawRight; rightKneeEma.primed = true; }
        else { rightKneeEma.y = GAME.EMA_KNEE * rawRight + (1 - GAME.EMA_KNEE) * rightKneeEma.y; }
        leftY = leftKneeEma.y;
        rightY = rightKneeEma.y;
      }
    }

    // Bamboo Quickstep trigger — unconditional, evaluated exactly once at 0:20.
    if (!quickstepChecked && elapsed >= GAME.QUICKSTEP_START_MS) {
      quickstepChecked = true;
      mode = 'quickstep';
      quickstepStartMs = now;
      sfxQuickstepStart();
      speak('The Bamboo Quickstep — hover fast, but still even.', 'high');
    }

    if (mode === 'base') {
      _processBase(leftY, rightY, now, elapsed);
    } else if (mode === 'quickstep') {
      _processQuickstep(leftY, rightY, now, elapsed);
    }

    const active = mode === 'quickstep' ? activeQuickstep : activeBase;

    if (active && !active.resolved) {
      const { leftFrac, rightFrac } = _liftFracs(leftY, rightY);
      drawBambooLines(
        ctx, w, h,
        cal.leftKneeRestX, cal.leftKneeRestY, leftFrac,
        cal.rightKneeRestX, cal.rightKneeRestY, rightFrac,
        cal.liftThreshold, active.phase,
      );
      drawEvennessIndicator(ctx, w, h, leftFrac, rightFrac);
    }

    if (mode === 'quickstep') {
      const clapFrac = ((now - quickstepStartMs) % CLAP_CYCLE_MS) / CLAP_CYCLE_MS;
      drawPoleClap(ctx, w, h, clapFrac);
    }

    drawBeadTally(ctx, w, bambooBeadsCollected, GAME.MAX_BEADS);
    const hoverLabel = mode === 'quickstep' || (mode === 'idle' && elapsed < GAME.QUICKSTEP_END_MS)
      ? `Bamboo Quickstep · ${bambooQuickstepHoversCompleted}/${GAME.QUICKSTEP_COUNT}`
      : `Hover ${Math.min(cleanHoversCompleted + hoversLopsidedOrFastDrop, GAME.BASE_HOVER_COUNT)}/${GAME.BASE_HOVER_COUNT}`;
    drawHoverProgressLabel(ctx, w, h, hoverLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      hoversText: `${cleanHoversCompleted}/${GAME.BASE_HOVER_COUNT}`,
      streakText: `${cleanStreak}`,
      beadsText: `${bambooBeadsCollected}/${GAME.MAX_BEADS}`,
      quickstepActive: mode === 'quickstep',
    });
  }

  return {
    startGame(calData: CalibrationData) {
      running = true;
      startTime = performance.now();
      cal = calData;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s', hoversText: `0/${GAME.BASE_HOVER_COUNT}`,
        streakText: '0', beadsText: `0/${GAME.MAX_BEADS}`, quickstepActive: false,
      });

      speak('Lift both knees evenly to the glowing lines, hold briefly, then lower with control.', 'high');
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
