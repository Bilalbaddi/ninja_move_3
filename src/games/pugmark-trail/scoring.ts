// scoring.ts — The Pugmark Trail scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — one capped pugmark cast per side (2*5=10)
 *  plus the both-sides-clean bonus (20). See build prompt §5 — this is the
 *  one Ten Worlds game so far where the mechanic reaches its stated ceiling
 *  exactly, no shortfall. */
export const BONUS_CEILING = 30;

export interface PugmarkTrailScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computePugmarkTrailScore(rawData: RawGameData, age: number): PugmarkTrailScoreResult {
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
