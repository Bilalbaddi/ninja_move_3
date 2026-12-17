/**
 * The Bihu Boat Race (`bihu-boat-race`) — the prone reach-and-pull, as the
 * product owner specified it: lying face down, legs straight and relaxed,
 * both arms reaching straight forward just off the mat, then both elbows
 * driving back toward the hips, then the arms gliding forward again. A rowing
 * stroke mimed on the riverbank.
 *
 * ── THE BODY NEVER MOVES ──
 *
 * Every key carries the same `BODY` pose and the same `bodyPitch`/`rootDrop`,
 * so the pelvis, spine, chest, head, legs and feet are bit-for-bit still. Only
 * the clavicles, shoulders, elbows and wrists change.
 *
 *   bodyPitch 89   tipped face down about the feet. 89 rather than 90 because
 *                  this rig's trunk leans a little forward of its legs: at 89
 *                  the chest, thighs and shins all rest within 1.5 cm of each
 *                  other on the mat.
 *   hip 17, knee -17
 *                  Posed orientations are ABSOLUTE in the body's standing
 *                  frame, and this rig's rest legs lean back about 12 degrees
 *                  against its trunk. 17/-17 lines the legs up with the trunk,
 *                  knees straight, with the gentle downward slope a thick
 *                  thigh and a thin shin need to both touch the mat.
 *   ankle -52      Plantar-flexed: the tops of the feet rest, toes point back.
 *                  More plantar flexion lifts the toes on this rig, not lowers.
 *   neck 22, head 10
 *                  The rest head juts forward; this brings it back in line
 *                  with the spine, face down, forehead and nose about 2 cm
 *                  above the mat.
 *
 * ── THE ARMS: A SOLVED PATH, NOT TWO POSES ──
 *
 * Full reach and the end of the pull are 150 degrees of shoulder travel
 * apart. Interpolating those two angle sets directly swings the arm through
 * "pointing straight into the floor". So the stroke is a PATH: `ARM_PATH` is
 * eleven poses along it, each solved numerically on the real rig (a
 * throwaway dev solver, not kept; `__tests__/bihu-boat-race-physical-rules`
 * re-measures every one of these claims) so that at every one the palm is on a straight line in the mat plane
 * from its full-reach spot to its spot beside the shoulder, the hand, forearm
 * and elbow hover 3.5-5 cm off the mat, the palm faces the mat, the elbow
 * bends about its own hinge in the right sense, and the hand stays clear of
 * the head. The upper arm sweeps out and back in the mat plane, so mid-stroke
 * the elbows travel out to the side before tucking in at the waist: the arms
 * trace a Y that folds into a W.
 *
 * A row is [shoulder flex, abduct, twist, elbow flex, abduct, twist,
 * wrist flex offset, wrist abduct offset, clavicle twist]. The wrist pose is
 * the elbow's plus its offsets (hand in line with the forearm, fingers
 * forward); the clavicle twist is shoulder-blade retraction, 0 at full reach
 * and 6 degrees at the end of the pull. Both sides always share one row: the
 * solver mirrors abduction and twist, so the arms are mirror images.
 *
 * ── TIMING ──
 *
 * One stroke at the activity's first-phase pace, 2.6 s, from full reach:
 * pull 1.0 s, hold 0.3 s, reach 1.0 s, hold 0.3 s. Faster paces shrink every
 * phase by the same ratio. Keys along a pull or a reach are placed on a
 * smoothstep in time and joined linearly, so each phase eases in and out
 * with no stop between the path's samples.
 *
 * ── CHAPTERS ──
 *
 * The deck plays this clip one card at a time (`ClipChapter`). The chapters,
 * in card order: two strokes; the start pose held still; one stroke at half
 * speed; one stroke with a clear pause at the end of the pull; one stroke;
 * five strokes at a rising pace. Between chapters the body rests at full
 * reach, so every chapter starts from the start pose.
 */

import type { ClipChapter, InstructionClip, JointPose, Keyframe } from '../clip-types';
import type { JointId } from '../rig-map';

const BODY_PITCH = 89;
/**
 * Lifts the body so its lowest vertex (the chest) rests exactly on the mat.
 * Measured by the pose check, in units of standing height.
 */
export const BIHU_ROOT_DROP = -0.14115;

const BODY: Readonly<Partial<Record<JointId, JointPose>>> = Object.freeze({
  hipL: { flex: 17 }, hipR: { flex: 17 },
  kneeL: { flex: -17 }, kneeR: { flex: -17 },
  ankleL: { flex: -52 }, ankleR: { flex: -52 },
  neck: { flex: 22 },
  head: { flex: 10 },
});

/** Full reach (row 0) to the end of the pull (row 10), evenly along the palm's path. */
export const ARM_PATH: readonly (readonly number[])[] = Object.freeze([
  [179.74, -55.62, 72.36, 157.16, -51.65, 75.25, 7.37, 23.93, 0],
  [150.74, -54.18, 75.74, 176.39, -53.3, 74.22, 8.29, 22.88, 0.6],
  [135.74, -53.08, 77.98, 182.06, -54.61, 74.13, 9.21, 21.83, 1.2],
  [122.51, -52.95, 79.54, 184.44, -54.94, 73.81, 10.13, 20.78, 1.8],
  [109.6, -53.31, 80.74, 184.45, -54.65, 73.49, 11.05, 19.73, 2.4],
  [96.31, -54.01, 81.69, 182.17, -53.77, 73.26, 11.97, 18.68, 3],
  [82.11, -54.96, 82.43, 177.33, -52.19, 73.15, 12.9, 17.62, 3.6],
  [66.65, -56.11, 82.9, 169.53, -49.61, 73.1, 13.82, 16.57, 4.2],
  [50.01, -57.45, 83.01, 158.43, -45.86, 72.84, 14.74, 15.52, 4.8],
  [33.22, -59.1, 82.92, 144.33, -41.14, 71.66, 15.66, 14.47, 5.4],
  [18.25, -61.08, 82.99, 128.94, -34.53, 66.66, 16.58, 13.42, 6],
]);

/** Catmull-Rom through `ARM_PATH`, one column, at `u` in [0, 1]. */
function pathColumn(col: number, u: number): number {
  const n = ARM_PATH.length - 1;
  const x = Math.max(0, Math.min(1, u)) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const f = x - i;
  const p0 = ARM_PATH[Math.max(0, i - 1)][col];
  const p1 = ARM_PATH[i][col];
  const p2 = ARM_PATH[i + 1][col];
  const p3 = ARM_PATH[Math.min(n, i + 2)][col];
  return 0.5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f);
}

/** The whole body at stroke progress `u` (0 full reach, 1 end of pull). */
export function bihuPoseAt(u: number): Partial<Record<JointId, JointPose>> {
  const c = (col: number): number => pathColumn(col, u);
  const shoulder: JointPose = { flex: c(0), abduct: c(1), twist: c(2) };
  const elbow: JointPose = { flex: c(3), abduct: c(4), twist: c(5) };
  const wrist: JointPose = { flex: c(3) + c(6), abduct: c(4) + c(7), twist: c(5) };
  const clavicle: JointPose = { twist: c(8) };
  return {
    ...BODY,
    clavicleL: clavicle, clavicleR: clavicle,
    shoulderL: shoulder, shoulderR: shoulder,
    elbowL: elbow, elbowR: elbow,
    wristL: wrist, wristR: wrist,
  };
}

/** The stroke's phases at the 2.6 s pace, ms. Other paces scale all four. */
export const BIHU_STROKE = Object.freeze({
  PACE_MS: 2600,
  PULL_MS: 1000,
  HOLD_PULLED_MS: 300,
  REACH_MS: 1000,
  HOLD_REACHED_MS: 300,
});

/** One stroke in the clip, from full reach back to full reach. */
export interface BihuStroke {
  /** The card (chapter index) it belongs to. */
  readonly card: number;
  /** Clip time the pull starts, from full reach. */
  readonly start: number;
  /** The whole stroke's length, ms. */
  readonly pace: number;
  /** Clip time the elbows arrive at the hips: the stroke counts here. */
  readonly pulled: number;
  /** Clip time the reach starts back out. */
  readonly reachFrom: number;
  /** Clip time the fingertips arrive back at the oar handle. */
  readonly reached: number;
  /** Clip time the stroke ends (the next may start). */
  readonly end: number;
}

function stroke(card: number, start: number, pace: number, holdPulledMs?: number): BihuStroke {
  const k = pace / BIHU_STROKE.PACE_MS;
  const pulled = start + BIHU_STROKE.PULL_MS * k;
  const reachFrom = pulled + (holdPulledMs ?? BIHU_STROKE.HOLD_PULLED_MS * k);
  const reached = reachFrom + BIHU_STROKE.REACH_MS * k;
  const end = reached + BIHU_STROKE.HOLD_REACHED_MS * k;
  return { card, start, pace: end - start, pulled, reachFrom, reached, end };
}

/** Card 4's "clear pause at the end of the pull". */
const CLEAR_PAUSE_MS = 900;
/** Card 6's rising pace, stroke by stroke, ms. */
export const BIHU_RISING_PACES: readonly number[] = Object.freeze([2600, 2100, 2100, 1700, 1700]);

function strokesFrom(card: number, start: number, paces: readonly number[]): BihuStroke[] {
  const out: BihuStroke[] = [];
  let t = start;
  for (const p of paces) {
    const s = stroke(card, t, p);
    out.push(s);
    t = s.end;
  }
  return out;
}

/** Every stroke in the clip, in order. The prop layer calls the same beats. */
export const BIHU_STROKES: readonly BihuStroke[] = Object.freeze([
  ...strokesFrom(0, 0, [2600, 2600]),
  stroke(2, 10000, 2600),
  stroke(3, 13000, 2600, CLEAR_PAUSE_MS),
  stroke(4, 17000, 2600),
  ...strokesFrom(5, 20000, BIHU_RISING_PACES),
]);

/**
 * One chapter per card, in deck order. The real time a card needs is its
 * span divided by its rate; `instruction-deck.ts` gives each card a little
 * more than that.
 */
export const BIHU_CHAPTERS: readonly ClipChapter[] = Object.freeze([
  { fromMs: 0, toMs: 5500 },
  { fromMs: 6000, toMs: 9000 },
  { fromMs: 10000, toMs: 12600, rate: 0.5 },
  { fromMs: 13000, toMs: 16200 },
  { fromMs: 17000, toMs: 19600 },
  { fromMs: 20000, toMs: 31000 },
]);

const DURATION_MS = 31000;
/** Samples along each pull or reach. */
const STEPS = 16;

function key(t: number, u: number, ease?: Keyframe['ease']): Keyframe {
  return {
    t,
    joints: bihuPoseAt(u),
    bodyPitch: BODY_PITCH,
    rootDrop: BIHU_ROOT_DROP,
    ...(ease ? { ease } : {}),
  };
}

/** Smoothstep. */
function smooth(s: number): number {
  return s * s * (3 - 2 * s);
}

/** Keys that carry the arms from `u0` to `u1` over [t0, t1], eased in and out. */
function sweep(t0: number, t1: number, u0: number, u1: number): Keyframe[] {
  const out: Keyframe[] = [];
  for (let k = 1; k <= STEPS; k += 1) {
    const s = k / STEPS;
    out.push(key(t0 + (t1 - t0) * s, u0 + (u1 - u0) * smooth(s), 'linear'));
  }
  return out;
}

function buildKeys(): Keyframe[] {
  const keys: Keyframe[] = [key(0, 0)];
  let last = 0;
  for (const s of BIHU_STROKES) {
    if (s.start > last) keys.push(key(s.start, 0));
    keys.push(...sweep(s.start, s.pulled, 0, 1));
    keys.push(key(s.reachFrom, 1));
    keys.push(...sweep(s.reachFrom, s.reached, 1, 0));
    if (s.end > s.reached) keys.push(key(s.end, 0));
    last = s.end;
  }
  if (DURATION_MS > last) keys.push(key(DURATION_MS, 0));
  return keys;
}

export const BIHU_BOAT_RACE_CLIP: InstructionClip = {
  id: 'bihu-boat-race',
  activityName: 'The Bihu Boat Race',
  durationMs: DURATION_MS,
  // Just after the first pull lands: the W, the position that most needs teaching.
  stillAtMs: BIHU_STROKES[0].pulled + 150,
  chapters: BIHU_CHAPTERS,
  scoredMovement:
    'src/games/bihu-boat-race/activity.ts _classifyPosition: the average of both '
    + 'arms\' 2D shoulder-elbow-wrist angle, from a side-on camera low beside the '
    + 'mat. REACH_ANGLE_MIN 150 degrees counts as reach, PULL_ANGLE_MAX 100 as '
    + 'pull; a stroke counts when, after its cue, the arms reach and then pull. '
    + 'This clip holds the elbow near 176 degrees at full reach and closes it to '
    + 'about 47 at the end of the pull (3D). Whether a demo stroke would score '
    + 'clean in time is reported by the pose check: the engine\'s cue windows '
    + 'are far tighter than this teaching pace.',
  keys: buildKeys(),
};
