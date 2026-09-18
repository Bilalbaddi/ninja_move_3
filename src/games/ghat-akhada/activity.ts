// activity.ts — The Ghat Akhada: rep scheduler, depth/press detection, streak
// tracking, and the conditional Guru's Challenge.
//
// 30-second round. A hard counter of 20 real-print reps is scheduled across
// [0, ~19s) — the cadence numbers in the build spec §4.4 are pacing flavour
// only, not a formula to derive the count from (see the spec's implementation
// note). Decoys are scheduled as their OWN independent events in the gaps
// between real prints (roughly one decoy per three real prints), so a
// mis-pressed decoy breaks the clean-rep streak without ever touching the
// realPrintsHit/Missed counters — this is what makes a "20/20 real prints,
// streak broken right at 0:20" session possible (see build spec §9, the
// second hand-traced example).
//
// At exactly 0:20, if the player's current streak-toward-next-token counter
// is > 0 (their most recent resolved event was a clean rep, not a break),
// the Guru's Challenge fires: 6 rapid full-depth prints over 9 seconds,
// all-or-nothing. If the streak was NOT active at 0:20, the challenge never
// occurs this session (build spec §4.4).

import {
  drawSkeleton, drawPrintTarget, drawDecoyTarget, drawGuruRing,
  drawMittiJar, drawRepProgressLabel,
} from './ui';
import {
  sfxPrintAppear, sfxRepScored, sfxDecoyPressed, sfxMittiCollected,
  sfxGuruChallengeStart, sfxGuruChallengeComplete, playCompleteChime, speak, cancelAllSpeech,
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
  DURATION_MS:        30000,
  GURU_START_MS:       20000,
  GURU_END_MS:         29000,
  REAL_PRINT_COUNT:       20,
  STREAK_WINDOW:           5,
  MAX_MITTI:               4,
  DECOY_STRIDE:            3,
  GURU_PRINTS:             6,
  PTS_REAL:                6,
  PTS_MITTI:               5,
  PTS_GURU_PRINT:         12,
  VIS_MIN:               0.4,
  HIT_K:                1.15,
  WINDOW_MS_FIRST:      1600,
  GURU_WINDOW_FIRST:    1350,
  GURU_WINDOW_LAST:      900,
  DEPTH_TOL_K:          0.55, // guru depth check tolerance, as a fraction of markRadius
  EMA_CHEST:             0.4,
};

interface ScheduledPrint { timeMs: number; windowMs: number; }
interface ActivePrint {
  idx: number;
  realPos: Vec2;
  startMs: number;
  deadlineMs: number;
  phase: 'DOWN' | 'RISE';
  resolved: boolean;
}
interface ActiveDecoy {
  pos: Vec2;
  deadlineMs: number;
  resolved: boolean;
}
interface ActiveGuru {
  idx: number;
  deadlineMs: number;
  resolved: boolean;
}

function _dist2d(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function _midpt(a: NormalizedLandmark, b: NormalizedLandmark): Vec2 {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function _buildRealSchedule(): ScheduledPrint[] {
  const n = GAME.REAL_PRINT_COUNT;
  const start = 500;
  // Last print resolves well before the 0:20 check, leaving room for the
  // trailing decoy built in _buildDecoySchedule below.
  const end = GAME.GURU_START_MS - 1800;
  const span = end - start;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(start + span * Math.pow(frac, 0.85)));
  }

  // windowMs only claims part of the gap to the next spawn — never the whole
  // thing — so a real print's window can never overlap the next real print
  // (same no-overlap technique nagada-duel's cue scheduler uses), and there
  // is always some slack left in the gap for an independent decoy event.
  const out: ScheduledPrint[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : times[i] + GAME.WINDOW_MS_FIRST + 200;
    const gap = nextT - times[i];
    const windowMs = Math.max(300, Math.min(GAME.WINDOW_MS_FIRST, Math.round(gap * 0.55)));
    out.push({ timeMs: times[i], windowMs });
  }
  return out;
}

function _buildDecoySchedule(realSchedule: ScheduledPrint[]): ScheduledPrint[] {
  const out: ScheduledPrint[] = [];
  for (let i = 0; i < realSchedule.length - 1; i++) {
    if (i % GAME.DECOY_STRIDE === GAME.DECOY_STRIDE - 1) {
      const a = realSchedule[i].timeMs + realSchedule[i].windowMs + 80;
      const b = realSchedule[i + 1].timeMs - 80;
      if (b > a + 120) {
        const t = Math.round((a + b) / 2);
        out.push({ timeMs: t, windowMs: Math.min(500, b - t) });
      }
    }
  }
  // One more possible decoy in the gap after the very last real print — this
  // is what lets a fully-clean 20/20 run still have its streak broken right
  // at the 0:20 checkpoint (build spec §9's second traced example).
  const last = realSchedule[realSchedule.length - 1];
  const lastEnd = last.timeMs + last.windowMs + 150;
  if (GAME.GURU_START_MS - lastEnd > 500) {
    const t = Math.round((lastEnd + GAME.GURU_START_MS) / 2);
    out.push({ timeMs: t, windowMs: Math.min(700, GAME.GURU_START_MS - t - 100) });
  }
  return out;
}

function _buildGuruSchedule(): ScheduledPrint[] {
  const n = GAME.GURU_PRINTS;
  const span = GAME.GURU_END_MS - GAME.GURU_START_MS;
  const out: ScheduledPrint[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.GURU_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(GAME.GURU_WINDOW_FIRST + (GAME.GURU_WINDOW_LAST - GAME.GURU_WINDOW_FIRST) * frac);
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

export interface ActivityEngine extends PausableActivity {
  startGame: (calData: CalibrationData) => void;
  stop:      () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks): ActivityEngine {
  let running   = false;
  let startTime = 0;
  let cal: CalibrationData | null = null;
  const clock = new PausableClock();
  const framingProbe = new FramingProbe();

  const chestEma = { x: 0, y: 0, primed: false };

  let realSchedule: ScheduledPrint[] = [];
  let realIdx = 0;
  let activeReal: ActivePrint | null = null;

  let decoySchedule: ScheduledPrint[] = [];
  let decoyIdx = 0;
  let activeDecoy: ActiveDecoy | null = null;

  let guruSchedule: ScheduledPrint[] = [];
  let guruIdx = 0;
  let activeGuru: ActiveGuru | null = null;
  let guruChecked = false;
  let mode: 'base' | 'guru' | 'idle' = 'base';

  let realPrintsHit = 0;
  let realPrintsMissed = 0;
  let decoysCorrectlyIgnored = 0;
  let decoysIncorrectlyPressed = 0;
  let mittiTokensCollected = 0;
  let earlyHits = 0;
  let lateHits = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let wasOnActiveStreakAt20s = false;
  let guruChallengeAttempted = false;
  let guruChallengeAllSixClean = false;
  let guruHitsClean = 0;
  let guruAnyMiss = false;

  let isPoseLost = false;

  function _resetState() {
    chestEma.x = 0; chestEma.y = 0; chestEma.primed = false;
    realSchedule = _buildRealSchedule();
    decoySchedule = _buildDecoySchedule(realSchedule);
    guruSchedule = _buildGuruSchedule();
    realIdx = 0; activeReal = null;
    decoyIdx = 0; activeDecoy = null;
    guruIdx = 0; activeGuru = null;
    guruChecked = false;
    mode = 'base';

    realPrintsHit = 0; realPrintsMissed = 0;
    decoysCorrectlyIgnored = 0; decoysIncorrectlyPressed = 0;
    mittiTokensCollected = 0;
    earlyHits = 0; lateHits = 0;

    cleanStreak = 0; longestCleanStreak = 0;
    segmentCount = 0; windowMissRun = 0; longestWindowMissRun = 0;

    wasOnActiveStreakAt20s = false;
    guruChallengeAttempted = false;
    guruChallengeAllSixClean = false;
    guruHitsClean = 0; guruAnyMiss = false;

    isPoseLost = false;
  }

  function _breakStreak() {
    cleanStreak = 0;
    segmentCount = 0;
    windowMissRun++;
    if (windowMissRun > longestWindowMissRun) longestWindowMissRun = windowMissRun;
  }

  function _onCleanRep() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (mittiTokensCollected < GAME.MAX_MITTI) {
        mittiTokensCollected++;
        sfxMittiCollected();
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _resolveRealHit(a: ActivePrint) {
    realPrintsHit++;
    if (a.idx < 10) earlyHits++; else lateHits++;
    _onCleanRep();
    sfxRepScored();
    a.resolved = true;
  }

  function _resolveRealMiss(a: ActivePrint) {
    realPrintsMissed++;
    _breakStreak();
    a.resolved = true;
  }

  function _activateReal(idx: number, now: number) {
    if (!cal) return;
    const s = realSchedule[idx];
    activeReal = {
      idx, realPos: { x: cal.chestNeutral.x, y: cal.depthY },
      startMs: now, deadlineMs: now + s.windowMs, phase: 'DOWN', resolved: false,
    };
    sfxPrintAppear();
  }

  function _processReal(chestPos: Vec2, now: number, elapsed: number) {
    if (!cal) return;
    while (realIdx < realSchedule.length && realSchedule[realIdx].timeMs <= elapsed) {
      if (activeReal && !activeReal.resolved) _resolveRealMiss(activeReal);
      _activateReal(realIdx, now);
      realIdx++;
    }
    const a = activeReal;
    if (!a || a.resolved) return;

    if (a.phase === 'DOWN') {
      if (_dist2d(chestPos, a.realPos) < cal.markRadius * GAME.HIT_K) {
        a.phase = 'RISE';
        return;
      }
      if (now >= a.deadlineMs) { _resolveRealMiss(a); return; }
    } else {
      if (chestPos.y <= cal.riseY) { _resolveRealHit(a); return; }
      if (now >= a.deadlineMs) { _resolveRealMiss(a); return; }
    }
  }

  function _activateDecoy(idx: number, now: number) {
    if (!cal) return;
    const s = decoySchedule[idx];
    activeDecoy = { pos: { x: cal.chestNeutral.x, y: cal.decoyY }, deadlineMs: now + s.windowMs, resolved: false };
  }

  function _processDecoy(chestPos: Vec2, now: number, elapsed: number) {
    if (!cal) return;
    while (decoyIdx < decoySchedule.length && decoySchedule[decoyIdx].timeMs <= elapsed) {
      if (activeDecoy && !activeDecoy.resolved) { decoysCorrectlyIgnored++; activeDecoy.resolved = true; }
      _activateDecoy(decoyIdx, now);
      decoyIdx++;
    }
    const d = activeDecoy;
    if (!d || d.resolved) return;

    if (_dist2d(chestPos, d.pos) < cal.markRadius * GAME.HIT_K) {
      decoysIncorrectlyPressed++;
      sfxDecoyPressed();
      _breakStreak();
      d.resolved = true;
      return;
    }
    if (now >= d.deadlineMs) {
      decoysCorrectlyIgnored++;
      d.resolved = true;
    }
  }

  function _activateGuru(idx: number, now: number) {
    const s = guruSchedule[idx];
    activeGuru = { idx, deadlineMs: now + s.windowMs, resolved: false };
  }

  function _processGuru(chestPos: Vec2, now: number, elapsed: number) {
    if (!cal || mode !== 'guru') return;
    while (guruIdx < guruSchedule.length && guruSchedule[guruIdx].timeMs <= elapsed) {
      if (activeGuru && !activeGuru.resolved) { guruAnyMiss = true; activeGuru.resolved = true; }
      _activateGuru(guruIdx, now);
      guruIdx++;
    }
    const g = activeGuru;
    if (g && !g.resolved) {
      const depthTol = cal.markRadius * GAME.DEPTH_TOL_K;
      if (Math.abs(chestPos.y - cal.depthY) < depthTol) {
        guruHitsClean++;
        sfxRepScored();
        g.resolved = true;
      } else if (now >= g.deadlineMs) {
        guruAnyMiss = true;
        g.resolved = true;
      }
    }
    if (guruIdx >= guruSchedule.length && (!activeGuru || activeGuru.resolved)) {
      guruChallengeAllSixClean = guruHitsClean === GAME.GURU_PRINTS && !guruAnyMiss;
      sfxGuruChallengeComplete();
      mode = 'idle';
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, realPrintsHit * GAME.PTS_REAL));
    const bonusScore = mittiTokensCollected * GAME.PTS_MITTI
      + (guruChallengeAllSixClean ? GAME.GURU_PRINTS * GAME.PTS_GURU_PRINT : 0);
    return {
      realPrintsHit, realPrintsMissed, decoysCorrectlyIgnored, decoysIncorrectlyPressed,
      mittiTokensCollected, wasOnActiveStreakAt20s, guruChallengeAttempted, guruChallengeAllSixClean,
      longestCleanStreak, consecutiveMissedMittiWindows: longestWindowMissRun,
      baseScore, bonusScore, earlyHits, lateHits,
    };
  }

  function _endGame() {
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('The count is honest now. Full depth, every rep.', 'high');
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

    let chestPos: Vec2 = { x: chestEma.x, y: chestEma.y };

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
      }
    }

    // Guru's Challenge decision — evaluated exactly once, at the 0:20 mark.
    if (!guruChecked && elapsed >= GAME.GURU_START_MS) {
      guruChecked = true;
      wasOnActiveStreakAt20s = cleanStreak > 0;
      if (wasOnActiveStreakAt20s) {
        guruChallengeAttempted = true;
        mode = 'guru';
        sfxGuruChallengeStart();
        speak('The guru steps in. Six prints, full depth, no missing one.', 'high');
      } else {
        mode = 'idle';
      }
    }

    if (mode === 'base') {
      _processReal(chestPos, now, elapsed);
      _processDecoy(chestPos, now, elapsed);

      if (activeReal && !activeReal.resolved) {
        const a = activeReal;
        const windowMs = a.deadlineMs - a.startMs;
        drawPrintTarget(ctx, a.realPos, w, h, cal.markRadius, now - a.startMs, windowMs, a.phase === 'RISE');
      }
      if (activeDecoy && !activeDecoy.resolved) {
        drawDecoyTarget(ctx, activeDecoy.pos, w, h, cal.markRadius);
      }
    } else if (mode === 'guru') {
      _processGuru(chestPos, now, elapsed);
      drawGuruRing(ctx, cal.chestNeutral.x, w, h, cal.markRadius, activeGuru?.idx ?? -1, guruHitsClean);
    }

    drawMittiJar(ctx, w, mittiTokensCollected, GAME.MAX_MITTI);
    const repLabel = mode === 'guru'
      ? `Guru's Challenge · ${guruHitsClean}/${GAME.GURU_PRINTS}`
      : `Rep ${Math.min(realPrintsHit + realPrintsMissed, GAME.REAL_PRINT_COUNT)}/${GAME.REAL_PRINT_COUNT}`;
    drawRepProgressLabel(ctx, w, h, repLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      repsText:  `${realPrintsHit}/${GAME.REAL_PRINT_COUNT}`,
      streakText: `${cleanStreak}`,
      mittiText: `${mittiTokensCollected}/${GAME.MAX_MITTI}`,
      guruActive: mode === 'guru',
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: realPrintsHit,
      countTotal: GAME.REAL_PRINT_COUNT,
      streakLit: cleanStreak % GAME.STREAK_WINDOW,
      streakSize: GAME.STREAK_WINDOW,
      bonusCount: mittiTokensCollected,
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
        timerText: '30s', repsText: `0/${GAME.REAL_PRINT_COUNT}`,
        streakText: '0', mittiText: `0/${GAME.MAX_MITTI}`, guruActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.REAL_PRINT_COUNT,
        streakLit: 0,
        streakSize: GAME.STREAK_WINDOW,
        bonusCount: 0,
      });

      speak('The dand begins. Full depth, every time — the guru is counting.', 'high');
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
