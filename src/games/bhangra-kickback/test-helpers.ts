/**
 * test-helpers.ts — The Bhangra Kickback: fixtures for calibration.test.ts,
 * scoring.test.ts and activity.test.ts.
 *
 * NOT shipped game logic — imported only from this game's own test files.
 * Mirrors two constants that activity.ts keeps private in its own `GAME`
 * object (EXTENSION_TARGET_K = 0.35, EXTENSION_LOWER_TOL_K = 0.12) so tests
 * can construct realistic "just reached" / "just lowered" landmark frames.
 * If activity.ts's GAME constants change, these must be updated to match —
 * that coupling is deliberate and cheap: a mismatch fails a test loudly
 * rather than silently measuring the wrong movement.
 */
import { vi } from 'vitest';
import { standingPose, type RawLandmark } from '@/lib/testing/pose-landmarks';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import type { FakeClock } from '@/lib/testing/fake-clock';
import { createActivityEngine, type ActivityCallbacks, type ActivityEngine } from './activity';
import type { CalibrationData, HUDState, RawGameData } from './types';

/** Matches activity.ts's private GAME.EXTENSION_TARGET_K. */
export const EXTENSION_TARGET_K = 0.35;
/** Matches activity.ts's private GAME.EXTENSION_LOWER_TOL_K. */
export const EXTENSION_LOWER_TOL_K = 0.12;

/** The standing rest geometry every fixture in this file is built from. */
export const TEST_HIP_X = 0.5;
export const TEST_HIP_Y = 0.55;
export const TEST_THIGH_LEN = 0.15;
/** Test canvas is always square so aspect (w/h) is exactly 1 — keeps the
 *  hand-computed knee offsets below free of an aspect-correction factor. */
export const TEST_CANVAS = { w: 100, h: 100 };

/** CalibrationData matching `restPose()`'s geometry exactly, as if
 *  calibration.ts's `_calibSuccess` had just run against it. */
export function fixtureCalibrationData(overrides: Partial<CalibrationData> = {}): CalibrationData {
  return {
    hipMid: { x: TEST_HIP_X, y: TEST_HIP_Y },
    hipWidth: 0.02,
    thighLen: TEST_THIGH_LEN,
    facingSign: 1,
    leftKneeRestOffsetY: TEST_THIGH_LEN,
    rightKneeRestOffsetY: TEST_THIGH_LEN,
    markRadius: TEST_THIGH_LEN * 0.5,
    bellyNeutral: { x: TEST_HIP_X, y: TEST_HIP_Y },
    timestamp: 0,
    ...overrides,
  };
}

/** Standing, both legs at rest (knee directly under hip) — a neutral frame
 *  that satisfies neither KICK nor LOWER-outside-tolerance particularly,
 *  since rest itself is within the LOWER tolerance band. */
export function restPose(visibility = 1): RawLandmark[] {
  return standingPose({
    hipX: TEST_HIP_X, hipY: TEST_HIP_Y, thighLen: TEST_THIGH_LEN, visibility,
  });
}

/** How far back (in x) a knee must sit from its hip, at this fixture's
 *  thighLen, to read as extension `k` (aspect = 1). */
export function kneeBackForExtension(k: number): number {
  return k * TEST_THIGH_LEN;
}

/** Both legs kicked fully back — comfortably past EXTENSION_TARGET_K so the
 *  KICK phase reads "reached" regardless of which leg a rep has called. */
export function bothLegsExtendedPose(visibility = 1): RawLandmark[] {
  const back = kneeBackForExtension(EXTENSION_TARGET_K) * 1.6; // comfortably past target
  return standingPose({
    hipX: TEST_HIP_X, hipY: TEST_HIP_Y, thighLen: TEST_THIGH_LEN, visibility,
    leftKneeBack: back, rightKneeBack: back,
  });
}

/** Both legs lowered back to rest — comfortably within EXTENSION_LOWER_TOL_K. */
export function bothLegsLoweredPose(visibility = 1): RawLandmark[] {
  return restPose(visibility);
}

/**
 * A "clean performer": a fast, deterministic square-wave oscillation of
 * BOTH legs between fully-extended and fully-lowered every `periodMs`. Both
 * legs move identically because the engine only ever reads whichever leg a
 * given rep calls (see activity.ts's RuntimeRoles/_legLandmarks) — a real
 * patient only moves the called leg, but for exercising the scheduler this
 * is an equivalent and much simpler synthetic source: whichever leg gets
 * called, its landmarks pass through "reached" and "lowered" well inside
 * every window the game schedules (min ~500ms Baisakhi lower window, well
 * over 2x this wave's half-period).
 */
export function cleanPerformerFrame(elapsedMs: number, periodMs = 200, visibility = 1): RawLandmark[] {
  const half = periodMs / 2;
  const extended = Math.floor(elapsedMs / half) % 2 === 0;
  const back = extended ? kneeBackForExtension(EXTENSION_TARGET_K) * 1.6 : 0;
  return standingPose({
    hipX: TEST_HIP_X, hipY: TEST_HIP_Y, thighLen: TEST_THIGH_LEN, visibility,
    leftKneeBack: back, rightKneeBack: back,
  });
}

/** A performer who never moves either leg — hip and knee stay stacked. */
export function staticPose(visibility = 1): RawLandmark[] {
  return restPose(visibility);
}

/**
 * A performer who translates the whole hip FORWARD (+x, per facingSign's
 * convention — see ui.ts's ghost overlay: front is +x, a real kickback's
 * knee travels toward -x) while the knee stays planted, instead of driving
 * the knee backward. Because `_extension = (hip.x - knee.x) * aspect *
 * facingSign / thighLen` is purely hip-relative, hip-forward-with-planted-
 * knee produces the exact same POSITIVE reading as knee-backward-with-
 * planted-hip — a real kickback. This is Phase 0's flagged compensation-gap
 * finding: the gate cannot tell "leg kicked back" from "hip pushed forward".
 */
export function torsoLeanPose(leanForward: number, visibility = 1): RawLandmark[] {
  return standingPose({
    hipX: TEST_HIP_X + leanForward, hipY: TEST_HIP_Y, thighLen: TEST_THIGH_LEN, visibility,
    // Knee (and ankle, via standingPose) stay at the ORIGINAL x — only the
    // hip translates. leftKneeBack/rightKneeBack are relative to the new
    // (shifted) hip x, so add the lean back to cancel the shift out.
    leftKneeBack: leanForward, rightKneeBack: leanForward,
  });
}

// ── Mirrored schedule constants ─────────────────────────────────────────
// Pure copies of activity.ts's private GAME constants and its
// _buildBaseSchedule()/_buildBaisakhiSchedule() formulas — needed to script
// a performer that is clean/miss on SPECIFIC rep indices (S3/S4). Mirrored,
// not imported, because activity.ts does not export them (by design — see
// Phase 0 audit). If activity.ts's schedule constants ever change, this
// file must be updated to match, and a mismatch will fail S1's ceiling
// test loudly rather than silently mis-measuring.
export const BASE_KICK_COUNT = 10;
export const STREAK_WINDOW = 5;
export const MAX_BEATS = 4;
export const BAISAKHI_KICK_COUNT = 5;
export const PTS_BASE = 12;
export const PTS_BEAT = 5;
export const PTS_BAISAKHI = 8;
export const BAISAKHI_BEAT_START_MS = 20000;
export const BAISAKHI_BEAT_END_MS = 28000;
export const KICK_WINDOW_FIRST = 2200;
export const LOWER_WINDOW_MS = 900;
export const BAISAKHI_KICK_WINDOW_FIRST = 1000;
export const BAISAKHI_KICK_WINDOW_LAST = 750;
export const BAISAKHI_LOWER_WINDOW_MS = 500;

export interface MirroredKick { timeMs: number; windowMs: number; }

/** Mirrors activity.ts's private `_buildBaseSchedule()`. */
export function mirroredBaseSchedule(): MirroredKick[] {
  const n = BASE_KICK_COUNT;
  const start = 500;
  const end = BAISAKHI_BEAT_START_MS - 1500;
  const kickWindow = Math.min(
    KICK_WINDOW_FIRST,
    Math.max(900, Math.floor((end - start) / Math.max(1, n - 1)) - LOWER_WINDOW_MS),
  );
  const repCost = kickWindow + LOWER_WINDOW_MS;
  const spacing = Math.max(repCost, Math.floor((end - start) / Math.max(1, n - 1)));
  const out: MirroredKick[] = [];
  for (let i = 0; i < n; i++) out.push({ timeMs: start + i * spacing, windowMs: kickWindow });
  return out;
}

/** Mirrors activity.ts's private `_buildBaisakhiSchedule()`. */
export function mirroredBaisakhiSchedule(): MirroredKick[] {
  const n = BAISAKHI_KICK_COUNT;
  const span = BAISAKHI_BEAT_END_MS - BAISAKHI_BEAT_START_MS;
  const out: MirroredKick[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = BAISAKHI_BEAT_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(
      BAISAKHI_KICK_WINDOW_FIRST + (BAISAKHI_KICK_WINDOW_LAST - BAISAKHI_KICK_WINDOW_FIRST) * frac,
    );
    out.push({ timeMs: t, windowMs });
  }
  return out;
}

/**
 * A performer for the BASE round only (returns rest for elapsedMs past the
 * Baisakhi Beat start) that is deterministically clean on every rep index
 * NOT in `missIndices`, and holds still (guaranteed fault) on every rep
 * index that IS in `missIndices` — by scripting against the mirrored
 * schedule above rather than against real time, so it stays correct even
 * if the round's pacing constants change.
 */
export function scriptedBasePerformer(missIndices: Set<number> = new Set()) {
  const schedule = mirroredBaseSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs >= BAISAKHI_BEAT_START_MS) return restPose();
    let idx = -1;
    for (let i = schedule.length - 1; i >= 0; i--) {
      if (elapsedMs >= schedule[i].timeMs) { idx = i; break; }
    }
    if (idx === -1) return restPose();
    if (missIndices.has(idx)) return restPose();
    return cleanPerformerFrame(elapsedMs - schedule[idx].timeMs, 80);
  };
}

/** Never reaches EXTENSION_TARGET_K — a constant half-range kickback that
 *  should fault every base rep via the KICK-phase timeout. */
export function halfRangePose(visibility = 1): RawLandmark[] {
  const back = kneeBackForExtension(EXTENSION_TARGET_K) * 0.5;
  return standingPose({
    hipX: TEST_HIP_X, hipY: TEST_HIP_Y, thighLen: TEST_THIGH_LEN, visibility,
    leftKneeBack: back, rightKneeBack: back,
  });
}

/**
 * A performer who reaches target only near the very end of each rep's own
 * KICK window, then lowers only just inside the LOWER window — schedule-
 * aware (via the mirrored schedule) so "just barely makes it" is tested
 * against the REAL per-rep budget rather than a guessed absolute time.
 */
export function scriptedSlowKickerPerformer() {
  const schedule = mirroredBaseSchedule();
  const target = kneeBackForExtension(EXTENSION_TARGET_K) * 1.3;
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs >= BAISAKHI_BEAT_START_MS) return restPose();
    let idx = -1;
    for (let i = schedule.length - 1; i >= 0; i--) {
      if (elapsedMs >= schedule[i].timeMs) { idx = i; break; }
    }
    if (idx === -1) return restPose();
    const rel = elapsedMs - schedule[idx].timeMs;
    const kickWindow = schedule[idx].windowMs;
    const rampUpMs = kickWindow * 0.9;
    const lowerMs = LOWER_WINDOW_MS * 0.8;
    let back: number;
    if (rel < rampUpMs) back = target * (rel / rampUpMs);
    else if (rel < rampUpMs + lowerMs) back = target * (1 - (rel - rampUpMs) / lowerMs);
    else back = 0;
    return standingPose({
      hipX: TEST_HIP_X, hipY: TEST_HIP_Y, thighLen: TEST_THIGH_LEN, leftKneeBack: back, rightKneeBack: back,
    });
  };
}

/**
 * A performer who only ever translates the hip forward (see torsoLeanPose)
 * instead of driving the knee back — schedule-aware so it reliably lands
 * within every rep's real window, to CONFIRM (not just gesture at) the
 * Phase 0 compensation-gap finding: does this read as clean kickbacks?
 */
export function scriptedTorsoLeanPerformer() {
  const schedule = mirroredBaseSchedule();
  const lean = kneeBackForExtension(EXTENSION_TARGET_K) * 1.6;
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs >= BAISAKHI_BEAT_START_MS) return restPose();
    let idx = -1;
    for (let i = schedule.length - 1; i >= 0; i--) {
      if (elapsedMs >= schedule[i].timeMs) { idx = i; break; }
    }
    if (idx === -1) return restPose();
    const rel = elapsedMs - schedule[idx].timeMs;
    const half = 40;
    const extended = Math.floor(rel / half) % 2 === 0;
    return torsoLeanPose(extended ? lean : 0);
  };
}

/** A sideways leg lift: knee moves in +y away from the hip vertically less
 *  (lifts) but stays at the SAME x as the hip — no hip-relative x offset at
 *  all, so `_extension` should read ~0 throughout. */
export function sidewaysLiftPose(liftFrac: number, visibility = 1): RawLandmark[] {
  const lm = standingPose({
    hipX: TEST_HIP_X, hipY: TEST_HIP_Y, thighLen: TEST_THIGH_LEN, visibility,
  });
  const kneeY = TEST_HIP_Y + TEST_THIGH_LEN * (1 - liftFrac);
  lm[25] = { ...lm[25], y: kneeY };
  lm[26] = { ...lm[26], y: kneeY };
  return lm;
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
 *  API using synthetic frames — no camera, no MediaPipe. */
export function makeActivityHarness(): ActivityHarness {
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

  const engine = createActivityEngine(callbacks);
  const ctx = createFakeCanvasContext();

  function feed(lm: RawLandmark[] | null): void {
    if (!looping || !frameCb) return;
    frameCb(lm, ctx, TEST_CANVAS.w, TEST_CANVAS.h);
  }

  return { engine, feed, onHUDUpdate, onPoseLost, onComplete, isLooping: () => looping };
}

/**
 * Drives a full round: `engine.startGame(cal)` then feeds `poseAt(elapsedMs)`
 * every `stepMs` until the engine's own `onComplete` has fired (or a hard
 * cap is hit, so a genuine engine bug can't hang the test suite).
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
