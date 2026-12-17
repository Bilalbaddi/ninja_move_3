/**
 * Tea Garden of Darjeeling · Level 1, Lower Slope (`tea-garden-darjeeling-l1`):
 * hands in the leaves, feet together, as the activity plays it
 * (`src/lib/tea-garden/tea-round.ts`, `LEVEL1_SCRIPT`; "Seven Camera-Ready
 * Balance Activities", activity 6).
 *
 * The brief's Level 1: "Gentle ground near the path. Both feet on the ground,
 * feet together." The steps: "I stand with my feet together. The camera checks
 * my position and measures my arm length. Leaves glow on a bush to my left or
 * right, at waist height, a little beyond my arm's length. I reach out with
 * the near hand and pluck the leaves. I then turn my head and shoulders to
 * look over the same shoulder, and drop the leaves into the basket. I return
 * to face the front with both feet down. The next leaves glow on the other
 * side. Each level has ten plucks, five on each side." The game adds a short
 * rest after the fifth. So, on the real rig:
 *
 *   camera check  she stands tall facing the phone in the path between two
 *                 rows of tea, feet together, arms relaxed by her sides; the
 *                 ring round her feet fills while she holds still (the
 *                 calibration hold, 1 s): where her feet stand now is where
 *                 they must stay
 *   reach         leaves glow on the bush to one side; after a breath she
 *                 reaches out to them with the near hand, at waist height, the
 *                 elbow soft (never at full stretch), leaning a little toward
 *                 them and looking at them; her fingertips close on the sprig
 *   pluck         a small dip and snap: the sprig comes away in her fingers
 *   turn          she turns her head and shoulders to look over the same
 *                 shoulder, the hand rising beside it, and tosses the leaves
 *                 back over the shoulder into the doko basket on her back
 *   back          she faces the front again, the arm down by her side
 *   next          the next leaves glow on the other side: the same pluck,
 *                 mirrored. Ten plucks alternate left and right, starting left
 *
 * Her feet never move and her hips stay over them: only her arms, her chest
 * (a little lean toward the leaves, then the turn) and her head move. The
 * basket fills only with clean plucks, and every pluck here is clean.
 *
 * ── HOW THE BODY IS MOVED ──
 *
 * Legs: Kathak Chakkar's feet-together stance (`KATHAK_TOGETHER`, ankles 10 cm
 * apart, soles flat), never changing. The far arm hangs relaxed
 * (`KATHAK_ARMS[0]`) throughout.
 *
 * The near arm's tables were solved offline on the real rig with an analytic
 * two-bone arm (a throwaway solver, not kept; the pose check re-measures the
 * result): the wrist along a path, the elbow toward a pole, the forearm's roll
 * and the hand's flex, turned into the kit's absolute angles. Every row is
 * [shoulder, elbow, wrist] x [flex, abduct, twist] for the LEFT arm (a pluck
 * on her right is the same table on the right arm, the trunk mirrored), evenly
 * spaced along each segment and read linearly (the rows are dense: the
 * fingertips stray under 0.5 cm from the chord between any two rows):
 *
 *   reach  relaxed by her side up and out over the bush to the leaves: the
 *          wrist 0.44 m out and 1.06 m up (0.93 of her arm from the
 *          mid-line, the elbow soft), the fingertips on the sprig 0.55 m out
 *          and 0.95 m up, just above the bushes' table, and never below it
 *   pluck  the dip and snap at the sprig: down 2.5 cm, then up 4.5 cm
 *   lift   up beside her shoulder as the chest turns 38 degrees toward that
 *          side: the wrist 0.25 m out and 1.47 m up, fingers up and back over
 *          the shoulder
 *   drop   the toss: the hand flicks back and returns
 *   back   down in front of her shoulder and inside the rows to relaxed
 *          again, the chest turning back
 *
 * The trunk with each, for a pluck on her LEFT (mirrored for her right):
 * [chest abduct (negative leans her left), chest twist (positive turns her
 * left), neck twist, head twist, head flex], all absolute (`TEA_TRUNK`). The
 * head looks at the leaves as she reaches (turned 18 degrees, tipped down 14)
 * and over her shoulder at the basket at the turn (turned 75 degrees, the neck
 * 55, the chest 38): the shoulders on the phone narrow to about 0.8 of square,
 * past the engine's 0.88.
 *
 * ── CHAPTERS (deck order) ──
 *
 *   0 stand   the camera check: feet together, arms relaxed, the ring fills.
 *   1 pluck   leaves glow on her left: the reach and the pluck (slow motion).
 *   2 basket  over her left shoulder into the basket; back to the front.
 *   3 feet    the second pluck, on her right, the feet still on their marks.
 *   4 length  the halfway rest after five, then the sixth pluck, on her right.
 *   5 reads   the tenth pluck, on her right; the basket full, the mist lifts
 *             and the snows of Kanchenjunga appear.
 */

import type { ClipChapter, InstructionClip, JointPose, Keyframe } from '../clip-types';
import type { JointId } from '../rig-map';
import { KATHAK_ARMS, KATHAK_TOGETHER } from './kathak-chakkar-l1';
import { STAPU_FLOOR_CLEAR, STAPU_START_DROP } from './stapu-shared';

type Pose = Partial<Record<JointId, JointPose>>;
type Row = readonly number[];
export type TeaSide = 'left' | 'right';

const DROP = STAPU_START_DROP - STAPU_FLOOR_CLEAR;

/** The relaxed arm (`KATHAK_ARMS[0]`), either side. */
export const TEA_REST_ARM: Row = KATHAK_ARMS[0];

/** The near (LEFT) arm along each segment of a pluck (see the header). */
export const TEA_ARM: Readonly<Record<'reach' | 'pluck' | 'lift' | 'drop' | 'back', readonly Row[]>> = Object.freeze({
  reach: [
    [4, -38, 0, 12, -38, 0, 12, -38, 0],
    [-0.36, -37.01, 0.96, 20.05, -36.93, -1.71, 19.9, -36.94, -1.68],
    [-3.01, -35.8, 1.66, 26.15, -35.12, -3.85, 25.57, -35.17, -3.73],
    [-4.73, -34.39, 2.22, 31.04, -32.55, -6.62, 29.79, -32.72, -6.26],
    [-5.87, -32.79, 2.68, 34.95, -29.17, -10.07, 32.83, -29.59, -9.28],
    [-6.58, -31, 3.06, 37.93, -25.01, -14.19, 34.79, -25.87, -12.69],
    [-6.99, -29.03, 3.38, 39.95, -20.17, -18.89, 35.72, -21.7, -16.33],
    [-7.21, -26.91, 3.62, 41.01, -14.87, -23.96, 35.69, -17.29, -19.98],
    [-7.29, -24.68, 3.83, 41.1, -9.4, -29.11, 34.75, -12.85, -23.41],
    [-7.3, -22.34, 3.98, 40.28, -4.07, -34.03, 33.01, -8.56, -26.4],
    [-7.27, -19.95, 4.08, 38.65, 0.84, -38.46, 30.59, -4.56, -28.83],
    [-7.25, -17.55, 4.16, 36.35, 5.15, -42.22, 27.63, -0.92, -30.62],
    [-7.27, -15.19, 4.23, 33.54, 8.79, -45.24, 24.26, 2.34, -31.74],
    [-7.33, -12.92, 4.28, 30.37, 11.73, -47.52, 20.62, 5.23, -32.22],
    [-7.46, -10.78, 4.34, 27, 14.03, -49.11, 16.83, 7.79, -32.13],
    [-7.64, -8.82, 4.4, 23.53, 15.75, -50.09, 12.99, 10.03, -31.52],
    [-7.88, -7.05, 4.47, 20.08, 16.94, -50.54, 9.18, 11.99, -30.48],
    [-8.17, -5.54, 4.56, 16.73, 17.67, -50.53, 5.46, 13.68, -29.08],
    [-8.49, -4.27, 4.62, 13.53, 17.98, -50.13, 1.89, 15.09, -27.4],
    [-8.83, -3.27, 4.69, 10.54, 17.91, -49.39, -1.5, 16.21, -25.51],
    [-9.19, -2.56, 4.74, 7.78, 17.48, -48.34, -4.71, 17.03, -23.47],
    [-9.54, -2.14, 4.74, 5.27, 16.7, -47.02, -7.72, 17.5, -21.36],
    [-9.84, -2, 4.71, 3.02, 15.59, -45.43, -10.53, 17.6, -19.21],
    [-10.1, -2.16, 4.61, 1.02, 14.16, -43.57, -13.16, 17.28, -17.08],
    [-10.25, -2.6, 4.42, -0.76, 12.4, -41.43, -15.6, 16.51, -15],
  ],
  pluck: [
    [-10.25, -2.6, 4.42, -0.76, 12.4, -41.43, -15.6, 16.51, -15],
    [-9.81, -3.33, 3.64, -1.14, 11.35, -40.68, -16.68, 15.87, -13.91],
    [-9.37, -4, 2.9, -1.55, 10.37, -39.97, -18.19, 15.57, -12.02],
    [-8.94, -4.57, 2.25, -1.94, 9.52, -39.35, -19.83, 15.59, -9.76],
    [-8.59, -5, 1.74, -2.26, 8.87, -38.86, -21.34, 15.82, -7.59],
    [-8.36, -5.27, 1.42, -2.47, 8.46, -38.56, -22.42, 16.11, -5.94],
    [-8.28, -5.36, 1.31, -2.55, 8.32, -38.45, -22.83, 16.25, -5.29],
    [-8.59, -5, 1.74, -2.26, 8.87, -38.86, -21.75, 16.14, -6.74],
    [-9.3, -4.1, 2.79, -1.61, 10.23, -39.87, -19.13, 16.03, -10.28],
    [-10.09, -2.88, 4.12, -0.9, 11.99, -41.14, -15.91, 16.2, -14.79],
    [-10.73, -1.63, 5.41, -0.35, 13.75, -42.38, -12.91, 16.69, -19.24],
    [-11.14, -0.65, 6.38, -0.01, 15.1, -43.31, -10.77, 17.26, -22.65],
    [-11.28, -0.25, 6.77, 0.1, 15.64, -43.68, -9.96, 17.53, -24.02],
  ],
  lift: [
    [-11.28, -0.25, 6.77, 0.1, 15.64, -43.68, -9.96, 17.53, -24.02],
    [-12, 1.75, 8.74, -0.31, 17.63, -44.44, -9.64, 19.64, -24.4],
    [-12.51, 3.77, 10.61, -1.02, 19.64, -45.23, -9.51, 21.96, -24.75],
    [-12.81, 5.8, 12.39, -1.99, 21.66, -46.02, -9.54, 24.5, -25.07],
    [-12.92, 7.81, 14.1, -3.18, 23.7, -46.78, -9.68, 27.24, -25.33],
    [-12.82, 9.79, 15.73, -4.57, 25.77, -47.48, -9.9, 30.17, -25.52],
    [-12.52, 11.71, 17.29, -6.12, 27.88, -48.1, -10.17, 33.28, -25.63],
    [-12.02, 13.55, 18.79, -7.79, 30.05, -48.6, -10.43, 36.56, -25.65],
    [-11.31, 15.29, 20.22, -9.55, 32.3, -48.95, -10.66, 40.02, -25.56],
    [-10.38, 16.91, 21.61, -11.35, 34.64, -49.12, -10.81, 43.64, -25.37],
    [-9.22, 18.37, 22.94, -13.15, 37.11, -49.09, -10.83, 47.41, -25.07],
    [-7.81, 19.64, 24.24, -14.9, 39.74, -48.81, -10.68, 51.32, -24.64],
    [-6.14, 20.69, 25.5, -16.52, 42.57, -48.27, -10.28, 55.37, -24.12],
    [-4.17, 21.47, 26.75, -17.95, 45.64, -47.42, -9.59, 59.53, -23.51],
    [-1.89, 21.93, 28, -19.1, 48.97, -46.25, -8.53, 63.81, -22.82],
    [0.74, 22.02, 29.26, -19.87, 52.6, -44.76, -7.03, 68.18, -22.09],
    [3.76, 21.66, 30.58, -20.16, 56.56, -42.93, -5.01, 72.64, -21.33],
    [7.2, 20.79, 32, -19.83, 60.83, -40.84, -2.38, 77.18, -20.63],
    [11.1, 19.3, 33.59, -18.78, 65.38, -38.52, 0.93, 81.79, -20.02],
    [15.44, 17.09, 35.42, -16.9, 70.17, -36.11, 4.96, 86.5, -19.58],
    [20.19, 14.06, 37.6, -14.14, 75.11, -33.74, 9.73, 91.33, -19.43],
    [25.27, 10.12, 40.25, -10.53, 80.12, -31.56, 15.14, 96.35, -19.66],
    [30.5, 5.22, 43.5, -6.21, 85.12, -29.73, 21.04, 101.65, -20.43],
    [35.64, -0.66, 47.45, -1.4, 90.06, -28.32, 27.15, 107.37, -21.89],
    [40.47, -7.39, 52.12, 3.57, 94.93, -27.39, 33.11, 113.66, -24.17],
    [44.76, -14.76, 57.44, 8.4, 99.72, -26.93, 38.55, 120.64, -27.4],
    [48.42, -22.51, 63.23, 12.83, 104.47, -26.88, 43.15, 128.38, -31.59],
    [51.45, -30.29, 69.25, 16.68, 109.19, -27.17, 46.67, 136.83, -36.66],
    [53.95, -37.85, 75.29, 19.87, 113.92, -27.7, 49, 145.74, -42.32],
    [56.05, -45.02, 81.21, 22.39, 118.67, -28.41, 50.14, 154.74, -48.15],
    [57.89, -51.75, 86.97, 24.28, 123.47, -29.23, 50.17, 163.4, -53.71],
    [59.6, -58.07, 92.6, 25.57, 128.33, -30.11, 49.23, 171.41, -58.62],
    [61.28, -64.12, 98.25, 26.31, 133.27, -30.98, 47.48, 178.57, -62.67],
    [62.99, -70.11, 104.13, 26.54, 138.3, -31.82, 45.07, 184.85, -65.8],
    [64.78, -76.32, 110.53, 26.31, 143.42, -32.56, 42.12, 190.28, -68.01],
    [66.64, -83.16, 117.86, 25.62, 148.63, -33.15, 38.71, 194.98, -69.37],
    [68.51, -91.15, 126.68, 24.52, 153.94, -33.53, 34.94, 199.07, -69.96],
  ],
  drop: [
    [68.51, -91.15, 126.68, 24.52, 153.94, -33.53, 34.94, 199.07, -69.96],
    [68.87, -96.4, 132.66, 24.62, 156.26, -33.35, 36.1, 205.73, -77.81],
    [69.08, -101.29, 138.24, 24.71, 158.31, -33.15, 36.33, 211.75, -85.07],
    [69.15, -105.24, 142.76, 24.77, 159.9, -32.98, 35.99, 216.39, -90.82],
    [69.16, -107.8, 145.69, 24.81, 160.9, -32.86, 35.53, 219.26, -94.46],
    [69.15, -108.68, 146.7, 24.82, 161.24, -32.81, 35.33, 220.23, -95.7],
    [69.16, -107.8, 145.69, 24.81, 160.9, -32.86, 35.53, 219.26, -94.46],
    [69.15, -105.24, 142.76, 24.77, 159.9, -32.98, 35.99, 216.39, -90.82],
    [69.08, -101.29, 138.24, 24.71, 158.31, -33.15, 36.33, 211.75, -85.07],
    [68.87, -96.4, 132.66, 24.62, 156.26, -33.35, 36.1, 205.73, -77.81],
    [68.51, -91.15, 126.68, 24.52, 153.94, -33.53, 34.94, 199.07, -69.96],
  ],
  back: [
    [68.51, -91.15, 126.68, 24.52, 153.94, -33.53, 34.94, 199.07, -69.96],
    [65.85, -79.86, 114.55, 25.39, 147.3, -33.04, 39.29, 193.25, -68.66],
    [63.21, -68.75, 103.6, 24.84, 140.43, -32.27, 42.51, 184.88, -65.11],
    [60.43, -56.71, 92.69, 22.66, 133.27, -31.39, 44.01, 173.66, -59.14],
    [57.04, -43.06, 81.26, 18.54, 125.76, -30.61, 42.88, 159.97, -51.23],
    [52.35, -27.9, 69.47, 12.22, 117.78, -30.25, 38.28, 145.1, -42.93],
    [45.7, -12.5, 58.44, 3.87, 109.24, -30.88, 30.05, 130.8, -36.28],
    [37.17, 1.2, 49.5, -5.37, 100.13, -33.14, 19.44, 118.02, -32.61],
    [27.91, 11.83, 43.14, -13.56, 90.56, -37.32, 8.7, 106.64, -32.02],
    [19.26, 19.11, 38.77, -19.09, 80.94, -42.98, -0.16, 96.15, -33.89],
    [11.92, 23.5, 35.56, -21.48, 71.94, -49.15, -6.26, 86.26, -37.38],
    [5.96, 25.63, 32.93, -21.14, 64.11, -54.89, -9.61, 76.94, -41.67],
    [1.18, 26.02, 30.55, -18.83, 57.67, -59.68, -10.62, 68.36, -46.13],
    [-2.64, 25.08, 28.27, -15.23, 52.53, -63.4, -9.81, 60.69, -50.26],
    [-5.68, 23.12, 26.03, -10.88, 48.45, -66.1, -7.67, 54.03, -53.77],
    [-8.11, 20.4, 23.84, -6.2, 45.16, -67.94, -4.66, 48.4, -56.5],
    [-10.07, 17.11, 21.7, -1.53, 42.42, -69.06, -1.21, 43.71, -58.37],
    [-11.65, 13.45, 19.61, 2.81, 40, -69.58, 2.28, 39.88, -59.41],
    [-13, 9.65, 17.54, 6.55, 37.73, -69.67, 5.45, 36.77, -59.67],
    [-14.13, 5.76, 15.53, 10.11, 35.36, -69.3, 8.57, 33.83, -59.38],
    [-14.95, 1.77, 13.63, 14.05, 32.68, -68.32, 12.05, 30.56, -58.62],
    [-15.52, -2.23, 11.88, 18.2, 29.59, -66.67, 15.75, 26.94, -57.33],
    [-15.83, -6.17, 10.29, 22.38, 26.02, -64.27, 19.52, 22.92, -55.43],
    [-15.91, -9.99, 8.88, 26.42, 21.87, -61.08, 23.2, 18.49, -52.87],
    [-15.79, -13.64, 7.66, 30.13, 17.09, -57.05, 26.63, 13.61, -49.63],
    [-15.48, -17.07, 6.6, 33.33, 11.65, -52.19, 29.66, 8.31, -45.7],
    [-14.98, -20.24, 5.71, 35.84, 5.62, -46.57, 32.14, 2.63, -41.14],
    [-14.31, -23.16, 4.95, 37.52, -0.83, -40.36, 33.94, -3.31, -36.05],
    [-13.45, -25.82, 4.31, 38.25, -7.46, -33.83, 34.97, -9.34, -30.62],
    [-12.42, -28.2, 3.76, 38, -13.94, -27.3, 35.15, -15.23, -25.09],
    [-11.19, -30.31, 3.28, 36.79, -19.94, -21.12, 34.46, -20.74, -19.71],
    [-9.72, -32.16, 2.85, 34.69, -25.2, -15.55, 32.93, -25.64, -14.74],
    [-7.99, -33.78, 2.42, 31.79, -29.58, -10.77, 30.58, -29.79, -10.34],
    [-5.93, -35.16, 1.97, 28.14, -33, -6.85, 27.42, -33.09, -6.65],
    [-3.43, -36.33, 1.47, 23.77, -35.5, -3.79, 23.44, -35.53, -3.72],
    [-0.29, -37.27, 0.85, 18.54, -37.14, -1.54, 18.46, -37.15, -1.53],
    [4, -38, 0, 12, -38, 0, 12, -38, 0],
  ],
});

/** The trunk at each pose, for a pluck on her LEFT (see the header). */
export const TEA_TRUNK = Object.freeze({
  front: [0, 0, 0, 0, 0] as Row,
  reach: [-5, 4, 10, 18, 14] as Row,
  pinch: [-5, 4, 10, 18, 16] as Row,
  turned: [0, 38, 55, 75, -2] as Row,
});

function smooth(u: number): number {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
}

/** Linear through evenly spaced rows, at `u` in [0, 1]. */
function sampleRows(rows: readonly Row[], u: number): number[] {
  const n = rows.length - 1;
  const x = Math.max(0, Math.min(1, u)) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const f = x - i;
  return rows[i].map((v, k) => v + (rows[i + 1][k] - v) * f);
}

function lerpRow(a: Row, b: Row, u: number): number[] {
  return a.map((v, k) => v + (b[k] - v) * u);
}

function legPose(side: 'L' | 'R', r: Row): Pose {
  return {
    [`hip${side}`]: { flex: r[0], abduct: r[1], twist: r[2] },
    [`knee${side}`]: { flex: r[3], abduct: r[4], twist: r[5] },
    [`ankle${side}`]: { flex: r[6], abduct: r[7], twist: r[8] },
  } as Pose;
}
const LEGS: Pose = { ...legPose('L', KATHAK_TOGETHER), ...legPose('R', KATHAK_TOGETHER) };

/** One arm from 9 numbers: shoulder, elbow, wrist. */
export function teaArmPose(side: 'L' | 'R', a: Row): Pose {
  return {
    [`shoulder${side}`]: { flex: a[0], abduct: a[1], twist: a[2] },
    [`elbow${side}`]: { flex: a[3], abduct: a[4], twist: a[5] },
    [`wrist${side}`]: { flex: a[6], abduct: a[7], twist: a[8] },
  } as Pose;
}

/** The trunk from a LEFT-pluck row, mirrored for a pluck on her right; `breath` tips the chest a little. */
function trunkPose(side: TeaSide, t: Row, breath = 0): Pose {
  const k = side === 'left' ? 1 : -1;
  return {
    chest: { abduct: t[0] * k, twist: t[1] * k, flex: breath },
    neck: { twist: t[2] * k },
    head: { twist: t[3] * k, flex: t[4] },
  };
}
/** The trunk for a side (Level 2 and 3 pose their own legs). */
export const teaTrunkPose = trunkPose;

/** Where a body is: the near arm's row and the trunk's, for a side. */
export interface TeaBody {
  readonly side: TeaSide;
  readonly arm: Row;
  readonly trunk: Row;
  readonly breath?: number;
}

const STAND: TeaBody = { side: 'left', arm: TEA_REST_ARM, trunk: TEA_TRUNK.front };

function pose(b: TeaBody): Pose {
  const near = b.side === 'left' ? 'L' : 'R';
  const far = b.side === 'left' ? 'R' : 'L';
  return { ...LEGS, ...trunkPose(b.side, b.trunk, b.breath ?? 0), ...teaArmPose(near, b.arm), ...teaArmPose(far, TEA_REST_ARM) };
}

/** Each segment at progress `u` (0 to 1, eased by the caller), with its trunk. */
export function teaReaching(side: TeaSide, u: number): TeaBody {
  return { side, arm: sampleRows(TEA_ARM.reach, u), trunk: lerpRow(TEA_TRUNK.front, TEA_TRUNK.reach, smooth(u)) };
}
export function teaPlucking(side: TeaSide, u: number): TeaBody {
  const k = Math.sin(Math.PI * Math.max(0, Math.min(1, u)));
  return { side, arm: sampleRows(TEA_ARM.pluck, u), trunk: lerpRow(TEA_TRUNK.reach, TEA_TRUNK.pinch, k) };
}
export function teaLifting(side: TeaSide, u: number): TeaBody {
  return { side, arm: sampleRows(TEA_ARM.lift, u), trunk: lerpRow(TEA_TRUNK.reach, TEA_TRUNK.turned, smooth(u)) };
}
export function teaDropping(side: TeaSide, u: number): TeaBody {
  return { side, arm: sampleRows(TEA_ARM.drop, u), trunk: TEA_TRUNK.turned };
}
export function teaReturning(side: TeaSide, u: number): TeaBody {
  return { side, arm: sampleRows(TEA_ARM.back, u), trunk: lerpRow(TEA_TRUNK.turned, TEA_TRUNK.front, smooth(u)) };
}

// ── The round, as the game plays it ──

/**
 * `LEVEL1_SCRIPT.plan` in `tea-round.ts`: the side each pluck's leaves glow on,
 * in order, the same for everyone; a rest after the fifth. Copied, not
 * imported, so the engine never enters this lazily-loaded chunk; the pose
 * check asserts they match.
 */
export const TEA_L1_PLAN: readonly TeaSide[] = Object.freeze([
  'left', 'right', 'left', 'right', 'left', 'right', 'left', 'right', 'left', 'right',
]);
export const TEA_L1_REST_AFTER = 5;

/**
 * One pluck's phases after the leaves are called, ms. She answers after a
 * breath and moves at a calm, even pace; nothing here is quick, and nothing in
 * the game rewards speed.
 */
export const TEA_PLUCK = Object.freeze({
  REACT_MS: 450, REACH_MS: 1300, PINCH_MS: 600, LIFT_MS: 1400, DROP_MS: 500, BACK_MS: 1400,
  /** Facing the front with her arms down until the next leaves are called (the ready stage, `READY_MIN_MS` 900 and still). */
  BREATH_MS: 1100,
});

export interface TeaPluckBeat {
  /** The pluck's number among all ten (1-based), and its side. */
  readonly n: number;
  readonly side: TeaSide;
  /** The leaves glow. */
  readonly call: number;
  /** The hand leaves her side. */
  readonly start: number;
  /** The fingertips are on the sprig. */
  readonly leaves: number;
  /** The sprig comes away in her fingers (the dip's bottom). */
  readonly snap: number;
  /** The hand rises toward her shoulder, the turn begins. */
  readonly liftFrom: number;
  /** Turned, the hand beside her shoulder. */
  readonly top: number;
  /** The leaves leave her hand (the toss), and land in the basket. */
  readonly release: number;
  readonly inBasket: number;
  /** The toss done; she turns back. */
  readonly backFrom: number;
  /** Facing the front, arm by her side. */
  readonly home: number;
  /** On one leg (Levels 2 and 3): the far foot up, from and to. Absent on both feet. */
  readonly oneLeg?: readonly [number, number];
}

function pluckAt(n: number, call: number): TeaPluckBeat {
  const P = TEA_PLUCK;
  const start = call + P.REACT_MS;
  const leaves = start + P.REACH_MS;
  const liftFrom = leaves + P.PINCH_MS;
  const top = liftFrom + P.LIFT_MS;
  const backFrom = top + P.DROP_MS;
  return {
    n, side: TEA_L1_PLAN[n - 1], call, start, leaves, snap: leaves + P.PINCH_MS / 2, liftFrom, top,
    release: top + P.DROP_MS / 2, inBasket: top + P.DROP_MS / 2 + 420, backFrom, home: backFrom + P.BACK_MS,
  };
}

// ── The timeline ──

/** Camera check: standing, the ring fills over the hold; then the ready stage until the first call. */
const INTRO = Object.freeze({ ringFrom: 600, ringTo: 1600, call1: 3400 });
const P1 = pluckAt(1, INTRO.call1);
const P2 = pluckAt(2, P1.home + TEA_PLUCK.BREATH_MS);
/**
 * The cut to the halfway rest: five leaves in the basket, arms resting, two
 * slow breaths, then the sixth pluck (the third to the fifth happen
 * off-screen, as the Shikara clip's middle stretch does).
 */
const REST = Object.freeze({ from: P2.home + 900, to: P2.home + 900 + 5600 });
const P6 = pluckAt(6, REST.to + 200);
/** The cut to the last pluck. */
const P10 = pluckAt(10, P6.home + 1050);
/** The ending: the basket full, the mist lifts and the snows appear. */
const END = Object.freeze({ from: P10.home, peaksFrom: P10.home + 600, peaksTo: P10.home + 6200, to: P10.home + 7300 });

export const TEA_L1_PLUCKS: readonly TeaPluckBeat[] = Object.freeze([P1, P2, P6, P10]);

/** The moments the room and the props read. All clip time, ms. */
export const TEA_L1_MOMENTS = Object.freeze({
  intro: INTRO,
  rest: REST,
  end: END,
  /** The cuts: the basket count after each is the game's, not the clip's. */
  cutToRest: REST.from,
  cutToLast: P10.call - 400,
  /** The mist lifts and Kanchenjunga appears. */
  peaksFrom: END.peaksFrom,
  peaksTo: END.peaksTo,
});

export const TEA_L1_DURATION_MS = END.to;

/** One chapter per card, in deck order (see the header). */
export const TEA_L1_CHAPTERS: readonly ClipChapter[] = Object.freeze([
  { fromMs: 0, toMs: INTRO.call1 },
  { fromMs: INTRO.call1 - 250, toMs: P1.snap + 350, rate: 0.85 },
  { fromMs: P1.snap + 300, toMs: P1.home + 300 },
  { fromMs: P2.call - 300, toMs: P2.home + 300 },
  { fromMs: REST.from, toMs: P6.home + 300 },
  { fromMs: P10.call - 400, toMs: END.to },
]);

/** Leaves in the basket at clip time `t` (the cuts carry the game's count). */
export function teaBasketAt(t: number): number {
  if (t >= P10.inBasket) return 10;
  if (t >= TEA_L1_MOMENTS.cutToLast) return 9;
  if (t >= P6.inBasket) return 6;
  if (t >= REST.from) return 5;
  if (t >= P2.inBasket) return 2;
  if (t >= P1.inBasket) return 1;
  return 0;
}

// ── Keys ──

const STEP_MS = 60;

function key(t: number, b: TeaBody, ease?: Keyframe['ease']): Keyframe {
  return { t, joints: pose(b), rootDrop: DROP, ...(ease ? { ease } : {}) };
}

/** Keys over (t0, t1] along `at(p)`, p eased 0 to 1 by smoothstep. */
function sweep(t0: number, t1: number, at: (p: number) => TeaBody): Keyframe[] {
  const out: Keyframe[] = [];
  const n = Math.max(2, Math.round((t1 - t0) / STEP_MS));
  for (let i = 1; i <= n; i += 1) out.push(key(t0 + ((t1 - t0) * i) / n, at(smooth(i / n)), 'linear'));
  return out;
}

/** The pluck's own keys, from the hand leaving her side to home. */
function pluckKeys(p: TeaPluckBeat): Keyframe[] {
  const s = p.side;
  return [
    key(p.start, { ...STAND, side: s }),
    ...sweep(p.start, p.leaves, (u) => teaReaching(s, u)),
    ...sweep(p.leaves, p.liftFrom, (u) => teaPlucking(s, u)),
    ...sweep(p.liftFrom, p.top, (u) => teaLifting(s, u)),
    ...sweep(p.top, p.backFrom, (u) => teaDropping(s, u)),
    ...sweep(p.backFrom, p.home, (u) => teaReturning(s, u)),
  ];
}

function buildKeys(): Keyframe[] {
  const keys: Keyframe[] = [];
  const push = (ks: Keyframe[]): void => {
    for (const k of ks) {
      const last = keys[keys.length - 1];
      if (last && k.t <= last.t) continue;
      keys.push(k);
    }
  };
  const at = (t: number, b: TeaBody): void => push([key(t, b)]);

  at(0, STAND);
  for (const p of [P1, P2]) push(pluckKeys(p));
  // The rest: arms loose, two slow breaths.
  at(REST.from, STAND);
  push(sweep(REST.from, REST.to, (u) => ({ ...STAND, breath: -2.2 * Math.sin(Math.PI * 2 * u) ** 2 })));
  push(pluckKeys(P6));
  at(P10.call - 400, STAND);
  push(pluckKeys(P10));
  at(END.to, STAND);
  return keys;
}

export const TEA_GARDEN_DARJEELING_L1_CLIP: InstructionClip = {
  id: 'tea-garden-darjeeling-l1',
  activityName: 'Tea Garden of Darjeeling · Level 1',
  durationMs: TEA_L1_DURATION_MS,
  // The first pluck, fingertips on the glowing sprig.
  stillAtMs: P1.leaves + 120,
  chapters: TEA_L1_CHAPTERS,
  scoredMovement:
    'src/lib/tea-garden/tea-round.ts LEVEL1_SCRIPT (stance twoFeet): ten plucks, the leaves glowing left, right, left ... '
    + '(plan), a 9 s rest after the fifth. Each pluck: ready (standing, feet together, hands in, still for READY_STILL_MS 500, '
    + 'at least READY_MIN_MS 900), then reach: tea-pluck.ts ReachReader, the farther wrist toward the leaves at least '
    + 'REACH_NEED 0.85 arm lengths from the hip mid-line, at a height V_MIN 0.2 to V_MAX 1.7 (shoulder line 0, hip line 1), '
    + 'for HOLD_MS 180: plucked; then turn: TurnReader, the shoulder width over the trunk length against the camera check '
    + 'at or under Q_TURNED 0.88 (or the head round HEAD_SW 0.25 with Q_WITH_HEAD 0.95), for 160 ms: the leaves drop into '
    + 'the basket; then back: Q_FRONT 0.93 for FRONT_MS 300. Through reach, turn and back FeetWatch: an ankle shifting '
    + 'SHIFT_HW 0.5 hip widths or lifting LIFT_LEG 0.1 leg lengths for 220 ms is a slip and the leaves fall short. The '
    + 'leaves are drawn at tea-rig.ts LEAF_R 1.06 arms, LEAF_V 0.9. This clip: feet together and never moving, hips over '
    + 'them; the near hand reaches the sprig (wrist 0.93 arm out at waist height, fingertips on the leaves), dips and '
    + 'snaps it, rises beside the same shoulder as the chest turns 38 degrees and the head 75 to look over it (shoulders '
    + 'to about 0.8 of square), tosses the leaves back into the basket on her back, and returns to the front, arms by '
    + 'her sides. Ten plucks in the game\'s order; this clip shows four of them (1, 2, 6 and 10) and the halfway rest.',
  keys: buildKeys(),
};
