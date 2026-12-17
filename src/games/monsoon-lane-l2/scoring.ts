// scoring.ts — Monsoon Lane · Level 2 scoring (PURE — no DOM).
//
// Thin wrapper around the shared Ten Worlds spine
// (src/lib/scoring/ten-worlds-spine.ts), on the same scale as Level 1 so the
// levels compare: the two-minute march is twelve ten-second stretches, each
// worth up to 10: 6 for the share of its steps whose knee rose over the water
// line (here halfway from kneecap to hip), and 4 for staying steady on the
// spot (no lurch, the feet not wandering off). A stretch counts in full from
// four steps (24 a minute); more steps earn nothing, so nothing rewards
// speed. Ceiling 120, no bonus.

import { computeTenWorldsScore, type TenWorldsScoreResult } from '@/lib/scoring/ten-worlds-spine';
import { MARCH_SCORE_CEILING } from '@/lib/monsoon-lane/monsoon-march-round';
import type { RawGameData } from './types';

// Provisional, uncalibrated. To be confirmed by the clinical owner against
// published 2-Minute Step Test (Senior Fitness Test) norms.
export const MONSOON_L2_BASE_CEILING = MARCH_SCORE_CEILING;

export function computeMonsoonLaneL2Score(raw: RawGameData, age: number): TenWorldsScoreResult {
  return computeTenWorldsScore({ baseScore: raw.baseScore, bonusScore: raw.bonusScore, age });
}
