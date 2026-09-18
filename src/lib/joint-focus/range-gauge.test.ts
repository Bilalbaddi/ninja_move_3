import { describe, it, expect } from 'vitest';
import { rangeGaugePercent } from './range-gauge';

describe('rangeGaugePercent', () => {
  it('maps 0 to 0% and the target value to 100%', () => {
    expect(rangeGaugePercent(0, 0.35)).toBe(0);
    expect(rangeGaugePercent(0.35, 0.35)).toBe(100);
  });

  it('clamps above target rather than exceeding 100', () => {
    expect(rangeGaugePercent(0.7, 0.35)).toBe(100);
  });

  it('clamps below zero (e.g. a negative signal) to 0', () => {
    expect(rangeGaugePercent(-0.1, 0.35)).toBe(0);
  });

  it('returns null (never NaN) for missing input', () => {
    expect(rangeGaugePercent(undefined, 0.35)).toBeNull();
  });

  it('returns null (never NaN) for a NaN input', () => {
    expect(rangeGaugePercent(NaN, 0.35)).toBeNull();
  });

  it('returns null for a non-positive target rather than dividing by zero', () => {
    expect(rangeGaugePercent(0.1, 0)).toBeNull();
  });
});
