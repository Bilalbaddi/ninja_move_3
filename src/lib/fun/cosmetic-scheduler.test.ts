import { describe, it, expect } from 'vitest';
import { pickCosmetics } from './cosmetic-scheduler';

describe('pickCosmetics', () => {
  const windows = [
    { startMs: 1000, endMs: 3000 },
    { startMs: 8000, endMs: 12000 },
    { startMs: 15000, endMs: 18000 },
  ];
  const pool = ['tractor', 'peacock', 'kite'];

  it('same seed produces the same picks every time', () => {
    const a = pickCosmetics(42, pool, windows, 2);
    const b = pickCosmetics(42, pool, windows, 2);
    expect(a).toEqual(b);
  });

  it('different seeds usually differ', () => {
    const a = pickCosmetics(1, pool, windows, 2);
    const b = pickCosmetics(2, pool, windows, 2);
    expect(a).not.toEqual(b);
  });

  it('every pick lands strictly inside one of the declared safe windows — never outside them', () => {
    const picks = pickCosmetics(7, pool, windows, 3);
    for (const p of picks) {
      const inSomeWindow = windows.some((w) => p.atMs >= w.startMs && p.atMs <= w.endMs);
      expect(inSomeWindow).toBe(true);
    }
  });

  it('never picks more than the number of available safe windows', () => {
    const picks = pickCosmetics(3, pool, windows, 10);
    expect(picks.length).toBeLessThanOrEqual(windows.length);
  });

  it('returns [] with an empty pool, empty windows, or a non-positive count', () => {
    expect(pickCosmetics(1, [], windows, 2)).toEqual([]);
    expect(pickCosmetics(1, pool, [], 2)).toEqual([]);
    expect(pickCosmetics(1, pool, windows, 0)).toEqual([]);
  });

  it('picks are returned sorted by time', () => {
    const picks = pickCosmetics(11, pool, windows, 3);
    const times = picks.map((p) => p.atMs);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});
