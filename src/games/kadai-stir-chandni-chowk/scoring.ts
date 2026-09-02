// scoring.ts — The Kadai Stir of Chandni Chowk scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — 4 sugar swirls (4×5=20) + 8 Jalebi Rush
 *  stirs (8×8=64) = 84. Same shape as The Baisakhi Harvest and The Mango
 *  Orchards of Andhra: this figure reconciles exactly against the 20-stir
 *  base layer — no per-arm or extra cap needed here. */
export const BONUS_CEILING = 84;

export interface KadaiStirScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeKadaiStirScore(rawData: RawGameData, age: number): KadaiStirScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedSwirlWindows,
  });

  return { ...result, muscleMood };
}
