import { describe, expect, it } from 'vitest';
import { ACT_BOUNDS, actForProgress, actWeights, type ActWeights } from '@/lib/fun/narrative/acts';
import { KABADDI_RAIDERS_HARYANA_THEME } from '@/config/games/kabaddi-raiders-haryana.theme';
import { GAME } from '@/games/kabaddi-raiders-haryana/activity';

describe('act-boundaries — Kabaddi Raiders of Haryana', () => {
  it("the theme's act startMs resolve to the fractional 1/3, 2/3 boundaries at GAME.DURATION_MS", () => {
    const starts = KABADDI_RAIDERS_HARYANA_THEME.acts.map((a) => a.startMs);
    expect(starts).toEqual([0, 10000, 20000]);
    expect(ACT_BOUNDS.ACT2_START * GAME.DURATION_MS).toBe(starts[1]);
    expect(ACT_BOUNDS.ACT3_START * GAME.DURATION_MS).toBe(starts[2]);
  });

  it('the Final Raid start coincides exactly with the Act III boundary — the reason Act III has no safe cosmetic window', () => {
    expect(GAME.FINAL_RAID_START_MS).toBe(ACT_BOUNDS.ACT3_START * GAME.DURATION_MS);
  });

  it('actForProgress/actWeights place a mid-run fraction in the right act, cross-faded not popped', () => {
    expect(actForProgress(0)).toBe(1);
    expect(actForProgress(0.5)).toBe(2);
    expect(actForProgress(0.9)).toBe(3);
    const w: ActWeights = { w1: 0, w2: 0, w3: 0 };
    actWeights(ACT_BOUNDS.ACT2_START, w);
    expect(w.w1 + w.w2 + w.w3).toBeCloseTo(1, 10);
    expect(w.w1).toBeGreaterThan(0); // still blending, not a hard swap
    expect(w.w2).toBeGreaterThan(0);
  });
});
