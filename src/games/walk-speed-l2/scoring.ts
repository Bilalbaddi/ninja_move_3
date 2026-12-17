// scoring.ts — Walk Speed · Level 2 scoring (PURE — no DOM).
//
// Code X p.101 and Charter p.28 (Build Spec B1 L2): how much = the usual gait
// speed of the faster walk (published norms, Bohannon 2011); how steady =
// pauses in the timed 2 m (standard fault-count bands); 2D matrix, 70 / 30;
// conditioned by the published age factors for the player's sex, capped at
// 100. Feeds Timing at full weight (target grade A). The bands and the
// matrix live in `src/lib/walk-speed/walk-scoring.ts`, shared with Level 3.

import { normSexOf, scoreWalkL2, type WalkL2Score } from '@/lib/walk-speed/walk-scoring';
import type { RawGameData } from './types';

export const WALK_L2_SCORED = true;
/** The TVT component Level 2 feeds (Build Spec B1, Constitution p.12). */
export const WALK_L2_FEEDS: readonly string[] = Object.freeze(['Timing']);

export interface WalkL2Result extends WalkL2Score {
  /** What the score card shows: the conditioned score, 0–100. */
  displayScore: number;
}

/**
 * Level 2's score for a finished run at `age`. The sex is the one recorded in
 * the run (from the gender the player gave). Only call it for a run that read
 * a walk (`walkCompleted === 1`).
 */
export function computeWalkL2Score(raw: RawGameData, age: number): WalkL2Result {
  const sex = raw.sex === undefined ? normSexOf(null) : raw.sex;
  const sc = scoreWalkL2(raw.usualSpeedMps ?? 0, raw.stops ?? 0, age, sex);
  return { ...sc, displayScore: sc.conditioned };
}
