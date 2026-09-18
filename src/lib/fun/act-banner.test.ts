import { describe, it, expect } from 'vitest';
import { actIndexForElapsed, ActBannerTracker } from './act-banner';

describe('actIndexForElapsed', () => {
  it('resolves the correct act for boundaries at 0/10000/20000', () => {
    const b = [0, 10000, 20000];
    expect(actIndexForElapsed(0, b)).toBe(0);
    expect(actIndexForElapsed(9999, b)).toBe(0);
    expect(actIndexForElapsed(10000, b)).toBe(1);
    expect(actIndexForElapsed(25000, b)).toBe(2);
  });
});

describe('ActBannerTracker', () => {
  it('shows the banner exactly for bannerDurationMs after an act change', () => {
    const t = new ActBannerTracker({ actStartBoundariesMs: [0, 10000], bannerDurationMs: 1000 });
    expect(t.update(0).showBanner).toBe(true);
    expect(t.update(999).showBanner).toBe(true);
    expect(t.update(1000).showBanner).toBe(false);
    expect(t.update(9999).showBanner).toBe(false);
    expect(t.update(10000).showBanner).toBe(true); // act 2 just started
    expect(t.update(10999).showBanner).toBe(true);
    expect(t.update(11000).showBanner).toBe(false);
  });

  it('reset() forgets the previous act so the next update looks like a fresh start', () => {
    const t = new ActBannerTracker({ actStartBoundariesMs: [0, 10000] });
    t.update(15000);
    t.reset();
    expect(t.update(0).showBanner).toBe(true);
  });
});
