// scoring.ts — Stapu Champion · Level 1 scoring (PURE — no DOM).
//
// Thin wrapper around the shared Ten Worlds spine
// (src/lib/scoring/ten-worlds-spine.ts): 6 points per clean tap, ceiling 120,
// no bonus.

import { computeTenWorldsScore, type TenWorldsScoreResult } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

// Provisional, uncalibrated. To be confirmed by the clinical owner against published Star Excursion Balance Test norms.
export const STAPU_POINTS_PER_CLEAN = 6;
export const STAPU_L1_BASE_CEILING = 120;

/** The base score for a count of clean taps. */
export function stapuL1BaseScore(cleanTaps: number): number {
  return Math.min(STAPU_L1_BASE_CEILING, cleanTaps * STAPU_POINTS_PER_CLEAN);
}

export function computeStapuL1Score(raw: RawGameData, age: number): TenWorldsScoreResult {
  return computeTenWorldsScore({ baseScore: raw.baseScore, bonusScore: raw.bonusScore, age });
}
