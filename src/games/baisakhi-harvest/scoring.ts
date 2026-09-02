// scoring.ts — The Baisakhi Harvest scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — 4 wheat sheaves (4×5=20) + 8 Golden
 *  Harvest Rush double-reps (8×8=64) = 84. Same shape as The Konark Wheel:
 *  this figure reconciles exactly against the 20-rep base layer — no
 *  per-side or extra cap needed. */
export const BONUS_CEILING = 84;

export interface BaisakhiHarvestScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeBaisakhiHarvestScore(rawData: RawGameData, age: number): BaisakhiHarvestScoreResult {
  const result = computeTenWorldsScore({
    baseScore: rawData.baseScore,
    bonusScore: rawData.bonusScore,
    age,
  });

  const muscleMood = computeMuscleMood({
    played: true,
    conditionedPct: result.conditionedPct,
    bonusScore: rawData.bonusScore,
    bonusCeiling: BONUS_CEILING,
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedSheafWindows,
  });

  return { ...result, muscleMood };
}
