// activity.ts — The Gaur Dance of Bastar: kick scheduler, straight-leg
// hip-extension detection, alternating-leg tracking, streak tracking, and
// the unconditional Festival Circle.
//
// 30-second round. A hard counter of 20 base kick opportunities is scheduled
// across [0, ~18.5s) — the 2.1s/1.7s/1.3s cadence numbers in the build spec
// §4.5 are pacing flavour only, not a formula this scheduler derives its
// count from (the spec's own note: "roughly 20 kicks" already matches the
// required count) — a hard counter is still used for the same consistency
// reason as every sibling game in this program.
//
// Each kick is a two-part gate (§4.2): RISE — the target leg (alternating
// heel-to-heel) extends straight (hip-knee-ankle angle near extension) and
// rises to the glowing mark's height — then LOWER — the leg returns close to
// its resting height with control. Only completing both parts within the
// scheduled window scores a clean kick.
//
// At exactly 0:20 the Festival Circle fires UNCONDITIONALLY — 8 rapid kicks
// over 8 seconds, one every ~1 second, each worth more than a normal kick.

import {
  drawSkeleton, drawHeelMark, drawLegAngleIndicator, drawHeaddressTallyHUD,
  drawFestivalCircleFlash, drawKickProgressLabel,
} from './ui';
import {
  sfxMarkAppear, sfxKickScored, sfxBentKneeFault, sfxBeadCollected,
  sfxFestivalCircleStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  LandmarkRoles, Vec2,
} from './types';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';

const GAME = {
  DURATION_MS: 30000,
  FESTIVAL_START_MS: 20000,
  FESTIVAL_END_MS: 28000,
  BASE_KICK_COUNT: 20,
  STREAK_WINDOW: 5,
  MAX_BEADS: 4,
  FESTIVAL_KICK_COUNT: 8,
  PTS_BASE: 6,
  PTS_BEAD: 5,
  PTS_FESTIVAL: 8,
  VIS_MIN: 0.4,
  RISE_WINDOW_FIRST: 2200,
  LOWER_WINDOW_MS: 900,
  FESTIVAL_RISE_WINDOW_FIRST: 1000,
  FESTIVAL_RISE_WINDOW_LAST: 750,
  FESTIVAL_LOWER_WINDOW_MS: 500,
  FESTIVAL_FLASH_MS: 900,
  STRAIGHT_ANGLE_MIN: 155,
  EMA_LIMB: 0.5,
};

interface ScheduledKick { timeMs: number; windowMs: number; }
interface ActiveKick {
  idx: number;
  leg: 'LEFT' | 'RIGHT';
  startMs: number;
  deadlineMs: number;
  phase: 'RISE' | 'LOWER';
  phaseStartMs: number;
  lowerDeadlineMs: number;
  resolved: boolean;
}

function _angleDeg(A: Vec2, B: Vec2, C: Vec2): number {
  const v1 = { x: A.x - B.x, y: A.y - B.y };
  const v2 = { x: C.x - B.x, y: C.y - B.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const mag = Math.sqrt((v1.x * v1.x + v1.y * v1.y) * (v2.x * v2.x + v2.y * v2.y));
  if (mag < 0.0001) return 180;
  return Math.acos(Math.max(-1, Math.min(1, dot / mag))) * 180 / Math.PI;
}

function _buildBaseSchedule(): ScheduledKick[] {
  const n = GAME.BASE_KICK_COUNT;
  const start = 500;
  const end = GAME.FESTIVAL_START_MS - 1500;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * Math.pow(frac, 0.85)));
  }

  const out: ScheduledKick[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.RISE_WINDOW_FIRST + 300;
    const gap = nextT - times[i];
    const windowMs = Math.max(900, Math.min(GAME.RISE_WINDOW_FIRST, Math.round(gap * 0.85)));
    out.push({ timeMs: times[i], windowMs });
  }
  return out;
}

function _buildFestivalSchedule(): ScheduledKick[] {
  const n = GAME.FESTIVAL_KICK_COUNT;
  const span = GAME.FESTIVAL_END_MS - GAME.FESTIVAL_START_MS;
  const out: ScheduledKick[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.FESTIVAL_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(
      GAME.FESTIVAL_RISE_WINDOW_FIRST + (GAME.FESTIVAL_RISE_WINDOW_LAST - GAME.FESTIVAL_RISE_WINDOW_FIRST) * frac,
    );
    out.push({ timeMs: t, windowMs });
  }
  return out;
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26];
  const la = lm[27], ra = lm[28], lhe = lm[29], rhe = lm[30];
  const ls = lm[11], rs = lm[12];
  if (![lh, rh, lk, rk, la, ra, lhe, rhe, ls, rs].every(vis)) return null;
  return {
    leftHip: lh, rightHip: rh, leftKnee: lk, rightKnee: rk,
    leftAnkle: la, rightAnkle: ra, leftHeel: lhe, rightHeel: rhe,
    leftShoulder: ls, rightShoulder: rs,
  };
}

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (rawData: RawGameData) => void;
}

export interface ActivityEngine extends PausableActivity {
  startGame: (calData: CalibrationData) => void;
  stop: () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running = false;
  let startTime = 0;
  let cal: CalibrationData | null = null;
  const clock = new PausableClock();
  const framingProbe = new FramingProbe();

  const limbEma = {
    lHipX: 0, lHipY: 0, rHipX: 0, rHipY: 0,
    lKneeX: 0, lKneeY: 0, rKneeX: 0, rKneeY: 0,
    lAnkleX: 0, lAnkleY: 0, rAnkleX: 0, rAnkleY: 0,
    lHeelX: 0, lHeelY: 0, rHeelX: 0, rHeelY: 0,
    primed: false,
  };

  let baseSchedule: ScheduledKick[] = [];
  let baseIdx = 0;
  let activeBase: ActiveKick | null = null;

  let festivalSchedule: ScheduledKick[] = [];
  let festivalIdx = 0;
  let activeFestival: ActiveKick | null = null;
  let mode: 'base' | 'festival' | 'idle' = 'base';
  let festivalChecked = false;
  let festivalFlashStartMs = 0;

  let globalRepIndex = 0;

  let cleanKicksCompleted = 0;
  let kicksBentKneeOrLowHeight = 0;
  let featherBeadsCollected = 0;
  let festivalCircleKicksCompleted = 0;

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
    limbEma.lAnkleX = limbEma.lAnkleY = limbEma.rAnkleX = limbEma.rAnkleY = 0;
    limbEma.lHeelX = limbEma.lHeelY = limbEma.rHeelX = limbEma.rHeelY = 0;
    limbEma.primed = false;

    baseSchedule = _buildBaseSchedule();
    festivalSchedule = _buildFestivalSchedule();
    baseIdx = 0; activeBase = null;
    festivalIdx = 0; activeFestival = null;
    mode = 'base'; festivalChecked = false; festivalFlashStartMs = 0;

    globalRepIndex = 0;

    cleanKicksCompleted = 0; kicksBentKneeOrLowHeight = 0;
    featherBeadsCollected = 0; festivalCircleKicksCompleted = 0;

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
      if (featherBeadsCollected < GAME.MAX_BEADS) {
        featherBeadsCollected++;
        sfxBeadCollected();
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
      ? { hip: roles.rightHip, knee: roles.rightKnee, ankle: roles.rightAnkle, heel: roles.rightHeel }
      : { hip: roles.leftHip, knee: roles.leftKnee, ankle: roles.leftAnkle, heel: roles.leftHeel };
  }

  function _restHeel(leg: 'LEFT' | 'RIGHT'): Vec2 {
    return leg === 'RIGHT' ? cal!.rightHeelRest : cal!.leftHeelRest;
  }

  function _markPos(leg: 'LEFT' | 'RIGHT'): Vec2 {
    const rest = _restHeel(leg);
    return { x: rest.x, y: rest.y - cal!.kickReach };
  }

  function _activateBase(idx: number, now: number) {
    const s = baseSchedule[idx];
    const leg = _nextLeg();
    activeBase = { idx, leg, startMs: now, deadlineMs: now + s.windowMs, phase: 'RISE', phaseStartMs: now, lowerDeadlineMs: 0, resolved: false };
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
    kicksBentKneeOrLowHeight++;
    _breakStreak();
    sfxBentKneeFault();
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
      const deadline = a.phase === 'RISE' ? a.deadlineMs : a.lowerDeadlineMs;
      if (now >= deadline) _resolveBaseFault(a, now);
      return;
    }

    const { hip, knee, ankle, heel } = _legLandmarks(roles, a.leg);
    const mark = _markPos(a.leg);

    if (a.phase === 'RISE') {
      const angle = _angleDeg(hip, knee, ankle);
      const straight = angle >= GAME.STRAIGHT_ANGLE_MIN;
      const reached = heel.y <= mark.y;
      if (straight && reached) {
        a.phase = 'LOWER';
        a.phaseStartMs = now;
        a.lowerDeadlineMs = now + GAME.LOWER_WINDOW_MS;
        return;
      }
      if (now >= a.deadlineMs) { _resolveBaseFault(a, now); return; }
    } else {
      const restY = _restHeel(a.leg).y;
      const lowered = heel.y >= restY - cal.lowerToleranceY;
      if (lowered) { _resolveBaseClean(a, now); return; }
      if (now >= a.lowerDeadlineMs) { _resolveBaseFault(a, now); return; }
    }
  }

  function _activateFestival(idx: number, now: number) {
    const s = festivalSchedule[idx];
    const leg = _nextLeg();
    activeFestival = { idx, leg, startMs: now, deadlineMs: now + s.windowMs, phase: 'RISE', phaseStartMs: now, lowerDeadlineMs: 0, resolved: false };
    sfxMarkAppear();
  }

  function _processFestival(roles: LandmarkRoles | null, now: number, elapsed: number) {
    if (!cal || mode !== 'festival') return;
    while (festivalIdx < festivalSchedule.length && festivalSchedule[festivalIdx].timeMs <= elapsed) {
      if (activeFestival && !activeFestival.resolved) activeFestival.resolved = true;
      _activateFestival(festivalIdx, now);
      festivalIdx++;
    }
    const a = activeFestival;
    if (a && !a.resolved && roles) {
      const { hip, knee, ankle, heel } = _legLandmarks(roles, a.leg);
      const mark = _markPos(a.leg);
      if (a.phase === 'RISE') {
        const angle = _angleDeg(hip, knee, ankle);
        const straight = angle >= GAME.STRAIGHT_ANGLE_MIN;
        const reached = heel.y <= mark.y;
        if (straight && reached) {
          a.phase = 'LOWER';
          a.phaseStartMs = now;
          a.lowerDeadlineMs = now + GAME.FESTIVAL_LOWER_WINDOW_MS;
        } else if (now >= a.deadlineMs) {
          a.resolved = true;
        }
      } else {
        const restY = _restHeel(a.leg).y;
        const lowered = heel.y >= restY - cal.lowerToleranceY;
        if (lowered) {
          festivalCircleKicksCompleted++;
          sfxKickScored();
          lastResolveMs = now;
          a.resolved = true;
        } else if (now >= a.lowerDeadlineMs) {
          a.resolved = true;
        }
      }
    } else if (a && !a.resolved && now >= (a.phase === 'RISE' ? a.deadlineMs : a.lowerDeadlineMs)) {
      a.resolved = true;
    }
    if (festivalIdx >= festivalSchedule.length && (!activeFestival || activeFestival.resolved)) {
      mode = 'idle';
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanKicksCompleted * GAME.PTS_BASE));
    const bonusScore = featherBeadsCollected * GAME.PTS_BEAD + festivalCircleKicksCompleted * GAME.PTS_FESTIVAL;
    return {
      cleanKicksCompleted, kicksBentKneeOrLowHeight,
      featherBeadsCollected, festivalCircleKicksCompleted,
      longestCleanStreak, consecutiveMissedBeadWindows: longestWindowMissRun,
      baseScore, bonusScore,
    };
  }

  function _endGame() {
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('The circle dances on. A clean kick, straight and true.', 'high');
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
          limbEma.lAnkleX = rawRoles.leftAnkle.x; limbEma.lAnkleY = rawRoles.leftAnkle.y;
          limbEma.rAnkleX = rawRoles.rightAnkle.x; limbEma.rAnkleY = rawRoles.rightAnkle.y;
          limbEma.lHeelX = rawRoles.leftHeel.x; limbEma.lHeelY = rawRoles.leftHeel.y;
          limbEma.rHeelX = rawRoles.rightHeel.x; limbEma.rHeelY = rawRoles.rightHeel.y;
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
          limbEma.lAnkleX = a * rawRoles.leftAnkle.x + (1 - a) * limbEma.lAnkleX;
          limbEma.lAnkleY = a * rawRoles.leftAnkle.y + (1 - a) * limbEma.lAnkleY;
          limbEma.rAnkleX = a * rawRoles.rightAnkle.x + (1 - a) * limbEma.rAnkleX;
          limbEma.rAnkleY = a * rawRoles.rightAnkle.y + (1 - a) * limbEma.rAnkleY;
          limbEma.lHeelX = a * rawRoles.leftHeel.x + (1 - a) * limbEma.lHeelX;
          limbEma.lHeelY = a * rawRoles.leftHeel.y + (1 - a) * limbEma.lHeelY;
          limbEma.rHeelX = a * rawRoles.rightHeel.x + (1 - a) * limbEma.rHeelX;
          limbEma.rHeelY = a * rawRoles.rightHeel.y + (1 - a) * limbEma.rHeelY;
        }
        roles = {
          ...rawRoles,
          leftHip: { ...rawRoles.leftHip, x: limbEma.lHipX, y: limbEma.lHipY },
          rightHip: { ...rawRoles.rightHip, x: limbEma.rHipX, y: limbEma.rHipY },
          leftKnee: { ...rawRoles.leftKnee, x: limbEma.lKneeX, y: limbEma.lKneeY },
          rightKnee: { ...rawRoles.rightKnee, x: limbEma.rKneeX, y: limbEma.rKneeY },
          leftAnkle: { ...rawRoles.leftAnkle, x: limbEma.lAnkleX, y: limbEma.lAnkleY },
          rightAnkle: { ...rawRoles.rightAnkle, x: limbEma.rAnkleX, y: limbEma.rAnkleY },
          leftHeel: { ...rawRoles.leftHeel, x: limbEma.lHeelX, y: limbEma.lHeelY },
          rightHeel: { ...rawRoles.rightHeel, x: limbEma.rHeelX, y: limbEma.rHeelY },
        };
      }
    }

    // Festival Circle trigger — unconditional, evaluated exactly once at 0:20.
    if (!festivalChecked && elapsed >= GAME.FESTIVAL_START_MS) {
      festivalChecked = true;
      mode = 'festival';
      festivalFlashStartMs = now;
      sfxFestivalCircleStart();
      speak('The drums pick up! Kick fast — the Festival Circle is here!', 'high');
    }

    const activeKick = mode === 'festival' ? activeFestival : mode === 'base' ? activeBase : null;

    if (mode === 'base') {
      _processBase(roles, now, elapsed);
    } else if (mode === 'festival') {
      _processFestival(roles, now, elapsed);
    }

    if (activeKick && !activeKick.resolved && cal) {
      const deadline = activeKick.phase === 'RISE' ? activeKick.deadlineMs : activeKick.lowerDeadlineMs;
      const windowFrac = Math.max(0, 1 - (now - activeKick.phaseStartMs) / Math.max(1, deadline - activeKick.phaseStartMs));
      const flashAlpha = now - lastResolveMs < 250 ? Math.max(0, 1 - (now - lastResolveMs) / 250) : 0;
      const mark = _markPos(activeKick.leg);
      drawHeelMark(ctx, w, h, mark.x, mark.y, cal.markRadius, activeKick.phase, windowFrac, flashAlpha);

      if (roles) {
        const { hip, knee, ankle } = _legLandmarks(roles, activeKick.leg);
        const angle = _angleDeg(hip, knee, ankle);
        const angleFrac = Math.max(0, Math.min(1, (angle - 90) / (GAME.STRAIGHT_ANGLE_MIN - 90)));
        drawLegAngleIndicator(ctx, w, h, hip.x, hip.y, angleFrac, angle >= GAME.STRAIGHT_ANGLE_MIN);
      }
    }

    const festivalFade = festivalFlashStartMs > 0 ? Math.max(0, 1 - (now - festivalFlashStartMs) / GAME.FESTIVAL_FLASH_MS) : 0;
    if (festivalFade > 0) drawFestivalCircleFlash(ctx, w, h, festivalFade);

    drawHeaddressTallyHUD(ctx, w, featherBeadsCollected, GAME.MAX_BEADS);
    const kickLabel = mode === 'festival' || (mode === 'idle' && elapsed < GAME.FESTIVAL_END_MS)
      ? `Festival Circle · ${festivalCircleKicksCompleted}/${GAME.FESTIVAL_KICK_COUNT}`
      : `Kick ${Math.min(cleanKicksCompleted + kicksBentKneeOrLowHeight, GAME.BASE_KICK_COUNT)}/${GAME.BASE_KICK_COUNT}`;
    drawKickProgressLabel(ctx, w, h, kickLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      kicksText: `${cleanKicksCompleted}/${GAME.BASE_KICK_COUNT}`,
      streakText: `${cleanStreak}`,
      beadsText: `${featherBeadsCollected}/${GAME.MAX_BEADS}`,
      festivalCircleActive: mode === 'festival',
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: cleanKicksCompleted,
      countTotal: GAME.BASE_KICK_COUNT,
      streakLit: cleanStreak % GAME.STREAK_WINDOW,
      streakSize: GAME.STREAK_WINDOW,
      bonusCount: featherBeadsCollected,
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
        timerText: '30s', kicksText: `0/${GAME.BASE_KICK_COUNT}`,
        streakText: '0', beadsText: `0/${GAME.MAX_BEADS}`, festivalCircleActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.BASE_KICK_COUNT,
        streakLit: 0,
        streakSize: GAME.STREAK_WINDOW,
        bonusCount: 0,
      });

      speak('The circle is dancing. Kick your straight leg back and up to the mark, then lower with control.', 'high');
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
