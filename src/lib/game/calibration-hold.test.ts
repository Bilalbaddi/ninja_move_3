import { describe, it, expect } from 'vitest';
import { HoldTracker, PointAverager, PointSmoother } from './calibration-hold';

describe('HoldTracker', () => {
  it('completes after confirmMs of unbroken passes', () => {
    const h = new HoldTracker(700, 250);
    let last = h.update(0, true);
    for (let t = 50; t <= 700; t += 50) last = h.update(t, true);
    expect(last.done).toBe(true);
    expect(last.frac).toBe(1);
  });

  it('a single failing frame does not reset the hold, but a sustained failure does', () => {
    const h = new HoldTracker(700, 250);
    h.update(0, true);
    h.update(33, true);
    const blip = h.update(66, false);
    expect(blip.broke).toBe(false);
    expect(h.holding).toBe(true);
    // Passing again clears the failure run, so the same hold carries on…
    h.update(99, true);
    expect(h.update(700, true).done).toBe(true);

    const g = new HoldTracker(700, 250);
    g.update(0, true);
    g.update(100, false);
    const broke = g.update(400, false); // > 250 ms of failure
    expect(broke.broke).toBe(true);
    expect(g.holding).toBe(false);
    expect(g.update(433, true).frac).toBeLessThan(0.1); // starts over
  });

  it('never reports done on a failing frame, and does nothing before a hold has started', () => {
    const h = new HoldTracker(100, 250);
    expect(h.update(0, false)).toEqual({ frac: 0, done: false, broke: false });
    h.update(10, true);
    expect(h.update(200, false).done).toBe(false);
  });
});

describe('PointSmoother', () => {
  it('is the identity on a constant input and averages noise down', () => {
    const s = new PointSmoother<'a'>();
    for (let t = 0; t < 10; t++) expect(s.update(t * 33, { a: { x: 0.5, y: 0.25 } }).a).toEqual({ x: 0.5, y: 0.25 });
    const n = new PointSmoother<'a'>();
    let worst = 0;
    for (let t = 0; t < 200; t++) {
      const v = n.update(t * 33, { a: { x: 0.5 + (t % 2 ? 0.05 : -0.05), y: 0 } }).a.x;
      if (t > 5) worst = Math.max(worst, Math.abs(v - 0.5));
    }
    expect(worst).toBeLessThan(0.05); // strictly less than the raw excursion
  });

  it('a long gap in samples resets toward the fresh value (no stale blending)', () => {
    const s = new PointSmoother<'a'>();
    s.update(0, { a: { x: 0, y: 0 } });
    expect(s.update(5000, { a: { x: 1, y: 1 } }).a.x).toBeGreaterThan(0.99);
  });
});

describe('PointAverager', () => {
  it('returns the mean of what was added, and the fallback when nothing was', () => {
    const a = new PointAverager<'p'>();
    expect(a.mean({ p: { x: 9, y: 9 } })).toEqual({ p: { x: 9, y: 9 } });
    a.add({ p: { x: 0, y: 0 } });
    a.add({ p: { x: 2, y: 4 } });
    expect(a.mean({ p: { x: 9, y: 9 } }).p).toEqual({ x: 1, y: 2 });
    a.reset();
    expect(a.count).toBe(0);
  });
});
