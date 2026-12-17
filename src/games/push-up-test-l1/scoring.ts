// scoring.ts — Push-up Test · Level 1 scoring (PURE — no DOM).
//
// Code X p.160 (Build Spec B5 L1): how much = wall push-ups with the elbows
// reaching 90° (T · Isotropy target 20): ≥20 / 16–19 / 12–15 / 8–11 / ≤7;
// how steady = depth, push-ups reaching 90° ÷ all push-ups (P): ≥90 / 80–89 /
// 70–79 / 60–69 / ≤59 %; the 2D matrix 70 / 30; conditioned by the Tissue age
// factors (70+ 1.81), capped at 100. Grade C: half weight in Tissue — once
// the Endurance Isotropy opens (Build Spec A9, C2); until then it is
// recorded, not shown.

import { ENDURANCE_ISOTROPY_OPEN, PU_L1_TVT_WEIGHT, scorePushUpL1, type PuScore } from '@/lib/push-up/pu-scoring';
import type { RawGameData } from './types';

export const PUSH_UP_L1_SCORED = true;
/** The TVT component Level 1 feeds (Build Spec B5), once Endurance opens, and its weight there (grade C). */
export const PUSH_UP_L1_FEEDS: readonly string[] = Object.freeze(['Tissue']);
export const PUSH_UP_L1_WEIGHT = PU_L1_TVT_WEIGHT;
/** Whether the score may be shown now. */
export const PUSH_UP_L1_SHOWN = ENDURANCE_ISOTROPY_OPEN;

export interface PushUpL1Result extends PuScore {
  /** The conditioned score, 0–100. */
  displayScore: number;
}

/** Level 1's score for a finished run at `age`. Null when no push-up was made. */
export function computePushUpL1Score(raw: RawGameData, age: number): PushUpL1Result | null {
  if (raw.setCompleted !== 1) return null;
  const sc = scorePushUpL1(raw.wallPushUps, raw.reached90, raw.allPushUps, age);
  return sc ? { ...sc, displayScore: sc.conditioned } : null;
}
