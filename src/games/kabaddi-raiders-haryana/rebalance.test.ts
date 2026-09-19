/**
 * rebalance.test.ts — The Kabaddi Raiders (Prompt D-bis): the pinned rebalance figures.
 *
 * Everything the rebalance changed, in one place, so a later edit to any of it fails here
 * with a name on it. Ceilings are asserted against the formula AND against the pinned figure.
 */
import { describe, it, expect } from 'vitest';
import { GAME, REACHABLE_RAID_POINTS, REP_OPPORTUNITIES_TOTAL } from './activity';
import { BONUS_CEILING } from './scoring';
import { TUCK_REACH_K, LOWER_TOL_K } from './calibration';
import { TEN_WORLDS_BASE_CEILING } from '@/lib/scoring/ten-worlds-spine';

describe('R2: the easier range (Kabaddi)', () => {
  it('the marker reach is 0.35 thigh-lengths (was 0.45)', () => {
    expect(TUCK_REACH_K).toBe(0.35);
  });

  it('the return tolerance keeps the same share of the target as before (asin(0.15) / asin(0.45))', () => {
    const before = Math.asin(0.15) / Math.asin(0.45);
    const after = Math.asin(LOWER_TOL_K) / Math.asin(TUCK_REACH_K);
    expect(Math.abs(after - before)).toBeLessThan(0.005);
  });
});
