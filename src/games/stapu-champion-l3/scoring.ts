// scoring.ts — Stapu Champion · Level 3 scoring (PURE — no DOM).
//
// Thin wrapper around the shared Ten Worlds spine
// (src/lib/scoring/ten-worlds-spine.ts): 6 points per clean landing, ceiling
// 120, no bonus.

import { computeTenWorldsScore, type TenWorldsScoreResult } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

// Provisional, uncalibrated. To be confirmed by the clinical owner against published single-leg hop and landing norms.
export const STAPU_L3_POINTS_PER_LANDING = 6;
export const STAPU_L3_BASE_CEILING = 120;

/** The base score for a count of clean landings. */
export function stapuL3BaseScore(cleanLandings: number): number {
  return Math.min(STAPU_L3_BASE_CEILING, cleanLandings * STAPU_L3_POINTS_PER_LANDING);
}

export function computeStapuL3Score(raw: RawGameData, age: number): TenWorldsScoreResult {
  return computeTenWorldsScore({ baseScore: raw.baseScore, bonusScore: raw.bonusScore, age });
}
