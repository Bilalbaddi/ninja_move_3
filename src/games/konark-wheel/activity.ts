// activity.ts — The Konark Wheel: switch scheduler, knee-rotation + shoulder-level
// detection, streak tracking, and the unconditional Utsav (Festival Rush).
//
// 30-second round. A hard counter of 20 non-rush switches is scheduled across
// [0, ~20s) — the cadence numbers in the build spec §4.5 are pacing flavour
// only, not a formula to derive the count from (see the spec's implementation
// note: the Utsav eats 8 of the last 10 seconds, so cadence math alone would
// undershoot 20).
//
// At exactly 0:20, UNCONDITIONALLY (no streak gate, unlike The Ghat Akhada's
// Guru's Challenge), temple bells sound and the Utsav begins: marks appear on
// both sides at once, and the player must cross fully from one side to the
// other — touching both the left and right floor mark, shoulders level the
// whole time — within each ~1-second window, for up to 8 double-switches.
//
// See ./scoring.ts and src/lib/scoring/ten-worlds-spine.ts for how base/bonus
// points resolve to a Musculage. The streak-every-5 bonus (§4.3) reconciles
// exactly against 20 base switches (20/5 = 4 complete streaks) — no per-side
// or extra cap needed here, unlike some of this game's siblings.

import {
  drawSkeleton, drawFloorMark, drawShoulderFaultLight,
  drawGhungrooTally, drawUtsavPulse, drawSwitchProgressLabel,
} from './ui';
import {
  sfxMarkAppear, sfxSwitchScored, sfxShoulderTiltFault, sfxBellCollected,
  sfxUtsavStart, sfxUtsavDoubleScored, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, Baseline, RawGameData,
  LandmarkRoles, FrameCallback, HUDState, Vec2,
} from './types';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';

const GAME = {
  DURATION_MS:          30000,
  SWITCH_COUNT:             20,
  STREAK_FOR_BELL:           5,
  MAX_BELLS:                 4,
  UTSAV_START_MS:        20000,
  UTSAV_END_MS:          28000,
  UTSAV_DOUBLE_COUNT:        8,
  PTS_SWITCH:                6,
  PTS_BELL:                  5,
  PTS_UTSAV_DOUBLE:          8,
  VIS_MIN:                 0.4,
  HIT_K:                   1.15,
  SHOULDER_TILT_TOL_K:     0.16, // fraction of shoulderW
  WINDOW_MS_PHASE1:       2100,
  WINDOW_MS_PHASE2:       1700,
  WINDOW_MS_PHASE3:       1300,
  PHASE1_END_MS:         10000,
  PHASE2_END_MS:         20000,
  UTSAV_WINDOW_FIRST:      900,
  UTSAV_WINDOW_LAST:       700,
  EMA_KNEE:                0.5,
};

type Side = 'left' | 'right';

interface ScheduledSwitch { timeMs: number; windowMs: number; side: Side; }
interface ScheduledUtsav { timeMs: number; windowMs: number; }

interface ActiveSwitch {
  idx: number;
  side: Side;
  target: Vec2;
  startMs: number;
  deadlineMs: number;
  resolved: boolean;
  wobbled: boolean;
}

interface ActiveUtsav {
  idx: number;
  leftTarget: Vec2;
  rightTarget: Vec2;
  startMs: number;
  deadlineMs: number;
  leftHit: boolean;
  rightHit: boolean;
  resolved: boolean;
}

function _dist2d(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function _midpt(a: NormalizedLandmark, b: NormalizedLandmark): Vec2 {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function _clampFrac(v: number): number {
  return Math.max(0.05, Math.min(0.95, v));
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

function _phaseWindow(t: number): number {
  if (t < GAME.PHASE1_END_MS) return GAME.WINDOW_MS_PHASE1;
  if (t < GAME.PHASE2_END_MS) return GAME.WINDOW_MS_PHASE2;
  return GAME.WINDOW_MS_PHASE3;
}

function _buildBaseSchedule(): ScheduledSwitch[] {
  const n = GAME.SWITCH_COUNT;
  const start = 500;
  const end = GAME.UTSAV_START_MS - 1500;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * Math.pow(frac, 0.85)));
  }

  const out: ScheduledSwitch[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.WINDOW_MS_PHASE1 + 200;
    const gap = nextT - times[i];
    const windowMs = Math.max(300, Math.min(_phaseWindow(times[i]), Math.round(gap * 0.6)));
    const side: Side = i % 2 === 0 ? 'left' : 'right';
    out.push({ timeMs: times[i], windowMs, side });
  }
  return out;
}

function _buildUtsavSchedule(): ScheduledUtsav[] {
  const n = GAME.UTSAV_DOUBLE_COUNT;
  const span = GAME.UTSAV_END_MS - GAME.UTSAV_START_MS;
  const out: ScheduledUtsav[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.UTSAV_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(GAME.UTSAV_WINDOW_FIRST + (GAME.UTSAV_WINDOW_LAST - GAME.UTSAV_WINDOW_FIRST) * frac);
    out.push({ timeMs: t, windowMs });
  }
  return out;
}

function _sideTarget(bl: Baseline, side: Side): Vec2 {
  const sign = side === 'left' ? -1 : 1;
  return {
    x: _clampFrac(bl.kneeMidNeutral.x + sign * bl.markOffsetX),
    y: _clampFrac(bl.kneeMidNeutral.y),
  };
}

function _shoulderLevel(roles: LandmarkRoles, bl: Baseline): boolean {
  const tilt = roles.leftShoulder.y - roles.rightShoulder.y;
  const tol = bl.shoulderW * GAME.SHOULDER_TILT_TOL_K;
  return Math.abs(tilt - bl.shoulderTiltBaseline) < tol;
}

export interface ActivityCallbacks {
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost:  (lost: boolean) => void;
  onComplete:  (rawData: RawGameData) => void;
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop:  () => void;
}

export interface ActivityEngine extends PausableActivity {
  startGame: (baseline: Baseline) => void;
  stop:      () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running   = false;
  let startTime = 0;
  const clock = new PausableClock();
  const framingProbe = new FramingProbe();
  let bl: Baseline | null = null;

  let mode: 'base' | 'utsav' | 'idle' = 'base';
  let utsavChecked = false;

  let baseSchedule: ScheduledSwitch[] = [];
  let baseIdx = 0;
  let activeSwitch: ActiveSwitch | null = null;

  let utsavSchedule: ScheduledUtsav[] = [];
  let utsavIdx = 0;
  let activeUtsav: ActiveUtsav | null = null;

  const kneeEma = { x: 0, y: 0, primed: false };

  let cleanSwitchesCompleted = 0;
  let switchesMissedOrWobbled = 0;
  let ghungroBellsCollected = 0;
  let utsavDoubleSwitchesCompleted = 0;
  let earlySwitches = 0;
  let lateSwitches = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let isPoseLost = false;

  function _resetState() {
    mode = 'base';
    utsavChecked = false;

    baseSchedule = _buildBaseSchedule();
    baseIdx = 0;
    activeSwitch = null;

    utsavSchedule = _buildUtsavSchedule();
    utsavIdx = 0;
    activeUtsav = null;

    kneeEma.x = 0; kneeEma.y = 0; kneeEma.primed = false;

    cleanSwitchesCompleted = 0;
    switchesMissedOrWobbled = 0;
    ghungroBellsCollected = 0;
    utsavDoubleSwitchesCompleted = 0;
    earlySwitches = 0;
    lateSwitches = 0;

    cleanStreak = 0;
    longestCleanStreak = 0;
    segmentCount = 0;
    windowMissRun = 0;
    longestWindowMissRun = 0;

    isPoseLost = false;
  }

  function _breakStreak() {
    cleanStreak = 0;
    segmentCount = 0;
    windowMissRun++;
    if (windowMissRun > longestWindowMissRun) longestWindowMissRun = windowMissRun;
  }

  function _onCleanSwitch() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_FOR_BELL) {
      if (ghungroBellsCollected < GAME.MAX_BELLS) {
        ghungroBellsCollected++;
        sfxBellCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _resolveSwitchClean(a: ActiveSwitch) {
    cleanSwitchesCompleted++;
    if (a.idx < 10) earlySwitches++; else lateSwitches++;
    _onCleanSwitch();
    sfxSwitchScored();
    a.resolved = true;
  }

  function _resolveSwitchMiss(a: ActiveSwitch) {
    switchesMissedOrWobbled++;
    _breakStreak();
    a.resolved = true;
  }

  function _activateSwitch(idx: number, now: number) {
    if (!bl) return;
    const s = baseSchedule[idx];
    activeSwitch = {
      idx, side: s.side, target: _sideTarget(bl, s.side),
      startMs: now, deadlineMs: now + s.windowMs, resolved: false, wobbled: false,
    };
    sfxMarkAppear();
  }

  function _processBase(kneePos: Vec2, shoulderOk: boolean, now: number, elapsed: number) {
    if (!bl) return;
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeSwitch && !activeSwitch.resolved) _resolveSwitchMiss(activeSwitch);
      _activateSwitch(baseIdx, now);
      baseIdx++;
    }
    const a = activeSwitch;
    if (!a || a.resolved) return;

    const kneeHit = _dist2d(kneePos, a.target) < bl.markRadius * GAME.HIT_K;
    if (kneeHit && shoulderOk) {
      _resolveSwitchClean(a);
      return;
    }
    if (kneeHit && !shoulderOk && !a.wobbled) {
      a.wobbled = true;
      sfxShoulderTiltFault();
    }
    if (now >= a.deadlineMs) {
      _resolveSwitchMiss(a);
    }
  }

  function _resolveUtsavClean(u: ActiveUtsav) {
    utsavDoubleSwitchesCompleted++;
    sfxUtsavDoubleScored();
    u.resolved = true;
  }

  function _resolveUtsavMiss(u: ActiveUtsav) {
    u.resolved = true;
  }

  function _activateUtsav(idx: number, now: number) {
    if (!bl) return;
    const s = utsavSchedule[idx];
    activeUtsav = {
      idx, leftTarget: _sideTarget(bl, 'left'), rightTarget: _sideTarget(bl, 'right'),
      startMs: now, deadlineMs: now + s.windowMs, leftHit: false, rightHit: false, resolved: false,
    };
  }

  function _processUtsav(kneePos: Vec2, shoulderOk: boolean, now: number, elapsed: number) {
    if (!bl) return;
    while (utsavIdx < utsavSchedule.length && utsavSchedule[utsavIdx].timeMs <= elapsed) {
      if (activeUtsav && !activeUtsav.resolved) _resolveUtsavMiss(activeUtsav);
      _activateUtsav(utsavIdx, now);
      utsavIdx++;
    }
    const u = activeUtsav;
    if (!u || u.resolved) return;

    if (shoulderOk) {
      if (!u.leftHit && _dist2d(kneePos, u.leftTarget) < bl.markRadius * GAME.HIT_K) u.leftHit = true;
      if (!u.rightHit && _dist2d(kneePos, u.rightTarget) < bl.markRadius * GAME.HIT_K) u.rightHit = true;
    }
    if (u.leftHit && u.rightHit) {
      _resolveUtsavClean(u);
      return;
    }
    if (now >= u.deadlineMs) {
      _resolveUtsavMiss(u);
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanSwitchesCompleted * GAME.PTS_SWITCH));
    const bonusScore = ghungroBellsCollected * GAME.PTS_BELL + utsavDoubleSwitchesCompleted * GAME.PTS_UTSAV_DOUBLE;
    return {
      cleanSwitchesCompleted, switchesMissedOrWobbled, ghungroBellsCollected, utsavDoubleSwitchesCompleted,
      longestCleanStreak, consecutiveMissedBellWindows: longestWindowMissRun,
      baseScore, bonusScore, earlySwitches, lateSwitches,
    };
  }

  function _endGame() {
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('The wheel turns true. Grounded and controlled, all the way through.', 'high');
    callbacks.onComplete(_getRawData());
  }

  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!running || !bl) return;

    framingProbe.sample(performance.now(), !!lm && lm.length > 0);
    if (clock.isPaused()) return;

    const now = clock.nowMs();
    const elapsed = now - startTime;

    if (elapsed >= GAME.DURATION_MS) { _endGame(); return; }

    if (!lm && !isPoseLost) { isPoseLost = true; callbacks.onPoseLost(true); }
    else if (lm && isPoseLost) { isPoseLost = false; callbacks.onPoseLost(false); }

    ctx.clearRect(0, 0, w, h);

    let kneePos: Vec2 = { x: kneeEma.x, y: kneeEma.y };
    let shoulderOk = true;
    let roles: LandmarkRoles | null = null;

    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      roles = _getRoles(lm);
      if (roles) {
        const raw = _midpt(roles.leftKnee, roles.rightKnee);
        if (!kneeEma.primed) {
          kneeEma.x = raw.x; kneeEma.y = raw.y; kneeEma.primed = true;
        } else {
          kneeEma.x = GAME.EMA_KNEE * raw.x + (1 - GAME.EMA_KNEE) * kneeEma.x;
          kneeEma.y = GAME.EMA_KNEE * raw.y + (1 - GAME.EMA_KNEE) * kneeEma.y;
        }
        kneePos = { x: kneeEma.x, y: kneeEma.y };
        shoulderOk = _shoulderLevel(roles, bl);
      }
    }

    // The Utsav — evaluated exactly once, unconditionally, at the 0:20 mark.
    if (!utsavChecked && elapsed >= GAME.UTSAV_START_MS) {
      utsavChecked = true;
      if (activeSwitch && !activeSwitch.resolved) _resolveSwitchMiss(activeSwitch);
      mode = 'utsav';
      sfxUtsavStart();
      speak('The temple bells sound. Both sides, together, in rhythm.', 'high');
    }

    if (mode === 'base' && roles) {
      _processBase(kneePos, shoulderOk, now, elapsed);
    } else if (mode === 'utsav' && roles) {
      _processUtsav(kneePos, shoulderOk, now, elapsed);
      if (utsavIdx >= utsavSchedule.length && (!activeUtsav || activeUtsav.resolved)) {
        mode = 'idle';
      }
    }

    if (mode === 'base' && activeSwitch && !activeSwitch.resolved) {
      drawFloorMark(
        ctx, activeSwitch.target, w, h, bl.markRadius,
        now - activeSwitch.startMs, activeSwitch.deadlineMs - activeSwitch.startMs, false,
      );
    }
    if (mode === 'utsav') {
      drawUtsavPulse(ctx, w, h, now);
      if (activeUtsav && !activeUtsav.resolved) {
        const windowMs = activeUtsav.deadlineMs - activeUtsav.startMs;
        const elapsedInWindow = now - activeUtsav.startMs;
        drawFloorMark(ctx, activeUtsav.leftTarget, w, h, bl.markRadius, elapsedInWindow, windowMs, activeUtsav.leftHit);
        drawFloorMark(ctx, activeUtsav.rightTarget, w, h, bl.markRadius, elapsedInWindow, windowMs, activeUtsav.rightHit);
      }
    }

    drawShoulderFaultLight(ctx, w * 0.5, h * 0.9, !!roles && !shoulderOk);
    drawGhungrooTally(ctx, w, ghungroBellsCollected, GAME.MAX_BELLS);
    const label = mode === 'utsav'
      ? `Surya Vandana · Utsav ${utsavDoubleSwitchesCompleted}/${GAME.UTSAV_DOUBLE_COUNT}`
      : `The Konark Wheel · switch ${Math.min(cleanSwitchesCompleted + switchesMissedOrWobbled, GAME.SWITCH_COUNT)}/${GAME.SWITCH_COUNT}`;
    drawSwitchProgressLabel(ctx, w, h, label);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      switchesText: `${cleanSwitchesCompleted}/${GAME.SWITCH_COUNT}`,
      streakText: `${cleanStreak}`,
      bellsText: `${ghungroBellsCollected}/${GAME.MAX_BELLS}`,
      utsavActive: mode === 'utsav',
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: cleanSwitchesCompleted,
      countTotal: GAME.SWITCH_COUNT,
      streakLit: cleanStreak % GAME.STREAK_FOR_BELL,
      streakSize: GAME.STREAK_FOR_BELL,
      bonusCount: ghungroBellsCollected,
    });
  }

  const engine: ActivityEngine = {
    startGame(baseline: Baseline) {
      running = true;
      clock.start();
      framingProbe.reset();
      startTime = clock.nowMs();
      registerPausableActivity(engine);
      bl = baseline;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s', switchesText: `0/${GAME.SWITCH_COUNT}`, streakText: '0',
        bellsText: `0/${GAME.MAX_BELLS}`, utsavActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.SWITCH_COUNT,
        streakLit: 0,
        streakSize: GAME.STREAK_FOR_BELL,
        bonusCount: 0,
      });

      speak('Rotate your knees toward the glowing mark, shoulders still and level.', 'high');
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
