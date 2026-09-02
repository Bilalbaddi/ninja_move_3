// scoring.ts — The Potter's Wheel of Auroville scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — 4 clay coils (4×5=20) + 8 Firing
 *  Deadline kicks (8×8=64) = 84. Reconciles exactly against the 20-kick
 *  base layer — no per-leg or extra cap needed here. */
export const BONUS_CEILING = 84;

export interface PottersWheelScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computePottersWheelScore(rawData: RawGameData, age: number): PottersWheelScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedCoilWindows,
  });

  return { ...result, muscleMood };
}
