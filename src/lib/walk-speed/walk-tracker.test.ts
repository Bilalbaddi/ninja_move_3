import { describe, expect, it } from 'vitest';
import { WalkTracker, STOP_SPEED_MPS } from './walk-tracker';

/** Feed a walk at `mps` from s0 to s1 at `fps`; `hide(s)` true = that sample unseen. */
function walk(tr: WalkTracker, opts: { mps: number; s0: number; s1: number; fps?: number; t0?: number; hide?: (s: number, t: number) => boolean }) {
  const fps = opts.fps ?? 30;
  const dt = 1000 / fps;
  const perMs = opts.mps / 4 / 1000; // s per ms
  let t = opts.t0 ?? 0;
  let s = opts.s0;
  const events = [];
  while (s <= opts.s1) {
    events.push(...tr.push(t, opts.hide?.(s, t) ? null : s));
    t += dt;
    s += perMs * dt;
  }
  return { events, t };
}

describe('WalkTracker', () => {
  it('times a steady walk between the lines to within a frame', () => {
    const tr = new WalkTracker();
    walk(tr, { mps: 1.2, s0: -0.3, s1: 1.3 });
    expect(tr.cross1?.seen).toBe(true);
    expect(tr.cross2?.seen).toBe(true);
    expect(tr.timeSec).toBeCloseTo(4 / 1.2, 1);
    expect(tr.stops).toBe(0);
  });

  it('is exact at 15 frames a second too (crossings are interpolated)', () => {
    const tr = new WalkTracker();
    walk(tr, { mps: 0.9, s0: -0.3, s1: 1.3, fps: 15 });
    expect(Math.abs((tr.timeSec ?? 0) - 4 / 0.9)).toBeLessThan(0.05);
  });

  it('estimates line 1 when the walker comes into view just past it, and flags it not seen', () => {
    const tr = new WalkTracker();
    walk(tr, { mps: 1.2, s0: -0.3, s1: 1.3, hide: s => s < 0.06 });
    expect(tr.cross1).not.toBeNull();
    expect(tr.cross1?.seen).toBe(false);
    expect(Math.abs((tr.timeSec ?? 0) - 4 / 1.2)).toBeLessThan(0.12);
  });

  it('does not invent line 1 for a walker first seen far past it', () => {
    const tr = new WalkTracker();
    walk(tr, { mps: 1.2, s0: -0.3, s1: 1.3, hide: s => s < 0.4 });
    expect(tr.cross1).toBeNull();
    expect(tr.missedLine1).toBe(true);
  });

  it('estimates line 2 when the walker leaves the picture just short of it', () => {
    const tr = new WalkTracker();
    const { t } = walk(tr, { mps: 1.2, s0: -0.3, s1: 1.3, hide: s => s > 0.93 });
    for (let k = 1; k < 40; k++) tr.push(t + k * 33, null);
    expect(tr.cross2?.seen).toBe(false);
    expect(Math.abs((tr.timeSec ?? 0) - 4 / 1.2)).toBeLessThan(0.12);
  });

  it('counts a stop in the middle and keeps the time', () => {
    const tr = new WalkTracker();
    let t = 0;
    let s = -0.3;
    const per = 1.2 / 4 / 1000;
    while (s < 0.5) { tr.push(t, s); t += 33; s += per * 33; }
    for (let k = 0; k < 45; k++) { tr.push(t, s + (k % 2 ? 0.002 : -0.002)); t += 33; } // ~1.5 s standing
    while (s <= 1.3) { tr.push(t, s); t += 33; s += per * 33; }
    expect(tr.stops).toBe(1);
    expect(tr.timeSec).toBeGreaterThan(4 / 1.2 + 1.2);
  });

  it('a slow but steady walk is not a stop', () => {
    const tr = new WalkTracker();
    walk(tr, { mps: STOP_SPEED_MPS * 2.2, s0: -0.1, s1: 1.1 });
    expect(tr.stops).toBe(0);
    expect(tr.timeSec).not.toBeNull();
  });

  it('turning back past line 1 abandons the walk', () => {
    const tr = new WalkTracker();
    const events = [];
    let t = 0;
    for (let s = -0.3; s < 0.4; s += 0.01) { events.push(...tr.push(t, s)); t += 33; }
    for (let s = 0.4; s > -0.4; s -= 0.01) { events.push(...tr.push(t, s)); t += 33; }
    expect(events.some(e => e.type === 'turnedBack')).toBe(true);
    expect(tr.cross1).toBeNull();
  });

  it('a step onto line 1 and back is not a crossing', () => {
    const tr = new WalkTracker();
    let t = 0;
    for (let s = -0.2; s < 0.04; s += 0.005) { tr.push(t, s); t += 33; }
    for (let s = 0.04; s > -0.2; s -= 0.005) { tr.push(t, s); t += 33; }
    expect(tr.cross1).toBeNull();
  });

  it('keeps the longest tracking gap between the lines', () => {
    const tr = new WalkTracker();
    walk(tr, { mps: 1.2, s0: -0.3, s1: 1.3, hide: s => s > 0.4 && s < 0.6 });
    expect(tr.maxGapMs).toBeGreaterThan(600);
    expect(tr.timeSec).not.toBeNull();
  });
});
