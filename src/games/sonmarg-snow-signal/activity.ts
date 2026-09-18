// activity.ts — The Sonmarg Snow Signal: sweep scheduler, full-arc-trace detection,
// streak tracking, and the unconditional Snowstorm Rush.
//
// 30-second round. A hard counter of 15 real-sweep reps is scheduled across
// [0, ~18s) — the cadence numbers in the build spec §4.4 are pacing flavour
// only, not a formula to derive the count from (see the spec's implementation
// note, same class of gap already handled in Games 1, 2 and 4 of this set).
// Decoys are scheduled as their OWN independent events in the gaps between
// real sweeps (roughly one decoy per four real sweeps), so a traced decoy
// breaks the clean-sweep streak without ever touching the
// realSweepsCompleted/Missed counters.
//
// At exactly 0:20 the Snowstorm Rush fires UNCONDITIONALLY (unlike Game 2's
// Guru's Challenge, which only fires on an active streak) — 7 rapid full
// sweeps over 8 seconds, no decoys, each worth more than a normal sweep.

import {
  drawSkeleton, drawArcTarget, drawDecoyArc, drawStormFlash,
  drawFrostTally, drawSweepProgressLabel,
} from './ui';
import {
  sfxArcAppear, sfxSweepCompleted, sfxDecoyTraced, sfxFrostThreadCollected,
  sfxStormStart, playCompleteChime, speak, cancelAllSpeech,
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
  RUSH_START_MS: 20000,
  RUSH_END_MS: 28000,
  REAL_SWEEP_COUNT: 15,
  STREAK_WINDOW: 5,
  MAX_THREADS: 3,
  DECOY_STRIDE: 4,
  RUSH_SWEEPS: 7,
  PTS_REAL: 8,
  PTS_THREAD: 5,
  PTS_RUSH_SWEEP: 10,
  VIS_MIN: 0.4,
  HIP_SWAY_K: 0.9,
  WINDOW_MS_FIRST: 2200,
  DECOY_WINDOW_MS: 700,
  RUSH_WINDOW_FIRST: 1300,
  RUSH_WINDOW_LAST: 900,
  STORM_FLASH_MS: 900,
  EMA_WRIST: 0.5,
};

interface ScheduledSweep { timeMs: number; windowMs: number; }
interface ActiveSweep {
  idx: number;
  startMs: number;
  deadlineMs: number;
  phase: 'RISE' | 'FALL';
  resolved: boolean;
}
interface ActiveDecoy { deadlineMs: number; resolved: boolean; }

function _midpt(a: NormalizedLandmark, b: NormalizedLandmark): Vec2 {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function _dist2d(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function _buildRealSchedule(): ScheduledSweep[] {
  const n = GAME.REAL_SWEEP_COUNT;
  const start = 500;
  // Last sweep resolves well before the 0:20 check, leaving room for the
  // trailing decoy built in _buildDecoySchedule below.
  const end = GAME.RUSH_START_MS - 2200;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * Math.pow(frac, 0.85)));
  }

  const out: ScheduledSweep[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.WINDOW_MS_FIRST + 300;
    const gap = nextT - times[i];
    const windowMs = Math.max(900, Math.min(GAME.WINDOW_MS_FIRST, Math.round(gap * 0.85)));
    out.push({ timeMs: times[i], windowMs });
  }
  return out;
}

function _buildDecoySchedule(realSchedule: ScheduledSweep[]): ScheduledSweep[] {
  const out: ScheduledSweep[] = [];
  for (let i = 0; i < realSchedule.length - 1; i++) {
    if (i % GAME.DECOY_STRIDE === GAME.DECOY_STRIDE - 1) {
      const a = realSchedule[i].timeMs + realSchedule[i].windowMs + 100;
      const b = realSchedule[i + 1].timeMs - 100;
      if (b > a + 150) {
        const t = Math.round((a + b) / 2);
        out.push({ timeMs: t, windowMs: Math.min(GAME.DECOY_WINDOW_MS, b - t) });
      }
    }
  }
  // One more possible decoy in the gap after the very last real sweep — this
  // is what lets a fully-clean 15/15 run still have its streak broken right
  // at the 0:20 checkpoint.
  const last = realSchedule[realSchedule.length - 1];
  const lastEnd = last.timeMs + last.windowMs + 200;
  if (GAME.RUSH_START_MS - lastEnd > 600) {
    const t = Math.round((lastEnd + GAME.RUSH_START_MS) / 2);
    out.push({ timeMs: t, windowMs: Math.min(700, GAME.RUSH_START_MS - t - 150) });
  }
  return out;
}

function _buildRushSchedule(): ScheduledSweep[] {
  const n = GAME.RUSH_SWEEPS;
  const span = GAME.RUSH_END_MS - GAME.RUSH_START_MS;
  const out: ScheduledSweep[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.RUSH_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(GAME.RUSH_WINDOW_FIRST + (GAME.RUSH_WINDOW_LAST - GAME.RUSH_WINDOW_FIRST) * frac);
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
  const clock = new PausableClock();
  const framingProbe = new FramingProbe();
  let cal: CalibrationData | null = null;

  const wristEma = { lx: 0, ly: 0, rx: 0, ry: 0, primed: false };

  let realSchedule: ScheduledSweep[] = [];
  let realIdx = 0;
  let activeReal: ActiveSweep | null = null;

  let decoySchedule: ScheduledSweep[] = [];
  let decoyIdx = 0;
  let activeDecoy: ActiveDecoy | null = null;

  let rushSchedule: ScheduledSweep[] = [];
  let rushIdx = 0;
  let activeRush: ActiveSweep | null = null;
  let mode: 'base' | 'rush' | 'idle' = 'base';
  let rushChecked = false;
  let stormFlashStartMs = 0;

  let realSweepsCompleted = 0;
  let realSweepsMissedOrShortened = 0;
  let decoysCorrectlyUntraced = 0;
  let decoysIncorrectlyTraced = 0;
  let frostThreadsCollected = 0;
  let rushSweepsCompleted = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let isPoseLost = false;

  function _resetState() {
    wristEma.lx = wristEma.ly = wristEma.rx = wristEma.ry = 0;
    wristEma.primed = false;

    realSchedule = _buildRealSchedule();
    decoySchedule = _buildDecoySchedule(realSchedule);
    rushSchedule = _buildRushSchedule();
    realIdx = 0; activeReal = null;
    decoyIdx = 0; activeDecoy = null;
    rushIdx = 0; activeRush = null;
    mode = 'base'; rushChecked = false; stormFlashStartMs = 0;

    realSweepsCompleted = 0; realSweepsMissedOrShortened = 0;
    decoysCorrectlyUntraced = 0; decoysIncorrectlyTraced = 0;
    frostThreadsCollected = 0; rushSweepsCompleted = 0;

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

  function _onCleanSweep() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (frostThreadsCollected < GAME.MAX_THREADS) {
        frostThreadsCollected++;
        sfxFrostThreadCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _hipStable(roles: LandmarkRoles): boolean {
    if (!cal) return false;
    const hipMidNow = _midpt(roles.leftHip, roles.rightHip);
    return _dist2d(hipMidNow, cal.hipMid) < cal.shoulderW * GAME.HIP_SWAY_K;
  }

  function _activateReal(idx: number, now: number) {
    const s = realSchedule[idx];
    activeReal = { idx, startMs: now, deadlineMs: now + s.windowMs, phase: 'RISE', resolved: false };
    sfxArcAppear();
  }

  function _resolveRealHit(a: ActiveSweep) {
    realSweepsCompleted++;
    _onCleanSweep();
    sfxSweepCompleted();
    a.resolved = true;
  }

  function _resolveRealMiss(a: ActiveSweep) {
    realSweepsMissedOrShortened++;
    _breakStreak();
    a.resolved = true;
  }

  function _processReal(roles: LandmarkRoles | null, now: number, elapsed: number) {
    if (!cal) return;
    while (realIdx < realSchedule.length && realSchedule[realIdx].timeMs <= elapsed) {
      if (activeReal && !activeReal.resolved) _resolveRealMiss(activeReal);
      _activateReal(realIdx, now);
      realIdx++;
    }
    const a = activeReal;
    if (!a || a.resolved) return;

    const stable = !!roles && _hipStable(roles);

    if (a.phase === 'RISE') {
      if (stable && roles && roles.leftWrist.y < cal.overheadY && roles.rightWrist.y < cal.overheadY) {
        a.phase = 'FALL';
        return;
      }
      if (now >= a.deadlineMs) { _resolveRealMiss(a); return; }
    } else {
      if (stable && roles && roles.leftWrist.y > cal.lowReturnY && roles.rightWrist.y > cal.lowReturnY) {
        _resolveRealHit(a);
        return;
      }
      if (now >= a.deadlineMs) { _resolveRealMiss(a); return; }
    }
  }

  function _activateDecoy(idx: number, now: number) {
    const s = decoySchedule[idx];
    activeDecoy = { deadlineMs: now + s.windowMs, resolved: false };
  }

  function _processDecoy(roles: LandmarkRoles | null, now: number, elapsed: number) {
    if (!cal) return;
    while (decoyIdx < decoySchedule.length && decoySchedule[decoyIdx].timeMs <= elapsed) {
      if (activeDecoy && !activeDecoy.resolved) { decoysCorrectlyUntraced++; activeDecoy.resolved = true; }
      _activateDecoy(decoyIdx, now);
      decoyIdx++;
    }
    const d = activeDecoy;
    if (!d || d.resolved) return;

    if (roles && roles.leftWrist.y < cal.halfY && roles.rightWrist.y < cal.halfY) {
      decoysIncorrectlyTraced++;
      sfxDecoyTraced();
      _breakStreak();
      d.resolved = true;
      return;
    }
    if (now >= d.deadlineMs) {
      decoysCorrectlyUntraced++;
      d.resolved = true;
    }
  }

  function _activateRush(idx: number, now: number) {
    const s = rushSchedule[idx];
    activeRush = { idx, startMs: now, deadlineMs: now + s.windowMs, phase: 'RISE', resolved: false };
    sfxArcAppear();
  }

  function _processRush(roles: LandmarkRoles | null, now: number, elapsed: number) {
    if (!cal || mode !== 'rush') return;
    while (rushIdx < rushSchedule.length && rushSchedule[rushIdx].timeMs <= elapsed) {
      if (activeRush && !activeRush.resolved) activeRush.resolved = true;
      _activateRush(rushIdx, now);
      rushIdx++;
    }
    const a = activeRush;
    if (a && !a.resolved) {
      const stable = !!roles && _hipStable(roles);
      if (a.phase === 'RISE') {
        if (stable && roles && roles.leftWrist.y < cal.overheadY && roles.rightWrist.y < cal.overheadY) {
          a.phase = 'FALL';
        } else if (now >= a.deadlineMs) {
          a.resolved = true;
        }
      } else {
        if (stable && roles && roles.leftWrist.y > cal.lowReturnY && roles.rightWrist.y > cal.lowReturnY) {
          rushSweepsCompleted++;
          sfxSweepCompleted();
          a.resolved = true;
        } else if (now >= a.deadlineMs) {
          a.resolved = true;
        }
      }
    }
    if (rushIdx >= rushSchedule.length && (!activeRush || activeRush.resolved)) {
      mode = 'idle';
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, realSweepsCompleted * GAME.PTS_REAL));
    const bonusScore = frostThreadsCollected * GAME.PTS_THREAD + rushSweepsCompleted * GAME.PTS_RUSH_SWEEP;
    return {
      realSweepsCompleted, realSweepsMissedOrShortened,
      decoysCorrectlyUntraced, decoysIncorrectlyTraced,
      frostThreadsCollected, rushSweepsCompleted,
      longestCleanStreak, consecutiveMissedFrostWindows: longestWindowMissRun,
      baseScore, bonusScore,
    };
  }

  function _endGame() {
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('The next ridge has answered. Your watch is complete.', 'high');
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
        if (!wristEma.primed) {
          wristEma.lx = rawRoles.leftWrist.x; wristEma.ly = rawRoles.leftWrist.y;
          wristEma.rx = rawRoles.rightWrist.x; wristEma.ry = rawRoles.rightWrist.y;
          wristEma.primed = true;
        } else {
          wristEma.lx = GAME.EMA_WRIST * rawRoles.leftWrist.x + (1 - GAME.EMA_WRIST) * wristEma.lx;
          wristEma.ly = GAME.EMA_WRIST * rawRoles.leftWrist.y + (1 - GAME.EMA_WRIST) * wristEma.ly;
          wristEma.rx = GAME.EMA_WRIST * rawRoles.rightWrist.x + (1 - GAME.EMA_WRIST) * wristEma.rx;
          wristEma.ry = GAME.EMA_WRIST * rawRoles.rightWrist.y + (1 - GAME.EMA_WRIST) * wristEma.ry;
        }
        roles = {
          ...rawRoles,
          leftWrist: { ...rawRoles.leftWrist, x: wristEma.lx, y: wristEma.ly },
          rightWrist: { ...rawRoles.rightWrist, x: wristEma.rx, y: wristEma.ry },
        };
      }
    }

    // Snowstorm Rush trigger — unconditional, evaluated exactly once at 0:20.
    if (!rushChecked && elapsed >= GAME.RUSH_START_MS) {
      rushChecked = true;
      mode = 'rush';
      stormFlashStartMs = now;
      sfxStormStart();
      speak('The sky flashes white. Full sweeps, no stopping — the Snowstorm Rush is here.', 'high');
    }

    if (mode === 'base') {
      _processReal(roles, now, elapsed);
      _processDecoy(roles, now, elapsed);

      if (activeReal && !activeReal.resolved) {
        const windowFrac = Math.max(0, 1 - (now - activeReal.startMs) / (activeReal.deadlineMs - activeReal.startMs));
        drawArcTarget(ctx, w, h, cal, activeReal.phase, windowFrac, 0);
      }
      if (activeDecoy && !activeDecoy.resolved) {
        drawDecoyArc(ctx, w, h, cal);
      }
    } else if (mode === 'rush') {
      _processRush(roles, now, elapsed);
      if (activeRush && !activeRush.resolved) {
        const windowFrac = Math.max(0, 1 - (now - activeRush.startMs) / (activeRush.deadlineMs - activeRush.startMs));
        drawArcTarget(ctx, w, h, cal, activeRush.phase, windowFrac, 0);
      }
    }

    const stormFade = stormFlashStartMs > 0 ? Math.max(0, 1 - (now - stormFlashStartMs) / GAME.STORM_FLASH_MS) : 0;
    if (stormFade > 0) drawStormFlash(ctx, w, h, stormFade);

    drawFrostTally(ctx, w, frostThreadsCollected, GAME.MAX_THREADS);
    const sweepLabel = mode === 'rush' || (mode === 'idle' && elapsed < GAME.RUSH_END_MS)
      ? `Snowstorm Rush · ${rushSweepsCompleted}/${GAME.RUSH_SWEEPS}`
      : `Sweep ${Math.min(realSweepsCompleted + realSweepsMissedOrShortened, GAME.REAL_SWEEP_COUNT)}/${GAME.REAL_SWEEP_COUNT}`;
    drawSweepProgressLabel(ctx, w, h, sweepLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      sweepsText: `${realSweepsCompleted}/${GAME.REAL_SWEEP_COUNT}`,
      streakText: `${cleanStreak}`,
      frostText: `${frostThreadsCollected}/${GAME.MAX_THREADS}`,
      stormActive: mode === 'rush',
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: realSweepsCompleted,
      countTotal: GAME.REAL_SWEEP_COUNT,
      streakLit: cleanStreak % GAME.STREAK_WINDOW,
      streakSize: GAME.STREAK_WINDOW,
      bonusCount: frostThreadsCollected,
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
        timerText: '30s', sweepsText: `0/${GAME.REAL_SWEEP_COUNT}`,
        streakText: '0', frostText: `0/${GAME.MAX_THREADS}`, stormActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.REAL_SWEEP_COUNT,
        streakLit: 0,
        streakSize: GAME.STREAK_WINDOW,
        bonusCount: 0,
      });

      speak('The watch begins. Sweep both arms overhead and back down, all the way through.', 'high');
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
