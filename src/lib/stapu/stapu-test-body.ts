/**
 * stapu-test-body.ts — a synthetic front-view body for tests and the preview
 * page. Pure; every landmark at visibility 1 unless overridden.
 *
 * Proportions in frame-height units: thigh = shin = LL / 2, hip width 0.22 LL,
 * shoulder width 0.40 LL, trunk 0.60 LL. Feet are placed relative to their own
 * hip's resting spot, so a hip shift leaves the feet planted.
 */
import { IDX, type Lm, type LegSide } from './stapu-geometry';

export const TEST_ASPECT = 9 / 16;
export const TEST_HW_LL = 0.22;
export const TEST_SW_LL = 0.4;
export const TEST_TR_LL = 0.6;
/** Toe point below the ankle, LL. */
const TOE_DROP_LL = 0.05;

export interface StapuFootPose {
  /** Sideways offset from its own hip's resting spot, LL, positive outward. */
  side?: number;
  /** Lift above the floor, LL. */
  lift?: number;
}

export interface StapuWristPose {
  /** Offset from its own hip, SW, positive outward. */
  dx?: number;
  dy?: number;
}

export interface StapuBodyPose {
  /** Hip mid-point x, normalised. */
  hipX?: number;
  /** Ankle y at floor level, normalised. */
  floorY?: number;
  /** Leg length, frame-height units. */
  legLen?: number;
  /** Frame w / h. */
  aspect?: number;
  /** +1 when anatomical left sits at larger raw x. */
  leftDir?: 1 | -1;
  leftFoot?: StapuFootPose;
  rightFoot?: StapuFootPose;
  leftWrist?: StapuWristPose;
  rightWrist?: StapuWristPose;
  /** Hip (and upper body) shift sideways, LL, positive toward anatomical left. */
  hipShift?: number;
  /** Shoulders sideways from the hips, TR, positive toward anatomical left. */
  trunkLean?: number;
  /** Extra drop of one hip, LL (positive lowers the left hip). */
  hipTilt?: number;
  /** Per-landmark visibility overrides. */
  visibility?: Partial<Record<number, number>>;
}

export function stapuBody(pose: StapuBodyPose = {}): Lm[] {
  const {
    hipX = 0.5,
    floorY = 0.85,
    legLen: LL = 0.25,
    aspect = TEST_ASPECT,
    leftDir = 1,
    leftFoot = {},
    rightFoot = {},
    leftWrist = { dx: 0.12 },
    rightWrist = { dx: 0.12 },
    hipShift = 0,
    trunkLean = 0,
    hipTilt = 0,
    visibility = {},
  } = pose;

  // Frame-height units → normalised x along the anatomical-left direction.
  const nx = (d: number) => (d / aspect) * leftDir;
  const SW = TEST_SW_LL * LL;
  const TR = TEST_TR_LL * LL;
  const hipY = floorY - LL;
  const sideSign = (s: LegSide) => (s === 'left' ? 1 : -1);

  const lm: Lm[] = Array.from({ length: 33 }, () => ({ x: hipX, y: hipY, z: 0, visibility: 1 }));

  const restHipX = (s: LegSide) => hipX + nx(sideSign(s) * (TEST_HW_LL * LL) / 2);
  const shift = nx(hipShift * LL);
  const lean = nx(trunkLean * TR);

  for (const s of ['left', 'right'] as const) {
    const sg = sideSign(s);
    const foot = s === 'left' ? leftFoot : rightFoot;
    const wrist = s === 'left' ? leftWrist : rightWrist;
    const hx = restHipX(s) + shift;
    const hy = hipY + (s === 'left' ? hipTilt * LL : 0);
    const ax = restHipX(s) + nx(sg * (foot.side ?? 0) * LL);
    const ay = floorY - (foot.lift ?? 0) * LL;
    const iHip = s === 'left' ? IDX.L_HIP : IDX.R_HIP;
    const iKnee = s === 'left' ? IDX.L_KNEE : IDX.R_KNEE;
    const iAnk = s === 'left' ? IDX.L_ANKLE : IDX.R_ANKLE;
    const iToe = s === 'left' ? IDX.L_TOE : IDX.R_TOE;
    const iHeel = s === 'left' ? 29 : 30;
    const iSh = s === 'left' ? IDX.L_SHOULDER : IDX.R_SHOULDER;
    const iWr = s === 'left' ? IDX.L_WRIST : IDX.R_WRIST;
    const iEl = s === 'left' ? 13 : 14;

    lm[iHip] = { x: hx, y: hy, z: 0, visibility: 1 };
    lm[iKnee] = { x: (hx + ax) / 2, y: (hy + ay) / 2, z: 0, visibility: 1 };
    lm[iAnk] = { x: ax, y: ay, z: 0, visibility: 1 };
    lm[iHeel] = { x: ax, y: ay + 0.02 * LL, z: 0, visibility: 1 };
    lm[iToe] = { x: ax + nx(sg * 0.02 * LL), y: ay + TOE_DROP_LL * LL, z: -0.05, visibility: 1 };
    const sx = hipX + shift + lean + nx(sg * SW / 2);
    lm[iSh] = { x: sx, y: hipY - TR, z: 0, visibility: 1 };
    const wx = hx + nx(sg * (wrist.dx ?? 0) * SW);
    const wy = hy + (wrist.dy ?? 0) * SW;
    lm[iWr] = { x: wx, y: wy, z: 0, visibility: 1 };
    lm[iEl] = { x: (sx + wx) / 2 + nx(sg * 0.12 * LL), y: (hipY - TR + wy) / 2, z: 0, visibility: 1 };
    // Hand points ride with the wrist.
    for (const h of s === 'left' ? [17, 19, 21] : [18, 20, 22]) lm[h] = { x: wx, y: wy + 0.01, z: 0, visibility: 1 };
  }

  const noseX = hipX + shift + lean;
  const noseY = hipY - TR - 0.3 * LL;
  for (let i = 0; i <= 10; i++) lm[i] = { x: noseX, y: noseY - (i === 0 ? 0 : 0.01), z: 0, visibility: 1 };

  for (const [k, v] of Object.entries(visibility)) {
    const i = Number(k);
    if (lm[i] && v !== undefined) lm[i].visibility = v;
  }
  return lm;
}

/** Feet-under-hips gap at rest, LL: what g reads with both feet planted. */
export const TEST_REST_G = TEST_HW_LL;

/** The left foot's `side` offset that puts it at signed gap `g` from a planted right foot. */
export function leftSideForGap(g: number): number {
  return g - TEST_HW_LL;
}

const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/**
 * Level 2's script: twelve 3-second reaches per leg, (box, gap in LL). This
 * body clears five side boxes and three cross boxes on each leg, then misses
 * twice at each next distance, with no slip.
 */
const L2_SLOTS: readonly (readonly ['side' | 'cross', number])[] = [
  ['side', 0.45], ['cross', 0.45], ['side', 0.55], ['cross', 0.55], ['side', 0.65], ['cross', 0.65],
  ['side', 0.75], ['cross', 0.65], ['side', 0.85], ['cross', 0.65], ['side', 0.85], ['side', 0.85],
];
const L2_SLOT_MS = 3000;
const L2_LEG_MS = L2_SLOTS.length * L2_SLOT_MS;
const L2_SWITCH_MS = 8000;

/** One Level 2 slot: rest, out (lifted), 150 ms on the floor at the gap, back, rest. */
function l2Slot(local: number, foot: LegSide, aspect: number): Lm[] {
  const [box, gap] = L2_SLOTS[Math.floor(local / L2_SLOT_MS)];
  const u = (local % L2_SLOT_MS) / L2_SLOT_MS;
  const target = box === 'side' ? gap : -gap;
  const touch = 150 / L2_SLOT_MS;
  let g = TEST_REST_G;
  let lift = 0;
  if (u >= 0.2 && u < 0.4) {
    const k = ease((u - 0.2) / 0.2);
    g = TEST_REST_G + (target - TEST_REST_G) * k;
    lift = 0.12 * Math.sin(Math.PI * k);
  } else if (u >= 0.4 && u < 0.4 + touch) {
    g = target;
  } else if (u >= 0.4 + touch && u < 0.6 + touch) {
    const k = ease((u - 0.4 - touch) / 0.2);
    g = target + (TEST_REST_G - target) * k;
    lift = 0.12 * Math.sin(Math.PI * k);
  }
  const pose = { side: leftSideForGap(g), lift };
  return stapuBody(foot === 'left' ? { aspect, leftFoot: pose } : { aspect, rightFoot: pose });
}

function stapuDemoFrameL2(tMs: number, aspect: number): Lm[] {
  if (tMs < 5000) return stapuBody({ aspect });
  let local = tMs - 5000;
  if (local < L2_LEG_MS) return l2Slot(local, 'left', aspect);
  local -= L2_LEG_MS;
  if (local < L2_SWITCH_MS) return stapuBody({ aspect });
  local -= L2_SWITCH_MS;
  if (local < L2_LEG_MS) return l2Slot(local, 'right', aspect);
  return stapuBody({ aspect });
}

/** Level 3's script timing: ten 5-second hop slots per leg. */
const L3_SLOT_MS = 5000;
const L3_SLOTS = 10;
const L3_LEG_ONE_AT = 5000;
const L3_LEG_TWO_AT = 63000;
/** The free foot, in the air: a little behind and well off the floor. */
const L3_FREE_UP: StapuFootPose = { side: -0.05, lift: 0.35 };

/** A body hopping on `stand`, moved `shift` LL toward the free leg's side. */
function l3Body(stand: LegSide, shift: number, hopLift: number, free: StapuFootPose, aspect: number): Lm[] {
  const LL = 0.25;
  // leftDir is +1: the left foot's own side is +x, the right foot's is -x.
  const own = stand === 'right' ? 1 : -1;
  const hopFoot = { side: 0, lift: hopLift };
  return stapuBody({
    aspect,
    hipX: 0.5 + (own * shift * LL) / aspect,
    ...(stand === 'right' ? { rightFoot: hopFoot, leftFoot: free } : { leftFoot: hopFoot, rightFoot: free }),
  });
}

/**
 * One Level 3 slot: wait 1.0 s at the centre, hop out 0.3 s (the body moves
 * 0.5 LL, the hopping ankle rises 0.12 LL), still 2.6 s, hop back 0.3 s,
 * rest 0.8 s. In the fourth slot the free foot touches down for half a second
 * during the hold.
 */
function l3Slot(local: number, stand: LegSide, aspect: number): Lm[] {
  const slot = Math.floor(local / L3_SLOT_MS);
  const s = (local % L3_SLOT_MS) / 1000;
  const target = slot % 2 === 0 ? 0.5 : -0.5;
  let shift = 0;
  let lift = 0;
  let free = L3_FREE_UP;
  if (s >= 1 && s < 1.3) {
    const k = (s - 1) / 0.3;
    shift = target * ease(k);
    lift = 0.12 * Math.sin(Math.PI * k);
  } else if (s >= 1.3 && s < 3.9) {
    shift = target;
    if (slot === 3 && s >= 2.3 && s < 2.8) free = { side: 0, lift: 0 };
  } else if (s >= 3.9 && s < 4.2) {
    const k = (s - 3.9) / 0.3;
    shift = target * (1 - ease(k));
    lift = 0.12 * Math.sin(Math.PI * k);
  }
  return l3Body(stand, shift, lift, free, aspect);
}

/** Both feet down, then the free foot lifting over the last half second before `liftAt`. */
function l3Lift(tMs: number, liftAt: number, stand: LegSide, aspect: number): Lm[] {
  const k = Math.max(0, Math.min(1, (tMs - (liftAt - 500)) / 500));
  return l3Body(stand, 0, 0, { side: -0.05 * k, lift: 0.35 * ease(k) }, aspect);
}

function stapuDemoFrameL3(tMs: number, aspect: number): Lm[] {
  if (tMs < L3_LEG_ONE_AT) return l3Lift(tMs, L3_LEG_ONE_AT, 'right', aspect);
  if (tMs < L3_LEG_ONE_AT + L3_SLOTS * L3_SLOT_MS) return l3Slot(tMs - L3_LEG_ONE_AT, 'right', aspect);
  if (tMs < L3_LEG_TWO_AT) return l3Lift(tMs, L3_LEG_TWO_AT, 'left', aspect);
  if (tMs < L3_LEG_TWO_AT + L3_SLOTS * L3_SLOT_MS) return l3Slot(tMs - L3_LEG_TWO_AT, 'left', aspect);
  return stapuBody({ aspect });
}

/**
 * A scripted performance for the preview page.
 * Level 1: 5 s standing still with hands on hips, then a loop of a side tap
 * and a cross tap with the left foot, 3 s each. The hands leave the hips once,
 * on the fourth tap.
 * Level 2: 5 s still, twelve reaches with the left foot, 8 s still, the same
 * twelve with the right foot, then still.
 * Level 3: both feet down for 4.5 s, lift the left foot, ten hops on the right
 * leg from 5 s (the free-side box, then the standing-side box, in turn), both
 * feet down, lift the right foot, the same ten on the left leg from 63 s, then
 * still. The free foot touches down once, in the fourth hop's hold.
 */
export function stapuDemoFrame(level: 1 | 2 | 3, tMs: number, aspect: number = TEST_ASPECT): Lm[] {
  if (level === 3) return stapuDemoFrameL3(tMs, aspect);
  if (level === 2) return stapuDemoFrameL2(tMs, aspect);
  if (tMs < 5000) return stapuBody({ aspect });
  const local = tMs - 5000;
  const tap = Math.floor(local / 3000);
  const u = (local % 3000) / 3000;
  const target = tap % 2 === 0 ? 0.52 : -0.52;
  // 0-0.2 rest, 0.2-0.4 out, 0.4-0.5 on the box, 0.5-0.7 back, 0.7-1 rest.
  let g = TEST_REST_G;
  let lift = 0;
  if (u >= 0.2 && u < 0.4) {
    const k = ease((u - 0.2) / 0.2);
    g = TEST_REST_G + (target - TEST_REST_G) * k;
    lift = 0.2 * Math.sin(Math.PI * k);
  } else if (u >= 0.4 && u < 0.5) {
    g = target;
  } else if (u >= 0.5 && u < 0.7) {
    const k = ease((u - 0.5) / 0.2);
    g = target + (TEST_REST_G - target) * k;
    lift = 0.2 * Math.sin(Math.PI * k);
  }
  const handsOff = tap === 3 && u >= 0.25 && u < 0.6;
  return stapuBody({
    aspect,
    leftFoot: { side: leftSideForGap(g), lift },
    leftWrist: handsOff ? { dx: 0.9, dy: -0.3 } : { dx: 0.12 },
  });
}
