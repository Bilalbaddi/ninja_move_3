// activity.ts — The Zanskar Ice Crossing: march scheduler, continuous hip-sag
// detection, alternating-leg knee-lift detection, streak tracking, and the
// Frozen Crossing.
//
// A hard counter of 20 base march opportunities is scheduled evenly across
// the first 20 seconds of the round (the 2.6s/2.1s cadence numbers in the
// build spec §4.5 are pacing flavour, matched here only in aggregate — the
// spec's own count of "roughly 20" is what the hard counter targets exactly,
// per §4.5's own instruction to use a hard counter rather than interval
// arithmetic alone). Marks alternate strictly left/right/left/right (§4.2).
//
// Unlike a duration hold, a march resolves the instant the target-side knee
// rises far enough above its calibrated resting height and stays there for a
// brief confirm window (MARCH_HOLD_MS — an inferred placeholder, the source
// doc never states a minimum lift duration, only that the knee must lift
// "toward" the mark; flag to Govind if a stricter reading is wanted). The
// hip-height gate against the shoulder-hip-ankle bridge plane is checked
// EVERY frame a mark is active, not just at resolution — the moment the hips
// sag below the bridge line, the current march is faulted and consumes its
// scheduled slot, exactly as build spec §4.2 requires ("at any point during
// a march").
//
// At 0:20 the wind picks up (§4.4): for 8 seconds, up to 8 rapid marches are
// called, hips held raised throughout, each an extra-value Frozen Crossing
// march on top of the base layer — not a replacement of any base slot.
// Unlike this platform's standing/quadruped Balance games, this game is
// performed flat on the floor throughout, including through the Frozen
// Crossing, so the usual no-rush, fall-risk rule does not apply here (build
// spec's Ground Rule 2).
//
// A streak (and its ice crystal) only ever counts BASE marches — the Frozen
// Crossing does not feed the streak counter, matching the build spec §4.3
// reconciliation (20 base / 5-per-streak = exactly 4 crystals, with no
// contribution from the 8 Frozen Crossing marches).
//
// PHASE 4 FIX — pelvis-rocking / whole-body-raise compensation (see
// docs/qa/zanskar-QA-checklist.md and the Phase 1 robustness matrix): the
// ORIGINAL gate compared the live knee height to a baseline FROZEN at
// calibration time (`cal.leftKneeBaseY`/`rightKneeBaseY`). A patient who
// raises the entire bridge higher — or rocks the pelvis while the knee stays
// planted — shifts hip AND knee together; against a frozen baseline that
// whole-body shift reads as a knee lift, exactly the compensation trick this
// build prompt calls out (same failure mode as bhangra-kickback's torso-lean
// fix). The new gate instead reads the LIVE angle of the marching thigh
// (hip→knee) against the LIVE angle of the planted thigh (hip→knee of the
// other leg), every frame. Pelvis rocking or a whole-body raise rotates/
// shifts both thighs together and leaves this angle difference near 0; only
// a genuine one-sided knee march opens it. It is scale-free (radians, not a
// normalised distance), so it needs no new calibration data — the
// calibration-time knee baselines are kept in CalibrationData only for the
// live knee-mark drawing position, never for detection.
//
// PHASE 4 FIX — hip-line hover flicker: a single noisy frame at the bridge
// line boundary used to permanently fault an otherwise-clean march the
// instant hipMidY ticked past the line. HIP_DROP_CONFIRM_MS now requires the
// hips to read below the line for a short sustained span before the march is
// faulted — long enough to ignore one-frame jitter, short enough that a
// genuinely sagged hold still faults well within the march's own window (see
// activity.test.ts's hip-hover tests). The always-on hip-line/Joint-Focus
// display uses its own, separate two-threshold hysteresis (see
// `_hipLineDownDisplay` below) so the amber/blue indicator doesn't chatter
// at the boundary either — display state never feeds back into scoring.

import {
  drawSkeleton, drawHipLine, drawKneeMark, drawCrystalHUD, drawMarchProgressLabel, drawWindCue,
} from './ui';
import {
  sfxMarkAppear, sfxMarchScored, sfxHipSagFault, sfxCrystalCollected, sfxFrozenCrossingStart,
  playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  LandmarkRoles, RepLogEntry, RepFaultReason,
} from './types';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';
import type { GameEventBus } from '@/lib/fun/event-bus';
import { PairIdentity } from '@/lib/joint-focus/pair-identity';

export const GAME = {
  DURATION_MS: 30000,
  FROZEN_START_MS: 20000,
  FROZEN_END_MS: 28000,
  BASE_MARCH_COUNT: 20,
  FROZEN_MARCH_COUNT: 8,
  MARCH_HOLD_MS: 150,    // §4.2 — inferred placeholder brief-confirm dwell, flag to Govind
  STREAK_WINDOW: 5,
  MAX_CRYSTALS: 4,
  PTS_BASE: 6,
  PTS_CRYSTAL: 5,
  PTS_FROZEN: 8,
  VIS_MIN: 0.4,
  BASE_WINDOW_MIN_BUFFER: 400,
  BASE_WINDOW_CAP: 2600,
  FROZEN_WINDOW_MIN_BUFFER: 300,
  FROZEN_WINDOW_CAP: 1900,
  FAULT_FLASH_MS: 350,
  // Phase 4 — scale-free replacement for the old normalised-distance
  // kneeLiftThreshold (see file header). ~20 degrees of thigh-angle
  // separation between the marching and planted legs.
  MARCH_ANGLE_THRESHOLD_RAD: 0.35,
  // Phase 4 — sustained-crossing debounce for the hip-sag fault gate (see
  // file header). Short relative to MARCH_HOLD_MS so a genuinely held sag is
  // still caught well within any march's window.
  HIP_DROP_CONFIRM_MS: 120,
  // Phase 4 — display-only hip-line hysteresis (Joint Focus, Section 6):
  // enters "down" at the same line the scoring gate uses, clears only once
  // clearly back above a smaller margin, so the amber/blue indicator doesn't
  // chatter for a patient hovering right at the line.
  HIP_LINE_DISPLAY_CLEAR_K: 0.5,
  // Z3 — per-mark thigh-angle baselines are the mean of the last
  // BASELINE_WINDOW_MS of frames (not one single frame), so a single noisy
  // frame at activation cannot bake a persistent offset into the signal.
  BASELINE_WINDOW_MS: 160,
  // The model routinely swaps the LEFT / RIGHT labels for a few frames, and a march
  // reads one side against the other, so a swap at the top of a lift costs the rep (a
  // 3-frame swap lost three of twenty in a probe). The knees are told apart by
  // continuity while they are at least SWAP_MIN_SEPARATION_K x the calibrated shoulder
  // width apart; a swap lasting fewer than SIDE_SWAP_PERSIST_FRAMES frames is corrected,
  // a longer one is a real change and the labels are followed (lib/joint-focus).
  SWAP_MIN_SEPARATION_K: 0.3,
  SIDE_SWAP_PERSIST_FRAMES: 6,
  // The march hold used to reset on ANY single frame under the lift threshold.
  // The signal is the difference of two thigh ANGLES, each from two noisy
  // landmarks, so on a noisy camera a real lift dipped under the threshold on
  // individual frames and the unbroken MARCH_HOLD_MS was rarely reached
  // (medium jitter lost 12-25% of genuine marches; heavy lost ~90%). A hold now
  // ALSO passes when the signal was across the threshold on at least
  // LIFT_DENSITY of the samples in the last MARCH_HOLD_MS, and across NOW. The
  // strict "unbroken for MARCH_HOLD_MS" path is unchanged and still passes first
  // on a clean trace. Neither the threshold nor the hold length is touched, and
  // the signal is NOT smoothed: smoothing was tried and leaked a pelvis-rock
  // credit at heavy jitter (noise excursions last longer once smoothed). A pelvis
  // rock or a resting leg is across on nowhere near 80% of a 150 ms window.
  LIFT_DENSITY: 0.8,
};

type Side = 'left' | 'right';

interface ScheduledMark { timeMs: number; windowMs: number; side: Side; }

interface ActiveMark {
  idx: number;
  side: Side;
  startMs: number;
  deadlineMs: number;
  lifting: boolean;
  liftStartMs: number;
  resolved: boolean;
  /** Phase 4 — sustained-crossing state for the hip-sag debounce; see file header. */
  hipDownSinceMs: number | null;
  /** The last MARCH_HOLD_MS of "was the signal across the threshold" samples
   *  (see GAME.LIFT_DENSITY). */
  liftWindow: { t: number; across: boolean }[];
  /** Phase 4 — per-mark angle baselines, captured fresh when this mark
   *  activates (see _marchOpenAngle's doc comment). */
  baselineMarchAngle: number;
  baselinePlantAngle: number;
  // Read-only diagnostics (see types.ts's RepLogEntry) — never read by any
  // decision below; only ever written here and copied into repLog on
  // resolution.
  cueElapsedMs: number;
  peakSignal: number;
  reachedAtMs?: number;
}

export function _sideForIndex(i: number): Side {
  return i % 2 === 0 ? 'left' : 'right';
}

export function _buildSchedule(n: number, startMs: number, endMs: number, minBuffer: number, cap: number): ScheduledMark[] {
  const span = Math.max(0, endMs - startMs);
  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    times.push(Math.round(startMs + span * frac));
  }

  const out: ScheduledMark[] = [];
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? times[i + 1] : endMs + GAME.MARCH_HOLD_MS + minBuffer;
    const gap = nextT - times[i];
    const windowMs = Math.max(GAME.MARCH_HOLD_MS + minBuffer, Math.min(cap, gap));
    out.push({ timeMs: times[i], windowMs, side: _sideForIndex(i) });
  }
  return out;
}

export function _buildBaseSchedule(): ScheduledMark[] {
  return _buildSchedule(GAME.BASE_MARCH_COUNT, 500, GAME.FROZEN_START_MS - 1500, GAME.BASE_WINDOW_MIN_BUFFER, GAME.BASE_WINDOW_CAP);
}

export function _buildFrozenSchedule(): ScheduledMark[] {
  return _buildSchedule(GAME.FROZEN_MARCH_COUNT, GAME.FROZEN_START_MS, GAME.FROZEN_END_MS, GAME.FROZEN_WINDOW_MIN_BUFFER, GAME.FROZEN_WINDOW_CAP);
}

/**
 * How many Frozen Crossing marches can actually resolve: the schedule's last
 * mark lands exactly on FROZEN_END_MS and is preempted the same frame (see
 * scoring.ts's REACHABLE_FROZEN_MARCHES doc comment — a policy item, the cue
 * schedule is intentionally NOT changed). Everything patient-facing (HUD,
 * report, ceilings) reads this derived count, never the nominal
 * GAME.FROZEN_MARCH_COUNT.
 */
export const REACHABLE_FROZEN_MARCHES = _buildFrozenSchedule().filter((m) => m.timeMs < GAME.FROZEN_END_MS).length;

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

// Phase 4 — the new, scale-free thigh-angle signal (see file header).
function _thighAngle(hip: NormalizedLandmark, knee: NormalizedLandmark): number {
  return Math.atan2(knee.y - hip.y, knee.x - hip.x);
}
function _angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}
interface AngleSample { t: number; left: number; right: number; }

/** Circular mean of angles (safe near +/-PI). */
function _meanAngle(vals: number[]): number {
  let sx = 0, sy = 0;
  for (const v of vals) { sx += Math.cos(v); sy += Math.sin(v); }
  return Math.atan2(sy, sx);
}
function _sideAngles(roles: LandmarkRoles, side: Side): { march: number; plant: number } {
  const marchHip = side === 'left' ? roles.leftHip : roles.rightHip;
  const marchKnee = side === 'left' ? roles.leftKnee : roles.rightKnee;
  const plantHip = side === 'left' ? roles.rightHip : roles.leftHip;
  const plantKnee = side === 'left' ? roles.rightKnee : roles.leftKnee;
  return { march: _thighAngle(marchHip, marchKnee), plant: _thighAngle(plantHip, plantKnee) };
}

/**
 * The march-progress signal: how much MORE the marching thigh has rotated
 * from ITS OWN angle at the moment this mark activated, compared with how
 * much the planted thigh has rotated from ITS OWN angle at that same
 * instant. Both baselines are captured fresh per mark (see `_activateBase`/
 * `_activateFrozen`), not at calibration, so this needs no new calibration
 * data.
 *
 * Using a per-leg baseline (rather than a single cross-leg angle
 * difference) matters for two DIFFERENT failure modes at once:
 *  - a whole-body raise or pelvis rock changes both thighs' angles by
 *    about the same amount, so marchDelta ~= plantDelta and the signal
 *    stays near 0 (the Phase 4 compensation-trick fix).
 *  - motion in the WRONG (planted) leg alone would, under a plain angle
 *    DIFFERENCE between the two legs, still open a gap and could be
 *    mistaken for a march. Subtracting plantDelta (rather than the
 *    planted leg's raw angle) means the planted leg moving alone makes
 *    the signal go NEGATIVE, not positive — it can never cross the
 *    positive lift threshold on its own.
 */
export function _marchOpenAngle(roles: LandmarkRoles, a: ActiveMark): number {
  const { march, plant } = _sideAngles(roles, a.side);
  const marchDelta = _angleDiff(march, a.baselineMarchAngle);
  const plantDelta = _angleDiff(plant, a.baselinePlantAngle);
  return marchDelta - plantDelta;
}

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop:  () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost:  (lost: boolean) => void;
  onComplete:  (rawData: RawGameData) => void;
  /** Display-only: the Joint Focus orb layer draws the hip line and the knee
   *  target, so the engine's own drawHipLine / drawKneeMark are not drawn a
   *  second time. Never read by any decision. */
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
  let cal: CalibrationData | null = null;
  const clock = new PausableClock();
  const framingProbe = new FramingProbe();

  let baseSchedule: ScheduledMark[] = [];
  let baseIdx = 0;
  let activeBase: ActiveMark | null = null;

  let frozenSchedule: ScheduledMark[] = [];
  let frozenIdx = 0;
  let activeFrozen: ActiveMark | null = null;
  let frozenTriggered = false;
  let frozenEnded = false;

  let cleanMarchesCompleted = 0;
  let hipSagFaults = 0;
  let iceCrystalsCollected = 0;
  let frozenCrossingMarchesCompleted = 0;
  let earlyMarches = 0;
  let lateMarches = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let lastFaultMs = -9999;
  let isPoseLost = false;

  // Read-only per-rep diagnostics — see types.ts's RepLogEntry.
  let repLog: RepLogEntry[] = [];

  // Phase 4 — display-only hip-line hysteresis state (Section 6). Never read
  // by any scoring/detection decision; only ever written here and surfaced
  // via HUDState.hipLineDown.
  let hipLineDownDisplay = false;
  let lastPhaseIndex = -1;
  // Which physical knee is which, held through a short label swap. `kneesSwapped` is
  // display-only: the overlay applies the SAME correction the engine applied.
  let kneeIdentity = new PairIdentity({ minSeparation: 1, minPersistFrames: GAME.SIDE_SWAP_PERSIST_FRAMES });
  let kneesSwapped = false;

  // Z3 — recent per-frame thigh angles, used only to smooth the per-mark
  // baseline (see GAME.BASELINE_WINDOW_MS).
  let angleSamples: AngleSample[] = [];

  function _recordAngles(roles: LandmarkRoles, now: number) {
    angleSamples.push({
      t: now,
      left: _thighAngle(roles.leftHip, roles.leftKnee),
      right: _thighAngle(roles.rightHip, roles.rightKnee),
    });
    while (angleSamples.length > 1 && now - angleSamples[0].t > GAME.BASELINE_WINDOW_MS) angleSamples.shift();
  }

  function _baselineAngles(side: Side, roles: LandmarkRoles): { march: number; plant: number } {
    if (angleSamples.length === 0) return _sideAngles(roles, side);
    const l = _meanAngle(angleSamples.map((a) => a.left));
    const r = _meanAngle(angleSamples.map((a) => a.right));
    return side === 'left' ? { march: l, plant: r } : { march: r, plant: l };
  }

  // Display-only: last emitted state of each compensation signal, so the bus
  // only hears EDGES. Written and read only by _signal below.
  const signalState: Record<string, boolean> = {};
  function _signal(kind: string, active: boolean) {
    if ((signalState[kind] ?? false) === active) return;
    signalState[kind] = active;
    eventBus?.emit('compensation', { kind, active });
  }

  function _resetState() {
    angleSamples = [];
    baseSchedule = _buildBaseSchedule();
    baseIdx = 0; activeBase = null;
    frozenSchedule = _buildFrozenSchedule();
    frozenIdx = 0; activeFrozen = null;
    frozenTriggered = false; frozenEnded = false;

    cleanMarchesCompleted = 0; hipSagFaults = 0;
    iceCrystalsCollected = 0; frozenCrossingMarchesCompleted = 0;
    earlyMarches = 0; lateMarches = 0;

    cleanStreak = 0; longestCleanStreak = 0;
    segmentCount = 0; windowMissRun = 0; longestWindowMissRun = 0;

    lastFaultMs = -9999;
    isPoseLost = false;
    repLog = [];
    hipLineDownDisplay = false;
    _signal('hip-drop', false);
    lastPhaseIndex = -1;
    kneeIdentity = new PairIdentity({
      minSeparation: GAME.SWAP_MIN_SEPARATION_K * (cal?.shoulderW ?? 0), minPersistFrames: GAME.SIDE_SWAP_PERSIST_FRAMES,
    });
    kneesSwapped = false;
  }

  function _logRep(
    mode: 'base' | 'frozen', a: ActiveMark, now: number,
    result: 'clean' | 'fault', faultReason?: RepFaultReason,
  ) {
    repLog.push({
      mode, idx: a.idx, side: a.side, cueElapsedMs: a.cueElapsedMs,
      peakSignal: a.peakSignal, reachedAtMs: a.reachedAtMs,
      result, faultReason,
    });
  }

  function _breakStreak() {
    cleanStreak = 0;
    segmentCount = 0;
    windowMissRun++;
    if (windowMissRun > longestWindowMissRun) longestWindowMissRun = windowMissRun;
    eventBus?.emit('streakChanged', { streak: cleanStreak, windowSize: GAME.STREAK_WINDOW });
  }

  function _onCleanBaseMarch() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    eventBus?.emit('streakChanged', { streak: cleanStreak, windowSize: GAME.STREAK_WINDOW });
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (iceCrystalsCollected < GAME.MAX_CRYSTALS) {
        iceCrystalsCollected++;
        sfxCrystalCollected();
        eventBus?.emit('collectibleEarned', { collectibleId: 'ice-crystal', count: iceCrystalsCollected, max: GAME.MAX_CRYSTALS });
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _activateBase(idx: number, now: number, roles: LandmarkRoles) {
    const s = baseSchedule[idx];
    const angles = _baselineAngles(s.side, roles);
    activeBase = {
      idx, side: s.side, startMs: now, deadlineMs: now + s.windowMs, lifting: false, liftStartMs: 0,
      resolved: false, hipDownSinceMs: null, liftWindow: [],
      baselineMarchAngle: angles.march, baselinePlantAngle: angles.plant,
      cueElapsedMs: now - startTime, peakSignal: 0,
    };
    sfxMarkAppear();
    eventBus?.emit('cue', { cueId: `base-${idx}`, calledSide: s.side === 'left' ? 'LEFT' : 'RIGHT', windowMs: s.windowMs });
    eventBus?.emit('sideCalled', { side: s.side === 'left' ? 'LEFT' : 'RIGHT' });
  }

  function _resolveBaseClean(a: ActiveMark, now: number) {
    cleanMarchesCompleted++;
    if (a.idx < 10) earlyMarches++; else lateMarches++;
    _onCleanBaseMarch();
    sfxMarchScored();
    a.resolved = true;
    _logRep('base', a, now, 'clean');
    eventBus?.emit('repScored', { cueId: `base-${a.idx}`, peakValue: a.peakSignal });
  }

  function _resolveBaseFault(a: ActiveMark, now: number, reason: RepFaultReason) {
    hipSagFaults++;
    _breakStreak();
    sfxHipSagFault();
    lastFaultMs = clock.nowMs();
    a.resolved = true;
    _logRep('base', a, now, 'fault', reason);
    eventBus?.emit('repMissed', { cueId: `base-${a.idx}`, reason });
  }

  /** The density path (see GAME.LIFT_DENSITY): true once a full MARCH_HOLD_MS of
   *  samples has been seen for this mark, the signal is across NOW, and it was
   *  across on at least LIFT_DENSITY of them. */
  function _liftDense(a: ActiveMark, lifted: boolean, now: number): boolean {
    a.liftWindow.push({ t: now, across: lifted });
    while (a.liftWindow.length > 1 && now - a.liftWindow[1].t >= GAME.MARCH_HOLD_MS) a.liftWindow.shift();
    if (!lifted || now - a.liftWindow[0].t < GAME.MARCH_HOLD_MS) return false;
    let hits = 0;
    for (const w of a.liftWindow) if (w.across) hits++;
    return hits / a.liftWindow.length >= GAME.LIFT_DENSITY;
  }

  function _processBase(roles: LandmarkRoles, hipMidY: number, now: number, elapsed: number) {
    _recordAngles(roles, now);
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase, now, 'preempted');
      _activateBase(baseIdx, now, roles);
      baseIdx++;
    }
    const a = activeBase;
    if (!a || a.resolved || !cal) return;

    // Phase 4 — sustained-crossing debounce (see file header): a single
    // noisy frame at the line no longer force-faults the march.
    const hipBelowLine = hipMidY > cal.targetHipY + cal.lineTol;
    if (hipBelowLine) {
      if (a.hipDownSinceMs === null) a.hipDownSinceMs = now;
      if (now - a.hipDownSinceMs >= GAME.HIP_DROP_CONFIRM_MS) { _resolveBaseFault(a, now, 'hip-sag'); return; }
    } else {
      a.hipDownSinceMs = null;
    }

    const openAngle = _marchOpenAngle(roles, a);
    a.peakSignal = Math.max(a.peakSignal, openAngle);
    const lifted = openAngle >= GAME.MARCH_ANGLE_THRESHOLD_RAD;
    if (lifted) {
      if (!a.lifting) { a.lifting = true; a.liftStartMs = now; a.reachedAtMs = now - startTime; }
      if (now - a.liftStartMs >= GAME.MARCH_HOLD_MS) { _resolveBaseClean(a, now); return; }
    } else {
      a.lifting = false;
    }
    if (_liftDense(a, lifted, now)) {
      if (a.reachedAtMs === undefined) a.reachedAtMs = now - startTime;
      _resolveBaseClean(a, now);
      return;
    }
    if (now >= a.deadlineMs) _resolveBaseFault(a, now, 'lift-timeout');
  }

  function _activateFrozen(idx: number, now: number, roles: LandmarkRoles) {
    const s = frozenSchedule[idx];
    const angles = _baselineAngles(s.side, roles);
    activeFrozen = {
      idx, side: s.side, startMs: now, deadlineMs: now + s.windowMs, lifting: false, liftStartMs: 0,
      resolved: false, hipDownSinceMs: null, liftWindow: [],
      baselineMarchAngle: angles.march, baselinePlantAngle: angles.plant,
      cueElapsedMs: now - startTime, peakSignal: 0,
    };
    sfxMarkAppear();
    eventBus?.emit('cue', { cueId: `frozen-${idx}`, calledSide: s.side === 'left' ? 'LEFT' : 'RIGHT', windowMs: s.windowMs });
    eventBus?.emit('sideCalled', { side: s.side === 'left' ? 'LEFT' : 'RIGHT' });
  }

  function _resolveFrozenClean(a: ActiveMark, now: number) {
    frozenCrossingMarchesCompleted++;
    sfxMarchScored();
    a.resolved = true;
    _logRep('frozen', a, now, 'clean');
    eventBus?.emit('repScored', { cueId: `frozen-${a.idx}`, peakValue: a.peakSignal });
  }

  function _resolveFrozenFault(a: ActiveMark, now: number, reason: RepFaultReason) {
    hipSagFaults++;
    sfxHipSagFault();
    lastFaultMs = clock.nowMs();
    a.resolved = true;
    _logRep('frozen', a, now, 'fault', reason);
    eventBus?.emit('repMissed', { cueId: `frozen-${a.idx}`, reason });
  }

  function _processFrozen(roles: LandmarkRoles, hipMidY: number, now: number, elapsed: number) {
    _recordAngles(roles, now);
    while (frozenIdx < frozenSchedule.length && frozenSchedule[frozenIdx].timeMs <= elapsed) {
      if (activeFrozen && !activeFrozen.resolved) _resolveFrozenFault(activeFrozen, now, 'preempted');
      _activateFrozen(frozenIdx, now, roles);
      frozenIdx++;
    }
    const a = activeFrozen;
    if (!a || a.resolved || !cal) return;

    const hipBelowLine = hipMidY > cal.targetHipY + cal.lineTol;
    if (hipBelowLine) {
      if (a.hipDownSinceMs === null) a.hipDownSinceMs = now;
      if (now - a.hipDownSinceMs >= GAME.HIP_DROP_CONFIRM_MS) { _resolveFrozenFault(a, now, 'hip-sag'); return; }
    } else {
      a.hipDownSinceMs = null;
    }

    const openAngle = _marchOpenAngle(roles, a);
    a.peakSignal = Math.max(a.peakSignal, openAngle);
    const lifted = openAngle >= GAME.MARCH_ANGLE_THRESHOLD_RAD;
    if (lifted) {
      if (!a.lifting) { a.lifting = true; a.liftStartMs = now; a.reachedAtMs = now - startTime; }
      if (now - a.liftStartMs >= GAME.MARCH_HOLD_MS) { _resolveFrozenClean(a, now); return; }
    } else {
      a.lifting = false;
    }
    if (_liftDense(a, lifted, now)) {
      if (a.reachedAtMs === undefined) a.reachedAtMs = now - startTime;
      _resolveFrozenClean(a, now);
      return;
    }
    if (now >= a.deadlineMs) _resolveFrozenFault(a, now, 'lift-timeout');
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(120, cleanMarchesCompleted * GAME.PTS_BASE));
    const bonusScore = iceCrystalsCollected * GAME.PTS_CRYSTAL + frozenCrossingMarchesCompleted * GAME.PTS_FROZEN;
    return {
      cleanMarchesCompleted, hipSagFaults, iceCrystalsCollected, frozenCrossingMarchesCompleted,
      longestCleanStreak, consecutiveMissedCrystalWindows: longestWindowMissRun,
      baseScore, bonusScore, earlyMarches, lateMarches,
      repLog: [...repLog],
    };
  }

  function _endGame() {
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('The crossing is done. Steady hips, steady warmth.', 'high');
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

    // Section 5's three visual-only acts — switch strictly by elapsed time
    // at 10s/20s, independent of the cadence/schedule above.
    const phaseIndex = elapsed < 10000 ? 0 : elapsed < 20000 ? 1 : 2;
    if (phaseIndex !== lastPhaseIndex) {
      lastPhaseIndex = phaseIndex;
      eventBus?.emit('phaseChanged', { phaseIndex });
    }

    ctx.clearRect(0, 0, w, h);

    if (frozenTriggered && !frozenEnded) drawWindCue(ctx, w, h, now / 1000);

    let roles: LandmarkRoles | null = null;
    let hipMidY: number | null = null;
    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      roles = _getRoles(lm);
      if (roles) {
        // Told apart by continuity: a few frames of swapped LEFT/RIGHT labels must not cost
        // the rep (see PairIdentity).
        const r = kneeIdentity.resolve(
          { x: roles.leftKnee.x * (w / h), y: roles.leftKnee.y },
          { x: roles.rightKnee.x * (w / h), y: roles.rightKnee.y },
        );
        kneesSwapped = r.swapped;
        if (r.swapped) {
          roles = {
            leftShoulder: roles.rightShoulder, rightShoulder: roles.leftShoulder,
            leftHip: roles.rightHip, rightHip: roles.leftHip,
            leftKnee: roles.rightKnee, rightKnee: roles.leftKnee,
            leftAnkle: roles.rightAnkle, rightAnkle: roles.leftAnkle,
          };
        }
        hipMidY = (roles.leftHip.y + roles.rightHip.y) / 2;
      }
    }

    // Phase 4 — display-only hip-line hysteresis (see file header). Two
    // thresholds, never one, so hovering exactly at the line doesn't chatter
    // the amber/blue indicator every frame.
    if (cal && hipMidY !== null) {
      const downAt = cal.targetHipY + cal.lineTol;
      const clearAt = cal.targetHipY + cal.lineTol * GAME.HIP_LINE_DISPLAY_CLEAR_K;
      if (!hipLineDownDisplay && hipMidY > downAt) hipLineDownDisplay = true;
      else if (hipLineDownDisplay && hipMidY <= clearAt) hipLineDownDisplay = false;
    }
    // Read-only picture of the display decision above, for the orb layer's red line.
    _signal('hip-drop', hipLineDownDisplay);

    if (!frozenTriggered && elapsed >= GAME.FROZEN_START_MS) {
      frozenTriggered = true;
      if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase, now, 'preempted');
      sfxFrozenCrossingStart();
      speak('The wind picks up across the ice. March fast, hips held high.', 'high');
      eventBus?.emit('specialStart', { specialId: 'frozen-crossing', durationMs: GAME.FROZEN_END_MS - GAME.FROZEN_START_MS });
    }
    if (frozenTriggered && !frozenEnded && elapsed >= GAME.FROZEN_END_MS) {
      frozenEnded = true;
      if (activeFrozen && !activeFrozen.resolved) _resolveFrozenFault(activeFrozen, now, 'preempted');
      eventBus?.emit('specialEnd', { specialId: 'frozen-crossing' });
    }

    if (roles && hipMidY !== null) {
      if (!frozenTriggered) {
        _processBase(roles, hipMidY, now, elapsed);
      } else if (!frozenEnded) {
        _processFrozen(roles, hipMidY, now, elapsed);
      }
    }

    const active = !frozenTriggered ? activeBase : (!frozenEnded ? activeFrozen : null);
    const requiredMs = GAME.MARCH_HOLD_MS;
    const liftFrac = active?.lifting ? Math.min(1, (now - active.liftStartMs) / requiredMs) : 0;
    const faultFlashAlpha = Math.max(0, 1 - (now - lastFaultMs) / GAME.FAULT_FLASH_MS);

    if (!callbacks.orbsActive) {
      drawHipLine(ctx, w, h, cal.targetHipY, cal.shoulderMidX, cal.shoulderW * 1.3, frozenTriggered && !frozenEnded, faultFlashAlpha);
    } else if (faultFlashAlpha > 0) {
      // The orb layer draws the line itself; keep the engine's brief fault flash.
      ctx.save();
      ctx.fillStyle = `rgba(239,68,68,${faultFlashAlpha * 0.25})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    if (roles && active && !active.resolved) {
      const kneeX = active.side === 'left' ? roles.leftKnee.x : roles.rightKnee.x;
      const kneeY = active.side === 'left' ? roles.leftKnee.y : roles.rightKnee.y;
      if (!callbacks.orbsActive) drawKneeMark(ctx, w, h, kneeX, kneeY, liftFrac, frozenTriggered && !frozenEnded);
    }

    drawCrystalHUD(ctx, w, iceCrystalsCollected, GAME.MAX_CRYSTALS);

    const label = frozenTriggered && !frozenEnded
      ? `The Frozen Crossing · ${frozenCrossingMarchesCompleted}/${REACHABLE_FROZEN_MARCHES}`
      : `March ${Math.min(cleanMarchesCompleted + hipSagFaults + (frozenTriggered ? 0 : 1), GAME.BASE_MARCH_COUNT)}/${GAME.BASE_MARCH_COUNT}`;
    drawMarchProgressLabel(ctx, w, h, label);

    // Read-only, for the Joint Focus range gauge (Section 6) — the SAME
    // `openAngle`/threshold already computed above for the real gate, just
    // also surfaced to the React overlay. Never fed back into scoring.
    let liveLiftFrac: number | null = null;
    if (roles && active && !active.resolved) {
      const openAngle = _marchOpenAngle(roles, active);
      liveLiftFrac = Math.max(0, Math.min(1, openAngle / GAME.MARCH_ANGLE_THRESHOLD_RAD));
    }

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      marchesText: `${cleanMarchesCompleted}/${GAME.BASE_MARCH_COUNT}`,
      streakText: `${cleanStreak}`,
      crystalsText: `${iceCrystalsCollected}/${GAME.MAX_CRYSTALS}`,
      frozenCrossingActive: frozenTriggered && !frozenEnded,
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: cleanMarchesCompleted,
      countTotal: GAME.BASE_MARCH_COUNT,
      streakLit: cleanStreak % GAME.STREAK_WINDOW,
      streakSize: GAME.STREAK_WINDOW,
      bonusCount: iceCrystalsCollected,
      liveLiftFrac,
      activeSide: active && !active.resolved ? active.side : null,
      hipLineDown: hipLineDownDisplay,
      kneesSwapped,
    });
  }

  const engine: ActivityEngine = {
    startGame(calData: CalibrationData) {
      // G4 — a double-tapped Start (or a second calibration-complete) must not
      // re-seed the round, restart the clock or double-register the engine.
      if (running) return;
      running = true;
      clock.start();
      framingProbe.reset();
      startTime = clock.nowMs();
      registerPausableActivity(engine);
      cal = calData;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: '30s', marchesText: `0/${GAME.BASE_MARCH_COUNT}`,
        streakText: '0', crystalsText: `0/${GAME.MAX_CRYSTALS}`, frozenCrossingActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: GAME.BASE_MARCH_COUNT,
        streakLit: 0,
        streakSize: GAME.STREAK_WINDOW,
        bonusCount: 0,
        liveLiftFrac: null,
        activeSide: null,
        hipLineDown: false,
        kneesSwapped: false,
      });

      speak('Hips raised, knees marching. Lift toward the mark, every time.', 'high');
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
