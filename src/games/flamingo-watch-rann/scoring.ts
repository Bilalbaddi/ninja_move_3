// scoring.ts — The Flamingo Watch of the Rann scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — 2 legs × 5pts clean-ladder feathers + 20pt both-clean bonus. */
export const BONUS_CEILING = 30;

export interface FlamingoWatchScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeFlamingoWatchScore(rawData: RawGameData, age: number): FlamingoWatchScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedCollectibleWindows,
  });

  return { ...result, muscleMood };
}
