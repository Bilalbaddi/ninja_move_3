/**
 * kathak-test-body.ts — a synthetic front-view body for the tests and the
 * preview page, and (below) the scripted performer that reacts to the engine.
 * Pure.
 *
 * Proportions in frame-height units: thigh = shin = LL / 2, shoulder width
 * 0.45 LL, hip width 0.25 LL, trunk 0.60 LL. Rotation is drawn as a front
 * camera sees it: each shoulder and hip sits at the mid-point plus or minus
 * half its width times the cosine of the angle, so the width shrinks to
 * nothing side-on and comes back.
 */
import { IDX, ankleMidX, ankleMidY, bodySizes, floorLineY, type Lm, type TurnDir } from './kathak-geometry';
import type { KathakCalibration } from './kathak-calibration';
import type { KathakStage } from './kathak-hud';
import { GO_AFTER_MS } from './kathak-round';

/** The 720 x 1280 portrait frame the tests use, so the two axes differ. */
export const TEST_W = 720;
export const TEST_H = 1280;
export const TEST_ASPECT = TEST_W / TEST_H;
export const TEST_LL = 0.26;
export const TEST_SW_LL = 0.45;
export const TEST_HW_LL = 0.25;
export const TEST_TR_LL = 0.6;

export type ArmPose = 'relaxed' | 'joined' | 'chair' | 'raised';

export interface KathakBodyPose {
  /** Hip mid-point x, normalised. Default 0.5. */
  hipX?: number;
  /** Ankle y at floor level, normalised. Default 0.8. */
  floorY?: number;
  /** Leg length, frame-height units. Default TEST_LL. */
  legLen?: number;
  /** Frame w / h. Default TEST_ASPECT. */
  aspect?: number;
  /** +1 when anatomical left sits at larger raw x (the default). */
  leftDir?: 1 | -1;
  /**
   * Rotation in degrees: 0 facing the camera, 180 the back to it, 360 facing
   * again. Positive turns to the player's left.
   */
  angle?: number;
  /** The gap between the ankles when square on, in LL. Default the hip width. */
  stance?: number;
  /** Lift of the anatomical left / right ankle above the floor, in LL. */
  leftLift?: number;
  rightLift?: number;
  /** Sideways offset of each ankle in screen x, in LL (positive toward larger raw x). */
  leftSide?: number;
  rightSide?: number;
  /** The arms. 'chair' and 'raised' use `armSide` for the one arm that moves. */
  arms?: ArmPose;
  /** Which screen side the chair arm reaches to, or which arm is raised: +1 larger raw x. */
  armSide?: 1 | -1;
  /** Sideways sway of the trunk (shoulders and hips) in screen x, in LL. */
  sway?: number;
  /** Per-landmark visibility overrides. */
  visibility?: Partial<Record<number, number>>;
}

const DEG = Math.PI / 180;

/** All 33 landmarks of a front-view body in the given pose. */
export function kathakBody(pose: KathakBodyPose = {}): Lm[] {
  const {
    hipX = 0.5,
    floorY = 0.8,
    legLen: LL = TEST_LL,
    aspect = TEST_ASPECT,
    leftDir = 1,
    angle = 0,
    stance = TEST_HW_LL,
    leftLift = 0,
    rightLift = 0,
    leftSide = 0,
    rightSide = 0,
    arms = 'relaxed',
    armSide = 1,
    sway = 0,
    visibility = {},
  } = pose;

  const nx = (d: number) => d / aspect; // frame-height units to normalised x
  const th = angle * DEG;
  const c = Math.cos(th);
  const sn = Math.sin(th);
  const SW = TEST_SW_LL * LL;
  const HW = TEST_HW_LL * LL;
  const TR = TEST_TR_LL * LL;
  const mid = hipX + nx(sway * LL);
  const hipY = floorY - LL;
  const shY = hipY - TR;
  const noseY = shY - 0.24 * LL;

  // Facing, side-on or back: how well the face and the hidden wrists read.
  const front = c > 0.17;
  const back = c < -0.17;
  const noseVis = front ? 0.95 : back ? 0.15 : 0.5;
  const eyeVis = front ? 0.9 : back ? 0.1 : 0.4;

  const lm: Lm[] = Array.from({ length: 33 }, () => ({ x: mid, y: hipY, z: 0, visibility: 0.9 }));
  const set = (i: number, x: number, y: number, v = 0.95) => {
    lm[i] = { x, y, z: 0, visibility: v };
  };

  // Anatomical left sits at +leftDir when square on; cos flips it with the back turned.
  const along = (half: number) => nx(half) * c * leftDir;
  const lShX = mid + along(SW / 2);
  const rShX = mid - along(SW / 2);
  const lHipX = mid + along(HW / 2);
  const rHipX = mid - along(HW / 2);
  set(IDX.L_SHOULDER, lShX, shY);
  set(IDX.R_SHOULDER, rShX, shY);
  set(IDX.L_HIP, lHipX, hipY);
  set(IDX.R_HIP, rHipX, hipY);

  // The nose sits ahead of the head, offset toward the turning side.
  const noseX = mid + nx(SW / 3) * sn * leftDir;
  set(IDX.NOSE, noseX, noseY, noseVis);
  for (const i of [1, 2, 3]) set(i, noseX + along(0.05 * LL), noseY - 0.03 * LL, eyeVis);
  for (const i of [4, 5, 6]) set(i, noseX - along(0.05 * LL), noseY - 0.03 * LL, eyeVis);
  set(7, mid + along(0.1 * LL), noseY, eyeVis);
  set(8, mid - along(0.1 * LL), noseY, eyeVis);
  set(9, noseX + along(0.03 * LL), noseY + 0.05 * LL, noseVis);
  set(10, noseX - along(0.03 * LL), noseY + 0.05 * LL, noseVis);

  // Legs. The feet stay planted under the resting hip mid-point; a sway moves only the trunk.
  const lAnkX = hipX + along((stance * LL) / 2) + nx(leftSide * LL);
  const rAnkX = hipX - along((stance * LL) / 2) + nx(rightSide * LL);
  const lAnkY = floorY - leftLift * LL;
  const rAnkY = floorY - rightLift * LL;
  set(IDX.L_KNEE, (lHipX + lAnkX) / 2, (hipY + lAnkY) / 2);
  set(IDX.R_KNEE, (rHipX + rAnkX) / 2, (hipY + rAnkY) / 2);
  set(IDX.L_ANKLE, lAnkX, lAnkY);
  set(IDX.R_ANKLE, rAnkX, rAnkY);
  set(29, lAnkX, lAnkY + 0.02 * LL, 0.8);
  set(30, rAnkX, rAnkY + 0.02 * LL, 0.8);
  set(31, lAnkX + nx(0.06 * LL) * sn * leftDir, lAnkY + 0.03 * LL, 0.8);
  set(32, rAnkX + nx(0.06 * LL) * sn * leftDir, rAnkY + 0.03 * LL, 0.8);

  // Arms.
  const relaxed = (hip: number, sign: 1 | -1): [number, number, number] => [
    hip + nx(0.12 * LL) * c * leftDir * sign,
    hipY + 0.08 * LL,
    back ? 0.7 : 0.9,
  ];
  let lW = relaxed(lHipX, 1);
  let rW = relaxed(rHipX, -1);
  if (arms === 'joined') {
    const v = front ? 0.9 : 0.2; // behind the body once the back is turned
    lW = [mid + along(0.02 * LL), shY + 0.3 * TR, v];
    rW = [mid - along(0.02 * LL), shY + 0.3 * TR, v];
  } else if (arms === 'chair') {
    const out: [number, number, number] = [mid + nx(1.45 * SW) * armSide, shY + 0.75 * TR, 0.9];
    // The arm nearer that screen side reaches out; with the back turned it is the other arm.
    if (armSide * leftDir * (c >= 0 ? 1 : -1) > 0) lW = out;
    else rW = out;
  } else if (arms === 'raised') {
    const up: [number, number, number] = [(armSide > 0 ? Math.max(lShX, rShX) : Math.min(lShX, rShX)), shY - 0.85 * TR, 0.95];
    if (armSide * leftDir * (c >= 0 ? 1 : -1) > 0) lW = up;
    else rW = up;
  }
  set(IDX.L_WRIST, lW[0], lW[1], lW[2]);
  set(IDX.R_WRIST, rW[0], rW[1], rW[2]);
  set(13, (lShX + lW[0]) / 2, (shY + lW[1]) / 2, 0.9);
  set(14, (rShX + rW[0]) / 2, (shY + rW[1]) / 2, 0.9);
  for (const i of [17, 19, 21]) set(i, lW[0], lW[1] + 0.03 * LL, lW[2]);
  for (const i of [18, 20, 22]) set(i, rW[0], rW[1] + 0.03 * LL, rW[2]);

  for (const [k, v] of Object.entries(visibility)) {
    const i = Number(k);
    if (lm[i] && v !== undefined) lm[i].visibility = v;
  }
  return lm;
}

// ---------------------------------------------------------------------------
// A calibration for the synthetic body
// ---------------------------------------------------------------------------

/** What the calibration gate would hand the engine for the default synthetic body. */
export function testCalibration(pose: KathakBodyPose = {}): KathakCalibration {
  const lm = kathakBody(pose);
  const s = bodySizes(lm, pose.aspect ?? TEST_ASPECT);
  return {
    LL: s.LL, SW0: s.SW0, HW0: s.HW0, TR: s.TR,
    ankleFloorY: floorLineY(lm),
    leftDir: pose.leftDir ?? 1,
    circleX: ankleMidX(lm),
    circleY: ankleMidY(lm),
    timestamp: 0,
  };
}

// ---------------------------------------------------------------------------
// The scripted performer
// ---------------------------------------------------------------------------

/** What the performer reads from the engine: its latest HUD state. */
export interface PerformerCue {
  stage: KathakStage;
  turn: number;
  direction: TurnDir;
}

export interface PerformerOptions {
  /** The turn with one extra step 1.5 s after the stop (default 4, so the demo shows a jangle). */
  extraStepTurn?: number | null;
  /** The turn with a sideways step of 0.45 LL during the turn. */
  sideStepTurn?: number;
  /** The turn that stops side-on for 3 seconds. */
  stallTurn?: number;
  /** The turn with an arm out to the side, as if reaching for a chair ... */
  chairTurn?: number;
  /** ... during the turn (default) or during the return. */
  chairDuring?: 'turn' | 'return';
  /** A late settle: sway until this many ms after the stop. */
  settleAt?: { turn: number; ms: number };
  /** The turn whose hold sways and never settles. */
  neverSettleTurn?: number;
  /** The turn made the opposite way to the call. */
  wrongWayTurn?: number;
  /** The turn with a gap in tracking (first offer only) ... */
  gapTurn?: number;
  /** ... this long, from 1.5 s into the turn. Default 2000. */
  gapMs?: number;
  /** The turn with no movement after the call. */
  stillTurn?: number;
  /** The turn whose feet come together only after standing still for a second. */
  feetLateTurn?: number;
  /** Degrees in each turn: 180 a half turn (Level 1, the default), 360 a full turn (Level 2). */
  turnDeg?: number;
  /** How far into the turn the stall begins, ms of turning. Default 2000 (side-on in a half turn). */
  stallAtMs?: number;
  /** The turn whose finish leaves the hands at the sides instead of joined at the chest. */
  handsAtSidesTurn?: number;
  /**
   * Level 3: at the turning point (the `change` stage) pause, then turn a second
   * full turn straight back the other way.
   */
  thenBack?: boolean;
  /** The pause facing the camera at the turning point, ms. Default 500. */
  changePauseMs?: number;
  /** The turn whose second full turn goes the same way as the first. */
  noChangeTurn?: number;
  /** The turn that stands facing the camera at the turning point for 3 seconds. */
  changeStallTurn?: number;
  /** Change the pose last: return null for no landmarks, or nothing to keep the pose. */
  override?: (cue: PerformerCue, ms: number, pose: KathakBodyPose) => KathakBodyPose | null | undefined;
}

/** The performer turns at this even pace, degrees a second (about 2 s per quarter). */
export const PERFORMER_RATE = 45;
/** It starts turning this long after "go". */
export const PERFORMER_DELAY_MS = 1500;
/** One step every eighth of a turn. */
export const PERFORMER_STEP_MS = 500;
/** Steps scripted for each half turn. */
export const PERFORMER_STEPS_PER_HALF = 8;
const LIFT = 0.1;
const LIFT_MS = 150;
const STALL_AT = 2000;
const STALL_MS = 3000;
const SIDE_STEP_LL = 0.45;

export interface Performer {
  frame(cue: PerformerCue, msInStage: number): Lm[] | null;
}

export function createPerformer(options: PerformerOptions = {}): Performer {
  const o = {
    extraStepTurn: 4 as number | null, gapMs: 2000, chairDuring: 'turn' as 'turn' | 'return', turnDeg: 180, stallAtMs: STALL_AT,
    thenBack: false, changePauseMs: 500,
    ...options,
  };
  /** Steps scripted for the whole turn: eight for each half. */
  const turnSteps = Math.round((PERFORMER_STEPS_PER_HALF * o.turnDeg) / 180);
  const offers = new Map<number, number>();
  let lastStage = '';
  let lastTurn = 0;
  let sign = 1;
  // Level 3: the turn back, and the time already spent on it when the stage moves on from `change`.
  let backLeg = false;
  let changeMs = 0;
  let carry = 0;

  /** The pause at the turning point for this turn. */
  const pauseFor = (t: number) => (o.changeStallTurn === t ? STALL_MS : o.changePauseMs);
  /** The angle on the turn back, `m` ms into it. */
  const backAngle = (t: number, m: number) => {
    const way = o.noChangeTurn === t ? sign : -sign;
    return sign * o.turnDeg + way * Math.min(o.turnDeg, (Math.max(0, m) / 1000) * PERFORMER_RATE);
  };

  /** Time spent actually turning, with a stall frozen out. */
  const moving = (elapsed: number, stall: boolean) => {
    if (!stall || elapsed < o.stallAtMs) return elapsed;
    if (elapsed < o.stallAtMs + STALL_MS) return o.stallAtMs;
    return elapsed - STALL_MS;
  };

  /** One step every eighth of a half turn, alternating feet. */
  const stepLift = (m: number, steps = turnSteps): Pick<KathakBodyPose, 'leftLift' | 'rightLift'> => {
    const p = m - 200;
    if (p < 0 || p >= steps * PERFORMER_STEP_MS) return {};
    if (p % PERFORMER_STEP_MS >= LIFT_MS) return {};
    return Math.floor(p / PERFORMER_STEP_MS) % 2 === 0 ? { leftLift: LIFT } : { rightLift: LIFT };
  };

  const shift = (frac: number) => 0.5 + (SIDE_STEP_LL * TEST_LL * frac) / TEST_ASPECT;

  function pose(cue: PerformerCue, ms: number, offer: number): KathakBodyPose | null {
    const t = cue.turn;
    if (cue.stage === 'change' && o.thenBack) {
      // Facing the camera at the turning point: pause, then straight into the turn back.
      changeMs = ms;
      const m = ms - pauseFor(t);
      return { angle: backAngle(t, m), ...(m >= 0 ? stepLift(m) : {}) };
    }
    if (cue.stage === 'turning' && o.thenBack && backLeg) {
      const m = carry + ms;
      return { angle: backAngle(t, m), ...stepLift(m) };
    }
    if (cue.stage === 'turning') {
      const called = cue.direction === 'left' ? 1 : -1;
      sign = o.wrongWayTurn === t ? -called : called;
      if (o.stillTurn === t) return {};
      const elapsed = ms - PERFORMER_DELAY_MS;
      if (elapsed < 0) return {};
      if (o.gapTurn === t && offer === 1 && elapsed >= 1500 && elapsed < 1500 + o.gapMs) return null;
      const m = moving(elapsed, o.stallTurn === t);
      const p: KathakBodyPose = { angle: sign * Math.min(o.turnDeg, (m / 1000) * PERFORMER_RATE), ...stepLift(m) };
      if (o.sideStepTurn === t && m >= 2500) p.hipX = shift(1);
      if (o.chairTurn === t && o.chairDuring === 'turn' && m >= 1000 && m < 3000) {
        p.arms = 'chair';
        p.armSide = 1;
      }
      return p;
    }
    if (cue.stage === 'hold') {
      const closeAt = o.feetLateTurn === t ? 1300 : 300;
      const p: KathakBodyPose = {
        angle: o.thenBack ? backAngle(t, Infinity) : sign * o.turnDeg,
        stance: ms >= closeAt + LIFT_MS ? 0.1 : TEST_HW_LL,
        arms: ms >= closeAt + 200 && o.handsAtSidesTurn !== t ? 'joined' : 'relaxed',
      };
      if (ms >= closeAt && ms < closeAt + LIFT_MS) p.leftLift = LIFT;
      if (o.extraStepTurn === t && ms >= 1500 && ms < 1500 + LIFT_MS) p.rightLift = LIFT;
      if (o.sideStepTurn === t) p.hipX = shift(1);
      const swayUntil = o.neverSettleTurn === t ? Infinity : o.settleAt?.turn === t ? o.settleAt.ms : -1;
      if (ms < swayUntil) p.sway = 0.1 * Math.sin(2 * Math.PI * 1.5 * (ms / 1000));
      return p;
    }
    if (cue.stage === 'return') {
      const elapsed = ms - GO_AFTER_MS - PERFORMER_DELAY_MS;
      const m = Math.max(0, elapsed);
      const p: KathakBodyPose = { angle: sign * (180 + Math.min(180, (m / 1000) * PERFORMER_RATE)) };
      if (elapsed >= 0) Object.assign(p, stepLift(m, PERFORMER_STEPS_PER_HALF));
      if (o.sideStepTurn === t) p.hipX = shift(Math.max(0, 1 - m / 4000));
      if (o.chairTurn === t && o.chairDuring === 'return' && m >= 1000 && m < 3000) {
        p.arms = 'chair';
        p.armSide = 1;
      }
      return p;
    }
    return {};
  }

  return {
    frame(cue: PerformerCue, msInStage: number): Lm[] | null {
      if (cue.stage !== lastStage || cue.turn !== lastTurn) {
        if (cue.stage === 'change') backLeg = true;
        else if (cue.stage === 'turning' && lastStage === 'change' && cue.turn === lastTurn) carry = changeMs - pauseFor(cue.turn);
        else if (cue.stage !== 'turning') backLeg = false;
        if (cue.stage === 'turning' && !backLeg) offers.set(cue.turn, (offers.get(cue.turn) ?? 0) + 1);
        lastStage = cue.stage;
        lastTurn = cue.turn;
      }
      let p = pose(cue, msInStage, offers.get(cue.turn) ?? 0);
      if (o.override && p) {
        const over = o.override(cue, msInStage, p);
        if (over !== undefined) p = over;
      }
      return p ? kathakBody(p) : null;
    },
  };
}
