/**
 * Monsoon Lane · Level 3, High Tide (`monsoon-lane-l3`): home without a
 * splash, as the activity plays it (`src/lib/monsoon-lane/monsoon-round.ts`,
 * `LEVEL3_SCRIPT`; "Seven Camera-Ready Balance Activities", activity 4).
 *
 * The brief's Level 3: "A scooter passes and sends a wave, so I wait with my
 * foot in the air. Knee-high bar, with a 3-second hold on one leg before
 * stepping over." Six crossings to the left and six to the right, as at
 * Levels 1 and 2; the bar is Level 2's, knee-high; the one thing that changes
 * is the wait. So, on the real rig:
 *
 *   camera check  she stands tall in the middle of the lane facing the phone,
 *                 feet under her hips, arms relaxed
 *   story card    high tide: the sea is pushing up the lane, and every scooter
 *                 sends a wave rolling down it
 *   move          "Step to the dry step on your right": the right foot, then
 *                 the left
 *   x12           the manhole wells up beside her under the bamboo pole on its
 *                 blue drums, and a scooter passes at the end of the lane
 *                 ("Here comes a scooter. Lift your left knee and hold it up,
 *                 on one leg, until its wave has passed"): weight over the far
 *                 foot, she lifts her near knee up high, thigh level with her
 *                 hip, the foot above its own place, and HOLDS it there, on
 *                 one leg, while the wave rolls down the lane and under the
 *                 lifted foot (the ring round it fills in three beats over
 *                 three seconds); "The wave has passed. Now step over the
 *                 bar": she carries the foot, still high, sideways over the
 *                 pole and down past it, then brings the other knee up high
 *                 the same way; both feet down on the far stone, she stands
 *                 still for two seconds (the ring at her feet fills), "Dry!";
 *                 the next wave comes on her other side, the same wait and the
 *                 same step the other way
 *   ending        home: every street light on, the family on the raised
 *                 doorstep with the lantern lit
 *
 * The tide, the stepping stones, the manhole, the pole on its drums, the
 * wave, the wait ring, the path and the street lights are the props' and the
 * room's (`props/monsoon-lane-l3-props.ts`, `monsoon-lane-room.ts` variant
 * `'tide'`).
 *
 * ── THE WAIT, THEN THE KNEE-HIGH STEP (`L3_CROSS_ROWS`) ──
 *
 * Level 2's knee-high crossing (`MONSOON_L2_STEP`, solved on the same rig,
 * the same lane, the same bar) with the wait put into it, at the one moment
 * of that step where it belongs: when the near foot has risen straight up
 * beside the near drum, the thigh level with the hip and the ankle 0.40 m up,
 * and has not yet moved sideways toward the pole (Level 2's 1000 ms). There
 * the pose is held for WAIT_MS, on one leg, the hips over the standing foot,
 * and then the step goes on exactly as at Level 2: over the pole, down past
 * it, the other foot over too. Holding a pose that the step passes through
 * keeps every rule Level 2's rows were solved to (the whole foot clear of the
 * pole and the drums, the feet apart, the standing foot planted).
 *
 * From the start of the move, ms (`MONSOON_L3_STEP.beats`): the weight over
 * the standing foot 0..500, the near foot up 500..1000 (it leaves the ground,
 * 0.07 LL over the other ankle, at 620: the hold's clock starts; the wave
 * starts rolling 250 ms later), held up 1000..4100, the wave has passed at
 * 3650 (3 s after the foot left the ground, the round's `cross` stage), the
 * foot sets off over the pole at 4100, down past it at 5100, the other foot
 * up 5450..6950, standing tall on the far stone 7400.
 *
 * ── CHAPTERS (deck order) ──
 *
 *   0 wait    the first wave: the near knee up, held on one leg while the
 *             ring fills and the wave passes (in real time: three seconds).
 *   1 bar     "The wave has passed": over the pole, and the other foot too
 *             (slow motion).
 *   2 still   two seconds still, "Dry!", and the next wave on her other side.
 *   3 setup   the start: the camera check, then the step to the dry stone.
 *   4 length  the second crossing, wait and step, the other way (the right
 *             foot leads).
 *   5 reads   the last wave and crossing, and home.
 */

import type { ClipChapter, InstructionClip } from '../clip-types';
import { buildMonsoonKeys, monsoonTimeline, type MonsoonRow, type MonsoonStep } from './monsoon-lane-shared';
import { MONSOON_L2_BAR, MONSOON_L2_STEP } from './monsoon-lane-l2';
import { LEVEL3_SCRIPT } from '@/lib/monsoon-lane/monsoon-round';

/** Level 2's rows are every 50 ms; the knee is up and the foot above its own place at this row (1000 ms). */
const ROW_MS = 50;
const HELD_ROW = 20;
/** How long that pose is held: the three seconds of the wait, and the beat it takes to hear "step over". */
const WAIT_MS = 3100;

/** The bar is Level 2's: knee-high (`LEVEL3_SCRIPT.barLL` is `LEVEL2_SCRIPT.barLL`). */
export const MONSOON_L3_BAR = MONSOON_L2_BAR;

/**
 * Level 2's crossing toward her left with the wait held at HELD_ROW (see the
 * header). Toward her right is the same rows mirrored (`monsoon-lane-shared.ts`).
 */
const L2 = MONSOON_L2_STEP.rows;
const L3_CROSS_ROWS: readonly MonsoonRow[] = Object.freeze([
  ...L2.slice(0, HELD_ROW + 1),
  ...Array.from({ length: WAIT_MS / ROW_MS }, () => L2[HELD_ROW]),
  ...L2.slice(HELD_ROW + 1),
]);

const B2 = MONSOON_L2_STEP.beats;
const HELD_AT = HELD_ROW * ROW_MS;
const after = (ms: number): number => (ms > HELD_AT ? ms + WAIT_MS : ms);
/** The near foot leaves the ground, 0.07 LL over the other ankle (`monsoon-hold.ts` HOLD.UP_LL), here. */
const FOOT_UP_MS = 620;

/** Level 3's crossing: the wait on one leg, then Level 2's knee-high step. */
export const MONSOON_L3_STEP: MonsoonStep = Object.freeze({
  rows: L3_CROSS_ROWS,
  beats: Object.freeze({
    shift: B2.shift,
    lift: B2.lift,
    leadDown: after(B2.leadDown),
    trail: after(B2.trail),
    trailDown: after(B2.trailDown),
    stood: after(B2.stood),
    wait: Object.freeze({
      up: FOOT_UP_MS,
      // The hold is done three seconds after the foot left the ground, on the next camera frame.
      passed: FOOT_UP_MS + (LEVEL3_SCRIPT.holdMs ?? 3000) + 30,
      carry: HELD_AT + WAIT_MS,
    }),
  }),
});

/** Level 3: twelve crossings, six each way (`LEVEL3_SCRIPT.perSide`). */
export const MONSOON_L3_TIMELINE = monsoonTimeline(12, MONSOON_L3_STEP);
export const MONSOON_L3_CROSSINGS = MONSOON_L3_TIMELINE.crossings;
const C1 = MONSOON_L3_CROSSINGS[0];
const C2 = MONSOON_L3_CROSSINGS[1];
const C12 = MONSOON_L3_CROSSINGS[11];

/** One chapter per card, in deck order (see the header). */
export const MONSOON_L3_CHAPTERS: readonly ClipChapter[] = Object.freeze([
  { fromMs: C1.call - 300, toMs: (C1.passed as number) + 300 },
  { fromMs: (C1.passed as number) - 200, toMs: C1.trailDown + 500, rate: 0.75 },
  { fromMs: C1.trailDown + 200, toMs: C2.call + 900 },
  { fromMs: 0, toMs: MONSOON_L3_TIMELINE.move.to + 300 },
  { fromMs: C2.call - 200, toMs: C2.next - 300 },
  { fromMs: C12.call - 300, toMs: MONSOON_L3_TIMELINE.ending.to },
]);

export const MONSOON_LANE_L3_CLIP: InstructionClip = {
  id: 'monsoon-lane-l3',
  activityName: 'Monsoon Lane · Level 3',
  durationMs: MONSOON_L3_TIMELINE.durationMs,
  // The first wait: the near knee up, on one leg, the ring half full as the wave goes under the foot.
  stillAtMs: (C1.waitUp as number) + 1500,
  chapters: MONSOON_L3_CHAPTERS,
  scoredMovement:
    'src/lib/monsoon-lane/monsoon-round.ts LEVEL3_SCRIPT: twelve crossings, six to each side, the bar 0.34 LL above '
    + 'the resting ankle (knee-high, Level 2\'s), with a 3000 ms hold on one leg before each step over. The round: move '
    + 'to the start step, stand still 600 ms (ready), then the wait (wait): monsoon-hold.ts, a foot is up when its '
    + 'ankle is 0.07 LL above the other ankle; up 250 ms and the wait has begun (the wave rolls); held unbroken 3000 ms '
    + 'from leaving the ground and it is done; under 0.035 LL for 180 ms is a foot put down (a splash). The crossing '
    + 'tracker runs through the wait, so a step over before the wave has passed is that splash too. Then the bar '
    + '(cross): monsoon-cross.ts as at Level 2, except that a swing\'s peak counts only while the ankle is over the '
    + 'bar (peakHalf 0.215 LL), so a foot held high then dragged low still clips; then the settle (monsoon-settle.ts) '
    + 'as at Levels 1 and 2. This clip: from the middle, a step to the dry stone on her right; then each crossing '
    + 'from one stone (hips 0.41 LL out, inner ankle 0.33 LL) to the other: weight over the trailing foot, the leading '
    + 'knee raised until the thigh is level with the hip and the ankle 0.50 LL up, above its own place, held there '
    + '3.1 s on one leg while the wave passes, then carried over the bar the game draws and set down 0.50 LL past the '
    + 'middle, the trailing knee raised the same way and its foot set down 0.33 LL past it, then two seconds still '
    + 'with the hips quiet. Alternating, left first, twelve times, and home.',
  keys: buildMonsoonKeys(MONSOON_L3_TIMELINE),
};
