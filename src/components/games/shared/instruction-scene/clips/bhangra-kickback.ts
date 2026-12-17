/**
 * The Bhangra Kickback (`bhangra-kickback`) — the standing bent-leg kickback,
 * as the product owner specified it: standing tall, side-on, feet apart, both
 * hands resting on the top rail of a chair in front of her; one knee bends so
 * the lower leg swings up, then the whole bent leg drives backward and upward
 * from the hip, knee still bent, holds, lowers slowly, and the foot is set
 * back down on its own spot. Right leg first, then left, alternating.
 *
 * ── ONE KICK, IN ORDER (the mechanics of `one-leg-stance.ts` in kriya-v3) ──
 *
 *   SHIFT      the pelvis travels sideways over the standing foot, both feet
 *              flat. There is no IK, so each planted leg is tilted by exactly
 *              the angle that keeps its foot where it was (solved, not
 *              approximated: `LEG_SHIFT`), and the body sinks by what that tilt
 *              costs. The hands stay on the rail, so the arms re-solve for the
 *              shift too (`ARM_SHIFT`).
 *   BEND       the working knee bends to 90 degrees, the heel rising behind
 *              toward the seat; the thigh stays vertical. The foot leaves the
 *              floor flat and only relaxes once it is clear.
 *   KICK BACK  the whole bent leg drives back and up from the hip, knee still
 *              at 90: the thigh goes to `TOP_THIGH` degrees behind vertical,
 *              so the shin points back and up and the heel is above the knee.
 *   HOLD       still, briefly.
 *   LOWER      the thigh comes back to vertical under the hip, knee still bent.
 *              Slower than the rise.
 *   SET DOWN   the reverse of the bend: the foot flattens, the knee
 *              straightens, and the foot lands on exactly its start spot.
 *   SHIFT BACK the pelvis returns to the middle.
 *
 * ── HOW THE LEG ANGLES MAP ──
 *
 * A posed joint's orientation is ABSOLUTE in the body's standing frame
 * (`clip-types.ts`), and this rig's rest thigh and shin lean BACK 12.01 and
 * 12.07 degrees against its vertical trunk (measured: with nothing posed the
 * feet sit 16 cm behind the hips, which reads as a forward lean). So a
 * segment's angle behind vertical is:
 *
 *   thigh behind vertical = THIGH_REST_BACK - hip.flex
 *   shin behind vertical  = knee.flex + SHIN_REST_BACK
 *
 * and the knee's interior angle is 180 minus the difference of the two. The
 * foot's orientation is absolute too, so a flat foot stays flat whatever the
 * leg above it does: `ANKLE_FLAT` (solved on the real mesh: heel and ball of
 * the sole at the same height) with `ANKLE_TWIST` turning the toes to point
 * nearly forward. `rootDrop` puts the soles exactly on the floor.
 *
 *   START      thigh 1.5 degrees forward of vertical, shin 2.5 behind: a knee
 *              soft at 176 degrees, not locked, hip over ankle. Hip abduction
 *              `HIP_ABDUCT_0` stands each foot directly under its hip.
 *   BEND END   thigh 0, shin 90: knee 90, heel level with the knee.
 *   TOP        thigh 26.5, shin 116.5: knee 90, shin 26.5 degrees above
 *              horizontal pointing back, the heel 17 cm above the knee.
 *   Free leg   4.8 degrees out from the midline while it is off the floor,
 *              so the thighs pass no closer than they stand (this rig's
 *              upper inner thighs are 1 cm apart standing still).
 *
 * The trunk, neck and head are never posed: the body stays upright by
 * construction. The pelvis only ever translates sideways (`rootShift`) and
 * sinks by under a centimetre, so it stays level and never moves forward.
 *
 * ── THE ARMS ──
 *
 * `ARM_SHIFT` is nine rows solved numerically on the real rig (a throwaway
 * solver, not kept; `__tests__/bhangra-kickback-physical-rules` re-measures
 * the result): for each sideways shift of the body, the shoulder, elbow and
 * wrist angles that keep the wrist exactly where it rests on the rail, the
 * hand's direction and palm unchanged, the elbow bending about its own hinge.
 * Elbows run 159-175 degrees: almost straight, relaxed. A row is
 * [shoulder flex, abduct, twist, elbow flex, abduct, twist, wrist flex,
 * abduct, twist], for a LEFT arm, indexed by how far the body has shifted
 * toward that arm's side; the solver mirrors the right arm.
 *
 * ── TIMING ──
 *
 * One kick at the activity's first-phase pace, 2.4 s: shift 200, bend 300,
 * kick back 400, hold 250, lower 550, set down 400, shift back 300. Faster
 * paces scale every phase by the same ratio, so the lowering (plus set-down)
 * always takes longer than the bend plus kick-back. Moving phases are dense
 * keys placed on a smoothstep and joined linearly (as in the Bihu clip), so
 * every phase eases in and out on the path it was written along.
 *
 * ── CHAPTERS ──
 *
 * The deck plays this clip one card at a time (`ClipChapter`): two kicks
 * (right, left); the start pose held still; one kick (right) at half speed;
 * one kick (left) with a long hold and a slow lower; one kick (right); six
 * kicks alternating at 2.4, 2.4, 2.0, 2.0, 1.7, 1.7 s. Between chapters she
 * stands in the start pose, so every chapter starts from it.
 */

import type { ClipChapter, InstructionClip, JointPose, Keyframe } from '../clip-types';
import type { JointId } from '../rig-map';

type Pose = Partial<Record<JointId, JointPose>>;
type Side = 'L' | 'R';

/** The rest thigh and shin lean this far behind vertical. Measured. */
const THIGH_REST_BACK = 12.01;
const SHIN_REST_BACK = 12.07;
/** Hip (and knee) abduction that stands each foot directly under its hip. */
const HIP_ABDUCT_0 = -2.1316;
/** Absolute ankle flexion that puts heel and ball of the sole level. */
const ANKLE_FLAT = 7.7711;
/** Toes turned in from the rig's 12-degree toe-out to about 6. */
const ANKLE_TWIST = -8;
/** Soft standing knee: thigh this far forward of vertical, shin this far behind. */
const SOFT_THIGH = -1.5;
const SOFT_SHIN = 2.5;

/** How far the pelvis travels over the standing foot, fraction of height (7.7 cm). */
export const SHIFT = 0.045;

/** The kick's two key shapes, degrees behind vertical. */
export const BEND_THIGH = 0;
export const TOP_THIGH = 26.5;
/** Knee interior angle through the bend-end, kick and top. */
export const KNEE_INTERIOR = 90;
/** The free leg's outward angle while it is off the floor. */
const FREE_ABDUCT = 4.8;
/** The lifted foot's rotation behind flat, degrees: relaxed, toes trailing. */
const FOOT_BEND = 105;
const FOOT_TOP = 131.5;

/**
 * Planted legs under a shifted pelvis, solved on the real rig. A row is
 * [shift, abduct, flex offset of the leg on the side the pelvis moves
 * TOWARD, the same for the other leg, rootDrop]. Both ankles stay within a
 * few hundredths of a millimetre of their start spots.
 */
export const LEG_SHIFT: readonly (readonly number[])[] = Object.freeze([
  [0, 0, 0, 0, 0, 0.003146],
  [0.01125, -1.4047, 0.1080, 1.4047, 0.1085, 0.003312],
  [0.0225, -2.8103, 0.4327, 2.8103, 0.4338, 0.003822],
  [0.03375, -4.2176, 0.9744, 4.2176, 0.9764, 0.004706],
  [0.045, -5.6275, 1.7338, 5.6275, 1.7372, 0.006014],
]);

/** The body standing in the start pose: sunk so the soles rest on the floor. */
export const START_DROP = LEG_SHIFT[0][5];

/** Arm rows for a shift of -SHIFT to +SHIFT toward the arm's side, evenly. */
export const ARM_SHIFT: readonly (readonly number[])[] = Object.freeze([
  [17.841, -20.285, -39.761, -20.297, -12.536, -68.727, 3.286, 58.164, -75.005],
  [16.532, -22.112, -39.443, -16.518, -11.927, -71.093, 3.286, 58.164, -75.005],
  [16.112, -23.848, -39.505, -13.406, -11.654, -73.113, 3.286, 58.164, -75.005],
  [16.199, -25.535, -39.773, -10.661, -11.523, -74.941, 3.286, 58.164, -75.005],
  [16.662, -27.183, -40.184, -8.175, -11.477, -76.631, 3.286, 58.164, -75.005],
  [17.403, -28.798, -40.686, -5.869, -11.472, -78.228, 3.286, 58.164, -75.005],
  [18.367, -30.381, -41.251, -3.727, -11.46, -79.811, 3.292, 58.163, -75.002],
  [19.542, -31.945, -41.823, -2.214, -11.176, -82.073, 3.356, 58.14, -74.962],
  [20.863, -33.47, -42.423, -0.791, -10.794, -84.335, 3.365, 58.136, -74.957],
]);

/**
 * The chair's top rail, in metres on the 1.70 m body, in the body holder's
 * own frame before any shift (floor at y = 0, her left +X, anterior +Z; her
 * hip joints stand at z = 0.119): the rail's axis runs across her at this
 * height and depth, so its top touches both palms in the start pose. Its top
 * is at 0.894, level with her hip joints, 26.7 cm in front of them. Measured
 * off the solved hands' skin.
 */
export const BHANGRA_RAIL = Object.freeze({
  /** Height of the rail's axis above the floor. */
  y: 0.8763,
  /** Depth of the rail's axis in the holder frame. */
  z: 0.3862,
  radius: 0.018,
  /** Half the rail's length: the chair is a little wider than her hands. */
  halfLength: 0.25,
});

function smooth(u: number): number {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
}

/** Catmull-Rom through evenly spaced `rows`, one column, at `u` in [0, 1]. */
function catmull(rows: readonly (readonly number[])[], col: number, u: number): number {
  const n = rows.length - 1;
  const x = Math.max(0, Math.min(1, u)) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const f = x - i;
  const p0 = rows[Math.max(0, i - 1)][col];
  const p1 = rows[i][col];
  const p2 = rows[i + 1][col];
  const p3 = rows[Math.min(n, i + 2)][col];
  return 0.5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f);
}

/** The planted-leg row at a shift magnitude, interpolated. */
function legRow(shift: number): number[] {
  const u = Math.min(1, Math.abs(shift) / SHIFT);
  return [0, 1, 2, 3, 4, 5].map((c) => catmull(LEG_SHIFT, c, u));
}

/** One leg by its segment angles: degrees behind vertical, abduction, foot. */
function legPose(side: Side, thighBack: number, shinBack: number, abduct: number, footBack: number): Pose {
  return {
    [`hip${side}`]: { flex: THIGH_REST_BACK - thighBack, abduct },
    [`knee${side}`]: { flex: shinBack - SHIN_REST_BACK, abduct },
    [`ankle${side}`]: { flex: ANKLE_FLAT - footBack, twist: ANKLE_TWIST },
  } as Pose;
}

/** A leg with its foot flat on its start spot, under a pelvis shifted by `shift`. */
function plantedLeg(side: Side, shift: number): Pose {
  const r = legRow(shift);
  // The leg on the side the pelvis moves toward carries the "toward" columns.
  const toward = shift === 0 ? true : (shift > 0) === (side === 'L');
  const abd = toward ? r[1] : r[3];
  const fl = toward ? r[2] : r[4];
  return legPose(side, SOFT_THIGH - fl, SOFT_SHIN + fl, HIP_ABDUCT_0 + abd, 0);
}

/** Both arms on the rail, for a body shifted by `shift` (+ toward her left). */
function armsOnRail(shift: number): Pose {
  const arm = (towardThisSide: number): number[] => {
    const u = (towardThisSide / SHIFT + 1) / 2;
    return [0, 1, 2, 3, 4, 5, 6, 7, 8].map((c) => catmull(ARM_SHIFT, c, u));
  };
  const l = arm(shift);
  const r = arm(-shift);
  const put = (a: number[], s: Side): Pose => ({
    [`shoulder${s}`]: { flex: a[0], abduct: a[1], twist: a[2] },
    [`elbow${s}`]: { flex: a[3], abduct: a[4], twist: a[5] },
    [`wrist${s}`]: { flex: a[6], abduct: a[7], twist: a[8] },
  } as Pose);
  return { ...put(l, 'L'), ...put(r, 'R') };
}

/** Where the free leg is, as segment angles. */
interface FreeLeg {
  readonly thigh: number;
  readonly shin: number;
  readonly abduct: number;
  readonly foot: number;
}

const other = (s: Side): Side => (s === 'L' ? 'R' : 'L');

/** The pelvis over the foot that stands while `kicking` kicks. */
const standingShift = (kicking: Side): number => (kicking === 'R' ? SHIFT : -SHIFT);

/** The free leg as it stands, planted, under the fully shifted pelvis. */
function freePlanted(): FreeLeg {
  const r = legRow(SHIFT);
  // The kicking leg is on the side AWAY from the shift.
  return { thigh: SOFT_THIGH - r[4], shin: SOFT_SHIN + r[4], abduct: HIP_ABDUCT_0 + r[3], foot: 0 };
}

const BEND_END: FreeLeg = {
  thigh: BEND_THIGH, shin: BEND_THIGH + 180 - KNEE_INTERIOR, abduct: HIP_ABDUCT_0 + FREE_ABDUCT, foot: FOOT_BEND,
};
const TOP: FreeLeg = {
  thigh: TOP_THIGH, shin: TOP_THIGH + 180 - KNEE_INTERIOR, abduct: HIP_ABDUCT_0 + FREE_ABDUCT, foot: FOOT_TOP,
};

const mixLeg = (a: FreeLeg, b: FreeLeg, u: number): FreeLeg => ({
  thigh: a.thigh + (b.thigh - a.thigh) * u,
  shin: a.shin + (b.shin - a.shin) * u,
  abduct: a.abduct + (b.abduct - a.abduct) * u,
  foot: a.foot + (b.foot - a.foot) * u,
});

/**
 * The bend at progress `p` (0 planted, 1 knee at 90). The foot stays flat
 * until it is clear of the floor, then relaxes.
 */
function bendAt(p: number): FreeLeg {
  const leg = mixLeg(freePlanted(), BEND_END, p);
  return { ...leg, foot: FOOT_BEND * smooth((p - 0.3) / 0.7) };
}

/** Whole-body pose with the pelvis shifted `shift`, both feet planted. */
function twoFeet(shift: number): { joints: Pose; drop: number } {
  return {
    joints: { ...plantedLeg('L', shift), ...plantedLeg('R', shift), ...armsOnRail(shift) },
    drop: legRow(shift)[5],
  };
}

/** Whole-body pose on one leg, the free leg at `free`. */
function oneLeg(kicking: Side, free: FreeLeg): { joints: Pose; drop: number } {
  const s = standingShift(kicking);
  return {
    joints: {
      ...plantedLeg(other(kicking), s),
      ...legPose(kicking, free.thigh, free.shin, free.abduct, free.foot),
      ...armsOnRail(s),
    },
    drop: legRow(s)[5],
  };
}

/** The kick's phases at the 2.4 s pace, ms. Other paces scale all seven. */
export const BHANGRA_KICK = Object.freeze({
  PACE_MS: 2400,
  SHIFT_MS: 200,
  BEND_MS: 300,
  KICK_MS: 400,
  HOLD_MS: 250,
  LOWER_MS: 550,
  SET_MS: 400,
  SHIFT_BACK_MS: 300,
});

/** One kick in the clip. Every time is clip time, ms. */
export interface BhangraKick {
  /** The card (chapter index) it belongs to. */
  readonly card: number;
  readonly leg: Side;
  /** Weight starts to shift: the marker is called here. */
  readonly start: number;
  readonly shifted: number;
  /** Knee at 90, thigh vertical, foot in the air. */
  readonly bent: number;
  /** Thigh at the top: the knee reaches the marker. */
  readonly top: number;
  readonly lowerFrom: number;
  /** Thigh back under the hip: the kick counts here. */
  readonly lowered: number;
  /** Foot flat on its spot. */
  readonly down: number;
  /** Weight back in the middle. */
  readonly end: number;
}

interface KickSpec {
  readonly leg: Side;
  readonly pace: number;
  readonly holdMs?: number;
  readonly lowerMs?: number;
  readonly setMs?: number;
}

function kick(card: number, start: number, spec: KickSpec): BhangraKick {
  const k = spec.pace / BHANGRA_KICK.PACE_MS;
  const B = BHANGRA_KICK;
  // Each phase's length, then running totals rounded to the millisecond, so a
  // kick at a scaled pace still lasts exactly its pace.
  const lengths = [
    B.SHIFT_MS * k, B.BEND_MS * k, B.KICK_MS * k, spec.holdMs ?? B.HOLD_MS * k,
    spec.lowerMs ?? B.LOWER_MS * k, spec.setMs ?? B.SET_MS * k, B.SHIFT_BACK_MS * k,
  ];
  let sum = 0;
  const [shifted, bent, top, lowerFrom, lowered, down, end] = lengths.map((l) => { sum += l; return start + Math.round(sum); });
  return { card, leg: spec.leg, start, shifted, bent, top, lowerFrom, lowered, down, end };
}

function kicksFrom(card: number, start: number, specs: readonly KickSpec[]): BhangraKick[] {
  const out: BhangraKick[] = [];
  let t = start;
  for (const s of specs) {
    const k = kick(card, t, s);
    out.push(k);
    t = k.end;
  }
  return out;
}

/** Card 6's rising pace, kick by kick, ms: the activity's three cadences. */
export const BHANGRA_RISING_PACES: readonly number[] = Object.freeze([2400, 2400, 2000, 2000, 1700, 1700]);

/** Every kick in the clip, in order. The prop layer calls the same beats. */
export const BHANGRA_KICKS: readonly BhangraKick[] = Object.freeze([
  ...kicksFrom(0, 400, [{ leg: 'R', pace: 2400 }, { leg: 'L', pace: 2400 }]),
  kick(2, 10300, { leg: 'R', pace: 2400 }),
  // Card 4: a clear hold at the top and a visibly slow lower.
  kick(3, 14300, { leg: 'L', pace: 2400, holdMs: 900, lowerMs: 1000, setMs: 550 }),
  kick(4, 19300, { leg: 'R', pace: 2400 }),
  ...kicksFrom(5, 23300, BHANGRA_RISING_PACES.map((pace, i) => ({ leg: i % 2 === 0 ? 'R' : 'L', pace }) as KickSpec)),
]);

/**
 * One chapter per card, in deck order. The real time a card needs is its
 * span divided by its rate; `instruction-deck.ts` gives each card a little
 * more than that.
 */
export const BHANGRA_CHAPTERS: readonly ClipChapter[] = Object.freeze([
  { fromMs: 0, toMs: 5500 },
  { fromMs: 6000, toMs: 9000 },
  { fromMs: 10000, toMs: 13000, rate: 0.5 },
  { fromMs: 14000, toMs: 18300 },
  { fromMs: 19000, toMs: 22000 },
  { fromMs: 23000, toMs: 35800 },
]);

const DURATION_MS = 36000;
/** Keys along each moving phase. */
const STEPS = 10;

function key(t: number, body: { joints: Pose; drop: number }, shift: number, ease?: Keyframe['ease']): Keyframe {
  return { t, joints: body.joints, rootDrop: body.drop, rootShift: shift, ...(ease ? { ease } : {}) };
}

/** Keys over [t0, t1] along `at(p)`, p eased 0 to 1 by smoothstep. */
function sweep(
  t0: number, t1: number,
  at: (p: number) => { body: { joints: Pose; drop: number }; shift: number },
): Keyframe[] {
  const out: Keyframe[] = [];
  for (let i = 1; i <= STEPS; i += 1) {
    const s = i / STEPS;
    const { body, shift } = at(smooth(s));
    out.push(key(t0 + (t1 - t0) * s, body, shift, 'linear'));
  }
  return out;
}

/** The start pose: standing in the middle, both hands on the rail. */
export function bhangraStartPose(): { joints: Pose; drop: number } {
  return twoFeet(0);
}

function kickKeys(k: BhangraKick): Keyframe[] {
  const s = standingShift(k.leg);
  const stand = (x: FreeLeg) => ({ body: oneLeg(k.leg, x), shift: s });
  return [
    // SHIFT: the pelvis over the standing foot, both feet flat.
    ...sweep(k.start, k.shifted, (p) => ({ body: twoFeet(s * p), shift: s * p })),
    // BEND: knee to 90, thigh vertical, foot off the floor.
    ...sweep(k.shifted, k.bent, (p) => stand(bendAt(p))),
    // KICK BACK: the bent leg drives back and up from the hip.
    ...sweep(k.bent, k.top, (p) => stand(mixLeg(BEND_END, TOP, p))),
    // HOLD.
    key(k.lowerFrom, oneLeg(k.leg, TOP), s),
    // LOWER: thigh back to vertical, knee still bent.
    ...sweep(k.lowerFrom, k.lowered, (p) => stand(mixLeg(TOP, BEND_END, p))),
    // SET DOWN: the bend in reverse; the foot lands on its spot.
    ...sweep(k.lowered, k.down, (p) => stand(bendAt(1 - p))),
    // SHIFT BACK: the pelvis to the middle.
    ...sweep(k.down, k.end, (p) => ({ body: twoFeet(s * (1 - p)), shift: s * (1 - p) })),
  ];
}

function buildKeys(): Keyframe[] {
  const keys: Keyframe[] = [key(0, twoFeet(0), 0)];
  let last = 0;
  for (const k of BHANGRA_KICKS) {
    if (k.start > last) keys.push(key(k.start, twoFeet(0), 0));
    keys.push(...kickKeys(k));
    last = k.end;
  }
  if (DURATION_MS > last) keys.push(key(DURATION_MS, twoFeet(0), 0));
  return keys;
}

export const BHANGRA_KICKBACK_CLIP: InstructionClip = {
  id: 'bhangra-kickback',
  activityName: 'The Bhangra Kickback',
  durationMs: DURATION_MS,
  // Mid the first kick's hold at the top: the position that most needs teaching.
  stillAtMs: Math.round((BHANGRA_KICKS[0].top + BHANGRA_KICKS[0].lowerFrom) / 2),
  chapters: BHANGRA_CHAPTERS,
  scoredMovement:
    'src/games/bhangra-kickback/activity.ts _extension: (hip.x - knee.x) * aspect * '
    + 'facingSign / thighLen, the called leg\'s knee horizontally behind its hip in '
    + 'thigh-lengths, side-on, facing the left edge of the screen. EXTENSION_TARGET_K '
    + '0.35 (about 20.5 degrees of thigh behind vertical) must hold for KICK_CONFIRM_MS '
    + '60 ms, then the knee must come back within EXTENSION_LOWER_TOL_K 0.12 inside '
    + 'LOWER_WINDOW_MS 1600 of the descent starting; _leaning cancels a kick when the '
    + 'hips move forward over the standing knee by more than LEAN_ALLOWANCE_K 0.15. '
    + 'Cues alternate right then left (_legForIndex) at CADENCE_MS 2400/2000/1700. '
    + 'This clip holds the thigh 26.5 degrees behind vertical at the top (knee 90), '
    + 'about 0.44 thigh-lengths in the demo camera\'s view, never moves the hips '
    + 'forward, and lowers to under 0.05. The pose check reports each kick through '
    + 'these rules.',
  keys: buildKeys(),
};
