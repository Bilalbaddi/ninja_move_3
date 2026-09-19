/**
 * test-helpers.ts — The Zanskar Ice Crossing: fixtures for calibration.test.ts,
 * scoring.test.ts, activity.test.ts and robustness.test.ts.
 *
 * NOT shipped game logic — imported only from this game's own test files.
 * Schedule/gate constants are IMPORTED from activity.ts's exported `GAME`,
 * `_buildBaseSchedule`, `_buildFrozenSchedule` and `_sideForIndex` (export-
 * only change, no logic touched) rather than hand-copied, so there is no
 * drift risk if those values ever change.
 *
 * This game has no shared "standingPose" equivalent in @/lib/testing (every
 * other side-on game in this repo stands; this one lies supine in a bridge),
 * so the lying-bridge builder lives here, game-local, same as bhangra's own
 * fixtures live in ITS test-helpers.ts rather than in the shared harness.
 */
import { vi } from 'vitest';
import { blankFrame, type RawLandmark } from '@/lib/testing/pose-landmarks';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import type { FakeClock } from '@/lib/testing/fake-clock';
import {
  createActivityEngine, GAME, REACHABLE_FROZEN_MARCHES, _buildBaseSchedule, _buildFrozenSchedule, _sideForIndex,
  type ActivityCallbacks, type ActivityEngine,
} from './activity';
import type { CalibrationData, HUDState, RawGameData } from './types';
import type { GameEventBus } from '@/lib/fun/event-bus';

export const MARCH_ANGLE_THRESHOLD_RAD = GAME.MARCH_ANGLE_THRESHOLD_RAD;

/** The supine-bridge rest geometry every fixture in this file is built from.
 *  y grows downward: the mat (shoulders/feet) sits at a LARGER y than the
 *  lifted hips. Both thighs point "down and forward" from hip to knee at
 *  rest — the same direction for both legs — so `_marchOpenAngle` reads ~0
 *  until one leg genuinely marches. */
export const TEST_HIP_X = 0.5;
export const TEST_HIP_Y = 0.45;   // bridge height (raised)
export const TEST_GROUND_Y = 0.65; // shoulders/ankles rest here
export const TEST_THIGH_LEN = 0.15;
export const TEST_HIP_HALF_WIDTH = 0.02;
export const TEST_REST_ANGLE_RAD = 1.15; // ~66deg from +x axis, thigh pointing down-forward
export const TEST_CANVAS = { w: 100, h: 100 };

export interface BridgePoseOptions {
  hipX?: number;
  hipY?: number;
  thighLen?: number;
  visibility?: number;
  /** 0 = resting thigh angle, 1 = fully marched (rotated toward vertical),
   *  per leg. Values are added to the rest angle's rotation, not absolute. */
  leftLiftFrac?: number;
  rightLiftFrac?: number;
  /** Extra rotation applied identically to BOTH legs (pelvis rock/whole-
   *  body-raise style compensation) — never changes the angle DIFFERENCE
   *  between legs, only their shared absolute angle. */
  bothLegsLiftFrac?: number;
}

/** A supine, side-on, hips-bridged pose with shoulders/hips/knees/ankles
 *  populated (indices 11,12,23,24,25,26,27,28). */
export function bridgePose(opts: BridgePoseOptions = {}): RawLandmark[] {
  const {
    hipX = TEST_HIP_X, hipY = TEST_HIP_Y, thighLen = TEST_THIGH_LEN, visibility = 1,
    leftLiftFrac = 0, rightLiftFrac = 0, bothLegsLiftFrac = 0,
  } = opts;

  const lm = blankFrame();
  const shoulderX = hipX - thighLen * 1.3;
  lm[11] = { x: shoulderX, y: TEST_GROUND_Y, z: 0, visibility }; // left shoulder
  lm[12] = { x: shoulderX, y: TEST_GROUND_Y, z: 0, visibility }; // right shoulder
  lm[23] = { x: hipX - TEST_HIP_HALF_WIDTH, y: hipY, z: 0, visibility }; // left hip
  lm[24] = { x: hipX + TEST_HIP_HALF_WIDTH, y: hipY, z: 0, visibility }; // right hip

  // MAX_LIFT_ROTATION_RAD: comfortably more than one full threshold's worth
  // of rotation, so a "fully lifted" (liftFrac=1) leg clears the gate with margin.
  const MAX_LIFT_ROTATION_RAD = MARCH_ANGLE_THRESHOLD_RAD * 1.8;

  function kneeFor(hip: { x: number; y: number }, liftFrac: number, shared: number) {
    const angle = TEST_REST_ANGLE_RAD - (liftFrac + shared) * MAX_LIFT_ROTATION_RAD;
    return { x: hip.x + thighLen * Math.cos(angle), y: hip.y + thighLen * Math.sin(angle) };
  }

  const lHip = lm[23], rHip = lm[24];
  const lKnee = kneeFor(lHip, leftLiftFrac, bothLegsLiftFrac);
  const rKnee = kneeFor(rHip, rightLiftFrac, bothLegsLiftFrac);
  lm[25] = { x: lKnee.x, y: lKnee.y, z: 0, visibility }; // left knee
  lm[26] = { x: rKnee.x, y: rKnee.y, z: 0, visibility }; // right knee
  lm[27] = { x: lKnee.x, y: TEST_GROUND_Y, z: 0, visibility }; // left ankle (planted)
  lm[28] = { x: rKnee.x, y: TEST_GROUND_Y, z: 0, visibility }; // right ankle (planted)
  return lm;
}

/** Both legs at rest, feet planted, hips at the calibrated bridge height. */
export function restBridgePose(visibility = 1): RawLandmark[] {
  return bridgePose({ visibility });
}

/** CalibrationData matching `restBridgePose()`'s geometry exactly, as if
 *  calibration.ts's `_calibSuccess` had just run against it. */
export function fixtureCalibrationData(overrides: Partial<CalibrationData> = {}): CalibrationData {
  const rest = restBridgePose();
  return {
    targetHipY: TEST_HIP_Y,
    lineTol: Math.max(0.02, (TEST_GROUND_Y - TEST_HIP_Y) * 0.12),
    leftKneeBaseY: rest[25].y,
    rightKneeBaseY: rest[26].y,
    kneeLiftThreshold: Math.max(0.02, (TEST_GROUND_Y - TEST_HIP_Y) * 0.16),
    shoulderMidX: TEST_HIP_X - TEST_THIGH_LEN * 1.3,
    shoulderW: 0.05,
    torsoLen: TEST_GROUND_Y - TEST_HIP_Y,
    timestamp: 0,
    ...overrides,
  };
}

/** Unlike bhangra's KICK+LOWER mechanic (score the instant a target is
 *  reached, then require a return), a Zanskar march must be held lifted for
 *  a SUSTAINED MARCH_HOLD_MS — so every "clean" fixture below ramps up once
 *  per march window and holds, rather than oscillating fast (a fast
 *  oscillation would repeatedly reset the hold timer and never resolve
 *  clean; that was this suite's first fixture bug, caught by this test
 *  suite going to 0/20 across the board).
 *
 * It then explicitly RETURNS to rest well before the window ends, rather
 * than holding all the way to the boundary. This matters because the new
 * per-mark baseline (see activity.ts's `_marchOpenAngle`) is captured from
 * whatever pose is on-frame the instant the NEXT mark activates — this
 * fixture harness's `driveRound` feeds `poseAt(t)` on a fixed step AFTER
 * advancing the clock by that same step, so the pose seen right at an
 * activation boundary can lag the schedule by up to one step. Returning to
 * rest with margin before the boundary means that lag can never catch the
 * "planted" leg still mid-motion and bake a wrong baseline — exactly what a
 * real patient marching-then-lowering before the next call does anyway. */
const RAMP_MS = 40;
const HOLD_MS = 300;
function _rampHoldFrac(relMs: number): number {
  return Math.max(0, Math.min(1, relMs / RAMP_MS));
}
/** Exported so activity.test.ts's own hand-rolled fixtures can reuse the
 *  same safe ramp/hold/return shape instead of re-deriving (and re-bugging)
 *  their own. `rampMs`/`holdMs` are overridable for a slower marcher. */
export function _liftAndReturnFrac(relMs: number, rampMs = RAMP_MS, holdMs = HOLD_MS): number {
  if (relMs < rampMs) return relMs / rampMs;
  if (relMs < rampMs + holdMs) return 1;
  if (relMs < rampMs + holdMs + rampMs) return 1 - (relMs - (rampMs + holdMs)) / rampMs;
  return 0;
}

/** A clean performer: whichever leg is called ramps up and HOLDS fully
 *  lifted for the rest of its march window, while the OTHER leg stays
 *  planted at rest — exactly the mechanic the engine actually gates on
 *  (marching-thigh angle vs planted-thigh angle). */
export function cleanPerformer() {
  const schedule = mirroredBaseSchedule();
  const frozenSchedule = mirroredFrozenSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    const inFrozen = elapsedMs >= GAME.FROZEN_START_MS;
    const all = inFrozen ? frozenSchedule : schedule;
    let idx = -1;
    for (let i = all.length - 1; i >= 0; i--) {
      if (elapsedMs >= all[i].timeMs) { idx = i; break; }
    }
    if (idx === -1) return restBridgePose();
    const side = all[idx].side;
    const liftFrac = _liftAndReturnFrac(elapsedMs - all[idx].timeMs);
    return bridgePose({
      leftLiftFrac: side === 'left' ? liftFrac : 0,
      rightLiftFrac: side === 'right' ? liftFrac : 0,
    });
  };
}

/** Simpler standalone clean-performer generator (no manual schedule lookup
 *  needed by the caller) — matching cleanPerformerFrame's role in bhangra's
 *  own test-helpers. */
export function cleanPerformerFrame(elapsedMs: number): RawLandmark[] {
  return cleanPerformer()(elapsedMs);
}

/** A performer who never marches either leg — hips held at the bridge line,
 *  both legs at rest. */
export function staticBridgePose(visibility = 1): RawLandmark[] {
  return restBridgePose(visibility);
}

/** Hips sagged well below the bridge line — both legs otherwise at rest. */
export function saggedHipsPose(sagAmount = 0.15, visibility = 1): RawLandmark[] {
  return bridgePose({ hipY: TEST_HIP_Y + sagAmount, visibility });
}

/** A half-lift performer — never reaches MARCH_ANGLE_THRESHOLD_RAD. */
export function halfLiftPose(side: 'left' | 'right' = 'left'): RawLandmark[] {
  const frac = 0.4; // well under 1.0's full-threshold-and-a-bit margin
  return bridgePose({ leftLiftFrac: side === 'left' ? frac : 0, rightLiftFrac: side === 'right' ? frac : 0 });
}

/**
 * PHASE 0/1 COMPENSATION-GAP FIXTURE: the whole bridge (hips + both knees)
 * rotates/raises together, as if the patient rocked the pelvis or pushed the
 * bridge higher, WITHOUT any real one-sided knee march. Under the OLD
 * frozen-baseline-Y gate this reads as a knee lift (see activity.ts's Phase 4
 * file header); under the NEW relative-thigh-angle gate it must not, because
 * `bothLegsLiftFrac` rotates both thighs identically and leaves their angle
 * DIFFERENCE at ~0.
 */
export function pelvisRockPose(sharedFrac: number, visibility = 1): RawLandmark[] {
  return bridgePose({ bothLegsLiftFrac: sharedFrac, visibility });
}

/** Both knees genuinely lifted together (not a pelvis rock — both thighs
 *  independently rotate the full amount). Per the build prompt, at most one
 *  march may ever be credited from this. */
export function bothKneesLiftedPose(liftFrac = 1): RawLandmark[] {
  return bridgePose({ leftLiftFrac: liftFrac, rightLiftFrac: liftFrac });
}

/** A foot slide instead of a knee lift: the ankle moves, but hip and knee
 *  stay exactly at rest — `_marchOpenAngle` (hip/knee only) must read ~0. */
export function footSlidePose(slideFrac: number, side: 'left' | 'right' = 'left'): RawLandmark[] {
  const lm = restBridgePose();
  const idx = side === 'left' ? 27 : 28;
  lm[idx] = { ...lm[idx], x: lm[idx].x - slideFrac * TEST_THIGH_LEN };
  return lm;
}

/** A real march with a small, natural pelvis tilt layered on top — must
 *  still score as a clean march (the relative-angle gate is immune to a
 *  SHARED rotation, real or incidental). */
export function marchWithNaturalTiltPose(side: 'left' | 'right', liftFrac: number, tiltFrac = 0.08): RawLandmark[] {
  return bridgePose({
    leftLiftFrac: side === 'left' ? liftFrac : 0,
    rightLiftFrac: side === 'right' ? liftFrac : 0,
    bothLegsLiftFrac: tiltFrac,
  });
}

// ── Schedule constants, imported live from activity.ts — see file header ──
export const BASE_MARCH_COUNT = GAME.BASE_MARCH_COUNT;
export const FROZEN_MARCH_COUNT = GAME.FROZEN_MARCH_COUNT;
export const STREAK_WINDOW = GAME.STREAK_WINDOW;
export const MAX_CRYSTALS = GAME.MAX_CRYSTALS;
export const PTS_BASE = GAME.PTS_BASE;
export const PTS_CRYSTAL = GAME.PTS_CRYSTAL;
export const PTS_FROZEN = GAME.PTS_FROZEN;
export const FROZEN_START_MS = GAME.FROZEN_START_MS;
export const FROZEN_END_MS = GAME.FROZEN_END_MS;
export const MARCH_HOLD_MS = GAME.MARCH_HOLD_MS;
/** Frozen Crossing marches that can actually resolve (see scoring.ts) � the
 *  ceiling every "genuine performer" assertion should use. */
export const REACHABLE_FROZEN = REACHABLE_FROZEN_MARCHES;

export const mirroredBaseSchedule = _buildBaseSchedule;
export const mirroredFrozenSchedule = _buildFrozenSchedule;
export const sideForIndex = _sideForIndex;

/**
 * A performer for the BASE round only (returns rest past the Frozen Crossing
 * start) that is deterministically clean on every march index NOT in
 * `missIndices`, and holds still (guaranteed fault) on every march index
 * that IS in `missIndices` — scripted against the mirrored schedule rather
 * than real time, so it stays correct even if the round's pacing changes.
 */
export function scriptedBasePerformer(missIndices: Set<number> = new Set()) {
  const schedule = mirroredBaseSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs >= FROZEN_START_MS) return restBridgePose();
    let idx = -1;
    for (let i = schedule.length - 1; i >= 0; i--) {
      if (elapsedMs >= schedule[i].timeMs) { idx = i; break; }
    }
    if (idx === -1) return restBridgePose();
    if (missIndices.has(idx)) return restBridgePose();
    const liftFrac = _liftAndReturnFrac(elapsedMs - schedule[idx].timeMs);
    const side = schedule[idx].side;
    return bridgePose({
      leftLiftFrac: side === 'left' ? liftFrac : 0,
      rightLiftFrac: side === 'right' ? liftFrac : 0,
    });
  };
}

/** Never reaches MARCH_ANGLE_THRESHOLD_RAD for any base march. */
export function scriptedHalfLiftPerformer() {
  const schedule = mirroredBaseSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs >= FROZEN_START_MS) return restBridgePose();
    let idx = -1;
    for (let i = schedule.length - 1; i >= 0; i--) {
      if (elapsedMs >= schedule[i].timeMs) { idx = i; break; }
    }
    if (idx === -1) return restBridgePose();
    return halfLiftPose(schedule[idx].side);
  };
}

/** Only ever moves the pelvis (both thighs identically), never a real
 *  one-sided march — schedule-aware so it lands within every march's real
 *  window, to CONFIRM (not just gesture at) the compensation-gap finding. */
export function scriptedPelvisRockPerformer() {
  const schedule = mirroredBaseSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs >= FROZEN_START_MS) return restBridgePose();
    let idx = -1;
    for (let i = schedule.length - 1; i >= 0; i--) {
      if (elapsedMs >= schedule[i].timeMs) { idx = i; break; }
    }
    if (idx === -1) return restBridgePose();
    // Sustained (not oscillating) — the most adversarial case for the fix:
    // a whole-body raise held for the ENTIRE march window, exactly the
    // duration a real march would need to clear MARCH_HOLD_MS.
    const raisedFrac = _rampHoldFrac(elapsedMs - schedule[idx].timeMs);
    return pelvisRockPose(raisedFrac);
  };
}

/** For EVERY base march, moves only the leg the cue did NOT call — using the
 *  real, imported `sideForIndex` so it is always exactly wrong, never
 *  accidentally right. Any clean credit here is a genuine wrong-side credit. */
export function scriptedOppositeSidePerformer() {
  const schedule = mirroredBaseSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs >= FROZEN_START_MS) return restBridgePose();
    let idx = -1;
    for (let i = schedule.length - 1; i >= 0; i--) {
      if (elapsedMs >= schedule[i].timeMs) { idx = i; break; }
    }
    if (idx === -1) return restBridgePose();
    const calledSide = sideForIndex(idx);
    const movedSide = calledSide === 'left' ? 'right' : 'left';
    const liftFrac = _liftAndReturnFrac(elapsedMs - schedule[idx].timeMs);
    return bridgePose({
      leftLiftFrac: movedSide === 'left' ? liftFrac : 0,
      rightLiftFrac: movedSide === 'right' ? liftFrac : 0,
    });
  };
}

/** Always marches with the SAME leg regardless of which side is called —
 *  schedule-aware ramp-and-hold, so it lands within every march's real
 *  window on the side it actually moves. */
export function alwaysLeftLegPerformer(elapsedMs: number): RawLandmark[] {
  if (elapsedMs >= FROZEN_START_MS) return restBridgePose();
  const schedule = mirroredBaseSchedule();
  let idx = -1;
  for (let i = schedule.length - 1; i >= 0; i--) {
    if (elapsedMs >= schedule[i].timeMs) { idx = i; break; }
  }
  if (idx === -1) return restBridgePose();
  const liftFrac = _liftAndReturnFrac(elapsedMs - schedule[idx].timeMs);
  return bridgePose({ leftLiftFrac: liftFrac, rightLiftFrac: 0 });
}

/** A slow marcher who just barely makes each march's real window — schedule-
 *  aware so "just barely" is tested against the REAL per-march budget. */
export function scriptedSlowMarcherPerformer() {
  const schedule = mirroredBaseSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs >= FROZEN_START_MS) return restBridgePose();
    let idx = -1;
    for (let i = schedule.length - 1; i >= 0; i--) {
      if (elapsedMs >= schedule[i].timeMs) { idx = i; break; }
    }
    if (idx === -1) return restBridgePose();
    const rel = elapsedMs - schedule[idx].timeMs;
    // A slow (200ms) ramp up, then hold, then return well before the window
    // ends — see _liftAndReturnFrac's doc comment for why a fixture must
    // return to rest with margin rather than hold to the boundary.
    const liftFrac = _liftAndReturnFrac(rel, 150, 150);
    const side = schedule[idx].side;
    return bridgePose({
      leftLiftFrac: side === 'left' ? liftFrac : 0,
      rightLiftFrac: side === 'right' ? liftFrac : 0,
    });
  };
}

/** A slow fatigue drift: hips sag a little more every second across the
 *  30s round, otherwise a clean performer. */
export function fatigueDriftPerformer() {
  const clean = cleanPerformer();
  return (elapsedMs: number): RawLandmark[] => {
    const base = clean(elapsedMs);
    const sag = Math.min(0.1, (elapsedMs / 30000) * 0.1);
    return base.map((l, i) => (i === 23 || i === 24 ? { ...l, y: l.y + sag } : l));
  };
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
 *  exercise the Phase 3 event emits; omit it for the plain "fun OFF" case. */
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

// ── Extra GENUINE profiles (G10) ────────────────────────────────────────

function _activeIdx(all: { timeMs: number }[], elapsedMs: number): number {
  for (let i = all.length - 1; i >= 0; i--) if (elapsedMs >= all[i].timeMs) return i;
  return -1;
}

/** Genuine marcher with a small natural pelvis tilt on EVERY march — the
 *  "natural small compensation" a real patient always has. Base round only
 *  (rests through the Frozen Crossing), like scriptedBasePerformer. */
export function naturalTiltPerformer(tiltFrac = 0.08) {
  const schedule = mirroredBaseSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    if (elapsedMs >= FROZEN_START_MS) return restBridgePose();
    const idx = _activeIdx(schedule, elapsedMs);
    if (idx === -1) return restBridgePose();
    return marchWithNaturalTiltPose(schedule[idx].side, _liftAndReturnFrac(elapsedMs - schedule[idx].timeMs), tiltFrac);
  };
}

/** A realistic special moment: the base marches AND the Frozen Crossing are
 *  performed with a slightly slower ramp and a natural tilt (fast marching in
 *  the wind is rarely as crisp as the calm marches). */
export function realisticFrozenCrossingPerformer(tiltFrac = 0.1, rampMs = 60, holdMs = 200) {
  const base = mirroredBaseSchedule();
  const frozen = mirroredFrozenSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    const all = elapsedMs >= FROZEN_START_MS ? frozen : base;
    const idx = _activeIdx(all, elapsedMs);
    if (idx === -1) return restBridgePose();
    const liftFrac = _liftAndReturnFrac(elapsedMs - all[idx].timeMs, rampMs, holdMs);
    return marchWithNaturalTiltPose(all[idx].side, liftFrac, tiltFrac);
  };
}

/** A slow marcher for the WHOLE round (base + Frozen Crossing) — a 120ms ramp
 *  and 200ms hold on every march. */
export function slowWholeRoundPerformer(rampMs = 120, holdMs = 200) {
  const base = mirroredBaseSchedule();
  const frozen = mirroredFrozenSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    const all = elapsedMs >= FROZEN_START_MS ? frozen : base;
    const idx = _activeIdx(all, elapsedMs);
    if (idx === -1) return restBridgePose();
    const liftFrac = _liftAndReturnFrac(elapsedMs - all[idx].timeMs, rampMs, holdMs);
    const side = all[idx].side;
    return bridgePose({
      leftLiftFrac: side === 'left' ? liftFrac : 0,
      rightLiftFrac: side === 'right' ? liftFrac : 0,
    });
  };
}
