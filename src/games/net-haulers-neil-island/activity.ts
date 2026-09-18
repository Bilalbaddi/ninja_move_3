// activity.ts — The Net-Haulers of Neil Island: pull scheduler, elbow-back/
// wrist-forward two-part gate detection, streak tracking, and the
// unconditional Tide Turn.
//
// 30-second round. A hard counter of 20 base pull opportunities is scheduled
// across [0, ~18.5s) — the 2s/1.6s/1.3s cadence numbers in the build spec
// §4.5 are pacing flavour only, not a formula this scheduler derives its
// count from (the spec's own note: this is the one game in the set whose
// cadence estimate already lines up with the required count, but a hard
// counter is still used for the same consistency reason as every sibling
// game).
//
// Each pull is a two-part gate (§4.2): PULL — both elbows draw back past the
// torso line (elbow horizontal offset from the shoulder midline exceeds the
// calibrated threshold) — then RESET — both wrists reach back out to a
// forward-extended position (wrist-to-shoulder distance exceeds the
// calibrated reach threshold). Only completing both parts within the
// scheduled window scores a clean pull.
//
// At exactly 0:20 the Tide Turn fires UNCONDITIONALLY — 8 rapid heaves over
// 8 seconds, one every ~1 second, each worth more than a normal pull.

import {
  drawSkeleton, drawRopeLoopTarget, drawElbowPullTrail, drawBeadedCordHUD,
  drawTideTurnFlash, drawPullProgressLabel,
} from './ui';
import {
  sfxTargetAppear, sfxPullScored, sfxIncompletePull, sfxBeadCollected,
  sfxTideTurnStart, playCompleteChime, speak, cancelAllSpeech,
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
  TIDE_TURN_START_MS: 20000,
  TIDE_TURN_END_MS: 28000,
  BASE_PULL_COUNT: 20,
  STREAK_WINDOW: 5,
  MAX_BEADS: 4,
  TIDE_TURN_HEAVES: 8,
  PTS_BASE: 6,
  PTS_BEAD: 5,
  PTS_TIDE: 8,
  VIS_MIN: 0.4,
  WINDOW_MS_FIRST: 2200,
  TIDE_WINDOW_FIRST: 1000,
  TIDE_WINDOW_LAST: 750,
  TIDE_FLASH_MS: 900,
  EMA_LIMB: 0.5,
  TRAIL_MAX: 8,
};

interface ScheduledPull { timeMs: number; windowMs: number; }
interface ActivePull {
  idx: number;
  startMs: number;
  deadlineMs: number;
  phase: 'PULL' | 'RESET';
  resolved: boolean;
}

function _buildBaseSchedule(): ScheduledPull[] {
  const n = GAME.BASE_PULL_COUNT;
  const start = 500;
  const end = GAME.TIDE_TURN_START_MS - 1500;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * Math.pow(frac, 0.85)));
  }

  const out: ScheduledPull[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.WINDOW_MS_FIRST + 300;
    const gap = nextT - times[i];
    const windowMs = Math.max(900, Math.min(GAME.WINDOW_MS_FIRST, Math.round(gap * 0.85)));
    out.push({ timeMs: times[i], windowMs });
  }
  return out;
}

function _buildTideTurnSchedule(): ScheduledPull[] {
  const n = GAME.TIDE_TURN_HEAVES;
  const span = GAME.TIDE_TURN_END_MS - GAME.TIDE_TURN_START_MS;
  const out: ScheduledPull[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.TIDE_TURN_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(GAME.TIDE_WINDOW_FIRST + (GAME.TIDE_WINDOW_LAST - GAME.TIDE_WINDOW_FIRST) * frac);
    out.push({ timeMs: t, windowMs });
  }
  return out;
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const lw = lm[15], rw = lm[16], le = lm[13], re = lm[14], ls = lm[11], rs = lm[12];
  if (![lw, rw, le, re, ls, rs].every(vis)) return null;
  return {
    leftWrist: lw, rightWrist: rw, leftElbow: le, rightElbow: re,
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

  const limbEma = { lex: 0, ley: 0, rex: 0, rey: 0, lwx: 0, lwy: 0, rwx: 0, rwy: 0, primed: false };
  let elbowTrail: Vec2[] = [];

  let baseSchedule: ScheduledPull[] = [];
  let baseIdx = 0;
  let activeBase: ActivePull | null = null;

  let tideSchedule: ScheduledPull[] = [];
  let tideIdx = 0;
  let activeTide: ActivePull | null = null;
  let mode: 'base' | 'tide' | 'idle' = 'base';
  let tideChecked = false;
  let tideFlashStartMs = 0;

  let cleanPullsCompleted = 0;
  let pullsMissedOrIncomplete = 0;
  let shellBeadsCollected = 0;
  let tideTurnHeavesCompleted = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let lastResolveMs = -9999;
  let isPoseLost = false;

  function _resetState() {
    limbEma.lex = limbEma.ley = limbEma.rex = limbEma.rey = 0;
    limbEma.lwx = limbEma.lwy = limbEma.rwx = limbEma.rwy = 0;
    limbEma.primed = false;
    elbowTrail = [];

    baseSchedule = _buildBaseSchedule();
    tideSchedule = _buildTideTurnSchedule();
    baseIdx = 0; activeBase = null;
    tideIdx = 0; activeTide = null;
    mode = 'base'; tideChecked = false; tideFlashStartMs = 0;

    cleanPullsCompleted = 0; pullsMissedOrIncomplete = 0;
    shellBeadsCollected = 0; tideTurnHeavesCompleted = 0;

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

  function _onCleanPull() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (shellBeadsCollected < GAME.MAX_BEADS) {
        shellBeadsCollected++;
        sfxBeadCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _elbowOffsetX(roles: LandmarkRoles, cal: CalibrationData): { l: number; r: number } {
    return {
      l: Math.abs(roles.leftElbow.x - cal.shoulderMid.x),
      r: Math.abs(roles.rightElbow.x - cal.shoulderMid.x),
    };
  }

  function _wristDist(roles: LandmarkRoles): { l: number; r: number } {
    return {
      l: Math.hypot(roles.leftWrist.x - roles.leftShoulder.x, roles.leftWrist.y - roles.leftShoulder.y),
      r: Math.hypot(roles.rightWrist.x - roles.rightShoulder.x, roles.rightWrist.y - roles.rightShoulder.y),
    };
  }

  function _activateBase(idx: number, now: number) {
    const s = baseSchedule[idx];
    activeBase = { idx, startMs: now, deadlineMs: now + s.windowMs, phase: 'PULL', resolved: false };
    sfxTargetAppear();
  }

  function _resolveBaseHit(a: ActivePull, now: number) {
    cleanPullsCompleted++;
    _onCleanPull();
    sfxPullScored();
    lastResolveMs = now;
    a.resolved = true;
  }

  function _resolveBaseMiss(a: ActivePull, now: number) {
    pullsMissedOrIncomplete++;
    _breakStreak();
    sfxIncompletePull();
    lastResolveMs = now;
    a.resolved = true;
  }

  function _processBase(roles: LandmarkRoles | null, now: number, elapsed: number) {
    if (!cal) return;
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _resolveBaseMiss(activeBase, now);
      _activateBase(baseIdx, now);
      baseIdx++;
    }
    const a = activeBase;
    if (!a || a.resolved || !roles) {
      if (a && !a.resolved && now >= a.deadlineMs) _resolveBaseMiss(a, now);
      return;
    }

    const elbowOff = _elbowOffsetX(roles, cal);
    const wristD = _wristDist(roles);

    if (a.phase === 'PULL') {
      if (elbowOff.l > cal.pullElbowOffsetX && elbowOff.r > cal.pullElbowOffsetX) {
        a.phase = 'RESET';
        return;
      }
      if (now >= a.deadlineMs) { _resolveBaseMiss(a, now); return; }
    } else {
      if (wristD.l > cal.extendWristDist && wristD.r > cal.extendWristDist) {
        _resolveBaseHit(a, now);
        return;
      }
      if (now >= a.deadlineMs) { _resolveBaseMiss(a, now); return; }
    }
  }

  function _activateTide(idx: number, now: number) {
    const s = tideSchedule[idx];
    activeTide = { idx, startMs: now, deadlineMs: now + s.windowMs, phase: 'PULL', resolved: false };
    sfxTargetAppear();
  }

  function _processTide(roles: LandmarkRoles | null, now: number, elapsed: number) {
    if (!cal || mode !== 'tide') return;
    while (tideIdx < tideSchedule.length && tideSchedule[tideIdx].timeMs <= elapsed) {
      if (activeTide && !activeTide.resolved) activeTide.resolved = true;
      _activateTide(tideIdx, now);
      tideIdx++;
    }
    const a = activeTide;
    if (a && !a.resolved && roles) {
      const elbowOff = _elbowOffsetX(roles, cal);
      const wristD = _wristDist(roles);
      if (a.phase === 'PULL') {
        if (elbowOff.l > cal.pullElbowOffsetX && elbowOff.r > cal.pullElbowOffsetX) {
          a.phase = 'RESET';
        } else if (now >= a.deadlineMs) {
          a.resolved = true;
        }
      } else {
        if (wristD.l > cal.extendWristDist && wristD.r > cal.extendWristDist) {
          tideTurnHeavesCompleted++;
          sfxPullScored();
          lastResolveMs = now;
          a.resolved = true;
        } else if (now >= a.deadlineMs) {
          a.resolved = true;
        }
      }
    } else if (a && !a.resolved && now >= a.deadlineMs) {
      a.resolved = true;
    }
    if (tideIdx >= tideSchedule.length && (!activeTide || activeTide.resolved)) {
      mode = 'idle';
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanPullsCompleted * GAME.PTS_BASE));
    const bonusScore = shellBeadsCollected * GAME.PTS_BEAD + tideTurnHeavesCompleted * GAME.PTS_TIDE;
    return {
      cleanPullsCompleted, pullsMissedOrIncomplete,
      shellBeadsCollected, tideTurnHeavesCompleted,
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
    speak('The anchor breaks the surface. A clean haul, hand over hand.', 'high');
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
          limbEma.lex = rawRoles.leftElbow.x; limbEma.ley = rawRoles.leftElbow.y;
          limbEma.rex = rawRoles.rightElbow.x; limbEma.rey = rawRoles.rightElbow.y;
          limbEma.lwx = rawRoles.leftWrist.x; limbEma.lwy = rawRoles.leftWrist.y;
          limbEma.rwx = rawRoles.rightWrist.x; limbEma.rwy = rawRoles.rightWrist.y;
          limbEma.primed = true;
        } else {
          const a = GAME.EMA_LIMB;
          limbEma.lex = a * rawRoles.leftElbow.x + (1 - a) * limbEma.lex;
          limbEma.ley = a * rawRoles.leftElbow.y + (1 - a) * limbEma.ley;
          limbEma.rex = a * rawRoles.rightElbow.x + (1 - a) * limbEma.rex;
          limbEma.rey = a * rawRoles.rightElbow.y + (1 - a) * limbEma.rey;
          limbEma.lwx = a * rawRoles.leftWrist.x + (1 - a) * limbEma.lwx;
          limbEma.lwy = a * rawRoles.leftWrist.y + (1 - a) * limbEma.lwy;
          limbEma.rwx = a * rawRoles.rightWrist.x + (1 - a) * limbEma.rwx;
          limbEma.rwy = a * rawRoles.rightWrist.y + (1 - a) * limbEma.rwy;
        }
        roles = {
          ...rawRoles,
          leftElbow: { ...rawRoles.leftElbow, x: limbEma.lex, y: limbEma.ley },
          rightElbow: { ...rawRoles.rightElbow, x: limbEma.rex, y: limbEma.rey },
          leftWrist: { ...rawRoles.leftWrist, x: limbEma.lwx, y: limbEma.lwy },
          rightWrist: { ...rawRoles.rightWrist, x: limbEma.rwx, y: limbEma.rwy },
        };

        elbowTrail.push({ x: (roles.leftElbow.x + roles.rightElbow.x) / 2, y: (roles.leftElbow.y + roles.rightElbow.y) / 2 });
        if (elbowTrail.length > GAME.TRAIL_MAX) elbowTrail.shift();
      }
    }

    // Tide Turn trigger — unconditional, evaluated exactly once at 0:20.
    if (!tideChecked && elapsed >= GAME.TIDE_TURN_START_MS) {
      tideChecked = true;
      mode = 'tide';
      tideFlashStartMs = now;
      sfxTideTurnStart();
      speak('The anchor catches coral! Haul fast — the Tide Turn is here!', 'high');
    }

    if (mode === 'base') {
      _processBase(roles, now, elapsed);
      drawElbowPullTrail(ctx, w, h, elbowTrail);
      if (activeBase && !activeBase.resolved && cal) {
        const windowFrac = Math.max(0, 1 - (now - activeBase.startMs) / (activeBase.deadlineMs - activeBase.startMs));
        const flashAlpha = now - lastResolveMs < 250 ? Math.max(0, 1 - (now - lastResolveMs) / 250) : 0;
        drawRopeLoopTarget(ctx, w, h, cal, activeBase.phase, windowFrac, flashAlpha);
      }
    } else if (mode === 'tide') {
      _processTide(roles, now, elapsed);
      drawElbowPullTrail(ctx, w, h, elbowTrail);
      if (activeTide && !activeTide.resolved && cal) {
        const windowFrac = Math.max(0, 1 - (now - activeTide.startMs) / (activeTide.deadlineMs - activeTide.startMs));
        const flashAlpha = now - lastResolveMs < 250 ? Math.max(0, 1 - (now - lastResolveMs) / 250) : 0;
        drawRopeLoopTarget(ctx, w, h, cal, activeTide.phase, windowFrac, flashAlpha);
      }
    }

    const tideFade = tideFlashStartMs > 0 ? Math.max(0, 1 - (now - tideFlashStartMs) / GAME.TIDE_FLASH_MS) : 0;
    if (tideFade > 0) drawTideTurnFlash(ctx, w, h, tideFade);

    drawBeadedCordHUD(ctx, w, shellBeadsCollected, GAME.MAX_BEADS);
    const pullLabel = mode === 'tide' || (mode === 'idle' && elapsed < GAME.TIDE_TURN_END_MS)
      ? `Tide Turn · ${tideTurnHeavesCompleted}/${GAME.TIDE_TURN_HEAVES}`
      : `Pull ${Math.min(cleanPullsCompleted + pullsMissedOrIncomplete, GAME.BASE_PULL_COUNT)}/${GAME.BASE_PULL_COUNT}`;
    drawPullProgressLabel(ctx, w, h, pullLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      pullsText: `${cleanPullsCompleted}/${GAME.BASE_PULL_COUNT}`,
      streakText: `${cleanStreak}`,
      beadsText: `${shellBeadsCollected}/${GAME.MAX_BEADS}`,
      tideTurnActive: mode === 'tide',
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: cleanPullsCompleted,
      countTotal: GAME.BASE_PULL_COUNT,
      streakLit: cleanStreak % GAME.STREAK_WINDOW,
      streakSize: GAME.STREAK_WINDOW,
      bonusCount: shellBeadsCollected,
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
        timerText: '30s', pullsText: `0/${GAME.BASE_PULL_COUNT}`,
        streakText: '0', beadsText: `0/${GAME.MAX_BEADS}`, tideTurnActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.BASE_PULL_COUNT,
        streakLit: 0,
        streakSize: GAME.STREAK_WINDOW,
        bonusCount: 0,
      });

      speak('The crew is hauling. Pull both elbows back, then reach forward and reset.', 'high');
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
