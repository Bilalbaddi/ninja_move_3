import { describe, it, expect } from 'vitest';
import { emaAlpha, EMA_REFERENCE_MS } from './smoothing';

describe('emaAlpha', () => {
  it('is exactly the base weight at or above the 30 fps reference rate', () => {
    for (const dt of [5, 16, 20, 33, EMA_REFERENCE_MS]) expect(emaAlpha(0.5, dt)).toBe(0.5);
  });
  it('rises as frames get slower, so the filter keeps the same time constant', () => {
    const a24 = emaAlpha(0.5, 1000 / 24);
    const a12 = emaAlpha(0.5, 1000 / 12);
    const a8 = emaAlpha(0.5, 1000 / 8);
    expect(a24).toBeGreaterThan(0.5);
    expect(a12).toBeGreaterThan(a24);
    expect(a8).toBeGreaterThan(a12);
    expect(a8).toBeLessThan(1);
    // Two 30 fps steps of weight 0.5 leave 0.25 of the old value; one 15 fps step must match.
    expect(1 - emaAlpha(0.5, 2 * EMA_REFERENCE_MS)).toBeCloseTo(0.25, 10);
  });
  it('never smooths more than the base, and tolerates a non-positive gap', () => {
    expect(emaAlpha(0.5, 0)).toBe(0.5);
    expect(emaAlpha(0.5, -10)).toBe(0.5);
    expect(emaAlpha(0.5, NaN)).toBe(0.5);
  });
});
