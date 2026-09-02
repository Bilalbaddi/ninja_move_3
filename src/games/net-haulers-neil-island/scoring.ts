// scoring.ts — The Net-Haulers of Neil Island scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — 4 shell beads x 5 + 8 Tide Turn heaves x 8
 *  = 20 + 64 = 84, per the build prompt §5 scoring table. Both halves of
 *  this ceiling reconcile exactly against the 20-pull base layer
 *  (20/5 = 4 beads, no cap needed) — see build prompt §4.3. */
export const BONUS_CEILING = 84;

export interface NetHaulersNeilIslandScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeNetHaulersScore(rawData: RawGameData, age: number): NetHaulersNeilIslandScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedBeadWindows,
  });

  return { ...result, muscleMood };
}
