// scoring.ts — Tea Garden of Darjeeling · Level 1 scoring (PURE — no DOM).
//
// Thin wrapper around the shared Ten Worlds spine
// (src/lib/scoring/ten-worlds-spine.ts). Each of the ten plucks is worth up
// to 10 before scaling: 4 for plucking the leaves, 2 for the turn to the
// basket, 2 for steady hips over the feet (1 swayed, 0 wobbled) and 2 for
// feet that stayed still; leaves out of reach are 0. The plucks scale to the
// 120 ceiling. No bonus. Nothing rewards speed.

import { computeTenWorldsScore, type TenWorldsScoreResult } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

// Provisional, uncalibrated. To be confirmed by the clinical owner against
// published one-leg-stand and lateral-reach norms.
export const TEA_L1_BASE_CEILING = 120;

export function computeTeaGardenL1Score(raw: RawGameData, age: number): TenWorldsScoreResult {
  return computeTenWorldsScore({ baseScore: raw.baseScore, bonusScore: raw.bonusScore, age });
}
