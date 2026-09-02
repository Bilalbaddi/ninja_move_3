// scoring.ts — The Mallakhamb Pole scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — 3 rope knots x 5 + 3 Exhibition holds x 15
 *  = 15 + 45 = 60, per the build prompt §5 scoring table. Both halves of this
 *  ceiling reconcile exactly against the 15-hold base layer (15/5 = 3 knots,
 *  no cap needed), unlike some sibling games whose bonus ceilings only
 *  practically reach a lower figure. */
export const BONUS_CEILING = 60;

export interface MallakhambPoleScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeMallakhambPoleScore(rawData: RawGameData, age: number): MallakhambPoleScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedKnotWindows,
  });

  return { ...result, muscleMood };
}
