// scoring.ts — The Yak Trail of Sikkim scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling: 4 trail bells x 5 + 11 Weather Window
 *  circles x 8 = 20 + 88 = 108 (build prompt §5). Reconciles exactly, no
 *  cap needed. */
export const BONUS_CEILING = 108;

export interface YakTrailSikkimScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeYakTrailScore(rawData: RawGameData, age: number): YakTrailSikkimScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedBellWindows,
  });

  return { ...result, muscleMood };
}
