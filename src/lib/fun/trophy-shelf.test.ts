import { describe, it, expect, beforeEach } from 'vitest';
import { getTrophyShelf, recordRun } from './trophy-shelf';

describe('trophy-shelf', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('an empty shelf reports all zeros rather than throwing', () => {
    expect(getTrophyShelf('bhangra-kickback')).toEqual({ bestScore: 0, pinsCollected: 0, runsPlayed: 0 });
  });

  it('recordRun accumulates pins and run count, and keeps the highest score seen', () => {
    recordRun('bhangra-kickback', { score: 40, pinsEarnedThisRun: 1 });
    recordRun('bhangra-kickback', { score: 90, pinsEarnedThisRun: 2 });
    recordRun('bhangra-kickback', { score: 60, pinsEarnedThisRun: 0 });
    const shelf = getTrophyShelf('bhangra-kickback');
    expect(shelf.bestScore).toBe(90);
    expect(shelf.pinsCollected).toBe(3);
    expect(shelf.runsPlayed).toBe(3);
  });

  it('keeps separate records per game id', () => {
    recordRun('bhangra-kickback', { score: 50, pinsEarnedThisRun: 1 });
    recordRun('zanskar-ice-crossing', { score: 70, pinsEarnedThisRun: 1 });
    expect(getTrophyShelf('bhangra-kickback').bestScore).toBe(50);
    expect(getTrophyShelf('zanskar-ice-crossing').bestScore).toBe(70);
  });

  // jsdom's real `localStorage` is backed by a Proxy in this Vitest/jsdom
  // version, which `vi.spyOn` does not reliably intercept — so these two
  // tests replace `window.localStorage` wholesale with a plain fake object
  // for the duration of the test, rather than spying on the real one.
  function withFakeStorage<T>(fake: Pick<Storage, 'getItem' | 'setItem'>, run: () => T): T {
    const original = window.localStorage;
    Object.defineProperty(window, 'localStorage', { value: fake, configurable: true });
    try {
      return run();
    } finally {
      Object.defineProperty(window, 'localStorage', { value: original, configurable: true });
    }
  }

  it('a getItem() that throws (private browsing, quota, disabled storage) reports empty, never throws', () => {
    const throwing = { getItem: () => { throw new Error('blocked'); }, setItem: () => {} } as unknown as Storage;
    withFakeStorage(throwing, () => {
      expect(() => getTrophyShelf('bhangra-kickback')).not.toThrow();
      expect(getTrophyShelf('bhangra-kickback')).toEqual({ bestScore: 0, pinsCollected: 0, runsPlayed: 0 });
    });
  });

  it('a setItem() that throws leaves the previous record intact and never throws', () => {
    recordRun('bhangra-kickback', { score: 30, pinsEarnedThisRun: 1 });
    const realGetItem = window.localStorage.getItem.bind(window.localStorage);
    const throwingSet = {
      getItem: (k: string) => realGetItem(k), // reads still see the real, already-persisted value
      setItem: () => { throw new Error('quota'); }, // writes are blocked
    } as unknown as Storage;
    withFakeStorage(throwingSet, () => {
      expect(() => recordRun('bhangra-kickback', { score: 999, pinsEarnedThisRun: 1 })).not.toThrow();
      expect(getTrophyShelf('bhangra-kickback').bestScore).toBe(30); // the failed write never landed
    });
  });

  it('corrupted JSON in storage is treated as empty rather than throwing', () => {
    window.localStorage.setItem('kriya-trophy-shelf:bhangra-kickback', 'not json{{{');
    expect(() => getTrophyShelf('bhangra-kickback')).not.toThrow();
    expect(getTrophyShelf('bhangra-kickback')).toEqual({ bestScore: 0, pinsCollected: 0, runsPlayed: 0 });
  });
});
