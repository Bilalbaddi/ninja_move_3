/**
 * Boulders of Hampi · Level 1, The River Bank (`boulders-hampi-l1`): a wide
 * sideways step from one flat rock onto the next, landing on one leg and
 * holding still, as the activity plays it (`src/lib/hampi/hampi-round.ts`,
 * `LEVEL1_SCRIPT`, mode `step`; `hampi-landing.ts`; "Seven Camera-Ready
 * Balance Activities", activity 7).
 *
 * The brief's Level 1: "The River Bank. Flat rocks close together at the
 * water's edge. A wide sideways step onto one leg. One foot is always on the
 * ground." The steps: "The camera checks my position and measures my leg
 * length, so the gap between boulders is set fairly for my height. I stand on
 * one leg on the glowing boulder, hands on hips. The next boulder lights up to
 * my side. I step or leap sideways onto it, landing on the other foot only. I
 * hold the landing still for 3 seconds, with my free foot off the floor. The
 * boulder turns gold when I am steady. I then go back the other way. Each
 * level has five landings on each leg." The game adds a breather after the
 * fifth. So, on the real rig:
 *
 *   camera check  she stands tall on the rock, both feet down, hands on hips
 *   onto A        the left boulder glows under her left foot ("Step onto the
 *                 glowing boulder, and stand on your left leg, hands on your
 *                 hips"): her hips move over the left foot and the right foot
 *                 lifts; held on one leg, the rock settles under her and the
 *                 other boulder lights to her right (`LANDING.PLACE_MS`)
 *   step          after a short beat she steps sideways: the lifted right foot
 *                 swings out and down to the lit rock, the ball of the foot
 *                 first, the standing knee softening; the heel lowers as the
 *                 hips travel across (both feet down: one foot is always on
 *                 the ground); then the left heel rises, the left foot leaves
 *                 its rock and comes up beside the right calf
 *   hold          on the right leg, hands on hips, the free foot off the rock,
 *                 still; the rock turns gold once she is steady and the hold
 *                 runs its three seconds (`HOLD_MS`)
 *   back          a breath, the left rock lights, and the same step back the
 *                 other way, landing on the left foot. Ten landings alternate
 *                 legs: right, left, ... five on each
 *   breather      after the fifth: the free foot down, both feet on the rock,
 *                 a rest; then onto one leg again and on
 *   end           after the tenth: the free foot down
 *
 * Every landing here is clean: the free foot stays up, no extra hop, hands on
 * the hips, the standing foot never moves on its rock.
 *
 * ── HOW THE BODY IS MOVED ──
 *
 * Everything that stands on one leg or both is Stapu Champion's
 * (`stapu-shared.ts`, solved on the real rig): the two-foot start with hands
 * on hips, the weight shift, the lift of the free foot (sole 6 cm off the
 * floor, the foot a little behind), its settle and the heel lowering to put it
 * down. They are carried sideways whole (`rootShift`) to stand on the rock:
 * the camera-check origin `HAMPI_LAYOUT.startX` to her left of the frame's
 * middle puts her left ankle on rock A's centre, and the same distance to her
 * right puts her right ankle on rock B's.
 *
 * The step itself (`HAMPI_STEP_ROWS`) was solved offline on the real rig (a
 * throwaway solver, not kept; the pose check re-measures the result), written
 * for the FIRST HALF of a step from A to B: from the hold on her left leg
 * (Stapu's lifted stance, row 0) to the middle of the wide stance, both feet
 * flat on their rocks and the hips half-way. The second half is the first,
 * mirrored and played backward, so the hold it ends in is Stapu's stance on
 * her right leg; a step from B to A is the whole step mirrored.
 *
 *   swing   the free ankle travels 0.31 m out and 3 cm forward, rising 2 cm
 *           over the first part (clear of the rock by 6 cm and more) and then
 *           down; the foot turns from relaxed (toes 7 degrees down) to heel up
 *           22 degrees; the hips move only 6.6 cm toward the new rock and lower
 *           3.2 cm as the standing knee bends to 150 degrees
 *   contact the ball of the foot touches the rock 55% of the way, 0.438 m
 *           from the standing ankle (`HAMPI_LAYOUT.gap`), and never slides
 *   heel    the heel lowers about the ball while the hips travel on; flat by
 *           86%, the hips reach the middle at 100%: knees 153 degrees, pelvis
 *           3.8 cm down, both feet flat
 *   then    mirrored: the hips travel on over the new foot, the trailing heel
 *           rises about its ball, the foot leaves the rock and swings up to
 *           the stance beside the standing calf
 *
 * The standing foot stays on its spot to within 0.01 mm at every row. The
 * trunk, neck and head are never posed (upright and level by construction),
 * and the hands, solved once onto the hips, stay there.
 *
 * Rows are [drop, shift, left hip flex, abduct, twist, knee flex, abduct,
 * twist, ankle flex, right hip flex, abduct, twist, knee flex, abduct, twist,
 * ankle flex], evenly spaced in time over the half step, read with
 * `stapuCurve`. `shift` is the whole body's, fraction of height, + her left.
 *
 * ── CHAPTERS (deck order) ──
 *
 *   0 stand   the camera check on the rock, hands on hips; the left boulder
 *             glows; onto the left leg, the right foot lifts; the rock settles
 *             and the right boulder lights.
 *   1 step    the first step, onto the right foot (slow motion), to the
 *             landing.
 *   2 hold    the hold on the right leg: the rock turns gold; three seconds;
 *             a breath, the left rock lights and the step back, onto the left
 *             foot.
 *   3 slide   the hold on the left leg, the free foot kept up; gold.
 *   4 length  the fifth step (onto the right) and its hold; the breather
 *             halfway, both feet down; onto one leg again and the sixth step
 *             back onto the left.
 *   5 reads   the ninth landing's hold; the tenth step back onto the left,
 *             its hold and gold: every rock gold, the sun up, the temple
 *             bells; the free foot down.
 */

import type { ClipChapter, InstructionClip, JointPose, Keyframe } from '../clip-types';
import type { JointId } from '../rig-map';
import { HAMPI_LAYOUT } from '../hampi-layout';
import {
  STAPU_ANKLE_FLAT, STAPU_ANKLE_TWIST, stapuBodyKey, stapuCurve, stapuHandsOnHips, stapuOneLeg, stapuStart, stapuSweep,
  stapuWeightShift, type StapuBody, type StapuSide,
} from './stapu-shared';

type Pose = Partial<Record<JointId, JointPose>>;

/** A boulder by its place: `A` on her left, `B` on her right (`hampi-geometry.ts`). */
export type HampiRock = 'A' | 'B';

/** The leg that lands on a rock: the left foot on the left rock. */
export const legOn = (rock: HampiRock): StapuSide => (rock === 'A' ? 'L' : 'R');

/** Fraction of height from the frame's middle to the camera-check origin. */
const START = HAMPI_LAYOUT.startX / 1.7;

/** The first half of a step from A to B (see the header). */
export const HAMPI_STEP_ROWS: readonly (readonly number[])[] = Object.freeze([
    [0.005965, 0.133787, 13.117658, -8.992303, 8.320452, -8.211601, -8.825637, 7.717608, 7.771100, 35.724963, 8.072093, -5.594227, 19.479052, 7.100816, 3.480659, -7.229000],
    [0.006145, 0.133589, 13.613765, -8.988505, 8.377384, -7.689255, -8.791423, 7.651876, 7.771100, 36.512029, 8.583007, -5.949164, 20.198344, 7.501541, 3.800423, -7.326905],
    [0.006649, 0.132995, 14.698219, -8.963341, 8.496698, -6.552122, -8.700862, 7.508686, 7.771100, 37.302311, 9.709037, -6.560353, 20.575659, 8.391249, 4.388939, -7.601472],
    [0.007425, 0.132006, 15.961630, -8.901758, 8.624497, -5.236095, -8.565522, 7.344040, 7.771100, 38.007703, 11.343222, -7.385314, 20.554092, 9.666220, 5.178377, -8.023973],
    [0.008420, 0.130621, 17.252769, -8.796218, 8.738361, -3.902444, -8.388301, 7.180227, 7.771100, 38.546700, 13.354896, -8.354154, 20.088184, 11.207814, 6.078540, -8.565685],
    [0.009582, 0.128839, 18.515872, -8.641847, 8.827646, -2.610905, -8.168765, 7.026829, 7.771100, 38.856118, 15.590434, -9.370048, 19.159943, 12.890133, 6.986647, -9.197882],
    [0.010857, 0.126662, 19.725176, -8.434528, 8.885540, -1.389310, -7.905354, 6.889197, 7.771100, 38.687901, 17.772552, -10.186086, 17.547390, 14.526396, 7.715319, -9.891838],
    [0.012192, 0.124089, 20.865373, -8.170421, 8.906775, -0.254359, -7.596103, 6.770928, 7.771100, 37.873278, 19.618580, -10.540443, 15.128765, 15.955668, 8.095990, -10.618828],
    [0.013535, 0.121121, 21.924963, -7.845894, 8.886956, 0.781345, -7.238951, 6.674622, 7.771100, 36.482568, 21.007071, -10.350042, 12.057622, 17.130229, 8.090481, -11.350127],
    [0.014834, 0.117756, 22.893567, -7.457603, 8.822418, 1.706465, -6.831927, 6.602096, 7.771100, 34.541322, 21.870862, -9.581219, 8.436022, 18.035708, 7.687831, -12.057009],
    [0.016035, 0.113996, 23.760588, -7.002655, 8.710300, 2.509547, -6.373316, 6.554384, 7.771100, 31.964933, 22.165569, -8.206081, 4.245178, 18.671478, 6.865422, -12.710750],
    [0.017085, 0.109840, 24.514378, -6.478804, 8.548731, 3.178171, -5.861796, 6.531639, 7.771100, 29.109751, 22.101657, -6.540352, -0.056502, 19.139546, 5.808895, -13.282623],
    [0.017933, 0.105288, 25.141552, -5.884699, 8.337102, 3.698253, -5.296594, 6.532962, 7.771100, 26.858703, 21.983883, -5.155531, -3.462705, 19.497780, 4.925364, -13.743904],
    [0.018524, 0.100340, 25.626256, -5.220157, 8.076402, 4.053312, -4.677619, 6.556188, 7.771100, 26.731547, 22.140577, -4.865258, -4.300802, 19.675444, 4.902402, -14.065867],
    [0.018807, 0.094997, 25.949236, -4.486450, 7.769624, 4.223499, -4.005598, 6.597613, 7.771100, 27.514115, 22.033291, -4.958111, -3.814785, 19.420270, 5.268622, -14.219787],
    [0.018860, 0.089257, 26.145663, -3.688306, 7.424308, 4.247807, -3.282171, 6.650235, 7.771100, 28.240263, 21.440656, -4.907359, -2.925557, 18.750698, 5.664023, -13.759906],
    [0.019025, 0.083122, 26.362821, -2.831798, 7.048619, 4.285729, -2.508204, 6.707149, 7.771100, 27.922609, 20.508427, -4.294613, -2.604386, 17.999117, 5.822488, -11.705646],
    [0.019301, 0.076591, 26.590907, -1.915566, 6.640500, 4.327697, -1.683314, 6.769014, 7.771100, 26.821119, 19.366045, -3.319131, -2.750187, 17.194182, 5.810569, -8.476611],
    [0.019659, 0.069664, 26.809282, -0.938635, 6.198701, 4.352675, -0.807378, 6.835729, 7.771100, 25.004618, 18.067148, -2.078793, -3.484371, 16.330949, 5.610829, -4.576997],
    [0.020075, 0.062342, 26.997266, 0.098969, 5.723618, 4.339783, 0.119348, 6.905850, 7.771100, 23.152453, 16.798395, -0.917311, -4.259940, 15.443435, 5.424168, -0.510998],
    [0.020520, 0.054623, 27.133999, 1.196013, 5.217587, 4.268143, 1.096165, 6.976397, 7.771100, 21.203653, 15.521736, 0.197834, -5.284474, 14.509955, 5.193940, 3.217190],
    [0.020970, 0.046509, 27.198110, 2.349860, 4.685201, 4.116524, 2.121884, 7.042637, 7.771100, 19.821945, 14.314939, 1.047564, -5.954763, 13.530770, 5.103147, 6.103373],
    [0.021397, 0.037999, 27.167168, 3.556256, 4.133689, 3.862726, 3.194796, 7.097817, 7.771100, 20.126381, 13.260515, 1.350114, -5.157502, 12.497018, 5.422084, 7.643353],
    [0.021776, 0.029093, 27.016821, 4.809143, 3.573380, 3.482633, 4.312685, 7.132777, 7.771100, 21.926691, 12.301191, 1.267209, -3.080190, 11.423905, 6.019194, 7.771100],
    [0.022079, 0.019791, 26.719423, 6.100471, 3.018312, 2.948700, 5.472910, 7.135390, 7.771100, 23.399704, 11.232070, 1.362723, -1.362887, 10.309873, 6.456115, 7.771100],
    [0.022280, 0.010093, 26.241681, 7.420002, 2.487162, 2.227389, 6.672587, 7.089626, 7.771100, 24.584256, 10.053040, 1.615278, 0.067124, 9.144431, 6.765734, 7.771100],
    [0.022353, 0.000000, 25.540287, 8.755048, 2.004825, 1.274452, 7.908959, 6.973873, 7.771100, 25.529495, 8.767631, 2.001138, 1.264136, 7.920972, 6.972356, 7.771100],
]);

/** Timing, ms. */
export const HAMPI_L1_MS = Object.freeze({
  /** Both feet on the rock for the camera check. */
  CHECK: 1300,
  /** Onto the left leg: the weight shift and the lift (Stapu's). */
  SHIFT: 600,
  LIFT: 500,
  /** On one leg, hands on hips, this long: the first rock settles and the other lights (`LANDING.PLACE_MS`). */
  PLACE: 600,
  /** The rock lights; she steps after this. */
  REACT: 450,
  /** One step, rock to rock. */
  STEP: 1300,
  /** The pause after a filed landing before the next rock lights (`LANDING.BREATH_CLEAN_MS`). */
  BREATH: 1100,
  /** Putting the free foot down (Stapu's settle + down). */
  SETTLE: 400,
  DOWN: 400,
  /** The halfway breather, still on both feet, shown shortened. */
  REST: 1600,
});

/**
 * The engine's own moments in a step, measured by running the real landing
 * machine over this clip (`__tests__/boulders-hampi-l1-physical-rules`), ms
 * from the end of the step: the landing (the landing foot still on its rock,
 * the trailing foot up) and the rock turning gold (still).
 */
export const HAMPI_L1_ENGINE = Object.freeze({ LANDED: 0, GOLD: 500 });

// ── poses ─────────────────────────────────────────────────────────────

const FLAT: JointPose = Object.freeze({ flex: STAPU_ANKLE_FLAT, twist: STAPU_ANKLE_TWIST });

function leg(side: StapuSide, r: readonly number[]): Pose {
  return {
    [`hip${side}`]: { flex: r[0], abduct: r[1], twist: r[2] },
    [`knee${side}`]: { flex: r[3], abduct: r[4], twist: r[5] },
    [`ankle${side}`]: r[6] === STAPU_ANKLE_FLAT ? FLAT : { flex: r[6], twist: STAPU_ANKLE_TWIST },
  } as Pose;
}

function rowFromBody(b: StapuBody): number[] {
  const part = (s: StapuSide): number[] => {
    const h = b.joints[`hip${s}` as JointId] ?? {};
    const k = b.joints[`knee${s}` as JointId] ?? {};
    const a = b.joints[`ankle${s}` as JointId] ?? {};
    return [h.flex ?? 0, h.abduct ?? 0, h.twist ?? 0, k.flex ?? 0, k.abduct ?? 0, k.twist ?? 0, a.flex ?? 0];
  };
  return [b.drop, b.shift, ...part('L'), ...part('R')];
}

/** Row 0 is Stapu's lifted stance exactly, carried onto rock A (the solve reproduces it to within half a degree). */
const ROWS: readonly (readonly number[])[] = (() => {
  const s = stapuOneLeg('L', 'lift', 1);
  return [rowFromBody({ ...s, shift: s.shift + START }), ...HAMPI_STEP_ROWS.slice(1)];
})();

const mirrorRow = (r: readonly number[]): number[] => [r[0], -r[1], ...r.slice(9, 16), ...r.slice(2, 9)];

const bodyOfRow = (r: readonly number[]): StapuBody => ({
  joints: { ...leg('L', r.slice(2, 9)), ...leg('R', r.slice(9, 16)), ...stapuHandsOnHips() },
  drop: r[0],
  shift: r[1],
});

/** The step onto `to`, `p` 0 (the hold on the other rock) to 1 (the hold on `to`), evenly in time. */
export function hampiStep(to: HampiRock, p: number): StapuBody {
  const u = Math.max(0, Math.min(1, p));
  const half = u < 0.5 ? stapuCurve(ROWS, u * 2) : mirrorRow(stapuCurve(ROWS, (1 - u) * 2));
  return bodyOfRow(to === 'B' ? half : mirrorRow(half));
}

/** Carry a Stapu pose to stand on a rock: on A to her left, on B to her right. */
const onRock = (rock: HampiRock, b: StapuBody): StapuBody => ({ ...b, shift: b.shift + (rock === 'A' ? START : -START) });

/** On one leg on `rock`, still: the hold. */
export const hampiHold = (rock: HampiRock): StapuBody => hampiStep(rock, 1);
/** Both feet on `rock`, the hips `u` of the way over the leg that stands on it (0: the middle of the two feet). */
export const hampiBothFeet = (rock: HampiRock, u: number): StapuBody => onRock(rock, stapuWeightShift(legOn(rock), u));
/** On `rock`'s leg, the free foot `p` along Stapu's `lift`, `settle` or `down`. */
export const hampiFree = (rock: HampiRock, path: 'lift' | 'settle' | 'down', p: number): StapuBody => onRock(rock, stapuOneLeg(legOn(rock), path, p));

// ── the timeline ──────────────────────────────────────────────────────

/** One crossing in the clip. Every time is clip time, ms. */
export interface HampiCrossing {
  /** 1-based landing number in the round (1..10). */
  readonly n: number;
  /** The rock landed on. */
  readonly to: HampiRock;
  /** The rock lights. */
  readonly lit: number;
  /** The step starts, and ends in the hold. */
  readonly from: number;
  readonly end: number;
  /** The landing (the engine's), the rock turning gold, and the hold's end. */
  readonly landed: number;
  readonly gold: number;
  readonly holdEnd: number;
}

export interface HampiL1Timeline {
  readonly keys: readonly Keyframe[];
  readonly chapters: readonly ClipChapter[];
  readonly crossings: readonly HampiCrossing[];
  /** Rock A glows at the camera check, and settles under her (the place). */
  readonly glowA: number;
  readonly placed: number;
  /** The breather after the fifth landing: from, to. */
  readonly rest: readonly [number, number];
  /** Landings already counted when each chapter starts (the cuts skip some). */
  readonly countAtChapter: readonly number[];
  readonly durationMs: number;
}

/** Keys evenly in time over a step (the rows are already evenly spaced in time). */
function stepKeys(to: HampiRock, from: number, end: number): Keyframe[] {
  const n = 52;
  const out: Keyframe[] = [];
  for (let i = 1; i <= n; i += 1) out.push({ ...stapuBodyKey(from + ((end - from) * i) / n, hampiStep(to, i / n)), ease: 'linear' });
  return out;
}

function buildTimeline(): HampiL1Timeline {
  const M = HAMPI_L1_MS;
  const E = HAMPI_L1_ENGINE;
  const keys: Keyframe[] = [];
  const crossings: HampiCrossing[] = [];
  const chapters: ClipChapter[] = [];
  const hold = (t: number, b: StapuBody): void => { keys.push(stapuBodyKey(t, b)); };
  const sweep = (t0: number, t1: number, at: (p: number) => StapuBody): void => { keys.push(...stapuSweep(t0, t1, at)); };

  /** A crossing onto `to`, its rock lit at `lit`. Its keys run to its hold's end. */
  const cross = (n: number, to: HampiRock, lit: number): HampiCrossing => {
    const from = lit + M.REACT;
    const end = from + M.STEP;
    const landed = end + E.LANDED;
    const c: HampiCrossing = { n, to, lit, from, end, landed, gold: landed + E.GOLD, holdEnd: landed + 3000 };
    hold(from, hampiStep(to, 0));
    keys.push(...stepKeys(to, from, end));
    hold(c.holdEnd, hampiStep(to, 1));
    crossings.push(c);
    return c;
  };

  // 0 stand: the camera check, onto the left leg, the rock settles and B lights.
  const glowA = 500;
  hold(0, onRock('A', stapuStart()));
  let t: number = M.CHECK;
  hold(t, onRock('A', stapuStart()));
  sweep(t, t + M.SHIFT, (p) => hampiBothFeet('A', p));
  t += M.SHIFT;
  sweep(t, t + M.LIFT, (p) => hampiFree('A', 'lift', p));
  t += M.LIFT;
  const placed = t + M.PLACE;
  chapters.push({ fromMs: 0, toMs: placed + 200 });

  // 1 step (slow motion); 2 the hold, gold, and the step back onto A.
  const c1 = cross(1, 'B', placed);
  chapters.push({ fromMs: placed, toMs: c1.landed + 200, rate: 0.5 });
  const c2 = cross(2, 'A', c1.holdEnd + M.BREATH);
  chapters.push({ fromMs: c1.landed + 200, toMs: c2.landed + 200 });

  // 3 slide: the hold on the left leg, the free foot kept up, gold.
  chapters.push({ fromMs: c2.landed + 200, toMs: c2.holdEnd });

  // 4 length: cut to the fourth landing's hold (on A, as the second's): the
  // fifth step onto B and its hold, the breather, onto one leg, the sixth back.
  const at4 = c2.holdEnd + 400;
  hold(at4, hampiHold('A'));
  const c5 = cross(5, 'B', at4 + M.BREATH);
  t = c5.holdEnd;
  sweep(t, t + M.SETTLE, (p) => hampiFree('B', 'settle', p));
  t += M.SETTLE;
  sweep(t, t + M.DOWN, (p) => hampiFree('B', 'down', p));
  t += M.DOWN;
  sweep(t, t + M.SHIFT, (p) => hampiBothFeet('B', 1 - p));
  t += M.SHIFT;
  const restFrom = c5.holdEnd;
  hold(t + M.REST, hampiBothFeet('B', 0));
  t += M.REST;
  sweep(t, t + M.SHIFT, (p) => hampiBothFeet('B', p));
  t += M.SHIFT;
  sweep(t, t + M.LIFT, (p) => hampiFree('B', 'lift', p));
  t += M.LIFT;
  const restTo = t;
  const c6 = cross(6, 'A', t + M.PLACE);
  chapters.push({ fromMs: at4, toMs: c6.gold + 800 });

  // 5 reads: cut to the ninth landing's hold (on B): the tenth step back onto
  // A, its hold and gold, the temple bells; the free foot down.
  const at9 = c6.holdEnd + 600;
  hold(at9, hampiHold('B'));
  const c10 = cross(10, 'A', at9 + 1300);
  t = c10.holdEnd;
  sweep(t, t + M.SETTLE, (p) => hampiFree('A', 'settle', p));
  t += M.SETTLE;
  sweep(t, t + M.DOWN, (p) => hampiFree('A', 'down', p));
  t += M.DOWN;
  sweep(t, t + M.SHIFT, (p) => hampiBothFeet('A', 1 - p));
  t += M.SHIFT;
  const durationMs = t + 1500;
  hold(durationMs, hampiBothFeet('A', 0));
  chapters.push({ fromMs: at9, toMs: durationMs });

  return {
    keys, chapters, crossings, glowA, placed, rest: [restFrom, restTo], countAtChapter: [0, 0, 1, 2, 4, 9], durationMs,
  };
}

/** The Level 1 timeline: keys, chapters and the moments the props and the room show. */
export const HAMPI_L1_TIMELINE: HampiL1Timeline = buildTimeline();

/** Clip times the room keys to: each landing turning gold (with the count so far), and the temple bells. */
export interface HampiMoments {
  readonly golds: readonly { readonly t: number; readonly count: number }[];
  readonly bellsAt: number;
}

export const HAMPI_L1_MOMENTS: HampiMoments = Object.freeze({
  golds: Object.freeze(HAMPI_L1_TIMELINE.crossings.map((c) => Object.freeze({ t: c.gold, count: c.n }))),
  bellsAt: HAMPI_L1_TIMELINE.crossings[HAMPI_L1_TIMELINE.crossings.length - 1].gold,
});

export const BOULDERS_HAMPI_L1_CLIP: InstructionClip = Object.freeze({
  id: 'boulders-hampi-l1',
  activityName: 'Boulders of Hampi · The River Bank',
  durationMs: HAMPI_L1_TIMELINE.durationMs,
  // The hold on her right leg after the first step, the rock gold.
  stillAtMs: HAMPI_L1_TIMELINE.crossings[0].gold + 400,
  keys: HAMPI_L1_TIMELINE.keys,
  chapters: HAMPI_L1_TIMELINE.chapters,
  scoredMovement:
    'hampi-landing.ts (HampiLandingMachine, mode step): a landing is the landing ankle on the lit rock (within LAND_ZONE_LL 0.24 LL of its '
    + 'centre), down and still (slower than 0.9 LL/s), the other ankle 0.06 LL or more above it (FOOT_UP_LL, held 120 ms), the hips past the '
    + 'mid-point between the rocks, for 100 ms. The hold is 3 s from the landing; the rock turns gold once the hip and shoulder mid-points move '
    + 'slower than 0.22 / 0.32 LL/s for 500 ms (hampi-settle.ts). Slides: the free foot down, the standing ankle rising 0.08 LL (a hop) or '
    + 'shifting 0.15 LL (a stumble), a wrist 0.45 SW off its hands-on-hips spot. Rocks 0.55 LL apart (LEVEL1_SCRIPT), five landings on each leg.',
});
