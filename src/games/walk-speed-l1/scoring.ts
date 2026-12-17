// scoring.ts — Walk Speed · Level 1 scoring (PURE — no DOM).
//
// Level 1 is a practice level (Code X p.100–101; Build Spec B1 and A6):
// "Recorded, not scored, feed nothing." There is deliberately no score and no
// Muscle Age here, and no adapter in `five-score-card.ts`, so the flow goes
// straight from the walk to the report, which shows "Practice done." and the
// camera check.

/** Practice levels are recorded and not scored. */
export const WALK_L1_SCORED = false;

/** What a practice level contributes to the Timing component: nothing. */
export const WALK_L1_FEEDS: readonly string[] = Object.freeze([]);
