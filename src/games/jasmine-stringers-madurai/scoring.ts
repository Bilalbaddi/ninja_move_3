// scoring.ts — The Jasmine Stringers of Madurai scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — the doc's stated 5×5 = 25 jasmine-bud
 *  ceiling + 11×8 = 88 Thousand-Petal Rush ceiling = 113. The jasmine buds
 *  themselves only practically reach 4 (20 pts) from 20 fresh catches — see
 *  build prompt §4.4 — but this constant stays at the doc's stated 113 since
 *  that is the number computeMuscleMood()'s rule 6 and the Appendix
 *  cross-check math depend on. */
export const BONUS_CEILING = 113;

export interface JasmineStringersMaduraiScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeJasmineStringersMaduraiScore(rawData: RawGameData, age: number): JasmineStringersMaduraiScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedBudWindows,
  });

  return { ...result, muscleMood };
}
