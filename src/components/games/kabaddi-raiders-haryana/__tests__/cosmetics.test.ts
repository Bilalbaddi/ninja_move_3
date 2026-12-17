import { describe, expect, it } from 'vitest';
import {
  pickKabaddiCosmetics, KABADDI_ACT_COSMETICS, KABADDI_COSMETIC_LINES,
} from '@/config/games/kabaddi-raiders-haryana.narrative';
import { KABADDI_RAIDERS_HARYANA_THEME } from '@/config/games/kabaddi-raiders-haryana.theme';
import { GAME } from '@/games/kabaddi-raiders-haryana/activity';
import { COSMETIC_SAFE_WINDOWS } from '../game-layer';

const ACT_BOUNDS = KABADDI_RAIDERS_HARYANA_THEME.acts.map((a) => a.startMs); // [0, 10000, 20000]

function actIndexOf(atMs: number): number {
  let idx = 0;
  for (let i = 0; i < ACT_BOUNDS.length; i++) if (atMs >= ACT_BOUNDS[i]) idx = i;
  return idx;
}

describe('cosmetics — Kabaddi Raiders of Haryana, tied to acts', () => {
  it('every cosmetic in the pool has exactly one act assignment and one narrative line', () => {
    const assigned = KABADDI_ACT_COSMETICS.flat();
    expect(new Set(assigned).size).toBe(assigned.length); // no id assigned twice
    for (const id of KABADDI_RAIDERS_HARYANA_THEME.cosmeticsPool) {
      expect(assigned).toContain(id);
      expect(KABADDI_COSMETIC_LINES[id]).toBeTruthy();
    }
  });

  it('Act III (the Final Raid) has no assigned cosmetics — there is no safe window there', () => {
    expect(KABADDI_ACT_COSMETICS[2]).toEqual([]);
  });

  it('COSMETIC_SAFE_WINDOWS never reaches the Final Raid', () => {
    for (const w of COSMETIC_SAFE_WINDOWS) expect(w.endMs).toBeLessThanOrEqual(GAME.FINAL_RAID_START_MS);
  });

  it('a run yields 2-3 cosmetics, each landing inside the act it was assigned to, never in the Final Raid', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const picks = pickKabaddiCosmetics(seed, COSMETIC_SAFE_WINDOWS);
      expect(picks.length).toBeGreaterThanOrEqual(2);
      expect(picks.length).toBeLessThanOrEqual(3);
      for (const pick of picks) {
        expect(pick.atMs).toBeLessThan(GAME.FINAL_RAID_START_MS);
        const actIdx = actIndexOf(pick.atMs);
        expect(KABADDI_ACT_COSMETICS[actIdx]).toContain(pick.cosmeticId);
      }
    }
  });

  it('the same seed replays the same cosmetics, and different seeds vary', () => {
    expect(pickKabaddiCosmetics(11, COSMETIC_SAFE_WINDOWS)).toEqual(pickKabaddiCosmetics(11, COSMETIC_SAFE_WINDOWS));
    const a = JSON.stringify(pickKabaddiCosmetics(11, COSMETIC_SAFE_WINDOWS));
    const variants = Array.from({ length: 10 }, (_, i) => JSON.stringify(pickKabaddiCosmetics(12 + i, COSMETIC_SAFE_WINDOWS)));
    expect(variants.some((v) => v !== a)).toBe(true);
  });
});
