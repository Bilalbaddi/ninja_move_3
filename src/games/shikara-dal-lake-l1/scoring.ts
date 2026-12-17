// scoring.ts — Shikara on Dal Lake · Level 1 scoring (PURE — no DOM).
//
// Thin wrapper around the shared Ten Worlds spine
// (src/lib/scoring/ten-worlds-spine.ts). Each of the eighteen called strokes
// is worth up to 6 before scaling: 4 for making the stroke, and 2 for a
// steady trunk through it (1 swayed, 0 tipped); a missed stroke is 0. The
// strokes scale to the 120 ceiling. No bonus. Nothing rewards speed.

import { computeTenWorldsScore, type TenWorldsScoreResult } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

// Provisional, uncalibrated. To be confirmed by the clinical owner against
// published seated-balance-with-reaching norms.
export const SHIKARA_L1_BASE_CEILING = 120;

export function computeShikaraDalLakeL1Score(raw: RawGameData, age: number): TenWorldsScoreResult {
  return computeTenWorldsScore({ baseScore: raw.baseScore, bonusScore: raw.bonusScore, age });
}
