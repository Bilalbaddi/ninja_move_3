/**
 * Mango Season · Level 2, The Heavy Bough (`mango-season-l2`): leap high,
 * squat low, as the activity plays it (`src/lib/mango-season/mango-round.ts`,
 * `LEVEL2_SCRIPT`; "Seven Camera-Ready Balance Activities", activity 3).
 *
 * The brief: "The best branch is loaded, and the monkeys have noticed. 5
 * mangoes." The movement, the mango height and the squat depth are Level 1's
 * exactly; only the number of mangoes rises, three to five. So her body plays
 * Level 1's solved mango (`clips/mango-season-l1.ts`) five times, a breath
 * between each:
 *
 *   camera check  stands tall, raises both arms once, lowers them
 *   story card    "The best branch is loaded, and the monkeys have noticed."
 *   x5            the mango glows a hand's length above her reach; a dip, a
 *                 jump from both feet, both hands at the mango; toes-then-heels
 *                 landing, knees soft, two seconds still (the mango turns
 *                 golden); hands at the chest, she squats until her hips reach
 *                 her standing knee height, the mango drops into the basket,
 *                 she stands tall; a breath
 *   ending        five golden mangoes, not one for the monkeys
 *
 * The heavy bough itself, the creeping monkey and the troop gathering on the
 * wall are the room's and the props' (`mango-orchard-room.ts` variant
 * `'heavy-bough'`, `props/mango-season-l2-props.ts`).
 *
 * ── CHAPTERS (deck order, as Level 1's) ──
 *
 *   0 pluck   the first mango glows; the jump and the pluck (slow motion).
 *   1 land    the landing and the two-second hold; the mango turns golden.
 *   2 basket  the squat to the basket and standing tall.
 *   3 setup   the start: standing tall, raising both arms once.
 *   4 length  the third mango, whole: the monkey a little closer.
 *   5 reads   the fifth mango's landing, its squat, and the ending.
 */

import type { ClipChapter, InstructionClip } from '../clip-types';
import { MANGO_CALIBRATION, buildMangoKeys, mangoTimeline } from './mango-season-l1';

/** Level 2: five mangoes. */
export const MANGO_L2_TIMELINE = mangoTimeline(5);
export const MANGO_L2_REPS = MANGO_L2_TIMELINE.reps;
const [R1, , R3, , R5] = MANGO_L2_REPS;

/** One chapter per card, in deck order (see the header). */
export const MANGO_L2_CHAPTERS: readonly ClipChapter[] = Object.freeze([
  { fromMs: R1.glow - 200, toMs: R1.touch + 500, rate: 0.6 },
  { fromMs: R1.touch - 100, toMs: R1.golden + 700 },
  { fromMs: R1.golden + 800, toMs: R1.stood + 300 },
  { fromMs: 0, toMs: MANGO_CALIBRATION.downTo + 200 },
  { fromMs: R3.glow - 800, toMs: R3.stood + 300 },
  { fromMs: R5.touch - 100, toMs: MANGO_L2_TIMELINE.ending.to },
]);

export const MANGO_SEASON_L2_CLIP: InstructionClip = {
  id: 'mango-season-l2',
  activityName: 'Mango Season · Level 2',
  durationMs: MANGO_L2_TIMELINE.durationMs,
  // Mid the first squat: hips at knee level, the mango at her chest over the basket.
  stillAtMs: R1.downTo + 60,
  chapters: MANGO_L2_CHAPTERS,
  scoredMovement:
    'src/lib/mango-season/mango-round.ts LEVEL2_SCRIPT: five mangoes, the same jump, mango height and squat depth '
    + 'as Level 1. mango-jump.ts: take-off is both ankles 0.06 LL above their resting height and the hips 0.035 LL '
    + 'up for 50 ms; landing is both ankles back within 0.045 LL, the two within 170 ms of each other; the pluck is '
    + 'both wrists 0.06 LL above the standing reach line. mango-landing.ts: settled when the hip mid-point moves '
    + 'sideways slower than 0.18 LL/s and stays within 0.045 LL for 400 ms, within 1.5 s of landing, then held '
    + 'within 0.08 LL for HOLD_MS 2000: steady, and the mango turns golden; no step. mango-squat.ts: depth is the '
    + 'hip mid-point\'s drop toward the standing knee height; the basket at 0.6; standing again below 0.22 for '
    + '300 ms; no wrist within 0.1 LL of the hip-knee line while rising. This clip plays Level 1\'s solved mango '
    + 'five times: a jump from both feet rising 12 cm, both hands at the mango at the top, toes-then-heels landing '
    + 'on both feet together, a two-second still hold with soft knees, a squat with the mango at the chest to '
    + 'depth 1.00, standing tall, and a breath between mangoes.',
  keys: buildMangoKeys(MANGO_L2_TIMELINE),
};
