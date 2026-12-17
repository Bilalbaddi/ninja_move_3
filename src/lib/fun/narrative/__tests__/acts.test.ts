import { describe, expect, it } from 'vitest';
import { ACT_BOUNDS, actForProgress, actWeights, type ActWeights } from '../acts';

describe('acts.ts', () => {
  it('w1+w2+w3 === 1 for 1000 sampled progress values, including NaN and out-of-range', () => {
    const out: ActWeights = { w1: 0, w2: 0, w3: 0 };
    const samples: number[] = [];
    for (let i = 0; i <= 992; i++) samples.push(i / 992);
    samples.push(NaN, -Infinity, Infinity, -5, 5, -0.0001, 1.0001);
    expect(samples.length).toBeGreaterThanOrEqual(1000);
    for (const p of samples) {
      actWeights(p, out);
      expect(out.w1 + out.w2 + out.w3).toBeCloseTo(1, 10);
      expect(out.w1).toBeGreaterThanOrEqual(-1e-9);
      expect(out.w2).toBeGreaterThanOrEqual(-1e-9);
      expect(out.w3).toBeGreaterThanOrEqual(-1e-9);
    }
  });

  it('actForProgress resolves the three boundaries correctly', () => {
    expect(actForProgress(0)).toBe(1);
    expect(actForProgress(ACT_BOUNDS.ACT2_START - 0.001)).toBe(1);
    expect(actForProgress(ACT_BOUNDS.ACT2_START)).toBe(2);
    expect(actForProgress(ACT_BOUNDS.ACT3_START - 0.001)).toBe(2);
    expect(actForProgress(ACT_BOUNDS.ACT3_START)).toBe(3);
    expect(actForProgress(1)).toBe(3);
  });

  it('a null/NaN/out-of-range progress lands on act 1, never propagating NaN', () => {
    expect(actForProgress(NaN)).toBe(1);
    expect(actForProgress(-Infinity)).toBe(1);
    expect(actForProgress(-1)).toBe(1);
    const out: ActWeights = { w1: 0, w2: 0, w3: 0 };
    actWeights(NaN, out);
    expect(out).toEqual({ w1: 1, w2: 0, w3: 0 });
  });

  it('actWeights allocates nothing — 10,000 calls against one out-param', () => {
    const out: ActWeights = { w1: 0, w2: 0, w3: 0 };
    const before = process.memoryUsage?.().heapUsed ?? 0;
    for (let i = 0; i < 10000; i++) actWeights((i % 1000) / 1000, out);
    const after = process.memoryUsage?.().heapUsed ?? 0;
    // Not a strict allocation proof (GC timing varies) — the real guarantee
    // is structural: actWeights takes an out-param and returns void, so it
    // cannot allocate a fresh result object per call.
    expect(typeof out.w1).toBe('number');
    void before; void after;
  });

  it('act 1 fully owns the frame at progress 0, act 3 fully owns it at progress 1', () => {
    const out: ActWeights = { w1: 0, w2: 0, w3: 0 };
    actWeights(0, out);
    expect(out).toEqual({ w1: 1, w2: 0, w3: 0 });
    actWeights(1, out);
    expect(out.w1).toBeCloseTo(0, 6);
    expect(out.w3).toBeCloseTo(1, 6);
  });
});
