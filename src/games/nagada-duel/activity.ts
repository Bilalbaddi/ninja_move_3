// activity.ts — The Nagada Duel: cue scheduler, position-hold detection, streak/ember tracking.
//
// 30-second round. Exactly 30 non-storm live cues (low DHA / high TA) plus a
// fixed 10 decoys are scheduled across [0,15) and [22,30); the Chingari
// Toofan storm fires exactly 14 rapid-fire live cues every 0.5s from 15.0s
// to 21.5s, no decoys. See the build spec §4.4 for why the count is a hard
// contract rather than something derived from the pacing intervals. This
// timeline is FROZEN — nothing below changes cue count, cadence, storm
// timing or decoy placement.

import {
  drawSkeleton, drawCueFlash, drawEmberJar, drawStormOverlay, drawStreakLabel,
} from './ui';
import {
  sfxLowCue, sfxHighCue, sfxDecoyCue, sfxCorrectAnswer, sfxWrongAnswer,
  sfxEmberCollected, sfxStormStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  PlankPosition, CueType, RepLogEntry, RepFaultReason,
} from './types';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';
import type { GameEventBus } from '@/lib/fun/event-bus';

export const GAME = {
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
  /** 3.1's compensation-trick fix — see `_elbowsAtWristHeight` below. A
   *  half-bent elbow that hasn't actually come down onto the forearm reads
   *  the same ANGLE as a true forearms-down position but leaves the elbow
   *  well above the wrist rather than resting alongside it. Scale-free
   *  (normalized by forearm length), no new calibration. */
  FOREARM_HEIGHT_RATIO_MAX: 0.6,
  /** 3.1's decoy-jitter fix — a "moved on the decoy" call requires the
   *  opposite position to be held for this many ms, not a single noisy
   *  frame. Comfortably inside even the shortest decoy window (500ms
   *  non-storm floor) for a genuine, deliberate move, while filtering a
   *  one-frame jitter spike. */
  DECOY_CONFIRM_MS:         120,
};

// Non-storm live/decoy allocation — sums to exactly 30 live cues, 10 decoys.
// Front-loaded slower, back-loaded faster, per the build spec's pacing flavour.
const NON_STORM_BUCKETS = [
  { startS: 0,  endS: 10, live: 9,  decoy: 2 },
  { startS: 10, endS: 15, live: 6,  decoy: 2 },
  { startS: 22, endS: 30, live: 15, decoy: 6 },
];

/** Total scheduled live cues (non-storm) — derived from the bucket table
 *  above rather than hand-typed, so scoring/theme/report always agree with
 *  the actual schedule. */
export const LIVE_CUES = NON_STORM_BUCKETS.reduce((sum, b) => sum + b.live, 0);
/** Total scheduled decoys — same derivation reasoning as LIVE_CUES. */
export const DECOYS = NON_STORM_BUCKETS.reduce((sum, b) => sum + b.decoy, 0);

/**
 * How many embers a perfect run can ACTUALLY collect — derived, never
 * hand-typed. An ember is earned once per STREAK_TARGET clean answers in a
 * row, and LIVE_CUES(30) / STREAK_TARGET(5) = 6, which already equals
 * MAX_EMBERS. Kept as a named export so scoring.ts and the theme config
 * import this instead of re-deriving or hand-copying it.
 */
export const REACHABLE_EMBERS = Math.min(
  GAME.MAX_EMBERS,
  Math.floor(LIVE_CUES / GAME.STREAK_TARGET),
);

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
  // Read-only diagnostics (see types.ts's RepLogEntry) — never read by any
  // decision below except oppositeSinceMs, which is the decoy sustained-hold
  // gate itself (3.1's fix), not a scoring input.
  cueElapsedMs: number;
  peakSignal: number;
  reachedAtMs?: number;
  /** Decoy-only: elapsed-ms timestamp the position FIRST read as the
   *  opposite of startPosition, reset to null the instant it reads anything
   *  else. A bad-decoy call requires this to have held for
   *  GAME.DECOY_CONFIRM_MS — a single noisy frame can never trigger it. */
  oppositeSinceMs: number | null;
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

/**
 * 3.1's compensation-trick fix: on forearms, the elbow rests alongside the
 * wrist (forearm flat on the ground); a half push-up (elbow bent to the
 * same ANGLE without the torso actually coming down) leaves the elbow well
 * above the wrist instead. Normalized by forearm length, so it needs no new
 * calibration and stays scale-free across camera distances.
 */
function _elbowsAtWristHeight(lm: NormalizedLandmark[]): boolean {
  const le = lm[13], re = lm[14], lw = lm[15], rw = lm[16];
  const ratio = (e: NormalizedLandmark, w: NormalizedLandmark) => {
    const len = Math.hypot(e.x - w.x, e.y - w.y) || 1e-6;
    return (w.y - e.y) / len; // positive => elbow sits above (higher than) the wrist
  };
  const avg = (ratio(le, lw) + ratio(re, rw)) / 2;
  return avg <= GAME.FOREARM_HEIGHT_RATIO_MAX;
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
  if (avg <= GAME.FOREARM_ANGLE_MAX) {
    return _elbowsAtWristHeight(lm) ? 'forearms' : 'transition';
  }
  return 'transition';
}

/** THE continuous position signal, as a fraction toward a given target
 *  ('hands' or 'forearms'): 0 at the opposite extreme, 1 at the target.
 *  Same underlying angle `_classifyPosition` reads, just surfaced
 *  continuously for the per-rep log's peak and the Joint Focus range gauge —
 *  never fed back into scoring. */
function _positionFracToward(lm: NormalizedLandmark[] | null, target: 'hands' | 'forearms'): number | null {
  if (!lm) return null;
  const ls = lm[11], rs = lm[12], le = lm[13], re = lm[14], lw = lm[15], rw = lm[16];
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  if (![ls, rs, le, re, lw, rw].every(vis)) return null;
  const leftAngle  = _angleDeg(ls, le, lw);
  const rightAngle = _angleDeg(rs, re, rw);
  const avg        = (leftAngle + rightAngle) / 2;
  const span = GAME.HAND_ANGLE_MIN - GAME.FOREARM_ANGLE_MAX;
  const towardHands = Math.max(0, Math.min(1, (avg - GAME.FOREARM_ANGLE_MAX) / span));
  return target === 'hands' ? towardHands : 1 - towardHands;
}

/**
 * Deterministic low/high alternation for every live (non-decoy) cue, base
 * and storm alike — replaces an earlier `Math.random() < 0.5` draw. Cue
 * COUNT, CADENCE, DECOY PLACEMENT and STORM TIMING are unchanged (the
 * frozen timeline); only which specific label a live cue gets is now fixed
 * instead of randomized. This is required for basic engine reproducibility
 * (build spec §5: "the same seeded trace run twice = byte-identical
 * results") — an unseeded random draw made that structurally impossible,
 * since no test trace can react to a cue type it cannot know in advance.
 * Starts on 'high' — calibration.ts's own comment notes the duel always
 * opens on the champion's high beat.
 */
function _makeLiveTypeSequencer(): () => CueType {
  let toggle = 1;
  return () => {
    const t: CueType = toggle % 2 === 1 ? 'high' : 'low';
    toggle++;
    return t;
  };
}

function _buildSchedule(): ScheduledCue[] {
  const schedule: ScheduledCue[] = [];
  const nextLiveType = _makeLiveTypeSequencer();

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
      const type: CueType = slot.isDecoy ? 'decoy' : nextLiveType();
      schedule.push({ timeMs: Math.round(slot.t * 1000), type, isStorm: false });
    }
  }

  for (let i = 0; i < GAME.STORM_CUES; i++) {
    const t = GAME.STORM_START_MS + i * GAME.STORM_INTERVAL_MS;
    schedule.push({ timeMs: t, type: nextLiveType(), isStorm: true });
  }

  schedule.sort((a, b) => a.timeMs - b.timeMs);
  return schedule;
}

export { _buildSchedule };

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

export function createActivityEngine(callbacks: ActivityCallbacks, eventBus?: GameEventBus): ActivityEngine {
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
  let stormEnded = false;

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

  // Read-only, display-only event bookkeeping — never read by any scoring or
  // detection decision anywhere in this file.
  let lastPhaseIndex = -1;

  // Read-only per-rep diagnostics (see types.ts's RepLogEntry) — appended to
  // on every resolution below, never read by any scoring/detection decision.
  // Feeds RawGameData.repLog only.
  let repLog: RepLogEntry[] = [];

  function _resetState() {
    schedule = _buildSchedule();
    cueIdx = 0;
    activeCue = null;
    lastCueFiredMs = 0;
    stormAnnounced = false;
    stormEnded = false;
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
    lastPhaseIndex = -1;
    repLog = [];
  }

  function _logRep(cue: ActiveCue, now: number, result: 'clean' | 'fault', faultReason?: RepFaultReason) {
    repLog.push({
      mode: cue.isStorm ? 'storm' : cue.type === 'decoy' ? 'decoy' : 'live',
      idx: cue.idx, cueType: cue.type, calledSide: null,
      cueElapsedMs: cue.cueElapsedMs, peakSignal: cue.peakSignal,
      reachedAtMs: cue.reachedAtMs,
      loweredAtMs: result === 'clean' ? now - startTime : undefined,
      result, faultReason,
    });
  }

  function _onStreakHit() {
    currentStreak++;
    if (currentStreak > longestCleanStreak) longestCleanStreak = currentStreak;
    eventBus?.emit('streakChanged', { streak: currentStreak, windowSize: GAME.STREAK_TARGET });
    if (currentStreak >= GAME.STREAK_TARGET) {
      if (embersCollected < GAME.MAX_EMBERS) {
        embersCollected++;
        sfxEmberCollected();
        eventBus?.emit('collectibleEarned', {
          collectibleId: 'ember', count: embersCollected, max: REACHABLE_EMBERS,
        });
      }
      currentStreak = 0;
      missedWindowRun = 0;
    }
  }

  function _onStreakBreak() {
    missedWindowRun++;
    if (missedWindowRun > longestMissedWindowRun) longestMissedWindowRun = missedWindowRun;
    currentStreak = 0;
    eventBus?.emit('streakChanged', { streak: currentStreak, windowSize: GAME.STREAK_TARGET });
  }

  function _resolveCorrectLive(cue: ActiveCue, now: number) {
    cue.resolved = true;
    sfxCorrectAnswer();
    if (cue.isStorm) stormCuesAnswered = Math.min(GAME.STORM_CUES, stormCuesAnswered + 1);
    else liveCuesAnswered++;
    _onStreakHit();
    _logRep(cue, now, 'clean');
    eventBus?.emit('repScored', {
      cueId: `${cue.isStorm ? 'storm' : 'live'}-${cue.idx}`, peakValue: cue.peakSignal,
    });
  }

  function _resolveMissLive(cue: ActiveCue, now: number) {
    cue.resolved = true;
    sfxWrongAnswer();
    if (!cue.isStorm) liveCuesMissed++;
    _onStreakBreak();
    _logRep(cue, now, 'fault', 'missed');
    eventBus?.emit('repMissed', {
      cueId: `${cue.isStorm ? 'storm' : 'live'}-${cue.idx}`, reason: 'missed',
    });
  }

  function _resolveBadDecoy(cue: ActiveCue, now: number) {
    cue.resolved = true;
    sfxWrongAnswer();
    decoysIncorrectlyActedOn++;
    _onStreakBreak();
    _logRep(cue, now, 'fault', 'moved-on-decoy');
    eventBus?.emit('repMissed', { cueId: `decoy-${cue.idx}`, reason: 'moved-on-decoy' });
  }

  function _resolveGoodDecoy(cue: ActiveCue, now: number) {
    cue.resolved = true;
    decoysCorrectlyIgnored++;
    _logRep(cue, now, 'clean');
    eventBus?.emit('repScored', { cueId: `decoy-${cue.idx}` });
    eventBus?.emit('decoyIgnored', { cueId: `decoy-${cue.idx}` });
  }

  function _forceExpire(cue: ActiveCue, now: number) {
    if (cue.type !== 'decoy') _resolveMissLive(cue, now);
    else _resolveGoodDecoy(cue, now);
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
      cueElapsedMs: now - startTime, peakSignal: 0, oppositeSinceMs: null,
    };
    lastCueFiredMs = now;
    lastCueType    = c.type;

    if (c.type === 'low') sfxLowCue();
    else if (c.type === 'high') sfxHighCue();
    else sfxDecoyCue();

    eventBus?.emit('cue', { cueId: `${c.isStorm ? 'storm' : c.type === 'decoy' ? 'decoy' : 'live'}-${idx}`, windowMs });
  }

  function _evaluateActiveCue(position: PlankPosition, frac: number | null, now: number) {
    const cue = activeCue;
    if (!cue || cue.resolved) return;

    if (frac !== null && frac > cue.peakSignal) cue.peakSignal = frac;

    if (cue.type !== 'decoy') {
      const target = cue.type === 'low' ? 'forearms' : 'hands';
      if (position === target) {
        if (cue.reachedAtMs === undefined) cue.reachedAtMs = now - startTime;
        _resolveCorrectLive(cue, now);
        return;
      }
      if (now >= cue.deadlineMs) _resolveMissLive(cue, now);
    } else {
      const opposite: PlankPosition | null =
        cue.startPosition === 'hands' ? 'forearms' : cue.startPosition === 'forearms' ? 'hands' : null;
      if (opposite && position === opposite) {
        if (cue.oppositeSinceMs === null) cue.oppositeSinceMs = now;
        // 3.1's fix: a decoy "moved on it" call requires the opposite
        // position to be SUSTAINED for GAME.DECOY_CONFIRM_MS, not a single
        // noisy frame — see the constant's own comment above.
        if (now - cue.oppositeSinceMs >= GAME.DECOY_CONFIRM_MS) {
          if (cue.reachedAtMs === undefined) cue.reachedAtMs = now - startTime;
          _resolveBadDecoy(cue, now);
          return;
        }
      } else {
        cue.oppositeSinceMs = null;
      }
      if (now >= cue.deadlineMs) _resolveGoodDecoy(cue, now);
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
      repLog: [...repLog],
    };
  }

  function _endGame(now: number) {
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    if (activeCue && !activeCue.resolved) _forceExpire(activeCue, now);
    playCompleteChime();
    speak('The duel is over. Let the fire show your reflexes.', 'high');
    eventBus?.emit('gameEnd', { totalMs: GAME.DURATION_MS });
    callbacks.onComplete(_getRawData());
  }

  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!running) return;

    framingProbe.sample(performance.now(), !!lm && lm.length > 0);
    if (clock.isPaused()) return;

    const now     = clock.nowMs();
    const elapsed = now - startTime;

    if (elapsed >= GAME.DURATION_MS) { _endGame(now); return; }

    if (!lm && !isPoseLost) { isPoseLost = true; callbacks.onPoseLost(true); eventBus?.emit('poseQuality', { visible: false }); }
    else if (lm && isPoseLost) { isPoseLost = false; callbacks.onPoseLost(false); eventBus?.emit('poseQuality', { visible: true }); }

    // Visual-only act boundaries (0-10s / 10-20s / 20-30s — Dusk / First
    // stars / Full night). Switching by TIME alone — nothing here touches
    // the cue schedule or any gate.
    const phaseIndex = elapsed < 10000 ? 0 : elapsed < 20000 ? 1 : 2;
    if (phaseIndex !== lastPhaseIndex) {
      lastPhaseIndex = phaseIndex;
      eventBus?.emit('phaseChanged', { phaseIndex });
    }

    const position = _classifyPosition(lm);

    while (cueIdx < schedule.length && schedule[cueIdx].timeMs <= elapsed) {
      if (activeCue && !activeCue.resolved) _forceExpire(activeCue, now);
      _activateCue(cueIdx, now, position);
      cueIdx++;
    }

    const activeType = activeCue && !activeCue.resolved ? activeCue.type : null;
    const frac = activeType === 'low' ? _positionFracToward(lm, 'forearms')
      : activeType === 'high' ? _positionFracToward(lm, 'hands')
      : null;

    _evaluateActiveCue(position, frac, now);

    const stormActive = elapsed >= GAME.STORM_START_MS && elapsed < GAME.STORM_END_MS;
    if (stormActive && !stormAnnounced) {
      stormAnnounced = true;
      sfxStormStart();
      speak('Chingari Toofan!', 'high');
      eventBus?.emit('specialStart', {
        specialId: 'chingari-toofan', durationMs: GAME.STORM_END_MS - GAME.STORM_START_MS,
      });
    }
    if (!stormActive && stormAnnounced && !stormEnded && elapsed >= GAME.STORM_END_MS) {
      stormEnded = true;
      eventBus?.emit('specialEnd', { specialId: 'chingari-toofan' });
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

    // Read-only, for the Joint Focus range gauge via HUDState — the SAME
    // `frac` the gate above already read this frame, just also surfaced to
    // the React overlay. Never fed back into scoring.
    const liveRangeFrac = activeType && activeType !== 'decoy' ? frac : null;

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
      liveRangeFrac,
      activeCueType: activeType,
    });
  }

  const engine: ActivityEngine = {
    startGame(calData: CalibrationData) {
      void calData;
      // Idempotent: a double-tap on Start must not reset the clock/state.
      if (running) return;
      running = true;
      clock.start();
      framingProbe.reset();
      startTime = clock.nowMs();
      registerPausableActivity(engine);
      _resetState();

      callbacks.onHUDUpdate({
        timerText: `${GAME.DURATION_MS / 1000}s`,
        embersText: `0/${GAME.MAX_EMBERS}`,
        streakText: `0/${GAME.STREAK_TARGET}`,
        stormActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.MAX_EMBERS,
        streakLit: 0,
        streakSize: GAME.STREAK_TARGET,
        bonusCount: 0,
        liveRangeFrac: null,
        activeCueType: null,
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
