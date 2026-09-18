// activity.ts — The Nagada Duel: cue scheduler, position-hold detection, streak/ember tracking.
//
// 30-second round. Exactly 30 non-storm live cues (low DHA / high TA) plus a
// fixed 10 decoys are scheduled across [0,15) and [22,30); the Chingari
// Toofan storm fires exactly 14 rapid-fire live cues every 0.5s from 15.0s
// to 21.5s, no decoys. See the build spec §4.4 for why the count is a hard
// contract rather than something derived from the pacing intervals.

import {
  drawSkeleton, drawCueFlash, drawEmberJar, drawStormOverlay, drawStreakLabel,
} from './ui';
import {
  sfxLowCue, sfxHighCue, sfxDecoyCue, sfxCorrectAnswer, sfxWrongAnswer,
  sfxEmberCollected, sfxStormStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  PlankPosition, CueType,
} from './types';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';

const GAME = {
  DURATION_MS:        30000,
  STORM_START_MS:      15000,
  STORM_END_MS:         22000,
  STORM_INTERVAL_MS:      500,
  STORM_CUES:               14,
  MAX_EMBERS:                6,
  STREAK_TARGET:             5,
  PTS_LIVE:                  4,
  PTS_EMBER:                 5,
  PTS_STORM:                 6,
  VIS_MIN:                 0.4,
  HAND_ANGLE_MIN:           150,
  FOREARM_ANGLE_MAX:        110,
  CUE_FLASH_MS:             600,
};

interface ScheduledCue {
  timeMs: number;
  type: CueType;
  isStorm: boolean;
}

interface ActiveCue {
  idx: number;
  type: CueType;
  isStorm: boolean;
  startMs: number;
  deadlineMs: number;
  startPosition: PlankPosition;
  resolved: boolean;
}

// Non-storm live/decoy allocation — sums to exactly 30 live cues, 10 decoys.
// Front-loaded slower, back-loaded faster, per the build spec's pacing flavour.
const NON_STORM_BUCKETS = [
  { startS: 0,  endS: 10, live: 9,  decoy: 2 },
  { startS: 10, endS: 15, live: 6,  decoy: 2 },
  { startS: 22, endS: 30, live: 15, decoy: 6 },
];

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

function _classifyPosition(lm: NormalizedLandmark[] | null): PlankPosition {
  if (!lm) return 'transition';
  const ls = lm[11], rs = lm[12], le = lm[13], re = lm[14], lw = lm[15], rw = lm[16];
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  if (![ls, rs, le, re, lw, rw].every(vis)) return 'transition';

  const leftAngle  = _angleDeg(ls, le, lw);
  const rightAngle = _angleDeg(rs, re, rw);
  const avg        = (leftAngle + rightAngle) / 2;

  if (avg >= GAME.HAND_ANGLE_MIN) return 'hands';
  if (avg <= GAME.FOREARM_ANGLE_MAX) return 'forearms';
  return 'transition';
}

function _buildSchedule(): ScheduledCue[] {
  const schedule: ScheduledCue[] = [];

  for (const b of NON_STORM_BUCKETS) {
    const total = b.live + b.decoy;
    const dur   = b.endS - b.startS;
    const slots: { t: number; isDecoy: boolean }[] = [];
    for (let i = 0; i < total; i++) {
      slots.push({ t: b.startS + (i + 0.5) * dur / total, isDecoy: false });
    }
    if (b.decoy > 0) {
      const stride = total / b.decoy;
      for (let d = 0; d < b.decoy; d++) {
        const idx = Math.min(total - 1, Math.floor(d * stride + stride / 2));
        slots[idx].isDecoy = true;
      }
    }
    for (const slot of slots) {
      const type: CueType = slot.isDecoy ? 'decoy' : (Math.random() < 0.5 ? 'low' : 'high');
      schedule.push({ timeMs: Math.round(slot.t * 1000), type, isStorm: false });
    }
  }

  for (let i = 0; i < GAME.STORM_CUES; i++) {
    const t = GAME.STORM_START_MS + i * GAME.STORM_INTERVAL_MS;
    const type: CueType = Math.random() < 0.5 ? 'low' : 'high';
    schedule.push({ timeMs: t, type, isStorm: true });
  }

  schedule.sort((a, b) => a.timeMs - b.timeMs);
  return schedule;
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

  const clock = new PausableClock();
  const framingProbe = new FramingProbe();

  let schedule: ScheduledCue[] = [];
  let cueIdx = 0;
  let activeCue: ActiveCue | null = null;

  let lastCueFiredMs = 0;
  let lastCueType: CueType = 'decoy';
  let stormAnnounced = false;

  let liveCuesAnswered = 0;
  let liveCuesMissed = 0;
  let decoysCorrectlyIgnored = 0;
  let decoysIncorrectlyActedOn = 0;
  let embersCollected = 0;
  let stormCuesAnswered = 0;

  let currentStreak = 0;
  let longestCleanStreak = 0;
  let missedWindowRun = 0;
  let longestMissedWindowRun = 0;

  let isPoseLost = false;

  function _resetState() {
    schedule = _buildSchedule();
    cueIdx = 0;
    activeCue = null;
    lastCueFiredMs = 0;
    stormAnnounced = false;
    liveCuesAnswered = 0;
    liveCuesMissed = 0;
    decoysCorrectlyIgnored = 0;
    decoysIncorrectlyActedOn = 0;
    embersCollected = 0;
    stormCuesAnswered = 0;
    currentStreak = 0;
    longestCleanStreak = 0;
    missedWindowRun = 0;
    longestMissedWindowRun = 0;
    isPoseLost = false;
  }

  function _onStreakHit() {
    currentStreak++;
    if (currentStreak > longestCleanStreak) longestCleanStreak = currentStreak;
    if (currentStreak >= GAME.STREAK_TARGET) {
      if (embersCollected < GAME.MAX_EMBERS) {
        embersCollected++;
        sfxEmberCollected();
      }
      currentStreak = 0;
      missedWindowRun = 0;
    }
  }

  function _onStreakBreak() {
    missedWindowRun++;
    if (missedWindowRun > longestMissedWindowRun) longestMissedWindowRun = missedWindowRun;
    currentStreak = 0;
  }

  function _resolveCorrectLive(cue: ActiveCue) {
    cue.resolved = true;
    sfxCorrectAnswer();
    if (cue.isStorm) stormCuesAnswered = Math.min(GAME.STORM_CUES, stormCuesAnswered + 1);
    else liveCuesAnswered++;
    _onStreakHit();
  }

  function _resolveMissLive(cue: ActiveCue) {
    cue.resolved = true;
    sfxWrongAnswer();
    if (!cue.isStorm) liveCuesMissed++;
    _onStreakBreak();
  }

  function _resolveBadDecoy(cue: ActiveCue) {
    cue.resolved = true;
    sfxWrongAnswer();
    decoysIncorrectlyActedOn++;
    _onStreakBreak();
  }

  function _resolveGoodDecoy(cue: ActiveCue) {
    cue.resolved = true;
    decoysCorrectlyIgnored++;
  }

  function _forceExpire(cue: ActiveCue) {
    if (cue.type !== 'decoy') _resolveMissLive(cue);
    else _resolveGoodDecoy(cue);
  }

  function _activateCue(idx: number, now: number, position: PlankPosition) {
    const c = schedule[idx];
    const next = schedule[idx + 1];
    const gap = next ? next.timeMs - c.timeMs : (c.isStorm ? GAME.STORM_INTERVAL_MS : 1500);
    const floor = c.isStorm ? 300 : 500;
    const cap   = c.isStorm ? 450 : 1800;
    const windowMs = Math.max(floor, Math.min(cap, gap - 60));

    activeCue = {
      idx, type: c.type, isStorm: c.isStorm,
      startMs: now, deadlineMs: now + windowMs,
      startPosition: position, resolved: false,
    };
    lastCueFiredMs = now;
    lastCueType    = c.type;

    if (c.type === 'low') sfxLowCue();
    else if (c.type === 'high') sfxHighCue();
    else sfxDecoyCue();
  }

  function _evaluateActiveCue(position: PlankPosition, now: number) {
    const cue = activeCue;
    if (!cue || cue.resolved) return;

    if (cue.type !== 'decoy') {
      const target = cue.type === 'low' ? 'forearms' : 'hands';
      if (position === target) { _resolveCorrectLive(cue); return; }
      if (now >= cue.deadlineMs) _resolveMissLive(cue);
    } else {
      const opposite: PlankPosition | null =
        cue.startPosition === 'hands' ? 'forearms' : cue.startPosition === 'forearms' ? 'hands' : null;
      if (opposite && position === opposite) { _resolveBadDecoy(cue); return; }
      if (now >= cue.deadlineMs) _resolveGoodDecoy(cue);
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, liveCuesAnswered * GAME.PTS_LIVE));
    const bonusScore = embersCollected * GAME.PTS_EMBER + stormCuesAnswered * GAME.PTS_STORM;
    return {
      liveCuesAnswered, liveCuesMissed, decoysCorrectlyIgnored, decoysIncorrectlyActedOn,
      embersCollected, stormCuesAnswered, longestCleanStreak,
      consecutiveMissedEmberWindows: longestMissedWindowRun,
      baseScore, bonusScore,
    };
  }

  function _endGame(now: number) {
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    if (activeCue && !activeCue.resolved) _forceExpire(activeCue);
    playCompleteChime();
    speak('The duel is over. Let the fire show your reflexes.', 'high');
    callbacks.onComplete(_getRawData());
    void now;
  }

  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!running) return;

    framingProbe.sample(performance.now(), !!lm && lm.length > 0);
    if (clock.isPaused()) return;

    const now     = clock.nowMs();
    const elapsed = now - startTime;

    if (elapsed >= GAME.DURATION_MS) { _endGame(now); return; }

    if (!lm && !isPoseLost) { isPoseLost = true; callbacks.onPoseLost(true); }
    else if (lm && isPoseLost) { isPoseLost = false; callbacks.onPoseLost(false); }

    const position = _classifyPosition(lm);

    while (cueIdx < schedule.length && schedule[cueIdx].timeMs <= elapsed) {
      if (activeCue && !activeCue.resolved) _forceExpire(activeCue);
      _activateCue(cueIdx, now, position);
      cueIdx++;
    }

    _evaluateActiveCue(position, now);

    const stormActive = elapsed >= GAME.STORM_START_MS && elapsed < GAME.STORM_END_MS;
    if (stormActive && !stormAnnounced) {
      stormAnnounced = true;
      sfxStormStart();
      speak('Chingari Toofan!', 'high');
    }

    ctx.clearRect(0, 0, w, h);
    if (stormActive) drawStormOverlay(ctx, w, h, now);
    if (lm) drawSkeleton(lm, ctx, w, h);

    if (lastCueFiredMs > 0) {
      const p = (now - lastCueFiredMs) / GAME.CUE_FLASH_MS;
      if (p < 1) drawCueFlash(ctx, w, h, lastCueType, p);
    }

    drawEmberJar(ctx, w, h, embersCollected, GAME.MAX_EMBERS);
    drawStreakLabel(ctx, w, h, currentStreak, GAME.STREAK_TARGET);

    callbacks.onHUDUpdate({
      timerText:  Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      embersText: `${embersCollected}/${GAME.MAX_EMBERS}`,
      streakText: `${currentStreak}/${GAME.STREAK_TARGET}`,
      stormActive,
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: embersCollected,
      countTotal: GAME.MAX_EMBERS,
      streakLit: currentStreak % GAME.STREAK_TARGET,
      streakSize: GAME.STREAK_TARGET,
      bonusCount: stormCuesAnswered,
    });
  }

  const engine: ActivityEngine = {
    startGame(calData: CalibrationData) {
      void calData;
      running = true;
      clock.start();
      framingProbe.reset();
      startTime = clock.nowMs();
      registerPausableActivity(engine);
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s',
        embersText: `0/${GAME.MAX_EMBERS}`,
        streakText: `0/${GAME.STREAK_TARGET}`,
        stormActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.MAX_EMBERS,
        streakLit: 0,
        streakSize: GAME.STREAK_TARGET,
        bonusCount: 0,
      });

      speak('The duel begins. Low beat, drop to your forearms. High beat, push up to your hands.', 'high');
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
