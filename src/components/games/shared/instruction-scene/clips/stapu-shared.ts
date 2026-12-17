/**
 * Stapu Champion, shared by all three levels: the body standing on one leg,
 * hands on hips, and the free foot reaching out to a chalk box and back.
 * Level 1 (`stapu-champion-l1.ts`) builds its taps from these pieces; Levels 2
 * and 3 reuse them and add their own paths.
 *
 * ── HOW THE BODY IS MOVED (the technique of `bhangra-kickback.ts`) ──
 *
 * A posed joint's orientation is ABSOLUTE in the body's standing frame
 * (`clip-types.ts`), and there is no IK at run time. So every leg here is
 * solved offline on the real rig (a throwaway solver, not kept;
 * `__tests__/stapu-champion-l1-physical-rules` re-measures the result) and
 * stored as joint angles:
 *
 *   - a leg is placed by its hip, knee and ankle as a true hinge: the thigh
 *     and shin share one knee axis, perpendicular to the plane of hip, knee
 *     and ankle, and the knee points where the foot points;
 *   - a planted foot keeps its ankle on its spot and stays flat
 *     (`STAPU_ANKLE_FLAT` / `STAPU_ANKLE_TWIST`, measured for the Bhangra
 *     Kickback), whatever the pelvis does above it;
 *   - the pelvis moves only by `rootShift` (sideways) and `rootDrop` (down).
 *     The trunk, neck and head are never posed, so the trunk is upright and
 *     level by construction, and the hands, solved once onto the hips, stay
 *     there through every shift and dip.
 *
 * ── THE TABLES ──
 *
 * All rows are written for the body standing on her RIGHT leg, tapping with
 * her LEFT foot. Standing on the left mirrors them: the same numbers go on
 * the other side's joints (the solver mirrors abduction and twist), and the
 * shift changes sign.
 *
 *   STAPU_HANDS_ON_HIPS  the left arm: palm on the side of the pelvis at
 *                        the crest, fingers forward and down, elbow out to
 *                        the side and a little back (elbow 87 degrees, wrist
 *                        extended 39). The palm sits 4 mm off the skin; no
 *                        part of the hand or forearm passes more than 1 mm
 *                        into it (the skin's own folds).
 *   STAPU_WEIGHT_SHIFT   both feet flat while the pelvis travels over the
 *                        right foot, knees soft at 176 degrees.
 *   STAPU_STANDING_DIP   the right leg, foot planted, as the pelvis lowers
 *                        at full shift: knee 176 to 128 degrees.
 *   STAPU_FREE_PATHS     the left leg along each movement: LIFT off the
 *                        floor, SETTLE to rest the toes at home, DOWN to set
 *                        the foot flat again, SIDE and CROSS out to the
 *                        boxes. Each row is [hip flex, abduct, twist, knee
 *                        flex, abduct, twist, ankle flex], with the drop of
 *                        the pelvis at that point of the path.
 *
 * Rows are evenly spaced along each path and read with a Catmull-Rom curve
 * whose end rows are extrapolated, not repeated (repeated ends let a foot
 * dip: see the Zanskar clip).
 *
 * ── ONE TAP (Section 2 of the brief) ──
 *
 *   LIT     the box lights; the foot is home, toes resting. A short beat.
 *   REACH   the foot lifts and travels out; the standing knee bends and the
 *           pelvis lowers, level, over the standing foot.
 *   TOUCH   toes in the box, heel up, held briefly.
 *   RETURN  the reach in reverse.
 *   HOME    toes resting beside the standing foot until the next box lights.
 *
 * The cross reach first carries the foot forward, then across in front of
 * the standing foot and shin, then down; the free knee rises so the shin
 * passes in front of the standing knee (4 cm clear at the closest).
 */

import type { JointPose, Keyframe } from '../clip-types';
import type { JointId } from '../rig-map';

type Pose = Partial<Record<JointId, JointPose>>;

/** A leg, by the SUBJECT's side. */
export type StapuSide = 'L' | 'R';
/** The two Level 1 boxes. */
export type StapuBox = 'side' | 'cross';
/** The free-leg movements. */
export type StapuPath = 'lift' | 'settle' | 'down' | 'side' | 'cross';

/** Absolute ankle flexion that puts heel and ball level. Copied from `bhangra-kickback.ts` (`ANKLE_FLAT`). */
export const STAPU_ANKLE_FLAT = 7.7711;
/** Toes turned in from the rig's 12-degree toe-out to about 6. Copied from `bhangra-kickback.ts` (`ANKLE_TWIST`). */
export const STAPU_ANKLE_TWIST = -8;

/** How far the pelvis travels over the standing foot, fraction of height (9.4 cm). */
export const STAPU_SHIFT = 0.055;
/** The two-foot start: knees soft at 176, soles on the floor. */
export const STAPU_START_DROP = 0.002969;
/** Both feet flat at full shift. */
export const STAPU_TWO_FEET_DROP = 0.006206;
/** One-leg stance and home rest: standing knee 174. */
export const STAPU_STANCE_DROP = 0.006565;
/**
 * Every pose stands this much higher than solved (1 mm, fraction of height):
 * the skinned sole bends a fraction of a millimetre below its bones.
 */
export const STAPU_FLOOR_CLEAR = 0.0006;

/** The left arm on the hip, [flex, abduct, twist] per joint. The right mirrors it. */
export const STAPU_HANDS_ON_HIPS = Object.freeze({
  shoulder: Object.freeze([-40.644, -40.445, -45.009]),
  elbow: Object.freeze([27.265, -58.92, -33.288]),
  wrist: Object.freeze([36.428, -28.696, -20.115]),
});

/** Either leg in the two-foot start: [hip flex, abduct, twist, knee flex, abduct, twist]. */
export const STAPU_START_LEG: readonly number[] = Object.freeze([13.515, -2.101, 7.084, -9.575, -2.053, 7.08]);

/**
 * Both feet planted while the pelvis shifts, evenly from 0 to `STAPU_SHIFT`:
 * [drop, standing leg (6), free leg (6)].
 */
export const STAPU_WEIGHT_SHIFT: readonly (readonly number[])[] = Object.freeze([
  [0.002969, 13.515, -2.101, 7.084, -9.575, -2.053, 7.08, 13.515, -2.101, 7.084, -9.575, -2.053, 7.08],
  [0.003059, 13.374, -3.243, 7.348, -9.435, -3.179, 7.265, 13.651, -0.957, 6.814, -9.712, -0.925, 6.889],
  [0.003327, 13.229, -4.385, 7.607, -9.292, -4.306, 7.444, 13.781, 0.189, 6.538, -9.844, 0.204, 6.694],
  [0.003776, 13.078, -5.526, 7.861, -9.145, -5.432, 7.619, 13.905, 1.336, 6.257, -9.972, 1.335, 6.493],
  [0.004405, 12.923, -6.667, 8.109, -8.995, -6.559, 7.788, 14.024, 2.487, 5.971, -10.097, 2.468, 6.286],
  [0.005214, 12.763, -7.809, 8.352, -8.842, -7.687, 7.951, 14.137, 3.64, 5.679, -10.217, 3.604, 6.075],
  [0.006206, 12.598, -8.952, 8.589, -8.687, -8.816, 8.109, 14.244, 4.797, 5.381, -10.332, 4.743, 5.858],
]);

/** The standing leg at full shift, by pelvis drop, evenly from `lo` to `hi`. */
export const STAPU_STANDING_DIP = Object.freeze({
  lo: 0.005206,
  hi: 0.050683,
  rows: Object.freeze([
    [10.705, -8.876, 8.353, -10.708, -8.858, 8.352],
    [16.961, -9.168, 9.154, -4.024, -8.758, 7.558],
    [20.06, -9.381, 9.587, -0.695, -8.772, 7.167],
    [22.362, -9.575, 9.931, 1.788, -8.811, 6.872],
    [24.278, -9.762, 10.235, 3.862, -8.864, 6.622],
    [25.956, -9.946, 10.516, 5.684, -8.926, 6.397],
    [27.466, -10.129, 10.784, 7.329, -8.995, 6.189],
    [28.85, -10.314, 11.042, 8.842, -9.07, 5.993],
    [30.135, -10.5, 11.293, 10.251, -9.15, 5.805],
    [31.34, -10.689, 11.541, 11.577, -9.234, 5.623],
    [32.478, -10.881, 11.787, 12.832, -9.323, 5.446],
    [33.559, -11.075, 12.032, 14.029, -9.416, 5.272],
    [34.59, -11.274, 12.277, 15.174, -9.513, 5.101],
  ] as readonly (readonly number[])[]),
});

interface FreePath {
  /** Pelvis drop along the path. */
  readonly drops: readonly number[];
  /** [hip flex, abduct, twist, knee flex, abduct, twist, ankle flex]. */
  readonly rows: readonly (readonly number[])[];
}

/**
 * The free leg along each movement, evenly spaced from start to end.
 *
 *   lift    planted flat → sole 6+ cm off the floor, knee bent, foot a
 *           little behind (the one-leg stance).
 *   settle  stance → home: toes resting on the floor where they stood,
 *           heel 10 degrees up.
 *   down    home → planted flat: the heel lowers about the toes.
 *   side    home → side box: ankle half a leg out (g 0.50 in the phone's
 *           view), toes on the chalk, heel up 25 degrees; the standing
 *           knee bends to 157.
 *   cross   home → cross box: forward first, then across in front of the
 *           standing foot (g −0.48), toes on the chalk 10 cm ahead of the
 *           standing toes, heel up 45 degrees; the standing knee bends to
 *           131 (see the clip's header for why).
 */
export const STAPU_FREE_PATHS: Readonly<Record<StapuPath, FreePath>> = Object.freeze({
  lift: {
    drops: [0.006206, 0.006213, 0.006232, 0.006262, 0.006299, 0.006341, 0.006385, 0.00643, 0.006472, 0.006509, 0.006538, 0.006558, 0.006565],
    rows: [
      [14.244, 4.797, 5.379, -10.332, 4.743, 5.856, 7.771],
      [16.476, 4.891, 4.959, -7.842, 4.75, 6.019, 7.771],
      [19.628, 5.096, 4.157, -4.164, 4.83, 6.091, 7.771],
      [22.598, 5.378, 3.148, -0.502, 4.987, 5.986, 7.771],
      [25.288, 5.716, 1.99, 3.01, 5.206, 5.746, 7.672],
      [27.677, 6.094, 0.737, 6.317, 5.473, 5.416, 6.66],
      [29.76, 6.49, -0.553, 9.376, 5.769, 5.038, 4.797],
      [31.534, 6.885, -1.821, 12.14, 6.08, 4.649, 2.388],
      [33, 7.256, -3.004, 14.56, 6.384, 4.28, -0.264],
      [34.16, 7.582, -4.038, 16.578, 6.662, 3.958, -2.856],
      [35.009, 7.84, -4.858, 18.124, 6.89, 3.705, -5.083],
      [35.539, 8.011, -5.399, 19.122, 7.045, 3.54, -6.642],
      [35.725, 8.072, -5.594, 19.479, 7.101, 3.481, -7.229],
    ],
  },
  settle: {
    drops: [0.006565, 0.006565, 0.006565, 0.006565, 0.006565, 0.006565, 0.006565, 0.006565, 0.006565, 0.006565, 0.006565, 0.006565, 0.006565],
    rows: [
      [35.725, 8.072, -5.594, 19.479, 7.101, 3.481, -7.229],
      [35.616, 8.015, -5.544, 19.196, 7.045, 3.42, -7.131],
      [35.305, 7.855, -5.404, 18.407, 6.891, 3.253, -6.859],
      [34.806, 7.617, -5.192, 17.192, 6.665, 3.007, -6.448],
      [34.128, 7.322, -4.926, 15.627, 6.393, 2.706, -5.933],
      [33.278, 6.992, -4.623, 13.785, 6.099, 2.375, -5.348],
      [32.272, 6.648, -4.298, 11.742, 5.803, 2.032, -4.729],
      [31.134, 6.31, -3.969, 9.583, 5.522, 1.696, -4.11],
      [29.913, 5.995, -3.651, 7.409, 5.272, 1.38, -3.525],
      [28.687, 5.721, -3.362, 5.349, 5.062, 1.1, -3.01],
      [27.58, 5.504, -3.124, 3.578, 4.903, 0.871, -2.599],
      [26.766, 5.361, -2.96, 2.326, 4.802, 0.715, -2.327],
      [26.453, 5.309, -2.899, 1.854, 4.766, 0.658, -2.229],
    ],
  },
  down: {
    drops: [0.006565, 0.006558, 0.006538, 0.006509, 0.006472, 0.00643, 0.006385, 0.006341, 0.006299, 0.006262, 0.006232, 0.006213, 0.006206],
    rows: [
      [26.453, 5.309, -2.899, 1.854, 4.766, 0.658, -2.229],
      [26.316, 5.299, -2.748, 1.732, 4.763, 0.774, -2.032],
      [25.928, 5.273, -2.329, 1.384, 4.754, 1.094, -1.488],
      [25.32, 5.233, -1.693, 0.831, 4.742, 1.574, -0.666],
      [24.513, 5.184, -0.892, 0.081, 4.729, 2.17, 0.364],
      [23.524, 5.129, 0.024, -0.859, 4.717, 2.835, 1.533],
      [22.368, 5.071, 1.007, -1.983, 4.707, 3.526, 2.771],
      [21.055, 5.013, 2.007, -3.287, 4.7, 4.195, 4.01],
      [19.598, 4.954, 2.977, -4.762, 4.699, 4.797, 5.179],
      [18.007, 4.899, 3.868, -6.397, 4.703, 5.288, 6.209],
      [16.303, 4.847, 4.63, -8.171, 4.715, 5.623, 7.03],
      [14.758, 4.807, 5.185, -9.793, 4.734, 5.79, 7.574],
      [14.244, 4.797, 5.379, -10.332, 4.743, 5.856, 7.771],
    ],
  },
  side: {
    drops: [0.006565, 0.006739, 0.007219, 0.007944, 0.008853, 0.009884, 0.010977, 0.012069, 0.013101, 0.01401, 0.014735, 0.015215, 0.015388],
    rows: [
      [26.453, 5.309, -2.899, 1.854, 4.766, 0.658, -2.229],
      [33.448, 6.138, -4.168, 9.306, 5.201, 1.607, -2.524],
      [35.9, 6.783, -4.85, 11.966, 5.629, 2.025, -3.34],
      [37.255, 8.624, -6.159, 13.674, 7.077, 2.597, -4.573],
      [37.701, 11.513, -8.044, 14.635, 9.421, 3.357, -6.118],
      [37.269, 14.992, -10.163, 14.847, 12.331, 4.184, -7.871],
      [36.024, 18.545, -12.101, 14.308, 15.435, 4.884, -9.729],
      [34.137, 21.714, -13.505, 13.1, 18.369, 5.265, -11.587],
      [31.872, 24.173, -14.19, 11.394, 20.824, 5.218, -13.34],
      [29.544, 25.73, -14.158, 9.431, 22.556, 4.755, -14.885],
      [27.47, 26.253, -13.535, 7.467, 23.359, 4.004, -16.118],
      [25.643, 25.637, -12.37, 5.454, 23.107, 3.03, -16.934],
      [18.336, 23.231, -8.002, -2.654, 22.037, -0.71, -17.229],
    ],
  },
  cross: {
    drops: [0.006565, 0.006565, 0.010635, 0.025418, 0.04127, 0.047741, 0.047741, 0.047741, 0.047741, 0.047741, 0.047741, 0.047741, 0.047741],
    rows: [
      [26.453, 5.309, -2.899, 1.854, 4.766, 0.658, -2.229],
      [38.098, 6.85, -5.173, 11.677, 5.477, 1.956, -2.918],
      [47.814, 8.854, -7.829, 10.543, 5.805, 1.873, -4.821],
      [59.945, 12.094, -12.087, 5.419, 5.453, 1.146, -7.698],
      [71.105, -0.9, -2.097, -0.403, -1.249, -0.724, -11.303],
      [72.762, -32.396, 20.642, -4.968, -10.29, -7.529, -15.394],
      [69.283, -47.516, 22.397, -14.342, -16.797, -17.104, -19.729],
      [68.497, -44.711, 5.277, -27.142, -17.997, -27.628, -24.063],
      [71.165, -30.974, -19.088, -34.039, -12.684, -40.453, -28.155],
      [73.311, -18.306, -37.853, -32.931, -7.31, -50.34, -31.76],
      [71.89, -18.584, -39.523, -31.465, -7.763, -52.042, -34.636],
      [68.329, -18.311, -41.199, -31.473, -8.784, -52.615, -36.54],
      [55.447, -12.582, -48.362, -40.032, -9.708, -52.027, -37.229],
    ],
  },
});

/**
 * The rig and the phone, in metres, in the body's own frame standing on the
 * floor in the two-foot start (her left +X, anterior +Z, floor y = 0, the
 * pelvis centred on x = 0). Measured on the real rig.
 */
export const STAPU_RIG = Object.freeze({
  /** Ankle joints of the planted feet. */
  ankleZ: 0.11339,
  ankleX: 0.08528,
  /** The hip joints' depth. */
  hipZ: 0.11939,
  /** Leg length, hip-knee plus knee-ankle, 3D. */
  legLength: 0.79766,
});

/**
 * The phone the activity reads: upright, 3 m in front of her hips, at about
 * hip height, centred on her start. Measures are in the phone's own image,
 * the way `stapu-geometry.ts` takes them.
 */
export const STAPU_PHONE = Object.freeze({ distance: 3, height: 0.9 });

/** A point as the phone sees it: x toward her left, y down, in focal units. */
export function phoneView(p: { x: number; y: number; z: number }): { x: number; y: number } {
  const camZ = STAPU_RIG.hipZ + STAPU_PHONE.distance;
  return { x: p.x / (camZ - p.z), y: (STAPU_PHONE.height - p.y) / (camZ - p.z) };
}

/** The x, in metres at depth `z`, that the phone sees at screen x `sx` (focal units). */
export function phoneX(sx: number, z: number): number {
  return sx * (STAPU_RIG.hipZ + STAPU_PHONE.distance - z);
}

// ── Pose building ──────────────────────────────────────────────────────

function smooth(u: number): number {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
}

/** Catmull-Rom through evenly spaced rows at `u` in [0, 1]; end rows extrapolated. */
export function stapuCurve(rows: readonly (readonly number[])[], u: number): number[] {
  const n = rows.length - 1;
  const x = Math.max(0, Math.min(1, u)) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const f = x - i;
  const at = (k: number): readonly number[] => {
    if (k < 0) return rows[0].map((v, c) => 2 * v - rows[1][c]);
    if (k > n) return rows[n].map((v, c) => 2 * v - rows[n - 1][c]);
    return rows[k];
  };
  const p0 = at(i - 1); const p1 = at(i); const p2 = at(i + 1); const p3 = at(i + 2);
  return p1.map((_, c) => 0.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * f
    + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * f * f + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * f * f * f));
}

const other = (s: StapuSide): StapuSide => (s === 'L' ? 'R' : 'L');
const FLAT: JointPose = Object.freeze({ flex: STAPU_ANKLE_FLAT, twist: STAPU_ANKLE_TWIST });

function leg(side: StapuSide, r: readonly number[], ankleFlex = STAPU_ANKLE_FLAT): Pose {
  return {
    [`hip${side}`]: { flex: r[0], abduct: r[1], twist: r[2] },
    [`knee${side}`]: { flex: r[3], abduct: r[4], twist: r[5] },
    [`ankle${side}`]: ankleFlex === STAPU_ANKLE_FLAT ? FLAT : { flex: ankleFlex, twist: STAPU_ANKLE_TWIST },
  } as Pose;
}

/** Both hands on the hips. */
export function stapuHandsOnHips(): Pose {
  const a = STAPU_HANDS_ON_HIPS;
  const put = (s: StapuSide): Pose => ({
    [`shoulder${s}`]: { flex: a.shoulder[0], abduct: a.shoulder[1], twist: a.shoulder[2] },
    [`elbow${s}`]: { flex: a.elbow[0], abduct: a.elbow[1], twist: a.elbow[2] },
    [`wrist${s}`]: { flex: a.wrist[0], abduct: a.wrist[1], twist: a.wrist[2] },
  } as Pose);
  return { ...put('L'), ...put('R') };
}

/** A whole-body pose: joints, drop and sideways shift (`Keyframe` units). */
export interface StapuBody {
  readonly joints: Pose;
  readonly drop: number;
  readonly shift: number;
}

/** Shift toward the standing foot, signed for `standing` (+ is her left). */
export const stapuShiftFor = (standing: StapuSide, amount = STAPU_SHIFT): number => (standing === 'L' ? amount : -amount);

/** The two-foot start, hands on hips. */
export function stapuStart(): StapuBody {
  return { joints: { ...leg('L', STAPU_START_LEG), ...leg('R', STAPU_START_LEG), ...stapuHandsOnHips() }, drop: STAPU_START_DROP - STAPU_FLOOR_CLEAR, shift: 0 };
}

/** Both feet flat, the pelvis `u` of the way over the `standing` foot. */
export function stapuWeightShift(standing: StapuSide, u: number): StapuBody {
  const r = stapuCurve(STAPU_WEIGHT_SHIFT, u);
  return {
    joints: { ...leg(standing, r.slice(1, 7)), ...leg(other(standing), r.slice(7, 13)), ...stapuHandsOnHips() },
    drop: r[0] - STAPU_FLOOR_CLEAR,
    shift: stapuShiftFor(standing, STAPU_SHIFT * Math.max(0, Math.min(1, u))),
  };
}

/** The standing leg, planted, under a pelvis at full shift and `drop`. */
function standingLeg(standing: StapuSide, drop: number): Pose {
  const d = STAPU_STANDING_DIP;
  return leg(standing, stapuCurve(d.rows, (drop - d.lo) / (d.hi - d.lo)));
}

/** On one leg, the free leg `p` of the way along `path` (0 start, 1 end). */
export function stapuOneLeg(standing: StapuSide, path: StapuPath, p: number): StapuBody {
  const fp = STAPU_FREE_PATHS[path];
  const r = stapuCurve(fp.rows, p);
  const drop = stapuCurve(fp.drops.map((x) => [x]), p)[0];
  return {
    joints: { ...standingLeg(standing, drop), ...leg(other(standing), r.slice(0, 6), r[6]), ...stapuHandsOnHips() },
    drop: drop - STAPU_FLOOR_CLEAR,
    shift: stapuShiftFor(standing),
  };
}

// ── The timeline ───────────────────────────────────────────────────────

/** One tap at normal pace, ms (Section 9 of the brief; every tap the same). */
export const STAPU_TAP_MS = Object.freeze({
  /** The box lights while the foot is home; she reacts after a short beat. */
  LIT: 300,
  REACH: 560,
  /** Held still with the toes in the box. */
  TOUCH: 150,
  RETURN: 560,
  /** Toes resting at home before the next box lights. */
  HOME: 700,
});

/** Getting onto and off one leg, ms. */
export const STAPU_RUN_MS = Object.freeze({
  SHIFT: 600,
  LIFT: 500,
  SETTLE: 400,
  DOWN: 400,
  SHIFT_BACK: 600,
});

/** One tap in the clip. Every time is clip time, ms. */
export interface StapuTap {
  /** The card (chapter index) it belongs to. */
  readonly card: number;
  readonly standing: StapuSide;
  readonly box: StapuBox;
  /** The box lights. */
  readonly lit: number;
  /** The foot starts to move. */
  readonly reach: number;
  /** Toes arrive in the box. */
  readonly touch: number;
  /** Toes leave the box. */
  readonly leave: number;
  /** Toes back home, resting: the tap counts once they have settled. */
  readonly home: number;
  /** The rest is over; the next box may light. */
  readonly end: number;
}

/** One stretch on one leg: shift, lift, taps, foot down, shift back. */
export interface StapuRun {
  readonly card: number;
  readonly standing: StapuSide;
  /** Weight starts to shift. */
  readonly start: number;
  /** Pelvis over the standing foot, both feet flat. */
  readonly shifted: number;
  /** Free foot off the floor: the one-leg stance. */
  readonly lifted: number;
  /** Held still in the stance until here. */
  readonly settleFrom: number;
  /** Toes resting at home. */
  readonly settled: number;
  readonly taps: readonly StapuTap[];
  /** The heel starts to lower. */
  readonly downFrom: number;
  /** Both feet flat. */
  readonly down: number;
  /** Weight back in the middle. */
  readonly end: number;
}

/**
 * A run starting at `start`: onto `standing`, the `boxes` in order, back to
 * the middle. `holdLiftedMs` holds the stance before the toes settle.
 */
export function stapuRun(card: number, standing: StapuSide, start: number, boxes: readonly StapuBox[], holdLiftedMs = 0): StapuRun {
  const R = STAPU_RUN_MS;
  const T = STAPU_TAP_MS;
  const shifted = start + R.SHIFT;
  const lifted = shifted + R.LIFT;
  const settleFrom = lifted + holdLiftedMs;
  const settled = settleFrom + R.SETTLE;
  const taps: StapuTap[] = [];
  let t = settled;
  for (const box of boxes) {
    const lit = t;
    const reach = lit + T.LIT;
    const touch = reach + T.REACH;
    const leave = touch + T.TOUCH;
    const home = leave + T.RETURN;
    const end = home + T.HOME;
    taps.push({ card, standing, box, lit, reach, touch, leave, home, end });
    t = end;
  }
  const downFrom = t;
  const down = downFrom + R.DOWN;
  return { card, standing, start, shifted, lifted, settleFrom, settled, taps, downFrom, down, end: down + R.SHIFT_BACK };
}

/** Keys along each moving phase. */
const STEPS = 12;

function key(t: number, b: StapuBody, ease?: Keyframe['ease']): Keyframe {
  return { t, joints: b.joints, rootDrop: b.drop, rootShift: b.shift, ...(ease ? { ease } : {}) };
}

/** Keys over [t0, t1] along `at(p)`, p eased 0 to 1 by smoothstep. */
function sweep(t0: number, t1: number, at: (p: number) => StapuBody, steps = STEPS): Keyframe[] {
  const out: Keyframe[] = [];
  for (let i = 1; i <= steps; i += 1) {
    const s = i / steps;
    out.push(key(t0 + (t1 - t0) * s, at(smooth(s)), 'linear'));
  }
  return out;
}

/** The keys of a run, from its start (which must already hold the start pose) to its end. */
export function stapuRunKeys(run: StapuRun): Keyframe[] {
  const s = run.standing;
  const keys: Keyframe[] = [
    // SHIFT: the pelvis over the standing foot, both feet flat.
    ...sweep(run.start, run.shifted, (p) => stapuWeightShift(s, p)),
    // LIFT: the free foot leaves the floor.
    ...sweep(run.shifted, run.lifted, (p) => stapuOneLeg(s, 'lift', p)),
  ];
  if (run.settleFrom > run.lifted) keys.push(key(run.settleFrom, stapuOneLeg(s, 'lift', 1)));
  // SETTLE: the toes come to rest at home.
  keys.push(...sweep(run.settleFrom, run.settled, (p) => stapuOneLeg(s, 'settle', p)));
  for (const tap of run.taps) {
    const path: StapuPath = tap.box;
    // LIT: still at home.
    keys.push(key(tap.reach, stapuOneLeg(s, path, 0)));
    // REACH, TOUCH (held), RETURN, HOME (held).
    keys.push(...sweep(tap.reach, tap.touch, (p) => stapuOneLeg(s, path, p), path === 'cross' ? 20 : STEPS));
    keys.push(key(tap.leave, stapuOneLeg(s, path, 1)));
    keys.push(...sweep(tap.leave, tap.home, (p) => stapuOneLeg(s, path, 1 - p), path === 'cross' ? 20 : STEPS));
    keys.push(key(tap.end, stapuOneLeg(s, path, 0)));
  }
  // DOWN: the heel lowers; SHIFT BACK: the pelvis to the middle.
  keys.push(...sweep(run.downFrom, run.down, (p) => stapuOneLeg(s, 'down', p)));
  keys.push(...sweep(run.down, run.end, (p) => stapuWeightShift(s, 1 - p)));
  return keys;
}

/** A still key of the start pose. */
export function stapuStartKey(t: number): Keyframe {
  return key(t, stapuStart());
}

// ── Level 2: the growing court ─────────────────────────────────────────

/**
 * Level 2's longer reaches, solved on the real rig the same way (standing on
 * her RIGHT leg, tapping with her LEFT foot; the left leg mirrors). The court
 * grows, so the free foot reaches further than Level 1's half a leg, and the
 * body does more to get there: the standing knee bends deeper, the pelvis
 * lowers and stays level, and the trunk is never posed, so it stays upright
 * and the hands stay on the hips by construction. The standing leg is
 * re-solved for every pelvis drop AND shift (a planted, flat foot), so each
 * row carries its own.
 *
 *   side60       a clean tap, ankle g 0.60: standing knee 157.
 *   side70       a clean tap, g 0.70: knee 132, pelvis down 8 cm.
 *   side72       her farthest side tap, g 0.72 (`STAPU_REACH.side`): knee
 *                127, pelvis down 9.5 cm and 1 cm further over the standing
 *                foot, so the weight stays over it with the leg so far out.
 *   sideMiss72   the reach to that same limit with the toes 3 cm above the
 *                floor, short of a box beyond it.
 *   cross52      her farthest cross tap, g -0.52 (`STAPU_REACH.cross`): knee
 *                113, pelvis down 14 cm and eased 1 cm back toward the free
 *                side (the leg across the front carries the weight past the
 *                standing foot otherwise). The leg crosses as Level 1's does,
 *                carried 5 cm further forward, and the pelvis sinks its last
 *                6 cm only once the foot is across (sinking earlier lifts the
 *                free thigh into the hand on the hip). The toes land 38 cm in
 *                front of the standing ankle, 10 cm further forward than
 *                Level 1's cross: with the standing knee this deep, that is
 *                what keeps the free thigh in front of the standing thigh
 *                where they cross.
 *   crossMiss52  the reach to that limit with the toes 3 cm up.
 *
 * Every tap lands toes first with the heel 45 degrees up, the ankle 6 cm
 * (side) or 31 cm (cross) in front of the standing ankle.
 *
 * On a miss the toes stay well up until the last few hundredths of the path
 * (10 cm to the side until 94% of the way; 13 cm across the front until 96%,
 * coming in a little further back), then dip quickly to 3 cm at her limit,
 * and the foot turns straight back. The engine reads a foot held still near
 * the floor outside the box as put down (`stapu-slips.ts`, `FOOT_STILL_MS`),
 * and from the phone's height a foot far in front of the standing toes looks
 * lower than it is, so a miss never hovers and is never slow near the floor.
 *
 * Each row is [drop, shift, standing hip flex, abduct, twist, knee flex,
 * abduct, twist, free hip flex, abduct, twist, knee flex, abduct, twist,
 * free ankle flex, free-side wrist flex, abduct and twist change], evenly
 * spaced from home to the end, read with `stapuCurve`. The last three keep
 * the free-side hand on the skin: as that hip swings far out to the side,
 * the skin under the palm draws in while the skin under the fingers bulges
 * out, so the hand tilts at the wrist to stay on it. The wrist joint itself
 * never moves (the tilt turns the hand about it); the shoulders, the elbows
 * and the other hand are never changed. Row 0, home, is not stored: it is Level 1's home exactly
 * (`STAPU_FREE_PATHS.settle`'s end), put in front at run time, so every path
 * starts where Level 1's do. The misses have twice as many rows, for the dip.
 */
export type StapuReachPath = 'side60' | 'side70' | 'side72' | 'sideMiss72' | 'cross52' | 'crossMiss52';

/** Her farthest reach on Level 2: the free ankle's g with the toes on the floor. */
export const STAPU_REACH: Readonly<Record<StapuBox, number>> = Object.freeze({ side: 0.72, cross: 0.52 });

export const STAPU_REACH_PATHS: Readonly<Record<StapuReachPath, readonly (readonly number[])[]>> = Object.freeze({
  side60: Object.freeze([
    [0.006741, 0.055000, 13.965, -9.017, 8.425, -7.307, -8.797, 7.608, 33.829, 6.190, -4.244, 9.525, 5.223, 1.638, -2.917, 0.000, 0.000, 0.000],
    [0.007227, 0.055000, 14.814, -9.057, 8.534, -6.401, -8.784, 7.501, 37.188, 7.078, -5.197, 12.627, 5.780, 2.144, -4.821, 0.000, 0.000, 0.000],
    [0.007962, 0.055000, 15.836, -9.110, 8.668, -5.308, -8.773, 7.372, 39.593, 9.743, -7.240, 14.680, 7.744, 2.925, -7.698, 0.000, 0.000, 0.000],
    [0.008882, 0.055000, 16.882, -9.170, 8.808, -4.188, -8.767, 7.240, 40.885, 14.019, -10.344, 15.648, 10.948, 3.984, -11.303, 0.000, 0.000, 0.000],
    [0.009926, 0.055000, 17.885, -9.233, 8.944, -3.112, -8.766, 7.114, 40.809, 19.150, -13.890, 15.361, 14.891, 5.042, -15.394, 0.000, 0.000, 0.000],
    [0.011033, 0.055000, 18.814, -9.296, 9.074, -2.115, -8.769, 6.997, 39.334, 24.160, -16.985, 13.805, 18.982, 5.684, -19.729, 0.000, 0.000, 0.000],
    [0.012139, 0.055000, 19.646, -9.356, 9.192, -1.221, -8.775, 6.891, 36.748, 28.260, -18.915, 11.197, 22.700, 5.576, -24.064, 0.000, -4.000, 4.000],
    [0.013184, 0.055000, 20.366, -9.412, 9.296, -0.446, -8.783, 6.800, 33.545, 31.094, -19.455, 7.927, 25.703, 4.630, -28.155, 2.000, -6.000, 4.000],
    [0.014105, 0.055000, 20.959, -9.460, 9.383, 0.192, -8.791, 6.724, 30.304, 32.666, -18.859, 4.493, 27.812, 3.071, -31.760, 2.000, -6.000, 4.000],
    [0.014839, 0.055000, 21.408, -9.497, 9.451, 0.676, -8.799, 6.667, 27.695, 33.101, -17.692, 1.516, 28.878, 1.413, -34.637, 2.000, -6.000, 4.000],
    [0.015325, 0.055000, 21.695, -9.522, 9.494, 0.986, -8.804, 6.630, 26.132, 32.462, -16.411, -0.594, 28.762, 0.151, -36.541, 2.000, -6.000, 4.000],
    [0.015500, 0.055000, 21.796, -9.531, 9.509, 1.096, -8.806, 6.617, 18.076, 29.247, -10.213, -9.654, 28.102, -5.069, -37.229, 2.000, -6.000, 4.000],
  ] as readonly (readonly number[])[]),
  side70: Object.freeze([
    [0.007362, 0.055049, 15.026, -9.077, 8.430, -6.204, -8.791, 7.344, 34.019, 6.227, -4.289, 9.728, 5.245, 1.667, -2.917, 0.000, 0.000, 0.000],
    [0.009562, 0.055185, 17.582, -9.246, 8.444, -3.543, -8.799, 6.697, 37.781, 7.316, -5.423, 13.265, 5.942, 2.267, -4.821, 0.000, 0.000, 0.000],
    [0.012885, 0.055391, 20.231, -9.470, 8.396, -0.797, -8.847, 5.937, 40.539, 10.773, -8.081, 15.741, 8.484, 3.306, -7.698, 0.000, 0.000, 0.000],
    [0.017051, 0.055648, 22.760, -9.731, 8.361, 1.830, -8.932, 5.185, 41.911, 16.414, -12.245, 16.944, 12.682, 4.803, -11.303, 0.000, 0.000, 0.000],
    [0.021776, 0.055940, 25.093, -10.016, 8.428, 4.278, -9.043, 4.544, 41.470, 23.150, -16.976, 16.576, 17.868, 6.333, -15.394, 0.000, 0.000, 0.000],
    [0.026785, 0.056250, 27.188, -10.313, 8.687, 6.527, -9.173, 4.118, 39.206, 29.539, -20.894, 14.617, 23.209, 7.241, -19.729, 8.000, -8.000, 4.000],
    [0.031789, 0.056560, 29.025, -10.608, 9.060, 8.539, -9.312, 3.846, 35.615, 34.537, -23.003, 11.404, 27.992, 7.003, -24.064, 8.000, -6.000, 4.000],
    [0.036519, 0.056852, 30.602, -10.893, 9.406, 10.273, -9.453, 3.600, 31.430, 37.847, -23.145, 7.493, 31.817, 5.512, -28.155, 4.000, -6.000, 4.000],
    [0.040685, 0.057110, 31.891, -11.148, 9.709, 11.696, -9.585, 3.388, 27.397, 39.650, -21.847, 3.518, 34.531, 3.143, -31.760, 6.000, -10.000, 6.000],
    [0.044007, 0.057315, 32.863, -11.356, 9.950, 12.773, -9.694, 3.223, 24.399, 40.250, -20.128, 0.316, 36.000, 0.798, -34.637, 6.000, -10.000, 6.000],
    [0.046207, 0.057451, 33.483, -11.496, 10.111, 13.462, -9.769, 3.114, 23.210, 39.828, -18.979, -1.341, 36.030, -0.498, -36.541, 6.000, -10.000, 6.000],
    [0.047000, 0.057500, 33.702, -11.547, 10.169, 13.706, -9.796, 3.074, 16.375, 36.475, -12.140, -9.283, 35.301, -6.482, -37.229, 6.000, -10.000, 6.000],
  ] as readonly (readonly number[])[]),
  side72: Object.freeze([
    [0.007540, 0.055099, 15.275, -9.096, 8.464, -5.937, -8.794, 7.313, 34.071, 6.243, -4.304, 9.784, 5.256, 1.676, -2.917, 0.000, 0.000, 0.000],
    [0.010229, 0.055371, 18.160, -9.308, 8.531, -2.917, -8.822, 6.625, 37.943, 7.400, -5.497, 13.440, 6.001, 2.304, -4.821, 0.000, 0.000, 0.000],
    [0.014291, 0.055781, 21.107, -9.593, 8.545, 0.158, -8.908, 5.823, 40.799, 11.071, -8.327, 16.035, 8.696, 3.418, -7.698, 0.000, 0.000, 0.000],
    [0.019385, 0.056297, 23.904, -9.933, 8.582, 3.085, -9.045, 5.027, 42.193, 17.068, -12.779, 17.304, 13.149, 5.040, -11.303, 0.000, 0.000, 0.000],
    [0.025161, 0.056881, 26.477, -10.313, 8.732, 5.807, -9.220, 4.338, 41.647, 24.212, -17.823, 16.915, 18.650, 6.706, -15.394, 0.000, 0.000, 0.000],
    [0.031285, 0.057500, 28.784, -10.714, 9.082, 8.305, -9.423, 3.859, 39.166, 30.928, -21.937, 14.848, 24.301, 7.688, -19.729, 8.000, -8.000, 4.000],
    [0.037404, 0.058119, 30.805, -11.122, 9.552, 10.536, -9.639, 3.531, 35.313, 36.118, -24.057, 11.483, 29.340, 7.411, -24.064, 10.000, -8.000, 4.000],
    [0.043186, 0.058704, 32.537, -11.519, 9.996, 12.459, -9.859, 3.228, 30.886, 39.516, -24.059, 7.417, 33.357, 5.762, -28.155, 10.000, -8.000, 4.000],
    [0.048279, 0.059219, 33.950, -11.880, 10.391, 14.037, -10.063, 2.964, 26.660, 41.363, -22.544, 3.316, 36.216, 3.161, -31.760, 10.000, -8.000, 4.000],
    [0.052341, 0.059630, 35.015, -12.176, 10.711, 15.232, -10.233, 2.754, 23.555, 42.003, -20.651, 0.053, 37.792, 0.609, -34.637, 10.000, -8.000, 4.000],
    [0.055031, 0.059902, 35.693, -12.376, 10.925, 15.996, -10.349, 2.614, 22.434, 41.651, -19.542, -1.506, 37.874, -0.693, -36.541, 10.000, -8.000, 4.000],
    [0.056000, 0.060000, 35.932, -12.449, 11.002, 16.267, -10.392, 2.563, 15.937, 38.306, -12.610, -9.126, 37.130, -6.816, -37.229, 10.000, -8.000, 4.000],
  ] as readonly (readonly number[])[]),
  sideMiss72: Object.freeze([
    [0.007052, 0.055049, 14.524, -9.050, 8.463, -6.717, -8.795, 7.503, 30.583, 5.756, -3.612, 6.203, 4.994, 1.197, -2.573, 0.000, 0.000, 0.000],
    [0.007540, 0.055099, 15.275, -9.096, 8.464, -5.937, -8.794, 7.313, 34.178, 6.259, -4.327, 9.898, 5.265, 1.691, -2.917, 0.000, 0.000, 0.000],
    [0.008885, 0.055235, 16.884, -9.206, 8.536, -4.246, -8.802, 6.967, 36.227, 6.832, -4.922, 11.886, 5.638, 2.016, -3.869, 0.000, 0.000, 0.000],
    [0.010229, 0.055371, 18.160, -9.308, 8.531, -2.917, -8.822, 6.625, 38.285, 7.473, -5.589, 13.805, 6.041, 2.363, -4.821, 0.000, 0.000, 0.000],
    [0.012260, 0.055576, 19.751, -9.453, 8.557, -1.252, -8.861, 6.216, 39.903, 9.306, -7.004, 15.325, 7.393, 2.935, -6.260, 0.000, 0.000, 0.000],
    [0.014291, 0.055781, 21.107, -9.593, 8.545, 0.158, -8.908, 5.823, 41.432, 11.287, -8.586, 16.714, 8.811, 3.574, -7.698, 0.000, 0.000, 0.000],
    [0.016838, 0.056039, 22.587, -9.764, 8.565, 1.708, -8.973, 5.410, 42.398, 14.377, -10.919, 17.634, 11.084, 4.459, -9.501, 0.000, 0.000, 0.000],
    [0.019385, 0.056297, 23.904, -9.933, 8.582, 3.085, -9.045, 5.027, 43.114, 17.587, -13.384, 18.314, 13.418, 5.387, -11.303, 0.000, 0.000, 0.000],
    [0.022273, 0.056589, 25.249, -10.123, 8.643, 4.504, -9.130, 4.658, 43.218, 21.488, -16.289, 18.520, 16.326, 6.445, -13.348, 0.000, 0.000, 0.000],
    [0.025161, 0.056881, 26.477, -10.313, 8.732, 5.807, -9.220, 4.338, 43.220, 25.571, -19.394, 18.720, 19.363, 7.601, -15.394, 0.000, 0.000, 0.000],
    [0.028223, 0.057191, 27.674, -10.513, 8.878, 7.094, -9.320, 4.065, 42.637, 29.858, -22.544, 18.482, 22.673, 8.740, -17.561, 0.000, 0.000, 0.000],
    [0.031285, 0.057500, 28.784, -10.714, 9.082, 8.305, -9.423, 3.859, 41.629, 33.899, -25.393, 17.896, 25.929, 9.719, -19.729, 0.000, 0.000, 0.000],
    [0.034345, 0.057810, 29.823, -10.917, 9.318, 9.449, -9.529, 3.694, 40.156, 37.467, -27.670, 16.876, 29.008, 10.379, -21.897, 0.000, 0.000, 0.000],
    [0.037404, 0.058119, 30.805, -11.122, 9.552, 10.536, -9.639, 3.531, 38.329, 40.558, -29.349, 15.521, 31.897, 10.691, -24.064, 0.000, 0.000, 0.000],
    [0.040295, 0.058412, 31.690, -11.319, 9.774, 11.517, -9.747, 3.379, 36.467, 42.975, -30.378, 14.047, 34.338, 10.639, -26.109, 0.000, 0.000, 0.000],
    [0.043186, 0.058704, 32.537, -11.519, 9.996, 12.459, -9.859, 3.228, 34.390, 44.970, -30.831, 12.344, 36.581, 10.215, -28.155, 0.000, 0.000, 0.000],
    [0.045733, 0.058962, 33.255, -11.698, 10.193, 13.260, -9.960, 3.096, 32.697, 46.359, -30.919, 10.872, 38.249, 9.625, -29.957, 0.000, 0.000, 0.000],
    [0.048279, 0.059219, 33.950, -11.880, 10.391, 14.037, -10.063, 2.964, 30.844, 47.421, -30.523, 9.215, 39.749, 8.705, -31.760, 0.000, 0.000, 0.000],
    [0.050310, 0.059425, 34.489, -12.027, 10.551, 14.641, -10.147, 2.859, 29.777, 48.048, -30.267, 8.169, 40.623, 8.032, -33.198, 0.000, 0.000, 0.000],
    [0.052341, 0.059630, 35.015, -12.176, 10.711, 15.232, -10.233, 2.754, 28.666, 48.620, -29.894, 7.120, 41.487, 7.298, -34.637, 0.000, 0.000, 0.000],
    [0.053686, 0.059766, 35.356, -12.275, 10.817, 15.617, -10.291, 2.684, 28.615, 48.932, -30.130, 6.974, 41.735, 7.222, -35.589, 0.000, 0.000, 0.000],
    [0.055031, 0.059902, 35.693, -12.376, 10.925, 15.996, -10.349, 2.614, 28.541, 49.229, -30.336, 6.858, 41.987, 7.172, -36.541, 0.000, 0.000, 0.000],
    [0.055515, 0.059951, 35.813, -12.412, 10.963, 16.132, -10.371, 2.588, 27.774, 47.706, -28.373, 5.517, 41.030, 5.720, -36.885, 0.000, 0.000, 0.000],
    [0.056000, 0.060000, 35.932, -12.449, 11.002, 16.267, -10.392, 2.563, 22.880, 42.001, -20.120, -1.096, 38.023, -0.354, -37.229, 0.000, 0.000, 0.000],
  ] as readonly (readonly number[])[]),
  cross52: Object.freeze([
    [0.006565, 0.054917, 13.627, -8.992, 8.315, -7.687, -8.795, 7.587, 32.956, 6.020, -4.045, 7.525, 5.090, 1.367, -2.574, 0.000, 0.000, 0.000],
    [0.006565, 0.054685, 13.711, -8.970, 8.139, -7.647, -8.769, 7.399, 38.113, 6.798, -5.144, 11.690, 5.434, 1.947, -2.918, 0.000, 0.000, 0.000],
    [0.008600, 0.054327, 16.739, -9.085, 8.249, -4.487, -8.696, 6.752, 43.148, 7.633, -6.353, 11.416, 5.555, 1.921, -3.869, 0.000, 0.000, 0.000],
    [0.010635, 0.053868, 18.721, -9.157, 8.159, -2.457, -8.646, 6.173, 47.869, 8.631, -7.689, 10.586, 5.648, 1.828, -4.821, 0.000, 0.000, 0.000],
    [0.018027, 0.053332, 23.448, -9.476, 8.437, 2.524, -8.655, 5.208, 54.209, 9.857, -9.492, 8.463, 5.401, 1.491, -6.260, 0.000, 0.000, 0.000],
    [0.025418, 0.052743, 26.864, -9.762, 8.548, 6.108, -8.701, 4.377, 60.066, 11.505, -11.679, 5.488, 5.140, 1.031, -7.698, 0.000, 0.000, 0.000],
    [0.033344, 0.052125, 29.871, -10.063, 8.637, 9.265, -8.775, 3.585, 66.178, 6.149, -7.802, 2.564, 1.693, 0.130, -9.501, 0.000, 0.000, 0.000],
    [0.041270, 0.051502, 32.477, -10.365, 8.716, 12.005, -8.864, 2.858, 71.481, -2.037, -1.418, -2.194, -1.630, -1.129, -11.303, 0.000, 0.000, 0.000],
    [0.044506, 0.050898, 33.498, -10.442, 8.538, 13.026, -8.859, 2.397, 73.373, -16.678, 8.297, -6.114, -5.824, -5.031, -13.349, 0.000, 0.000, 0.000],
    [0.047741, 0.050338, 34.468, -10.524, 8.426, 14.013, -8.860, 2.008, 73.943, -29.800, 16.034, -11.839, -9.252, -8.981, -15.394, 0.000, 0.000, 0.000],
    [0.047741, 0.049846, 34.515, -10.452, 8.211, 14.008, -8.795, 1.844, 73.168, -34.993, 13.682, -18.385, -11.283, -14.880, -17.561, 0.000, 0.000, 0.000],
    [0.047741, 0.049444, 34.543, -10.391, 8.114, 14.013, -8.741, 1.792, 71.969, -35.486, 6.705, -26.274, -12.743, -20.355, -19.729, 0.000, 0.000, 0.000],
    [0.047741, 0.049159, 34.557, -10.346, 8.090, 14.022, -8.702, 1.800, 71.152, -29.384, -6.789, -33.552, -12.074, -27.032, -21.896, 0.000, 0.000, 0.000],
    [0.048285, 0.049014, 34.714, -10.350, 8.110, 14.190, -8.694, 1.783, 68.684, -22.212, -20.733, -42.153, -11.604, -32.988, -24.063, 0.000, 0.000, 0.000],
    [0.050316, 0.049000, 35.264, -10.447, 8.229, 14.796, -8.738, 1.702, 69.034, -15.625, -31.913, -44.630, -8.665, -39.794, -26.109, 0.000, 0.000, 0.000],
    [0.053539, 0.049000, 36.112, -10.606, 8.422, 15.731, -8.814, 1.573, 69.562, -10.546, -40.754, -46.299, -6.177, -45.576, -28.155, 0.000, 0.000, 0.000],
    [0.057622, 0.049000, 37.146, -10.813, 8.667, 16.876, -8.913, 1.411, 71.938, -7.719, -45.560, -43.929, -4.311, -49.193, -29.958, 0.000, 0.000, 0.000],
    [0.062236, 0.049000, 38.266, -11.052, 8.948, 18.119, -9.030, 1.228, 73.749, -4.976, -49.634, -42.399, -2.970, -51.614, -31.760, 0.000, 0.000, 0.000],
    [0.067048, 0.049000, 39.387, -11.309, 9.245, 19.368, -9.157, 1.038, 74.614, -5.185, -49.901, -41.488, -2.964, -52.097, -33.198, 0.000, 0.000, 0.000],
    [0.071728, 0.049000, 40.435, -11.566, 9.539, 20.541, -9.286, 0.851, 75.420, -5.865, -49.685, -40.563, -3.111, -52.457, -34.636, 0.000, 0.000, 0.000],
    [0.075944, 0.049000, 41.348, -11.805, 9.809, 21.566, -9.408, 0.681, 75.083, -6.607, -49.342, -40.266, -3.383, -52.655, -35.588, 0.000, 0.000, 0.000],
    [0.079365, 0.049000, 42.068, -12.004, 10.032, 22.377, -9.510, 0.543, 74.499, -7.572, -48.833, -40.008, -3.771, -52.822, -36.540, 0.000, 0.000, 0.000],
    [0.081661, 0.049000, 42.542, -12.140, 10.183, 22.912, -9.580, 0.449, 69.868, -6.744, -49.926, -42.490, -4.063, -52.793, -36.885, 0.000, 0.000, 0.000],
    [0.082500, 0.049000, 42.713, -12.190, 10.239, 23.106, -9.606, 0.414, 63.089, -6.121, -50.931, -46.984, -4.627, -52.566, -37.229, 0.000, 0.000, 0.000],
  ] as readonly (readonly number[])[]),
  crossMiss52: Object.freeze([
    [0.006565, 0.054979, 13.604, -8.998, 8.362, -7.698, -8.801, 7.637, 29.955, 5.658, -3.488, 4.965, 4.924, 1.038, -2.401, 0.000, 0.000, 0.000],
    [0.006565, 0.054917, 13.627, -8.992, 8.315, -7.687, -8.795, 7.587, 32.956, 6.020, -4.045, 7.525, 5.090, 1.367, -2.574, 0.000, 0.000, 0.000],
    [0.006565, 0.054818, 13.663, -8.983, 8.240, -7.670, -8.784, 7.506, 35.643, 6.399, -4.593, 9.733, 5.261, 1.667, -2.746, 0.000, 0.000, 0.000],
    [0.006565, 0.054685, 13.711, -8.970, 8.139, -7.647, -8.769, 7.399, 38.113, 6.798, -5.144, 11.690, 5.434, 1.947, -2.918, 0.000, 0.000, 0.000],
    [0.007582, 0.054520, 15.466, -9.036, 8.234, -5.808, -8.726, 7.054, 40.675, 7.197, -5.735, 11.628, 5.498, 1.943, -3.394, 0.000, 0.000, 0.000],
    [0.008600, 0.054327, 16.739, -9.085, 8.249, -4.487, -8.696, 6.752, 43.148, 7.633, -6.353, 11.416, 5.555, 1.921, -3.869, 0.000, 0.000, 0.000],
    [0.009618, 0.054109, 17.795, -9.124, 8.219, -3.401, -8.670, 6.461, 45.544, 8.109, -7.002, 11.065, 5.604, 1.883, -4.345, 0.000, 0.000, 0.000],
    [0.010635, 0.053868, 18.721, -9.157, 8.159, -2.457, -8.646, 6.173, 47.869, 8.631, -7.689, 10.586, 5.648, 1.828, -4.821, 0.000, 0.000, 0.000],
    [0.014331, 0.053608, 21.347, -9.324, 8.332, 0.313, -8.643, 5.663, 51.101, 9.200, -8.553, 9.638, 5.528, 1.677, -5.540, 0.000, 0.000, 0.000],
    [0.018027, 0.053332, 23.448, -9.476, 8.437, 2.524, -8.655, 5.208, 54.209, 9.857, -9.492, 8.463, 5.401, 1.491, -6.260, 0.000, 0.000, 0.000],
    [0.021722, 0.053043, 25.254, -9.621, 8.504, 4.420, -8.675, 4.783, 57.197, 10.618, -10.527, 7.075, 5.271, 1.275, -6.979, 0.000, 0.000, 0.000],
    [0.025418, 0.052743, 26.864, -9.762, 8.548, 6.108, -8.701, 4.377, 60.066, 11.505, -11.679, 5.488, 5.140, 1.031, -7.698, 0.000, 0.000, 0.000],
    [0.029381, 0.052436, 28.430, -9.913, 8.596, 7.752, -8.736, 3.973, 63.196, 9.128, -10.023, 4.252, 3.422, 0.623, -8.599, 0.000, 0.000, 0.000],
    [0.033344, 0.052125, 29.871, -10.063, 8.637, 9.265, -8.775, 3.585, 66.178, 6.149, -7.802, 2.564, 1.693, 0.130, -9.501, 0.000, 0.000, 0.000],
    [0.037307, 0.051813, 31.215, -10.214, 8.675, 10.677, -8.817, 3.214, 68.963, 2.432, -4.906, 0.426, -0.014, -0.431, -10.402, 0.000, 0.000, 0.000],
    [0.041270, 0.051502, 32.477, -10.365, 8.716, 12.005, -8.864, 2.858, 71.510, -2.037, -1.419, -2.178, -1.630, -1.128, -11.303, 0.000, 0.000, 0.000],
    [0.042888, 0.051196, 32.994, -10.404, 8.620, 12.520, -8.861, 2.620, 72.685, -9.352, 3.499, -3.858, -3.816, -3.054, -12.326, 0.000, 0.000, 0.000],
    [0.044506, 0.050898, 33.498, -10.442, 8.538, 13.026, -8.859, 2.397, 73.510, -16.818, 8.437, -6.042, -5.828, -5.037, -13.349, 0.000, 0.000, 0.000],
    [0.046123, 0.050611, 33.989, -10.482, 8.472, 13.524, -8.858, 2.192, 74.010, -23.987, 12.966, -8.671, -7.647, -7.033, -14.371, 0.000, 0.000, 0.000],
    [0.047741, 0.050338, 34.468, -10.524, 8.426, 14.013, -8.860, 2.008, 74.237, -30.433, 16.673, -11.681, -9.267, -9.009, -15.394, 0.000, 0.000, 0.000],
    [0.047741, 0.050082, 34.494, -10.487, 8.305, 14.009, -8.826, 1.914, 73.983, -33.961, 16.438, -14.715, -10.382, -12.011, -16.478, 0.000, 0.000, 0.000],
    [0.047741, 0.049846, 34.515, -10.452, 8.211, 14.008, -8.795, 1.844, 73.678, -36.302, 15.005, -18.094, -11.308, -14.944, -17.561, 0.000, 0.000, 0.000],
    [0.047741, 0.049632, 34.531, -10.420, 8.146, 14.009, -8.766, 1.803, 73.303, -37.485, 12.435, -21.780, -12.084, -17.779, -18.645, 0.000, 0.000, 0.000],
    [0.047741, 0.049444, 34.543, -10.391, 8.114, 14.013, -8.741, 1.792, 72.808, -37.550, 8.799, -25.767, -12.761, -20.478, -19.729, 0.000, 0.000, 0.000],
    [0.047741, 0.049286, 34.551, -10.366, 8.100, 14.018, -8.719, 1.797, 72.882, -35.256, 2.753, -29.096, -12.422, -23.908, -20.812, 0.000, 0.000, 0.000],
    [0.047741, 0.049159, 34.557, -10.346, 8.090, 14.022, -8.702, 1.800, 72.900, -32.698, -3.420, -32.486, -12.046, -27.273, -21.896, 0.000, 0.000, 0.000],
    [0.047820, 0.049067, 34.584, -10.336, 8.087, 14.048, -8.691, 1.800, 72.761, -29.896, -9.675, -36.000, -11.681, -30.505, -22.979, 0.000, 0.000, 0.000],
    [0.048285, 0.049014, 34.714, -10.350, 8.110, 14.190, -8.694, 1.783, 72.418, -26.999, -15.833, -39.698, -11.381, -33.534, -24.063, 0.000, 0.000, 0.000],
    [0.049131, 0.049000, 34.945, -10.389, 8.159, 14.445, -8.711, 1.749, 73.633, -24.033, -21.176, -40.396, -9.811, -37.075, -25.086, 0.000, 0.000, 0.000],
    [0.050316, 0.049000, 35.264, -10.447, 8.229, 14.796, -8.738, 1.702, 74.823, -21.240, -26.198, -40.971, -8.394, -40.366, -26.109, 0.000, 0.000, 0.000],
    [0.051799, 0.049000, 35.658, -10.520, 8.318, 15.230, -8.773, 1.642, 75.925, -18.586, -30.908, -41.537, -7.156, -43.349, -27.132, 0.000, 0.000, 0.000],
    [0.053539, 0.049000, 36.112, -10.606, 8.422, 15.731, -8.814, 1.573, 77.167, -15.918, -35.321, -41.691, -5.936, -46.028, -28.155, 0.000, 0.000, 0.000],
    [0.055494, 0.049000, 36.612, -10.705, 8.539, 16.285, -8.861, 1.495, 78.895, -14.599, -37.728, -40.428, -4.990, -47.882, -29.056, 0.000, 0.000, 0.000],
    [0.057622, 0.049000, 37.146, -10.813, 8.667, 16.876, -8.913, 1.411, 80.454, -13.105, -40.161, -39.373, -4.188, -49.435, -29.958, 0.000, 0.000, 0.000],
    [0.059884, 0.049000, 37.701, -10.929, 8.804, 17.491, -8.969, 1.322, 81.841, -11.320, -42.718, -38.532, -3.500, -50.705, -30.859, 0.000, 0.000, 0.000],
    [0.062236, 0.049000, 38.266, -11.052, 8.948, 18.119, -9.030, 1.228, 83.048, -9.101, -45.532, -37.904, -2.899, -51.710, -31.760, 0.000, 0.000, 0.000],
    [0.064638, 0.049000, 38.831, -11.179, 9.095, 18.749, -9.092, 1.133, 84.075, -10.261, -44.614, -37.326, -2.879, -51.969, -32.479, 0.000, 0.000, 0.000],
    [0.067048, 0.049000, 39.387, -11.309, 9.245, 19.368, -9.157, 1.038, 84.982, -12.019, -43.092, -36.797, -2.896, -52.197, -33.198, 0.000, 0.000, 0.000],
    [0.069425, 0.049000, 39.924, -11.439, 9.393, 19.969, -9.222, 0.943, 85.751, -14.574, -40.768, -36.313, -2.953, -52.397, -33.917, 0.000, 0.000, 0.000],
    [0.071728, 0.049000, 40.435, -11.566, 9.539, 20.541, -9.286, 0.851, 86.460, -18.554, -37.020, -35.838, -3.047, -52.575, -34.636, 0.000, 0.000, 0.000],
    [0.073914, 0.049000, 40.912, -11.689, 9.678, 21.076, -9.349, 0.763, 87.087, -24.450, -31.316, -35.411, -3.167, -52.700, -35.112, 0.000, 0.000, 0.000],
    [0.075944, 0.049000, 41.348, -11.805, 9.809, 21.566, -9.408, 0.681, 87.615, -33.344, -22.624, -34.987, -3.315, -52.822, -35.588, 0.000, 0.000, 0.000],
    [0.077775, 0.049000, 41.736, -11.911, 9.928, 22.002, -9.462, 0.607, 87.999, -46.153, -10.030, -34.564, -3.492, -52.943, -36.064, 0.000, 0.000, 0.000],
    [0.079365, 0.049000, 42.068, -12.004, 10.032, 22.377, -9.510, 0.543, 88.187, -62.269, 5.855, -34.141, -3.699, -53.065, -36.540, 0.000, 0.000, 0.000],
    [0.080675, 0.049000, 42.339, -12.081, 10.118, 22.683, -9.549, 0.489, 88.271, -75.240, 18.708, -33.905, -3.791, -53.138, -36.712, 0.000, 0.000, 0.000],
    [0.081661, 0.049000, 42.542, -12.140, 10.183, 22.912, -9.580, 0.449, 88.226, -86.310, 29.643, -33.662, -3.917, -53.210, -36.885, 0.000, 0.000, 0.000],
    [0.082283, 0.049000, 42.669, -12.177, 10.225, 23.056, -9.599, 0.423, 82.141, -15.608, -41.212, -35.820, -4.077, -53.157, -37.057, 0.000, 0.000, 0.000],
    [0.082500, 0.049000, 42.713, -12.190, 10.239, 23.106, -9.606, 0.414, 71.883, -8.190, -48.827, -40.739, -4.374, -52.943, -37.229, 0.000, 0.000, 0.000],
  ] as readonly (readonly number[])[]),
});

/** Any free-leg path, Level 1's or Level 2's. */
export type StapuAnyPath = StapuPath | StapuReachPath;

const REACH_ROWS: Partial<Record<StapuReachPath, readonly (readonly number[])[]>> = {};

/** A path's rows with Level 1's home in front. */
function reachRows(path: StapuReachPath): readonly (readonly number[])[] {
  const done = REACH_ROWS[path];
  if (done) return done;
  const settle = STAPU_FREE_PATHS.settle;
  const drop = settle.drops[settle.drops.length - 1];
  const d = STAPU_STANDING_DIP;
  const home = [drop, STAPU_SHIFT, ...stapuCurve(d.rows, (drop - d.lo) / (d.hi - d.lo)), ...settle.rows[settle.rows.length - 1], 0, 0, 0];
  const rows = Object.freeze([Object.freeze(home), ...STAPU_REACH_PATHS[path]]);
  REACH_ROWS[path] = rows;
  return rows;
}

/** On one leg, the free leg `p` of the way along a Level 2 path (0 home, 1 end). */
export function stapuReach(standing: StapuSide, path: StapuReachPath, p: number): StapuBody {
  const r = stapuCurve(reachRows(path), p);
  const w = STAPU_HANDS_ON_HIPS.wrist;
  const freeHand = { [`wrist${other(standing)}`]: { flex: w[0] + r[15], abduct: w[1] + r[16], twist: w[2] + r[17] } } as Pose;
  return {
    joints: { ...leg(standing, r.slice(2, 8)), ...leg(other(standing), r.slice(8, 14), r[14]), ...stapuHandsOnHips(), ...freeHand },
    drop: r[0] - STAPU_FLOOR_CLEAR,
    shift: stapuShiftFor(standing, r[1]),
  };
}

/** On one leg, along any path. */
export function stapuAlong(standing: StapuSide, path: StapuAnyPath, p: number): StapuBody {
  return path in STAPU_REACH_PATHS ? stapuReach(standing, path as StapuReachPath, p) : stapuOneLeg(standing, path as StapuPath, p);
}

/** Keys over [t0, t1] along `at(p)`, eased (Level 1's own sweep, for a clip building its own timeline). */
export function stapuSweep(t0: number, t1: number, at: (p: number) => StapuBody, steps = STEPS): Keyframe[] {
  return sweep(t0, t1, at, steps);
}

/** A key holding `body` at `t`. */
export function stapuBodyKey(t: number, body: StapuBody): Keyframe {
  return key(t, body);
}

// ── Level 3: the hop ───────────────────────────────────────────────────

/**
 * Level 3's one-leg hop, solved on the real rig the same way (standing and
 * hopping on her RIGHT leg, the LEFT foot held up; the left leg mirrors).
 *
 * ── THE BOXES ──
 *
 * The engine places the court centre where the hopping ankle stands and the
 * boxes `HOP_BOX_LL` (0.5) leg lengths either side, in the phone's view
 * (`stapu-hops.ts`). In this body's phone view that is 0.3986 m of floor
 * (`STAPU_HOP_D`, as a fraction of her height): every hop carries the whole
 * body exactly that far sideways, so the hopping ankle lands on the box
 * centre and hops back onto the centre mark.
 *
 * ── THE FREE LEG ──
 *
 * `STAPU_HOP_FREE_LEG`: thigh 20 degrees forward, knee bent 80 (interior
 * 100), the foot hanging behind the standing calf and 8 cm out to its own
 * side, so the hopping leg, leaning in under her as it lands, never comes
 * within 3 cm of it; ankle relaxed 25 degrees. Its sole is 15.8 cm up in the stance and 11 cm
 * at the deepest landing; it never moves relative to the pelvis. Reached
 * from Level 1's lifted foot by `stapuHopTuck`.
 *
 * ── ONE HOP (rows every 10 ms; the gather every 20) ──
 *
 *   GATHER   300 ms: from the stance (knee 174) the pelvis lowers 2.6 cm,
 *            level, the foot flat: knee 150. Rest to rest.
 *   PUSH-OFF 120 ms: knee and ankle extend; the heel starts to rise after
 *            24 ms and is 20 degrees up at toe-off, rolling on the toe pad,
 *            which never slides. The pelvis rises to its take-off height
 *            with its take-off speed (1.32 to 1.33 m/s up), and over the last
 *            100 ms accelerates sideways, evenly, to the flight speed.
 *   FLIGHT   free fall: the pelvis rises 8.9 to 9.0 cm on a parabola at g
 *            9.81 m/s^2 and travels sideways at a constant 1.04 m/s (to the
 *            free side, 280 ms) or 1.09 m/s (to the standing side, 260 ms).
 *            The hopping leg holds its length (knee 167 to 174) with the
 *            heel 20 degrees up; the sole is 8.6 to 10 cm up at the apex.
 *   LANDING  600 ms: the toe pad lands first, the heel lowers over 80 ms;
 *            the sideways speed falls evenly to zero in 110 ms, ending with
 *            the pelvis over the foot; the pelvis keeps falling, slowing
 *            smoothly, to its lowest (knee 141) 160 ms (free side) or 210 ms
 *            (standing side) after touchdown, then rises back to the stance
 *            and stops. It never rises back above its touchdown height.
 *
 * Take-off and touchdown are both at knee 174 with the heel 20 degrees up;
 * because the leg leans into the hop at take-off and away from it at
 * touchdown, the two heights differ by 1.5 cm, and the flight is the free
 * fall between them.
 *
 * Rows are [drop, x, standing hip flex, abduct, twist, knee flex, abduct,
 * twist, standing ankle flex]: `x` is the pelvis's sideways travel from the
 * take-off foot, toward the free side, as a fraction of height.
 */
export type StapuHopDir = 'free' | 'stand';

/** Box centre to centre mark, fraction of height (0.3986 m: 0.5 LL in the phone's view). */
export const STAPU_HOP_D = 0.234458;

/** Hop timing, ms (the rows are spaced `ROW`, the gather `GATHER_ROW`). */
export const STAPU_HOP_MS = Object.freeze({
  ROW: 10,
  GATHER_ROW: 20,
  GATHER: 300,
  PUSH: 120,
  FLIGHT: Object.freeze({ free: 280, stand: 260 }) as Readonly<Record<StapuHopDir, number>>,
  LAND: 600,
  /** Touchdown to the deepest knee. */
  DEEP: Object.freeze({ free: 160, stand: 210 }) as Readonly<Record<StapuHopDir, number>>,
});

/** The standing leg in the hop stance (knee 174), the foot flat. */
export const STAPU_HOP_STANCE: readonly number[] = Object.freeze([13.596, -9.000, 8.378, -7.701, -8.804, 7.655]);

/** The free leg through every hop: [hip flex, abduct, twist, knee flex, abduct, twist, ankle flex]. */
export const STAPU_HOP_FREE_LEG: readonly number[] = Object.freeze([32.050, 9.122, 0.101, 45.330, 12.267, 16.288, -17.229]);

/** GATHER, every 20 ms: the stance to the crouch. */
export const STAPU_HOP_GATHER: readonly (readonly number[])[] = Object.freeze([
    [0.006565, 0.000000, 13.596, -9.000, 8.378, -7.701, -8.804, 7.655, 7.771],
    [0.006762, 0.000000, 14.006, -9.019, 8.430, -7.264, -8.796, 7.603, 7.771],
    [0.007315, 0.000000, 14.950, -9.064, 8.552, -6.256, -8.783, 7.484, 7.771],
    [0.008171, 0.000000, 16.092, -9.124, 8.702, -5.034, -8.771, 7.340, 7.771],
    [0.009274, 0.000000, 17.276, -9.194, 8.861, -3.766, -8.766, 7.191, 7.771],
    [0.010568, 0.000000, 18.438, -9.270, 9.021, -2.519, -8.767, 7.044, 7.771],
    [0.012000, 0.000000, 19.546, -9.349, 9.178, -1.328, -8.774, 6.904, 7.771],
    [0.013515, 0.000000, 20.583, -9.429, 9.328, -0.212, -8.785, 6.772, 7.771],
    [0.015057, 0.000000, 21.537, -9.509, 9.470, 0.816, -8.801, 6.650, 7.771],
    [0.016571, 0.000000, 22.398, -9.585, 9.601, 1.746, -8.819, 6.539, 7.771],
    [0.018003, 0.000000, 23.158, -9.656, 9.720, 2.566, -8.837, 6.440, 7.771],
    [0.019298, 0.000000, 23.806, -9.720, 9.823, 3.268, -8.856, 6.355, 7.771],
    [0.020400, 0.000000, 24.334, -9.774, 9.909, 3.840, -8.872, 6.286, 7.771],
    [0.021256, 0.000000, 24.730, -9.816, 9.974, 4.270, -8.885, 6.233, 7.771],
    [0.021810, 0.000000, 24.981, -9.843, 10.016, 4.541, -8.894, 6.200, 7.771],
    [0.022006, 0.000000, 25.068, -9.853, 10.031, 4.637, -8.897, 6.188, 7.771],
]);

/** PUSH-OFF, FLIGHT and LANDING, every 10 ms, from the crouch to the stance on the new spot. */
export const STAPU_HOP_ROWS: Readonly<Record<StapuHopDir, readonly (readonly number[])[]>> = Object.freeze({
  free: Object.freeze([
      [0.022006, 0.000000, 25.068, -9.853, 10.031, 4.637, -8.897, 6.188, 7.771],
      [0.021748, 0.000000, 24.953, -9.840, 10.011, 4.511, -8.893, 6.203, 7.771],
      [0.020959, 0.000000, 24.594, -9.802, 9.952, 4.122, -8.881, 6.251, 7.771],
      [0.019614, 0.000304, 24.095, -9.714, 9.855, 3.517, -8.832, 6.327, 7.546],
      [0.017691, 0.001218, 24.200, -9.634, 9.835, 3.293, -8.752, 6.358, 6.290],
      [0.015166, 0.002740, 24.755, -9.543, 9.861, 3.299, -8.635, 6.364, 4.165],
      [0.012016, 0.004872, 25.466, -9.407, 9.884, 3.252, -8.468, 6.379, 1.443],
      [0.008217, 0.007612, 26.087, -9.192, 9.858, 2.938, -8.237, 6.427, -1.604],
      [0.003746, 0.010962, 26.401, -8.870, 9.747, 2.196, -7.931, 6.519, -4.706],
      [-0.001420, 0.014920, 26.446, -8.434, 9.555, 1.163, -7.543, 6.634, -7.590],
      [-0.007305, 0.019487, 25.631, -7.830, 9.212, -0.675, -7.058, 6.805, -9.986],
      [-0.013932, 0.024664, 23.398, -7.040, 8.698, -3.782, -6.476, 7.038, -11.623],
      [-0.021325, 0.030449, 16.943, -6.017, 7.886, -11.017, -5.854, 7.469, -12.229],
      [-0.028820, 0.036539, 17.483, -6.064, 7.935, -10.435, -5.872, 7.435, -12.229],
      [-0.035738, 0.042629, 17.934, -6.167, 7.996, -9.931, -5.948, 7.415, -12.229],
      [-0.042079, 0.048719, 18.320, -6.323, 8.070, -9.483, -6.078, 7.407, -12.229],
      [-0.047843, 0.054808, 18.650, -6.528, 8.159, -9.082, -6.257, 7.408, -12.229],
      [-0.053030, 0.060898, 18.931, -6.777, 8.261, -8.719, -6.479, 7.416, -12.229],
      [-0.057640, 0.066988, 19.168, -7.067, 8.374, -8.393, -6.741, 7.430, -12.229],
      [-0.061672, 0.073078, 19.364, -7.392, 8.499, -8.099, -7.038, 7.449, -12.229],
      [-0.065128, 0.079168, 19.521, -7.748, 8.633, -7.839, -7.366, 7.472, -12.229],
      [-0.068007, 0.085258, 19.640, -8.131, 8.774, -7.609, -7.720, 7.498, -12.229],
      [-0.070308, 0.091347, 19.723, -8.536, 8.920, -7.411, -8.096, 7.528, -12.229],
      [-0.072033, 0.097437, 19.771, -8.957, 9.069, -7.244, -8.489, 7.561, -12.229],
      [-0.073180, 0.103527, 19.784, -9.391, 9.220, -7.109, -8.896, 7.598, -12.229],
      [-0.073750, 0.109617, 19.764, -9.832, 9.369, -7.005, -9.313, 7.637, -12.229],
      [-0.073744, 0.115707, 19.710, -10.275, 9.515, -6.933, -9.734, 7.680, -12.229],
      [-0.073160, 0.121796, 19.626, -10.716, 9.655, -6.894, -10.156, 7.727, -12.229],
      [-0.071999, 0.127886, 19.510, -11.150, 9.787, -6.887, -10.574, 7.778, -12.229],
      [-0.070261, 0.133976, 19.363, -11.573, 9.910, -6.914, -10.984, 7.833, -12.229],
      [-0.067946, 0.140066, 19.188, -11.979, 10.020, -6.976, -11.383, 7.892, -12.229],
      [-0.065054, 0.146156, 18.983, -12.364, 10.116, -7.072, -11.765, 7.957, -12.229],
      [-0.061585, 0.152246, 18.750, -12.724, 10.196, -7.205, -12.127, 8.027, -12.229],
      [-0.057539, 0.158335, 18.489, -13.054, 10.259, -7.375, -12.465, 8.102, -12.229],
      [-0.052916, 0.164425, 18.200, -13.349, 10.302, -7.584, -12.774, 8.182, -12.229],
      [-0.047716, 0.170515, 17.882, -13.605, 10.324, -7.835, -13.050, 8.268, -12.229],
      [-0.041938, 0.176605, 17.534, -13.818, 10.324, -8.131, -13.289, 8.361, -12.229],
      [-0.035584, 0.182695, 17.152, -13.982, 10.301, -8.476, -13.488, 8.459, -12.229],
      [-0.028653, 0.188785, 16.732, -14.095, 10.251, -8.878, -13.642, 8.564, -12.229],
      [-0.021144, 0.194874, 16.262, -14.150, 10.172, -9.350, -13.747, 8.677, -12.229],
      [-0.013059, 0.200964, 15.724, -14.144, 10.061, -9.913, -13.801, 8.801, -12.229],
      [-0.005181, 0.206777, 23.251, -14.165, 11.561, -1.842, -12.995, 7.109, -11.370],
      [0.001743, 0.212037, 25.792, -13.716, 11.842, 1.421, -12.322, 6.493, -9.104],
      [0.007777, 0.216742, 26.701, -13.058, 11.700, 3.253, -11.646, 6.199, -5.901],
      [0.012980, 0.220895, 26.870, -12.347, 11.397, 4.411, -11.001, 6.052, -2.229],
      [0.017415, 0.224493, 26.641, -11.666, 11.048, 5.089, -10.416, 5.998, 1.443],
      [0.021143, 0.227538, 26.286, -11.077, 10.729, 5.447, -9.919, 5.993, 4.646],
      [0.024224, 0.230029, 26.201, -10.641, 10.521, 5.829, -9.535, 5.979, 6.912],
      [0.026721, 0.231967, 26.852, -10.420, 10.504, 6.671, -9.295, 5.896, 7.771],
      [0.028694, 0.233351, 27.710, -10.330, 10.570, 7.554, -9.158, 5.802, 7.771],
      [0.030206, 0.234181, 28.325, -10.290, 10.627, 8.194, -9.082, 5.733, 7.771],
      [0.031316, 0.234458, 28.742, -10.306, 10.686, 8.640, -9.069, 5.680, 7.771],
      [0.032088, 0.234458, 29.013, -10.344, 10.738, 8.936, -9.084, 5.641, 7.771],
      [0.032581, 0.234458, 29.185, -10.368, 10.771, 9.124, -9.095, 5.616, 7.771],
      [0.032857, 0.234458, 29.280, -10.382, 10.790, 9.228, -9.100, 5.602, 7.771],
      [0.032978, 0.234458, 29.321, -10.388, 10.798, 9.273, -9.103, 5.596, 7.771],
      [0.033004, 0.234458, 29.331, -10.389, 10.800, 9.283, -9.103, 5.595, 7.771],
      [0.032964, 0.234458, 29.317, -10.387, 10.797, 9.268, -9.103, 5.597, 7.771],
      [0.032845, 0.234458, 29.276, -10.381, 10.789, 9.224, -9.100, 5.603, 7.771],
      [0.032652, 0.234458, 29.209, -10.372, 10.776, 9.151, -9.096, 5.612, 7.771],
      [0.032389, 0.234458, 29.118, -10.359, 10.759, 9.051, -9.091, 5.626, 7.771],
      [0.032058, 0.234458, 29.003, -10.342, 10.736, 8.925, -9.084, 5.642, 7.771],
      [0.031663, 0.234458, 28.865, -10.323, 10.710, 8.774, -9.076, 5.662, 7.771],
      [0.031210, 0.234458, 28.705, -10.301, 10.679, 8.598, -9.066, 5.685, 7.771],
      [0.030700, 0.234458, 28.523, -10.276, 10.645, 8.399, -9.056, 5.711, 7.771],
      [0.030138, 0.234458, 28.320, -10.248, 10.607, 8.178, -9.045, 5.740, 7.771],
      [0.029528, 0.234458, 28.097, -10.219, 10.565, 7.934, -9.033, 5.772, 7.771],
      [0.028873, 0.234458, 27.855, -10.187, 10.520, 7.670, -9.020, 5.806, 7.771],
      [0.028177, 0.234458, 27.594, -10.153, 10.472, 7.385, -9.007, 5.843, 7.771],
      [0.027444, 0.234458, 27.314, -10.117, 10.421, 7.079, -8.993, 5.882, 7.771],
      [0.026678, 0.234458, 27.016, -10.080, 10.368, 6.755, -8.979, 5.923, 7.771],
      [0.025881, 0.234458, 26.701, -10.041, 10.312, 6.411, -8.964, 5.966, 7.771],
      [0.025059, 0.234458, 26.369, -10.001, 10.253, 6.050, -8.949, 6.012, 7.771],
      [0.024214, 0.234458, 26.020, -9.960, 10.193, 5.670, -8.934, 6.060, 7.771],
      [0.023350, 0.234458, 25.655, -9.918, 10.130, 5.274, -8.920, 6.109, 7.771],
      [0.022472, 0.234458, 25.274, -9.875, 10.065, 4.860, -8.905, 6.160, 7.771],
      [0.021582, 0.234458, 24.878, -9.832, 9.999, 4.430, -8.891, 6.213, 7.771],
      [0.020685, 0.234458, 24.467, -9.788, 9.931, 3.985, -8.876, 6.268, 7.771],
      [0.019785, 0.234458, 24.042, -9.744, 9.862, 3.524, -8.863, 6.324, 7.771],
      [0.018884, 0.234458, 23.603, -9.700, 9.791, 3.048, -8.850, 6.382, 7.771],
      [0.017987, 0.234458, 23.149, -9.656, 9.719, 2.558, -8.837, 6.442, 7.771],
      [0.017097, 0.234458, 22.683, -9.611, 9.646, 2.053, -8.825, 6.502, 7.771],
      [0.016219, 0.234458, 22.204, -9.567, 9.572, 1.536, -8.814, 6.564, 7.771],
      [0.015356, 0.234458, 21.713, -9.524, 9.497, 1.005, -8.804, 6.628, 7.771],
      [0.014511, 0.234458, 21.209, -9.481, 9.421, 0.463, -8.795, 6.692, 7.771],
      [0.013688, 0.234458, 20.695, -9.438, 9.345, -0.092, -8.787, 6.758, 7.771],
      [0.012892, 0.234458, 20.170, -9.396, 9.268, -0.657, -8.780, 6.825, 7.771],
      [0.012125, 0.234458, 19.636, -9.356, 9.191, -1.232, -8.775, 6.893, 7.771],
      [0.011392, 0.234458, 19.093, -9.316, 9.113, -1.815, -8.770, 6.961, 7.771],
      [0.010696, 0.234458, 18.543, -9.277, 9.036, -2.406, -8.767, 7.031, 7.771],
      [0.010041, 0.234458, 17.988, -9.240, 8.958, -3.003, -8.766, 7.101, 7.771],
      [0.009431, 0.234458, 17.428, -9.204, 8.882, -3.602, -8.766, 7.171, 7.771],
      [0.008869, 0.234458, 16.869, -9.169, 8.806, -4.202, -8.767, 7.242, 7.771],
      [0.008360, 0.234458, 16.312, -9.137, 8.731, -4.798, -8.770, 7.312, 7.771],
      [0.007906, 0.234458, 15.766, -9.106, 8.659, -5.383, -8.774, 7.381, 7.771],
      [0.007512, 0.234458, 15.238, -9.078, 8.589, -5.948, -8.779, 7.447, 7.771],
      [0.007181, 0.234458, 14.741, -9.053, 8.525, -6.479, -8.785, 7.510, 7.771],
      [0.006917, 0.234458, 14.296, -9.032, 8.467, -6.955, -8.792, 7.566, 7.771],
      [0.006724, 0.234458, 13.931, -9.015, 8.421, -7.344, -8.798, 7.612, 7.771],
      [0.006605, 0.234458, 13.685, -9.004, 8.389, -7.607, -8.802, 7.644, 7.771],
      [0.006565, 0.234458, 13.596, -9.000, 8.378, -7.701, -8.804, 7.655, 7.771],
  ]),
  stand: Object.freeze([
      [0.022006, 0.000000, 25.068, -9.853, 10.031, 4.637, -8.897, 6.188, 7.771],
      [0.021908, 0.000000, 25.025, -9.848, 10.023, 4.589, -8.896, 6.194, 7.771],
      [0.021561, -0.000000, 24.869, -9.831, 9.997, 4.420, -8.890, 6.215, 7.771],
      [0.020883, -0.000321, 24.641, -9.858, 9.981, 4.132, -8.929, 6.247, 7.546],
      [0.019795, -0.001285, 24.985, -10.067, 10.113, 4.236, -9.097, 6.222, 6.290],
      [0.018216, -0.002891, 25.701, -10.442, 10.367, 4.533, -9.387, 6.162, 4.165],
      [0.016066, -0.005139, 26.480, -10.949, 10.697, 4.725, -9.785, 6.104, 1.443],
      [0.013265, -0.008029, 27.072, -11.552, 11.058, 4.596, -10.276, 6.082, -1.604],
      [0.009731, -0.011562, 27.260, -12.207, 11.393, 3.986, -10.840, 6.131, -4.706],
      [0.005385, -0.015738, 27.052, -12.894, 11.682, 2.998, -11.467, 6.251, -7.590],
      [0.000146, -0.020555, 25.880, -13.499, 11.760, 1.139, -12.120, 6.548, -9.986],
      [-0.006066, -0.026015, 23.162, -13.932, 11.448, -2.094, -12.794, 7.149, -11.623],
      [-0.013332, -0.032118, 15.753, -13.968, 10.017, -9.939, -13.629, 8.775, -12.229],
      [-0.020863, -0.038541, 16.330, -13.970, 10.133, -9.336, -13.567, 8.643, -12.229],
      [-0.027817, -0.044965, 16.830, -13.897, 10.211, -8.838, -13.442, 8.523, -12.229],
      [-0.034193, -0.051388, 17.276, -13.756, 10.255, -8.418, -13.259, 8.412, -12.229],
      [-0.039993, -0.057812, 17.679, -13.552, 10.269, -8.063, -13.021, 8.308, -12.229],
      [-0.045216, -0.064235, 18.046, -13.291, 10.254, -7.763, -12.735, 8.210, -12.229],
      [-0.049861, -0.070659, 18.378, -12.979, 10.214, -7.514, -12.406, 8.119, -12.229],
      [-0.053930, -0.077082, 18.677, -12.623, 10.150, -7.313, -12.039, 8.034, -12.229],
      [-0.057421, -0.083506, 18.944, -12.227, 10.063, -7.156, -11.640, 7.955, -12.229],
      [-0.060336, -0.089929, 19.178, -11.798, 9.957, -7.041, -11.214, 7.882, -12.229],
      [-0.062673, -0.096353, 19.379, -11.342, 9.833, -6.968, -10.766, 7.814, -12.229],
      [-0.064434, -0.102776, 19.546, -10.865, 9.695, -6.935, -10.302, 7.751, -12.229],
      [-0.065617, -0.109200, 19.678, -10.373, 9.544, -6.940, -9.828, 7.693, -12.229],
      [-0.066223, -0.115623, 19.774, -9.872, 9.384, -6.985, -9.350, 7.639, -12.229],
      [-0.066252, -0.122047, 19.832, -9.368, 9.218, -7.066, -8.872, 7.589, -12.229],
      [-0.065704, -0.128470, 19.853, -8.868, 9.048, -7.185, -8.400, 7.543, -12.229],
      [-0.064579, -0.134894, 19.834, -8.379, 8.878, -7.340, -7.940, 7.500, -12.229],
      [-0.062877, -0.141317, 19.775, -7.905, 8.709, -7.531, -7.498, 7.461, -12.229],
      [-0.060598, -0.147741, 19.674, -7.455, 8.547, -7.759, -7.079, 7.425, -12.229],
      [-0.057742, -0.154164, 19.531, -7.033, 8.392, -8.022, -6.688, 7.393, -12.229],
      [-0.054309, -0.160588, 19.342, -6.646, 8.248, -8.323, -6.332, 7.365, -12.229],
      [-0.050298, -0.167011, 19.107, -6.301, 8.117, -8.661, -6.017, 7.341, -12.229],
      [-0.045711, -0.173435, 18.821, -6.003, 8.001, -9.039, -5.747, 7.324, -12.229],
      [-0.040547, -0.179858, 18.481, -5.758, 7.901, -9.461, -5.530, 7.315, -12.229],
      [-0.034805, -0.186282, 18.079, -5.572, 7.820, -9.934, -5.370, 7.315, -12.229],
      [-0.028487, -0.192705, 17.601, -5.450, 7.756, -10.470, -5.274, 7.328, -12.229],
      [-0.021591, -0.199129, 17.024, -5.398, 7.709, -11.094, -5.249, 7.357, -12.229],
      [-0.014715, -0.205260, 22.893, -6.390, 8.404, -4.383, -5.905, 7.040, -11.370],
      [-0.008438, -0.210808, 24.507, -7.135, 8.822, -1.710, -6.492, 6.879, -9.104],
      [-0.002733, -0.215772, 24.616, -7.687, 9.063, -0.363, -6.977, 6.777, -5.901],
      [0.002428, -0.220151, 24.131, -8.107, 9.194, 0.416, -7.376, 6.707, -2.229],
      [0.007072, -0.223947, 23.392, -8.435, 9.256, 0.819, -7.711, 6.665, 1.443],
      [0.011225, -0.227159, 22.693, -8.711, 9.294, 1.035, -7.999, 6.638, 4.646],
      [0.014914, -0.229787, 22.528, -8.985, 9.384, 1.513, -8.259, 6.581, 6.912],
      [0.018166, -0.231830, 23.455, -9.323, 9.621, 2.791, -8.513, 6.429, 7.771],
      [0.021009, -0.233290, 24.707, -9.650, 9.901, 4.201, -8.736, 6.252, 7.771],
      [0.023470, -0.234166, 25.728, -9.885, 10.124, 5.342, -8.885, 6.104, 7.771],
      [0.025574, -0.234458, 26.578, -10.026, 10.290, 6.277, -8.959, 5.983, 7.771],
      [0.027351, -0.234458, 27.278, -10.113, 10.415, 7.040, -8.991, 5.887, 7.771],
      [0.028825, -0.234458, 27.837, -10.184, 10.517, 7.650, -9.019, 5.808, 7.771],
      [0.030025, -0.234458, 28.279, -10.243, 10.599, 8.133, -9.043, 5.746, 7.771],
      [0.030978, -0.234458, 28.622, -10.289, 10.664, 8.508, -9.062, 5.697, 7.771],
      [0.031709, -0.234458, 28.881, -10.325, 10.713, 8.791, -9.077, 5.660, 7.771],
      [0.032248, -0.234458, 29.069, -10.352, 10.749, 8.997, -9.088, 5.633, 7.771],
      [0.032619, -0.234458, 29.198, -10.370, 10.774, 9.138, -9.095, 5.614, 7.771],
      [0.032851, -0.234458, 29.278, -10.381, 10.790, 9.226, -9.100, 5.602, 7.771],
      [0.032971, -0.234458, 29.319, -10.387, 10.797, 9.271, -9.103, 5.597, 7.771],
      [0.033004, -0.234458, 29.331, -10.389, 10.800, 9.283, -9.103, 5.595, 7.771],
      [0.032953, -0.234458, 29.313, -10.386, 10.796, 9.264, -9.102, 5.597, 7.771],
      [0.032803, -0.234458, 29.261, -10.379, 10.786, 9.208, -9.099, 5.605, 7.771],
      [0.032559, -0.234458, 29.177, -10.367, 10.770, 9.116, -9.094, 5.617, 7.771],
      [0.032227, -0.234458, 29.062, -10.351, 10.748, 8.989, -9.087, 5.634, 7.771],
      [0.031812, -0.234458, 28.917, -10.330, 10.720, 8.831, -9.079, 5.655, 7.771],
      [0.031320, -0.234458, 28.743, -10.306, 10.687, 8.641, -9.069, 5.680, 7.771],
      [0.030755, -0.234458, 28.542, -10.279, 10.648, 8.421, -9.057, 5.708, 7.771],
      [0.030123, -0.234458, 28.315, -10.248, 10.606, 8.172, -9.045, 5.741, 7.771],
      [0.029430, -0.234458, 28.061, -10.214, 10.558, 7.895, -9.031, 5.777, 7.771],
      [0.028681, -0.234458, 27.783, -10.177, 10.507, 7.591, -9.016, 5.816, 7.771],
      [0.027881, -0.234458, 27.481, -10.138, 10.452, 7.262, -9.001, 5.858, 7.771],
      [0.027035, -0.234458, 27.156, -10.097, 10.393, 6.907, -8.985, 5.904, 7.771],
      [0.026150, -0.234458, 26.808, -10.054, 10.331, 6.528, -8.969, 5.952, 7.771],
      [0.025229, -0.234458, 26.438, -10.009, 10.265, 6.125, -8.952, 6.003, 7.771],
      [0.024279, -0.234458, 26.047, -9.963, 10.197, 5.700, -8.936, 6.056, 7.771],
      [0.023306, -0.234458, 25.636, -9.916, 10.127, 5.253, -8.919, 6.112, 7.771],
      [0.022313, -0.234458, 25.204, -9.868, 10.054, 4.784, -8.902, 6.170, 7.771],
      [0.021307, -0.234458, 24.753, -9.819, 9.978, 4.295, -8.886, 6.230, 7.771],
      [0.020293, -0.234458, 24.284, -9.769, 9.901, 3.786, -8.870, 6.292, 7.771],
      [0.019276, -0.234458, 23.796, -9.719, 9.822, 3.257, -8.855, 6.357, 7.771],
      [0.018262, -0.234458, 23.290, -9.669, 9.741, 2.710, -8.841, 6.423, 7.771],
      [0.017256, -0.234458, 22.768, -9.619, 9.659, 2.145, -8.827, 6.491, 7.771],
      [0.016264, -0.234458, 22.229, -9.570, 9.575, 1.563, -8.815, 6.561, 7.771],
      [0.015290, -0.234458, 21.674, -9.520, 9.491, 0.964, -8.803, 6.633, 7.771],
      [0.014340, -0.234458, 21.105, -9.472, 9.405, 0.350, -8.793, 6.706, 7.771],
      [0.013420, -0.234458, 20.521, -9.424, 9.319, -0.279, -8.785, 6.780, 7.771],
      [0.012534, -0.234458, 19.925, -9.377, 9.232, -0.921, -8.777, 6.856, 7.771],
      [0.011688, -0.234458, 19.317, -9.332, 9.145, -1.575, -8.772, 6.933, 7.771],
      [0.010888, -0.234458, 18.699, -9.288, 9.058, -2.239, -8.768, 7.011, 7.771],
      [0.010139, -0.234458, 18.073, -9.245, 8.970, -2.911, -8.766, 7.090, 7.771],
      [0.009446, -0.234458, 17.443, -9.205, 8.884, -3.587, -8.766, 7.170, 7.771],
      [0.008815, -0.234458, 16.811, -9.166, 8.798, -4.264, -8.767, 7.249, 7.771],
      [0.008250, -0.234458, 16.185, -9.130, 8.714, -4.934, -8.771, 7.328, 7.771],
      [0.007757, -0.234458, 15.574, -9.096, 8.634, -5.589, -8.776, 7.405, 7.771],
      [0.007342, -0.234458, 14.991, -9.066, 8.557, -6.212, -8.782, 7.478, 7.771],
      [0.007010, -0.234458, 14.459, -9.040, 8.489, -6.780, -8.789, 7.546, 7.771],
      [0.006766, -0.234458, 14.015, -9.019, 8.432, -7.255, -8.796, 7.602, 7.771],
      [0.006616, -0.234458, 13.708, -9.005, 8.392, -7.582, -8.802, 7.641, 7.771],
      [0.006565, -0.234458, 13.596, -9.000, 8.378, -7.701, -8.804, 7.655, 7.771],
  ]),
});

/** The body for a hop row, the take-off foot `footX` from the centre mark toward the free side (fraction of height). */
export function stapuHopBody(standing: StapuSide, row: readonly number[], footX: number): StapuBody {
  const f = STAPU_HOP_FREE_LEG;
  const toFree = standing === 'R' ? 1 : -1;
  return {
    joints: { ...leg(standing, row.slice(2, 8), row[8]), ...leg(other(standing), f.slice(0, 6), f[6]), ...stapuHandsOnHips() },
    drop: row[0] - STAPU_FLOOR_CLEAR,
    shift: stapuShiftFor(standing) + toFree * (footX + row[1]),
  };
}

/** Still in the hop stance on the spot `footX` (0 the centre mark, ±`STAPU_HOP_D` a box). */
export function stapuHopStance(standing: StapuSide, footX: number): StapuBody {
  return stapuHopBody(standing, STAPU_HOP_GATHER[0], footX);
}

/**
 * From Level 1's lifted foot (`stapuOneLeg(standing, 'lift', 1)`) to the hop
 * stance at the centre mark, `p` 0 to 1: the free foot tucks higher behind
 * the standing calf, the standing foot stays planted, the pelvis still.
 */
export function stapuHopTuck(standing: StapuSide, p: number): StapuBody {
  const u = Math.max(0, Math.min(1, p));
  const from = stapuOneLeg(standing, 'lift', 1);
  const d = STAPU_STANDING_DIP;
  const s0 = stapuCurve(d.rows, (STAPU_STANCE_DROP - d.lo) / (d.hi - d.lo));
  const f0 = STAPU_FREE_PATHS.lift.rows[STAPU_FREE_PATHS.lift.rows.length - 1];
  const mix = (a: readonly number[], b: readonly number[]): number[] => a.map((v, i) => v + (b[i] - v) * u);
  const s = mix(s0, STAPU_HOP_STANCE);
  const f = mix(f0, STAPU_HOP_FREE_LEG);
  return {
    joints: { ...leg(standing, s), ...leg(other(standing), f.slice(0, 6), f[6]), ...stapuHandsOnHips() },
    drop: from.drop,
    shift: from.shift,
  };
}
