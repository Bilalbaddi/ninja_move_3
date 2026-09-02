// scoring.ts — The Ras Lila of Manipur scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — 4 firefly-lamp points (4×5=20) + 10 Ras
 *  Lila Finale glides (10×9=90) = 110. This figure reconciles exactly
 *  against the 20-glide base layer — no cap needed (see build prompt §4.3). */
export const BONUS_CEILING = 110;

export interface RasLilaManipurScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeRasLilaScore(rawData: RawGameData, age: number): RasLilaManipurScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedLampWindows,
  });

  return { ...result, muscleMood };
}
