/**
 * Tea Garden of Darjeeling · Level 3, The Ridge (`tea-garden-darjeeling-l3`):
 * one foot stays lifted through the pluck, the turn and the basket, as the
 * activity plays it (`src/lib/tea-garden/tea-round.ts`, `LEVEL3_SCRIPT`,
 * stance `oneLeg`; "Seven Camera-Ready Balance Activities", activity 6).
 *
 * The brief's Level 3: "A ledge wide enough for one foot. One foot stays
 * lifted through the pluck, the turn and the basket." The steps: "I stand with
 * my feet together. The camera checks my position and measures my arm length.
 * Leaves glow on a bush to my left or right, at waist height, a little beyond
 * my arm's length. In Levels 2 and 3, I first lift the foot that is farther
 * from the bush, so that I stand on the leg nearest the leaves. I reach out
 * with the near hand and pluck the leaves. I then turn my head and shoulders
 * to look over the same shoulder, and drop the leaves into the basket. I
 * return to face the front with both feet down. The next leaves glow on the
 * other side. Each level has ten plucks, five on each side." "The reach and
 * the turn stay the same in every level. Only the time spent on one leg
 * rises." The game adds a longer rest after the fifth. So, on the real rig:
 *
 *   camera check  she stands tall facing the phone on the ridge-top path,
 *                 feet together, arms relaxed; the ring round her feet fills
 *   lift          leaves glow on the bush to one side ("Lift your {other}
 *                 foot, and stand on your {side} leg. Keep it up until the
 *                 leaves are in the basket."): her hips move over the foot
 *                 nearest the leaves, then she bends the far knee and lifts
 *                 that foot a hand's height off the ground
 *   pluck         on one leg she reaches out with the near hand and plucks,
 *                 exactly as on the lower slope
 *   basket        "Plucked. Keep your {other} foot up, and look over your
 *                 {side} shoulder to drop them in the basket": still on one
 *                 leg, she turns to look over the same shoulder and drops the
 *                 leaves in the basket (the game credits the drop as the turn
 *                 is read, with the foot still up)
 *   foot down     "Now put your foot down, and face the front": only once the
 *                 leaves are in, the foot comes down beside the other, her
 *                 hips back over both, and she turns back to face the front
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
 * "The reach and the turn stay the same in every level." The turn is the
 * head and shoulders only, the pelvis stays square, so the standing leg is
 * untouched by it.
 *
 * Legs: Level 2's solved rows, unchanged (`TEA_L2_SHIFT`, `TEA_L2_LIFT`,
 * `teaLegsPose`): the hips 3.5 cm over the standing foot, the far foot 13 cm
 * up, knee bent, shin back. Only how long they stay there changes: the foot
 * stays up from before the reach until the leaves are in the basket.
 *
 * ── CHAPTERS (deck order) ──
 *
 *   0 stand   the camera check: feet together, arms relaxed, the ring fills.
 *   1 lift    leaves glow on her left: hips over her left foot, the right
 *             foot lifts a hand's height (slow motion).
 *   2 hold    on her left leg, the reach, the pluck, the turn over her left
 *             shoulder and the leaves into the basket, the foot up throughout
 *             (slow motion).
 *   3 down    the leaves in, the right foot comes down, and she faces the
 *             front.
 *   4 length  the halfway rest after five, then the sixth pluck, on her
 *             right: on her right leg, the left foot up through the turn.
 *   5 reads   the tenth pluck, on her right; the basket full, the cloud parts
 *             and the snows of Kanchenjunga appear.
 */

import type { ClipChapter, InstructionClip, Keyframe } from '../clip-types';
import {
  TEA_PLUCK, TEA_REST_ARM, TEA_TRUNK, teaArmPose, teaDropping, teaLifting, teaPlucking, teaReaching, teaReturning,
  teaTrunkPose, type TeaBody, type TeaPluckBeat, type TeaSide,
} from './tea-garden-darjeeling-l1';
import { TEA_L2_STEP, teaLegsPose, type TeaLegs } from './tea-garden-darjeeling-l2';

function smooth(u: number): number {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
}

const FEET_DOWN: TeaLegs = { side: 'left', over: 0, up: 0 };

// ── The round, as the game plays it ──

/**
 * `LEVEL3_SCRIPT.plan` in `tea-round.ts`: the side each pluck's leaves glow
 * on, the same for everyone; a rest after the fifth. Copied, not imported, so
 * the engine never enters this lazily-loaded chunk; the pose check asserts
 * they match.
 */
export const TEA_L3_PLAN: readonly TeaSide[] = Object.freeze([
  'left', 'right', 'left', 'right', 'left', 'right', 'left', 'right', 'left', 'right',
]);
export const TEA_L3_REST_AFTER = 5;

/**
 * One pluck's phases on one leg, ms, around Level 1's reach and turn
 * (`TEA_PLUCK`) and Level 2's lift (`TEA_L2_STEP`). Calm and even; nothing in
 * the game rewards speed.
 */
export const TEA_L3_STEP = Object.freeze({
  ...TEA_L2_STEP,
  /** The leaves in her hand, a breath on one leg before the turn. */
  HOLD_MS: 300,
  /** The leaves in the basket, a moment more on one leg before the foot starts down. */
  IN_MS: 120,
  /** The shoulders start back to the front this long before the foot is down. */
  BACK_LEAD_MS: 250,
  /**
   * The hips go back over both feet only once the foot is down: the lifted rows
   * are solved with the hips fully over, so an overlap would land the foot off
   * its spot and slide it home.
   */
  CENTRE_OVERLAP_MS: 0,
});

export interface TeaL3PluckBeat extends TeaPluckBeat {
  /** The hips start over the standing foot. */
  readonly shiftFrom: number;
  /** The far foot leaves the ground, and is a hand's height up. */
  readonly footFrom: number;
  readonly footUp: number;
  /** The arm rises toward her shoulder, the turn begins: on one leg. */
  readonly turnFrom: number;
  /** The leaves in the basket: the foot starts down, is down, and the hips are back over both feet. */
  readonly lowerFrom: number;
  readonly footDown: number;
  readonly centred: number;
}

function pluckAt(n: number, call: number): TeaL3PluckBeat {
  const P = TEA_PLUCK;
  const S = TEA_L3_STEP;
  const shiftFrom = call + P.REACT_MS;
  const footFrom = shiftFrom + S.SHIFT_MS;
  const footUp = footFrom + S.LIFT_MS;
  const start = footUp + S.STEADY_MS;
  const leaves = start + P.REACH_MS;
  const turnFrom = leaves + P.PINCH_MS + S.HOLD_MS;
  const top = turnFrom + P.LIFT_MS;
  const release = top + P.DROP_MS / 2;
  const inBasket = release + 420;
  const lowerFrom = inBasket + S.IN_MS;
  const footDown = lowerFrom + S.LOWER_MS;
  const centred = footDown - S.CENTRE_OVERLAP_MS + S.CENTRE_MS;
  const backFrom = footDown - S.BACK_LEAD_MS;
  return {
    n, side: TEA_L3_PLAN[n - 1], call, shiftFrom, footFrom, footUp, start, leaves, snap: leaves + P.PINCH_MS / 2,
    turnFrom,
    // Level 1's names for the arm's beats: `liftFrom` there is the arm rising toward the shoulder.
    liftFrom: turnFrom,
    top, release, inBasket, lowerFrom, footDown, centred, backFrom, home: backFrom + P.BACK_MS,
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

export const TEA_L3_PLUCKS: readonly TeaL3PluckBeat[] = Object.freeze([P1, P6, P10]);

/** The moments the room and the props read. All clip time, ms. */
export const TEA_L3_MOMENTS = Object.freeze({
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

export const TEA_L3_DURATION_MS = END.to;

/** One chapter per card, in deck order (see the header). */
export const TEA_L3_CHAPTERS: readonly ClipChapter[] = Object.freeze([
  { fromMs: 0, toMs: INTRO.call1 },
  { fromMs: INTRO.call1 - 250, toMs: P1.start + 150, rate: 0.85 },
  { fromMs: P1.start - 100, toMs: P1.inBasket + 150, rate: 0.85 },
  { fromMs: P1.inBasket, toMs: P1.home + 300 },
  { fromMs: REST.from, toMs: P6.home + 300 },
  { fromMs: P10.call - 400, toMs: END.to },
]);

/** Leaves in the basket at clip time `t` (the cuts carry the game's count). */
export function teaL3BasketAt(t: number): number {
  if (t >= P10.inBasket) return 10;
  if (t >= TEA_L3_MOMENTS.cutToLast) return 9;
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
  const legs = teaLegsPose(l);
  return {
    t,
    joints: { ...legs.joints, ...teaTrunkPose(b.side, b.trunk, b.breath ?? 0), ...teaArmPose(near, b.arm), ...teaArmPose(far, TEA_REST_ARM) },
    rootDrop: legs.rootDrop,
    rootShift: legs.rootShift,
    ...(ease ? { ease } : {}),
  };
}

/** Keys over (t0, t1] along `at(p, t)`, p eased 0 to 1 by smoothstep, `t` the key's own time. */
function sweep(t0: number, t1: number, at: (p: number, t: number) => [TeaBody, TeaLegs]): Keyframe[] {
  const out: Keyframe[] = [];
  const n = Math.max(2, Math.round((t1 - t0) / STEP_MS));
  for (let i = 1; i <= n; i += 1) {
    const t = t0 + ((t1 - t0) * i) / n;
    const [b, l] = at(smooth(i / n), t);
    out.push(key(t, b, l, 'linear'));
  }
  return out;
}

/** The legs between the leaves landing and home: the foot down, then the hips back over both feet. */
function lowering(p: TeaL3PluckBeat, t: number): TeaLegs {
  const S = TEA_L3_STEP;
  const down = smooth((t - p.lowerFrom) / S.LOWER_MS);
  const back = smooth((t - (p.footDown - S.CENTRE_OVERLAP_MS)) / S.CENTRE_MS);
  return { side: p.side, over: 1 - back, up: 1 - down };
}

/** The pluck's own keys, from the hips moving over to home. */
function pluckKeys(p: TeaL3PluckBeat): Keyframe[] {
  const s = p.side;
  const still: TeaBody = { ...STAND, side: s };
  const up: TeaLegs = { side: s, over: 1, up: 1 };
  const held = teaPlucking(s, 1);
  const dropped = teaDropping(s, 1);
  const top = p.top + TEA_PLUCK.DROP_MS;
  return [
    key(p.shiftFrom, still, { side: s, over: 0, up: 0 }),
    ...sweep(p.shiftFrom, p.footFrom, (u) => [still, { side: s, over: u, up: 0 }]),
    ...sweep(p.footFrom, p.footUp, (u) => [still, { side: s, over: 1, up: u }]),
    key(p.start, still, up),
    ...sweep(p.start, p.leaves, (u) => [teaReaching(s, u), up]),
    ...sweep(p.leaves, p.leaves + TEA_PLUCK.PINCH_MS, (u) => [teaPlucking(s, u), up]),
    // A breath with the leaves in her hand, still on one leg.
    key(p.turnFrom, held, up),
    // The turn and the toss on one leg.
    ...sweep(p.turnFrom, p.top, (u) => [teaLifting(s, u), up]),
    ...sweep(p.top, top, (u) => [teaDropping(s, u), up]),
    // The leaves in: still turned, the foot comes down (on its own clock, eased by `lowering`) ...
    ...sweep(top, p.backFrom, (_u, t) => [dropped, lowering(p, t)]),
    // ... and she comes round to the front, the hips settling back over both feet.
    ...sweep(p.backFrom, p.home, (u, t) => [teaReturning(s, u), lowering(p, t)]),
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

export const TEA_GARDEN_DARJEELING_L3_CLIP: InstructionClip = {
  id: 'tea-garden-darjeeling-l3',
  activityName: 'Tea Garden of Darjeeling · Level 3',
  durationMs: TEA_L3_DURATION_MS,
  // The first pluck's turn on one leg, the leaves over her shoulder.
  stillAtMs: P1.top,
  chapters: TEA_L3_CHAPTERS,
  scoredMovement:
    'src/lib/tea-garden/tea-round.ts LEVEL3_SCRIPT (stance oneLeg): ten plucks, the leaves glowing left, right, '
    + 'left ... (plan), an 11 s rest after the fifth. Each pluck: ready (both feet down and level, hands in, still for '
    + 'READY_STILL_MS 500, at least READY_MIN_MS 900); then lift: tea-oneleg.ts OneLegReader, the ankle of the foot '
    + 'farther from the leaves at least ONE_LEG.UP_LEG 0.07 leg lengths above the standing ankle for UP_MS 260 (the '
    + 'standing foot is then anchored, and the hip mid-line\'s sway is read from there); then reach: ReachReader, the '
    + 'wrist toward the leaves at least REACH_NEED 0.85 arm lengths from the hip mid-line for HOLD_MS 180, the lifted '
    + 'foot kept up (back within DOWN_LEG 0.035 for DOWN_MS 300 is a touch down, a slip); plucked: the foot stays up '
    + '(throughTurn) and the one-leg reader keeps running through the turn: TurnReader at or under Q_TURNED 0.88 for '
    + '160 ms, the leaves drop into the basket, the turn\'s sway taken on one leg (swayTurn); then back: the foot may '
    + 'come down (feetPending, both ankles level LEVEL_LEG 0.05 for SETTLE_MS 300) and Q_FRONT 0.93 for FRONT_MS 300. '
    + 'This clip: feet together; at each call the hips move 3.5 cm over the foot nearest the leaves and the far foot '
    + 'lifts 13 cm (0.16 leg lengths), knee bent, the shin back (Level 2\'s rows), the standing foot never moving; on '
    + 'one leg the Level 1 reach and pluck (wrist 0.93 arm out at waist height, fingertips on the sprig), then still on '
    + 'one leg the Level 1 turn (chest 38 degrees, head 75, shoulders to about 0.8 of square) and toss into the '
    + 'basket; only then the foot down and the hips back over both feet as she comes back to the front, arms by her '
    + 'sides. Ten plucks in the game\'s order; this clip shows three of them (1, 6 and 10) and the halfway rest.',
  keys: buildKeys(),
};
