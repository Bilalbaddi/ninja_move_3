/**
 * test-helpers.ts — The Bhangra Kickback: fixtures for calibration.test.ts,
 * scoring.test.ts and activity.test.ts.
 *
 * NOT shipped game logic — imported only from this game's own test files.
 * All schedule/gate constants below are IMPORTED from activity.ts's now-
 * exported `GAME`, `_buildBaseSchedule`, `_buildBaisakhiSchedule` and
 * `_legForIndex` (export-only change, no logic touched) rather than
 * hand-copied, so there is no drift risk if those values ever change.
 */
import { vi } from 'vitest';
import { standingPose, type RawLandmark } from '@/lib/testing/pose-landmarks';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import type { FakeClock } from '@/lib/testing/fake-clock';
import {
  createActivityEngine, GAME, _buildBaseSchedule, _buildBaisakhiSchedule, _legForIndex,
  type ActivityCallbacks, type ActivityEngine,
} from './activity';
import type { CalibrationData, HUDState, RawGameData } from './types';
import type { GameEventBus } from '@/lib/fun/event-bus';

export const EXTENSION_TARGET_K = GAME.EXTENSION_TARGET_K;
export const EXTENSION_LOWER_TOL_K = GAME.EXTENSION_LOWER_TOL_K;

/** The standing rest geometry every fixture in this file is built from. */
export const TEST_HIP_X = 0.5;
export const TEST_HIP_Y = 0.55;
export const TEST_THIGH_LEN = 0.15;
/** Test canvas is always square so aspect (w/h) is exactly 1 — keeps the
 *  hand-computed knee offsets below free of an aspect-correction factor. */
export const TEST_CANVAS = { w: 100, h: 100 };

/** Period of the synthetic "clean rep" square wave the scripted performers use:
 *  100 ms up, 100 ms down. A kick has to stay past the marker for KICK_CONFIRM_MS
 *  to count (one sample above the marker is indistinguishable from a tracking
 *  spike), so the driver holds it a human-plausible ~100 ms rather than the
 *  40 ms burst (a 12.5 Hz "kick") the drivers used before the sustained-crossing
 *  fix. */
export const CLEAN_KICK_PERIOD_MS = 200;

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

// ── Schedule constants, imported live from activity.ts — see file header ──
export const BASE_KICK_COUNT = GAME.BASE_KICK_COUNT;
export const STREAK_WINDOW = GAME.STREAK_WINDOW;
export const MAX_BEATS = GAME.MAX_BEATS;
export const BAISAKHI_KICK_COUNT = GAME.BAISAKHI_KICK_COUNT;
export const PTS_BASE = GAME.PTS_BASE;
export const PTS_BEAT = GAME.PTS_BEAT;
export const PTS_BAISAKHI = GAME.PTS_BAISAKHI;
export const BAISAKHI_BEAT_START_MS = GAME.BAISAKHI_BEAT_START_MS;
export const BAISAKHI_BEAT_END_MS = GAME.BAISAKHI_BEAT_END_MS;
export const LOWER_WINDOW_MS = GAME.LOWER_WINDOW_MS;

/** The real schedule the engine itself builds — imported, not mirrored. */
export const mirroredBaseSchedule = _buildBaseSchedule;
export const mirroredBaisakhiSchedule = _buildBaisakhiSchedule;
/** The real leg-alternation rule the engine itself uses — imported, not
 *  mirrored. Index space matches activity.ts: base reps are `_legForIndex(idx)`;
 *  Baisakhi rep `idx` continues the alternation as `_legForIndex(BASE_KICK_COUNT + idx)`. */
export const legForIndex = _legForIndex;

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
    return cleanPerformerFrame(elapsedMs - schedule[idx].timeMs, CLEAN_KICK_PERIOD_MS);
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
    const rampUpMs = kickWindow * 0.8;
    const lowerMs = 720; // a quick lowering — the cue-locked trace jumps to rest at the next cue anyway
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

/**
 * A performer who, for EVERY base rep, moves only the leg the cue did NOT
 * call — using the real, imported `legForIndex` so it is always exactly
 * wrong, never accidentally right. If the engine ever credits a rep from
 * the uncalled leg's landmarks, this is how it would show up: a clean
 * count > 0 here is a genuine wrong-side credit (addition 1).
 */
export function scriptedOppositeLegPerformer() {
  const schedule = mirroredBaseSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs >= BAISAKHI_BEAT_START_MS) return restPose();
    let idx = -1;
    for (let i = schedule.length - 1; i >= 0; i--) {
      if (elapsedMs >= schedule[i].timeMs) { idx = i; break; }
    }
    if (idx === -1) return restPose();
    const calledLeg = legForIndex(idx);
    const movedLeg = calledLeg === 'LEFT' ? 'RIGHT' : 'LEFT';
    const rel = elapsedMs - schedule[idx].timeMs;
    const half = 40;
    const extended = Math.floor(rel / half) % 2 === 0;
    const back = extended ? kneeBackForExtension(EXTENSION_TARGET_K) * 1.6 : 0;
    return standingPose({
      hipX: TEST_HIP_X, hipY: TEST_HIP_Y, thighLen: TEST_THIGH_LEN,
      leftKneeBack: movedLeg === 'LEFT' ? back : 0,
      rightKneeBack: movedLeg === 'RIGHT' ? back : 0,
    });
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
 *  API using synthetic frames — no camera, no MediaPipe. Pass `eventBus` to
 *  exercise the Phase 3 event emits (e.g. to wire real fun-layer listeners
 *  in a fun-ON/OFF parity test); omit it for the plain "fun OFF" case. */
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

/**
 * G10: a realistic performer through the Baisakhi Beat — base round is the
 * clean performer; during the Beat each rep is a `totalMs` kick-and-lower
 * (half up, half down) starting at that rep's schedule time.
 */
export function scriptedRealisticSpecialMomentPerformer(totalMs = 800) {
  const schedule = mirroredBaisakhiSchedule();
  const half = totalMs / 2;
  const target = kneeBackForExtension(EXTENSION_TARGET_K) * 1.3;
  return (t: number): RawLandmark[] => {
    if (t < BAISAKHI_BEAT_START_MS) return cleanPerformerFrame(t);
    let idx = -1;
    for (let i = schedule.length - 1; i >= 0; i--) if (t >= schedule[i].timeMs) { idx = i; break; }
    if (idx === -1) return restPose();
    const rel = t - schedule[idx].timeMs;
    let back: number;
    if (rel < half) back = target * (rel / half);
    else if (rel < totalMs) back = target * (1 - (rel - half) / half);
    else back = 0;
    return standingPose({
      hipX: TEST_HIP_X, hipY: TEST_HIP_Y, thighLen: TEST_THIGH_LEN, leftKneeBack: back, rightKneeBack: back,
    });
  };
}

/** G10: a genuine performer whose whole torso tilts forward a natural small
 *  amount (well inside GAME.LEAN_ALLOWANCE_K) while kicking. */
export function scriptedSmallCompensationPerformer() {
  const tilt = GAME.LEAN_ALLOWANCE_K * 0.6 * TEST_THIGH_LEN;
  return (t: number): RawLandmark[] => cleanPerformerFrame(t).map((l) => ({ ...l, x: l.x + tilt }));
}
