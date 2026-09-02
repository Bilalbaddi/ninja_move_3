// scoring.ts — The Yakshagana Count scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — 4 beat counts × 5 = 20, plus 11
 *  performance-beat touches × 8 = 88. See build prompt §5. */
export const BONUS_CEILING = 108;

export interface YakshaganaCountScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeYakshaganaCountScore(rawData: RawGameData, age: number): YakshaganaCountScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedBeatCountWindows,
  });

  return { ...result, muscleMood };
}
