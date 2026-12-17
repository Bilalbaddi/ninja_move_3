// scoring.ts — Monsoon Lane · Level 3 scoring (PURE — no DOM).
//
// Thin wrapper around the shared Ten Worlds spine
// (src/lib/scoring/ten-worlds-spine.ts), on the same 120 scale as Levels 1
// and 2 so the levels compare. The two-minute march is twelve ten-second
// stretches, each worth up to 8 here: 5 for the share of its steps whose knee
// rose over the water line (halfway from kneecap to hip), and 3 for staying
// steady on the spot. The four waves take the other 24, up to 6 each: 4 for
// holding the knee up the whole three seconds (2 if only after the foot had
// come down once), and 2 for the hips settling within 1.5 s of the foot
// coming down (1 if later). A stretch counts in full from four steps, less
// the share of it spent on a wave; more steps earn nothing, so nothing
// rewards speed. Ceiling 120, no bonus.

import { computeTenWorldsScore, type TenWorldsScoreResult } from '@/lib/scoring/ten-worlds-spine';
import { MARCH_SCORE_CEILING } from '@/lib/monsoon-lane/monsoon-march-round';
import type { RawGameData } from './types';

// Provisional, uncalibrated. To be confirmed by the clinical owner against
// published 2-Minute Step Test (Senior Fitness Test) and one-leg stance norms.
export const MONSOON_L3_BASE_CEILING = MARCH_SCORE_CEILING;

export function computeMonsoonLaneL3Score(raw: RawGameData, age: number): TenWorldsScoreResult {
  return computeTenWorldsScore({ baseScore: raw.baseScore, bonusScore: raw.bonusScore, age });
}
