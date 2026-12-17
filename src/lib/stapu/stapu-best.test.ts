import { afterEach, describe, it, expect, vi } from 'vitest';
import { STAPU_BEST_KEY, bestFor, mergeStapuBest, readStapuBest, writeStapuBest } from './stapu-best';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('stapu stored best', () => {
  it('reads no record when the store is empty, corrupt or blocked, and never throws', () => {
    expect(readStapuBest()).toBeNull();
    localStorage.setItem(STAPU_BEST_KEY, '{not json');
    expect(readStapuBest()).toBeNull();
    localStorage.setItem(STAPU_BEST_KEY, JSON.stringify({ left: { side: 'far' } }));
    expect(readStapuBest()).toBeNull();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(() => readStapuBest()).not.toThrow();
    expect(readStapuBest()).toBeNull();
  });

  it('reads back what it wrote', () => {
    const best = { left: { side: 82, cross: 61 }, right: { side: 90 } };
    writeStapuBest(best);
    expect(readStapuBest()).toEqual(best);
  });

  it('does not throw when writing to a blocked store', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(() => writeStapuBest({ left: { side: 50 }, right: {} })).not.toThrow();
  });

  it('merges by keeping the larger value and leaves an absent one absent', () => {
    const merged = mergeStapuBest(
      { left: { side: 80 }, right: { side: 70, cross: 50 } },
      { left: { side: 75, cross: 55 }, right: { side: 85 } },
    );
    expect(merged).toEqual({ left: { side: 80, cross: 55 }, right: { side: 85, cross: 50 } });
    expect(mergeStapuBest(null, { left: {}, right: { cross: 40 } })).toEqual({ left: {}, right: { cross: 40 } });
  });

  it('bestFor returns null where nothing is stored', () => {
    expect(bestFor(null, 'left', 'side')).toBeNull();
    const best = { left: { side: 80 }, right: {} };
    expect(bestFor(best, 'left', 'side')).toBe(80);
    expect(bestFor(best, 'left', 'cross')).toBeNull();
    expect(bestFor(best, 'right', 'side')).toBeNull();
  });
});
