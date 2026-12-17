/**
 * The Kabaddi Raiders of Haryana (`kabaddi-raiders-haryana`) — Reverse Crunch,
 * as the product owner specified it: lying on the back, legs lifted into a
 * tabletop and held there, knees drawn toward the chest while the hips curl
 * just off the mat, a short hold, then a slow lower back to tabletop. The feet
 * never come back down between reps.
 *
 * ── THE SHAPE, ONCE ──
 *
 *   SETUP (plays once, never looped): knees bent, feet flat on the mat, then
 *     both legs lift together into tabletop over 0.8 s.
 *   TABLETOP (the start of every rep): thighs vertical, knees at 90 degrees,
 *     shins level with the floor, feet in the air at knee height. Pelvis flat.
 *   TOP: the thighs tip toward the chest until the knees are over the lower
 *     chest, and at the same time the pelvis rolls (posterior tilt) so the
 *     hips come a few centimetres off the mat. The knee stays near 90 degrees,
 *     so the shins now point up and the feet are higher than the knees.
 *   LOWER: slower than the rise, pelvis back down, legs back to tabletop.
 *
 * ── THE PELVIS ROLL ──
 *
 * `pelvisRoll` on every key drives `pose-solver.ts`'s pelvis roll: the pelvis
 * and lumbar block rotate about `Bip01_Spine1` (the thoracolumbar junction —
 * on this biped the thighs hang off `Bip01_Spine`, so that is the lowest bone
 * that can stay pinned while the hips curl), and nothing from there up moves.
 * The upper body (chest, neck, head, shoulders, arms) is never posed beyond
 * the constant arm pose, so its drift is zero by construction and measured
 * as zero in the pose check.
 *
 * Because the pivot sits about 23 cm above the hip joints, an 18 degree roll
 * already lifts the hip centre about 7.4 cm, which is inside the 5-8 cm the
 * brief asks for. A 20-25 degree roll on this pivot would lift it 8-10 cm, so
 * the roll angle is smaller than the brief's "about 20-25" and the lift is
 * what was matched. (16 degrees, 6.6 cm, was tried first: on screen the skin
 * at the back of the glute follows the thigh and the near hand hides the
 * gap, so the curl read weakly. 18 reads clearly and keeps a margin.)
 *
 * ── HOW THE LEG ANGLES MAP ──
 *
 * `applyPose` gives a posed joint an absolute orientation in the body's own
 * standing frame, independent of its parent. So `hip.flex` is the thigh's
 * angle from hanging straight down, `knee.flex` is the SHIN's (positive
 * posterior), and neither follows the pelvis roll. This rig's rest thigh and
 * shin both lean back about 12.2 and 12.1 degrees, measured, so:
 *
 *   thigh angle above the feet-side horizontal = hip.flex - 12.2
 *   shin angle above the horizontal             = -knee.flex - 12.1
 *
 * which is where the odd-looking numbers below come from.
 *
 *   TABLETOP  hip.flex 102.2 -> thigh vertical (90); knee.flex -12.1 -> shin
 *             level; knee interior 90; pelvis roll 0.
 *   TOP       hip.flex 147.2 -> thigh 135 (45 above horizontal, toward the
 *             head); pelvis roll 18 -> hip flexion against the pelvis 117;
 *             knee.flex -61.1 -> shin 49 above horizontal, knee interior 94.
 *
 * The thigh stops at 135 rather than the brief's sketched ~150 because this
 * body's skin tears at the back of the glute past about 140 (spikes in the
 * jeans, seen on screen at 140 and 145, clean at 135). 135 still puts the
 * knees 29 cm headward of the hips, over the lower chest, and every number in
 * the pose check is inside its band.
 *   SETUP     hip.flex 45, knee.flex 31.54 -> feet flat, ankles at y = 0
 *             (solved by bisection for the previous version of this clip).
 *
 * `hip/knee abduct` (-13.5 / -3) bring the rig's hip-width stance in so the
 * knees and ankles touch; both legs always share one value.
 *
 * Every measured number is printed by
 * `__tests__/kabaddi-raiders-haryana-physical-rules.test.ts`.
 */

import type { InstructionClip, JointPose, Keyframe } from '../clip-types';
import type { JointId } from '../rig-map';

const BODY_PITCH = -90;
/** Solved so the lowest fixed upper-body joint (the elbow) sits on the mat. */
const ROOT_DROP = 0.04189;

/** Constant: arms straight along the sides, palms down. */
const ARMS: Partial<Record<JointId, JointPose>> = {
  shoulderL: { flex: -6, abduct: -44 },
  shoulderR: { flex: -6, abduct: -44 },
  elbowL: { flex: -18 },
  elbowR: { flex: -18 },
};

const HIP_ABDUCT = -13.5;
const KNEE_ABDUCT = -3;

interface LegPose {
  readonly hip: number;
  readonly knee: number;
  readonly roll: number;
}

const FEET_FLAT: LegPose = { hip: 45, knee: 31.54, roll: 0 };
const TABLETOP: LegPose = { hip: 102.2, knee: -12.1, roll: 0 };
const TOP: LegPose = { hip: 147.2, knee: -61.1, roll: 18 };

/**
 * The timeline, ms. Exported so the prop layer calls the same beats.
 *
 *   setup   0-400 feet flat, 400-1200 lift (0.8 s), 1200-1500 hold tabletop
 *   rep     rise 700, hold top 400, lower 1100 (the longest), tabletop 300
 *
 * Two reps loop from `LOOP_FROM_MS`, and the last key is tabletop, the same
 * as the loop start, so the seam is invisible.
 */
export const KABADDI_TIMELINE = Object.freeze({
  SETUP_LIFT_START: 400,
  SETUP_LIFT_END: 1200,
  LOOP_FROM_MS: 1500,
  REP_MS: 2500,
  RISE_MS: 700,
  HOLD_MS: 400,
  LOWER_MS: 1100,
  REP_COUNT: 2,
});

const T = KABADDI_TIMELINE;

/** Clip time each rep starts (tabletop, about to rise). */
export const KABADDI_REP_STARTS: readonly number[] = Object.freeze(
  Array.from({ length: T.REP_COUNT }, (_, i) => T.LOOP_FROM_MS + i * T.REP_MS),
);

function key(t: number, p: LegPose, ease?: Keyframe['ease']): Keyframe {
  return {
    t,
    joints: {
      ...ARMS,
      hipL: { flex: p.hip, abduct: HIP_ABDUCT },
      hipR: { flex: p.hip, abduct: HIP_ABDUCT },
      kneeL: { flex: p.knee, abduct: KNEE_ABDUCT },
      kneeR: { flex: p.knee, abduct: KNEE_ABDUCT },
    },
    bodyPitch: BODY_PITCH,
    rootDrop: ROOT_DROP,
    pelvisRoll: p.roll,
    ...(ease ? { ease } : {}),
  };
}

function rep(start: number): Keyframe[] {
  const top = start + T.RISE_MS;
  const lowerFrom = top + T.HOLD_MS;
  const down = lowerFrom + T.LOWER_MS;
  return [key(top, TOP), key(lowerFrom, TOP), key(down, TABLETOP), key(start + T.REP_MS, TABLETOP)];
}

export const KABADDI_RAIDERS_HARYANA_CLIP: InstructionClip = {
  id: 'kabaddi-raiders-haryana',
  activityName: 'The Kabaddi Raiders of Haryana',
  durationMs: T.LOOP_FROM_MS + T.REP_COUNT * T.REP_MS,
  loopFromMs: T.LOOP_FROM_MS,
  // Mid the first hold at the top — the position that most needs teaching.
  stillAtMs: T.LOOP_FROM_MS + T.RISE_MS + T.HOLD_MS / 2,
  scoredMovement:
    'src/games/kabaddi-raiders-haryana/activity.ts _riseFrac/_thighAngle: the '
    + 'hip-to-knee vector\'s angle above the calibrated floor line '
    + '(shoulder-to-hip, frozen at calibration), as a fraction of '
    + 'asin(TUCK_REACH_K=0.35) (~20.5 degrees) swept from the live resting '
    + 'angle; a clean tuck needs fraction >= 1 sustained for RISE_CONFIRM_MS '
    + '(60 ms) with the shoulders within shoulderLiftTol of rest, then a return '
    + 'to within asin(LOWER_TOL_K=0.115) of rest. This clip sweeps the thigh '
    + 'from 90 to 135 degrees above the floor line (45 degrees) with the '
    + 'shoulders fixed. Whether the engine counts it depends on where the rest '
    + 'angle was calibrated: calibration.ts asks for feet on the floor, not '
    + 'tabletop — see the pose-check test\'s rep-detection report.',
  keys: [
    key(0, FEET_FLAT),
    key(T.SETUP_LIFT_START, FEET_FLAT),
    key(T.SETUP_LIFT_END, TABLETOP),
    key(T.LOOP_FROM_MS, TABLETOP),
    ...KABADDI_REP_STARTS.flatMap(rep),
  ],
};
