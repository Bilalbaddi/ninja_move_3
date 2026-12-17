// scoring.ts — Push-up Test · Level 2 scoring (PURE — no DOM).
//
// Code X p.160 (Build Spec B5 L2): how much = knee push-ups without stopping,
// body straight (N · CSEP women): ≥21 / 15–20 / 9–14 / 5–8 / ≤4; how steady =
// depth, push-ups reaching 90° ÷ all push-ups (P): ≥90 / 80–89 / 70–79 /
// 60–69 / ≤59 %; the 2D matrix 70 / 30; conditioned by 1.00 / 1.21 / 1.54* /
// 1.54 / 1.88† (Charter Table 3.3), capped at 100. Grade A: full weight in
// Tissue — once the Endurance Isotropy opens (Build Spec A9, C2); until then
// it is recorded, not shown.

import { ENDURANCE_ISOTROPY_OPEN, PU_L2_TVT_WEIGHT, scorePushUpL2, type PuScore } from '@/lib/push-up/pu-scoring';
import type { RawGameData } from './types';

export const PUSH_UP_L2_SCORED = true;
/** The TVT component Level 2 feeds (Build Spec B5), once Endurance opens, and its weight there (grade A). */
export const PUSH_UP_L2_FEEDS: readonly string[] = Object.freeze(['Tissue']);
export const PUSH_UP_L2_WEIGHT = PU_L2_TVT_WEIGHT;
/** Whether the score may be shown now. */
export const PUSH_UP_L2_SHOWN = ENDURANCE_ISOTROPY_OPEN;

export interface PushUpL2Result extends PuScore {
  /** The conditioned score, 0–100. */
  displayScore: number;
}

/** Level 2's score for a finished run at `age`. Null when no push-up was made. */
export function computePushUpL2Score(raw: RawGameData, age: number): PushUpL2Result | null {
  if (raw.setCompleted !== 1) return null;
  const sc = scorePushUpL2(raw.kneePushUps, raw.reached90, raw.allPushUps, age);
  return sc ? { ...sc, displayScore: sc.conditioned } : null;
}
