/**
 * test-helpers.ts — The Bihu Boat Race: fixtures for calibration.test.ts,
 * scoring.test.ts, activity.test.ts, robustness.test.ts and
 * fun-parity.test.ts.
 *
 * NOT shipped game logic — imported only from this game's own test files.
 * Schedule/gate constants are IMPORTED from activity.ts's exported `GAME`
 * and `_buildSchedule` (export-only change, no logic touched) rather than
 * hand-copied, so there is no drift risk if those values ever change.
 *
 * This game lies PRONE and side-on, tracking only shoulders/elbows/wrists
 * (no hips — see activity.ts's file header), so the shared `standingPose`
 * and kabaddi/zanskar `supinePose` builders don't apply; the prone arm-only
 * builder lives here, game-local.
 */
import { vi } from 'vitest';
import { blankFrame, type RawLandmark } from '@/lib/testing/pose-landmarks';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import type { FakeClock } from '@/lib/testing/fake-clock';
import {
  createActivityEngine, GAME, REACHABLE_REEDS, _buildSchedule,
  type ActivityCallbacks, type ActivityEngine,
} from './activity';
import type { CalibrationData, HUDState, RawGameData } from './types';
import type { GameEventBus } from '@/lib/fun/event-bus';

// ── Rest geometry every fixture is built from ───────────────────────────
export const TEST_CANVAS = { w: 100, h: 100 }; // aspect 1 — every angle below
// is directly comparable to the engine's own thresholds without an
// aspect-correction term (this game's detection uses x,y directly, no aspect
// scaling, so this only matters for keeping fixtures easy to reason about).
export const TEST_SHOULDER = { x: 0.62, y: 0.50 };
/** Shoulder-to-elbow offset at rest — fixed; only the ELBOW angle (rest ->
 *  reach) is varied by the profiles below, exactly as activity.ts's own
 *  `_classifyPosition` reads it. */
export const TEST_ELBOW_OFFSET = { x: -0.05, y: 0.11 };
export const TEST_FOREARM_LEN = 0.12;
/** Resting elbow angle — bent in close to the body (the ready position).
 *  Comfortably inside calibration's ELBOW_BENT_MAX(110) and activity's
 *  PULL_ANGLE_MAX(100). */
export const TEST_REST_ANGLE_DEG = 70;
/** Peak elbow angle at a full, committed reach — comfortably past
 *  activity's REACH_ANGLE_MIN(150) and calibration's straight-arm reads. */
export const TEST_PEAK_ANGLE_DEG = 170;

const DEG = Math.PI / 180;

export interface ArmPoseOptions {
  shoulder?: { x: number; y: number };
  elbowOffset?: { x: number; y: number };
  forearmLen?: number;
  /** Elbow angle in degrees for BOTH arms (overridden per-arm below). */
  elbowAngleDeg?: number;
  leftElbowAngleDeg?: number;
  rightElbowAngleDeg?: number;
  /** Whole arm (shoulder+elbow+wrist) translated by this much (image-y) —
   *  a chest lift / back arch with the arm held rigid relative to the trunk.
   *  Since the elbow angle is a RELATIVE angle between two segments meeting
   *  at the elbow, a rigid translation changes NOTHING about it — which is
   *  exactly the point of this fixture (see COMPENSATION TRICK below). */
  chestLiftY?: number;
  visibility?: number;
  /** Visibility stamped on the right arm's three joints only — for the
   *  "one arm only" / occlusion cases. Defaults to `visibility`. */
  rightVisibility?: number;
  leftVisibility?: number;
}

/** A single arm's shoulder/elbow/wrist, at a given elbow angle. The elbow
 *  angle is exactly what activity.ts's `_angleDeg(shoulder, elbow, wrist)`
 *  will read back, by construction (rotating the elbow->shoulder direction
 *  by `angleDeg` to get the elbow->wrist direction). */
function _armAt(
  shoulder: { x: number; y: number }, elbowOffset: { x: number; y: number },
  angleDeg: number, forearmLen: number,
) {
  const elbow = { x: shoulder.x + elbowOffset.x, y: shoulder.y + elbowOffset.y };
  const v1 = { x: shoulder.x - elbow.x, y: shoulder.y - elbow.y };
  const len1 = Math.max(1e-6, Math.hypot(v1.x, v1.y));
  const u1 = { x: v1.x / len1, y: v1.y / len1 };
  const theta = angleDeg * DEG;
  const cos = Math.cos(theta), sin = Math.sin(theta);
  const u2 = { x: u1.x * cos - u1.y * sin, y: u1.x * sin + u1.y * cos };
  const wrist = { x: elbow.x + u2.x * forearmLen, y: elbow.y + u2.y * forearmLen };
  return { shoulder, elbow, wrist };
}

/** A prone, side-on pose with shoulders/elbows/wrists populated (indices
 *  11,12,13,14,15,16). Side-on, the left/right pairs coincide in image
 *  space by default, exactly what the real camera sees. */
export function pronePose(opts: ArmPoseOptions = {}): RawLandmark[] {
  const {
    shoulder = TEST_SHOULDER, elbowOffset = TEST_ELBOW_OFFSET, forearmLen = TEST_FOREARM_LEN,
    elbowAngleDeg = TEST_REST_ANGLE_DEG, chestLiftY = 0, visibility = 1,
  } = opts;
  const leftAngle = opts.leftElbowAngleDeg ?? elbowAngleDeg;
  const rightAngle = opts.rightElbowAngleDeg ?? elbowAngleDeg;
  const leftVis = opts.leftVisibility ?? visibility;
  const rightVis = opts.rightVisibility ?? visibility;

  const lm = blankFrame();
  const s = { x: shoulder.x, y: shoulder.y - chestLiftY };

  const left = _armAt(s, elbowOffset, leftAngle, forearmLen);
  const right = _armAt(s, elbowOffset, rightAngle, forearmLen);

  lm[11] = { x: left.shoulder.x, y: left.shoulder.y, z: 0, visibility: leftVis };
  lm[12] = { x: right.shoulder.x, y: right.shoulder.y, z: 0, visibility: rightVis };
  lm[13] = { x: left.elbow.x, y: left.elbow.y, z: 0, visibility: leftVis };
  lm[14] = { x: right.elbow.x, y: right.elbow.y, z: 0, visibility: rightVis };
  lm[15] = { x: left.wrist.x, y: left.wrist.y, z: 0, visibility: leftVis };
  lm[16] = { x: right.wrist.x, y: right.wrist.y, z: 0, visibility: rightVis };
  return lm;
}

/** Elbows bent in close, resting — the calibration pose. */
export function restPronePose(visibility = 1): RawLandmark[] {
  return pronePose({ visibility });
}

/** CalibrationData matching `restPronePose()`'s geometry exactly, as if
 *  calibration.ts's `_calibSuccess` had just run against it. */
export function fixtureCalibrationData(overrides: Partial<CalibrationData> = {}): CalibrationData {
  return { shoulderWidth: 0, timestamp: 0, ...overrides };
}

// ── Movement profiles ───────────────────────────────────────────────────

/** A committed stroke: ramp out to full reach, brief hold, ramp back to the
 *  resting pull position, then stay at rest until the next cue. The cycle
 *  (2*rampMs + holdMs) deliberately finishes well inside even the Final
 *  Stretch's tightest window (floor 500ms), so "clean" fixtures are clean
 *  because the MOVEMENT is right, never because they happened to hug a
 *  deadline. HOLD_MS is comfortably longer than activity.ts's own
 *  GAME.CONFIRM_MS(60) sustained-crossing requirement — a genuine performer
 *  needs real headroom over that confirm window, not exactly enough to
 *  clear it on a noise-free frame. */
const RAMP_MS = 120;
const HOLD_MS = 150;
export function _strokeFrac(relMs: number, rampMs = RAMP_MS, holdMs = HOLD_MS): number {
  if (relMs < 0) return 0;
  if (relMs < rampMs) return relMs / rampMs;
  if (relMs < rampMs + holdMs) return 1;
  if (relMs < rampMs + holdMs + rampMs) return 1 - (relMs - (rampMs + holdMs)) / rampMs;
  return 0;
}

function _angleAtFrac(frac: number, restDeg = TEST_REST_ANGLE_DEG, peakDeg = TEST_PEAK_ANGLE_DEG): number {
  return restDeg + Math.max(0, Math.min(1, frac)) * (peakDeg - restDeg);
}

// ── Schedule constants, imported live from activity.ts — see file header ──
export const BASE_STROKES = GAME.BASE_STROKES;
export const FINAL_STRETCH_STROKES = GAME.FINAL_STRETCH_STROKES;
export const STREAK_TARGET = GAME.STREAK_TARGET;
export const MAX_REEDS = GAME.MAX_REEDS;
export const PTS_STROKE = GAME.PTS_STROKE;
export const PTS_REED = GAME.PTS_REED;
export const PTS_FINAL = GAME.PTS_FINAL;
export const FINAL_STRETCH_START_MS = GAME.FINAL_STRETCH_START_MS;
export const FINAL_STRETCH_END_MS = GAME.FINAL_STRETCH_END_MS;
export const DURATION_MS = GAME.DURATION_MS;
export { REACHABLE_REEDS };

export const mirroredSchedule = _buildSchedule;

/** Index of the cue that is currently open at `elapsedMs`, or -1 before the
 *  first one. */
function _cueIndexAt(schedule: { timeMs: number }[], elapsedMs: number): number {
  for (let i = schedule.length - 1; i >= 0; i--) {
    if (elapsedMs >= schedule[i].timeMs) return i;
  }
  return -1;
}

/** A clean performer across the whole round — one committed stroke per cue,
 *  base and Final Stretch alike, at the full designed amplitude. */
export function cleanPerformerFrame(elapsedMs: number): RawLandmark[] {
  const schedule = mirroredSchedule();
  const idx = _cueIndexAt(schedule, elapsedMs);
  if (idx === -1) return restPronePose();
  const frac = _strokeFrac(elapsedMs - schedule[idx].timeMs);
  return pronePose({ elbowAngleDeg: _angleAtFrac(frac) });
}

/** A performer whose stroke only ever covers `peakFrac` of the full
 *  reach->pull amplitude — e.g. 0.75 stops short of activity's
 *  REACH_ANGLE_MIN, so the reach phase never completes. */
export function scriptedPartialReachPerformer(peakFrac: number) {
  const schedule = mirroredSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    const idx = _cueIndexAt(schedule, elapsedMs);
    if (idx === -1) return restPronePose();
    const frac = _strokeFrac(elapsedMs - schedule[idx].timeMs) * peakFrac;
    return pronePose({ elbowAngleDeg: _angleAtFrac(frac) });
  };
}

/** Deterministically clean on every base cue NOT in `missIndices`, and lies
 *  perfectly still (guaranteed fault) on every cue that IS. Returns to rest
 *  for the Final Stretch so only the base layer is under test. */
export function scriptedBasePerformer(missIndices: Set<number> = new Set()) {
  const schedule = mirroredSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs >= FINAL_STRETCH_START_MS) return restPronePose();
    const idx = _cueIndexAt(schedule, elapsedMs);
    if (idx === -1 || missIndices.has(idx)) return restPronePose();
    const frac = _strokeFrac(elapsedMs - schedule[idx].timeMs);
    return pronePose({ elbowAngleDeg: _angleAtFrac(frac) });
  };
}

/** Reaches out on every cue but never pulls back — elbows stay straight. */
export function scriptedReachOnlyPerformer() {
  const schedule = mirroredSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    const idx = _cueIndexAt(schedule, elapsedMs);
    if (idx === -1) return restPronePose();
    const relMs = elapsedMs - schedule[idx].timeMs;
    const frac = relMs < RAMP_MS ? relMs / RAMP_MS : 1;
    return pronePose({ elbowAngleDeg: _angleAtFrac(frac) });
  };
}

/** Never reaches out — the elbows only ever bend FURTHER than the resting
 *  pull position (an exaggerated pull with no reach beforehand), so the
 *  averaged angle never comes anywhere near REACH_ANGLE_MIN. The reach
 *  phase can never complete, no matter how the round's cue boundaries and
 *  this performer's own sampling happen to line up. */
export function scriptedPullOnlyPerformer() {
  const schedule = mirroredSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    const idx = _cueIndexAt(schedule, elapsedMs);
    if (idx === -1) return restPronePose();
    const frac = _strokeFrac(elapsedMs - schedule[idx].timeMs);
    const angle = TEST_REST_ANGLE_DEG - frac * 40; // dips to 30deg, never near 150
    return pronePose({ elbowAngleDeg: Math.max(10, angle) });
  };
}

/** Only one arm ever performs the stroke; the other stays bent in at rest
 *  the whole round — the averaged angle never crosses either threshold. */
export function scriptedOneArmOnlyPerformer() {
  const schedule = mirroredSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    const idx = _cueIndexAt(schedule, elapsedMs);
    if (idx === -1) return restPronePose();
    const frac = _strokeFrac(elapsedMs - schedule[idx].timeMs);
    return pronePose({
      leftElbowAngleDeg: _angleAtFrac(frac),
      rightElbowAngleDeg: TEST_REST_ANGLE_DEG,
    });
  };
}

/** COMPENSATION TRICK — the chest lift: the whole arm (shoulder, elbow and
 *  wrist rigidly together) lifts off the mat while the elbow never actually
 *  bends or straightens. Must score 0 — a rigid translation changes nothing
 *  about the shoulder-elbow-wrist angle activity.ts reads. */
export function scriptedChestLiftOnlyPerformer(liftY = 0.06) {
  const schedule = mirroredSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    const idx = _cueIndexAt(schedule, elapsedMs);
    if (idx === -1) return restPronePose();
    const frac = Math.min(1, Math.max(0, (elapsedMs - schedule[idx].timeMs) / RAMP_MS));
    return pronePose({ elbowAngleDeg: TEST_REST_ANGLE_DEG, chestLiftY: liftY * frac });
  };
}

/** A real, full stroke with a small natural chest lift layered on. Since the
 *  lift translates shoulder+elbow+wrist together, it changes nothing about
 *  the elbow angle — must still score as perfect. */
export function scriptedStrokeWithNaturalChestLiftPerformer(liftY = 0.02) {
  const schedule = mirroredSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    const idx = _cueIndexAt(schedule, elapsedMs);
    if (idx === -1) return restPronePose();
    const frac = _strokeFrac(elapsedMs - schedule[idx].timeMs);
    return pronePose({ elbowAngleDeg: _angleAtFrac(frac), chestLiftY: liftY * frac });
  };
}

/** A steady stroke that only ever covers 90% of the full designed
 *  reach->pull amplitude (peak angle 160deg, comfortably past
 *  REACH_ANGLE_MIN=150) — must keep scoring every stroke. */
export function scriptedNinetyPercentReachPerformer() {
  return scriptedPartialReachPerformer(0.9);
}

/** Mirrors activity.ts's own `_activateStroke` window-sizing formula so test
 *  fixtures can target "inside the late margin" without hand-guessing a
 *  window size per cue index. Test-only duplication of two clamp constants
 *  (700/2200 base, 500/1100 Final Stretch) — never read by the engine. */
function _windowMsFor(idx: number, schedule: { timeMs: number; isFinalStretch: boolean }[]): number {
  const c = schedule[idx];
  const next = schedule[idx + 1];
  const gap = next ? next.timeMs - c.timeMs : (c.isFinalStretch ? GAME.FINAL_STRETCH_INTERVAL_MS : 1400);
  const floor = c.isFinalStretch ? 500 : 700;
  const cap = c.isFinalStretch ? 1100 : 2200;
  return Math.max(floor, Math.min(cap, gap - 60));
}

/** Off-rhythm: reaches and pulls correctly, but always finishes deep inside
 *  the cue's own late margin (systematically late, never a flat-out miss). */
export function scriptedOffRhythmPerformer() {
  const schedule = mirroredSchedule();
  const strokeCycleMs = RAMP_MS * 2 + HOLD_MS;
  return (elapsedMs: number): RawLandmark[] => {
    const idx = _cueIndexAt(schedule, elapsedMs);
    if (idx === -1) return restPronePose();
    const windowMs = _windowMsFor(idx, schedule);
    // Aim the pull's completion at 90% of the window — deep inside the late
    // margin (last 25%) but never past the deadline itself.
    const delay = Math.max(0, windowMs * 0.9 - strokeCycleMs);
    const relMs = elapsedMs - schedule[idx].timeMs;
    const frac = _strokeFrac(relMs - delay);
    return pronePose({ elbowAngleDeg: _angleAtFrac(frac) });
  };
}

/** Elbows flare out sideways rather than pulling straight back — in this
 *  2D, angle-only detector this reads IDENTICALLY to a genuine pull (see
 *  the open item in the final report: elbow angle alone cannot distinguish
 *  a controlled pull-to-hip from an elbows-flared bend without adding hip
 *  tracking). Kept as its own named profile so the robustness matrix
 *  documents the finding rather than hiding it inside "perfect". */
export function scriptedElbowsFlarePerformer() {
  return cleanPerformerFrame;
}

/** A genuine SLOW performer: full-amplitude strokes with a ~40% slower ramp
 *  (ramp 170ms / hold 100ms; pull completes ~410ms after the cue vs ~300ms
 *  for the clean performer). Still lands inside every window's non-late part.
 *  OPEN ITEM (frozen cue timeline, not changed): the LAST base cue sits only
 *  625ms before the Final Stretch, so its window is 700ms with the late
 *  margin starting at 525ms; a performer needing ~590ms per stroke (ramp
 *  220ms) is credited 'late' on that one cue (measured 14/15). */
export function scriptedSlowPerformer() {
  const schedule = mirroredSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    const idx = _cueIndexAt(schedule, elapsedMs);
    if (idx === -1) return restPronePose();
    const frac = _strokeFrac(elapsedMs - schedule[idx].timeMs, 170, 100);
    return pronePose({ elbowAngleDeg: _angleAtFrac(frac) });
  };
}

/** A genuine SPECIAL-MOMENT performer: rests through the base strokes, then
 *  performs every Final Stretch stroke cleanly at full amplitude. */
export function scriptedFinalStretchOnlyPerformer() {
  const schedule = mirroredSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    const idx = _cueIndexAt(schedule, elapsedMs);
    if (idx === -1 || !schedule[idx].isFinalStretch) return restPronePose();
    const frac = _strokeFrac(elapsedMs - schedule[idx].timeMs);
    return pronePose({ elbowAngleDeg: _angleAtFrac(frac) });
  };
}

/** Never moves at all. */
export function staticPronePose(visibility = 1): RawLandmark[] {
  return restPronePose(visibility);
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
