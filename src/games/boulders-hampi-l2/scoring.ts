// scoring.ts — Boulders of Hampi · Level 2 scoring (PURE — no DOM).
//
// Thin wrapper around the shared Ten Worlds spine
// (src/lib/scoring/ten-worlds-spine.ts), the same points as Level 1: each of
// the ten crossings is worth up to 12 (`crossingPoints` in hampi-round.ts):
// 4 for landing on the rock with the weight on one leg; 6 for how soon the
// body became still (within a second 6, two seconds 5, three and a half 3,
// later 1, never 0); 2 for a hold with no slide. The one change is the leap:
// a landing made from a clear step instead of a leap gives up 2 of its
// landing points. A crossing never landed is 0. Ten crossings make the 120
// ceiling. No bonus. Nothing rewards speed of movement: only how quickly the
// body is quiet once it has landed.

import { computeTenWorldsScore, type TenWorldsScoreResult } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

// Provisional, uncalibrated. To be confirmed by the clinical owner against
// published single-leg hop-and-hold (time to stabilisation) norms.
export const HAMPI_L2_BASE_CEILING = 120;

export function computeHampiL2Score(raw: RawGameData, age: number): TenWorldsScoreResult {
  return computeTenWorldsScore({ baseScore: raw.baseScore, bonusScore: raw.bonusScore, age });
}
