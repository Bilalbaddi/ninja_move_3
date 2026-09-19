/**
 * test-helpers.ts — The Nagada Duel: fixtures for calibration.test.ts,
 * scoring.test.ts, activity.test.ts, robustness.test.ts and
 * fun-parity.test.ts.
 *
 * NOT shipped game logic — imported only from this game's own test files.
 * Schedule/gate constants are IMPORTED from activity.ts's exported `GAME`
 * and `_buildSchedule` (export-only change, plus the determinism fix to
 * `_buildSchedule` documented in its own file — see that file's header)
 * rather than hand-copied, so there is no drift risk if those values ever
 * change.
 *
 * This game holds a PLANK, side-on to the camera, tracking shoulders,
 * elbows, wrists (and, for calibration only, hips/knees/ankles) — so the
 * shared `standingPose` builder doesn't apply; the plank builder lives here,
 * game-local, closely mirroring bihu-boat-race's prone arm builder.
 */
import { vi } from 'vitest';
import { blankFrame, type RawLandmark } from '@/lib/testing/pose-landmarks';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import type { FakeClock } from '@/lib/testing/fake-clock';
import {
  createActivityEngine, GAME, LIVE_CUES, DECOYS, REACHABLE_EMBERS, _buildSchedule,
  type ActivityCallbacks, type ActivityEngine,
} from './activity';
import type { CalibrationData, HUDState, RawGameData, PlankPosition } from './types';
import type { GameEventBus } from '@/lib/fun/event-bus';

// ── Rest geometry every fixture is built from ───────────────────────────
export const TEST_CANVAS = { w: 100, h: 100 }; // aspect 1 — every angle below
// is directly comparable to the engine's own thresholds without an
// aspect-correction term.
export const TEST_SHOULDER = { x: 0.55, y: 0.30 };
export const TEST_HIP = { x: 0.55, y: 0.60 };
export const TEST_KNEE = { x: 0.55, y: 0.75 };
export const TEST_ANKLE = { x: 0.55, y: 0.90 };

type Pt = { x: number; y: number };
function _lerp(a: number, b: number, f: number): number { return a + (b - a) * f; }
function _lerpPt(a: Pt, b: Pt, f: number): Pt { return { x: _lerp(a.x, b.x, f), y: _lerp(a.y, b.y, f) }; }

const DEG = Math.PI / 180;
/** Fixed shoulder->elbow offset every "main" pose (hands/forearms/
 *  transition) shares — only the elbow ANGLE differs between them. A longer
 *  forearm segment (FOREARM_LEN, below) than a naive short offset keeps the
 *  resulting angle far less sensitive to a fixed amount of landmark jitter:
 *  angular error from positional noise scales roughly as noise/length, so a
 *  short forearm segment amplifies exactly the noise the 3.1 decoy/trick
 *  fixes are trying to filter. */
const UPPER_ARM_OFFSET: Pt = { x: -0.10, y: 0.55 };
const FOREARM_LEN = 0.55;

/** Given a fixed shoulder->elbow offset and a target shoulder-elbow-wrist
 *  angle, returns the {elbowOffset, wristOffset} (both relative to the
 *  shoulder) that produce EXACTLY that angle by construction — the same
 *  angle activity.ts's own `_angleDeg(shoulder, elbow, wrist)` will read
 *  back. Mirrors bihu-boat-race's test-helpers `_armAt` rotation approach. */
function _offsetsAtAngle(angleDeg: number, forearmLen = FOREARM_LEN, upperArmOffset = UPPER_ARM_OFFSET): { elbowOffset: Pt; wristOffset: Pt } {
  const elbowOffset = upperArmOffset;
  const v1 = { x: -upperArmOffset.x, y: -upperArmOffset.y }; // elbow->shoulder
  const len1 = Math.hypot(v1.x, v1.y) || 1e-6;
  const u1 = { x: v1.x / len1, y: v1.y / len1 };
  const theta = angleDeg * DEG;
  const cos = Math.cos(theta), sin = Math.sin(theta);
  const u2 = { x: u1.x * cos - u1.y * sin, y: u1.x * sin + u1.y * cos };
  const wristOffset = { x: elbowOffset.x + u2.x * forearmLen, y: elbowOffset.y + u2.y * forearmLen };
  return { elbowOffset, wristOffset };
}

// HANDS: near-straight arm — angle 175deg, comfortably clears
// activity.ts's HAND_ANGLE_MIN(150) and calibration's HAND_ANGLE_MIN(150)
// with a wide (25deg) margin against jitter.
const { elbowOffset: HANDS_ELBOW, wristOffset: HANDS_WRIST } = _offsetsAtAngle(175);

// FOREARMS: angle 85deg, comfortably clears FOREARM_ANGLE_MAX(110) with a
// wide (25deg) margin, and (by this offset pairing) elbow/wrist height
// ratio ~0.08 clears the 3.1 compensation-trick fix's
// FOREARM_HEIGHT_RATIO_MAX(0.6) comfortably (forearm resting flat).
const { elbowOffset: FOREARMS_ELBOW, wristOffset: FOREARMS_WRIST } = _offsetsAtAngle(85);

// HALF PUSH-UP (the 3.1 compensation trick): elbow bent to the SAME angle
// class as forearms (~86deg — comfortably under FOREARM_ANGLE_MAX) but the
// elbow stays elevated near shoulder height while the wrist stays planted
// near the floor (as in HANDS) — the torso never actually came down. Height
// ratio (wrist.y - elbow.y)/forearmLen ~0.96, well past
// FOREARM_HEIGHT_RATIO_MAX(0.6): the fix must read this as 'transition',
// never 'forearms'. Kept as explicit offsets (not the shared upper-arm
// pivot above) since this fixture's whole point is an INDEPENDENT elbow
// position, not a rotation of the same pivot.
const HALFPUSHUP_ELBOW: Pt = { x: -0.13, y: 0.03 };
const HALFPUSHUP_WRIST: Pt = { x: -0.05, y: 0.30 };

// A pose held at exactly 130deg — the dead centre of the (110,150)
// transition band, a full 20deg from either threshold. Used for "does
// nothing" / "holds still" / "in-between position held" fixtures, since a
// literal HANDS hold would accidentally satisfy every 'high' cue (the
// sequence starts on 'high' — see activity.ts).
const { elbowOffset: TRANSITION_ELBOW, wristOffset: TRANSITION_WRIST } = _offsetsAtAngle(130);

export interface PlankPoseOptions {
  shoulder?: Pt;
  elbowOffset?: Pt;
  wristOffset?: Pt;
  leftElbowOffset?: Pt;
  rightElbowOffset?: Pt;
  leftWristOffset?: Pt;
  rightWristOffset?: Pt;
  hip?: Pt;
  knee?: Pt;
  ankle?: Pt;
  visibility?: number;
  /** Visibility stamped on the right arm's three joints only — for the
   *  "one arm only" / occlusion cases. Defaults to `visibility`. */
  rightVisibility?: number;
  leftVisibility?: number;
  hipVisibility?: number;
}

/** A side-on plank with shoulders/elbows/wrists (11-16) AND hips/knees/
 *  ankles (23-28) populated — the full set calibration.ts's gates read.
 *  Side-on: left/right pairs coincide in image space by default, exactly
 *  what the real camera sees. */
export function plankPose(opts: PlankPoseOptions = {}): RawLandmark[] {
  const {
    shoulder = TEST_SHOULDER,
    elbowOffset = HANDS_ELBOW, wristOffset = HANDS_WRIST,
    hip = TEST_HIP, knee = TEST_KNEE, ankle = TEST_ANKLE,
    visibility = 1,
  } = opts;
  const leftElbowOffset = opts.leftElbowOffset ?? elbowOffset;
  const rightElbowOffset = opts.rightElbowOffset ?? elbowOffset;
  const leftWristOffset = opts.leftWristOffset ?? wristOffset;
  const rightWristOffset = opts.rightWristOffset ?? wristOffset;
  const leftVis = opts.leftVisibility ?? visibility;
  const rightVis = opts.rightVisibility ?? visibility;
  const hipVis = opts.hipVisibility ?? visibility;

  const lm = blankFrame();
  lm[11] = { x: shoulder.x, y: shoulder.y, z: 0, visibility: leftVis };
  lm[12] = { x: shoulder.x, y: shoulder.y, z: 0, visibility: rightVis };
  lm[13] = { x: shoulder.x + leftElbowOffset.x, y: shoulder.y + leftElbowOffset.y, z: 0, visibility: leftVis };
  lm[14] = { x: shoulder.x + rightElbowOffset.x, y: shoulder.y + rightElbowOffset.y, z: 0, visibility: rightVis };
  lm[15] = { x: shoulder.x + leftWristOffset.x, y: shoulder.y + leftWristOffset.y, z: 0, visibility: leftVis };
  lm[16] = { x: shoulder.x + rightWristOffset.x, y: shoulder.y + rightWristOffset.y, z: 0, visibility: rightVis };
  lm[23] = { x: hip.x, y: hip.y, z: 0, visibility: hipVis };
  lm[24] = { x: hip.x, y: hip.y, z: 0, visibility: hipVis };
  lm[25] = { x: knee.x, y: knee.y, z: 0, visibility: hipVis };
  lm[26] = { x: knee.x, y: knee.y, z: 0, visibility: hipVis };
  lm[27] = { x: ankle.x, y: ankle.y, z: 0, visibility: hipVis };
  lm[28] = { x: ankle.x, y: ankle.y, z: 0, visibility: hipVis };
  return lm;
}

export function handsPose(visibility = 1): RawLandmark[] {
  return plankPose({ elbowOffset: HANDS_ELBOW, wristOffset: HANDS_WRIST, visibility });
}
export function forearmsPose(visibility = 1): RawLandmark[] {
  return plankPose({ elbowOffset: FOREARMS_ELBOW, wristOffset: FOREARMS_WRIST, visibility });
}
/** The 3.1 compensation trick's own fixture. */
export function halfPushUpPose(visibility = 1): RawLandmark[] {
  return plankPose({ elbowOffset: HALFPUSHUP_ELBOW, wristOffset: HALFPUSHUP_WRIST, visibility });
}
/** Neither hands nor forearms — inside the transition band. */
export function transitionPose(visibility = 1): RawLandmark[] {
  return plankPose({ elbowOffset: TRANSITION_ELBOW, wristOffset: TRANSITION_WRIST, visibility });
}
/** Calibration's ready pose (HANDS, alias for readability in calibration.test.ts). */
export function restPlankPose(visibility = 1): RawLandmark[] {
  return handsPose(visibility);
}

/** CalibrationData matching `restPlankPose()`'s geometry exactly, as if
 *  calibration.ts's `_calibSuccess` had just run against it. */
export function fixtureCalibrationData(overrides: Partial<CalibrationData> = {}): CalibrationData {
  return { shoulderWidth: 0, hipY: TEST_HIP.y, timestamp: 0, ...overrides };
}

// ── Schedule constants, imported live from activity.ts — see file header ──
export const STREAK_TARGET = GAME.STREAK_TARGET;
export const MAX_EMBERS = GAME.MAX_EMBERS;
export const PTS_LIVE = GAME.PTS_LIVE;
export const PTS_EMBER = GAME.PTS_EMBER;
export const PTS_STORM = GAME.PTS_STORM;
export const STORM_CUES = GAME.STORM_CUES;
export const STORM_START_MS = GAME.STORM_START_MS;
export const STORM_END_MS = GAME.STORM_END_MS;
export const DURATION_MS = GAME.DURATION_MS;
export { LIVE_CUES, DECOYS, REACHABLE_EMBERS };

export const mirroredSchedule = _buildSchedule;

/** Index of the cue that is currently open at `elapsedMs`, or -1 before the
 *  first one. */
function _cueIndexAt(schedule: { timeMs: number }[], elapsedMs: number): number {
  for (let i = schedule.length - 1; i >= 0; i--) {
    if (elapsedMs >= schedule[i].timeMs) return i;
  }
  return -1;
}

function _offsetsFor(pos: PlankPosition): { elbow: Pt; wrist: Pt } {
  return pos === 'forearms'
    ? { elbow: FOREARMS_ELBOW, wrist: FOREARMS_WRIST }
    : { elbow: HANDS_ELBOW, wrist: HANDS_WRIST };
}

/** For each scheduled cue, the position the engine expects to be holding
 *  once it resolves cleanly: a live cue's own target; a decoy leaves the
 *  position unchanged (holding still is the correct answer). Used only to
 *  drive test fixtures — never read by the engine itself. */
function _positionTimeline(schedule: { type: 'low' | 'high' | 'decoy' }[]): PlankPosition[] {
  const after: PlankPosition[] = [];
  let current: PlankPosition = 'hands'; // calibration always starts here
  for (const cue of schedule) {
    if (cue.type === 'decoy') { after.push(current); continue; }
    current = cue.type === 'low' ? 'forearms' : 'hands';
    after.push(current);
  }
  return after;
}

const RAMP_MS = 120;

/** A clean performer across the whole round: answers every live/storm cue
 *  by ramping from the previous held position to the new target within
 *  RAMP_MS (comfortably inside even the storm's 300ms floor window), and
 *  holds still through every decoy. */
export function cleanPerformerFrame(elapsedMs: number): RawLandmark[] {
  return rampedPerformerFrame(elapsedMs, () => RAMP_MS);
}

/** Same trace as cleanPerformerFrame but the transition time is chosen per
 *  cue — lets a fixture model a slower or storm-specific performer. */
export function rampedPerformerFrame(
  elapsedMs: number,
  rampFor: (cue: { isStorm: boolean; type: 'low' | 'high' | 'decoy' }) => number,
): RawLandmark[] {
  const schedule = mirroredSchedule();
  const positionAfter = _positionTimeline(schedule);
  const idx = _cueIndexAt(schedule, elapsedMs);
  if (idx === -1) return handsPose();
  const before = idx === 0 ? 'hands' : positionAfter[idx - 1];
  const after = positionAfter[idx];
  const relMs = elapsedMs - schedule[idx].timeMs;
  const frac = Math.min(1, Math.max(0, relMs / rampFor(schedule[idx])));
  const a = _offsetsFor(before), b = _offsetsFor(after);
  return plankPose({ elbowOffset: _lerpPt(a.elbow, b.elbow, frac), wristOffset: _lerpPt(a.wrist, b.wrist, frac) });
}

/** A slower, older performer: takes ~350ms to travel between positions on
 *  every non-storm cue (well inside the 500ms floor window), and the
 *  fastest the storm's 440ms window comfortably allows (~250ms) during the
 *  storm. Genuine movement — must lose ZERO reps. */
export function scriptedSlowPerformer() {
  return (elapsedMs: number): RawLandmark[] =>
    rampedPerformerFrame(elapsedMs, (c) => (c.isStorm ? 250 : 350));
}

/** A realistic storm (special-moment) performer: clean and quick through the
 *  normal round, then ~220ms transitions on the rapid-fire storm cues. */
export function scriptedRealisticStormPerformer() {
  return (elapsedMs: number): RawLandmark[] =>
    rampedPerformerFrame(elapsedMs, (c) => (c.isStorm ? 220 : 120));
}

/** Natural small compensation: a slow, small body sway (~0.008 of frame
 *  height, well under any gate margin) on every landmark, all round, on top
 *  of an otherwise clean trace. Genuine movement AND holds still on decoys
 *  in the sense a person does — must lose zero reps and never trip a decoy. */
export function scriptedSmallCompensationPerformer(amp = 0.008) {
  return (elapsedMs: number): RawLandmark[] => {
    const dy = amp * Math.sin(elapsedMs / 420);
    const dx = amp * Math.sin(elapsedMs / 610 + 1);
    return cleanPerformerFrame(elapsedMs).map((l) => ({ ...l, x: l.x + dx, y: l.y + dy }));
  };
}

/** Never moves — held exactly in the transition band the whole round.
 *  Every live cue must miss; every decoy must be correctly ignored. */
export function staticPlankPose(): RawLandmark[] {
  return transitionPose();
}

/** The 3.1 compensation trick, held the whole round: elbow bent to the
 *  forearms ANGLE without the elbow ever coming down to the wrist's
 *  height. Must score 0 on every live cue. */
export function halfPushUpPerformer(): RawLandmark[] {
  return halfPushUpPose();
}

/** How long the deliberately-wrong pose is held before settling back to the
 *  neutral transition band, well inside even the shortest cue window
 *  (300ms storm floor / 500ms non-storm floor). Settling back to a NEUTRAL
 *  pose (rather than holding the wrong pose right up to the next cue) means
 *  the position present when the next cue activates can never coincide with
 *  that next cue's own target — which, given this game's strict low/high
 *  alternation, "the other type's wrong answer" always would (a WRONG
 *  answer to a 'low' cue is 'hands', which is the CORRECT target of the
 *  very next 'high' cue). Settling avoids that class of false credit
 *  entirely, rather than fighting `driveRound`'s test-harness timing lag
 *  with a lookahead fudge factor. */
const WRONG_HOLD_MS = 200;

/** Answers every LIVE cue with the WRONG target (hands when forearms was
 *  called, forearms when hands was called) for WRONG_HOLD_MS, then settles
 *  to the neutral transition pose for the rest of that cue's window; holds
 *  the neutral pose through every decoy. */
export function scriptedAnswersWronglyPerformer() {
  const schedule = mirroredSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    const idx = _cueIndexAt(schedule, elapsedMs);
    // Neutral (not 'hands') before the first cue: the calibrated resting
    // pose ('hands') would coincidentally satisfy cue 0, which always opens
    // on the champion's high/hands beat (see activity.ts) — the same
    // driveRound timing-lag coincidence WRONG_HOLD_MS settling guards
    // against for every later cue.
    if (idx === -1) return transitionPose();
    const cue = schedule[idx];
    if (cue.type === 'decoy') return transitionPose();
    const relMs = elapsedMs - cue.timeMs;
    if (relMs > WRONG_HOLD_MS) return transitionPose();
    const wrongTarget: PlankPosition = cue.type === 'low' ? 'hands' : 'forearms';
    return wrongTarget === 'forearms' ? forearmsPose() : handsPose();
  };
}

/** The position a live cue actually calls for: forearms for 'low', hands
 *  for 'high'. Scanning backward mirrors `_lastWrongTargetAt` above. */
function _lastCorrectTargetAt(schedule: { type: 'low' | 'high' | 'decoy' }[], idx: number): PlankPosition {
  for (let i = idx; i >= 0; i--) {
    const c = schedule[i];
    if (c.type !== 'decoy') return c.type === 'low' ? 'forearms' : 'hands';
  }
  return 'hands';
}

/** Answers every live cue correctly, but ALSO deliberately, sustainedly
 *  moves to the opposite position on every decoy (a real, held transition —
 *  not jitter). Must break the streak on every decoy. Snaps directly (no
 *  ramp), so the opposite position is held for the ENTIRE decoy window —
 *  comfortably past GAME.DECOY_CONFIRM_MS. */
export function scriptedMovesOnEveryDecoyPerformer() {
  const schedule = mirroredSchedule();
  return (elapsedMs: number): RawLandmark[] => {
    const idx = _cueIndexAt(schedule, elapsedMs);
    if (idx === -1) return handsPose();
    const cue = schedule[idx];
    if (cue.type === 'decoy') {
      const before = _lastCorrectTargetAt(schedule, idx - 1);
      const opposite: PlankPosition = before === 'hands' ? 'forearms' : 'hands';
      return opposite === 'forearms' ? forearmsPose() : handsPose();
    }
    const target: PlankPosition = cue.type === 'low' ? 'forearms' : 'hands';
    return target === 'forearms' ? forearmsPose() : handsPose();
  };
}

/** Correct arm transitions throughout, but with the hips sagging toward the
 *  floor the whole round — report-only: activity.ts never reads hips at
 *  runtime (only calibration.ts does), so this must score identically to a
 *  clean performer. */
export function scriptedHipsSaggingPerformer(sagY = 0.10) {
  return (elapsedMs: number): RawLandmark[] => {
    const base = cleanPerformerFrame(elapsedMs);
    const out = base.map((l) => ({ ...l }));
    out[23] = { ...out[23], y: out[23].y + sagY };
    out[24] = { ...out[24], y: out[24].y + sagY };
    return out;
  };
}

/** Calibrates and plays from a knees-down plank (ankles not visible, knees
 *  are) — report-only: arm classification never reads knees/ankles. */
export function scriptedKneesDownPerformer() {
  return (elapsedMs: number): RawLandmark[] => {
    const base = cleanPerformerFrame(elapsedMs);
    const out = base.map((l) => ({ ...l }));
    out[27] = { ...out[27], visibility: 0 };
    out[28] = { ...out[28], visibility: 0 };
    return out;
  };
}

/** Clean until `cutoffMs`, then rests flat (hips to the floor) for the
 *  remainder — the "rests mid-game" / "stops at 15s" family. */
export function scriptedStopsAt(cutoffMs: number) {
  return (elapsedMs: number): RawLandmark[] => (
    elapsedMs < cutoffMs ? cleanPerformerFrame(elapsedMs) : transitionPose()
  );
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
