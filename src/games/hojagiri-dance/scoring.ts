// scoring.ts — The Hojagiri Dance scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling: 3 pitcher rings x 5 + 6 Pitcher Turn
 *  circles x 10 = 15 + 60 = 75 (build prompt §5). Reconciles exactly, no
 *  cap needed. */
export const BONUS_CEILING = 75;

export interface HojagiriDanceScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeHojagiriDanceScore(rawData: RawGameData, age: number): HojagiriDanceScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedRingWindows,
  });

  return { ...result, muscleMood };
}
