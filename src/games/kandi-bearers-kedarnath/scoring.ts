// scoring.ts — The Kandi Bearers of Kedarnath scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling: 4 prayer flags x 5 + 10 Final Ascent resets
 *  x 9 = 20 + 90 = 110 (build prompt §5). Reconciles exactly, no cap needed. */
export const BONUS_CEILING = 110;

export interface KandiBearersScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeKandiBearersScore(rawData: RawGameData, age: number): KandiBearersScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedFlagWindows,
  });

  return { ...result, muscleMood };
}
