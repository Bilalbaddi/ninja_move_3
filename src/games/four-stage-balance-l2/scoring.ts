// scoring.ts — Four-Stage Balance · Level 2 scoring (PURE — no DOM).
//
// Code X p.14 (Build Spec B2 L2): how much = seconds held across all four
// stages (most 40; published cut-off, under 30 means heel to toe was not held
// 10 s): 40 / 35–39.9 / 30–34.9 / 20–29.9 / <20; how steady = sway excursions
// per 10 s of holding (standard provisional bands); 2D matrix 70 / 30;
// conditioned by the Timing age factors with 70+ held at 1.21 (Charter Table
// 3.3), capped at 100. Feeds Timing at full weight (target grade A).

import { scoreFsbL2, type FsbScore } from '@/lib/four-stage/fsb-scoring';
import type { RawGameData } from './types';

export const FSB_L2_SCORED = true;
/** The TVT component Level 2 feeds (Build Spec B2). */
export const FSB_L2_FEEDS: readonly string[] = Object.freeze(['Timing']);

export interface FsbL2Result extends FsbScore {
  /** What the score card shows: the conditioned score, 0–100. */
  displayScore: number;
}

/** Level 2's score for a finished run at `age`. Only call it for a run that read a stance (`baseScore > 0`). */
export function computeFsbL2Score(raw: RawGameData, age: number): FsbL2Result {
  const sc = scoreFsbL2(raw.totalHeldSec ?? 0, raw.swayPer10s ?? 0, age);
  return { ...sc, displayScore: sc.conditioned };
}
