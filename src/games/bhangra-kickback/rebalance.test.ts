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
