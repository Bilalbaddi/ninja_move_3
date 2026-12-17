// scoring.ts — Stapu Champion · Level 2 scoring (PURE — no DOM).
//
// Thin wrapper around the shared Ten Worlds spine
// (src/lib/scoring/ten-worlds-spine.ts): 6 points per reach step, ceiling 120,
// no bonus.

import { computeTenWorldsScore, type TenWorldsScoreResult } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

// Provisional, uncalibrated. To be confirmed by the clinical owner against published Star Excursion Balance Test norms.
export const STAPU_L2_POINTS_PER_STEP = 6;
export const STAPU_L2_BASE_CEILING = 120;

/** The base score for a count of reach steps. */
export function stapuL2BaseScore(reachSteps: number): number {
  return Math.min(STAPU_L2_BASE_CEILING, reachSteps * STAPU_L2_POINTS_PER_STEP);
}

export function computeStapuL2Score(raw: RawGameData, age: number): TenWorldsScoreResult {
  return computeTenWorldsScore({ baseScore: raw.baseScore, bonusScore: raw.bonusScore, age });
}
