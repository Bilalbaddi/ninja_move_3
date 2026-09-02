// activity.ts — The Bathukamma Flower Stack: rise scheduler, heel-to-toe-tip
// lift detection with a knee-angle-consistency gate, streak tracking, and
// the unconditional Procession Rush.
//
// 30-second round. A hard counter of 24 base-layer rises is scheduled across
// [0, ~18s) — the cadence numbers in the build spec §4.5 (1.3s, then 1.0s,
// then 0.8s) are pacing flavour only, not a formula to derive the count from
// (same class of gap already handled throughout this program — see The Net
// Menders of Goa / The Mango Orchards of Andhra for precedent).
//
// A rise is a two-phase rep: UP (the heel-toe gap grows to meet the glowing
// height-bar above the heels) then DOWN (a controlled lower back toward the
// floor line), both resolved within one scheduled window. A knee-angle gate
// runs every frame of both phases — the knees must stay within
// kneeAngleTolerance of their calibrated rest bend; drifting past it (the
// knees straightening to help lift the body) immediately faults the rep,
// per build spec §4.2's "knees stay slightly bent throughout."
//
// At exactly 0:20 the Procession Rush begins UNCONDITIONALLY (build spec
// §4.4, same unconditional-trigger pattern as its Volume 3 siblings) — 11
// rapid rises over 8 seconds, same UP/DOWN + knee gate as the base layer.
// Procession Rush rises don't feed the streak (only base-layer rises do),
// matching precedent.

import {
  drawSkeleton, drawHeightBar, drawKneeConsistencyIndicator,
  drawFlowerTierTally, drawProcessionCue, drawRiseProgressLabel,
} from './ui';
import {
  sfxHeightBarAppear, sfxRiseScored, sfxKneeLockedFault, sfxTierCollected,
  sfxProcessionRushStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  LandmarkRoles, Vec2,
} from './types';

const GAME = {
  DURATION_MS:               30000,
  PROCESSION_RUSH_START_MS:  20000,
  PROCESSION_RUSH_END_MS:    28000,
  BASE_RISE_COUNT:               24,
  STREAK_WINDOW:                   5,
  MAX_FLOWER_TIERS:                4,
  PROCESSION_RUSH_COUNT:          11,
  PTS_RISE:                        5,
  PTS_FLOWER_TIER:                 5,
  PTS_PROCESSION_RUSH:             8,
  VIS_MIN:                       0.4,
  WINDOW_MS_FIRST:               1600,
  WINDOW_MS_LAST:                1000,
  RUSH_WINDOW_MS_FIRST:           700,
  RUSH_WINDOW_MS_LAST:            500,
  EMA_FOOT:                       0.4,
};

interface ScheduledRise { timeMs: number; windowMs: number; }
interface ActiveRise {
  idx: number;
  startMs: number;
  deadlineMs: number;
  phase: 'UP' | 'DOWN';
  resolved: boolean;
  isProcessionRush: boolean;
}

function _buildBaseSchedule(): ScheduledRise[] {
  const n = GAME.BASE_RISE_COUNT;
  const start = 400;
  // Last rise resolves well before the 0:20 checkpoint, leaving room for the
  // Procession Rush's own lead-in.
  const end = GAME.PROCESSION_RUSH_START_MS - 2000;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * frac));
  }

  const out: ScheduledRise[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.WINDOW_MS_FIRST + 300;
    const gap = nextT - times[i];
    const windowMs = Math.max(GAME.WINDOW_MS_LAST, Math.min(GAME.WINDOW_MS_FIRST, Math.round(gap * 0.9)));
    out.push({ timeMs: times[i], windowMs });
  }
  return out;
}

function _buildProcessionRushSchedule(): ScheduledRise[] {
  const n = GAME.PROCESSION_RUSH_COUNT;
  const span = GAME.PROCESSION_RUSH_END_MS - GAME.PROCESSION_RUSH_START_MS;
  const out: ScheduledRise[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.PROCESSION_RUSH_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(GAME.RUSH_WINDOW_MS_FIRST + (GAME.RUSH_WINDOW_MS_LAST - GAME.RUSH_WINDOW_MS_FIRST) * frac);
    out.push({ timeMs: t, windowMs });
  }
  return out;
}

function _angleDeg(
  A: { x: number; y: number },
  B: { x: number; y: number },
  C: { x: number; y: number },
): number {
  const v1 = { x: A.x - B.x, y: A.y - B.y };
  const v2 = { x: C.x - B.x, y: C.y - B.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const mag = Math.sqrt((v1.x * v1.x + v1.y * v1.y) * (v2.x * v2.x + v2.y * v2.y));
  if (mag < 0.0001) return 180;
  return Math.acos(Math.max(-1, Math.min(1, dot / mag))) * 180 / Math.PI;
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26];
  const la = lm[27], ra = lm[28], lhe = lm[29], rhe = lm[30], lfi = lm[31], rfi = lm[32];
  if (![lh, rh, lk, rk, la, ra, lhe, rhe, lfi, rfi].every(vis)) return null;
  return {
    leftHip: lh, rightHip: rh, leftKnee: lk, rightKnee: rk,
    leftAnkle: la, rightAnkle: ra, leftHeel: lhe, rightHeel: rhe,
    leftFootIndex: lfi, rightFootIndex: rfi,
  };
}

function _kneeAngle(roles: LandmarkRoles): number {
  const l = _angleDeg(roles.leftHip, roles.leftKnee, roles.leftAnkle);
  const r = _angleDeg(roles.rightHip, roles.rightKnee, roles.rightAnkle);
  return (l + r) / 2;
}

function _heelToeGap(roles: LandmarkRoles): number {
  const l = roles.leftFootIndex.y - roles.leftHeel.y;
  const r = roles.rightFootIndex.y - roles.rightHeel.y;
  return (l + r) / 2;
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

  const footEma = { x: 0, y: 0, gap: 0, kneeAngle: 0, primed: false };

  let baseSchedule: ScheduledRise[] = [];
  let baseIdx = 0;
  let activeBase: ActiveRise | null = null;

  let rushSchedule: ScheduledRise[] = [];
  let rushIdx = 0;
  let activeRush: ActiveRise | null = null;
  let rushChecked = false;
  let mode: 'base' | 'rush' | 'idle' = 'base';
  let rushStartMs = 0;
  const RUSH_TRAIL_MS = 8500;

  let cleanRisesCompleted = 0;
  let risesShallowOrKneeLocked = 0;
  let flowerTiersCollected = 0;
  let processionRushRisesCompleted = 0;
  let earlyCleanRises = 0;
  let lateCleanRises = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let isPoseLost = false;

  function _resetState() {
    footEma.x = 0; footEma.y = 0; footEma.gap = 0; footEma.kneeAngle = 0; footEma.primed = false;

    baseSchedule = _buildBaseSchedule();
    rushSchedule = _buildProcessionRushSchedule();
    baseIdx = 0; activeBase = null;
    rushIdx = 0; activeRush = null;
    rushChecked = false;
    mode = 'base';
    rushStartMs = 0;

    cleanRisesCompleted = 0; risesShallowOrKneeLocked = 0;
    flowerTiersCollected = 0; processionRushRisesCompleted = 0;
    earlyCleanRises = 0; lateCleanRises = 0;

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

  function _onCleanBaseRise() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (flowerTiersCollected < GAME.MAX_FLOWER_TIERS) {
        flowerTiersCollected++;
        sfxTierCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _activateBase(idx: number, now: number) {
    activeBase = {
      idx, startMs: now, deadlineMs: now + baseSchedule[idx].windowMs,
      phase: 'UP', resolved: false, isProcessionRush: false,
    };
    sfxHeightBarAppear();
  }

  function _resolveBaseHit(a: ActiveRise) {
    cleanRisesCompleted++;
    if (a.idx < 12) earlyCleanRises++; else lateCleanRises++;
    _onCleanBaseRise();
    sfxRiseScored();
    a.resolved = true;
  }

  function _resolveBaseFault(a: ActiveRise) {
    risesShallowOrKneeLocked++;
    _breakStreak();
    a.resolved = true;
  }

  function _processRep(
    a: ActiveRise | null,
    gap: number,
    kneeAngle: number,
    now: number,
    onHit: (a: ActiveRise) => void,
    onFault: (a: ActiveRise, kneeLocked: boolean) => void,
  ) {
    if (!a || a.resolved || !cal) return;

    const kneeDrift = kneeAngle - cal.kneeRestAngle;
    if (kneeDrift > cal.kneeAngleTolerance) {
      sfxKneeLockedFault();
      onFault(a, true);
      return;
    }

    const liftAmount = gap - cal.heelToeRestGap;

    if (a.phase === 'UP') {
      if (liftAmount >= cal.liftThreshold) { a.phase = 'DOWN'; return; }
      if (now >= a.deadlineMs) { onFault(a, false); return; }
    } else {
      if (liftAmount <= cal.returnThreshold) { onHit(a); return; }
      if (now >= a.deadlineMs) { onFault(a, false); return; }
    }
  }

  function _processBase(gap: number, kneeAngle: number, now: number, elapsed: number) {
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase);
      _activateBase(baseIdx, now);
      baseIdx++;
    }
    _processRep(activeBase, gap, kneeAngle, now, _resolveBaseHit, (a) => _resolveBaseFault(a));
  }

  function _activateRush(idx: number, now: number) {
    activeRush = {
      idx, startMs: now, deadlineMs: now + rushSchedule[idx].windowMs,
      phase: 'UP', resolved: false, isProcessionRush: true,
    };
    sfxHeightBarAppear();
  }

  function _resolveRushHit(a: ActiveRise) {
    processionRushRisesCompleted = Math.min(GAME.PROCESSION_RUSH_COUNT, processionRushRisesCompleted + 1);
    sfxRiseScored();
    a.resolved = true;
  }

  function _resolveRushFault(a: ActiveRise) {
    a.resolved = true;
  }

  function _processRush(gap: number, kneeAngle: number, now: number, elapsed: number) {
    if (mode !== 'rush') return;
    while (rushIdx < rushSchedule.length && rushSchedule[rushIdx].timeMs <= elapsed) {
      if (activeRush && !activeRush.resolved) { activeRush.resolved = true; }
      _activateRush(rushIdx, now);
      rushIdx++;
    }
    _processRep(activeRush, gap, kneeAngle, now, _resolveRushHit, _resolveRushFault);

    if (rushIdx >= rushSchedule.length && (!activeRush || activeRush.resolved)) {
      mode = 'idle';
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanRisesCompleted * GAME.PTS_RISE));
    const bonusScore = flowerTiersCollected * GAME.PTS_FLOWER_TIER + processionRushRisesCompleted * GAME.PTS_PROCESSION_RUSH;
    return {
      cleanRisesCompleted, risesShallowOrKneeLocked,
      flowerTiersCollected, processionRushRisesCompleted,
      longestCleanStreak, consecutiveMissedTierWindows: longestWindowMissRun,
      baseScore, bonusScore,
      earlyCleanRises, lateCleanRises,
    };
  }

  function _endGame() {
    running = false;
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase);
    if (activeRush && !activeRush.resolved) { activeRush.resolved = true; }
    playCompleteChime();
    speak('The stack is complete. Your rise is getting steadier, layer by layer.', 'high');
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
    let gap = footEma.primed ? footEma.gap : cal.heelToeRestGap;
    let kneeAngle = footEma.primed ? footEma.kneeAngle : cal.kneeRestAngle;
    let heelMidPos: Vec2 = footEma.primed ? { x: footEma.x, y: footEma.y } : cal.heelRestPos;
    let kneeMidPos: Vec2 = heelMidPos;

    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      roles = _getRoles(lm);
      if (roles) {
        const rawGap = _heelToeGap(roles);
        const rawKnee = _kneeAngle(roles);
        const rawX = (roles.leftHeel.x + roles.rightHeel.x) / 2;
        const rawY = (roles.leftHeel.y + roles.rightHeel.y) / 2;
        if (!footEma.primed) {
          footEma.x = rawX; footEma.y = rawY; footEma.gap = rawGap; footEma.kneeAngle = rawKnee; footEma.primed = true;
        } else {
          footEma.x = GAME.EMA_FOOT * rawX + (1 - GAME.EMA_FOOT) * footEma.x;
          footEma.y = GAME.EMA_FOOT * rawY + (1 - GAME.EMA_FOOT) * footEma.y;
          footEma.gap = GAME.EMA_FOOT * rawGap + (1 - GAME.EMA_FOOT) * footEma.gap;
          footEma.kneeAngle = GAME.EMA_FOOT * rawKnee + (1 - GAME.EMA_FOOT) * footEma.kneeAngle;
        }
        gap = footEma.gap;
        kneeAngle = footEma.kneeAngle;
        heelMidPos = { x: footEma.x, y: footEma.y };
        kneeMidPos = { x: footEma.x, y: (roles.leftKnee.y + roles.rightKnee.y) / 2 };
      }
    }

    // Procession Rush trigger — unconditional, evaluated exactly once at 0:20.
    if (!rushChecked && elapsed >= GAME.PROCESSION_RUSH_START_MS) {
      rushChecked = true;
      mode = 'rush';
      rushStartMs = now;
      sfxProcessionRushStart();
      speak('The procession is called — finish the stack! Rise and settle, quick as you can.', 'high');
    }

    const active = mode === 'rush' ? activeRush : activeBase;

    if (mode === 'base') {
      _processBase(gap, kneeAngle, now, elapsed);
    } else if (mode === 'rush') {
      _processRush(gap, kneeAngle, now, elapsed);
    }

    const kneeControlled = cal ? (kneeAngle - cal.kneeRestAngle) <= cal.kneeAngleTolerance : true;

    if (active && !active.resolved && cal) {
      const liftFrac = cal.liftThreshold > 0 ? (gap - cal.heelToeRestGap) / cal.liftThreshold : 0;
      drawHeightBar(ctx, w, h, heelMidPos.x, heelMidPos.y, cal.liftThreshold, liftFrac, active.phase);
      drawKneeConsistencyIndicator(ctx, w, h, kneeMidPos.x, kneeMidPos.y, kneeControlled);
    }

    const trailFade = rushStartMs > 0 ? Math.max(0, 1 - (now - rushStartMs) / RUSH_TRAIL_MS) : 0;
    if (mode === 'rush' || trailFade > 0) drawProcessionCue(ctx, w, h, now);

    drawFlowerTierTally(ctx, w, flowerTiersCollected, GAME.MAX_FLOWER_TIERS);
    const riseLabel = mode === 'rush' || (mode === 'idle' && elapsed < GAME.PROCESSION_RUSH_END_MS)
      ? `The Procession · ${processionRushRisesCompleted}/${GAME.PROCESSION_RUSH_COUNT}`
      : `Rise ${Math.min(cleanRisesCompleted + risesShallowOrKneeLocked, GAME.BASE_RISE_COUNT)}/${GAME.BASE_RISE_COUNT}`;
    drawRiseProgressLabel(ctx, w, h, riseLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      risesText: `${cleanRisesCompleted}/${GAME.BASE_RISE_COUNT}`,
      streakText: `${cleanStreak}`,
      tiersText: `${flowerTiersCollected}/${GAME.MAX_FLOWER_TIERS}`,
      processionRushActive: mode === 'rush',
    });
  }

  return {
    startGame(calData: CalibrationData) {
      running = true;
      startTime = performance.now();
      cal = calData;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s', risesText: `0/${GAME.BASE_RISE_COUNT}`,
        streakText: '0', tiersText: `0/${GAME.MAX_FLOWER_TIERS}`, processionRushActive: false,
      });

      speak('Rise fully onto your toes to meet the glowing bar, then lower with control. Keep your knees soft the whole time.', 'high');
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
