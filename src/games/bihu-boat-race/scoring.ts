// scoring.ts — The Bihu Boat Race scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import { GAME, REACHABLE_REEDS } from './activity';
import type { RawGameData } from './types';

export { REACHABLE_REEDS };

/**
 * This game's own bonus ceiling, DERIVED from activity.ts's own exported
 * constants rather than hand-typed: REACHABLE_REEDS river reeds × PTS_REED +
 * FINAL_STRETCH_STROKES Final Stretch strokes × PTS_FINAL. Currently
 * 3 x 5 + 6 x 10 = 75 — if either constant ever changes, this stays correct
 * automatically instead of silently drifting stale.
 */
export const BONUS_CEILING = REACHABLE_REEDS * GAME.PTS_REED + GAME.FINAL_STRETCH_STROKES * GAME.PTS_FINAL;

export interface BihuBoatRaceScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeBihuBoatRaceScore(rawData: RawGameData, age: number): BihuBoatRaceScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedReedWindows,
  });

  return { ...result, muscleMood };
}
