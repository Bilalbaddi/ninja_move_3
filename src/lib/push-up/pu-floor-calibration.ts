/**
 * pu-floor-calibration.ts — the camera check on the mat (Push-up Test, Level
 * 2 "Kneeling Dands", on the knees; Level 3 "Full Dands", on the toes).
 *
 * Code X p.159 (Build Spec B5 L2): "On the mat, hands under the shoulders,
 * knees on the mat, ankles crossed"; "Place the phone on the floor 2 m from
 * the mat, side-on, landscape"; "body straight from head to knees".
 *
 * The checks, in the order they are asked for:
 *   1 phone on its side   — the camera picture is wider than it is tall;
 *   2 body in view        — the near shoulder, elbow, wrist, hip and knee
 *                           seen, inside the picture;
 *   3 side-on             — the shoulders seen nearly one behind the other;
 *   4 distance            — the trunk a sensible share of the picture;
 *   5 hands under the shoulders — the near hand below the shoulder, the arm
 *                           close to upright, the body leaning on it (not
 *                           kneeling up);
 *   6 knees on the mat    — the knee the lowest point of the body, at the
 *                           level of the hands on the floor;
 *   7 arms straight       — the near elbow straight;
 *   8 body straight       — shoulder, hip and knee nearly in line.
 *
 * On the toes (Level 3; Code X p.159: "On the mat, hands under the
 * shoulders, on the toes"; Build Spec B5: "body straight from head to
 * heels"), check 6 is "on the toes" instead: the knee lifted off the mat, at
 * least TOES_KNEE_UP_TR of the trunk above the hands, and, when the camera
 * sees the ankle, the leg straight at the knee.
 *
 * "Ankles crossed" is part of the CSEP set-up and is said on screen; the
 * camera reads feet partly (Build Spec A8), so it is not checked [added].
 * The thresholds are mine [added]: the source gives the position, not the
 * tolerances.
 */
import {
  ARM_IDX, ARM_VIS, HIP_VIS, IDX, LEG_IDX, LEG_VIS, bodyLineDeg, elbowAngleDeg, hyp, inclineDeg, insideFrame, kneeAboveHand, kneeAngleDeg,
  nearSide, pt, trunkLen, vis,
  type ArmSide, type Lm, type PuSupport, type VisibleFrame,
} from './pu-geometry';

/** The camera picture must be at least this much wider than tall. */
export const FLOOR_LANDSCAPE_MIN = 1.05;
const FRAME_MARGIN = 0.012;
/** Side-on: the gap across the shoulders at most this share of the trunk. */
export const FLOOR_SIDE_ON_TR = 0.5;
/** Trunk as a share of the picture's height. Lying down the body runs across the picture, so it may be bigger than standing. */
export const FLOOR_TRUNK_MIN = 0.12;
export const FLOOR_TRUNK_MAX = 0.5;
/** Hands under the shoulders: the wrist below the shoulder by at least this share of the arm's length… */
export const HAND_DROP_ARM = 0.6;
/** …and at most this share of the trunk in front of or behind it. */
export const HAND_UNDER_TR = 0.6;
/** Leaning on the hands, not kneeling up: the line from the knee up to the shoulder at most this steep. */
export const LEAN_MAX_DEG = 62;
/**
 * Knees on the mat: the knee within this share of the trunk of the hands'
 * level (both on the floor; on the toes the knee is about 0.4 of the trunk
 * up)…
 */
export const KNEE_FLOOR_TR = 0.28;
/** …or the ankle no more than this share of the trunk below the knee (shins on the mat, or ankles crossed and lifted). */
export const ANKLE_BELOW_TR = 0.12;
/** On the toes: the knee at least this share of the trunk above the hands (about 0.4 in a plank, about 0 on the knees)… */
export const TOES_KNEE_UP_TR = 0.2;
/** …and, when the ankle is seen, the leg at least this straight at the knee (about 140 or less with the knees down). */
export const TOES_LEG_DEG = 148;
/** Arms straight. */
export const FLOOR_STRAIGHT_DEG = 145;
/** Body straight from head to knees: the angle at the hip at least this. */
export const FLOOR_BODY_DEG = 152;

export const MSG_F_ROTATE = 'Turn your phone on its side.';
export const MSG_F_NO_BODY = 'Stand the phone sideways on the floor, facing the side of the mat from about two metres away. Kneel on the mat side-on to it.';
export const MSG_F_ARM = 'Let the camera see your arm: kneel side-on, the arm nearer the phone straight under your shoulder.';
export const MSG_F_LEGS = 'Move the phone a little further back, so it sees you from your head to your knees.';
export const MSG_F_SIDE_ON = 'Turn so your side faces the phone: your head to one side, your knees to the other.';
export const MSG_F_CLOSER = 'Move the phone a little closer.';
export const MSG_F_BACK = 'Move the phone a little further away, so all of you is in the picture.';
export const MSG_F_HANDS = 'Hands flat on the mat under your shoulders, then lean forward onto them.';
export const MSG_F_KNEES = 'Knees on the mat, ankles crossed.';
export const MSG_F_STRAIGHT = 'Straighten your arms.';
export const MSG_F_BODY = 'Make one straight line from your head to your knees: hips not up, not down.';
export const MSG_F_HOLD = 'Hold still…';

// On the toes (Level 3).
export const MSG_T_NO_BODY = 'Stand the phone sideways on the floor, facing the side of the mat from about two metres away. Get into a plank on the mat, side-on to it.';
export const MSG_T_ARM = 'Let the camera see your arm: side-on in a plank, the arm nearer the phone straight under your shoulder.';
export const MSG_T_LEGS = 'Move the phone a little further back, so it sees you from your head to your feet.';
export const MSG_T_SIDE_ON = 'Turn so your side faces the phone: your head to one side, your feet to the other.';
export const MSG_T_TOES = 'Up on your toes, knees off the mat, legs straight.';
export const MSG_T_BODY = 'Make one straight line from your head to your heels: hips not up, not down.';

export const FLOOR_CHECK_LABELS = [
  'Phone on its side', 'Body in view', 'Side-on', 'Distance OK', 'Hands under the shoulders', 'Knees on the mat', 'Arms straight', 'Body straight',
] as const;

export const TOES_CHECK_LABELS = [
  'Phone on its side', 'Body in view', 'Side-on', 'Distance OK', 'Hands under the shoulders', 'On the toes', 'Arms straight', 'Body straight',
] as const;

/** The checks' labels for what the body rests on. */
export function floorCheckLabels(support: PuSupport = 'knees'): readonly string[] {
  return support === 'toes' ? TOES_CHECK_LABELS : FLOOR_CHECK_LABELS;
}

/** The first line of the camera check on the mat. */
export function floorFirstMessage(support: PuSupport = 'knees'): string {
  return support === 'toes' ? MSG_T_NO_BODY : MSG_F_NO_BODY;
}

/**
 * On the toes: the knee lifted off the mat and, when the ankle is seen inside
 * the picture, the leg straight. Pure; the near side's points must be seen.
 */
export function onToes(lm: readonly Lm[], aspect: number, side: ArmSide, TR: number, vf?: VisibleFrame): boolean {
  const g = LEG_IDX[side];
  if (vis(lm[g.knee]) < LEG_VIS) return false;
  if (kneeAboveHand(lm, side) < TOES_KNEE_UP_TR * TR) return false;
  const ankleIn = vis(lm[g.ankle]) >= LEG_VIS && (!vf || insideFrame(lm[g.ankle], vf, 0));
  if (!ankleIn) return true;
  const k = kneeAngleDeg(lm, aspect, side);
  return k === null || k >= TOES_LEG_DEG;
}

export interface FloorGateResult {
  checks: boolean[];
  message: string;
  side: ArmSide | null;
}

/** Run the checks on the mat, in table order. Pure. */
export function evaluateFloorGate(lm: readonly Lm[] | null, aspect: number, vf: VisibleFrame, support: PuSupport = 'knees'): FloorGateResult {
  const toes = support === 'toes';
  const checks = FLOOR_CHECK_LABELS.map(() => false);
  checks[0] = aspect >= FLOOR_LANDSCAPE_MIN;
  const noBody = toes ? MSG_T_NO_BODY : MSG_F_NO_BODY;
  if (!lm || lm.length < 33) return { checks, message: checks[0] ? noBody : MSG_F_ROTATE, side: null };

  const side = nearSide(lm);
  const a = ARM_IDX[side];
  const g = LEG_IDX[side];
  const armOk = vis(lm[a.shoulder]) >= ARM_VIS && vis(lm[a.elbow]) >= ARM_VIS && vis(lm[a.wrist]) >= ARM_VIS;
  const hipOk = vis(lm[a.hip]) >= HIP_VIS;
  const kneeOk = vis(lm[g.knee]) >= LEG_VIS;
  const need = [a.shoulder, a.elbow, a.wrist, a.hip, g.knee, ...(vis(lm[IDX.NOSE]) >= ARM_VIS ? [IDX.NOSE] : [])];
  const inFrame = need.every(i => insideFrame(lm[i], vf, FRAME_MARGIN));
  checks[1] = armOk && hipOk && kneeOk && inFrame;

  const TR = Math.max(1e-6, trunkLen(lm, aspect, side));
  const across = Math.abs(lm[IDX.L_SHOULDER].x - lm[IDX.R_SHOULDER].x) * aspect;
  checks[2] = across <= FLOOR_SIDE_ON_TR * TR;

  const visH = Math.max(1e-6, vf.y1 - vf.y0);
  const share = TR / visH;
  const tooFar = share < FLOOR_TRUNK_MIN;
  const tooNear = share > FLOOR_TRUNK_MAX;
  checks[3] = !tooFar && !tooNear;

  const arm = hyp(pt(lm[a.shoulder], aspect), pt(lm[a.elbow], aspect)) + hyp(pt(lm[a.elbow], aspect), pt(lm[a.wrist], aspect));
  const drop = lm[a.wrist].y - lm[a.shoulder].y;
  const under = Math.abs(lm[a.wrist].x - lm[a.shoulder].x) * aspect;
  const lean = kneeOk ? inclineDeg(lm[g.knee], lm[a.shoulder], aspect) : 90;
  checks[4] = armOk && drop >= HAND_DROP_ARM * arm && under <= HAND_UNDER_TR * TR && lean <= LEAN_MAX_DEG;

  // The knee on the floor: below the hip, and either level with the hands on the floor, or with the
  // shins resting or the ankles lifted behind it (on the toes the ankle is well below the knee).
  const ankleSeen = vis(lm[g.ankle]) >= LEG_VIS;
  const kneeLow = Math.abs(lm[g.knee].y - lm[a.wrist].y) <= KNEE_FLOOR_TR * TR;
  const shinUp = ankleSeen && lm[g.ankle].y <= lm[g.knee].y + ANKLE_BELOW_TR * TR;
  checks[5] = toes
    ? armOk && hipOk && kneeOk && onToes(lm, aspect, side, TR, vf)
    : armOk && hipOk && kneeOk && lm[g.knee].y > lm[a.hip].y && (kneeLow || shinUp);

  const angle = elbowAngleDeg(lm, aspect, side);
  checks[6] = armOk && angle !== null && angle >= FLOOR_STRAIGHT_DEG;

  const body = kneeOk ? bodyLineDeg(lm, aspect, side, 'knee') : null;
  checks[7] = body !== null && body >= FLOOR_BODY_DEG;

  const legs = toes ? MSG_T_LEGS : MSG_F_LEGS;
  let message = MSG_F_HOLD;
  if (!checks[0]) message = MSG_F_ROTATE;
  else if (!checks[1]) message = !hipOk ? noBody : !armOk ? (toes ? MSG_T_ARM : MSG_F_ARM) : !kneeOk || !inFrame ? (tooNear ? MSG_F_BACK : legs) : noBody;
  else if (!checks[2]) message = toes ? MSG_T_SIDE_ON : MSG_F_SIDE_ON;
  else if (!checks[3]) message = tooFar ? MSG_F_CLOSER : MSG_F_BACK;
  else if (!checks[4]) message = MSG_F_HANDS;
  else if (!checks[5]) message = toes ? MSG_T_TOES : MSG_F_KNEES;
  else if (!checks[6]) message = MSG_F_STRAIGHT;
  else if (!checks[7]) message = toes ? MSG_T_BODY : MSG_F_BODY;
  return { checks, message, side };
}
