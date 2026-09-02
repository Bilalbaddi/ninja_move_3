// scoring.ts — The Slate Roofers of Naggar scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — 3 slate-chip streaks × 5 pts (15) +
 *  6 storm-window pushes × 10 pts (60) = 75. See build spec §5. */
export const BONUS_CEILING = 75;

export interface SlateRoofersScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeSlateRoofersScore(rawData: RawGameData, age: number): SlateRoofersScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedChipWindows,
  });

  return { ...result, muscleMood };
}
