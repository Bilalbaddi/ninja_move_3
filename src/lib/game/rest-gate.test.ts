import { describe, it, expect } from 'vitest';
import { RestGate } from './rest-gate';

const cfg = { target: 0.35, absTol: 0.12, restFloor: -0.12 };

/** Feeds a piecewise-linear path at 20 ms steps; returns the last time. Each
 *  segment is [durationMs, valueAtEnd]; the first segment's value is the start. */
function drive(gate: RestGate, path: [number, number][], startMs = 0): number {
  let t = startMs;
  for (let i = 1; i < path.length; i++) {
    const [, v0] = path[i - 1];
    const [d1, v1] = path[i];
    const steps = Math.max(1, Math.round(d1 / 20));
    for (let s = 1; s <= steps; s++) { t += 20; gate.update(v0 + ((v1 - v0) * s) / steps, t); }
  }
  return t;
}

/** A rep: rise past the target, the engine credits the reach, hold, come back. */
function rep(gate: RestGate, rest: number, peak: number, t0: number): number {
  let t = drive(gate, [[0, rest], [400, peak]], t0);
  gate.consume();
  t = drive(gate, [[0, peak], [200, peak]], t);
  return t;
}

describe('RestGate', () => {
  it('starts armed', () => {
    expect(new RestGate(cfg).armed).toBe(true);
  });

  it('a crossing alone does not disarm it: a movement already under way when its cue lands is still that cue\'s rep', () => {
    const g = new RestGate(cfg);
    drive(g, [[0, 0], [400, 0.6], [400, 0.6]]);
    expect(g.armed).toBe(true);
  });

  it('consume() — the engine crediting the reach — disarms it, once', () => {
    const g = new RestGate(cfg);
    drive(g, [[0, 0], [400, 0.6]]);
    g.consume();
    expect(g.armed).toBe(false);
    g.consume(); // a second consume is a no-op
    expect(g.armed).toBe(false);
  });

  it('re-arms between cues with no rep active — it only needs frames', () => {
    const g = new RestGate(cfg);
    const t = rep(g, 0, 0.5, 0);
    drive(g, [[0, 0.5], [400, 0.02]], t);
    expect(g.armed).toBe(true);
  });

  it('a patient resting inside the absolute tolerance behaves as before', () => {
    const g = new RestGate(cfg);
    rep(g, 0, 0.6, 0);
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
    for (let n = 0; n < 3; n++) {
      t = rep(g, 0.3, 0.65, t);
      expect(g.armed).toBe(false);
      t = drive(g, [[0, 0.65], [800, 0.3]], t);
      expect(g.armed).toBe(true);
    }
  });

  it('never re-arms while still above the target, however elevated the baseline', () => {
    const g = new RestGate(cfg);
    let t = drive(g, [[0, 0.3], [600, 0.3]]);
    t = rep(g, 0.3, 0.7, t);
    for (let i = 0; i < 100; i++) { t += 20; g.update(0.36 + 0.005 * Math.sin(i), t); expect(g.armed).toBe(false); }
  });

  it('does not chatter: once armed it stays armed until a crossing is consumed', () => {
    const g = new RestGate(cfg);
    let t = rep(g, 0, 0.6, 0);
    t = drive(g, [[0, 0.6], [400, 0.05]], t);
    expect(g.armed).toBe(true);
    for (let i = 0; i < 60; i++) { t += 20; g.update(0.05 + 0.2 * Math.abs(Math.sin(i)), t); expect(g.armed).toBe(true); }
  });

  it('knees held up and bounced never re-arm', () => {
    const g = new RestGate(cfg);
    let t = 0;
    g.update(0.8, t);
    g.consume();
    for (let i = 0; i < 400; i++) { t += 20; g.update(0.8 + 0.08 * Math.sin(i / 3), t); }
    expect(g.armed).toBe(false);
  });

  it('a signal below the rest floor is not rest', () => {
    const g = new RestGate(cfg);
    rep(g, 0, 0.6, 0);
    g.update(-0.5, 2000);
    expect(g.armed).toBe(false);
    g.update(-0.05, 2020);
    expect(g.armed).toBe(true);
  });

  it('reset() restores the initial state', () => {
    const g = new RestGate(cfg);
    rep(g, 0, 0.6, 0);
    expect(g.armed).toBe(false);
    g.reset();
    expect(g.armed).toBe(true);
  });
});
