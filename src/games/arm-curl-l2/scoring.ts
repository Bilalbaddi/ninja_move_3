// scoring.ts — Arm Curl · Level 2 scoring (PURE — no DOM).
//
// Code X p.131 (Build Spec B4 L2): how much = curls in 30 s, the mean of both
// arms, on the Senior Fitness Test norms by sex (N): men ≥22 / 18–21 / 14–17 /
// 11–13 / ≤10, women ≥19 / 16–18 / 13–15 / 10–12 / ≤9; how steady = partial
// curls (a curl not reaching full bend, or the upper arm swinging; P); how
// even = limb symmetry index, weaker ÷ stronger × 100 (X); the 3D matrix
// 60 / 25 / 15; conditioned by the Tissue age factors, 70+ = 1.74, capped at
// 100. Feeds Tissue at full weight (target grade A) — once the Strength
// Isotropy opens (Build Spec A9, C2); until then it is recorded, not shown.

import { STRENGTH_ISOTROPY_OPEN, curlSexOf, scoreCurlL2, type CurlScore } from '@/lib/arm-curl/curl-scoring';
import type { RawGameData } from './types';

export const ARM_CURL_L2_SCORED = true;
/** The TVT component Level 2 feeds (Build Spec B4), once Strength opens. */
export const ARM_CURL_L2_FEEDS: readonly string[] = Object.freeze(['Tissue']);
/** Whether the score may be shown now. */
export const ARM_CURL_L2_SHOWN = STRENGTH_ISOTROPY_OPEN;

export interface ArmCurlL2Result extends CurlScore {
  /** The conditioned score, 0–100. */
  displayScore: number;
}

/**
 * Level 2's score for a finished run at `age`, on the row of `gender` (the
 * men's row when none is given). Null unless both arms were read.
 */
export function computeArmCurlL2Score(raw: RawGameData, age: number, gender?: string): ArmCurlL2Result | null {
  const [a, b] = raw.armData;
  if (!a || !b || !a.completed || !b.completed) return null;
  const sc = scoreCurlL2(a.fullCurls, b.fullCurls, a.partialCurls, b.partialCurls, age, gender ? curlSexOf(gender) : raw.normSex);
  return sc ? { ...sc, displayScore: sc.conditioned } : null;
}
