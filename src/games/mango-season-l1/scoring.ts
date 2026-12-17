// scoring.ts — Mango Season · Level 1 scoring (PURE — no DOM).
//
// Thin wrapper around the shared Ten Worlds spine
// (src/lib/scoring/ten-worlds-spine.ts). Each of the three mangoes is worth
// up to 40: the landing up to 20 (golden 20, settled late 12, not steady 6,
// a stumble on landing 2) and the squat up to 20 (clean 20, pushed on the
// thighs 6, not finished 2). Ceiling 120, no bonus.

import { computeTenWorldsScore, type TenWorldsScoreResult } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

// Provisional, uncalibrated. To be confirmed by the clinical owner against
// published jump-landing (time to stabilisation) and bodyweight squat norms.
export const MANGO_L1_BASE_CEILING = 120;

export function computeMangoSeasonL1Score(raw: RawGameData, age: number): TenWorldsScoreResult {
  return computeTenWorldsScore({ baseScore: raw.baseScore, bonusScore: raw.bonusScore, age });
}
