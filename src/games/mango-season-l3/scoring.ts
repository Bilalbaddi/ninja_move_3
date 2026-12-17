// scoring.ts — Mango Season · Level 3 scoring (PURE — no DOM).
//
// Thin wrapper around the shared Ten Worlds spine
// (src/lib/scoring/ten-worlds-spine.ts). The eight mangoes share the same
// ceiling of 120 as Level 1's three and Level 2's five, so each is worth up to
// 15: the landing up to 7.5 (golden 7.5, settled late 4.5, not steady 2.25, a
// stumble on landing 0.75) and the squat up to 7.5 (clean 7.5, pushed on the
// thighs 2.25, not finished 0.75); each mango's total is rounded to 0.1.
// Scores stay comparable across the three levels. No bonus.

import { computeTenWorldsScore, type TenWorldsScoreResult } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

// Provisional, uncalibrated. To be confirmed by the clinical owner against
// published jump-landing (time to stabilisation) and bodyweight squat norms.
export const MANGO_L3_BASE_CEILING = 120;

export function computeMangoSeasonL3Score(raw: RawGameData, age: number): TenWorldsScoreResult {
  return computeTenWorldsScore({ baseScore: raw.baseScore, bonusScore: raw.bonusScore, age });
}
