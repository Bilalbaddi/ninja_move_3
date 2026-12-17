// scoring.ts — Arm Curl · Level 3 scoring (PURE — no DOM).
//
// Code X p.131 (Build Spec B4 L3): how much = curls in 30 s with the heavier
// load, the mean of both arms, against the Isotropy target (T): ≥20 / 16–19 /
// 12–15 / 8–11 / ≤7; how steady = partial curls (a curl not reaching full
// bend, or the upper arm swinging; P); how even = limb symmetry index,
// weaker ÷ stronger × 100 (X); the 3D matrix 60 / 25 / 15; conditioned by the
// Tissue table, 70+ = 1.81, capped at 100. Target grade B, full weight;
// feeds Tissue once the Strength Isotropy opens (Build Spec A9, C2). Until
// then it is recorded, not shown.

import { STRENGTH_ISOTROPY_OPEN, scoreCurlL3, type CurlScore } from '@/lib/arm-curl/curl-scoring';
import type { RawGameData } from './types';

export const ARM_CURL_L3_SCORED = true;
/** The TVT component Level 3 feeds (Build Spec B4), once Strength opens. */
export const ARM_CURL_L3_FEEDS: readonly string[] = Object.freeze(['Tissue']);
/** Whether the score may be shown now. */
export const ARM_CURL_L3_SHOWN = STRENGTH_ISOTROPY_OPEN;

export interface ArmCurlL3Result extends CurlScore {
  /** The conditioned score, 0–100. */
  displayScore: number;
}

/** Level 3's score for a finished run at `age`. Null unless both arms were read. */
export function computeArmCurlL3Score(raw: RawGameData, age: number): ArmCurlL3Result | null {
  const [a, b] = raw.armData;
  if (!a || !b || !a.completed || !b.completed) return null;
  const sc = scoreCurlL3(a.fullCurls, b.fullCurls, a.partialCurls, b.partialCurls, age);
  return sc ? { ...sc, displayScore: sc.conditioned } : null;
}
