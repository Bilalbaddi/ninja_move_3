// scoring.ts — The Living Root Bridge scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import { MAX_PEARLS, PTS_PEARL } from './activity';
import type { RawGameData } from './types';

/** This game's own bonus ceiling, derived from the engine's actual reachable
 *  pearl count rather than restated — the doc's build prompt originally
 *  claimed 6 rain pearls x 5 = 30, but the streak mechanic (five-in-a-row,
 *  non-overlapping runs across 24 clean steps) only ever reaches MAX_PEARLS
 *  (4) pearls, so 20 of those 30 points were structurally unreachable and
 *  silently capped computeMuscleMood()'s rule 6 gate below its intended
 *  threshold — see build fix §6. There is no rush layer in this game (ground
 *  rule 3), so the bonus ceiling is the streak alone. */
export const BONUS_CEILING = MAX_PEARLS * PTS_PEARL;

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
