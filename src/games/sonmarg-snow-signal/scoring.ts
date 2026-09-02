// scoring.ts — The Sonmarg Snow Signal scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — the doc's stated 4×5 = 20 frost-thread
 *  ceiling + 7×10 = 70 Snowstorm Rush ceiling = 90. The frost threads
 *  themselves only practically reach 3 (15 pts) from 15 real sweeps — see
 *  build prompt §4.3 — but this constant stays at the doc's stated 90 since
 *  that is the number computeMuscleMood()'s rule 6 and the Appendix
 *  cross-check math depend on. */
export const BONUS_CEILING = 90;

export interface SonmargSnowSignalScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeSonmargSnowSignalScore(rawData: RawGameData, age: number): SonmargSnowSignalScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedFrostWindows,
  });

  return { ...result, muscleMood };
}
