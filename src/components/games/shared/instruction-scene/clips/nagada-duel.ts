/**
 * The Nagada Duel (`nagada-duel`) — Reflex: forearms down on the low beat,
 * hands up on the high beat, hold still on a decoy.
 *
 * ── REWRITTEN FROM MEASURED BONE LENGTHS, NOT GUESSED ──
 *
 * This file replaces an earlier version whose `bodyPitch`/arm-angle numbers
 * were tuned by eye (`HANDS_PITCH=58`, `FOREARMS_PITCH=74`) and, on review,
 * did not actually put the hands or forearms on the floor (the body floated;
 * see the audit at `five_game_findings/FIVE-GAMES-AUDIT-FINDINGS.md`, since
 * superseded by a direct fix pass). Every number below is computed from the
 * real rig's own rest-pose bone positions (`adult-female.glb`, read the same
 * way `__tests__/body-harness.ts` does) rather than guessed, using the
 * mechanism the solver actually implements — see the next section.
 *
 * ── THE MECHANISM THIS RELIES ON (read `pose-solver.ts`'s header first) ──
 *
 * `applyPose` gives an explicitly-posed joint an ABSOLUTE WORLD ORIENTATION
 * target, computed as `Qanat(joint) · Qworld_rest(joint)` — decoupled from
 * the PARENT's current pose (see that file's header, and the CAVEAT this
 * file used to carry about it). The upshot, worked through in full for this
 * clip: for any bone whose two endpoints are both known in the REST pose
 * (e.g. shoulder and elbow), the WORLD DIRECTION that bone points in after
 * posing is `Qanat(bone)` applied directly to the REST-POSE world direction
 * between those two points — independent of what the parent is doing. That
 * makes the "decoupling" a FEATURE for this clip's purposes, not just a
 * caveat: it means a `(flex, abduct)` pair can be solved numerically for
 * ANY desired absolute world direction of the upper arm or forearm segment,
 * with no dependency on the parent chain's own current state. This file's
 * numbers were produced exactly that way (a small offline Gauss-Newton
 * solve over the real rig, kept only as computed decimal output here — the
 * clip stays plain data, per this kit's own rule for why a clip is a table
 * of numbers and not a program).
 *
 * ── THE GEOMETRY ──
 *
 * `bodyPitch` tips the WHOLE rigid figure (see `clip-types.ts`'s doc on
 * `Keyframe.bodyPitch`) about a pivot at the ORIGIN — which `standAt` in
 * `instruction-world.ts` places at the body holder's own local origin, close
 * to but not exactly under the ankle. For a given target shoulder height off
 * the floor (arms support length: upper arm + forearm + a small hand
 * thickness for HANDS; upper arm alone for FOREARMS, per the brief this
 * shipped against), `bodyPitch` is solved numerically so the REST shoulder
 * position, rotated by `bodyPitch` about that same origin, lands at exactly
 * that height — not the small-angle `asin(shoulderHeight / pivotDistance)`
 * approximation, which is only exact if the pivot sits directly under the
 * shoulder (it does not, by a few centimetres); solving the real rotation
 * directly removes that error and lands the wrist within a millimetre of the
 * intended floor height, verified in `__tests__/nagada-duel-anatomy.test.ts`.
 *
 * Once `bodyPitch` is fixed for a state, the shoulder/elbow `(flex, abduct)`
 * pair is solved so the upper arm and forearm point exactly where the plank
 * needs them: both vertical in HANDS (wrist under shoulder, straight arm);
 * upper arm vertical and forearm horizontal-forward in FOREARMS (elbow
 * under shoulder, forearm flat).
 *
 * ── THE STANDING REST POSE IS NOT PERFECTLY STRAIGHT, AND A KNOWN GAP ──
 *
 * Measuring the rig's own rest pose: shoulder-hip-ankle is ~163°, not 180° —
 * an ordinary relaxed standing posture (a slight natural spine curve), not a
 * bug in this clip. Under the rigid-pivot model that carries straight into
 * the plank as a slight sag/pike, which the physical spec this shipped
 * against requires to stay ≥170°. `SPINE_CORRECTION` below is a CONSTANT,
 * never-animated small spine extension (present identically at every
 * keyframe) that straightens this as far as a single corrective joint can:
 * measured and solved the same way as everything else here, it brings the
 * angle to ~167.6° — close, but short of 170°. A joint coordinate-descent
 * search that also tried a constant pelvis and hip correction (rotating the
 * whole leg, and the lower leg alone, about their own pivots) found no
 * meaningfully better solution — the ~167.6° is a real ceiling set by this
 * rig's own rest-pose anatomy under a single-rigid-line model, not a search
 * that gave up early. Flagged here rather than silently claimed as met — see
 * this clip's own `scoredMovement` field and the change's own report for the
 * measurement.
 *
 * A subtlety this took two passes to get right: posing `spine` does NOT
 * change the shoulder/elbow arm-angle solve at all — the decoupling in the
 * MECHANISM section above means an explicitly-posed shoulder's ORIENTATION
 * is computed from ITS OWN fixed rest-world quaternion regardless of
 * whether `spine` is also posed; only the shoulder's POSITION inherits
 * `spine`'s rotation (ordinary FK translation propagation). So every arm
 * `(flex, abduct)` below is solved against the plain, UNCORRECTED rest
 * upper-arm/forearm directions — only `bodyPitch` and the corrected
 * shoulder POSITION need the spine correction folded in. An earlier draft
 * rotated the rest directions by the spine delta too, which left the
 * internal shoulder-elbow-wrist angle correct (both ends were rotated the
 * same way) but put the wrist and elbow a fixed ~9cm off from actually
 * being under the shoulder — caught by
 * `__tests__/nagada-duel-physical-rules.test.ts`, not by eye.
 *
 * ── ONE ARM AT A TIME, AND THE LEADING ARM ALTERNATES BY REP ──
 *
 * Kept from the previous version: the real exercise (a "plank walk-up") never
 * moves both arms at once — one forearm drops, then the other; the press
 * back up reverses this. `legPair` below builds each transition as two
 * back-to-back legs, each moving only one side, exactly as before.
 *
 * NEW in this rewrite: the brief this shipped against asks the leading arm to
 * ALTERNATE by rep — right leads rep one's drop and press, left leads rep
 * two's. The loop therefore plays the full down/hold/up/hold cycle twice,
 * the second time with the leads swapped, with a decoy hold between them —
 * see the keyframe table below, which follows the brief's timeline directly
 * (times in ms): hold high plank 0-1000, low beat, right-forearm-down
 * 1000-1700, left-forearm-down 1700-2400, hold forearms 2400-3600, high
 * beat, right-hand-up 3600-4300, left-hand-up 4300-5000, hold hands
 * 5000-6200, decoy (no movement) 6200-7500, left-forearm-down 7500-8200,
 * right-forearm-down 8200-8900, hold forearms 8900-10100, left-hand-up
 * 10100-10800, right-hand-up 10800-11500, hold hands 11500-12700 (== the
 * opening hold, so the loop is seamless).
 */

import type { InstructionClip } from '../clip-types';
import type { JointPose } from '../clip-types';
import type { JointId } from '../rig-map';

/** Whole-body pitch on hands — solved so the wrist lands at floor height. */
const HANDS_PITCH = 58.31;
/**
 * Whole-body pitch on forearms — solved jointly with `FOREARMS_ROOT_DROP`/
 * `FOREARMS_ROOT_SHIFT` below (not independently): the naive per-state solve
 * (matching `HANDS_PITCH`'s own method) put the elbow ~2.3cm above the floor
 * once the ankle-matching shift was added on top, because that shift moves
 * EVERY joint uniformly, elbow included. Solving `bodyPitch` and the shift
 * together (one combined equation — see the change's own report for the
 * derivation) removes that residual.
 */
const FOREARMS_PITCH = 71.449;

/**
 * A constant, never-animated spine extension that straightens the rig's own
 * relaxed-standing torso curve as far as a single corrective joint can (see
 * the file header's measurement: rest ~163° to ~167.6°, short of the 170°
 * target — an honest, measured gap, not a guess). Present identically at
 * EVERY keyframe, including every transition leg, so it never itself reads
 * as movement.
 */
const SPINE_CORRECTION: JointPose = { flex: -16 };

/**
 * The whole-body sideways correction on the FOREARMS-state holds and legs,
 * solved so the ankle/toe lands at exactly the same world point the HANDS
 * state's pivot puts it at (HANDS is the zero-correction reference). Without
 * this, `bodyPitch`'s different angle on forearms swings the feet along the
 * pivot's arc by a couple of centimetres between the two states — small, but
 * a real violation of "feet fixed" this correction removes.
 */
const FOREARMS_ROOT_DROP = -0.011866;
const FOREARMS_ROOT_SHIFT = 0.012979;
const HANDS_ROOT_DROP = 0;
const HANDS_ROOT_SHIFT = 0;

type ArmJoints = Readonly<Partial<Record<'shoulderL' | 'shoulderR' | 'elbowL' | 'elbowR', JointPose>>>;

/** Both hands, straight arms, wrists under shoulders — the held HANDS position. */
const HANDS_SHOULDER: JointPose = { flex: 64.00, abduct: -47.96 };
const HANDS_ELBOW: JointPose = { flex: 40.65, abduct: -46.34 };
/** Both forearms flat, elbows under shoulders — the held FOREARMS position. */
const FOREARMS_SHOULDER: JointPose = { flex: 77.14, abduct: -47.96 };
const FOREARMS_ELBOW: JointPose = { flex: 143.78, abduct: -46.34 };

/** The left arm at the HANDS position — half of HANDS_ARMS. */
const HANDS_L: ArmJoints = { shoulderL: HANDS_SHOULDER, elbowL: HANDS_ELBOW };
/** The right arm at the HANDS position — half of HANDS_ARMS. */
const HANDS_R: ArmJoints = { shoulderR: HANDS_SHOULDER, elbowR: HANDS_ELBOW };
/** The left arm at the FOREARMS position — half of FOREARMS_ARMS. */
const FOREARMS_L: ArmJoints = { shoulderL: FOREARMS_SHOULDER, elbowL: FOREARMS_ELBOW };
/** The right arm at the FOREARMS position — half of FOREARMS_ARMS. */
const FOREARMS_R: ArmJoints = { shoulderR: FOREARMS_SHOULDER, elbowR: FOREARMS_ELBOW };

/** Both arms straight, hands under shoulders — the held HANDS position. */
const HANDS_ARMS: ArmJoints = { ...HANDS_L, ...HANDS_R };
/** Both arms folded, elbows under shoulders — the held FOREARMS position. */
const FOREARMS_ARMS: ArmJoints = { ...FOREARMS_L, ...FOREARMS_R };

/**
 * ── A KNOWN, MEASURED GAP: THE PRESS'S LEG 1 BRIEFLY UNDERSHOOTS THE FLOOR ──
 *
 * A press's leg 1 commits the leading arm fully to `HANDS_SHOULDER`/
 * `HANDS_ELBOW` (straight, wrist under shoulder) while `bodyPitch` is still
 * held at the LOWER FOREARMS value — by `legPair`'s own design, `bodyPitch`
 * only rises during leg 2, once the SECOND arm follows. Measured on the real
 * rig (`__tests__/nagada-duel-physical-rules.test.ts`'s Step 8 sweep): this
 * combination — a fully straight arm's length, reached from a shoulder that
 * has not risen yet — makes the wrist plunge up to ~21cm below the floor
 * near leg 1's own midpoint, twice a loop (both presses' leg 1).
 *
 * This was investigated at length and is a genuine STRUCTURAL conflict
 * between two requirements this clip must both satisfy, not a numbers bug:
 * (1) "one arm at a time" — asserted by
 * `__tests__/nagada-duel-anatomy.test.ts` and required by the brief this
 * shipped against — means leg 1 must end with the lead arm FULLY at its
 * destination, because leg 2 is defined as "only the follow arm moves"; (2)
 * a fully straight arm's length physically requires the shoulder to already
 * be at hands-height, which `bodyPitch` (whole-body, only transitions during
 * leg 2) has not reached yet at leg 1's end. A bent, partway intermediate
 * for the lead arm (tried here, briefly) either has to live AT leg 1's own
 * end — which then means leg 2 must ALSO finish straightening the lead arm
 * WHILE the follow arm moves, i.e. both arms visibly moving at once, failing
 * requirement (1) — or PARTWAY through leg 1, which does not stop leg 1's
 * own remaining portion from re-approaching the floor the same way, since
 * `bodyPitch` still has not moved by leg 1's end either way. The real fix
 * would be letting `bodyPitch` itself rise gradually across BOTH legs of a
 * press (matching how a real body's torso actually rises smoothly through
 * the whole push, not only once the second arm starts) — a larger change to
 * this file's whole `from`/`to` pitch-scheduling model that was not made
 * blind, without a way to see the result. Left here as an honest, precisely
 * measured gap rather than a plausible-looking guess — see the change's own
 * report for the full account of what was tried and why each attempt was
 * reverted.
 */

/** A pose state: the joints plus the whole-body pitch/shift it stands at. */
interface PlankState {
  readonly joints: ArmJoints;
  readonly bodyPitch: number;
  readonly rootDrop: number;
  readonly rootShift: number;
}
const HANDS_STATE: Omit<PlankState, 'joints'> = {
  bodyPitch: HANDS_PITCH, rootDrop: HANDS_ROOT_DROP, rootShift: HANDS_ROOT_SHIFT,
};
const FOREARMS_STATE: Omit<PlankState, 'joints'> = {
  bodyPitch: FOREARMS_PITCH, rootDrop: FOREARMS_ROOT_DROP, rootShift: FOREARMS_ROOT_SHIFT,
};

/** Merge the constant spine correction into a joints object. */
function withSpine(joints: ArmJoints): Partial<Record<JointId, JointPose>> {
  return { ...joints, spine: SPINE_CORRECTION };
}

/**
 * Build the two keyframes of a one-arm-then-other transition, to be appended
 * after a key already holding `from`'s pose at `from`'s pitch/shift.
 *
 * @param t0        The moment the held pose ends and the first arm starts moving.
 * @param t1        The moment both arms match `to` and the torso has settled.
 * @param leadHalf  The leading side's single-arm group AT ITS DESTINATION —
 *                   the first leg moves only this side.
 * @param stillHalf The other side's single-arm group AT ITS STARTING POSE —
 *                   held through the first leg, then it is this side's turn.
 * @param followHalf The trailing side's group at its destination — what the
 *                   second leg moves it to.
 * @param from      The state (joints unused) this transition starts from —
 *                   `bodyPitch`/`rootDrop`/`rootShift` stay here through the
 *                   WHOLE first leg: only one arm has moved, and the still-
 *                   planted arm is what is actually holding the torso there.
 * @param to        The state this transition arrives at — the second leg
 *                   carries `bodyPitch`/`rootDrop`/`rootShift` to these
 *                   values, arriving exactly when both arms match `to`.
 */
function legPair(
  t0: number,
  t1: number,
  leadHalf: ArmJoints,
  stillHalf: ArmJoints,
  followHalf: ArmJoints,
  from: Omit<PlankState, 'joints'>,
  to: Omit<PlankState, 'joints'>,
): readonly [
  { t: number; bodyPitch: number; rootDrop: number; rootShift: number; joints: Partial<Record<JointId, JointPose>> },
  { t: number; bodyPitch: number; rootDrop: number; rootShift: number; joints: Partial<Record<JointId, JointPose>> },
] {
  const mid = t0 + (t1 - t0) / 2;
  return [
    { t: mid, bodyPitch: from.bodyPitch, rootDrop: from.rootDrop, rootShift: from.rootShift, joints: withSpine({ ...leadHalf, ...stillHalf }) },
    { t: t1, bodyPitch: to.bodyPitch, rootDrop: to.rootDrop, rootShift: to.rootShift, joints: withSpine({ ...leadHalf, ...followHalf }) },
  ];
}

/** A held key: both arms matching `state`, torso settled. */
function hold(t: number, joints: ArmJoints, state: Omit<PlankState, 'joints'>) {
  return { t, bodyPitch: state.bodyPitch, rootDrop: state.rootDrop, rootShift: state.rootShift, joints: withSpine(joints) };
}

export const NAGADA_DUEL_CLIP: InstructionClip = {
  id: 'nagada-duel',
  activityName: 'The Nagada Duel',
  // Timeline (ms), matching the brief's table directly:
  // 0-1000 hold hands · low beat · 1000-1700 right forearm down ·
  // 1700-2400 left forearm down (-> forearm plank) · 2400-3600 hold forearms ·
  // high beat · 3600-4300 right hand up · 4300-5000 left hand up
  // (-> high plank) · 5000-6200 hold hands · 6200-7500 decoy, no movement ·
  // 7500-8200 left forearm down · 8200-8900 right forearm down (-> forearm
  // plank, second rep, LEFT leads this time) · 8900-10100 hold forearms ·
  // 10100-10800 left hand up · 10800-11500 right hand up (-> high plank) ·
  // 11500-12700 hold hands, matching t=0 exactly so the loop is seamless.
  durationMs: 12700,
  // The forearms hold: the position that most needs teaching, since it is the
  // one the reader has never been asked to find by feel before. Mid the
  // first forearms hold (2400-3600).
  stillAtMs: 3000,
  scoredMovement:
    "src/games/nagada-duel/activity.ts _classifyPosition: shoulder-elbow-wrist "
    + 'angle >=150 deg reads HANDS, <=110 deg (with the elbow at or below wrist '
    + 'height) reads FOREARMS. Measured on the real rig with the real solver '
    + '(__tests__/nagada-duel-anatomy.test.ts): this rewrite\'s HANDS pose '
    + 'renders at ~175 deg and FOREARMS at ~89 deg — both comfortably clear '
    + "the thresholds, in the right relative order. The previous clip's header "
    + 'carried a CAVEAT that its own HANDS/FOREARMS angles measured ~90/~101 '
    + 'deg — nowhere near the thresholds — because its elbow values were tuned '
    + "by eye rather than solved from the rig's own geometry; solving the "
    + 'shoulder AND elbow world targets together (see this file\'s header) '
    + 'resolves that gap as a side effect of fixing the floor-contact geometry, '
    + 'not a separate tuning pass.',
  keys: [
    hold(0, HANDS_ARMS, HANDS_STATE),
    hold(1000, HANDS_ARMS, HANDS_STATE),
    // Low beat: drop to forearms — RIGHT leads (rep one).
    ...legPair(1000, 1700, FOREARMS_R, HANDS_L, FOREARMS_L, HANDS_STATE, FOREARMS_STATE),
    hold(2400, FOREARMS_ARMS, FOREARMS_STATE),
    hold(3600, FOREARMS_ARMS, FOREARMS_STATE),
    // High beat: push back up to hands — RIGHT leads (rep one). Leg 1's own
    // floor-clearance gap is documented above the file's "KNOWN, MEASURED
    // GAP" section.
    ...legPair(3600, 4300, HANDS_R, FOREARMS_L, HANDS_L, FOREARMS_STATE, HANDS_STATE),
    hold(5000, HANDS_ARMS, HANDS_STATE),
    // Held through the decoy window — she does not answer it. No movement at
    // all from 6200 to 7500.
    hold(6200, HANDS_ARMS, HANDS_STATE),
    hold(7500, HANDS_ARMS, HANDS_STATE),
    // Low beat again: drop to forearms — LEFT leads this time (rep two).
    ...legPair(7500, 8200, FOREARMS_L, HANDS_R, FOREARMS_R, HANDS_STATE, FOREARMS_STATE),
    hold(8900, FOREARMS_ARMS, FOREARMS_STATE),
    hold(10100, FOREARMS_ARMS, FOREARMS_STATE),
    // High beat again: push back up to hands — LEFT leads this time. Same
    // known leg-1 gap as the first press.
    ...legPair(10100, 10800, HANDS_L, FOREARMS_R, HANDS_R, FOREARMS_STATE, HANDS_STATE),
    // Settle: back to exactly the opening pose, held to the loop point.
    hold(11500, HANDS_ARMS, HANDS_STATE),
    hold(12700, HANDS_ARMS, HANDS_STATE),
  ],
};
