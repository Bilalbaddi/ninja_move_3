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
 * REACHABLE_RAID_POINTS(1) x PTS_RAID_POINT(5) + FINAL_RAID_TUCK_COUNT(5) x
 * PTS_FINAL_RAID(8) = 5 + 40 = 45.
 *
 * This is NOT the build spec's nominal 84, and not the 60 this constant used
 * to be hard-coded to. Two reductions the earlier fix made to keep every rep
 * completable — BASE_TUCK_COUNT 20 -> 8 and FINAL_RAID_TUCK_COUNT 8 -> 5 —
 * also cut how many 5-in-a-row raid-point windows the base round can contain,
 * from 4 down to 1. The stale 60 made a perfect run look like a 75% bonus,
 * which then fed the wrong muscle mood. See REACHABLE_RAID_POINTS's doc
 * comment in activity.ts.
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
