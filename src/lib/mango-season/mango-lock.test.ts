import { describe, expect, it } from 'vitest';
import { MANGO_LOCKED_BY, isMangoGated, mangoLockCopy, resolveMangoLock } from './mango-lock';

describe('Mango Season level lock', () => {
  it('gates Level 2 behind a clean Level 1, Level 3 behind a clean Level 2, and nothing else', () => {
    expect(MANGO_LOCKED_BY).toEqual({ 'mango-season-l2': 'mango-season-l1', 'mango-season-l3': 'mango-season-l2' });
    expect(isMangoGated('mango-season-l2')).toBe(true);
    expect(isMangoGated('mango-season-l3')).toBe(true);
    expect(isMangoGated('mango-season-l1')).toBe(false);
    expect(isMangoGated('kathak-chakkar-l2')).toBe(false);
  });

  it('opens on a clean Level 1 record and stays locked without one', () => {
    expect(resolveMangoLock('mango-season-l2', id => id === 'mango-season-l1', null, true)).toBe('open');
    expect(resolveMangoLock('mango-season-l2', () => false, null, true)).toBe('locked');
    expect(resolveMangoLock('mango-season-l1', () => false, null, true)).toBe('open');
  });

  it('Level 3 needs a clean Level 2; a clean Level 1 alone is not enough', () => {
    expect(resolveMangoLock('mango-season-l3', id => id === 'mango-season-l2', null, true)).toBe('open');
    expect(resolveMangoLock('mango-season-l3', id => id === 'mango-season-l1', null, true)).toBe('locked');
  });

  it('?unlock=1 opens it only outside production', () => {
    expect(resolveMangoLock('mango-season-l2', () => false, '1', false)).toBe('open');
    expect(resolveMangoLock('mango-season-l2', () => false, '1', true)).toBe('locked');
    expect(resolveMangoLock('mango-season-l3', () => false, '1', false)).toBe('open');
    expect(resolveMangoLock('mango-season-l3', () => false, '1', true)).toBe('locked');
  });

  it('the lock screen points back to the level before', () => {
    const copy = mangoLockCopy('mango-season-l2');
    expect(copy.ctaHref).toBe('/app/games/mango-season-l1');
    expect(copy.level).toBe(2);
    expect(copy.safety).toMatch(/jumping/);
    const l3 = mangoLockCopy('mango-season-l3');
    expect(l3.ctaHref).toBe('/app/games/mango-season-l2');
    expect(l3.level).toBe(3);
    expect(l3.safety).toMatch(/jumping/);
  });
});
