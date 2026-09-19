// activity.ts — The Kabaddi Raiders of Haryana: tuck scheduler, hip-curl
// knee-to-chest travel detection with a shoulder-grounded gate, streak
// tracking, and the unconditional Final Raid.
//
// 30-second round. A hard counter of BASE_TUCK_COUNT (10) base tuck
// opportunities is scheduled from 0.5 s in three phases of real gaps (2.4 s / 2.0 s
// / 1.7 s — see lib/game/cue-cadence.ts), the last one ahead of 0:20. The spec's
// own cadence only holds about this many cues; a cue's window is only the time to
// REACH the marker, and a rep that reached it keeps its own lower window while
// the next cue is live (see the trailing rep below).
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
import { RestGate } from '@/lib/game/rest-gate';
import { buildWalkedCues } from '@/lib/game/cue-cadence';
import { SignalNoise, adaptiveConfirmMs } from '@/lib/game/signal-noise';
import type { GameEventBus } from '@/lib/fun/event-bus';

export const GAME = {
  DURATION_MS: 30000,
  FINAL_RAID_START_MS: 20000,
  FINAL_RAID_END_MS: 28000,
  // 10 cues in the 20 s before the Final Raid: the count the spec's own cadence
  // (2.1 / 1.7 / 1.3 s between cues) can hold. Its "20 x 6 = 120" scoring line cannot
  // be met at any pace a patient can move, so the timing wins and PTS_BASE follows.
  BASE_TUCK_COUNT: 10,
  STREAK_WINDOW: 5,
  MAX_RAID_POINTS: 4,
  // 6 rapid tucks over the 8 s Final Raid, one every ~1.3 s.
  FINAL_RAID_TUCK_COUNT: 6,
  // 120 / BASE_TUCK_COUNT(10) — keeps the Ten Worlds base ceiling at exactly
  // 120 on a perfect run.
  PTS_BASE: 12,
  PTS_RAID_POINT: 5,
  PTS_FINAL_RAID: 8,
  VIS_MIN: 0.4,
  RISE_WINDOW_FIRST: 2200,
  // A window that has all but run out (within a frame or two) when the next cue lands
  // counts as having timed out, not as pre-empted. Diagnostic label only.
  WINDOW_END_SLACK_MS: 100,
  // Real seconds between cues, in three phases: 2.4 s for cues before 0:10, 2.0 s
  // from 0:10, 1.7 s from LAST_STRETCH_START_MS on. A rep costs about 0.5 s to reach
  // plus up to 1.6 s to lower with control, so 1.7 s is the floor; the walk is
  // stopped by BASE_TUCK_COUNT, not scaled to fit (lib/game/cue-cadence.ts).
  CADENCE_MS: [2400, 2000, 1700] as const,
  MIDDLE_PHASE_START_MS: 10000,
  LAST_STRETCH_START_MS: 12000,
  // How long a rep that reached the marker has to come back to rest — from the
  // moment it reached, so it already includes the natural pause at the top of a
  // reverse crunch (the old separate HOLD_GRACE_MS is folded into it). Sized for a
  // 40-70 year old lowering "with control": 900 ms was a tempo test they failed
  // while doing the rep right.
  LOWER_WINDOW_MS: 1600,
  // The lower window runs from the moment the DESCENT begins (the signal has fallen
  // DESCENT_DROP_FRAC of the marker's reach below the peak), not from the instant the
  // marker was first crossed — otherwise the rest of the rise and any pause at the top
  // are charged to the lowering. Until the descent begins the rep may hold at the top for
  // at most TOP_HOLD_MAX_MS.
  DESCENT_DROP_FRAC: 0.15,
  TOP_HOLD_MAX_MS: 2000,
  FINAL_RAID_RISE_WINDOW_FIRST: 1000,
  FINAL_RAID_RISE_WINDOW_LAST: 750,
  // The Final Raid's lower window: still quick, but a controlled lowering, not the
  // 500 ms nobody can meet with control.
  FINAL_RAID_LOWER_WINDOW_MS: 1100,
  FINAL_RAID_FLASH_MS: 900,
  EMA_LIMB: 0.5,
  // SUSTAINED CROSSING: the tuck signal must sit at or past the marker for
  // this long, on consecutive frames the camera could actually see, before
  // the rise counts. Two pose samples at the 30fps the detection loop aims
  // for, and still under a single sample at the 12fps floor the adaptive
  // frame-skip degrades to — enough to reject a one-frame tracking spike,
  // never enough to demand a hold the patient has to think about.
  RISE_CONFIRM_MS: 60,
  // While the pose stream is very jittery (the tuck signal's frame-to-frame spread
  // above NOISY_SIGMA_FRAC of the marker's reach — far beyond what a real camera in
  // decent light gives), the noise itself can stay past the marker for a few frames
  // and credit a tuck nobody performed. Only then is the crossing asked to hold this
  // much longer; clean, light and medium streams are judged exactly as before.
  RISE_CONFIRM_NOISY_MS: 140,
  NOISY_SIGMA_FRAC: 0.3,
  // Rolling re-baseline of the resting knee/shoulder height. Slow enough that
  // a tuck cannot drag it, fast enough to absorb postural drift over 30s.
  REST_BASELINE_EMA: 0.02,
  // How long a rep may sit open with the knees still up before the display-only
  // "lower all the way down" line appears.
  REST_HINT_DELAY_MS: 600,
};

/**
 * How many raid points a perfect run can ACTUALLY collect — derived, never
 * hand-typed.
 *
 * A raid point is awarded once per STREAK_WINDOW clean tucks in a row, and
 * only the BASE round feeds that streak (the Final Raid deliberately does
 * not). With BASE_TUCK_COUNT reps in the base round, a flawless run can
 * therefore complete floor(BASE_TUCK_COUNT / STREAK_WINDOW) windows (3 at 10
 * base reps).
 *
 * MAX_RAID_POINTS stays as the engine's hard cap, but every ceiling, HUD tally
 * and report stat is derived from THIS number, so a patient is never shown a
 * target they cannot reach — whatever the rep count is set to.
 */
export const REACHABLE_RAID_POINTS = Math.min(
  GAME.MAX_RAID_POINTS,
  Math.floor(GAME.BASE_TUCK_COUNT / GAME.STREAK_WINDOW),
);

/** Every rep the game OFFERS: the base tucks plus the Final Raid's. The one
 *  denominator every display, report and diagnostic uses. */
export const REP_OPPORTUNITIES_TOTAL = GAME.BASE_TUCK_COUNT + GAME.FINAL_RAID_TUCK_COUNT;

/** Every rep CREDITED: base clean plus Final Raid clean. The one numerator every
 *  display, report and diagnostic uses — derived from the two scored counters,
 *  never counted a second way. */
export function creditedRepsTotal(r: { cleanTucksCompleted: number; finalRaidTucksCompleted: number }): number {
  return r.cleanTucksCompleted + r.finalRaidTucksCompleted;
}

export interface ScheduledTuck { timeMs: number; windowMs: number; }
interface ActiveTuck {
  idx: number;
  startMs: number;
  deadlineMs: number;
  phase: 'RISE' | 'LOWER';
  phaseStartMs: number;
  lowerDeadlineMs: number;
  // The lower window this rep was given, and when its descent began (null while it is
  // still rising or holding at the top).
  lowerWindowMs: number;
  descentStartMs: number | null;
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
  // Was the body back at rest on any sighted frame while this rep was open?
  // Read only to NAME a rise that never happened ('not-returned-to-rest').
  restSeen: boolean;
}

/**
 * The base round's cues. The COUNT is fixed and the spacing only has to cover the
 * RISE window: a rep's lowering half is not charged to it. A rep that reached the
 * marker keeps its own lower window while the next cue is live (see `trailing`),
 * so a slow lowering costs that patient the NEXT cue if they are not back at rest
 * in time — never the rep they just did, and never a cue for everyone else.
 */
export function _buildBaseSchedule(): ScheduledTuck[] {
  return buildWalkedCues({
    count: GAME.BASE_TUCK_COUNT,
    startMs: 500,
    handoverMs: GAME.FINAL_RAID_START_MS,
    phases: [
      { fromMs: 0, gapMs: GAME.CADENCE_MS[0] },
      { fromMs: GAME.MIDDLE_PHASE_START_MS, gapMs: GAME.CADENCE_MS[1] },
      { fromMs: GAME.LAST_STRETCH_START_MS, gapMs: GAME.CADENCE_MS[2] },
    ],
    maxWindowMs: GAME.RISE_WINDOW_FIRST,
  });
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
  /** Display-only: the Joint Focus orb replaces the engine's own knee marker and
   *  shoulder-grounded indicator, so they are not drawn a second time. Never read
   *  by any decision. */
  orbsActive?: boolean;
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

  // A rep that reached the marker and was still lowering when the next cue (or
  // the 0:20 Final Raid start) fell. It is NOT force-resolved: it finishes on
  // its own full lower window, judged on its merits, alongside the new cue — a
  // safety net now that cues are spaced for a controlled lowering. At most one at a time: when a newer rep reaches the
  // marker while it is still open, it resolves on the spot (see
  // _settleTrailingOnReach).
  let trailing: { rep: ActiveTuck; mode: 'base' | 'final-raid' } | null = null;
  // Has the tuck signal come back to rest since the last crossing? The base round
  // and the Final Raid share ONE signal (both knees), so a new rep can only reach
  // from rest: knees simply still up from the last rep (or held across a cue) can
  // never be credited as a fresh tuck, and one movement is never credited to two
  // cues. It is fed on EVERY sighted frame (see _onFrame), not only while a rep
  // is open, and judges the return against the patient's own resting level — see
  // lib/game/rest-gate.ts.
  let restGate = new RestGate({ target: 1, absTol: 0 });
  // How jittery the raw tuck signal is right now — see GAME.RISE_CONFIRM_NOISY_MS.
  const fracNoise = new SignalNoise();
  function _confirmMs(): number {
    return adaptiveConfirmMs(GAME.RISE_CONFIRM_MS, GAME.RISE_CONFIRM_NOISY_MS, fracNoise.sigma(), GAME.NOISY_SIGMA_FRAC);
  }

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
    for (const k of Object.keys(signalState)) delete signalState[k];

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
    trailing = null;
    restGate = new RestGate({ target: 1, absTol: _lowerTolFrac() });
    fracNoise.reset();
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
  // Display-only: last emitted state of each compensation signal, so the bus
  // only hears EDGES. Written and read only by _signal.
  const signalState: Record<string, boolean> = {};
  function _signal(kind: string, active: boolean) {
    if ((signalState[kind] ?? false) === active) return;
    signalState[kind] = active;
    eventBus?.emit('compensation', { kind, active });
  }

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
      phase: 'RISE', phaseStartMs: now, lowerDeadlineMs: 0, lowerWindowMs: 0, descentStartMs: null, resolved: false, shoulderFaulted: false,
      lastSeenMs: now,
      cueElapsedMs: now - startTime, peakSignal: 0, reachedSinceMs: null, shoulderOverSinceMs: null,
      restSeen: restGate.armed,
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

  /** Why a rep never rose: it did not, or the patient never got back to rest to
   *  start it. Diagnostic only — both score the same. */
  function _riseFailure(a: ActiveTuck): RepFaultReason {
    return a.restSeen ? 'rise-timeout' : 'not-returned-to-rest';
  }

  type StepResult =
    | { kind: 'reached' }
    | { kind: 'lowered' }
    | { kind: 'fault'; reason: RepFaultReason }
    | null;

  // One frame of one active rep, shared by the base round and the Final Raid:
  // the two differ only in their LOWER window, so the detection is written once.
  // `frac` is the one tuck signal (see _riseFrac), already computed once per
  // frame in _onFrame, or null when the landmarks this gate needs are missing.
  // It mutates only the rep's own phase/diagnostic fields; scoring side effects
  // stay with the caller.
  function _step(a: ActiveTuck, frac: number | null, shoulderY: number | null, now: number, lowerWindowMs: number): StepResult {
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
      return now >= deadline ? { kind: 'fault', reason: 'no-landmarks-timeout' } : null;
    }
    a.lastSeenMs = now;

    if (frac > a.peakSignal) a.peakSignal = frac;
    _updateShoulderGate(a, shoulderY, now);
    if (restGate.armed) a.restSeen = true;

    if (a.phase === 'RISE') {
      if (frac >= 1 && restGate.armed) {
        if (a.reachedSinceMs === null) a.reachedSinceMs = now;
        if (now - a.reachedSinceMs >= _confirmMs()) {
          restGate.consume();
          a.phase = 'LOWER';
          a.phaseStartMs = now;
          a.lowerWindowMs = lowerWindowMs;
          a.descentStartMs = null;
          // Until the descent begins the rep may hold at the top for a while.
          a.lowerDeadlineMs = now + GAME.TOP_HOLD_MAX_MS;
          a.reachedAtMs = now - startTime;
          return { kind: 'reached' };
        }
      } else {
        a.reachedSinceMs = null;
      }
      // A crossing that BEGAN inside the window is given the few ms it needs to
      // be confirmed, rather than being cut off by the deadline mid-run.
      const crossingUnderway = a.reachedSinceMs !== null && a.reachedSinceMs < a.deadlineMs;
      if (now >= a.deadlineMs && !crossingUnderway) return { kind: 'fault', reason: _riseFailure(a) };
      return null;
    }

    if (a.descentStartMs === null && frac <= a.peakSignal - GAME.DESCENT_DROP_FRAC) {
      // The descent has begun: from here the rep has its full lower window.
      a.descentStartMs = now;
      a.phaseStartMs = now;
      a.lowerDeadlineMs = now + a.lowerWindowMs;
    }
    if (restGate.armed) return { kind: 'lowered' };
    if (now >= a.lowerDeadlineMs) return { kind: 'fault', reason: 'lower-timeout' };
    return null;
  }

  function _processBase(frac: number | null, shoulderY: number | null, now: number, elapsed: number) {
    if (!cal) return;
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _retire(activeBase, 'base', now);
      _activateBase(baseIdx, now);
      baseIdx++;
    }
    const a = activeBase;
    if (!a || a.resolved) return;
    const r = _step(a, frac, shoulderY, now, GAME.LOWER_WINDOW_MS);
    if (r?.kind === 'lowered') _resolveBaseClean(a, now);
    else if (r?.kind === 'fault') _resolveBaseFault(a, now, r.reason);
    else if (r?.kind === 'reached') { _settleTrailingOnReach(now); eventBus?.emit('repStage', { cueId: `base-${a.idx}`, stage: 'lower' }); }
  }

  function _activateFinalRaid(idx: number, now: number) {
    activeFinalRaid = {
      idx, startMs: now, deadlineMs: now + finalRaidSchedule[idx].windowMs,
      phase: 'RISE', phaseStartMs: now, lowerDeadlineMs: 0, lowerWindowMs: 0, descentStartMs: null, resolved: false, shoulderFaulted: false,
      lastSeenMs: now,
      cueElapsedMs: now - startTime, peakSignal: 0, reachedSinceMs: null, shoulderOverSinceMs: null,
      restSeen: restGate.armed,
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

  /** A Final Raid rep whose signal came back down: credited, unless the
   *  shoulders came off the mat (the momentum gate), in which case it is a fault. */
  function _resolveFinalRaidLowered(a: ActiveTuck, now: number) {
    if (!a.shoulderFaulted) {
      finalRaidTucksCompleted++;
      sfxTuckScored();
      lastResolveMs = now;
      a.resolved = true;
      _closeFinalRaid(a, now, 'clean');
    } else {
      sfxMomentumFault();
      a.resolved = true;
      _closeFinalRaid(a, now, 'fault', 'shoulder-momentum');
    }
  }

  function _resolveFinalRaidFault(a: ActiveTuck, now: number, reason: RepFaultReason) {
    a.resolved = true;
    _closeFinalRaid(a, now, 'fault', reason);
  }

  function _processFinalRaid(frac: number | null, shoulderY: number | null, now: number, elapsed: number) {
    if (!cal || mode !== 'final-raid') return;
    while (finalRaidIdx < finalRaidSchedule.length && finalRaidSchedule[finalRaidIdx].timeMs <= elapsed) {
      if (activeFinalRaid && !activeFinalRaid.resolved) _retire(activeFinalRaid, 'final-raid', now);
      _activateFinalRaid(finalRaidIdx, now);
      finalRaidIdx++;
    }
    const a = activeFinalRaid;
    if (a && !a.resolved) {
      const r = _step(a, frac, shoulderY, now, GAME.FINAL_RAID_LOWER_WINDOW_MS);
      if (r?.kind === 'lowered') _resolveFinalRaidLowered(a, now);
      else if (r?.kind === 'fault') _resolveFinalRaidFault(a, now, r.reason);
      else if (r?.kind === 'reached') { _settleTrailingOnReach(now); eventBus?.emit('repStage', { cueId: `final-raid-${a.idx}`, stage: 'lower' }); }
    }
    if (finalRaidIdx >= finalRaidSchedule.length && (!activeFinalRaid || activeFinalRaid.resolved)) {
      mode = 'idle';
      eventBus?.emit('specialEnd', { specialId: 'final-raid' });
    }
  }

  // ── A rep that spans a cue boundary ──────────────────────────────────
  // The next cue (or the 0:20 special start) ends the rep's RISE window if it
  // never got there. A rep that DID reach the marker and is still lowering is
  // not cut off: it moves to `trailing` and finishes on its own lower window,
  // judged on its merits (lowered => credited once; never lowered => a fault).
  // It used to be credited on the spot without checking it had lowered at all —
  // and, because the knees were still up, the very next rep then read that same
  // raised position as ITS rise: one movement, two credits.

  function _faultRep(m: 'base' | 'final-raid', a: ActiveTuck, now: number, reason: RepFaultReason) {
    if (m === 'base') _resolveBaseFault(a, now, reason); else _resolveFinalRaidFault(a, now, reason);
  }
  function _loweredRep(m: 'base' | 'final-raid', a: ActiveTuck, now: number) {
    if (m === 'base') _resolveBaseClean(a, now); else _resolveFinalRaidLowered(a, now);
  }

  function _closeTrailing(now: number, reason: RepFaultReason) {
    if (!trailing) return;
    const { rep, mode: m } = trailing;
    trailing = null;
    if (!rep.resolved) _faultRep(m, rep, now, reason);
  }

  /** A newer rep has reached the marker: the one slot for a trailing rep is
   *  needed, so the older one resolves NOW on its merits — lowered => credited,
   *  not lowered => lower-timeout. (A reach needs the body back at rest, and back
   *  at rest is what credits a trailing rep, so in practice it is already closed;
   *  this makes the rule hold at any frame rate.) */
  function _settleTrailingOnReach(now: number) {
    if (!trailing) return;
    const { rep, mode: m } = trailing;
    trailing = null;
    if (rep.resolved) return;
    if (restGate.armed) _loweredRep(m, rep, now); else _faultRep(m, rep, now, 'lower-timeout');
  }

  function _retire(a: ActiveTuck, m: 'base' | 'final-raid', now: number) {
    if (a.phase !== 'LOWER') {
      // The cue window IS the gap to the next cue, so the window has normally run out
      // at the very moment the next cue retires it: that is a timeout, not a pre-emption.
      _faultRep(m, a, now, !a.restSeen ? 'not-returned-to-rest' : now + GAME.WINDOW_END_SLACK_MS >= a.deadlineMs ? 'rise-timeout' : 'preempted-rise');
      return;
    }
    // Only one rep can be trailing; an older one still open when a newer one
    // needs the slot has had its whole window and ran out of it.
    _closeTrailing(now, 'lower-timeout');
    trailing = { rep: a, mode: m };
  }

  function _stepTrailing(frac: number | null, shoulderY: number | null, now: number) {
    if (!trailing) return;
    const { rep, mode: m } = trailing;
    const r = _step(rep, frac, shoulderY, now, 0);
    if (r?.kind === 'lowered') { trailing = null; _loweredRep(m, rep, now); }
    else if (r?.kind === 'fault') { trailing = null; _faultRep(m, rep, now, r.reason); }
  }

  // The round ended with a rep still open (only reachable when blind time kept
  // pushing its deadline out). Close it in the log so the tally, the log and the
  // score agree instead of the rep silently vanishing.
  function _closeOpenReps(now: number) {
    if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase, now, 'round-ended');
    if (activeFinalRaid && !activeFinalRaid.resolved) _resolveFinalRaidFault(activeFinalRaid, now, 'round-ended');
    _closeTrailing(now, 'round-ended');
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanTucksCompleted * GAME.PTS_BASE));
    const bonusScore = raidPointsCollected * GAME.PTS_RAID_POINT + finalRaidTucksCompleted * GAME.PTS_FINAL_RAID;
    return {
      cleanTucksCompleted, tucksIncompleteOrMomentumAssisted,
      raidPointsCollected, finalRaidTucksCompleted,
      creditedRepsTotal: creditedRepsTotal({ cleanTucksCompleted, finalRaidTucksCompleted }),
      repOpportunitiesTotal: REP_OPPORTUNITIES_TOTAL,
      longestCleanStreak, consecutiveMissedRaidPointWindows: longestWindowMissRun,
      baseScore, bonusScore,
      repLog: [...repLog],
    };
  }

  function _endGame(now: number) {
    _closeOpenReps(now);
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

    if (elapsed >= GAME.DURATION_MS) { _endGame(now); return; }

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
    let rawHipPos: Vec2 | null = null;
    let rawKneePos: Vec2 | null = null;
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
        rawHipPos = { x: rawHipX, y: rawHipY };
        rawKneePos = { x: rawKneeX, y: rawKneeY };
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

    // The stream's own jitter, read from the UNSMOOTHED landmarks.
    if (rawHipPos !== null && rawKneePos !== null && restPrimed) fracNoise.push(_riseFrac(rawHipPos, rawKneePos, aspect), now);

    // THE tuck signal for this frame — computed once, read by the RISE gate,
    // the LOWER gate, the per-rep log's peak and the Joint Focus range gauge.
    const frac: number | null =
      hipPos !== null && kneePos !== null && restPrimed ? _riseFrac(hipPos, kneePos, aspect) : null;

    // The rest gate reads every sighted frame, rep open or not — so a patient
    // who comes back to rest BETWEEN cues is seen doing it.
    if (frac !== null) restGate.update(frac, now); else restGate.blind();

    // Final Raid trigger — unconditional, evaluated exactly once at 0:20.
    if (!finalRaidChecked && elapsed >= GAME.FINAL_RAID_START_MS) {
      finalRaidChecked = true;
      // The base schedule's own end-of-round buffer (FINAL_RAID_START_MS -
      // 1500) is smaller than a full rep cost, so the very last base tuck
      // can still be lowering when this unconditional trigger fires. Same
      // rule as the inter-rep pre-emption in _processBase: a rep already in
      // LOWER keeps its own lower window and is judged on its merits (see
      // _retire), not credited on the spot and not cut off.
      if (activeBase && !activeBase.resolved) _retire(activeBase, 'base', now);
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
    _stepTrailing(frac, shoulderY, now);

    // Display-only edge of the shoulder-momentum gate's OWN sustained-lift test
    // (_updateShoulderGate, already run above): true while the active rep's
    // shoulders have been off the mat for RISE_CONFIRM_MS. Nothing here decides.
    _signal('shoulder-lift', !!(activeTuck && !activeTuck.resolved && activeTuck.shoulderOverSinceMs !== null
      && now - activeTuck.shoulderOverSinceMs >= GAME.RISE_CONFIRM_MS));

    // Read-only, for the Joint Focus range gauge via HUDState — the SAME
    // `_riseFrac` the gate above already read this frame, just also surfaced
    // to the React overlay. Never fed back into scoring.
    let liveRangeFrac: number | null = null;
    let activePhase: 'RISE' | 'LOWER' | null = null;
    // Display-only: the open rep is still waiting for the knees to come all the
    // way back down. Shown after a short beat so the normal end of the previous
    // rep's lowering never flashes it.
    const restHint = !!(activeTuck && !activeTuck.resolved && activeTuck.phase === 'RISE'
      && !activeTuck.restSeen && now - activeTuck.startMs >= GAME.REST_HINT_DELAY_MS);

    if (activeTuck && !activeTuck.resolved && cal) {
      const deadline = activeTuck.phase === 'RISE' ? activeTuck.deadlineMs : activeTuck.lowerDeadlineMs;
      const windowFrac = Math.max(0, 1 - (now - activeTuck.phaseStartMs) / Math.max(1, deadline - activeTuck.phaseStartMs));
      const flashAlpha = now - lastResolveMs < 250 ? Math.max(0, 1 - (now - lastResolveMs) / 250) : 0;
      // Drawn from the LIVE hip, so the glowing marker sits where the gate is.
      const markAnchor = hipPos ?? { x: cal.hipMid.x, y: cal.hipMid.y };
      const mark = _markPos(markAnchor, aspect);
      if (!callbacks.orbsActive) drawKneeMarker(ctx, w, h, mark.x, mark.y, cal.markRadius, activeTuck.phase, windowFrac, flashAlpha);
      activePhase = activeTuck.phase;
      if (frac !== null) liveRangeFrac = Math.max(0, Math.min(1, frac));
    }

    if (shoulderY !== null && !callbacks.orbsActive) {
      const grounded = shoulderY > restShoulderYLive - cal.shoulderLiftTol;
      drawShoulderGroundedIndicator(ctx, w, h, shoulderX, shoulderY, grounded);
    }

    const finalRaidFade = finalRaidFlashStartMs > 0 ? Math.max(0, 1 - (now - finalRaidFlashStartMs) / GAME.FINAL_RAID_FLASH_MS) : 0;
    if (finalRaidFade > 0 && !callbacks.isReducedMotion?.()) drawFinalRaidFlash(ctx, w, h, finalRaidFade);

    drawRaidPointHUD(ctx, w, raidPointsCollected, REACHABLE_RAID_POINTS);
    const credited = creditedRepsTotal({ cleanTucksCompleted, finalRaidTucksCompleted });
    const tuckLabel = mode === 'final-raid' || (mode === 'idle' && elapsed < GAME.FINAL_RAID_END_MS)
      ? `Final Raid · ${finalRaidTucksCompleted}/${GAME.FINAL_RAID_TUCK_COUNT}`
      // The credited count -- the SAME counter as the HUD tally and the score -- not the
      // number of cues resolved, which read as success after a missed rep.
      : `Tucks ${credited}/${REP_OPPORTUNITIES_TOTAL}`;
    drawTuckProgressLabel(ctx, w, h, tuckLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      tucksText: `${credited}/${REP_OPPORTUNITIES_TOTAL}`,
      streakText: `${cleanStreak}`,
      raidPointsText: `${raidPointsCollected}/${REACHABLE_RAID_POINTS}`,
      finalRaidActive: mode === 'final-raid',
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: credited,
      countTotal: REP_OPPORTUNITIES_TOTAL,
      streakLit: cleanStreak % GAME.STREAK_WINDOW,
      streakSize: GAME.STREAK_WINDOW,
      bonusCount: raidPointsCollected,
      liveRangeFrac,
      activePhase,
      restHint,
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
        timerText: '30s', tucksText: `0/${REP_OPPORTUNITIES_TOTAL}`,
        streakText: '0', raidPointsText: `0/${REACHABLE_RAID_POINTS}`, finalRaidActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: REP_OPPORTUNITIES_TOTAL,
        streakLit: 0,
        streakSize: GAME.STREAK_WINDOW,
        bonusCount: 0,
        liveRangeFrac: null,
        activePhase: null,
        restHint: false,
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
