// scoring.ts — The Zanskar Ice Crossing scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — 4 ice crystals x 5 + 8 Frozen Crossing
 *  marches x 8 = 20 + 64 = 84, per the build prompt §5 scoring table. Both
 *  halves of this ceiling reconcile exactly against the 20-march base layer
 *  (20/5 = 4 crystals, no cap needed). */
export const BONUS_CEILING = 84;

export interface ZanskarIceCrossingScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeZanskarIceCrossingScore(rawData: RawGameData, age: number): ZanskarIceCrossingScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedCrystalWindows,
  });

  return { ...result, muscleMood };
}
