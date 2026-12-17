// scoring.ts — Four-Stage Balance · Level 3 scoring (PURE — no DOM).
//
// Code X p.14 (Build Spec B2 L3): how much = heel-to-toe hold, the mean of
// both feet in front, arms crossed (T · Isotropy target 30 s): 30 / 24–29.9 /
// 18–23.9 / 12–17.9 / <12; how steady = sway excursions per 10 s of holding
// (standard provisional bands); how even = limb symmetry index, shorter ÷
// longer × 100 (≥90 is the published cut-off); the 3D matrix 60 / 25 / 15;
// conditioned by the Timing age factors, 70+ = 1.47, capped at 100. Feeds
// Timing at full weight (target grade B).

import { scoreFsbL3, type FsbL3Score } from '@/lib/four-stage/fsb-scoring';
import type { RawGameData } from './types';

export const FSB_L3_SCORED = true;
/** The TVT component Level 3 feeds (Build Spec B2). */
export const FSB_L3_FEEDS: readonly string[] = Object.freeze(['Timing']);

export interface FsbL3Result extends FsbL3Score {
  /** What the score card shows: the conditioned score, 0–100. */
  displayScore: number;
}

/** Level 3's score for a finished run at `age`. Only call it for a run that read a hold (`baseScore > 0`). */
export function computeFsbL3Score(raw: RawGameData, age: number): FsbL3Result {
  const sc = scoreFsbL3(raw.meanHoldSec ?? 0, raw.swayPer10s ?? 0, raw.symmetryPct ?? 0, age);
  return { ...sc, displayScore: sc.conditioned };
}
