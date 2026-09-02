// scoring.ts — The Living Root Bridge scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — the doc's stated 6 rain pearls x 5 = 30.
 *  The streak mechanic itself only practically reaches 4 pearls (20 pts) from
 *  24 clean steps — five-in-a-row, non-overlapping runs cap at 4 complete
 *  streaks with 4 steps left over — see build prompt §4.3. This constant
 *  stays at the doc's stated 30 since that is the number computeMuscleMood()'s
 *  rule 6 and the Appendix cross-check math depend on. There is no rush layer
 *  in this game (ground rule 3), so the bonus ceiling is the streak alone. */
export const BONUS_CEILING = 30;

export interface LivingRootBridgeScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeLivingRootBridgeScore(rawData: RawGameData, age: number): LivingRootBridgeScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedPearlWindows,
  });

  return { ...result, muscleMood };
}
