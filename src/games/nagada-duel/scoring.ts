// scoring.ts — The Nagada Duel scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import { GAME, REACHABLE_EMBERS } from './activity';
import type { RawGameData } from './types';

export { REACHABLE_EMBERS };

/**
 * This game's own bonus ceiling, DERIVED from activity.ts's own exported
 * constants rather than hand-typed: REACHABLE_EMBERS embers x PTS_EMBER +
 * STORM_CUES storm cues x PTS_STORM. Currently 6 x 5 + 14 x 6 = 114 — if
 * either constant ever changes, this stays correct automatically instead of
 * silently drifting stale.
 */
export const BONUS_CEILING = REACHABLE_EMBERS * GAME.PTS_EMBER + GAME.STORM_CUES * GAME.PTS_STORM;

export interface NagadaDuelScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeNagadaDuelScore(rawData: RawGameData, age: number): NagadaDuelScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedEmberWindows,
  });

  return { ...result, muscleMood };
}
