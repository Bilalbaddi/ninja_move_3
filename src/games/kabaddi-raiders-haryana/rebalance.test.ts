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

describe('R3: a collectible that is earnable (Kabaddi)', () => {
  it('STREAK_WINDOW is 3, so floor(10 / 3) = 3 raid points are earnable', () => {
    expect(GAME.STREAK_WINDOW).toBe(3);
    expect(REACHABLE_RAID_POINTS).toBe(3);
  });

  it('ceilings: base 120, bonus 3 x 5 + 6 x 8 = 63, total 183 — derived, and pinned here', () => {
    expect(TEN_WORLDS_BASE_CEILING).toBe(GAME.BASE_TUCK_COUNT * GAME.PTS_BASE);
    expect(BONUS_CEILING).toBe(REACHABLE_RAID_POINTS * GAME.PTS_RAID_POINT + GAME.FINAL_RAID_TUCK_COUNT * GAME.PTS_FINAL_RAID);
    expect([TEN_WORLDS_BASE_CEILING, BONUS_CEILING, TEN_WORLDS_BASE_CEILING + BONUS_CEILING]).toEqual([120, 63, 183]);
    expect(REP_OPPORTUNITIES_TOTAL).toBe(16);
  });
});

describe('R5: the noise-adaptive confirm (Kabaddi)', () => {
  it('is gone: the flat 60 ms sustained crossing holds every cheat at 0 with 10 cues', () => {
    expect(GAME.RISE_CONFIRM_MS).toBe(60);
    expect('RISE_CONFIRM_NOISY_MS' in GAME).toBe(false);
    expect('NOISY_SIGMA_FRAC' in GAME).toBe(false);
  });
});
