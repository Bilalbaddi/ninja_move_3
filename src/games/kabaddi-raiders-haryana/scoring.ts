// scoring.ts — The Kabaddi Raiders of Haryana scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import { GAME, REACHABLE_RAID_POINTS } from './activity';
import type { RawGameData } from './types';

export { REACHABLE_RAID_POINTS };

/**
 * This game's own bonus ceiling — DERIVED from the engine's own constants,
 * never hand-typed, and equal to what a perfect run can actually reach
 * (asserted against a full simulation in scoring.test.ts).
 *
 * REACHABLE_RAID_POINTS x PTS_RAID_POINT + FINAL_RAID_TUCK_COUNT x PTS_FINAL_RAID
 * (4 x 5 + 8 x 8 = 84 at the spec's rep budget; total 120 + 84 = 204).
 *
 * Nothing here is typed in: every ceiling follows the constants, so a change to a
 * rep count moves the ceiling with it (the earlier cut of BASE_TUCK_COUNT to 8
 * and FINAL_RAID_TUCK_COUNT to 5 gave 45 / 165 — a different scale from the other
 * four games' muscle mood; restoring the counts restores the spec's scale). See
 * REACHABLE_RAID_POINTS's doc comment in activity.ts.
 */
export const BONUS_CEILING =
  REACHABLE_RAID_POINTS * GAME.PTS_RAID_POINT + GAME.FINAL_RAID_TUCK_COUNT * GAME.PTS_FINAL_RAID;

export interface KabaddiRaidersScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeKabaddiRaidersScore(rawData: RawGameData, age: number): KabaddiRaidersScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedRaidPointWindows,
  });

  return { ...result, muscleMood };
}
