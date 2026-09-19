// scoring.ts — The Bhangra Kickback scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import type { RawGameData } from './types';
import { GAME, REACHABLE_DHOL_BEATS } from './activity';

export { REACHABLE_DHOL_BEATS };

/** Base ceiling — BASE_KICK_COUNT x PTS_BASE (120 = the Ten Worlds base). */
export const BASE_CEILING = GAME.BASE_KICK_COUNT * GAME.PTS_BASE;

/** This activity's own bonus ceiling — DERIVED from the engine's own constants, never
 *  hand-typed: REACHABLE_DHOL_BEATS x PTS_BEAT + BAISAKHI_KICK_COUNT x PTS_BAISAKHI
 *  (3 x 5 + 6 x 8 = 63 at the current rep budget). */
export const BONUS_CEILING =
  REACHABLE_DHOL_BEATS * GAME.PTS_BEAT + GAME.BAISAKHI_KICK_COUNT * GAME.PTS_BAISAKHI;

/** Reachable total (base + bonus), derived (120 + 63 = 183 at the current rep budget). */
export const TOTAL_CEILING = BASE_CEILING + BONUS_CEILING;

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
