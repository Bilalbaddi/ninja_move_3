/**
 * Tea Garden of Darjeeling · Level 2, Steep Terrace (`tea-garden-darjeeling-l2`):
 * one foot lifted for the pluck only, as the activity plays it
 * (`src/lib/tea-garden/tea-round.ts`, `LEVEL2_SCRIPT`, stance
 * `pluckOnOneLeg`; "Seven Camera-Ready Balance Activities", activity 6).
 *
 * The brief's Level 2: "The ground falls away on one side. One foot lifted for
 * the pluck only. Both feet are down for the turn and the basket." The steps:
 * "I stand with my feet together. The camera checks my position and measures
 * my arm length. Leaves glow on a bush to my left or right, at waist height, a
 * little beyond my arm's length. In Levels 2 and 3, I first lift the foot that
 * is farther from the bush, so that I stand on the leg nearest the leaves. I
 * reach out with the near hand and pluck the leaves. I then turn my head and
 * shoulders to look over the same shoulder, and drop the leaves into the
 * basket. I return to face the front with both feet down. The next leaves glow
 * on the other side. Each level has ten plucks, five on each side." "The reach
 * and the turn stay the same in every level. Only the time spent on one leg
 * rises." The game adds a short rest after the fifth. So, on the real rig:
 *
 *   camera check  she stands tall facing the phone on the terrace path, feet
 *                 together, arms relaxed; the ring round her feet fills
 *   lift          leaves glow on the bush to one side ("First, lift your
 *                 {other} foot off the ground, and stand on your {side}
 *                 leg"): her hips move over the foot nearest the leaves, then
 *                 she bends the far knee and lifts that foot a hand's height
 *                 off the ground (`liftHintLine`)
 *   pluck         on one leg she reaches out with the near hand and plucks,
 *                 exactly as on the lower slope; the foot stays up until the
 *                 leaves are in her hand (`touchDownLine`)
 *   foot down     "Plucked. Now put your {other} foot down": the foot comes
 *                 down beside the other, her hips back over both
 *   basket        both feet down, she turns to look over the same shoulder and
 *                 drops the leaves in the basket, then faces the front
 *   next          the next leaves glow on the other side: the same, mirrored,
 *                 standing on the other leg. Ten plucks alternate left and
 *                 right, starting left
 *
 * The standing foot never moves. The basket fills only with clean plucks, and
 * every pluck here is clean.
 *
 * ── HOW THE BODY IS MOVED ──
 *
 * Arms, trunk and head: Level 1's tables, unchanged (`TEA_ARM`, `TEA_TRUNK`):
 * the reach, the pluck, the lift to the shoulder with the turn, the toss and
 * the return. "The reach and the turn stay the same in every level."
 *
 * Legs, solved offline on the real rig (a throwaway solver, not kept; the pose
 * check re-measures the result), written for a pluck on her LEFT (standing on
 * her left leg, lifting her right foot). A pluck on her right mirrors them:
 * the same numbers on the other side's joints, the shift's sign flipped.
 *
 *   TEA_L2_SHIFT  both feet flat on their spots from Kathak's feet-together
 *                 stance (`KATHAK_TOGETHER`) while the pelvis travels 3.5 cm
 *                 over the standing foot (`TEA_L2_HIPS.shift`) and lowers
 *                 6 mm (`TEA_L2_HIPS.drop`), so the standing knee softens to
 *                 about 169 degrees; [standing leg, free leg] per row. Each
 *                 planted ankle stays within 0.01 mm of its spot at every row.
 *   TEA_L2_LIFT   the free leg from flat to lifted: the ankle rises 13 cm
 *                 (0.16 of her leg, past the engine's 0.07), the heel first,
 *                 then the shin swings back so the foot ends 12 cm behind
 *                 where it stood (clear to the phone in front of her); the knee
 *                 bent to about 115 degrees, a little forward and over the
 *                 foot, the toes relaxing 12 degrees down; the toes never dip
 *                 below the floor on the way.
 *
 * Rows are [hip, knee, ankle] x [flex, abduct, twist], evenly spaced along
 * their path and read linearly.
 *
 * ── CHAPTERS (deck order) ──
 *
 *   0 stand   the camera check: feet together, arms relaxed, the ring fills.
 *   1 lift    leaves glow on her left: hips over her left foot, the right
 *             foot lifts a hand's height (slow motion).
 *   2 pluck   on her left leg, the reach and the pluck (slow motion).
 *   3 basket  the right foot down, then over her left shoulder into the
 *             basket; back to the front.
 *   4 length  the halfway rest after five, then the sixth pluck, on her
 *             right: on her right leg, the left foot lifted.
 *   5 reads   the tenth pluck, on her right; the basket full, the cloud parts
 *             and the snows of Kanchenjunga appear.
 */

import type { ClipChapter, InstructionClip, JointPose, Keyframe } from '../clip-types';
import type { JointId } from '../rig-map';
import { KATHAK_TOGETHER } from './kathak-chakkar-l1';
import { STAPU_FLOOR_CLEAR, STAPU_START_DROP } from './stapu-shared';
import {
  TEA_PLUCK, TEA_REST_ARM, TEA_TRUNK, teaArmPose, teaDropping, teaLifting, teaPlucking, teaReaching, teaReturning,
  teaTrunkPose, type TeaBody, type TeaPluckBeat, type TeaSide,
} from './tea-garden-darjeeling-l1';

type Pose = Partial<Record<JointId, JointPose>>;
type Row = readonly number[];

const DROP = STAPU_START_DROP - STAPU_FLOOR_CLEAR;
const HEIGHT = 1.7;

/** The pelvis over the standing foot, metres: sideways toward it, and down. */
export const TEA_L2_HIPS = Object.freeze({ shift: 0.035, drop: 0.006 });

/** [standing leg, free leg] as the pelvis moves over the standing (LEFT) foot, both feet flat. */
export const TEA_L2_SHIFT: readonly (readonly [Row, Row])[] = Object.freeze([
  [KATHAK_TOGETHER, KATHAK_TOGETHER],
  [[13.55, -5.397, 7.62, -8.763, -4.718, 7.573, 7.771, 0, -8], [14.379, -4.646, 7.62, -8.096, -3.763, 7.573, 7.771, 0, -8]],
  [[14.421, -5.948, 7.62, -7.732, -5.01, 7.573, 7.771, 0, -8], [15.663, -4.389, 7.62, -6.837, -3.16, 7.573, 7.771, 0, -8]],
  [[15.044, -6.466, 7.62, -6.965, -5.338, 7.573, 7.771, 0, -8], [16.636, -4.09, 7.62, -5.911, -2.603, 7.573, 7.771, 0, -8]],
  [[15.533, -6.966, 7.62, -6.342, -5.685, 7.573, 7.771, 0, -8], [17.442, -3.767, 7.62, -5.163, -2.07, 7.573, 7.771, 0, -8]],
  [[15.933, -7.454, 7.62, -5.816, -6.046, 7.573, 7.771, 0, -8], [18.14, -3.43, 7.62, -4.532, -1.553, 7.573, 7.771, 0, -8]],
  [[16.265, -7.933, 7.62, -5.362, -6.417, 7.573, 7.771, 0, -8], [18.758, -3.081, 7.62, -3.986, -1.048, 7.573, 7.771, 0, -8]],
] as [Row, Row][]);

/** The free (RIGHT) leg from flat to lifted, the pelvis fully over the left foot. */
export const TEA_L2_LIFT: readonly Row[] = Object.freeze([
  [18.758, -3.081, 7.62, -3.986, -1.048, 7.573, 7.771, 0, -8],
  [20.232, -3.281, 7.62, -2.314, -0.823, 7.573, 7.651, 0, -8],
  [23.327, -3.698, 7.62, 1.569, -0.306, 7.573, 7.291, 0, -8],
  [26.556, -4.128, 7.62, 6.379, 0.322, 7.573, 6.691, 0, -8],
  [29.266, -4.483, 7.62, 11.55, 0.977, 7.573, 5.851, 0, -8],
  [31.195, -4.734, 7.62, 16.745, 1.61, 7.573, 4.771, 0, -8],
  [32.301, -4.876, 7.62, 21.645, 2.178, 7.573, 3.451, 0, -8],
  [32.717, -4.93, 7.62, 25.918, 2.647, 7.573, 1.891, 0, -8],
  [32.694, -4.927, 7.62, 29.242, 2.993, 7.573, 0.091, 0, -8],
  [32.524, -4.906, 7.62, 31.351, 3.204, 7.573, -1.949, 0, -8],
  [32.438, -4.895, 7.62, 32.074, 3.275, 7.573, -4.229, 0, -8],
]);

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

function legPose(side: 'L' | 'R', r: Row): Pose {
  return {
    [`hip${side}`]: { flex: r[0], abduct: r[1], twist: r[2] },
    [`knee${side}`]: { flex: r[3], abduct: r[4], twist: r[5] },
    [`ankle${side}`]: { flex: r[6], abduct: r[7], twist: r[8] },
  } as Pose;
}

/** Where the legs are: the pelvis `over` its standing foot (0 to 1) and the far foot `up` (0 to 1), standing on `side`. */
export interface TeaLegs {
  readonly side: TeaSide;
  readonly over: number;
  readonly up: number;
}

const FEET_DOWN: TeaLegs = { side: 'left', over: 0, up: 0 };

/** The legs' joints and her origin's offsets for a leg state. */
function legsPose(l: TeaLegs): { joints: Pose; rootShift: number; rootDrop: number } {
  const n = TEA_L2_SHIFT.length - 1;
  const x = Math.max(0, Math.min(1, l.over)) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const f = x - i;
  const lerp = (a: Row, b: Row): number[] => a.map((v, k) => v + (b[k] - v) * f);
  const stand = lerp(TEA_L2_SHIFT[i][0], TEA_L2_SHIFT[i + 1][0]);
  const free = l.up > 0 ? sampleRows(TEA_L2_LIFT, l.up) : lerp(TEA_L2_SHIFT[i][1], TEA_L2_SHIFT[i + 1][1]);
  const near = l.side === 'left' ? 'L' : 'R';
  const far = l.side === 'left' ? 'R' : 'L';
  const k = l.side === 'left' ? 1 : -1;
  return {
    joints: { ...legPose(near, stand), ...legPose(far, free) },
    rootShift: (k * TEA_L2_HIPS.shift * l.over) / HEIGHT,
    rootDrop: DROP + (TEA_L2_HIPS.drop * l.over) / HEIGHT,
  };
}

/** Level 3 keeps the same legs up for longer: the same rows, read the same way. */
export const teaLegsPose = legsPose;

// ── The round, as the game plays it ──

/**
 * `LEVEL2_SCRIPT.plan` in `tea-round.ts`: the side each pluck's leaves glow
 * on, the same for everyone; a rest after the fifth. Copied, not imported, so
 * the engine never enters this lazily-loaded chunk; the pose check asserts
 * they match.
 */
export const TEA_L2_PLAN: readonly TeaSide[] = Object.freeze([
  'left', 'right', 'left', 'right', 'left', 'right', 'left', 'right', 'left', 'right',
]);
export const TEA_L2_REST_AFTER = 5;

/**
 * One pluck's phases on one leg, ms, around Level 1's reach and turn
 * (`TEA_PLUCK`). Calm and even; nothing in the game rewards speed.
 */
export const TEA_L2_STEP = Object.freeze({
  /** The hips move over the foot nearest the leaves. */
  SHIFT_MS: 550,
  /** The far foot rises a hand's height. */
  LIFT_MS: 750,
  /** Steady on one leg before the hand leaves her side. */
  STEADY_MS: 350,
  /** The pluck done, the foot comes down ... */
  LOWER_MS: 700,
  /** ... and the hips go back over both feet (overlapping the last of the lowering). */
  CENTRE_MS: 500,
  CENTRE_OVERLAP_MS: 150,
});

export interface TeaL2PluckBeat extends TeaPluckBeat {
  /** The hips start over the standing foot. */
  readonly shiftFrom: number;
  /** The far foot leaves the ground, and is a hand's height up. */
  readonly footFrom: number;
  readonly footUp: number;
  /** The foot starts down, is down, and the hips are back over both feet. */
  readonly lowerFrom: number;
  readonly footDown: number;
  readonly centred: number;
  /** The arm rises toward her shoulder, the turn begins (both feet down). */
  readonly turnFrom: number;
}

function pluckAt(n: number, call: number): TeaL2PluckBeat {
  const P = TEA_PLUCK;
  const S = TEA_L2_STEP;
  const shiftFrom = call + P.REACT_MS;
  const footFrom = shiftFrom + S.SHIFT_MS;
  const footUp = footFrom + S.LIFT_MS;
  const start = footUp + S.STEADY_MS;
  const leaves = start + P.REACH_MS;
  const lowerFrom = leaves + P.PINCH_MS;
  const footDown = lowerFrom + S.LOWER_MS;
  const centred = footDown - S.CENTRE_OVERLAP_MS + S.CENTRE_MS;
  const turnFrom = centred;
  const top = turnFrom + P.LIFT_MS;
  const backFrom = top + P.DROP_MS;
  return {
    n, side: TEA_L2_PLAN[n - 1], call, shiftFrom, footFrom, footUp, start, leaves, snap: leaves + P.PINCH_MS / 2,
    lowerFrom, footDown, centred, turnFrom,
    // Level 1's names for the arm's beats: `liftFrom` there is the arm rising toward the shoulder.
    liftFrom: turnFrom,
    top, release: top + P.DROP_MS / 2, inBasket: top + P.DROP_MS / 2 + 420, backFrom, home: backFrom + P.BACK_MS,
    oneLeg: [footUp - S.LIFT_MS / 2, lowerFrom + S.LOWER_MS / 2],
  };
}

// ── The timeline ──

/** Camera check: standing, the ring fills over the hold; then the ready stage until the first call. */
const INTRO = Object.freeze({ ringFrom: 600, ringTo: 1600, call1: 3400 });
const P1 = pluckAt(1, INTRO.call1);
/**
 * The cut to the halfway rest: five leaves in the basket, both feet down,
 * arms resting, two slow breaths, then the sixth pluck (the second to the
 * fifth happen off-screen).
 */
const REST = Object.freeze({ from: P1.home + 900, to: P1.home + 900 + 5600 });
const P6 = pluckAt(6, REST.to + 200);
/** The cut to the last pluck. */
const P10 = pluckAt(10, P6.home + 1050);
/** The ending: the basket full, the cloud parts and the snows appear. */
const END = Object.freeze({ from: P10.home, peaksFrom: P10.home + 600, peaksTo: P10.home + 6200, to: P10.home + 7300 });

export const TEA_L2_PLUCKS: readonly TeaL2PluckBeat[] = Object.freeze([P1, P6, P10]);

/** The moments the room and the props read. All clip time, ms. */
export const TEA_L2_MOMENTS = Object.freeze({
  intro: INTRO,
  rest: REST,
  end: END,
  /** The cuts: the basket count after each is the game's, not the clip's. */
  cutToRest: REST.from,
  cutToLast: P10.call - 400,
  /** The cloud parts and Kanchenjunga appears. */
  peaksFrom: END.peaksFrom,
  peaksTo: END.peaksTo,
});

export const TEA_L2_DURATION_MS = END.to;

/** One chapter per card, in deck order (see the header). */
export const TEA_L2_CHAPTERS: readonly ClipChapter[] = Object.freeze([
  { fromMs: 0, toMs: INTRO.call1 },
  { fromMs: INTRO.call1 - 250, toMs: P1.start + 150, rate: 0.85 },
  { fromMs: P1.start - 100, toMs: P1.snap + 350, rate: 0.85 },
  { fromMs: P1.snap + 300, toMs: P1.home + 300 },
  { fromMs: REST.from, toMs: P6.home + 300 },
  { fromMs: P10.call - 400, toMs: END.to },
]);

/** Leaves in the basket at clip time `t` (the cuts carry the game's count). */
export function teaL2BasketAt(t: number): number {
  if (t >= P10.inBasket) return 10;
  if (t >= TEA_L2_MOMENTS.cutToLast) return 9;
  if (t >= P6.inBasket) return 6;
  if (t >= REST.from) return 5;
  if (t >= P1.inBasket) return 1;
  return 0;
}

// ── Keys ──

const STEP_MS = 60;
const STAND: TeaBody = { side: 'left', arm: TEA_REST_ARM, trunk: TEA_TRUNK.front };

function key(t: number, b: TeaBody, l: TeaLegs, ease?: Keyframe['ease']): Keyframe {
  const near = b.side === 'left' ? 'L' : 'R';
  const far = b.side === 'left' ? 'R' : 'L';
  const legs = legsPose(l);
  return {
    t,
    joints: { ...legs.joints, ...teaTrunkPose(b.side, b.trunk, b.breath ?? 0), ...teaArmPose(near, b.arm), ...teaArmPose(far, TEA_REST_ARM) },
    rootDrop: legs.rootDrop,
    rootShift: legs.rootShift,
    ...(ease ? { ease } : {}),
  };
}

/** Keys over (t0, t1] along `at(p)`, p eased 0 to 1 by smoothstep. */
function sweep(t0: number, t1: number, at: (p: number) => [TeaBody, TeaLegs]): Keyframe[] {
  const out: Keyframe[] = [];
  const n = Math.max(2, Math.round((t1 - t0) / STEP_MS));
  for (let i = 1; i <= n; i += 1) {
    const [b, l] = at(smooth(i / n));
    out.push(key(t0 + ((t1 - t0) * i) / n, b, l, 'linear'));
  }
  return out;
}

/** The pluck's own keys, from the hips moving over to home. */
function pluckKeys(p: TeaL2PluckBeat): Keyframe[] {
  const s = p.side;
  const still: TeaBody = { ...STAND, side: s };
  const up: TeaLegs = { side: s, over: 1, up: 1 };
  const held = teaPlucking(s, 1);
  const S = TEA_L2_STEP;
  return [
    key(p.shiftFrom, still, { side: s, over: 0, up: 0 }),
    ...sweep(p.shiftFrom, p.footFrom, (u) => [still, { side: s, over: u, up: 0 }]),
    ...sweep(p.footFrom, p.footUp, (u) => [still, { side: s, over: 1, up: u }]),
    key(p.start, still, up),
    ...sweep(p.start, p.leaves, (u) => [teaReaching(s, u), up]),
    ...sweep(p.leaves, p.lowerFrom, (u) => [teaPlucking(s, u), up]),
    // The leaves in her hand: the foot down, then the hips back over both feet.
    ...sweep(p.lowerFrom, p.centred, (u) => {
      const t = p.lowerFrom + (p.centred - p.lowerFrom) * u;
      const down = smooth((t - p.lowerFrom) / S.LOWER_MS);
      const back = smooth((t - (p.footDown - S.CENTRE_OVERLAP_MS)) / S.CENTRE_MS);
      return [held, { side: s, over: 1 - back, up: 1 - down }];
    }),
    ...sweep(p.turnFrom, p.top, (u) => [teaLifting(s, u), FEET_DOWN]),
    ...sweep(p.top, p.backFrom, (u) => [teaDropping(s, u), FEET_DOWN]),
    ...sweep(p.backFrom, p.home, (u) => [teaReturning(s, u), FEET_DOWN]),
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
  const at = (t: number, b: TeaBody): void => push([key(t, b, FEET_DOWN)]);

  at(0, STAND);
  push(pluckKeys(P1));
  // The rest: both feet down, arms loose, two slow breaths.
  at(REST.from, STAND);
  push(sweep(REST.from, REST.to, (u) => [{ ...STAND, breath: -2.2 * Math.sin(Math.PI * 2 * u) ** 2 }, FEET_DOWN]));
  push(pluckKeys(P6));
  at(P10.call - 400, STAND);
  push(pluckKeys(P10));
  at(END.to, STAND);
  return keys;
}

export const TEA_GARDEN_DARJEELING_L2_CLIP: InstructionClip = {
  id: 'tea-garden-darjeeling-l2',
  activityName: 'Tea Garden of Darjeeling · Level 2',
  durationMs: TEA_L2_DURATION_MS,
  // The first pluck on one leg, fingertips on the glowing sprig.
  stillAtMs: P1.leaves + 120,
  chapters: TEA_L2_CHAPTERS,
  scoredMovement:
    'src/lib/tea-garden/tea-round.ts LEVEL2_SCRIPT (stance pluckOnOneLeg): ten plucks, the leaves glowing left, right, '
    + 'left ... (plan), a 9 s rest after the fifth. Each pluck: ready (both feet down and level, hands in, still for '
    + 'READY_STILL_MS 500, at least READY_MIN_MS 900); then lift: tea-oneleg.ts OneLegReader, the ankle of the foot '
    + 'farther from the leaves at least ONE_LEG.UP_LEG 0.07 leg lengths above the standing ankle for UP_MS 260 (the '
    + 'standing foot is then anchored, and the hip mid-line\'s sway is read from there); then reach: ReachReader, the '
    + 'wrist toward the leaves at least REACH_NEED 0.85 arm lengths from the hip mid-line for HOLD_MS 180, the lifted '
    + 'foot kept up (back within DOWN_LEG 0.035 for DOWN_MS 300 is a touch down, a slip); plucked: the foot comes down '
    + 'and, once both ankles are level (LEVEL_LEG 0.05 for SETTLE_MS 300), FeetWatch watches both feet again; then '
    + 'turn: TurnReader at or under Q_TURNED 0.88 for 160 ms, the leaves drop into the basket; then back: Q_FRONT 0.93 '
    + 'for FRONT_MS 300. This clip: feet together; at each call the hips move 3.5 cm over the foot nearest the leaves '
    + 'and the far foot lifts 13 cm (0.16 leg lengths), knee bent, the shin back, the standing foot never moving; on one leg the '
    + 'Level 1 reach and pluck (wrist 0.93 arm out at waist height, fingertips on the sprig); the foot down and the '
    + 'hips back over both feet; then the Level 1 turn (chest 38 degrees, head 75, shoulders to about 0.8 of square) '
    + 'and toss into the basket, and back to the front, arms by her sides. Ten plucks in the game\'s order; this clip '
    + 'shows three of them (1, 6 and 10) and the halfway rest.',
  keys: buildKeys(),
};
