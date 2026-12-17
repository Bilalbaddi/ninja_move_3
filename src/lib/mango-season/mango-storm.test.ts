import { describe, expect, it } from 'vitest';
import { mangoesPicked, stormProgress } from './mango-storm';
import type { MangoStage } from './mango-hud';

describe('Mango Season · the storm follows the harvest', () => {
  it('nothing is picked before play, everything at the ending', () => {
    expect(mangoesPicked('intro', 1, 8)).toBe(0);
    expect(mangoesPicked('ending', 8, 8)).toBe(8);
    expect(stormProgress('intro', 1, 8)).toBe(0);
    expect(stormProgress('ending', 8, 8)).toBe(1);
  });

  it('a mango leaves the tree once the jump starts, and stays off through the breath', () => {
    expect(mangoesPicked('ready', 3, 8)).toBe(2);
    expect(mangoesPicked('pluck', 3, 8)).toBe(2);
    for (const s of ['air', 'landing', 'basket', 'breath'] as MangoStage[]) expect(mangoesPicked(s, 3, 8)).toBe(3);
  });

  it('only ever rises through a round played in order', () => {
    const order: MangoStage[] = ['ready', 'pluck', 'air', 'landing', 'basket', 'breath'];
    let last = 0;
    for (let m = 1; m <= 8; m++) {
      for (const s of order) {
        const p = stormProgress(s, m, 8);
        expect(p).toBeGreaterThanOrEqual(last);
        last = p;
      }
    }
    expect(stormProgress('ending', 8, 8)).toBeGreaterThanOrEqual(last);
  });

  it('never leaves 0..total, whatever it is handed', () => {
    expect(mangoesPicked('basket', 99, 8)).toBe(8);
    expect(mangoesPicked('ready', 0, 8)).toBe(0);
    expect(mangoesPicked('ready', Number.NaN, 8)).toBe(0);
    expect(stormProgress('ready', 3, 0)).toBe(0);
    expect(stormProgress('air', 3, Number.NaN)).toBe(0);
  });
});
