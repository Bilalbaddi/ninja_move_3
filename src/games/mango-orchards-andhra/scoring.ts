// scoring.ts — The Mango Orchards of Andhra scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — 3 ripe mangoes (3×5=15) + 6 Monsoon Rush
 *  catches (6×10=60) = 75. Reconciles exactly against the 15-pick base
 *  layer (15/5 = 3 complete streaks) — no cap needed here, same shape as
 *  this game's siblings The Bihu Boat Race and The Baisakhi Harvest. */
export const BONUS_CEILING = 75;

export interface MangoOrchardsAndhraScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeMangoOrchardsScore(rawData: RawGameData, age: number): MangoOrchardsAndhraScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedMangoWindows,
  });

  return { ...result, muscleMood };
}
