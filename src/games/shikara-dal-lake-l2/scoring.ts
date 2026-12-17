// scoring.ts — Shikara on Dal Lake · Level 2 scoring (PURE — no DOM).
//
// Thin wrapper around the shared Ten Worlds spine
// (src/lib/scoring/ten-worlds-spine.ts). Each of the eighteen called strokes
// is worth up to 8 before scaling: 4 for making the stroke, 2 for a steady
// trunk through it (1 swayed, 0 tipped), and 2 for both feet held off the
// floor from its call to the next; a missed stroke is 0. The strokes scale to
// the 120 ceiling. No bonus. Nothing rewards speed.

import { computeTenWorldsScore, type TenWorldsScoreResult } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

// Provisional, uncalibrated. To be confirmed by the clinical owner against
// published seated-balance-with-reaching norms.
export const SHIKARA_L2_BASE_CEILING = 120;

export function computeShikaraDalLakeL2Score(raw: RawGameData, age: number): TenWorldsScoreResult {
  return computeTenWorldsScore({ baseScore: raw.baseScore, bonusScore: raw.bonusScore, age });
}
