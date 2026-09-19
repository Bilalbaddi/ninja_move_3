// activity.ts — The Kabaddi Raiders of Haryana: tuck scheduler, hip-curl
// knee-to-chest travel detection with a shoulder-grounded gate, streak
// tracking, and the unconditional Final Raid.
//
// 30-second round. A hard counter of BASE_TUCK_COUNT base tuck opportunities
// is scheduled across [0, ~18.5s) at a uniform cadence — the 2.1s/1.7s/1.3s
// cadence numbers in the build spec §4.5 are pacing flavour only, and the
// count was cut from the spec's nominal 20 to the largest number of reps that
// actually fits their true RISE + HOLD + LOWER cost (see _buildBaseSchedule).
//
// Each tuck is a two-part gate (§4.2): RISE — the knees curl up toward the
// chest until they cross the glowing marker's height, tracked continuously
// against a shoulder-grounded tolerance so a rocking upper body flags the
// rep as momentum-assisted — then LOWER — the knees return close to their
// resting height with control. Only completing both parts within the
// scheduled window, without a momentum fault, scores a clean tuck.
//
// At exactly 0:20 the Final Raid fires UNCONDITIONALLY — FINAL_RAID_TUCK_COUNT
// rapid tucks over 8 seconds, each worth more than a normal tuck.

import {
  drawSkeleton, drawKneeMarker, drawShoulderGroundedIndicator, drawRaidPointHUD,
  drawFinalRaidFlash, drawTuckProgressLabel,
} from './ui';
import {
  sfxMarkerAppear, sfxTuckScored, sfxMomentumFault, sfxRaidPointCollected,
  sfxFinalRaidStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  Vec2, RepLogEntry, RepFaultReason,
} from './types';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';
import { emaAlpha } from '@/lib/game/smoothing';
import type { GameEventBus } from '@/lib/fun/event-bus';

export const GAME = {
  DURATION_MS: 30000,
  FINAL_RAID_START_MS: 20000,
  FINAL_RAID_END_MS: 28000,
  // Reduced from 20 (see _buildBaseSchedule) — a rep is RISE + HOLD_GRACE_MS
  // + LOWER, and only 8 reps of that true cost fit before the Final Raid.
  BASE_TUCK_COUNT: 8,
  STREAK_WINDOW: 5,
  MAX_RAID_POINTS: 4,
  // Reduced from 8 — span / count must be >= FINAL_RAID_RISE_WINDOW_FIRST +
  // FINAL_RAID_LOWER_WINDOW_MS (1500ms); 8000ms / 5 = 1600ms clears that,
  // 8000ms / 6 (1333ms) does not.
  FINAL_RAID_TUCK_COUNT: 5,
  // 120 / BASE_TUCK_COUNT(8) — keeps the Ten Worlds base ceiling at exactly
  // 120 on a perfect run.
  PTS_BASE: 15,
  PTS_RAID_POINT: 5,
  PTS_FINAL_RAID: 8,
  VIS_MIN: 0.4,
  RISE_WINDOW_FIRST: 2200,
  LOWER_WINDOW_MS: 900,
  // Grace before the LOWER clock's countdown effectively starts, so a
  // natural pause at the top of the tuck (a reverse crunch holds briefly at
  // full curl) doesn't eat into the 900ms lowering window. Modest — this is
  // a tempo test, not a hold test.
  HOLD_GRACE_MS: 400,
  FINAL_RAID_RISE_WINDOW_FIRST: 1000,
  FINAL_RAID_RISE_WINDOW_LAST: 750,
  FINAL_RAID_LOWER_WINDOW_MS: 500,
  FINAL_RAID_FLASH_MS: 900,
  EMA_LIMB: 0.5,
  // SUSTAINED CROSSING: the tuck signal must sit at or past the marker for
  // this long, on consecutive frames the camera could actually see, before
  // the rise counts. Two pose samples at the 30fps the detection loop aims
  // for, and still under a single sample at the 12fps floor the adaptive
  // frame-skip degrades to — enough to reject a one-frame tracking spike,
  // never enough to demand a hold the patient has to think about.
  RISE_CONFIRM_MS: 60,
  // Rolling re-baseline of the resting knee/shoulder height. Slow enough that
  // a tuck cannot drag it, fast enough to absorb postural drift over 30s.
  REST_BASELINE_EMA: 0.02,
};

/**
 * How many raid points a perfect run can ACTUALLY collect — derived, never
 * hand-typed.
 *
 * A raid point is awarded once per STREAK_WINDOW clean tucks in a row, and
 * only the BASE round feeds that streak (the Final Raid deliberately does
 * not). With BASE_TUCK_COUNT reps in the base round, a flawless run can
 * therefore complete only floor(BASE_TUCK_COUNT / STREAK_WINDOW) windows —
 * well short of MAX_RAID_POINTS, which is the nominal cap the build spec's
 * scoring table assumed back when the base round still had 20 reps.
 *
 * MAX_RAID_POINTS stays as the engine's hard cap (it can never bind), but
 * every ceiling, HUD tally and report stat is derived from THIS number, so a
 * patient is never shown a target they cannot reach.
 */
export const REACHABLE_RAID_POINTS = Math.min(
  GAME.MAX_RAID_POINTS,
  Math.floor(GAME.BASE_TUCK_COUNT / GAME.STREAK_WINDOW),
);

export interface ScheduledTuck { timeMs: number; windowMs: number; }
interface ActiveTuck {
  idx: number;
  startMs: number;
  deadlineMs: number;
  phase: 'RISE' | 'LOWER';
  phaseStartMs: number;
  lowerDeadlineMs: number;
  resolved: boolean;
  shoulderFaulted: boolean;
  // Last frame this tuck was processed (sighted or blind). Used to extend
  // the active deadline by exactly the blind interval, so a frame the
  // camera couldn't see doesn't get graded as a failed rep.
  lastSeenMs: number;
  // Read-only diagnostics (see types.ts's RepLogEntry) — never read by any
  // decision below; only ever written here and copied into repLog on
  // resolution.
  cueElapsedMs: number;
  peakSignal: number;
  reachedAtMs?: number;
  // When the signal FIRST crossed the marker in the current unbroken run of
  // sighted frames, or null if it is not currently across. See
  // GAME.RISE_CONFIRM_MS.
  reachedSinceMs: number | null;
  // When the shoulders FIRST came off the mat in the current unbroken run of
  // sighted frames, or null if they are down. Same sustained-crossing rule as
  // reachedSinceMs — see GAME.RISE_CONFIRM_MS.
  shoulderOverSinceMs: number | null;
}

export function _buildBaseSchedule(): ScheduledTuck[] {
  const n = GAME.BASE_TUCK_COUNT;
  const start = 500;
  const end = GAME.FINAL_RAID_START_MS - 1500;

  // A rep costs (rise window) + (hold grace) + (lower window). The schedule
  // must give it at least that much before the next rep pre-empts it.
  const riseWindow = Math.min(
    GAME.RISE_WINDOW_FIRST,
    Math.max(900, Math.floor((end - start) / Math.max(1, n - 1)) - (GAME.HOLD_GRACE_MS + GAME.LOWER_WINDOW_MS)),
  );
  const repCost = riseWindow + GAME.HOLD_GRACE_MS + GAME.LOWER_WINDOW_MS;

  // Uniform cadence — the pow(0.85) ramp made the LAST reps the tightest,
  // which is the opposite of the intended warm-up-then-quicken feel and is
  // what pushed every late rep below its own rise window.
  const spacing = Math.max(repCost, Math.floor((end - start) / Math.max(1, n - 1)));

  const out: ScheduledTuck[] = [];
  for (let i = 0; i < n; i++) {
    out.push({ timeMs: start + i * spacing, windowMs: riseWindow });
  }
  return out;
}

export function _buildFinalRaidSchedule(): ScheduledTuck[] {
  const n = GAME.FINAL_RAID_TUCK_COUNT;
  const span = GAME.FINAL_RAID_END_MS - GAME.FINAL_RAID_START_MS;
  const out: ScheduledTuck[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.FINAL_RAID_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(
      GAME.FINAL_RAID_RISE_WINDOW_FIRST + (GAME.FINAL_RAID_RISE_WINDOW_LAST - GAME.FINAL_RAID_RISE_WINDOW_FIRST) * frac,
    );
    out.push({ timeMs: t, windowMs });
  }
  return out;
}

// Runtime tuck detection reads shoulders, HIPS and knees — ankles are not
// part of this gate. Lying side-on, the ankles pass behind the thighs/far leg
// at the exact moment a tuck folds the knees toward the chest, so requiring
// them here would blind the detector during the very motion it is grading.
// The hips, by contrast, sit flat on the mat in full view the whole round and
// are what makes the tuck signal hip-relative (see _thighLift).
interface RuntimeRoles {
  leftShoulder: NormalizedLandmark;
  rightShoulder: NormalizedLandmark;
  leftHip: NormalizedLandmark;
  rightHip: NormalizedLandmark;
  leftKnee: NormalizedLandmark;
  rightKnee: NormalizedLandmark;
}

function _getRoles(lm: NormalizedLandmark[]): RuntimeRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26];
  if (![ls, rs, lh, rh, lk, rk].every(vis)) return null;
  return { leftShoulder: ls, rightShoulder: rs, leftHip: lh, rightHip: rh, leftKnee: lk, rightKnee: rk };
}

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop:  () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost:  (lost: boolean) => void;
  onComplete:  (rawData: RawGameData) => void;
  /** prefers-reduced-motion: when it returns true the Final Raid screen flash
   *  is not drawn. Cosmetic only — never read by anything that scores. */
  isReducedMotion?: () => boolean;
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
  let cal: CalibrationData | null = null;

  // When the limb EMA was last updated (the clock's nowMs) — see emaAlpha.
  let lastEmaMs = 0;
  const limbEma = {
    kneeX: 0, kneeY: 0, hipX: 0, hipY: 0, shoulderX: 0, shoulderY: 0,
    primed: false,
  };

  // Live re-baseline of the RESTING THIGH ANGLE and the resting shoulder
  // height (see REST_BASELINE_EMA). The thigh angle is already hip-relative
  // and scale-free, so this only has to absorb a slow change in how the legs
  // settle, not whole-body drift.
  let restThighAngleLive = 0;
  let restShoulderYLive = 0;
  let restPrimed = false;

  let baseSchedule: ScheduledTuck[] = [];
  let baseIdx = 0;
  let activeBase: ActiveTuck | null = null;

  let finalRaidSchedule: ScheduledTuck[] = [];
  let finalRaidIdx = 0;
  let activeFinalRaid: ActiveTuck | null = null;
  let mode: 'base' | 'final-raid' | 'idle' = 'base';
  let finalRaidChecked = false;
  let finalRaidFlashStartMs = 0;

  let cleanTucksCompleted = 0;
  let tucksIncompleteOrMomentumAssisted = 0;
  let raidPointsCollected = 0;
  let finalRaidTucksCompleted = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let lastResolveMs = -9999;
  let isPoseLost = false;

  // Read-only per-rep diagnostics (see types.ts's RepLogEntry) — appended to
  // on every resolution below, never read by any scoring/detection decision.
  // Feeds RawGameData.repLog only.
  let repLog: RepLogEntry[] = [];

  // Read-only, display-only event bookkeeping — never read by any scoring or
  // detection decision anywhere in this file.
  let lastPhaseIndex = -1;

  function _logRep(
    modeVal: 'base' | 'final-raid', a: ActiveTuck, now: number,
    result: 'clean' | 'fault', faultReason?: RepFaultReason,
  ) {
    repLog.push({
      mode: modeVal, idx: a.idx, calledSide: null, cueElapsedMs: a.cueElapsedMs,
      peakSignal: a.peakSignal, reachedAtMs: a.reachedAtMs,
      loweredAtMs: result === 'clean' ? now - startTime : undefined,
      result, faultReason,
    });
  }

  function _resetState() {
    limbEma.kneeX = limbEma.kneeY = limbEma.hipX = limbEma.hipY = 0;
    limbEma.shoulderX = limbEma.shoulderY = 0;
    limbEma.primed = false;
    lastEmaMs = 0;

    restThighAngleLive = 0;
    restShoulderYLive = 0;
    restPrimed = false;

    baseSchedule = _buildBaseSchedule();
    finalRaidSchedule = _buildFinalRaidSchedule();
    baseIdx = 0; activeBase = null;
    finalRaidIdx = 0; activeFinalRaid = null;
    mode = 'base'; finalRaidChecked = false; finalRaidFlashStartMs = 0;

    cleanTucksCompleted = 0; tucksIncompleteOrMomentumAssisted = 0;
    raidPointsCollected = 0; finalRaidTucksCompleted = 0;

    cleanStreak = 0; longestCleanStreak = 0;
    segmentCount = 0; windowMissRun = 0; longestWindowMissRun = 0;

    lastResolveMs = -9999;
    isPoseLost = false;
    repLog = [];
    lastPhaseIndex = -1;
  }

  function _breakStreak() {
    cleanStreak = 0;
    segmentCount = 0;
    windowMissRun++;
    if (windowMissRun > longestWindowMissRun) longestWindowMissRun = windowMissRun;
    eventBus?.emit('streakChanged', { streak: cleanStreak, windowSize: GAME.STREAK_WINDOW });
  }

  function _onCleanTuck() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    eventBus?.emit('streakChanged', { streak: cleanStreak, windowSize: GAME.STREAK_WINDOW });
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (raidPointsCollected < GAME.MAX_RAID_POINTS) {
        raidPointsCollected++;
        sfxRaidPointCollected();
        eventBus?.emit('collectibleEarned', {
          collectibleId: 'raid-point', count: raidPointsCollected, max: REACHABLE_RAID_POINTS,
        });
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  /**
   * How far the thigh must SWING toward the chest, in radians, for a clean
   * tuck — derived from the calibration the game already captured, not a new
   * number: the original gate asked the knee to rise TUCK_REACH_K (0.45)
   * thigh-lengths, and asin() turns exactly that fraction into the angle a
   * thigh of that length has to sweep to cover it.
   */
  function _targetAngle(): number {
    const k = (cal!.restKneeY - cal!.targetKneeY) / Math.max(1e-6, cal!.thighLen);
    return Math.max(1e-6, Math.asin(Math.min(0.999, Math.max(0, k))));
  }

  /** The matching lower tolerance as an angle, from cal.lowerToleranceY by
   *  exactly the same conversion — so both halves of the rep read one signal
   *  in one unit. */
  function _lowerTolAngle(): number {
    const k = cal!.lowerToleranceY / Math.max(1e-6, cal!.thighLen);
    return Math.asin(Math.min(0.999, Math.max(0, k)));
  }

  /**
   * The thigh's angle above the CALIBRATED FLOOR LINE, in radians: the
   * hip-to-knee vector of THIS frame, measured from cal.floorFwd toward
   * cal.floorUp, both frozen at calibration.
   *
   * Measured hip-to-knee against a frozen reference, this is blind to
   * everything that is not real thigh travel:
   *  - an ab CRUNCH lifts the head and shoulders but leaves the hip-knee
   *    vector untouched, and the floor reference is frozen rather than
   *    re-derived from live shoulders, so the angle does not move;
   *  - a pure HIP CURL / bridge raises hip and knee together (or, with the
   *    feet planted, rotates the thigh the WRONG way), so the angle does not
   *    rise;
   *  - the patient shuffling up the mat, or the phone being nudged,
   *    translates hip and knee equally and cancels out;
   *  - moving nearer or further from the camera changes no angle at all.
   *
   * An ANGLE rather than a perpendicular height, because height is not
   * monotonic: a knee pulled right over the chest passes vertical and starts
   * coming back DOWN, so a height-based signal would peak mid-rep and then
   * fall. It also means a patient who rests with deeply bent knees can still
   * reach the marker — their remaining vertical headroom may be under 0.45
   * thigh-lengths, but the sweep is always available.
   */
  function _thighAngle(hip: Vec2, knee: Vec2, aspect: number): number {
    const vx = (knee.x - hip.x) * aspect;
    const vy = knee.y - hip.y;
    return Math.atan2(
      vx * cal!.floorUp.x + vy * cal!.floorUp.y,
      vx * cal!.floorFwd.x + vy * cal!.floorFwd.y,
    );
  }

  /** THE tuck signal, as a fraction of the marker's reach: 0 = at rest, 1 =
   *  exactly at the marker. Every gate below reads this one function, and the
   *  Joint Focus range gauge is handed the very same number (clamped) — so
   *  what the patient sees is literally what is being tested. */
  function _riseFrac(hip: Vec2, knee: Vec2, aspect: number): number {
    return (_thighAngle(hip, knee, aspect) - restThighAngleLive) / _targetAngle();
  }

  /** How far back down the signal must come for the LOWER half to count. */
  function _lowerTolFrac(): number {
    return _lowerTolAngle() / _targetAngle();
  }

  /** The glowing marker, drawn from the LIVE hip and the live resting angle,
   *  so what the patient sees is exactly where the gate is. */
  function _markPos(hip: Vec2, aspect: number): Vec2 {
    if (!cal) return { x: 0, y: 0 };
    const a = restThighAngleLive + _targetAngle();
    const dx = cal.floorFwd.x * Math.cos(a) + cal.floorUp.x * Math.sin(a);
    const dy = cal.floorFwd.y * Math.cos(a) + cal.floorUp.y * Math.sin(a);
    return {
      x: hip.x + (dx * cal.thighLen) / Math.max(1e-6, aspect),
      y: hip.y + dy * cal.thighLen,
    };
  }

  /**
   * The momentum gate: rocking the upper body off the mat to help the knees up
   * does not count as a clean tuck.
   *
   * SUSTAINED, for the same reason the rise is (GAME.RISE_CONFIRM_MS): the
   * shoulder line is one of the noisiest things in a supine side-on frame, and
   * a single jittery sample used to condemn an otherwise perfect rep outright,
   * permanently, with no way back. A patient whose head lifts a little — well
   * inside the tolerance — was losing reps to sensor noise alone. The
   * shoulders must now be off the mat across consecutive SIGHTED frames
   * before the rep is flagged; a real rock easily clears that, a noise spike
   * does not.
   */
  function _updateShoulderGate(a: ActiveTuck, shoulderY: number, now: number) {
    if (!cal) return;
    if (shoulderY <= restShoulderYLive - cal.shoulderLiftTol) {
      if (a.shoulderOverSinceMs === null) a.shoulderOverSinceMs = now;
      if (now - a.shoulderOverSinceMs >= GAME.RISE_CONFIRM_MS) a.shoulderFaulted = true;
    } else {
      a.shoulderOverSinceMs = null;
    }
  }

  function _activateBase(idx: number, now: number) {
    activeBase = {
      idx, startMs: now, deadlineMs: now + baseSchedule[idx].windowMs,
      phase: 'RISE', phaseStartMs: now, lowerDeadlineMs: 0, resolved: false, shoulderFaulted: false,
      lastSeenMs: now,
      cueElapsedMs: now - startTime, peakSignal: 0, reachedSinceMs: null, shoulderOverSinceMs: null,
    };
    sfxMarkerAppear();
    eventBus?.emit('cue', { cueId: `base-${idx}`, windowMs: baseSchedule[idx].windowMs });
  }

  function _resolveBaseClean(a: ActiveTuck, now: number) {
    if (a.shoulderFaulted) {
      tucksIncompleteOrMomentumAssisted++;
      sfxMomentumFault();
      speak('Keep your shoulders down', 'normal');
      _breakStreak();
      _logRep('base', a, now, 'fault', 'shoulder-momentum');
      eventBus?.emit('repMissed', { cueId: `base-${a.idx}`, reason: 'shoulder-momentum' });
    } else {
      cleanTucksCompleted++;
      sfxTuckScored();
      _onCleanTuck();
      _logRep('base', a, now, 'clean');
      eventBus?.emit('repScored', { cueId: `base-${a.idx}`, peakValue: a.peakSignal });
    }
    lastResolveMs = now;
    a.resolved = true;
  }

  function _resolveBaseFault(a: ActiveTuck, now: number, faultReason: RepFaultReason) {
    tucksIncompleteOrMomentumAssisted++;
    _breakStreak();
    sfxMomentumFault();
    lastResolveMs = now;
    a.resolved = true;
    _logRep('base', a, now, 'fault', faultReason);
    eventBus?.emit('repMissed', { cueId: `base-${a.idx}`, reason: faultReason });
  }

  // `frac` is the one tuck signal (see _riseFrac), already computed once per
  // frame in _onFrame, or null when the landmarks this gate needs are missing.
  function _processBase(frac: number | null, shoulderY: number | null, now: number, elapsed: number) {
    if (!cal) return;
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) {
        // A rep that reached the top and was still lowering when the next
        // marker fell is a completed rise, not a missed rep.
        if (activeBase.phase === 'LOWER') _resolveBaseClean(activeBase, now);
        else _resolveBaseFault(activeBase, now, 'preempted-rise');
      }
      _activateBase(baseIdx, now);
      baseIdx++;
    }
    const a = activeBase;
    if (!a || a.resolved) return;

    if (frac === null || shoulderY === null) {
      // A frame the camera couldn't see is not a rep the player failed —
      // push the active deadline out by exactly this blind interval so the
      // clock effectively pauses while vision is lost, rather than counting
      // the blind time against the player.
      const dt = Math.max(0, now - a.lastSeenMs);
      if (a.phase === 'RISE') a.deadlineMs += dt; else a.lowerDeadlineMs += dt;
      a.lastSeenMs = now;
      // A frame with no usable landmarks is not evidence the marker is still
      // being held — nor that the shoulders are up — so both sustained-
      // crossing runs restart.
      a.reachedSinceMs = null;
      a.shoulderOverSinceMs = null;
      const deadline = a.phase === 'RISE' ? a.deadlineMs : a.lowerDeadlineMs;
      if (now >= deadline) _resolveBaseFault(a, now, 'no-landmarks-timeout');
      return;
    }
    a.lastSeenMs = now;

    if (frac > a.peakSignal) a.peakSignal = frac;

    _updateShoulderGate(a, shoulderY, now);

    if (a.phase === 'RISE') {
      if (frac >= 1) {
        if (a.reachedSinceMs === null) a.reachedSinceMs = now;
        if (now - a.reachedSinceMs >= GAME.RISE_CONFIRM_MS) {
          a.phase = 'LOWER';
          a.phaseStartMs = now;
          a.lowerDeadlineMs = now + GAME.HOLD_GRACE_MS + GAME.LOWER_WINDOW_MS;
          a.reachedAtMs = now - startTime;
          return;
        }
      } else {
        a.reachedSinceMs = null;
      }
      if (now >= a.deadlineMs) { _resolveBaseFault(a, now, 'rise-timeout'); return; }
    } else {
      const lowered = frac <= _lowerTolFrac();
      if (lowered) { _resolveBaseClean(a, now); return; }
      if (now >= a.lowerDeadlineMs) { _resolveBaseFault(a, now, 'lower-timeout'); return; }
    }
  }

  function _activateFinalRaid(idx: number, now: number) {
    activeFinalRaid = {
      idx, startMs: now, deadlineMs: now + finalRaidSchedule[idx].windowMs,
      phase: 'RISE', phaseStartMs: now, lowerDeadlineMs: 0, resolved: false, shoulderFaulted: false,
      lastSeenMs: now,
      cueElapsedMs: now - startTime, peakSignal: 0, reachedSinceMs: null, shoulderOverSinceMs: null,
    };
    sfxMarkerAppear();
    eventBus?.emit('cue', { cueId: `final-raid-${idx}`, windowMs: finalRaidSchedule[idx].windowMs });
  }

  /** Logs AND announces one Final Raid resolution. Display-only side effects
   *  (the log and the event bus) — the score bookkeeping stays at the call
   *  sites, exactly where it was. */
  function _closeFinalRaid(a: ActiveTuck, now: number, result: 'clean' | 'fault', faultReason?: RepFaultReason) {
    _logRep('final-raid', a, now, result, faultReason);
    if (result === 'clean') {
      eventBus?.emit('repScored', { cueId: `final-raid-${a.idx}`, peakValue: a.peakSignal });
    } else {
      eventBus?.emit('repMissed', { cueId: `final-raid-${a.idx}`, reason: faultReason });
    }
  }

  function _processFinalRaid(frac: number | null, shoulderY: number | null, now: number, elapsed: number) {
    if (!cal || mode !== 'final-raid') return;
    while (finalRaidIdx < finalRaidSchedule.length && finalRaidSchedule[finalRaidIdx].timeMs <= elapsed) {
      if (activeFinalRaid && !activeFinalRaid.resolved) {
        // Mirror the base layer's pre-emption fix: a rep already lowering
        // when the next marker fell completed its rise and should be
        // graded on its merits, not silently discarded.
        if (activeFinalRaid.phase === 'LOWER') {
          if (!activeFinalRaid.shoulderFaulted) {
            finalRaidTucksCompleted++;
            sfxTuckScored();
            lastResolveMs = now;
            _closeFinalRaid(activeFinalRaid, now, 'clean');
          } else {
            sfxMomentumFault();
            _closeFinalRaid(activeFinalRaid, now, 'fault', 'shoulder-momentum');
          }
        } else {
          _closeFinalRaid(activeFinalRaid, now, 'fault', 'preempted-rise');
        }
        activeFinalRaid.resolved = true;
      }
      _activateFinalRaid(finalRaidIdx, now);
      finalRaidIdx++;
    }
    const a = activeFinalRaid;
    if (a && !a.resolved && frac !== null && shoulderY !== null) {
      a.lastSeenMs = now;
      if (frac > a.peakSignal) a.peakSignal = frac;
      _updateShoulderGate(a, shoulderY, now);

      if (a.phase === 'RISE') {
        if (frac >= 1 && a.reachedSinceMs === null) a.reachedSinceMs = now;
        if (frac < 1) a.reachedSinceMs = null;
        if (a.reachedSinceMs !== null && now - a.reachedSinceMs >= GAME.RISE_CONFIRM_MS) {
          a.phase = 'LOWER';
          a.phaseStartMs = now;
          a.lowerDeadlineMs = now + GAME.FINAL_RAID_LOWER_WINDOW_MS;
          a.reachedAtMs = now - startTime;
        } else if (now >= a.deadlineMs) {
          a.resolved = true;
          _closeFinalRaid(a, now, 'fault', 'rise-timeout');
        }
      } else {
        const lowered = frac <= _lowerTolFrac();
        if (lowered) {
          if (!a.shoulderFaulted) {
            finalRaidTucksCompleted++;
            sfxTuckScored();
            lastResolveMs = now;
            _closeFinalRaid(a, now, 'clean');
          } else {
            sfxMomentumFault();
            _closeFinalRaid(a, now, 'fault', 'shoulder-momentum');
          }
          a.resolved = true;
        } else if (now >= a.lowerDeadlineMs) {
          a.resolved = true;
          _closeFinalRaid(a, now, 'fault', 'lower-timeout');
        }
      }
    } else if (a && !a.resolved) {
      // Blind frame — push the deadline out by the blind interval instead of
      // letting it silently run out against a rep the camera couldn't see.
      const dt = Math.max(0, now - a.lastSeenMs);
      if (a.phase === 'RISE') a.deadlineMs += dt; else a.lowerDeadlineMs += dt;
      a.lastSeenMs = now;
      a.reachedSinceMs = null;
      a.shoulderOverSinceMs = null;
      if (now >= (a.phase === 'RISE' ? a.deadlineMs : a.lowerDeadlineMs)) {
        a.resolved = true;
        _closeFinalRaid(a, now, 'fault', 'no-landmarks-timeout');
      }
    }
    if (finalRaidIdx >= finalRaidSchedule.length && (!activeFinalRaid || activeFinalRaid.resolved)) {
      mode = 'idle';
      eventBus?.emit('specialEnd', { specialId: 'final-raid' });
    }
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanTucksCompleted * GAME.PTS_BASE));
    const bonusScore = raidPointsCollected * GAME.PTS_RAID_POINT + finalRaidTucksCompleted * GAME.PTS_FINAL_RAID;
    return {
      cleanTucksCompleted, tucksIncompleteOrMomentumAssisted,
      raidPointsCollected, finalRaidTucksCompleted,
      longestCleanStreak, consecutiveMissedRaidPointWindows: longestWindowMissRun,
      baseScore, bonusScore,
      repLog: [...repLog],
    };
  }

  function _endGame() {
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('The raid is complete. A clean tuck, tight and true.', 'high');
    eventBus?.emit('gameEnd', { totalMs: GAME.DURATION_MS });
    callbacks.onComplete(_getRawData());
  }

  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!running || !cal) return;

    framingProbe.sample(performance.now(), !!lm && lm.length > 0);
    if (clock.isPaused()) return;

    const now = clock.nowMs();
    const elapsed = now - startTime;

    if (elapsed >= GAME.DURATION_MS) { _endGame(); return; }

    if (!lm && !isPoseLost) { isPoseLost = true; callbacks.onPoseLost(true); eventBus?.emit('poseQuality', { visible: false }); }
    else if (lm && isPoseLost) { isPoseLost = false; callbacks.onPoseLost(false); eventBus?.emit('poseQuality', { visible: true }); }

    // Visual-only act boundaries (0-10s / 10-20s / 20-30s). Switching by TIME
    // alone — nothing here touches the cue schedule or any gate.
    const phaseIndex = elapsed < 10000 ? 0 : elapsed < 20000 ? 1 : 2;
    if (phaseIndex !== lastPhaseIndex) {
      lastPhaseIndex = phaseIndex;
      eventBus?.emit('phaseChanged', { phaseIndex });
    }

    ctx.clearRect(0, 0, w, h);

    const aspect = w / h;
    let hipPos: Vec2 | null = null;
    let kneePos: Vec2 | null = null;
    let shoulderY: number | null = null;
    let shoulderX = cal.shoulderMid.x;

    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      const roles = _getRoles(lm);
      if (roles) {
        const rawKneeX = (roles.leftKnee.x + roles.rightKnee.x) / 2;
        const rawKneeY = (roles.leftKnee.y + roles.rightKnee.y) / 2;
        const rawHipX = (roles.leftHip.x + roles.rightHip.x) / 2;
        const rawHipY = (roles.leftHip.y + roles.rightHip.y) / 2;
        const rawShoulderX = (roles.leftShoulder.x + roles.rightShoulder.x) / 2;
        const rawShoulderY = (roles.leftShoulder.y + roles.rightShoulder.y) / 2;

        if (!limbEma.primed) {
          limbEma.kneeX = rawKneeX; limbEma.kneeY = rawKneeY;
          limbEma.hipX = rawHipX; limbEma.hipY = rawHipY;
          limbEma.shoulderX = rawShoulderX; limbEma.shoulderY = rawShoulderY;
          limbEma.primed = true;
          lastEmaMs = now;
        } else {
          // Rate-aware weight (lib/game/smoothing.ts): unchanged at >= 30 fps,
          // less lag below it, so a slow device does not smear a quick rep.
          const a = emaAlpha(GAME.EMA_LIMB, now - lastEmaMs);
          lastEmaMs = now;
          limbEma.kneeX = a * rawKneeX + (1 - a) * limbEma.kneeX;
          limbEma.kneeY = a * rawKneeY + (1 - a) * limbEma.kneeY;
          limbEma.hipX = a * rawHipX + (1 - a) * limbEma.hipX;
          limbEma.hipY = a * rawHipY + (1 - a) * limbEma.hipY;
          limbEma.shoulderX = a * rawShoulderX + (1 - a) * limbEma.shoulderX;
          limbEma.shoulderY = a * rawShoulderY + (1 - a) * limbEma.shoulderY;
        }
        hipPos = { x: limbEma.hipX, y: limbEma.hipY };
        kneePos = { x: limbEma.kneeX, y: limbEma.kneeY };
        shoulderY = limbEma.shoulderY;
        shoulderX = limbEma.shoulderX;
      }
    }

    // Re-baseline only while the thigh is at or below its current resting
    // angle (i.e. NOT mid-tuck), so a tuck can never drag the baseline up.
    if (hipPos !== null && kneePos !== null && shoulderY !== null) {
      if (!restPrimed) {
        restThighAngleLive = cal.restThighAngle;
        restShoulderYLive = cal.restShoulderY;
        restPrimed = true;
      } else if (_riseFrac(hipPos, kneePos, aspect) <= _lowerTolFrac()) {
        const b = GAME.REST_BASELINE_EMA;
        restThighAngleLive = b * _thighAngle(hipPos, kneePos, aspect) + (1 - b) * restThighAngleLive;
        restShoulderYLive = b * shoulderY + (1 - b) * restShoulderYLive;
      }
    }

    // THE tuck signal for this frame — computed once, read by the RISE gate,
    // the LOWER gate, the per-rep log's peak and the Joint Focus range gauge.
    const frac: number | null =
      hipPos !== null && kneePos !== null && restPrimed ? _riseFrac(hipPos, kneePos, aspect) : null;

    // Final Raid trigger — unconditional, evaluated exactly once at 0:20.
    if (!finalRaidChecked && elapsed >= GAME.FINAL_RAID_START_MS) {
      finalRaidChecked = true;
      // The base schedule's own end-of-round buffer (FINAL_RAID_START_MS -
      // 1500) is smaller than a full rep cost, so the very last base tuck
      // can still be lowering when this unconditional trigger fires. Same
      // rule as the inter-rep pre-emption in _processBase: a rep already in
      // LOWER completed its rise and is resolved on its merits, not dropped.
      if (activeBase && !activeBase.resolved) {
        if (activeBase.phase === 'LOWER') _resolveBaseClean(activeBase, now);
        else _resolveBaseFault(activeBase, now, 'preempted-rise');
      }
      mode = 'final-raid';
      finalRaidFlashStartMs = now;
      sfxFinalRaidStart();
      speak('The clock winds down! Tuck fast — the Final Raid is here!', 'high');
      eventBus?.emit('specialStart', {
        specialId: 'final-raid',
        durationMs: GAME.FINAL_RAID_END_MS - GAME.FINAL_RAID_START_MS,
      });
    }

    const activeTuck = mode === 'final-raid' ? activeFinalRaid : mode === 'base' ? activeBase : null;

    if (mode === 'base') {
      _processBase(frac, shoulderY, now, elapsed);
    } else if (mode === 'final-raid') {
      _processFinalRaid(frac, shoulderY, now, elapsed);
    }

    // Read-only, for the Joint Focus range gauge via HUDState — the SAME
    // `_riseFrac` the gate above already read this frame, just also surfaced
    // to the React overlay. Never fed back into scoring.
    let liveRangeFrac: number | null = null;
    let activePhase: 'RISE' | 'LOWER' | null = null;

    if (activeTuck && !activeTuck.resolved && cal) {
      const deadline = activeTuck.phase === 'RISE' ? activeTuck.deadlineMs : activeTuck.lowerDeadlineMs;
      const windowFrac = Math.max(0, 1 - (now - activeTuck.phaseStartMs) / Math.max(1, deadline - activeTuck.phaseStartMs));
      const flashAlpha = now - lastResolveMs < 250 ? Math.max(0, 1 - (now - lastResolveMs) / 250) : 0;
      // Drawn from the LIVE hip, so the glowing marker sits where the gate is.
      const markAnchor = hipPos ?? { x: cal.hipMid.x, y: cal.hipMid.y };
      const mark = _markPos(markAnchor, aspect);
      drawKneeMarker(ctx, w, h, mark.x, mark.y, cal.markRadius, activeTuck.phase, windowFrac, flashAlpha);
      activePhase = activeTuck.phase;
      if (frac !== null) liveRangeFrac = Math.max(0, Math.min(1, frac));
    }

    if (shoulderY !== null) {
      const grounded = shoulderY > restShoulderYLive - cal.shoulderLiftTol;
      drawShoulderGroundedIndicator(ctx, w, h, shoulderX, shoulderY, grounded);
    }

    const finalRaidFade = finalRaidFlashStartMs > 0 ? Math.max(0, 1 - (now - finalRaidFlashStartMs) / GAME.FINAL_RAID_FLASH_MS) : 0;
    if (finalRaidFade > 0 && !callbacks.isReducedMotion?.()) drawFinalRaidFlash(ctx, w, h, finalRaidFade);

    drawRaidPointHUD(ctx, w, raidPointsCollected, REACHABLE_RAID_POINTS);
    const tuckLabel = mode === 'final-raid' || (mode === 'idle' && elapsed < GAME.FINAL_RAID_END_MS)
      ? `Final Raid · ${finalRaidTucksCompleted}/${GAME.FINAL_RAID_TUCK_COUNT}`
      : `Tuck ${Math.min(cleanTucksCompleted + tucksIncompleteOrMomentumAssisted, GAME.BASE_TUCK_COUNT)}/${GAME.BASE_TUCK_COUNT}`;
    drawTuckProgressLabel(ctx, w, h, tuckLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      tucksText: `${cleanTucksCompleted}/${GAME.BASE_TUCK_COUNT}`,
      streakText: `${cleanStreak}`,
      raidPointsText: `${raidPointsCollected}/${REACHABLE_RAID_POINTS}`,
      finalRaidActive: mode === 'final-raid',
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: cleanTucksCompleted,
      countTotal: GAME.BASE_TUCK_COUNT,
      streakLit: cleanStreak % GAME.STREAK_WINDOW,
      streakSize: GAME.STREAK_WINDOW,
      bonusCount: raidPointsCollected,
      liveRangeFrac,
      activePhase,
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
        timerText: '30s', tucksText: `0/${GAME.BASE_TUCK_COUNT}`,
        streakText: '0', raidPointsText: `0/${REACHABLE_RAID_POINTS}`, finalRaidActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.BASE_TUCK_COUNT,
        streakLit: 0,
        streakSize: GAME.STREAK_WINDOW,
        bonusCount: 0,
        liveRangeFrac: null,
        activePhase: null,
      });

      speak('The raid begins. Curl your knees up to the marker, then lower with control — keep your shoulders down.', 'high');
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
