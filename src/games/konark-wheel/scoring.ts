// scoring.ts — The Konark Wheel scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — 4 ghungroo bells (4×5=20) + 8 Utsav
 *  double-switches (8×8=64) = 84. Unlike several of this game's siblings,
 *  this figure reconciles exactly against the 20-switch base layer — no
 *  per-side or extra cap needed (see build prompt §4.3). */
export const BONUS_CEILING = 84;

export interface KonarkWheelScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeKonarkWheelScore(rawData: RawGameData, age: number): KonarkWheelScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedBellWindows,
  });

  return { ...result, muscleMood };
}
