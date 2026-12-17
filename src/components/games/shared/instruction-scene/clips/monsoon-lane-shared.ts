/**
 * Monsoon Lane's step over the puddle, solved on the real rig, for every
 * level's "How it Works" clip (`clips/monsoon-lane-l1.ts`; Levels 2 and 3 add
 * their own tables for the higher bar and the wait).
 *
 * The lane is the activity's (`src/lib/monsoon-lane/monsoon-geometry.ts`
 * `LANE`, `monsoon-round.ts`): the puddle in the middle, where she stood for
 * the camera check, a bar across it, and a dry step either side. A crossing
 * goes from one dry step, over the puddle, to the other, toward her left and
 * her right in turn. Positions below are metres in her own frame (her left
 * +X, anterior +Z, floor 0), the lane's middle at X = 0.
 *
 *   on a step  hips 0.33 m from the middle (0.41 LL; the game's dry steps sit
 *              at 0.42 LL), ankles 6.5 cm either side of them: the inner
 *              ankle 0.33 LL from the middle, its foot 1.8 cm clear of the
 *              bar's brick post, as the game's inner foot on a dry step.
 *   the bar    the game draws it 0.1 LL above the resting ankle
 *              (`LEVEL1_SCRIPT.barLL`), so its centre stands 0.1776 m off the
 *              floor here, across the puddle from post to post
 *              (`LANE.BAR_HALF`, 0.215 LL).
 *
 * ── ONE CROSSING ──
 *
 * Solved toward her LEFT with the left foot leading (`CROSS_ROWS`); toward
 * her right is the same crossing mirrored (legs swapped, sideways shift
 * negated). From the start of the move, ms (`CROSS_BEATS`):
 *
 *     0  weight over the trailing (right) foot: hips 4.5 cm over it
 *   500  the leading foot rises straight up first (the inner foot starts
 *        next to the bar's post), then travels across high over the bar with
 *        the whole sole at least 3 cm above its top, and comes down well past
 *        the water at 0.50 LL; the hips follow it toward the middle as it
 *        comes down
 *  1600  leading foot down: a wide stance across the puddle, knees soft
 *  2100  the weight moves over the leading foot and the trailing foot rises
 *        the same way, crosses high over the bar, and comes straight down
 *        beside the leading foot on the far step
 *  3200  both feet over and down; hips centred over the new step
 *  3600  standing tall on the far step
 *
 * The foot is lifted until the WHOLE foot clears the bar the game draws: an
 * ankle 22.5 cm up (0.28 LL). The engine counts a foot as over once its ankle
 * is 0.08 LL above the other (`monsoon-cross.ts`, CLEAR_FRAC of the bar), so
 * the demonstration clears the rule with room to spare, and never shows a
 * foot passing through the bar.
 *
 * `MOVE_ROWS`: the first crossing starts from the middle of the lane, so she
 * first steps to the dry step on her right ("Step to the dry step on your
 * right", the round's `move` stage): the right foot out, then the left.
 *
 * Rows: [rootShift, rootDrop, hipL flex/abduct/twist, kneeL flex/abduct/twist,
 * hipR x3, kneeR x3], every 50 ms. Ankles stay at the stance's flat
 * (7.7711, twist -8), which keeps each sole level, in the air too.
 */

import type { JointPose, Keyframe } from '../clip-types';
import type { JointId } from '../rig-map';
import { MANGO_ARMS } from './mango-season-l1';

type Pose = Partial<Record<JointId, JointPose>>;
/** [rootShift, rootDrop, hipL x3, kneeL x3, hipR x3, kneeR x3], every 50 ms. */
export type MonsoonRow = readonly number[];
type Row = MonsoonRow;

/** The rig and the lane, metres, her own frame (see the header). */
export const MONSOON_RIG = Object.freeze({
  height: 1.7,
  /** Leg length, hip-knee plus knee-ankle: the engine's LL. */
  legLength: 0.7977,
  /** Ankle joint height and depth standing (the engine's ankle points). */
  ankleY: 0.0978,
  ankleZ: 0.1134,
  /** Hips on a dry step, from the lane's middle. */
  spot: 0.33,
  /** Ankles either side of the hips on a step. */
  stanceHalf: 0.065,
  /** The foot's middle, front to back (heel 0.05, toes 0.29): where the puddle and the bar lie. */
  footZ: 0.17,
  /** How high the ankle rises over the bar. */
  lift: 0.225,
});

const LL = MONSOON_RIG.legLength;

/** The lane, metres (from `LANE`, at this leg length). */
export const MONSOON_LANE = Object.freeze({
  /** The dry steps' centres and half-width (drawn at SPOT_U + 0.02, 0.5 LL wide). */
  stepX: (0.42 + 0.02) * LL,
  stepHalf: 0.25 * LL,
  /** The water and the wet ground round it, half-widths. */
  puddleHalf: 0.19 * LL,
  wetHalf: 0.28 * LL,
  /** The bar: half its length, its centre's height off the floor, its radius. */
  barHalf: 0.215 * LL,
  barY: MONSOON_RIG.ankleY + 0.1 * LL,
  barR: 0.019,
  /** The brick posts' half-width. */
  brickHalf: 0.016,
});

const CROSS_ROWS: readonly Row[] = Object.freeze([
  [-0.194118, 0.002369, 12.728, -3.582, 7.073, -10.051, -3.53, 6.999, 12.728, -3.583, 7.073, -10.051, -3.53, 6.999],
  [-0.194859, 0.002501, 13.344, -3.499, 7.069, -9.418, -3.432, 6.968, 13.189, -3.682, 7.107, -9.537, -3.616, 7.001],
  [-0.196871, 0.002858, 14.443, -3.263, 7.035, -8.309, -3.173, 6.905, 14.036, -3.947, 7.194, -8.573, -3.852, 7.011],
  [-0.199835, 0.003385, 15.558, -2.904, 6.96, -7.212, -2.799, 6.837, 14.882, -4.336, 7.319, -7.578, -4.206, 7.028],
  [-0.203435, 0.004025, 16.583, -2.46, 6.845, -6.229, -2.35, 6.776, 15.635, -4.808, 7.474, -6.661, -4.639, 7.044],
  [-0.207353, 0.004722, 17.484, -1.968, 6.702, -5.385, -1.863, 6.727, 16.267, -5.322, 7.647, -5.86, -5.112, 7.057],
  [-0.211271, 0.005418, 18.244, -1.469, 6.543, -4.689, -1.377, 6.689, 16.774, -5.838, 7.823, -5.191, -5.587, 7.065],
  [-0.214871, 0.006058, 18.855, -1.005, 6.385, -4.143, -0.931, 6.664, 17.16, -6.314, 7.988, -4.659, -6.026, 7.069],
  [-0.217835, 0.006585, 19.307, -0.619, 6.249, -3.745, -0.563, 6.647, 17.432, -6.706, 8.125, -4.269, -6.387, 7.069],
  [-0.219847, 0.006943, 19.593, -0.356, 6.153, -3.498, -0.314, 6.639, 17.595, -6.972, 8.218, -4.026, -6.633, 7.068],
  [-0.220588, 0.007075, 19.694, -0.259, 6.117, -3.412, -0.222, 6.636, 17.652, -7.07, 8.253, -3.94, -6.724, 7.068],
  [-0.220588, 0.007075, 25.404, -0.186, 5.905, 2.688, -0.139, 6.833, 17.652, -7.07, 8.253, -3.94, -6.724, 7.068],
  [-0.220588, 0.007075, 34.076, 0.036, 5.503, 12.009, 0.077, 7.173, 17.652, -7.07, 8.253, -3.94, -6.724, 7.068],
  [-0.220588, 0.007075, 41.962, 0.414, 4.988, 20.58, 0.399, 7.571, 17.652, -7.07, 8.253, -3.94, -6.724, 7.068],
  [-0.220588, 0.007075, 48.349, 0.926, 4.377, 27.632, 0.795, 8.006, 17.652, -7.07, 8.253, -3.94, -6.724, 7.068],
  [-0.220588, 0.007075, 52.79, 1.465, 3.775, 32.623, 1.182, 8.409, 17.652, -7.07, 8.253, -3.94, -6.724, 7.068],
  [-0.220588, 0.007075, 54.773, 2.604, 2.758, 34.781, 1.971, 8.952, 17.652, -7.07, 8.253, -3.94, -6.724, 7.068],
  [-0.220588, 0.007075, 54.711, 6.46, -0.401, 34.282, 4.638, 10.437, 17.652, -7.07, 8.253, -3.94, -6.724, 7.068],
  [-0.220588, 0.007134, 53.865, 14.155, -6.643, 32.703, 9.957, 13.222, 17.709, -7.073, 8.258, -3.879, -6.724, 7.063],
  [-0.22045, 0.00813, 51.278, 24.4, -14.636, 29.47, 17.306, 16.493, 18.623, -7.099, 8.341, -2.905, -6.705, 6.982],
  [-0.215862, 0.010213, 46.767, 33.574, -20.966, 24.705, 24.631, 18.584, 20.558, -6.595, 8.319, -0.986, -6.142, 6.816],
  [-0.205556, 0.013198, 41.2, 40.053, -24.123, 19.158, 30.787, 18.725, 22.97, -5.333, 7.995, 1.257, -4.876, 6.682],
  [-0.190591, 0.016898, 35.626, 44.1, -24.543, 13.703, 35.54, 17.152, 25.382, -3.366, 7.269, 3.361, -3.011, 6.686],
  [-0.172026, 0.021128, 31.005, 46.472, -23.493, 9.229, 38.947, 14.796, 27.522, -0.77, 6.106, 5.086, -0.652, 6.865],
  [-0.15092, 0.025703, 28.216, 47.884, -22.574, 6.62, 41.077, 13.052, 29.213, 2.337, 4.548, 6.301, 2.082, 7.195],
  [-0.128331, 0.030435, 27.9, 48.818, -23.132, 6.546, 41.954, 13.18, 30.346, 5.782, 2.714, 6.948, 5.048, 7.605],
  [-0.105319, 0.035139, 29.853, 49.374, -25.217, 8.775, 41.683, 15.188, 30.879, 9.343, 0.784, 7.027, 8.086, 7.998],
  [-0.082942, 0.039629, 32.295, 47.394, -25.256, 10.853, 39.232, 16.241, 30.843, 12.78, -1.039, 6.603, 11.031, 8.28],
  [-0.062259, 0.04372, 33.483, 42.616, -21.896, 11.039, 35.062, 15.07, 30.342, 15.871, -2.582, 5.795, 13.725, 8.39],
  [-0.04433, 0.047225, 32.463, 36.549, -16.483, 8.864, 30.519, 12.431, 29.547, 18.442, -3.739, 4.773, 16.027, 8.318],
  [-0.030212, 0.049959, 29.044, 30.819, -10.691, 4.456, 26.666, 9.237, 28.678, 20.373, -4.491, 3.749, 17.815, 8.122],
  [-0.020965, 0.051735, 23.925, 26.672, -5.785, -1.394, 24.219, 6.106, 27.986, 21.586, -4.89, 2.966, 18.974, 7.912],
  [-0.017647, 0.052369, 20.376, 25.013, -3.331, -5.291, 23.453, 4.272, 27.713, 22.01, -5.013, 2.661, 19.388, 7.819],
  [-0.016659, 0.052369, 20.684, 24.951, -3.448, -4.961, 23.332, 4.441, 27.562, 22.11, -5.008, 2.495, 19.5, 7.76],
  [-0.013976, 0.052369, 21.462, 24.771, -3.73, -4.126, 23.008, 4.862, 27.145, 22.377, -4.987, 2.035, 19.805, 7.592],
  [-0.010024, 0.052369, 22.49, 24.485, -4.068, -3.021, 22.541, 5.406, 26.5, 22.761, -4.931, 1.328, 20.252, 7.323],
  [-0.005224, 0.052369, 23.6, 24.111, -4.385, -1.824, 21.986, 5.973, 25.666, 23.209, -4.821, 0.418, 20.796, 6.957],
  [0, 0.052369, 24.683, 23.673, -4.641, -0.651, 21.389, 6.501, 24.683, 23.673, -4.641, -0.651, 21.389, 6.501],
  [0.005224, 0.052369, 25.666, 23.209, -4.821, 0.418, 20.796, 6.957, 23.6, 24.11, -4.385, -1.823, 21.985, 5.973],
  [0.010024, 0.052369, 26.5, 22.761, -4.931, 1.328, 20.253, 7.323, 22.49, 24.485, -4.068, -3.021, 22.541, 5.406],
  [0.013976, 0.052369, 27.144, 22.377, -4.987, 2.035, 19.805, 7.592, 21.462, 24.771, -3.73, -4.126, 23.008, 4.863],
  [0.016659, 0.052369, 27.562, 22.11, -5.008, 2.495, 19.5, 7.76, 20.684, 24.951, -3.448, -4.96, 23.332, 4.441],
  [0.017647, 0.052369, 27.713, 22.01, -5.013, 2.66, 19.388, 7.819, 20.377, 25.013, -3.331, -5.29, 23.453, 4.272],
  [0.024808, 0.052369, 28.749, 21.262, -4.999, 3.808, 18.571, 8.203, 23.312, 27.046, -5.671, -2.041, 24.686, 5.768],
  [0.043943, 0.052369, 31.133, 19.081, -4.604, 6.498, 16.352, 8.918, 27.24, 32.192, -10.565, 2.613, 28.275, 8.338],
  [0.07153, 0.052369, 33.806, 15.503, -3.301, 9.654, 13.024, 9.335, 28.913, 39.076, -16.145, 5.388, 33.609, 10.691],
  [0.104048, 0.052369, 36.001, 10.714, -0.918, 12.518, 8.883, 9.134, 27.76, 45.877, -20.524, 5.608, 39.598, 11.846],
  [0.137975, 0.052223, 37.236, 5.212, 2.25, 14.593, 4.325, 8.34, 24.348, 50.79, -21.722, 3.42, 44.934, 10.598],
  [0.169788, 0.051369, 37.284, -0.2, 5.537, 15.549, -0.109, 7.243, 19.695, 52.563, -18.489, -0.757, 48.33, 6.077],
  [0.195967, 0.049835, 36.44, -4.618, 8.188, 15.513, -3.787, 6.259, 15.76, 51.904, -13.526, -4.941, 49.455, 0.82],
  [0.212989, 0.047714, 35.27, -7.359, 9.739, 14.863, -6.138, 5.675, 18.445, 51.885, -16.577, -2.254, 48.28, 4.274],
  [0.217647, 0.045102, 34.341, -8.013, 10.044, 14.021, -6.741, 5.589, 25.548, 51.666, -23.624, 4.944, 45.186, 12.26],
  [0.217647, 0.042093, 33.482, -7.907, 9.914, 13.078, -6.696, 5.676, 33.419, 50.024, -28.544, 12.776, 40.899, 18.488],
  [0.217647, 0.038782, 32.497, -7.792, 9.772, 11.999, -6.648, 5.774, 41.423, 46.121, -29.842, 20.598, 35.206, 21.755],
  [0.217099, 0.035263, 31.425, -7.59, 9.579, 10.807, -6.528, 5.893, 48.943, 38.738, -26.47, 27.89, 27.701, 21.679],
  [0.215596, 0.03163, 30.297, -7.249, 9.316, 9.523, -6.286, 6.034, 54.577, 27.347, -18.109, 33.545, 18.69, 18.486],
  [0.213351, 0.027979, 29.12, -6.81, 9.013, 8.161, -5.955, 6.183, 57.227, 14.396, -7.395, 36.744, 9.791, 13.796],
  [0.210576, 0.024403, 27.898, -6.311, 8.693, 6.739, -5.567, 6.326, 57.499, 4.25, 1.227, 37.818, 3.053, 9.775],
  [0.207482, 0.020997, 26.645, -5.787, 8.379, 5.278, -5.15, 6.456, 56.855, -1.201, 5.84, 37.716, -0.648, 7.499],
  [0.204282, 0.017856, 25.385, -5.27, 8.087, 3.811, -4.731, 6.564, 54.35, -3.056, 7.383, 35.076, -2.011, 6.676],
  [0.201189, 0.015074, 24.153, -4.788, 7.83, 2.384, -4.336, 6.648, 49.542, -3.644, 7.808, 29.715, -2.594, 6.408],
  [0.198413, 0.012745, 23.01, -4.369, 7.619, 1.066, -3.988, 6.708, 42.892, -3.878, 7.876, 22.384, -2.981, 6.349],
  [0.196168, 0.010965, 22.043, -4.037, 7.461, -0.042, -3.711, 6.746, 34.875, -3.892, 7.722, 13.668, -3.225, 6.449],
  [0.194666, 0.009828, 21.371, -3.82, 7.362, -0.81, -3.528, 6.765, 26.338, -3.808, 7.482, 4.484, -3.385, 6.637],
  [0.194118, 0.009428, 21.122, -3.741, 7.327, -1.094, -3.461, 6.771, 21.122, -3.741, 7.327, -1.094, -3.461, 6.771],
  [0.194118, 0.009125, 20.915, -3.736, 7.32, -1.316, -3.462, 6.777, 20.915, -3.736, 7.32, -1.316, -3.462, 6.777],
  [0.194118, 0.008325, 20.345, -3.723, 7.301, -1.925, -3.465, 6.792, 20.345, -3.723, 7.301, -1.925, -3.465, 6.792],
  [0.194118, 0.007194, 19.472, -3.703, 7.273, -2.859, -3.469, 6.815, 19.472, -3.703, 7.273, -2.859, -3.469, 6.815],
  [0.194118, 0.005898, 18.338, -3.679, 7.237, -4.071, -3.476, 6.846, 18.338, -3.68, 7.237, -4.071, -3.477, 6.846],
  [0.194118, 0.004602, 16.977, -3.653, 7.196, -5.523, -3.487, 6.882, 16.977, -3.653, 7.196, -5.523, -3.487, 6.882],
  [0.194118, 0.003472, 15.432, -3.625, 7.15, -7.171, -3.5, 6.924, 15.432, -3.625, 7.15, -7.171, -3.5, 6.924],
  [0.194118, 0.002672, 13.798, -3.598, 7.103, -8.912, -3.517, 6.969, 13.798, -3.599, 7.103, -8.912, -3.518, 6.969],
  [0.194118, 0.002369, 12.728, -3.582, 7.073, -10.051, -3.53, 6.999, 12.728, -3.583, 7.073, -10.051, -3.53, 6.999],
]);

const MOVE_ROWS: readonly Row[] = Object.freeze([
  [0, 0.002369, 13.515, -2.104, 6.747, -9.575, -2.055, 6.742, 13.515, -2.104, 6.747, -9.575, -2.056, 6.742],
  [-0.001415, 0.005767, 18.556, -1.961, 6.695, -4.245, -1.841, 6.729, 23.159, -2.373, 6.838, 0.76, -2.152, 6.742],
  [-0.005376, 0.007872, 20.356, -1.454, 6.512, -2.44, -1.339, 6.714, 27.15, -2.765, 7.025, 5.117, -2.432, 6.706],
  [-0.01146, 0.009639, 21.614, -0.648, 6.2, -1.274, -0.578, 6.712, 30.046, -2.445, 6.886, 8.156, -2.095, 6.73],
  [-0.019242, 0.011195, 22.545, 0.401, 5.773, -0.501, 0.395, 6.723, 32.254, -1.392, 6.329, 10.315, -1.151, 6.894],
  [-0.028297, 0.012588, 23.207, 1.636, 5.258, -0.042, 1.527, 6.742, 33.843, 0.27, 5.381, 11.711, 0.274, 7.203],
  [-0.038201, 0.013843, 23.622, 2.994, 4.686, 0.142, 2.764, 6.758, 34.805, 2.357, 4.151, 12.381, 2.022, 7.605],
  [-0.048529, 0.014971, 23.803, 4.409, 4.095, 0.08, 4.053, 6.755, 35.123, 4.632, 2.813, 12.354, 3.912, 8.012],
  [-0.058858, 0.01598, 23.771, 5.816, 3.525, -0.194, 5.338, 6.723, 34.808, 6.834, 1.572, 11.681, 5.755, 8.324],
  [-0.068762, 0.016875, 23.558, 7.15, 3.01, -0.637, 6.567, 6.653, 33.916, 8.718, 0.618, 10.446, 7.37, 8.462],
  [-0.077817, 0.017656, 23.216, 8.352, 2.577, -1.186, 7.687, 6.547, 32.537, 10.086, 0.085, 8.759, 8.607, 8.384],
  [-0.085599, 0.018326, 22.814, 9.37, 2.24, -1.763, 8.647, 6.419, 30.787, 10.799, 0.031, 6.751, 9.34, 8.104],
  [-0.091682, 0.018884, 22.446, 10.156, 1.999, -2.265, 9.397, 6.295, 28.791, 10.77, 0.444, 4.566, 9.467, 7.679],
  [-0.095644, 0.019331, 22.222, 10.668, 1.843, -2.571, 9.888, 6.211, 26.611, 10.028, 1.231, 2.274, 8.975, 7.194],
  [-0.097059, 0.019666, 22.249, 10.865, 1.76, -2.567, 10.067, 6.204, 23.65, 9.408, 2.067, -0.862, 8.624, 6.59],
  [-0.098894, 0.01989, 22.142, 11.102, 1.69, -2.711, 10.295, 6.162, 23.958, 9.193, 2.1, -0.499, 8.407, 6.659],
  [-0.103271, 0.020002, 21.575, 11.624, 1.613, -3.385, 10.827, 5.982, 24.424, 8.644, 2.248, 0.081, 7.879, 6.765],
  [-0.108494, 0.020002, 20.704, 12.219, 1.59, -4.394, 11.462, 5.702, 24.859, 7.971, 2.462, 0.649, 7.243, 6.856],
  [-0.112871, 0.01989, 19.759, 12.69, 1.649, -5.466, 11.996, 5.392, 25.13, 7.392, 2.669, 1.028, 6.706, 6.907],
  [-0.114706, 0.019666, 19.146, 12.862, 1.742, -6.145, 12.22, 5.198, 25.147, 7.138, 2.777, 1.085, 6.476, 6.911],
  [-0.115863, 0.019331, 23.331, 13.628, 0.379, -1.692, 12.507, 6.32, 25.057, 6.967, 2.864, 1.014, 6.326, 6.898],
  [-0.119105, 0.018884, 26.011, 14.369, -0.65, 1.16, 12.894, 7.068, 25.046, 6.516, 3.06, 1.072, 5.918, 6.898],
  [-0.124082, 0.018326, 28.583, 14.268, -1.271, 3.984, 12.534, 7.791, 25.066, 5.827, 3.354, 1.204, 5.295, 6.902],
  [-0.130449, 0.017656, 30.935, 13.278, -1.329, 6.658, 11.448, 8.345, 25.069, 4.944, 3.732, 1.355, 4.498, 6.902],
  [-0.137858, 0.016875, 32.876, 11.469, -0.754, 8.977, 9.747, 8.611, 25.007, 3.915, 4.178, 1.467, 3.57, 6.89],
  [-0.145961, 0.01598, 34.238, 8.977, 0.417, 10.769, 7.567, 8.551, 24.839, 2.787, 4.671, 1.492, 2.553, 6.865],
  [-0.154412, 0.014971, 34.892, 6.036, 2.024, 11.888, 5.088, 8.211, 24.533, 1.613, 5.185, 1.388, 1.492, 6.83],
  [-0.162862, 0.013843, 34.761, 2.964, 3.806, 12.229, 2.531, 7.703, 24.065, 0.444, 5.691, 1.121, 0.432, 6.793],
  [-0.170966, 0.012588, 33.842, 0.116, 5.467, 11.739, 0.144, 7.178, 23.418, -0.666, 6.161, 0.66, -0.584, 6.761],
  [-0.178374, 0.011195, 32.188, -2.187, 6.753, 10.408, -1.835, 6.772, 22.574, -1.665, 6.566, -0.024, -1.51, 6.744],
  [-0.184741, 0.009639, 29.87, -3.705, 7.514, 8.242, -3.2, 6.572, 21.506, -2.506, 6.883, -0.974, -2.304, 6.749],
  [-0.189719, 0.007872, 26.881, -4.284, 7.71, 5.175, -3.796, 6.583, 20.145, -3.142, 7.096, -2.277, -2.926, 6.779],
  [-0.19296, 0.005767, 22.872, -3.941, 7.448, 0.818, -3.599, 6.722, 18.257, -3.529, 7.188, -4.192, -3.335, 6.838],
  [-0.194118, 0.002369, 12.728, -3.582, 7.073, -10.051, -3.53, 6.999, 12.728, -3.583, 7.073, -10.051, -3.53, 6.999],
  [-0.194118, 0.002369, 12.728, -3.582, 7.073, -10.051, -3.53, 6.999, 12.728, -3.583, 7.073, -10.051, -3.53, 6.999],
  [-0.194118, 0.002369, 12.728, -3.582, 7.073, -10.051, -3.53, 6.999, 12.728, -3.583, 7.073, -10.051, -3.53, 6.999],
  [-0.194118, 0.002369, 12.728, -3.582, 7.073, -10.051, -3.53, 6.999, 12.728, -3.583, 7.073, -10.051, -3.53, 6.999],
  [-0.194118, 0.002369, 12.728, -3.582, 7.073, -10.051, -3.53, 6.999, 12.728, -3.583, 7.073, -10.051, -3.53, 6.999],
  [-0.194118, 0.002369, 12.728, -3.582, 7.073, -10.051, -3.53, 6.999, 12.728, -3.583, 7.073, -10.051, -3.53, 6.999],
  [-0.194118, 0.002369, 12.728, -3.582, 7.073, -10.051, -3.53, 6.999, 12.728, -3.583, 7.073, -10.051, -3.53, 6.999],
]);

const ROW_MS = 50;

/** One crossing, from the start of the move, ms (see the header). */
export const CROSS_BEATS = Object.freeze({ shift: 0, lift: 500, leadDown: 1600, trail: 2100, trailDown: 3200, stood: 3600 });

/**
 * One level's crossing, solved on the rig: its rows (toward her left, the
 * left foot leading, every 50 ms from the start of the move) and its beats.
 * Level 1's is `MONSOON_L1_STEP`; a higher bar brings its own
 * (`clips/monsoon-lane-l2.ts`).
 */
export interface MonsoonStep {
  readonly rows: readonly MonsoonRow[];
  readonly beats: {
    readonly shift: number; readonly lift: number; readonly leadDown: number; readonly trail: number; readonly trailDown: number; readonly stood: number;
    /**
     * Level 3's wait on one leg (`clips/monsoon-lane-l3.ts`): the leading foot
     * leaves the ground (`up`), is held up while the wave passes, the wave has
     * passed (`passed`, the round's `cross` stage), and the foot sets off over
     * the bar (`carry`). Left out at Levels 1 and 2.
     */
    readonly wait?: { readonly up: number; readonly passed: number; readonly carry: number };
  };
}

/** Level 1's crossing over the ankle-high bar. */
export const MONSOON_L1_STEP: MonsoonStep = Object.freeze({ rows: CROSS_ROWS, beats: CROSS_BEATS });
/** The first move to the dry step, ms: right foot up/down, left foot up/down, standing. */
export const MOVE_BEATS = Object.freeze({ rUp: 0, rDown: 700, lUp: 950, lDown: 1650, stood: 1950 });

export type MonsoonDir = 'left' | 'right';

/** One crossing, beat by beat (clip ms). */
export interface MonsoonCrossing {
  /** 0-based. */
  readonly index: number;
  /** Toward her left or right; the leading foot is the same side. */
  readonly dir: MonsoonDir;
  /** Standing still on the start step (`ready`): the puddle shows faintly. */
  readonly ready: number;
  /** The crossing is called (`cross`): the puddle fills, the bar and the path show. */
  readonly call: number;
  /** She starts to move: weight over the trailing foot. */
  readonly go: number;
  readonly leadUp: number;
  readonly leadDown: number;
  readonly trailUp: number;
  /** Both feet over (`settle` begins). */
  readonly trailDown: number;
  readonly stood: number;
  /** The hips are quiet: the ring of stillness starts to fill. */
  readonly settled: number;
  /** Two seconds still: the ring is full, "Dry!", and the verdict. */
  readonly dry: number;
  /** The verdict's end: the next crossing, or home. */
  readonly next: number;
  /**
   * Level 3 only. `call` is then the wait's call (the scooter, "lift your
   * knee"); the leading foot leaves the ground at `waitUp`, the wave starts
   * rolling at `waveFrom` (HOLD.START_MS later), it has passed at `passed`
   * (the bar's call, `cross`), and the foot sets off over the bar at `carry`.
   */
  readonly waitUp?: number;
  readonly waveFrom?: number;
  readonly passed?: number;
  readonly carry?: number;
}

/** Level 3: the wait begins this long after the foot leaves the ground (`monsoon-hold.ts` HOLD.START_MS). */
export const MONSOON_WAIT_START_MS = 250;

/** The round's beats (`monsoon-round.ts` ROUND, LEVEL1_SCRIPT; `monsoon-settle.ts` SETTLE). */
export const MONSOON_READY_MS = 700;
export const MONSOON_RESPOND_MS = 600;
/** Quiet comes this long after the second foot lands (QUIET_CONFIRM_MS is back-dated). */
export const MONSOON_QUIET_MS = 200;
export const MONSOON_HOLD_MS = 2000;
export const MONSOON_VERDICT_MS = 1100;

function crossing(index: number, ready: number, step: MonsoonStep): MonsoonCrossing {
  const call = ready + MONSOON_READY_MS;
  const go = call + MONSOON_RESPOND_MS;
  const B = step.beats;
  const trailDown = go + B.trailDown;
  const settled = trailDown + MONSOON_QUIET_MS;
  const dry = settled + MONSOON_HOLD_MS;
  return {
    index,
    // From the middle the first goes to her left (`plan`: the left quota first); then they alternate.
    dir: index % 2 === 0 ? 'left' : 'right',
    ready, call, go,
    leadUp: go + B.lift, leadDown: go + B.leadDown, trailUp: go + B.trail, trailDown,
    stood: go + B.stood, settled, dry, next: dry + MONSOON_VERDICT_MS,
    ...(B.wait ? {
      waitUp: go + B.wait.up, waveFrom: go + B.wait.up + MONSOON_WAIT_START_MS, passed: go + B.wait.passed, carry: go + B.wait.carry,
    } : {}),
  };
}

/** One level's clip, beat by beat. */
export interface MonsoonTimeline {
  /** The camera check: standing tall in the middle, feet under the hips. */
  readonly calibration: { readonly from: number; readonly to: number };
  /** The story card. */
  readonly intro: { readonly from: number; readonly to: number };
  /** "Step to the dry step on your right." */
  readonly move: { readonly from: number; readonly to: number };
  readonly crossings: readonly MonsoonCrossing[];
  /** Home: the family at the door. */
  readonly ending: { readonly from: number; readonly to: number };
  readonly durationMs: number;
  /** The crossing her body plays, each time. */
  readonly step: MonsoonStep;
}

export function monsoonTimeline(count: number, step: MonsoonStep = MONSOON_L1_STEP): MonsoonTimeline {
  const calibration = Object.freeze({ from: 0, to: 2400 });
  const intro = Object.freeze({ from: 2400, to: 3800 });
  const move = Object.freeze({ from: 3900, to: 3900 + MOVE_BEATS.stood });
  const crossings: MonsoonCrossing[] = [crossing(0, move.to + 100, step)];
  for (let i = 1; i < count; i += 1) crossings.push(crossing(i, crossings[i - 1].next, step));
  const last = crossings[crossings.length - 1];
  const ending = Object.freeze({ from: last.next, to: last.next + 6500 });
  return Object.freeze({
    calibration, intro, move, crossings: Object.freeze(crossings), ending, durationMs: ending.to + 300, step,
  });
}

/** The crossing under way (or just finished) at clip time t, or null before the first. */
export function crossingAt(tl: MonsoonTimeline, t: number): MonsoonCrossing | null {
  let found: MonsoonCrossing | null = null;
  for (const c of tl.crossings) if (t >= c.ready) found = c;
  return found;
}

// ── Sampling ───────────────────────────────────────────────────────────

const smooth = (u: number): number => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};
const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;

/** A row table every ROW_MS, read linearly, held at the ends. */
function rowAt(rows: readonly Row[], ms: number): number[] {
  const x = Math.max(0, Math.min(rows.length - 1, ms / ROW_MS));
  const i = Math.min(rows.length - 2, Math.floor(x));
  const f = x - i;
  return rows[i].map((v, c) => lerp(v, rows[i + 1][c], f));
}

/** Mirror a crossing row: toward her right instead of her left. */
function mirror(r: readonly number[]): number[] {
  return [-r[0], r[1], ...r.slice(8, 14), ...r.slice(2, 8)];
}

/** The legs and the root at clip time t: [shift, drop, hipL x3, kneeL x3, hipR x3, kneeR x3]. */
function legsAt(tl: MonsoonTimeline, t: number): number[] {
  if (t < tl.move.from) return [...MOVE_ROWS[0]];
  const c = crossingAt(tl, t);
  if (!c) return rowAt(MOVE_ROWS, t - tl.move.from);
  const r = rowAt(tl.step.rows, t - c.go);
  return c.dir === 'left' ? r : mirror(r);
}

/** The left arm relaxed (Mango Season's row, by her sides), and a little out for balance on one leg. */
const ARM_RELAXED: Row = MANGO_ARMS.relaxed;
const ARM_BALANCE: Row = Object.freeze([6, -24, 0, 14, -28, 0, 14, -28, 0]);

/** 0 standing on both feet .. 1 balancing on one: the arms ease out a little. */
function balanceAt(tl: MonsoonTimeline, t: number): number {
  const c = crossingAt(tl, t);
  if (!c) return 0;
  const k = (from: number, to: number): number => smooth((t - from) / 250) * (1 - smooth((t - to) / 400));
  return Math.max(k(c.leadUp - 200, c.leadDown), k(c.trailUp - 200, c.trailDown));
}

/** Looking down at the puddle while it is called and crossed; 0 standing tall. */
function lookAt(tl: MonsoonTimeline, t: number): number {
  const c = crossingAt(tl, t);
  if (!c) return 0;
  return smooth((t - c.call) / 500) * (1 - smooth((t - c.trailDown - 150) / 600));
}

function legPose(side: 'L' | 'R', r: readonly number[]): Pose {
  return {
    [`hip${side}`]: { flex: r[0], abduct: r[1], twist: r[2] },
    [`knee${side}`]: { flex: r[3], abduct: r[4], twist: r[5] },
    [`ankle${side}`]: { flex: 7.7711, twist: -8 },
  } as Pose;
}
function armPose(side: 'L' | 'R', r: readonly number[]): Pose {
  return {
    [`shoulder${side}`]: { flex: r[0], abduct: r[1], twist: r[2] },
    [`elbow${side}`]: { flex: r[3], abduct: r[4], twist: r[5] },
    [`wrist${side}`]: { flex: r[6], abduct: r[7], twist: r[8] },
  } as Pose;
}

/**
 * Level 3's wait: her legs hold one pose on one leg, but the arms keep
 * balancing, a slow small drift out and in at the shoulders (degrees of
 * abduction), as anyone standing on one leg does. 0 outside a wait.
 */
function waitDriftAt(tl: MonsoonTimeline, t: number): number {
  const c = crossingAt(tl, t);
  if (!c || c.waveFrom === undefined || c.carry === undefined) return 0;
  const k = smooth((t - c.waveFrom) / 400) * (1 - smooth((t - c.carry + 300) / 300));
  return k * 2.5 * Math.sin(((t - c.waveFrom) / 1500) * Math.PI * 2);
}

function keyAt(tl: MonsoonTimeline, t: number): Keyframe {
  const legs = legsAt(tl, t);
  const b = balanceAt(tl, t);
  const arm = ARM_RELAXED.map((v, i) => lerp(v, ARM_BALANCE[i], b));
  const drift = waitDriftAt(tl, t);
  const armL = drift ? arm.map((v, i) => (i === 1 ? v + drift : v)) : arm;
  const armR = drift ? arm.map((v, i) => (i === 1 ? v - drift : v)) : arm;
  const look = lookAt(tl, t);
  return {
    t,
    joints: {
      ...legPose('L', legs.slice(2, 8)),
      ...legPose('R', legs.slice(8, 14)),
      ...armPose('L', armL),
      ...armPose('R', armR),
      // Eyes on the puddle: the head tips forward a little (forward is negative on this rig).
      neck: { flex: -5 * look },
      head: { flex: -9 * look },
    },
    rootShift: legs[0],
    rootDrop: legs[1],
    ease: 'linear',
  };
}

const SAMPLE_MS = 25;

/** A timeline's keys, sampled every 25 ms. */
export function buildMonsoonKeys(tl: MonsoonTimeline): Keyframe[] {
  const keys: Keyframe[] = [];
  for (let t = 0; t <= tl.durationMs; t += SAMPLE_MS) keys.push(keyAt(tl, t));
  return keys;
}
