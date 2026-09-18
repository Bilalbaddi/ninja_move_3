/**
 * raw-data.ts — the one type the ported score card imports from the
 * reference's raw-data module. Copied verbatim from
 * kriya-v3-main/src/types/raw-data.ts.
 */

/** The minimum evidence one activity needs before its numbers mean anything. */
export interface AssessmentFloor {
  /** Minimum seconds of usable, pose-locked activity. */
  minActiveSeconds: number;
  /** Minimum countable events — reps, taps, orbs, holds. */
  minEvents: number;
}
