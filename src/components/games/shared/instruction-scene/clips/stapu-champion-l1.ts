/**
 * Stapu Champion · Level 1, Lane Practice (`stapu-champion-l1`): one-leg toe
 * taps, as the product owner specified them. Standing tall and facing the
 * phone, feet hip-width apart, hands on hips, a chair back within reach; the
 * weight shifts over the right foot, the left foot lifts, and the left toes
 * tap two chalk boxes in turn, side then cross, coming back to rest at home
 * between taps. Five rounds, then the same on the left leg.
 *
 * Every pose comes from `stapu-shared.ts` (solved on the real rig): the
 * hands on the hips, the weight shift with both feet flat, the standing leg
 * planted as the pelvis lowers, and the free leg along its paths.
 *
 * ── THE TWO BOXES ──
 *
 *   SIDE   straight out on the free foot's side: the ankle half a leg length
 *          from the standing ankle in the phone's view (g 0.50), toes on the
 *          chalk, heel up. The standing knee bends to 157 degrees and the
 *          pelvis lowers 1.5 cm.
 *   CROSS  across the front of the standing leg (g −0.48): the foot travels
 *          forward first, then across in front of the standing foot and shin,
 *          then down, the toes landing 10 cm ahead of the standing toes. To
 *          get there with the free leg passing IN FRONT of the standing leg
 *          (4 cm clear) and the weight over the standing foot, the standing
 *          knee bends to 131 degrees and the pelvis lowers 7 cm.
 *
 * The brief asked for a standing knee of 140-170 degrees at the cross touch.
 * On this body that knee cannot reach the engine's box (0.5 LL across) with
 * the free leg in front and the balance kept: the closest is about 128-131,
 * measured. The product owner chose the deeper bend over moving the box.
 *
 * ── TIMING ──
 *
 * One tap: lit 300 (foot home), reach 560, toes in the box 150 still (about
 * 300 within a centimetre of the chalk), return 560, home 700. Getting on:
 * shift 600, lift 500, settle 400. Getting off: foot down 400, shift back 600.
 *
 * ── CHAPTERS ──
 *
 * One per card (`ClipChapter`): one round on the right leg; the start held
 * still, then onto the right leg and held; one side tap at half speed; one
 * cross tap; one round with the toes resting between taps; two rounds on the
 * right leg, the swap, and one round on the left. Every chapter starts in the
 * two-foot start pose.
 */

import type { ClipChapter, InstructionClip, Keyframe } from '../clip-types';
import {
  STAPU_TAP_MS,
  stapuRun,
  stapuRunKeys,
  stapuStartKey,
  type StapuRun,
  type StapuTap,
} from './stapu-shared';

/** The run (chapter) table: card, standing leg, start time, boxes. */
const RUNS_SPEC = [
  { card: 0, leg: 'R', start: 300, boxes: ['side', 'cross'] },
  { card: 1, leg: 'R', start: 9200, boxes: [], hold: 1500 },
  { card: 2, leg: 'R', start: 13900, boxes: ['side'] },
  { card: 3, leg: 'R', start: 19700, boxes: ['cross'] },
  { card: 4, leg: 'R', start: 25700, boxes: ['side', 'cross'] },
  { card: 5, leg: 'R', start: 34000, boxes: ['side', 'cross', 'side', 'cross'] },
  { card: 5, leg: 'L', start: 46300, boxes: ['side', 'cross'] },
] as const;

/** Every run in the clip, in order. */
export const STAPU_L1_RUNS: readonly StapuRun[] = Object.freeze(
  RUNS_SPEC.map((r) => stapuRun(r.card, r.leg, r.start, r.boxes, 'hold' in r ? r.hold : 0)),
);

/** Every tap in the clip, in order. The prop layer calls the same beats. */
export const STAPU_L1_TAPS: readonly StapuTap[] = Object.freeze(STAPU_L1_RUNS.flatMap((r) => r.taps));

const run = (i: number): StapuRun => STAPU_L1_RUNS[i];

/**
 * One chapter per card. A card's real time is its span divided by its rate;
 * `instruction-deck.ts` gives each card a little more than that.
 */
export const STAPU_L1_CHAPTERS: readonly ClipChapter[] = Object.freeze([
  { fromMs: 0, toMs: run(0).end + 300 },
  // The start held still, then onto the right leg, held: ends on one leg.
  { fromMs: run(1).start - 1200, toMs: run(1).settleFrom },
  { fromMs: run(2).start - 200, toMs: run(2).end + 200, rate: 0.5 },
  { fromMs: run(3).start - 300, toMs: run(3).end + 300 },
  { fromMs: run(4).start - 300, toMs: run(4).end + 300 },
  // Two rounds on the right, both feet down and a pause, one round on the left.
  { fromMs: run(5).start - 300, toMs: run(6).end + 300 },
]);

const DURATION_MS = run(6).end + 600;

function buildKeys(): Keyframe[] {
  const keys: Keyframe[] = [stapuStartKey(0)];
  for (const r of STAPU_L1_RUNS) {
    keys.push(stapuStartKey(r.start));
    keys.push(...stapuRunKeys(r));
  }
  keys.push(stapuStartKey(DURATION_MS));
  return keys;
}

const FIRST_SIDE = STAPU_L1_TAPS[0];

export const STAPU_CHAMPION_L1_CLIP: InstructionClip = {
  id: 'stapu-champion-l1',
  activityName: 'Stapu Champion · Level 1',
  durationMs: DURATION_MS,
  // Mid the first side touch: the toes in the box, heel up, on one leg.
  stillAtMs: Math.round((FIRST_SIDE.touch + FIRST_SIDE.leave) / 2),
  chapters: STAPU_L1_CHAPTERS,
  scoredMovement:
    'src/games/stapu-champion-l1/activity.ts processPlay: g = signedGap(free ankle x, planted standing '
    + 'ankle x, own side, aspect, LL), LL = hip-knee + knee-ankle averaged over both legs at calibration '
    + '(stapu-geometry.ts bodySizes). StapuTapMachine (stapu-taps.ts) with fixedDistancePolicy(L1_BOX_DISTANCE '
    + '0.5) and boxHalf L1_BOX_HALF_LL 0.14: a box lights when the foot is home (at floor level, g 0..0.35) '
    + 'RELIGHT_MS 500 after the last outcome; a touch is the foot at floor level (TAP_FLOOR_TOL toe 0.12 LL) '
    + 'past the near edge (g >= 0.36 side, <= -0.36 cross) for TOUCH_DWELL_MS 60; the tap is filed when the '
    + 'foot is home for HOME_SETTLE_MS 150, clean if that is within CLEAN_RETURN_MS 3000 of the touch and no '
    + 'slip. StapuSlipDetector (stapu-slips.ts) counts a slip for the foot at floor level in the box over '
    + 'FOOT_IN_BOX_MAX_MS 900, the hip mid-point HIP_SHIFT_LL 0.2 toward the tapping foot, the foot resting '
    + 'outside home and box, the standing ankle up HOP_LIFT_LL 0.08 or across STAND_MOVE_LL 0.1, or a wrist '
    + 'HANDS_OFF_SW 0.45 beyond its calibrated distance from its hip. Order: L1_SEQUENCE side, cross x5, '
    + 'right leg first (GAME.STANDING). This clip touches at g 0.50 (side) and -0.48 (cross) in a phone 3 m '
    + 'in front at hip height, toes in the box ' + `${STAPU_TAP_MS.TOUCH}` + ' ms still, the hip mid-point '
    + 'never toward the tapping foot, the standing foot planted, the wrists fixed on the hips. The pose '
    + 'check runs every tap through the real machine and detector.',
  keys: buildKeys(),
};
