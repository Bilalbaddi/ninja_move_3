import { describe, it, expect } from 'vitest';
import { RestGate } from './rest-gate';

const cfg = { target: 0.35, absTol: 0.12, restFloor: -0.12, confirmMs: 60 };

/** Feeds a piecewise-linear path at 20 ms steps; returns the gate. */
function drive(gate: RestGate, path: [number, number][], startMs = 0): number {
  let t = startMs;
  for (let i = 1; i < path.length; i++) {
    const [d0, v0] = path[i - 1];
    const [d1, v1] = path[i];
    void d0;
    const steps = Math.max(1, Math.round(d1 / 20));
    for (let s = 1; s <= steps; s++) { t += 20; gate.update(v0 + ((v1 - v0) * s) / steps, t); }
  }
  return t;
}

describe('RestGate', () => {
  it('starts armed', () => {
    const g = new RestGate(cfg);
    expect(g.armed).toBe(true);
    expect(g.reachable).toBe(true);
  });

  it('disarms only after a sustained crossing, and reports it reachable on that frame', () => {
    const g = new RestGate(cfg);
    g.update(0, 0);
    g.update(0.4, 20);
    expect(g.armed).toBe(true);
    g.update(0.4, 40);
    g.update(0.4, 60);
    expect(g.armed).toBe(true);
    g.update(0.4, 80); // 60 ms above target
    expect(g.armed).toBe(false);
    expect(g.reachable).toBe(true);
    g.update(0.4, 100);
    expect(g.reachable).toBe(false);
  });

  it('a one-frame spike does not disarm', () => {
    const g = new RestGate(cfg);
    g.update(0, 0); g.update(0.6, 20); g.update(0, 40); g.update(0.6, 60); g.update(0, 80);
    expect(g.armed).toBe(true);
  });

  it('re-arms between cues with no rep active — it only needs frames', () => {
    const g = new RestGate(cfg);
    drive(g, [[0, 0], [400, 0.5], [200, 0.5], [400, 0.02]]);
    expect(g.armed).toBe(true);
  });

  it('a patient resting at the absolute tolerance edge behaves as before', () => {
    const g = new RestGate(cfg);
    drive(g, [[0, 0], [400, 0.6], [200, 0.6]]);
    expect(g.armed).toBe(false);
    g.update(0.13, 1000); // just above the absolute tolerance
    expect(g.armed).toBe(false);
    g.update(0.12, 1020);
    expect(g.armed).toBe(true);
  });

  it('a patient who rests far above the absolute tolerance can still re-arm (the lockout)', () => {
    const g = new RestGate(cfg);
    // Rests at 0.30 (86% of target, 2.5x the absolute tolerance), kicks up to 0.65.
    let t = drive(g, [[0, 0.3], [1000, 0.3]]);
    t = drive(g, [[0, 0.3], [400, 0.65], [200, 0.65]], t);
    expect(g.armed).toBe(false);
    t = drive(g, [[0, 0.65], [800, 0.3]], t);
    expect(g.armed).toBe(true);
    // ...and it can go again.
    t = drive(g, [[0, 0.3], [400, 0.65], [200, 0.65]], t);
    expect(g.armed).toBe(false);
    drive(g, [[0, 0.65], [800, 0.3]], t);
    expect(g.armed).toBe(true);
  });

  it('never re-arms while still above the target, however elevated the baseline', () => {
    const g = new RestGate(cfg);
    let t = drive(g, [[0, 0.3], [600, 0.3]]);
    t = drive(g, [[0, 0.3], [400, 0.7], [200, 0.7]], t);
    expect(g.armed).toBe(false);
    for (let i = 0; i < 100; i++) { t += 20; g.update(0.36 + 0.005 * Math.sin(i), t); expect(g.armed).toBe(false); }
  });

  it('does not chatter: once armed it stays armed until the target is crossed again', () => {
    const g = new RestGate(cfg);
    let t = drive(g, [[0, 0], [400, 0.6], [200, 0.6], [400, 0.05]]);
    expect(g.armed).toBe(true);
    for (let i = 0; i < 60; i++) { t += 20; g.update(0.05 + 0.2 * Math.abs(Math.sin(i)), t); expect(g.armed).toBe(true); }
  });

  it('knees held up and bounced never re-arm', () => {
    const g = new RestGate(cfg);
    let t = 0;
    for (let i = 0; i < 400; i++) { t += 20; g.update(0.8 + 0.08 * Math.sin(i / 3), t); }
    expect(g.armed).toBe(false);
  });

  it('a signal below the rest floor is not rest', () => {
    const g = new RestGate(cfg);
    drive(g, [[0, 0], [400, 0.6], [200, 0.6]]);
    g.update(-0.5, 2000);
    expect(g.armed).toBe(false);
    g.update(-0.05, 2020);
    expect(g.armed).toBe(true);
  });

  it('blind() breaks a crossing run', () => {
    const g = new RestGate(cfg);
    g.update(0, 0); g.update(0.5, 20); g.update(0.5, 40); g.blind(); g.update(0.5, 60); g.update(0.5, 80);
    expect(g.armed).toBe(true);
  });

  it('reset() restores the initial state', () => {
    const g = new RestGate(cfg);
    drive(g, [[0, 0], [400, 0.6], [200, 0.6]]);
    expect(g.armed).toBe(false);
    g.reset();
    expect(g.armed).toBe(true);
  });
});
