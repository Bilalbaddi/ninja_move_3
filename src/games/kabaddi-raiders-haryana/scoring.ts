// scoring.ts — The Kabaddi Raiders of Haryana scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — 4 raid points x 5 + 5 Final Raid tucks x 8
 *  = 20 + 40 = 60. FINAL_RAID_TUCK_COUNT was reduced from 8 to 5 (see
 *  activity.ts _buildFinalRaidSchedule) because a rep needs
 *  FINAL_RAID_RISE_WINDOW_FIRST + FINAL_RAID_LOWER_WINDOW_MS (1500ms) and the
 *  8-second Final Raid only clears that at 5 reps or fewer. */
export const BONUS_CEILING = 60;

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
