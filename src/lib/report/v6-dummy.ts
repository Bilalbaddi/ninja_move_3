// ⚠️ DUMMY DATA — no database in this repo yet.
// Replace this entire module with real profile/history reads when the
// backend lands. Nothing outside this file fabricates values.

import type { TrajectoryInput } from './v6-metrics';

export const DUMMY_OVERALL_OFFSET_YEARS = 5;

/** Beat 1 hero number: the dummy OVERALL muscle age, a pure function of age. */
export function dummyOverallMusculage(age: number): number {
  return Math.round(age) + DUMMY_OVERALL_OFFSET_YEARS;
}

/** Beat 2 trajectory history, derived from the same base as the hero number. */
export function dummyTrend(age: number): TrajectoryInput[] {
  const now = dummyOverallMusculage(age);
  return [{ musculage: now + 3 }, { musculage: now + 2 }, { musculage: now }];
}
