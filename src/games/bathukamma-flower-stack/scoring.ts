// scoring.ts — The Bathukamma Flower Stack scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling: 4 flower tiers x 5 + 11 Procession Rush
 *  rises x 8 = 20 + 88 = 108 (build prompt §5). Reconciles exactly against
 *  the 24-rise base layer (24/5 = 4 complete streaks) — no cap needed here. */
export const BONUS_CEILING = 108;

export interface BathukammaScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeBathukammaScore(rawData: RawGameData, age: number): BathukammaScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedTierWindows,
  });

  return { ...result, muscleMood };
}
