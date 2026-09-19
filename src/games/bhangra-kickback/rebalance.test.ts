/**
 * rebalance.test.ts — The Bhangra Kickback (Prompt D-bis): the pinned rebalance figures.
 *
 * Everything the rebalance changed, in one place, so a later edit to any of it fails here
 * with a name on it.
 */
import { describe, it, expect } from 'vitest';
import { GAME } from './activity';

describe('R2: the range target (Bhangra)', () => {
  it('stays at 0.35 thigh-lengths: the 0.25 trial leaked on noise / lean at heavy jitter and was reverted', () => {
    // Lowering it needs a detection fix that does not cost genuine reps at medium jitter first
    // (docs/rebalance/README.md has the numbers).
    expect(GAME.EXTENSION_TARGET_K).toBe(0.35);
    expect(GAME.EXTENSION_LOWER_TOL_K).toBe(0.12);
  });
});

describe('R3: a collectible that is earnable (Bhangra)', () => {
  it('STREAK_WINDOW is 3, so floor(10 / 3) = 3 dhol beats are earnable', async () => {
    const { REACHABLE_DHOL_BEATS } = await import('./activity');
    expect(GAME.STREAK_WINDOW).toBe(3);
    expect(REACHABLE_DHOL_BEATS).toBe(3);
  });

  it('ceilings: base 120, bonus 3 x 5 + 6 x 8 = 63, total 183 — derived, and pinned here', async () => {
    const { BASE_CEILING, BONUS_CEILING, TOTAL_CEILING } = await import('./scoring');
    expect(BASE_CEILING).toBe(GAME.BASE_KICK_COUNT * GAME.PTS_BASE);
    expect(BONUS_CEILING).toBe(3 * GAME.PTS_BEAT + GAME.BAISAKHI_KICK_COUNT * GAME.PTS_BAISAKHI);
    expect(TOTAL_CEILING).toBe(BASE_CEILING + BONUS_CEILING);
    expect([BASE_CEILING, BONUS_CEILING, TOTAL_CEILING]).toEqual([120, 63, 183]);
  });
});
