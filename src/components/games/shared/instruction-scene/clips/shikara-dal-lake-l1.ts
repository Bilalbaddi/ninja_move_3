/**
 * Shikara on Dal Lake · Level 1, Quiet Canals (`shikara-dal-lake-l1`): steady
 * boat, busy arms, as the activity plays it (`src/lib/shikara/shikara-round.ts`,
 * `LEVEL1_SCRIPT`; "Seven Camera-Ready Balance Activities", activity 5).
 *
 * The brief's Level 1: "Calm backwaters at first light. I sit on the chair
 * with both feet flat on the floor." Three stretches of water of 20 seconds,
 * a 20-second rest between them; on each stretch an arrow calls six strokes,
 * one every 3.2 s. A stroke is "both wrist points sweeping down past the hip
 * on one side and returning to the chest"; the boat steers, and a flower
 * basket, a lotus bed or a boat floats up on that side. A rock is counted if a
 * stroke is missed. So, on the real rig:
 *
 *   camera check  she sits tall on a sturdy chair, both feet flat on the floor,
 *                 hands resting in her lap
 *   ready         both hands together in front of her chest, as if gripping a
 *                 paddle; the ring at the chest fills while it is held
 *   stretch       six calls, three to each side in the game's fixed order
 *                 (`L1_PLAN`). Each: the arrow shows the side; she answers
 *                 after a breath, sweeps both hands out and down past the hip
 *                 on that side (the paddle's blade bites the water), then
 *                 brings them back to her chest before the next call. She
 *                 sits tall the whole time: only her arms, and her shoulders
 *                 turning a little toward the stroke, do the work
 *   rest          hands back in her lap; a steady stretch brings a kingfisher
 *                 to the bow
 *   ending        the third stretch done, the sun comes up over the hills
 *
 * ── THE SEAT ──
 *
 * Solved offline on the real rig (a throwaway solver, not kept; the pose check
 * re-measures it): hip joints 52.5 cm above the boat's floor (the seat's top
 * at 43 cm), thighs level, shins 7 degrees off vertical with the ankles under
 * the knees, both soles flat on the floor (heel and ball within 2 mm of the
 * standing floor), toes 6 degrees out, knees 87 degrees. The legs never move.
 *
 * ── THE STROKE ──
 *
 * `SWEEP` is the stroke to HER LEFT in 13 evenly spaced rows (grip at the
 * chest to the dip beside the hip); a stroke to her right is the same table
 * with the arms swapped and the turn reversed. Each row is
 * [clavicle, shoulder, elbow, wrist] x [flex, abduct, twist] for the left arm,
 * then the right arm, then the chest's turn in degrees, then the roll of the
 * joined hands in degrees (the paddle's lean). The grip is the Kathak anjali
 * (palms joined at the chest, `KATHAK_ARMS`), the hands then travelling as one
 * unit: out and down on an arc, rolled 24 degrees toward the side, the chest
 * turning 30 degrees toward it while the head keeps facing the phone. At the
 * dip the middle of the wrists is 0.47 shoulder widths to the side of the hip
 * and 0.71 of the way from the shoulder line to the hip line, both inside
 * what the engine counts (`DOWN_U` 0.42, `DOWN_V` 0.68). The shoulder line
 * stays level with the hip line: a turn is not a tip.
 *
 * ── CHAPTERS (deck order) ──
 *
 *   0 grip    the camera check, hands up from her lap to the paddle grip; the
 *             ring fills.
 *   1 stroke  the first two calls: left, then right (slow motion).
 *   2 tall    the next two: the same strokes, the trunk held level.
 *   3 rest    the last stroke of the stretch, then hands back to her lap.
 *   4 length  the second stretch's start and first three calls.
 *   5 reads   the third stretch's last two calls, and the sun over the hills.
 */

import type { ClipChapter, InstructionClip, JointPose, Keyframe } from '../clip-types';
import type { JointId } from '../rig-map';

export type Pose = Partial<Record<JointId, JointPose>>;
export type Row = readonly number[];
export type ShikaraSide = 'left' | 'right';
export type ShikaraKind = 'basket' | 'lotus' | 'boat';

/** Whole body lowered onto the chair: hips 52.5 cm up. Fraction of height. */
export const SEAT_DROP = 0.22;

/** Both legs, mirrored by the solver: [hip, knee] x [flex, abduct, twist], then the ankle's flex. */
export const SHIKARA_LEG: readonly number[] = [97.97, 2.41, 2.46, -5.15, -3.07, 0.38, 3.35];
export const ANKLE_TWIST = -8;

function legPose(side: 'L' | 'R'): Pose {
  return {
    [`hip${side}`]: { flex: SHIKARA_LEG[0], abduct: SHIKARA_LEG[1], twist: SHIKARA_LEG[2] },
    [`knee${side}`]: { flex: SHIKARA_LEG[3], abduct: SHIKARA_LEG[4], twist: SHIKARA_LEG[5] },
    [`ankle${side}`]: { flex: SHIKARA_LEG[6], twist: ANKLE_TWIST },
  } as Pose;
}
const LEGS: Pose = { ...legPose('L'), ...legPose('R') };

/**
 * The stroke to her left: 13 rows, [left arm x 12, right arm x 12, chest turn,
 * hands' roll] (see the header). Row 0 is the grip, row 12 the dip.
 */
export const SHIKARA_SWEEP: readonly Row[] = Object.freeze([
  [-0.21, 2, 0.29, 8.66, -4.57, -61.16, 57.5, 16.75, -132.49, 144.62, -28.73, -0.57, -0.21, 2, 0.29, 8.66, -4.57, -61.16, 57.5, 16.75, -132.49, 144.62, -28.73, -0.57, 0, 0],
  [0.01, 0.21, -0.09, 4.46, -3.28, -57.1, 54.73, 16.39, -129.83, 144.62, -29.29, -0.25, -0.08, 0.42, 0.22, 12.39, -7.28, -64.53, 58.97, 17.05, -133.63, 144.63, -28.16, -0.9, 0.59, 0.47],
  [0.04, -0.26, -0.1, 0.43, -3.68, -53.12, 51.82, 16.65, -125.97, 144.62, -30.88, 0.66, -0.03, -0.07, 0.15, 15.63, -10.83, -67.42, 59.32, 17.35, -133.63, 144.66, -26.58, -1.81, 2.22, 1.78],
  [0.04, -0.39, -0.04, -3.25, -5.18, -49.43, 48.97, 17.29, -121.41, 144.67, -33.28, 2.05, 0.02, -0.3, 0.03, 18.58, -14.27, -69.99, 58.41, 17.16, -132.9, 144.74, -24.18, -3.19, 4.69, 3.75],
  [0.03, -0.43, 0.01, -6.44, -7.57, -46.16, 46.18, 18.14, -116.32, 144.8, -36.29, 3.79, 0.06, -0.48, -0.11, 21.4, -17.1, -72.28, 56.29, 16.24, -131.75, 144.92, -21.17, -4.92, 7.78, 6.22],
  [0.03, -0.44, 0.03, -8.99, -10.7, -43.38, 43.42, 19.04, -110.82, 145.03, -39.7, 5.74, 0.1, -0.62, -0.22, 24.19, -19.15, -74.31, 53.18, 14.52, -130.47, 145.21, -17.77, -6.87, 11.28, 9.03],
  [0.03, -0.44, 0.02, -10.77, -14.36, -41.11, 40.62, 19.82, -105.04, 145.38, -43.29, 7.79, 0.12, -0.73, -0.28, 26.99, -20.48, -76.08, 49.41, 12.12, -129.24, 145.62, -14.2, -8.89, 15, 12],
  [0.04, -0.43, -0.01, -11.75, -18.27, -39.32, 37.73, 20.29, -99.14, 145.84, -46.85, 9.81, 0.14, -0.83, -0.31, 29.84, -21.33, -77.66, 45.19, 9.22, -128.11, 146.13, -10.66, -10.88, 18.72, 14.97],
  [0.04, -0.43, -0.04, -12, -22.11, -37.99, 34.68, 20.26, -93.39, 146.37, -50.18, 11.66, 0.15, -0.95, -0.33, 32.73, -21.98, -79.14, 40.62, 6.03, -126.95, 146.71, -7.36, -12.71, 22.22, 17.78],
  [0.05, -0.43, -0.06, -11.64, -25.52, -37.09, 31.48, 19.57, -88.11, 146.9, -53.08, 13.26, 0.18, -1.11, -0.37, 35.68, -22.7, -80.63, 35.69, 2.7, -125.6, 147.29, -4.49, -14.28, 25.31, 20.25],
  [0.05, -0.44, -0.08, -10.83, -28.2, -36.59, 28.17, 18.1, -83.66, 147.38, -55.37, 14.5, 0.23, -1.41, -0.47, 38.75, -23.72, -82.26, 30.28, -0.65, -123.81, 147.79, -2.22, -15.5, 27.78, 22.22],
  [0.06, -0.47, -0.1, -9.7, -29.92, -36.49, 24.82, 15.78, -80.33, 147.71, -56.88, 15.32, 0.36, -2.14, -0.74, 42.15, -25.22, -84.21, 24.1, -3.91, -121.29, 148.15, -0.72, -16.29, 29.41, 23.53],
  [0.07, -0.53, -0.11, -8.28, -30.54, -36.78, 21.54, 12.54, -78.31, 147.84, -57.43, 15.62, 0.86, -4.69, -1.65, 46, -27.25, -86.53, 17.28, -6.84, -117.95, 148.29, -0.17, -16.59, 30, 24],

]);

/**
 * The hands from resting in her lap (row 0, palms down on the thighs, wrists
 * 11.5 cm to each side of the midline, 65.5 cm up) to the paddle grip at the
 * chest (row 8, the sweep's row 0): [arm x 12] x 2 (both arms), nine rows.
 */
export const SHIKARA_RISE: readonly Row[] = Object.freeze([
  [-0.01, -0.24, 0.11, -7.9, -33.94, -49.95, 25.15, 8.79, -94.75, 182.1, -128.12, 105.94],
  [-0.01, -0.5, 0.22, -6.98, -32.73, -50.47, 26.71, 9.86, -95.79, 177.92, -126.42, 103.79],
  [0, -0.73, 0.21, -4.43, -29.57, -51.86, 30.58, 12.36, -98.54, 167.37, -121.17, 97.49],
  [0.06, -0.96, 0.06, -1.07, -24.84, -53.83, 35.79, 15.16, -103.02, 153.75, -111.01, 86.07],
  [0.12, -1.11, -0.13, 1.92, -19.41, -55.8, 41.71, 17.38, -109.37, 141.4, -93.62, 67.43],
  [0.13, -1.03, -0.21, 4.14, -14.09, -57.43, 47.86, 18.55, -117.27, 135.31, -69.39, 42.06],
  [0.08, -0.61, -0.12, 6.08, -9.26, -58.95, 53.29, 18.41, -125.21, 137.09, -46.8, 18.49],
  [-0.02, 0.23, 0.03, 7.87, -5.56, -60.45, 56.73, 17.37, -130.87, 142.1, -33.16, 4.14],
  [-0.21, 2, 0.29, 8.66, -4.57, -61.16, 57.5, 16.75, -132.49, 144.62, -28.73, -0.57],

]);

function smooth(u: number): number {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
}

/**
 * Catmull-Rom through evenly spaced `rows`, one column, at `u` in [0, 1]. The
 * rows beyond each end are extrapolated, not repeated (as the Zanskar clip).
 */
function catmull(rows: readonly Row[], col: number, u: number): number {
  const n = rows.length - 1;
  const x = Math.max(0, Math.min(1, u)) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const f = x - i;
  const p1 = rows[i][col];
  const p2 = rows[i + 1][col];
  const p0 = i > 0 ? rows[i - 1][col] : 2 * p1 - p2;
  const p3 = i + 2 <= n ? rows[i + 2][col] : 2 * p2 - p1;
  return 0.5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f);
}

export function sample(rows: readonly Row[], u: number): number[] {
  return Array.from({ length: rows[0].length }, (_, c) => catmull(rows, c, u));
}

/** One arm from 12 numbers: clavicle, shoulder, elbow, wrist. */
export function armPose(side: 'L' | 'R', a: readonly number[]): Pose {
  return {
    [`clavicle${side}`]: { flex: a[0], abduct: a[1], twist: a[2] },
    [`shoulder${side}`]: { flex: a[3], abduct: a[4], twist: a[5] },
    [`elbow${side}`]: { flex: a[6], abduct: a[7], twist: a[8] },
    [`wrist${side}`]: { flex: a[9], abduct: a[10], twist: a[11] },
  } as Pose;
}

/**
 * The chest turned `yaw` degrees toward her left with the neck half-way back and
 * the head held to the phone: the face never turns, and the shoulder line stays
 * level with the hip line. The lower spine is not posed: the thighs hang off it,
 * and a turn there would slide the seat and the feet.
 */
export function trunkPose(yaw: number): Pose {
  return { chest: { twist: yaw }, neck: { twist: yaw * 0.5 }, head: {} };
}

/** Where a body is: either arms from tables, plus the chest turn. */
export interface Body {
  readonly L: readonly number[];
  readonly R: readonly number[];
  readonly yaw: number;
  /** The joined hands' roll toward the stroke side, degrees (the paddle's lean); signed + toward her left. */
  readonly roll: number;
}

export const LAP: Body = (() => {
  const r = SHIKARA_RISE[0];
  return { L: r, R: r, yaw: 0, roll: 0 };
})();

export const GRIP: Body = (() => {
  const r = SHIKARA_RISE[SHIKARA_RISE.length - 1];
  return { L: r, R: r, yaw: 0, roll: 0 };
})();

/** The hands on the way up from the lap (0) to the grip (1). */
export function rising(u: number): Body {
  const a = sample(SHIKARA_RISE, u);
  return { L: a, R: a, yaw: 0, roll: 0 };
}

/** The stroke to `side` at progress `p`: 0 the grip, 1 the dip. */
export function sweeping(side: ShikaraSide, p: number): Body {
  const s = sample(SHIKARA_SWEEP, p);
  const l = s.slice(0, 12);
  const r = s.slice(12, 24);
  return side === 'left'
    ? { L: l, R: r, yaw: s[24], roll: s[25] }
    : { L: r, R: l, yaw: -s[24], roll: -s[25] };
}

function pose(b: Body): Pose {
  return { ...LEGS, ...trunkPose(b.yaw), ...armPose('L', b.L), ...armPose('R', b.R) };
}

// ── The round, as the game plays it ──

export interface ShikaraCuePlan {
  readonly side: ShikaraSide;
  readonly kind: ShikaraKind;
}

/**
 * `L1_PLAN` in `shikara-round.ts`: each stretch's six strokes, three to each
 * side, in the same order for everyone. Copied, not imported, so the engine
 * never enters this lazily-loaded chunk; the pose check asserts they match.
 */
export const SHIKARA_L1_PLAN: readonly (readonly ShikaraCuePlan[])[] = Object.freeze([
  [
    { side: 'left', kind: 'basket' }, { side: 'right', kind: 'lotus' }, { side: 'left', kind: 'lotus' },
    { side: 'right', kind: 'basket' }, { side: 'right', kind: 'boat' }, { side: 'left', kind: 'basket' },
  ],
  [
    { side: 'right', kind: 'lotus' }, { side: 'left', kind: 'basket' }, { side: 'right', kind: 'boat' },
    { side: 'left', kind: 'lotus' }, { side: 'left', kind: 'basket' }, { side: 'right', kind: 'basket' },
  ],
  [
    { side: 'left', kind: 'basket' }, { side: 'right', kind: 'lotus' }, { side: 'right', kind: 'basket' },
    { side: 'left', kind: 'boat' }, { side: 'right', kind: 'basket' }, { side: 'left', kind: 'lotus' },
  ],
]);

/** `LEVEL1_SCRIPT`'s timing, ms: a stretch, the first call, the gap between calls, the paddle held at the chest. */
export const SHIKARA_ROUND = Object.freeze({
  STRETCH_MS: 20000, REST_MS: 20000, FIRST_CUE_MS: 800, CUE_GAP_MS: 3200, READY_HOME_MS: 600,
});

/**
 * One stroke's phases after its call, ms. She answers after a breath, sweeps
 * out and down, holds the blade in the water a moment and brings the paddle
 * back: home again about half a second before the next call. Nothing here is
 * quick, and nothing rewards speed.
 */
export const SHIKARA_STROKE = Object.freeze({ REACT_MS: 450, OUT_MS: 1000, BITE_MS: 250, BACK_MS: 1000 });
/** The hands reach the zone the engine counts (mid >= 0.42 SW sideways, >= 0.68 down) about this far into the sweep. */
export const MADE_AT = 0.9;

/** The way up from the lap to the grip, and back down, ms. */
export const SHIKARA_MOVES = Object.freeze({ RISE_MS: 1600, LOWER_MS: 1400 });

export interface ShikaraCueBeat {
  /** The stretch (0 to 2) and the stroke in it (0 to 5), and the stroke's number among all eighteen (1-based). */
  readonly stretch: number;
  readonly idx: number;
  readonly n: number;
  readonly side: ShikaraSide;
  readonly kind: ShikaraKind;
  /** The side of the stroke before it in the game's order (its own side for the first): the side the paddle leans to until it starts. */
  readonly prevSide: ShikaraSide;
  /** The arrow is called. */
  readonly call: number;
  /** The hands leave the chest. */
  readonly start: number;
  /** The hands are in the zone the engine counts: the stroke is made. */
  readonly made: number;
  /** The hands are at the dip. */
  readonly dip: number;
  /** The hands start back. */
  readonly lift: number;
  /** The hands are home at the chest. */
  readonly home: number;
  /** The next call (or the stretch's end). */
  readonly next: number;
  /** Baskets collected, counting this one if it is a basket, in the game's order. */
  readonly baskets: number;
}

export interface ShikaraStretchBeat {
  readonly stretch: number;
  /** Clip time of the stretch's start (the stretch clock's zero, which the calls are measured from). */
  readonly start: number;
  readonly end: number;
  /** The cues this clip shows of it. */
  readonly cues: readonly ShikaraCueBeat[];
}

/** Baskets in the game's order before stroke `idx` of stretch `stretch` is called. */
function basketsBefore(stretch: number, idx: number): number {
  let n = 0;
  for (let s = 0; s < SHIKARA_L1_PLAN.length; s += 1) {
    for (let i = 0; i < SHIKARA_L1_PLAN[s].length; i += 1) {
      if (s > stretch || (s === stretch && i >= idx)) return n;
      if (SHIKARA_L1_PLAN[s][i].kind === 'basket') n += 1;
    }
  }
  return n;
}

function cueAt(stretch: number, idx: number, stretchStart: number): ShikaraCueBeat {
  const R = SHIKARA_ROUND;
  const S = SHIKARA_STROKE;
  const plan = SHIKARA_L1_PLAN[stretch][idx];
  const before = idx > 0 ? SHIKARA_L1_PLAN[stretch][idx - 1] : stretch > 0 ? SHIKARA_L1_PLAN[stretch - 1][SHIKARA_L1_PLAN[stretch - 1].length - 1] : plan;
  const call = stretchStart + R.FIRST_CUE_MS + idx * R.CUE_GAP_MS;
  const start = call + S.REACT_MS;
  const dip = start + S.OUT_MS;
  const lift = dip + S.BITE_MS;
  const home = lift + S.BACK_MS;
  const next = Math.min(stretchStart + R.STRETCH_MS, call + R.CUE_GAP_MS);
  return {
    stretch, idx, n: stretch * 6 + idx + 1, side: plan.side, kind: plan.kind, prevSide: before.side,
    call, start, made: Math.round(start + S.OUT_MS * MADE_AT), dip, lift, home, next,
    baskets: basketsBefore(stretch, idx) + (plan.kind === 'basket' ? 1 : 0),
  };
}

// ── The timeline ──

/** Camera check: in her lap, then up to the grip, the ring fills (card 1). */
const INTRO = Object.freeze({ lap: 900, riseFrom: 900, gripFrom: 2500, ringFrom: 2800, ready: 3400, go: 5000 });
/** The first stretch, and its six strokes. */
const S1 = INTRO.go;
const STRETCH_1: ShikaraStretchBeat = (() => {
  const cues = [0, 1, 2, 3, 4, 5].map((i) => cueAt(0, i, S1));
  return { stretch: 0, start: S1, end: S1 + SHIKARA_ROUND.STRETCH_MS, cues };
})();
/** The rest after it: hands to her lap, the kingfisher lands. */
const REST_1 = Object.freeze({ lowerFrom: STRETCH_1.end, lapAt: STRETCH_1.end + SHIKARA_MOVES.LOWER_MS, kingfisher: STRETCH_1.end + 600, to: 30500 });
/** The second stretch: up from the lap, the ring, the go, three calls. */
const READY_2 = Object.freeze({ riseFrom: 31000, gripFrom: 31000 + SHIKARA_MOVES.RISE_MS, ringFrom: 31000 + SHIKARA_MOVES.RISE_MS + 300, go: 34000 });
const STRETCH_2: ShikaraStretchBeat = (() => {
  const cues = [0, 1, 2].map((i) => cueAt(1, i, READY_2.go));
  return { stretch: 1, start: READY_2.go, end: READY_2.go + SHIKARA_ROUND.STRETCH_MS, cues };
})();
/**
 * The third stretch's last two calls (the first four happen off-screen: the
 * clip cuts to the paddle held at the chest before the fifth), on the stretch
 * clock the whole stretch would have run on, so every phase keeps the game's
 * own timing. Its start lies in the second stretch's time, and is only a zero.
 */
const CALL_5_AT = 46600;
const S3 = CALL_5_AT - SHIKARA_ROUND.FIRST_CUE_MS - 4 * SHIKARA_ROUND.CUE_GAP_MS;
const STRETCH_3: ShikaraStretchBeat = (() => {
  const cues = [4, 5].map((i) => cueAt(2, i, S3));
  return { stretch: 2, start: S3, end: S3 + SHIKARA_ROUND.STRETCH_MS, cues };
})();
/** The ending: hands to her lap, the kingfisher, the sun over the hills. */
const END_3 = Object.freeze({
  lowerFrom: STRETCH_3.end, lapAt: STRETCH_3.end + SHIKARA_MOVES.LOWER_MS, kingfisher: STRETCH_3.end + 500,
  sunFrom: STRETCH_3.end, sunTo: STRETCH_3.end + 5800, to: STRETCH_3.end + 6400,
});

export const SHIKARA_L1_STRETCHES: readonly ShikaraStretchBeat[] = Object.freeze([STRETCH_1, STRETCH_2, STRETCH_3]);
export const SHIKARA_L1_CUES: readonly ShikaraCueBeat[] = Object.freeze(SHIKARA_L1_STRETCHES.flatMap((s) => s.cues));

/** The moments the room and the props read. All clip time, ms. */
export const SHIKARA_L1_MOMENTS = Object.freeze({
  /** The camera check's hands-up, and the two rings (the paddle held at the chest until the go). */
  intro: INTRO,
  ready2: READY_2,
  rest1: REST_1,
  end3: END_3,
  /** The stretch the cut to the third starts at, and the first call it shows. */
  cut3: CALL_5_AT - 1500,
  /** The kingfisher lands on the bow here and stays until the clip's end or the next stretch's go. */
  kingfisherAt: Object.freeze([REST_1.kingfisher, END_3.kingfisher]),
  /** The sun comes up over the hills. */
  sunFrom: END_3.sunFrom,
  sunTo: END_3.sunTo,
});

export const SHIKARA_L1_DURATION_MS = END_3.to + 300;

/** One chapter per card, in deck order (see the header). */
export const SHIKARA_L1_CHAPTERS: readonly ClipChapter[] = Object.freeze([
  { fromMs: 0, toMs: INTRO.go },
  { fromMs: STRETCH_1.cues[0].call - 500, toMs: STRETCH_1.cues[1].home + 300, rate: 0.85 },
  { fromMs: STRETCH_1.cues[2].call - 400, toMs: STRETCH_1.cues[3].home + 300 },
  { fromMs: STRETCH_1.cues[5].dip - 200, toMs: REST_1.to },
  { fromMs: REST_1.to - 100, toMs: STRETCH_2.cues[2].home + 300 },
  { fromMs: CALL_5_AT - 1500, toMs: END_3.to },
]);

// ── Keys ──

const STEP_MS = 60;

function key(t: number, b: Body, ease?: Keyframe['ease']): Keyframe {
  return { t, joints: pose(b), rootDrop: SEAT_DROP, ...(ease ? { ease } : {}) };
}

/** Keys over (t0, t1] along `at(p)`, p eased 0 to 1 by smoothstep. */
function sweep(t0: number, t1: number, at: (p: number) => Body): Keyframe[] {
  const out: Keyframe[] = [];
  const n = Math.max(2, Math.round((t1 - t0) / STEP_MS));
  for (let i = 1; i <= n; i += 1) out.push(key(t0 + ((t1 - t0) * i) / n, at(smooth(i / n)), 'linear'));
  return out;
}

function strokeKeys(c: ShikaraCueBeat): Keyframe[] {
  return [
    key(c.start, GRIP),
    ...sweep(c.start, c.dip, (p) => sweeping(c.side, p)),
    key(c.lift, sweeping(c.side, 1)),
    ...sweep(c.lift, c.home, (p) => sweeping(c.side, 1 - p)),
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
  const at = (t: number, b: Body): void => {
    const last = keys[keys.length - 1];
    if (!last || t > last.t) push([key(t, b)]);
  };
  const up = (from: number, to: number): void => push(sweep(from, to, (p) => rising(p)));
  const down = (from: number, to: number): void => push(sweep(from, to, (p) => rising(1 - p)));

  // Card 1: in her lap, up to the grip, held; the go.
  at(0, LAP);
  at(INTRO.riseFrom, LAP);
  up(INTRO.riseFrom, INTRO.gripFrom);
  at(INTRO.go, GRIP);

  // The first stretch.
  for (const c of STRETCH_1.cues) {
    at(c.start, GRIP);
    push(strokeKeys(c));
  }
  at(STRETCH_1.end, GRIP);
  // Rest: hands to her lap.
  down(REST_1.lowerFrom, REST_1.lapAt);
  at(REST_1.to, LAP);

  // The second stretch: up, held, three calls.
  at(READY_2.riseFrom, LAP);
  up(READY_2.riseFrom, READY_2.gripFrom);
  at(READY_2.go, GRIP);
  for (const c of STRETCH_2.cues) {
    at(c.start, GRIP);
    push(strokeKeys(c));
  }

  // The cut: the paddle at the chest, the third stretch's last two calls.
  at(CALL_5_AT - 1500, GRIP);
  for (const c of STRETCH_3.cues) {
    at(c.start, GRIP);
    push(strokeKeys(c));
  }
  at(STRETCH_3.end, GRIP);
  down(END_3.lowerFrom, END_3.lapAt);
  at(SHIKARA_L1_DURATION_MS, LAP);
  return keys;
}

export const SHIKARA_DAL_LAKE_L1_CLIP: InstructionClip = {
  id: 'shikara-dal-lake-l1',
  activityName: 'Shikara on Dal Lake · Level 1',
  durationMs: SHIKARA_L1_DURATION_MS,
  // The first stroke at the dip: both hands down past her left hip, the blade in the water.
  stillAtMs: STRETCH_1.cues[0].dip + 100,
  chapters: SHIKARA_L1_CHAPTERS,
  scoredMovement:
    'src/lib/shikara/shikara-round.ts LEVEL1_SCRIPT (support seatFeet): three stretches of 20 s, 20 s of rest between, '
    + 'six strokes a stretch called at 0.8 s and every 3.2 s, three to each side (L1_PLAN), each open until the next call. '
    + 'shikara-stroke.ts: the paddle is home when the wrists\' mid-point is within HOME_U 0.5 SW of the middle and no lower '
    + 'than HOME_V 0.62 (0 shoulder line, 1 hip line); a stroke starts armed, with the hands back up at ARM_V 0.6; it is '
    + 'made when, on 2 frames running, the mid-point is at least DOWN_U 0.42 SW sideways of the hip mid-point and DOWN_V 0.68 '
    + 'down, each wrist at least EACH_U 0.05 SW toward the side and EACH_V 0.5 down. The trunk tip (shoulder line against '
    + 'hip line) reads steady up to STEADY_TIP_DEG 12 and swayed up to SWAY_TIP_DEG 20. A missed stroke is a rock. This '
    + 'clip: seated with both feet flat on the floor and never moving; hands in the lap, then together at the chest (the '
    + 'ring fills over READY_HOME_MS 600); each stroke the hands travel as one unit out and down to 0.47 SW sideways of the '
    + 'hip and 0.71 down (each wrist 0.41 to 0.53 SW and 0.69 to 0.73 down), rolled 24 degrees and the chest turned 30 '
    + 'degrees toward the side while the head faces the phone and the shoulder line stays level with the hip line, then '
    + 'home at the chest about 0.5 s before the next call. Eighteen calls in the game\'s order; this clip shows nine of them.',
  keys: buildKeys(),
};
