/**
 * Mango Season · Level 3, Before the Rain (`mango-season-l3`): leap high,
 * squat low, as the activity plays it (`src/lib/mango-season/mango-round.ts`,
 * `LEVEL3_SCRIPT`; "Seven Camera-Ready Balance Activities", activity 3).
 *
 * The brief: "Clouds gather, so I clear the tree before the first drops. 8
 * mangoes." The movement, the mango height and the squat depth are Level 1's
 * exactly; only the number of mangoes rises, five to eight. The rain clouds
 * "set the mood, not the pace", so the beats are Level 1's, a breath between
 * each mango, never hurried. Her body plays Level 1's solved mango
 * (`clips/mango-season-l1.ts`) eight times:
 *
 *   camera check  stands tall, raises both arms once, lowers them
 *   story card    "The monsoon clouds are rolling in from the sea."
 *   x8            the mango glows a hand's length above her reach; a dip, a
 *                 jump from both feet, both hands at the mango; toes-then-heels
 *                 landing, knees soft, two seconds still (the mango turns
 *                 golden); hands at the chest, she squats until her hips reach
 *                 her standing knee height, the mango drops into the basket,
 *                 she stands tall; a breath
 *   ending        eight golden mangoes, the tree clear; the first drops fall
 *                 and Grandfather opens his umbrella
 *
 * The storm itself (the cloud bank rolling in one mango at a time, the
 * mangoes left on the tree, the wind, the rain and the umbrella) is the
 * room's and the props' (`mango-orchard-room.ts` variant `'before-rain'`,
 * `props/mango-season-l3-props.ts`).
 *
 * ── CHAPTERS (deck order, as Levels 1 and 2) ──
 *
 *   0 pluck   the first mango glows; the jump and the pluck (slow motion).
 *   1 land    the landing and the two-second hold; the mango turns golden.
 *   2 basket  the squat to the basket and standing tall.
 *   3 setup   the start: standing tall, raising both arms once.
 *   4 length  the fifth mango, whole: halfway, the clouds over the hills.
 *   5 reads   the eighth mango's landing, its squat, and the rain.
 */

import type { ClipChapter, InstructionClip } from '../clip-types';
import { MANGO_CALIBRATION, buildMangoKeys, mangoTimeline } from './mango-season-l1';

/** Level 3: eight mangoes. */
export const MANGO_L3_TIMELINE = mangoTimeline(8);
export const MANGO_L3_REPS = MANGO_L3_TIMELINE.reps;
const R1 = MANGO_L3_REPS[0];
const R5 = MANGO_L3_REPS[4];
const R8 = MANGO_L3_REPS[7];

/** One chapter per card, in deck order (see the header). */
export const MANGO_L3_CHAPTERS: readonly ClipChapter[] = Object.freeze([
  { fromMs: R1.glow - 200, toMs: R1.touch + 500, rate: 0.6 },
  { fromMs: R1.touch - 100, toMs: R1.golden + 700 },
  { fromMs: R1.golden + 800, toMs: R1.stood + 300 },
  { fromMs: 0, toMs: MANGO_CALIBRATION.downTo + 200 },
  { fromMs: R5.glow - 800, toMs: R5.stood + 300 },
  { fromMs: R8.touch - 100, toMs: MANGO_L3_TIMELINE.ending.to },
]);

export const MANGO_SEASON_L3_CLIP: InstructionClip = {
  id: 'mango-season-l3',
  activityName: 'Mango Season · Level 3',
  durationMs: MANGO_L3_TIMELINE.durationMs,
  // Mid the first squat: hips at knee level, the mango at her chest over the basket.
  stillAtMs: R1.downTo + 60,
  chapters: MANGO_L3_CHAPTERS,
  scoredMovement:
    'src/lib/mango-season/mango-round.ts LEVEL3_SCRIPT: eight mangoes, the same jump, mango height and squat depth '
    + 'as Level 1. mango-jump.ts: take-off is both ankles 0.06 LL above their resting height and the hips 0.035 LL '
    + 'up for 50 ms; landing is both ankles back within 0.045 LL, the two within 170 ms of each other; the pluck is '
    + 'both wrists 0.06 LL above the standing reach line. mango-landing.ts: settled when the hip mid-point moves '
    + 'sideways slower than 0.18 LL/s and stays within 0.045 LL for 400 ms, within 1.5 s of landing, then held '
    + 'within 0.08 LL for HOLD_MS 2000: steady, and the mango turns golden; no step. mango-squat.ts: depth is the '
    + 'hip mid-point\'s drop toward the standing knee height; the basket at 0.6; standing again below 0.22 for '
    + '300 ms; no wrist within 0.1 LL of the hip-knee line while rising. mango-storm.ts: the storm follows the '
    + 'harvest, never the clock. This clip plays Level 1\'s solved mango eight times: a jump from both feet rising '
    + '12 cm, both hands at the mango at the top, toes-then-heels landing on both feet together, a two-second still '
    + 'hold with soft knees, a squat with the mango at the chest to depth 1.00, standing tall, and a breath between '
    + 'mangoes.',
  keys: buildMangoKeys(MANGO_L3_TIMELINE),
};
