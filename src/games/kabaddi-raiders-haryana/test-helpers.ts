/**
 * test-helpers.ts — The Kabaddi Raiders of Haryana: fixtures for
 * calibration.test.ts, scoring.test.ts, activity.test.ts, robustness.test.ts
 * and fun-parity.test.ts.
 *
 * NOT shipped game logic — imported only from this game's own test files.
 * Schedule/gate constants are IMPORTED from activity.ts's exported `GAME`,
 * `_buildBaseSchedule` and `_buildFinalRaidSchedule` (export-only change, no
 * logic touched) rather than hand-copied, so there is no drift risk if those
 * values ever change.
 *
 * This game lies SUPINE and side-on, so the shared `standingPose` builder in
 * @/lib/testing does not apply; the supine builder lives here, game-local,
 * exactly as zanskar-ice-crossing's own bridge builder does.
 */
import { vi } from 'vitest';
import { blankFrame, type RawLandmark } from '@/lib/testing/pose-landmarks';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import type { FakeClock } from '@/lib/testing/fake-clock';
import {
  createActivityEngine, GAME, _buildBaseSchedule, _buildFinalRaidSchedule,
  type ActivityCallbacks, type ActivityEngine,
} from './activity';
import { TUCK_REACH_K, LOWER_TOL_K, MIN_TUCK_REACH } from './calibration';
import type { CalibrationData, HUDState, RawGameData } from './types';
import type { GameEventBus } from '@/lib/fun/event-bus';

// ── Rest geometry every fixture is built from ───────────────────────────
// y grows downward: the mat is at TEST_FLOOR_Y and the body lies along it,
// head/shoulders to the LEFT (smaller x), hips to the right, knees bent up
// and forward of the hips with the feet planted back on the mat.
export const TEST_CANVAS = { w: 100, h: 100 }; // aspect 1 — keeps the
// aspect-correction in calibration.ts/activity.ts a no-op so every number in
// these fixtures is directly comparable to the engine's own thresholds.
export const TEST_FLOOR_Y = 0.60;
export const TEST_HIP_X = 0.50;
export const TEST_TORSO_LEN = 0.20;
export const TEST_THIGH_LEN = 0.15;
/** Resting thigh angle above the floor line, in degrees — knees bent, legs
 *  relaxed. Chosen so a full tuck can actually clear the marker: the marker
 *  sits TUCK_REACH_K thigh-lengths above the resting knee, and a
 *  thigh of unit length can only lift (1 - sin(rest)) of its own length. */
export const TEST_REST_THIGH_DEG = 20;
/** Thigh angle at a full, committed tuck — knees pulled in over the chest. */
export const TEST_FULL_TUCK_DEG = 75;

const DEG = Math.PI / 180;

export interface SupinePoseOptions {
  hipX?: number;
  floorY?: number;
  thighLen?: number;
  torsoLen?: number;
  /** 0 = resting thigh angle, 1 = full tuck. Rotates the thigh about the HIP
   *  — the genuine reverse-crunch motion. */
  tuckFrac?: number;
  /** Override the resting / fully-tucked thigh angles (degrees above the mat)
   *  — for the "patient who rests with deeply bent knees" case. */
  restDeg?: number;
  fullDeg?: number;
  /** Whole pelvis + thigh raised off the mat by this much (image-y), with NO
   *  change in thigh angle — a bridge/hip-curl compensation, or a patient who
   *  simply shuffled up the frame. */
  hipLiftY?: number;
  /** Head and shoulders peeled off the mat by this much (image-y) — the ab
   *  crunch compensation. Hips and knees unaffected. */
  shoulderLiftY?: number;
  visibility?: number;
  /** Visibility stamped on the two knees only — for the "arms hugging the
   *  knees" occlusion case. Defaults to `visibility`. */
  kneeVisibility?: number;
}

/** A supine, side-on pose with shoulders/hips/knees/ankles populated
 *  (indices 11,12,23,24,25,26,27,28). Side-on, the left/right pairs coincide
 *  in image space, which is exactly what the real camera sees. */
export function supinePose(opts: SupinePoseOptions = {}): RawLandmark[] {
  const {
    hipX = TEST_HIP_X, floorY = TEST_FLOOR_Y, thighLen = TEST_THIGH_LEN,
    torsoLen = TEST_TORSO_LEN, tuckFrac = 0, hipLiftY = 0, shoulderLiftY = 0,
    visibility = 1, restDeg = TEST_REST_THIGH_DEG, fullDeg = TEST_FULL_TUCK_DEG,
  } = opts;
  const kneeVisibility = opts.kneeVisibility ?? visibility;

  const lm = blankFrame();
  const shoulderX = hipX - torsoLen;
  const shoulderY = floorY - shoulderLiftY;
  lm[11] = { x: shoulderX, y: shoulderY, z: 0, visibility };
  lm[12] = { x: shoulderX, y: shoulderY, z: 0, visibility };

  const hipY = floorY - hipLiftY;
  lm[23] = { x: hipX, y: hipY, z: 0, visibility };
  lm[24] = { x: hipX, y: hipY, z: 0, visibility };

  const angle = (restDeg + tuckFrac * (fullDeg - restDeg)) * DEG;
  const kneeX = hipX + thighLen * Math.cos(angle);
  const kneeY = hipY - thighLen * Math.sin(angle);
  lm[25] = { x: kneeX, y: kneeY, z: 0, visibility: kneeVisibility };
  lm[26] = { x: kneeX, y: kneeY, z: 0, visibility: kneeVisibility };

  // Shin drops from the knee back down to the mat (feet planted).
  lm[27] = { x: kneeX, y: floorY, z: 0, visibility };
  lm[28] = { x: kneeX, y: floorY, z: 0, visibility };
  return lm;
}

/** Legs relaxed, knees bent, flat on the mat — the calibration pose. */
export function restSupinePose(visibility = 1): RawLandmark[] {
  return supinePose({ visibility });
}

/** CalibrationData matching `restSupinePose()`'s geometry exactly, as if
 *  calibration.ts's `_calibSuccess` had just run against it at aspect 1. */
export function fixtureCalibrationData(overrides: Partial<CalibrationData> = {}): CalibrationData {
  return calibrationDataFor(restSupinePose(), overrides);
}

/** The same, for an arbitrary rest pose — e.g. a patient who settles with
 *  much more deeply bent knees than the default fixture. */
export function calibrationDataFor(
  rest: RawLandmark[], overrides: Partial<CalibrationData> = {},
): CalibrationData {
  const shoulderMid = { x: rest[11].x, y: rest[11].y };
  const hipMid = { x: rest[23].x, y: rest[23].y };
  const kneeMid = { x: rest[25].x, y: rest[25].y };
  const ankleMid = { x: rest[27].x, y: rest[27].y };
  const torsoLen = Math.max(0.05, Math.hypot(shoulderMid.x - hipMid.x, shoulderMid.y - hipMid.y));
  const thighLen = Math.max(0.05, Math.hypot(hipMid.x - kneeMid.x, hipMid.y - kneeMid.y));
  const tuckReach = Math.max(MIN_TUCK_REACH, thighLen * TUCK_REACH_K);
  // The floor reference, computed exactly as calibration.ts's _calibSuccess
  // does at aspect 1 (see TEST_CANVAS): normal to the shoulder-to-hip line,
  // pointing up out of the mat.
  const fx = hipMid.x - shoulderMid.x;
  const fy = hipMid.y - shoulderMid.y;
  const flen = Math.hypot(fx, fy);
  let floorFwd = { x: 1, y: 0 };
  let floorUp = { x: 0, y: -1 };
  if (flen > 1e-6) {
    let nx = -fy / flen;
    let ny = fx / flen;
    if (ny > 0) { nx = -nx; ny = -ny; }
    if (Math.abs(ny) > 1e-6) { floorUp = { x: nx, y: ny }; floorFwd = { x: fx / flen, y: fy / flen }; }
  }
  const restThighOffset = { x: kneeMid.x - hipMid.x, y: kneeMid.y - hipMid.y };
  const restThighAngle = Math.atan2(
    restThighOffset.x * floorUp.x + restThighOffset.y * floorUp.y,
    restThighOffset.x * floorFwd.x + restThighOffset.y * floorFwd.y,
  );
  return {
    shoulderMid, hipMid, kneeMid, ankleMid,
    floorUp, floorFwd, restThighOffset, restThighAngle,
    torsoLen, thighLen,
    restKneeY: kneeMid.y,
    restShoulderY: shoulderMid.y,
    targetKneeY: kneeMid.y - tuckReach,
    lowerToleranceY: Math.max(0.02, thighLen * LOWER_TOL_K),
    shoulderLiftTol: Math.max(0.02, torsoLen * 0.12),
    markRadius: Math.max(0.03, thighLen * 0.5),
    timestamp: 0,
    ...overrides,
  };
}

// ── Movement profiles ───────────────────────────────────────────────────

/** A committed tuck: ramp up, brief hold at the top, ramp back down to rest,
 *  then stay at rest until the next cue. Deliberately finishes well inside
 *  even the Final Raid's tighter budget (rise <= 750ms, lower <= 500ms after
 *  reaching), so "clean" fixtures are clean because the MOVEMENT is right,
 *  never because they happened to hug a deadline. */
const RAMP_MS = 150;
const HOLD_MS = 150;
export function _tuckAndLowerFrac(relMs: number, rampMs = RAMP_MS, holdMs = HOLD_MS): number {
  if (relMs < 0) return 0;
  if (relMs < rampMs) return relMs / rampMs;
  if (relMs < rampMs + holdMs) return 1;
  if (relMs < rampMs + holdMs + rampMs) return 1 - (relMs - (rampMs + holdMs)) / rampMs;
  return 0;
}

// ── Schedule constants, imported live from activity.ts — see file header ──
export const BASE_TUCK_COUNT = GAME.BASE_TUCK_COUNT;
export const FINAL_RAID_TUCK_COUNT = GAME.FINAL_RAID_TUCK_COUNT;
export const STREAK_WINDOW = GAME.STREAK_WINDOW;
export const MAX_RAID_POINTS = GAME.MAX_RAID_POINTS;
export const PTS_BASE = GAME.PTS_BASE;
export const PTS_RAID_POINT = GAME.PTS_RAID_POINT;
export const PTS_FINAL_RAID = GAME.PTS_FINAL_RAID;
export const FINAL_RAID_START_MS = GAME.FINAL_RAID_START_MS;
export const FINAL_RAID_END_MS = GAME.FINAL_RAID_END_MS;
export const DURATION_MS = GAME.DURATION_MS;

export const mirroredBaseSchedule = _buildBaseSchedule;
export const mirroredFinalRaidSchedule = _buildFinalRaidSchedule;

/** Index of the cue that is currently open at `elapsedMs`, or -1 before the
 *  first one. */
function _cueIndexAt(schedule: { timeMs: number }[], elapsedMs: number): number {
  for (let i = schedule.length - 1; i >= 0; i--) {
    if (elapsedMs >= schedule[i].timeMs) return i;
  }
  return -1;
}

/** A clean performer across the whole round — one committed tuck per cue,
 *  base round and Final Raid alike. */
export function cleanPerformerFrame(elapsedMs: number): RawLandmark[] {
  const inFinalRaid = elapsedMs >= FINAL_RAID_START_MS;
  const schedule = inFinalRaid ? mirroredFinalRaidSchedule() : mirroredBaseSchedule();
  const idx = _cueIndexAt(schedule, elapsedMs);
  if (idx === -1) return restSupinePose();
  return supinePose({ tuckFrac: _tuckAndLowerFrac(elapsedMs - schedule[idx].timeMs) });
}

/** Deterministically clean on every base cue NOT in `missIndices`, and lies
 *  perfectly still (guaranteed fault) on every cue that IS. Returns to rest
 *  for the Final Raid so only the base layer is under test. */
export function scriptedBasePerformer(missIndices: Set<number> = new Set()) {
  const schedule = mirroredBaseSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs >= FINAL_RAID_START_MS) return restSupinePose();
    const idx = _cueIndexAt(schedule, elapsedMs);
    if (idx === -1 || missIndices.has(idx)) return restSupinePose();
    return supinePose({ tuckFrac: _tuckAndLowerFrac(elapsedMs - schedule[idx].timeMs) });
  };
}

/** Tucks on every cue but never brings the knees far enough to reach the
 *  marker. */
export function scriptedHalfRangePerformer(peakFrac = 0.3) {
  const schedule = mirroredBaseSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs >= FINAL_RAID_START_MS) return restSupinePose();
    const idx = _cueIndexAt(schedule, elapsedMs);
    if (idx === -1) return restSupinePose();
    return supinePose({ tuckFrac: peakFrac * _tuckAndLowerFrac(elapsedMs - schedule[idx].timeMs) });
  };
}

/** A slow tucker who only just makes each cue's real window — reaching the
 *  marker late in the RISE window and lowering late in the LOWER window. */
export function scriptedSlowPerformer() {
  const schedule = mirroredBaseSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs >= FINAL_RAID_START_MS) return restSupinePose();
    const idx = _cueIndexAt(schedule, elapsedMs);
    if (idx === -1) return restSupinePose();
    // 700ms to rise (window is >= 900ms), 300ms hold, 500ms to lower.
    return supinePose({ tuckFrac: _tuckAndLowerFrac(elapsedMs - schedule[idx].timeMs, 700, 300) });
  };
}

/** A genuine but slower Final Raid: clean base round, then each rapid tuck
 *  takes 300ms up and 300ms down (about 420ms from reaching the marker back to
 *  rest, against the 500ms lower window) — slower than the clean fixture,
 *  still inside every window. Slow, not wrong — must lose no rep. */
export function scriptedFinalRaidSlowPerformer() {
  const finalSchedule = mirroredFinalRaidSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs < FINAL_RAID_START_MS) return cleanPerformerFrame(elapsedMs);
    const idx = _cueIndexAt(finalSchedule, elapsedMs);
    if (idx === -1) return restSupinePose();
    return supinePose({ tuckFrac: _tuckAndLowerFrac(elapsedMs - finalSchedule[idx].timeMs, 300, 60) });
  };
}

/** COMPENSATION TRICK A — the ab crunch: head and shoulders peel off the mat
 *  while the knees never move. Must score 0. */
export function scriptedCrunchOnlyPerformer(liftY = 0.08) {
  const schedule = mirroredBaseSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs >= FINAL_RAID_START_MS) return restSupinePose();
    const idx = _cueIndexAt(schedule, elapsedMs);
    if (idx === -1) return restSupinePose();
    // Sustained, not oscillating — the most adversarial shape.
    const frac = Math.min(1, Math.max(0, (elapsedMs - schedule[idx].timeMs) / RAMP_MS));
    return supinePose({ shoulderLiftY: liftY * frac });
  };
}

/** COMPENSATION TRICK B — the hip curl with no knee travel: the whole pelvis
 *  and both thighs rise off the mat together (a bridge, or simply shuffling
 *  up the frame), leaving the thigh's angle to the floor unchanged. The knee
 *  midpoint still climbs past the marker's absolute height, so this is the
 *  trick the absolute-knee-height gate cannot tell from a real tuck. */
export function scriptedHipCurlOnlyPerformer(liftY = 0.09) {
  const schedule = mirroredBaseSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs >= FINAL_RAID_START_MS) return restSupinePose();
    const idx = _cueIndexAt(schedule, elapsedMs);
    if (idx === -1) return restSupinePose();
    return supinePose({ hipLiftY: liftY * _tuckAndLowerFrac(elapsedMs - schedule[idx].timeMs) });
  };
}

/** A real, full tuck with a small natural head lift layered on — under the
 *  shoulder-momentum tolerance. Must still score as perfect. */
export function scriptedTuckWithNaturalHeadLiftPerformer(headLiftY = 0.015) {
  const schedule = mirroredBaseSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs >= FINAL_RAID_START_MS) return restSupinePose();
    const idx = _cueIndexAt(schedule, elapsedMs);
    if (idx === -1) return restSupinePose();
    const frac = _tuckAndLowerFrac(elapsedMs - schedule[idx].timeMs);
    return supinePose({ tuckFrac: frac, shoulderLiftY: headLiftY * frac });
  };
}

/** A real tuck, but the patient rocks the upper body off the mat to help the
 *  knees up — a sustained shoulder lift well past the momentum tolerance.
 *  Must fault every rep with 'shoulder-momentum'. */
export function scriptedTuckWithShoulderRockPerformer(rockY = 0.05) {
  const schedule = mirroredBaseSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs >= FINAL_RAID_START_MS) return restSupinePose();
    const idx = _cueIndexAt(schedule, elapsedMs);
    if (idx === -1) return restSupinePose();
    const frac = _tuckAndLowerFrac(elapsedMs - schedule[idx].timeMs);
    return supinePose({ tuckFrac: frac, shoulderLiftY: rockY * frac });
  };
}

/** Knees held up over the chest for the whole round with small bounces —
 *  never a controlled return to rest. At most one rep may ever be credited. */
export function kneesHeldUpBouncingFrame(elapsedMs: number): RawLandmark[] {
  const bounce = 0.9 + 0.1 * Math.sin(elapsedMs / 60);
  return supinePose({ tuckFrac: bounce });
}

/** Legs swung up and down continuously with momentum, unrelated to the cue
 *  schedule — reported, not gated. */
export function momentumSwingFrame(elapsedMs: number): RawLandmark[] {
  return supinePose({ tuckFrac: 0.5 + 0.5 * Math.sin(elapsedMs / 110) });
}

/** Arms wrapped around the knees: the knees are occluded, everything else is
 *  still tracked. Must score 0 and must never throw. */
export function armsHuggingKneesFrame(): RawLandmark[] {
  return supinePose({ kneeVisibility: 0.1 });
}

/** Never moves at all. */
export function staticSupinePose(visibility = 1): RawLandmark[] {
  return restSupinePose(visibility);
}

// ── Activity engine harness ─────────────────────────────────────────────

export type ActivityFrameCb = (lm: RawLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) => void;

export interface ActivityHarness {
  engine: ActivityEngine;
  feed: (lm: RawLandmark[] | null) => void;
  onHUDUpdate: ReturnType<typeof vi.fn<(hud: HUDState) => void>>;
  onPoseLost: ReturnType<typeof vi.fn<(lost: boolean) => void>>;
  onComplete: ReturnType<typeof vi.fn<(data: RawGameData) => void>>;
  isLooping: () => boolean;
}

/** Drives the real, unmodified activity engine through its public callback
 *  API using synthetic frames — no camera, no MediaPipe. Pass `eventBus` to
 *  exercise the fun-layer event emits; omit it for the plain "fun OFF" case. */
export function makeActivityHarness(eventBus?: GameEventBus): ActivityHarness {
  const onHUDUpdate = vi.fn<(hud: HUDState) => void>();
  const onPoseLost = vi.fn<(lost: boolean) => void>();
  const onComplete = vi.fn<(data: RawGameData) => void>();
  let frameCb: ActivityFrameCb | null = null;
  let looping = false;

  const callbacks: ActivityCallbacks = {
    startDetectionLoop: (cb) => { frameCb = cb as unknown as ActivityFrameCb; looping = true; },
    stopDetectionLoop: () => { looping = false; },
    onHUDUpdate, onPoseLost, onComplete,
  };

  const engine = createActivityEngine(callbacks, eventBus);
  const ctx = createFakeCanvasContext();

  function feed(lm: RawLandmark[] | null): void {
    if (!looping || !frameCb) return;
    frameCb(lm, ctx, TEST_CANVAS.w, TEST_CANVAS.h);
  }

  return { engine, feed, onHUDUpdate, onPoseLost, onComplete, isLooping: () => looping };
}

/**
 * Drives a full round: `engine.startGame(cal)` then feeds `poseAt(elapsedMs)`
 * every `stepMs` until the engine's own `onComplete` has fired (or a hard cap
 * is hit, so a genuine engine bug can't hang the suite).
 */
export function driveRound(
  clock: FakeClock,
  harness: ActivityHarness,
  poseAt: (elapsedMs: number) => RawLandmark[] | null,
  stepMs = 20,
  cal: CalibrationData = fixtureCalibrationData(),
): void {
  harness.engine.startGame(cal);
  const hardCapMs = 35000;
  for (let t = 0; t <= hardCapMs; t += stepMs) {
    if (harness.onComplete.mock.calls.length > 0) return;
    clock.advance(stepMs);
    harness.feed(poseAt(t));
  }
}
