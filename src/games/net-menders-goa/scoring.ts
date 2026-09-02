// scoring.ts — The Net Menders of Goa scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling: 2 sea glass x 5 + 6 Evening Tide lifts x 10
 *  = 10 + 60 = 70 (build prompt §5). Reconciles exactly, no cap needed. */
export const BONUS_CEILING = 70;

export interface NetMendersScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeNetMendersScore(rawData: RawGameData, age: number): NetMendersScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedSeaGlassWindows,
  });

  return { ...result, muscleMood };
}
