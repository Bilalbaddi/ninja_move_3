// scoring.ts — Kathak Chakkar · Level 3 scoring (PURE — no DOM).
//
// Thin wrapper around the shared Ten Worlds spine
// (src/lib/scoring/ten-worlds-spine.ts): 20 points per steady finish, 8 for a
// stage turn finished without a stumble but not steady in time, 2 for one
// finished with a stumble. Six stage turns give at most 120. No bonus.

import { computeTenWorldsScore, type TenWorldsScoreResult } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

// Provisional, uncalibrated. To be confirmed by the clinical owner against published
// 360-degree turn norms (Berg Balance Scale item 11) and turn-and-settle data.
export { POINTS_STEADY, POINTS_FINISHED_CLEAN, POINTS_FINISHED_STUMBLED } from '@/lib/kathak/kathak-round';
export const KATHAK_L3_BASE_CEILING = 120;

export function computeKathakChakkarL3Score(raw: RawGameData, age: number): TenWorldsScoreResult {
  return computeTenWorldsScore({ baseScore: raw.baseScore, bonusScore: raw.bonusScore, age });
}
