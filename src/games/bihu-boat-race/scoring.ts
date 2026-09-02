// scoring.ts — The Bihu Boat Race scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — 3 river reeds × 5pts + 6 Final Stretch strokes × 10pts. */
export const BONUS_CEILING = 75;

export interface BihuBoatRaceScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeBihuBoatRaceScore(rawData: RawGameData, age: number): BihuBoatRaceScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedReedWindows,
  });

  return { ...result, muscleMood };
}
