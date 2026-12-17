// scoring.ts — Four-Stage Balance · Level 1 scoring (PURE — no DOM).
//
// Code X p.14 and Charter p.13 (Build Spec B2 L1): how much = seconds held
// across stage 1 and stage 2 (most 20; published cut-off); how steady = sway
// excursions per 10 s of holding (standard provisional bands); 2D matrix,
// 70 / 30; conditioned by the Timing age factors with 70+ held at 1.21 (Charter
// Table 3.3), capped at 100. Feeds Timing at full weight (target grade A).

import { scoreFsbL1, type FsbScore } from '@/lib/four-stage/fsb-scoring';
import type { RawGameData } from './types';

export const FSB_L1_SCORED = true;
/** The TVT component Level 1 feeds (Build Spec B2). */
export const FSB_L1_FEEDS: readonly string[] = Object.freeze(['Timing']);

export interface FsbL1Result extends FsbScore {
  /** What the score card shows: the conditioned score, 0–100. */
  displayScore: number;
}

/** Level 1's score for a finished run at `age`. Only call it for a run that read a stance (`baseScore > 0`). */
export function computeFsbL1Score(raw: RawGameData, age: number): FsbL1Result {
  const sc = scoreFsbL1(raw.totalHeldSec ?? 0, raw.swayPer10s ?? 0, age);
  return { ...sc, displayScore: sc.conditioned };
}
