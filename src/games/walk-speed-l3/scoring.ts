// scoring.ts — Walk Speed · Level 3 scoring (PURE — no DOM).
//
// Code X p.101 (Build Spec B1 L3): how much = the fast gait speed of the
// faster fast walk (Isotropy target 2.0 m/s, provisional); how steady = the
// gait speed reserve, fast minus usual (provisional bands); 2D matrix,
// 70 / 30; conditioned by the Isotropy Age Standard's Timing factors
// (Charter Table 3.1), capped at 100. Feeds Timing at full weight (target
// grade B). The bands and the matrix live in `src/lib/walk-speed/walk-scoring.ts`.

import { scoreWalkL3, type WalkL3Score } from '@/lib/walk-speed/walk-scoring';
import type { RawGameData } from './types';

export const WALK_L3_SCORED = true;
/** The TVT component Level 3 feeds (Build Spec B1, Constitution p.12). */
export const WALK_L3_FEEDS: readonly string[] = Object.freeze(['Timing']);

export interface WalkL3Result extends WalkL3Score {
  /** What the score card shows: the conditioned score, 0–100. */
  displayScore: number;
}

/**
 * Level 3's score for a finished run at `age`. Only call it for a run that
 * read a fast walk and the usual walk (`baseScore > 0`).
 */
export function computeWalkL3Score(raw: RawGameData, age: number): WalkL3Result {
  const sc = scoreWalkL3(raw.fastSpeedMps ?? 0, raw.usualSpeedMps ?? 0, age);
  return { ...sc, displayScore: sc.conditioned };
}
