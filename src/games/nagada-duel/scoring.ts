// scoring.ts — The Nagada Duel scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — 6 embers × 5pts + 14 storm cues × 6pts. */
export const BONUS_CEILING = 114;

export interface NagadaDuelScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeNagadaDuelScore(rawData: RawGameData, age: number): NagadaDuelScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedEmberWindows,
  });

  return { ...result, muscleMood };
}
