import { describe, it, expect } from 'vitest';
import { SignalNoise, adaptiveConfirmMs } from './signal-noise';
import { seededRandom } from '@/lib/testing/noise';

function gaussian(rand: () => number): number {
  return Math.sqrt(-2 * Math.log(Math.max(1e-9, rand()))) * Math.cos(2 * Math.PI * rand());
}

function feed(est: SignalNoise, fn: (t: number) => number, fromMs: number, toMs: number, stepMs = 20): void {
  for (let t = fromMs; t <= toMs; t += stepMs) est.push(fn(t), t);
}

describe('SignalNoise', () => {
  it('reports nothing until it has enough samples', () => {
    const est = new SignalNoise();
    est.push(0, 0); est.push(1, 20);
    expect(est.sigma()).toBe(0);
  });

  it('a steady ramp — a real kick rising or lowering — has no jitter', () => {
    const est = new SignalNoise();
    feed(est, (t) => t * 0.001, 0, 1000);
    expect(est.sigma()).toBeLessThan(1e-9);
  });

  it('recovers the standard deviation of white noise, ramp or no ramp', () => {
    const rand = seededRandom(7);
    for (const sigma of [0.03, 0.1, 0.25]) {
      const est = new SignalNoise(3000);
      feed(est, (t) => 0.2 * Math.sin(t / 300) + sigma * gaussian(rand), 0, 3000);
      expect(est.sigma()).toBeGreaterThan(sigma * 0.7);
      expect(est.sigma()).toBeLessThan(sigma * 1.4);
    }
  });

  it('forgets: old noise ages out of the window', () => {
    const rand = seededRandom(3);
    const est = new SignalNoise(600);
    feed(est, () => 0.3 * gaussian(rand), 0, 1000);
    expect(est.sigma()).toBeGreaterThan(0.15);
    feed(est, () => 0, 1020, 2000);
    expect(est.sigma()).toBeLessThan(1e-9);
  });

  it('reset() clears it', () => {
    const rand = seededRandom(3);
    const est = new SignalNoise();
    feed(est, () => 0.3 * gaussian(rand), 0, 1000);
    est.reset();
    expect(est.sigma()).toBe(0);
  });
});

describe('adaptiveConfirmMs', () => {
  it('keeps the normal time on a clean or lightly noisy stream and lengthens it only on a very noisy one', () => {
    expect(adaptiveConfirmMs(60, 140, 0.03, 0.16)).toBe(60);
    expect(adaptiveConfirmMs(60, 140, 0.13, 0.16)).toBe(60);
    expect(adaptiveConfirmMs(60, 140, 0.16, 0.16)).toBe(140);
    expect(adaptiveConfirmMs(60, 140, 0.4, 0.16)).toBe(140);
  });
  it('never shortens', () => {
    expect(adaptiveConfirmMs(200, 140, 0.4, 0.16)).toBe(200);
  });
});
