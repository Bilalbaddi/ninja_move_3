import { describe, it, expect } from 'vitest';
import { SpringSmoother2D } from './smoothing';

describe('SpringSmoother2D', () => {
  it('snaps to the first target immediately (no lag on the very first sample)', () => {
    const s = new SpringSmoother2D();
    expect(s.update(10, 20, 16)).toEqual({ x: 10, y: 20 });
  });

  it('lags behind a moving target rather than teleporting to it', () => {
    const s = new SpringSmoother2D();
    s.update(0, 0, 16);
    const pos = s.update(100, 0, 16);
    expect(pos.x).toBeGreaterThan(0);
    expect(pos.x).toBeLessThan(100);
  });

  it('eventually converges to a held target over enough frames', () => {
    const s = new SpringSmoother2D();
    s.update(0, 0, 16);
    let pos = { x: 0, y: 0 };
    for (let i = 0; i < 120; i++) pos = s.update(50, 50, 16);
    expect(pos.x).toBeCloseTo(50, 0);
    expect(pos.y).toBeCloseTo(50, 0);
  });

  it('reset() makes the next update snap immediately again, with no leftover velocity', () => {
    const s = new SpringSmoother2D();
    s.update(0, 0, 16);
    s.update(100, 0, 16); // builds up velocity mid-flight
    s.reset();
    expect(s.update(5, 5, 16)).toEqual({ x: 5, y: 5 });
  });

  it('a huge dt (e.g. after a tab-hidden gap) never produces a NaN or an unbounded jump', () => {
    const s = new SpringSmoother2D();
    s.update(0, 0, 16);
    const pos = s.update(10, 10, 10 * 60 * 1000); // 10 minutes in one step
    expect(Number.isFinite(pos.x)).toBe(true);
    expect(Number.isFinite(pos.y)).toBe(true);
  });
});
