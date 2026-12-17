import { describe, expect, it } from 'vitest';
import { TurnTracker, type TurnEvent, type TurnSpec } from './kathak-turn';
import { TEST_ASPECT, TEST_LL, TEST_SW_LL, kathakBody } from './kathak-test-body';

const FRAME = 33;

function spec(over: Partial<TurnSpec> = {}): TurnSpec {
  return {
    goAt: 0, called: 'left', quarters: 2, startFacing: 'front',
    LL: TEST_LL, SW0: TEST_SW_LL * TEST_LL, aspect: TEST_ASPECT, leftDir: 1, ...over,
  };
}

/** Runs an angle-over-time script through a tracker; returns the events. */
function run(tr: TurnTracker, angleAt: (t: number) => number, until: number, leftDir: 1 | -1 = 1): TurnEvent[] {
  const ev: TurnEvent[] = [];
  for (let t = 0; t <= until; t += FRAME) ev.push(...tr.step(t, kathakBody({ angle: angleAt(t), leftDir }), 0));
  return ev;
}

/** Rotate from 0 to `to` degrees at `rate` degrees per second, starting at `from` ms. */
const ramp = (to: number, rate = 45, from = 500) => (t: number) =>
  Math.sign(to) * Math.min(Math.abs(to), Math.max(0, ((t - from) / 1000) * rate));

describe('kathak turn tracker', () => {
  it('a half turn gives two quarters and arrives with the face hidden, timed square to square', () => {
    const tr = new TurnTracker(spec());
    const ev = run(tr, ramp(180), 6000);
    expect(tr.quarters).toBe(2);
    expect(tr.arrived).toBe(true);
    expect(tr.arrivalFace).toBe('hidden');
    expect(ev.filter(e => e.kind === 'quarter')).toHaveLength(2);
    // 18 degrees past square to 18 degrees short of square at 45 degrees a second.
    expect(Math.abs((tr.turnSec() ?? 0) - 3.2)).toBeLessThanOrEqual(0.2);
  });

  it('a full turn gives four quarters and arrives with the face seen', () => {
    const tr = new TurnTracker(spec({ quarters: 4 }));
    run(tr, ramp(360), 10000);
    expect(tr.quarters).toBe(4);
    expect(tr.arrived).toBe(true);
    expect(tr.arrivalFace).toBe('seen');
  });

  it('a rotation to 60 degrees and back gains no quarter', () => {
    const tr = new TurnTracker(spec());
    run(tr, t => (t < 500 ? 0 : t < 1833 ? ((t - 500) / 1000) * 45 : Math.max(0, 60 - ((t - 1833) / 1000) * 45)), 5000);
    expect(tr.started).toBe(true);
    expect(tr.quarters).toBe(0);
    expect(tr.arrived).toBe(false);
  });

  for (const leftDir of [1, -1] as const) {
    it(`reads the direction from the nose for both sides (left at ${leftDir > 0 ? 'larger' : 'smaller'} x)`, () => {
      const l = new TurnTracker(spec({ called: 'right', leftDir }));
      run(l, ramp(180), 2500, leftDir);
      expect(l.direction).toBe('left');
      const r = new TurnTracker(spec({ called: 'left', leftDir }));
      run(r, ramp(-180), 2500, leftDir);
      expect(r.direction).toBe('right');
    });
  }

  it('a body that holds side-on for three seconds is stopped mid-turn, at one quarter', () => {
    const tr = new TurnTracker(spec());
    const ev = run(tr, ramp(90), 2500 + 3000);
    const stall = ev.find(e => e.kind === 'stall');
    expect(stall).toEqual({ kind: 'stall', quarters: 1 });
  });

  it('is not stalled just under the stall time', () => {
    const tr = new TurnTracker(spec());
    // Side-on from 2.5 s; the last change of quarter is near 2.0 s.
    const ev = run(tr, ramp(90), 2000 + 2400);
    expect(ev.some(e => e.kind === 'stall')).toBe(false);
  });
});

describe('kathak turn tracker · full turns (Level 2)', () => {
  it('a full turn gives four quarters, arrives facing, timed square to square', () => {
    const tr = new TurnTracker(spec({ quarters: 4 }));
    const ev = run(tr, ramp(360), 10000);
    expect(ev.filter(e => e.kind === 'quarter')).toHaveLength(4);
    expect(tr.arrived).toBe(true);
    expect(tr.arrivalFace).toBe('seen');
    // 18 degrees past square to 18 degrees short of square at 45 degrees a second.
    expect(Math.abs((tr.turnSec() ?? 0) - 7.2)).toBeLessThanOrEqual(0.2);
  });

  it('passing the back-to-the-camera point without stopping does not arrive early', () => {
    const tr = new TurnTracker(spec({ quarters: 4 }));
    // At 45 degrees a second from 0.5 s, the back is to the camera at 4.5 s; stop the run at 6 s (247 degrees).
    run(tr, ramp(360), 6000);
    expect(tr.quarters).toBe(2);
    expect(tr.arrived).toBe(false);
  });

  it('a full turn that holds with the back to the camera for three seconds stalls at two quarters', () => {
    const tr = new TurnTracker(spec({ quarters: 4 }));
    const ev = run(tr, t => (t < 4500 ? ramp(180)(t) : t < 7500 ? 180 : 180 + ((t - 7500) / 1000) * 45), 8500);
    expect(ev.find(e => e.kind === 'stall')).toEqual({ kind: 'stall', quarters: 2 });
    expect(tr.arrived).toBe(false);
  });
});
