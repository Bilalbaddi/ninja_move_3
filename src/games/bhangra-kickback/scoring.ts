// scoring.ts — The Bhangra Kickback scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';

/** This game's own bonus ceiling — 4 dhol beats x 5 + 5 Baisakhi Beat
 *  kickbacks x 8 = 20 + 40 = 60. BAISAKHI_KICK_COUNT was reduced from 8 to 5
 *  (see activity.ts _buildBaisakhiSchedule) because a rep needs
 *  BAISAKHI_KICK_WINDOW_FIRST + BAISAKHI_LOWER_WINDOW_MS (1500ms) and the
 *  8-second Baisakhi Beat only clears that at 5 reps or fewer. */
export const BONUS_CEILING = 60;

export interface BhangraKickbackScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeBhangraKickbackScore(rawData: RawGameData, age: number): BhangraKickbackScoreResult {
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
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedBeatWindows,
  });

  return { ...result, muscleMood };
}
