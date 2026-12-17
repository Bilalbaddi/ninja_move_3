/**
 * Monsoon Lane · Level 1, First Showers (`monsoon-lane-l1`): home without a
 * splash, as the activity plays it (`src/lib/monsoon-lane/monsoon-round.ts`,
 * `LEVEL1_SCRIPT`; "Seven Camera-Ready Balance Activities", activity 4).
 *
 * The brief's Level 1: "Small puddles as the rain begins. Ankle-high bar." Six
 * crossings to the left and six to the right; a clean crossing keeps the
 * jalebi box dry. So, on the real rig (`clips/monsoon-lane-shared.ts`):
 *
 *   camera check  she stands tall in the middle of the lane facing the phone,
 *                 feet under her hips, arms relaxed
 *   story card    the first big rain of the Mumbai monsoon, a box of hot
 *                 jalebis, a lane filling with puddles
 *   move          "Step to the dry step on your right": the right foot, then
 *                 the left (the first crossing goes to her left)
 *   x12           the puddle appears beside her with a bar across it; weight
 *                 over the far foot, she lifts her near foot above the bar,
 *                 steps sideways over the water and sets it down past it,
 *                 then brings the other foot over the same way; both feet
 *                 down on the far step, she stands still for two seconds (the
 *                 ring at her feet fills), "Dry!"; the next puddle is on her
 *                 other side, the same crossing the other way
 *   ending        home: every street light on, the family at the door
 *
 * The lane, the puddle, the bar on its bricks, the path, the ring and the
 * street lights are the props' and the room's
 * (`props/monsoon-lane-l1-props.ts`, `monsoon-lane-room.ts`).
 *
 * ── CHAPTERS (deck order) ──
 *
 *   0 bar     the first puddle appears; the near (left) foot lifts over the
 *             bar and steps across (slow motion).
 *   1 follow  the other foot comes over too, both feet past the puddle.
 *   2 still   two seconds still, "Dry!", and the next puddle on her other side.
 *   3 setup   the start: the camera check, then the step to the dry step.
 *   4 length  the second crossing, whole, the other way (the right foot leads).
 *   5 reads   the last puddle, and home.
 */

import type { ClipChapter, InstructionClip } from '../clip-types';
import { buildMonsoonKeys, monsoonTimeline } from './monsoon-lane-shared';

/** Level 1: twelve crossings, six each way (`LEVEL1_SCRIPT.perSide`). */
export const MONSOON_L1_TIMELINE = monsoonTimeline(12);
export const MONSOON_L1_CROSSINGS = MONSOON_L1_TIMELINE.crossings;
const C1 = MONSOON_L1_CROSSINGS[0];
const C2 = MONSOON_L1_CROSSINGS[1];
const C12 = MONSOON_L1_CROSSINGS[11];

/** One chapter per card, in deck order (see the header). */
export const MONSOON_L1_CHAPTERS: readonly ClipChapter[] = Object.freeze([
  { fromMs: C1.call - 300, toMs: C1.leadDown + 400, rate: 0.6 },
  { fromMs: C1.leadDown + 300, toMs: C1.trailDown + 500, rate: 0.75 },
  { fromMs: C1.trailDown + 200, toMs: C2.call + 900 },
  { fromMs: 0, toMs: MONSOON_L1_TIMELINE.move.to + 300 },
  { fromMs: C2.ready - 200, toMs: C2.next - 300 },
  { fromMs: C12.call - 300, toMs: MONSOON_L1_TIMELINE.ending.to },
]);

export const MONSOON_LANE_L1_CLIP: InstructionClip = {
  id: 'monsoon-lane-l1',
  activityName: 'Monsoon Lane · Level 1',
  durationMs: MONSOON_L1_TIMELINE.durationMs,
  // The first crossing: the near foot high over the bar, above the water.
  stillAtMs: C1.leadUp + 520,
  chapters: MONSOON_L1_CHAPTERS,
  scoredMovement:
    'src/lib/monsoon-lane/monsoon-round.ts LEVEL1_SCRIPT: twelve crossings, six to each side, the bar 0.1 LL above '
    + 'the resting ankle (ankle-high). The round: move to the start step (hips past 0.22 LL, both ankles past 0.16 '
    + 'LL), stand still 600 ms (ready), then the puddle and the bar (cross). monsoon-cross.ts: a foot is up when its '
    + 'ankle is 0.05 LL above the other ankle; its swing clears the bar when its peak lift reaches 0.8 of the bar '
    + '(0.08 LL), else it clipped; a foot is across when it rests past 0.15 LL beyond the middle for 140 ms; a foot '
    + 'kept still within 0.08 LL of the middle for 260 ms is in the puddle. monsoon-settle.ts: quiet when the hip '
    + 'mid-point moves sideways slower than 0.18 LL/s within 0.045 LL for 400 ms, by 1.5 s of landing, then held '
    + 'within 0.08 LL for 2000 ms; no ankle lifting 0.08 LL or sliding 0.16 LL after 350 ms. This clip: from the '
    + 'middle, a step to the dry step on her right; then each crossing from one step (hips 0.41 LL out, inner ankle '
    + '0.33 LL) to the other: weight over the trailing foot, the leading foot (toward the crossing) lifted 0.28 LL '
    + 'so the whole foot passes over the bar the game draws, set down 0.50 LL past the middle, the trailing foot '
    + 'lifted the same way and set down 0.33 LL past it, then two seconds still with the hips quiet. Alternating, '
    + 'left first, twelve times, and home.',
  keys: buildMonsoonKeys(MONSOON_L1_TIMELINE),
};
