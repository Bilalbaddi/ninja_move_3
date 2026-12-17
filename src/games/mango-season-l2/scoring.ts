// scoring.ts — Mango Season · Level 2 scoring (PURE — no DOM).
//
// Thin wrapper around the shared Ten Worlds spine
// (src/lib/scoring/ten-worlds-spine.ts). The five mangoes share the same
// ceiling of 120 as Level 1's three, so each is worth up to 24: the landing
// up to 12 (golden 12, settled late 7.2, not steady 3.6, a stumble on landing
// 1.2) and the squat up to 12 (clean 12, pushed on the thighs 3.6, not
// finished 1.2). Scores stay comparable across the three levels. No bonus.

import { computeTenWorldsScore, type TenWorldsScoreResult } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

// Provisional, uncalibrated. To be confirmed by the clinical owner against
// published jump-landing (time to stabilisation) and bodyweight squat norms.
export const MANGO_L2_BASE_CEILING = 120;

export function computeMangoSeasonL2Score(raw: RawGameData, age: number): TenWorldsScoreResult {
  return computeTenWorldsScore({ baseScore: raw.baseScore, bonusScore: raw.bonusScore, age });
}
