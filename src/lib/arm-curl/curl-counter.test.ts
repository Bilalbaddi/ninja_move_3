import { describe, expect, it } from 'vitest';
import { CurlCounter, DOWN_MAX_DEG, DOWN_MIN_DEG, LOST_REP_MS, downDegFor, type CurlEvent } from './curl-counter';
import { elbowAngleDeg, facingOf, nearSide, trunkLeanDeg, upperArmDeg } from './curl-geometry';
import { seatedLandmarks } from './curl-test-body';

const REST = { restAngle: 168, restUpperArm: 3, restLean: 0 };

/** Feed angles at 30 fps, linearly between the given points; returns the events. */
function run(counter: CurlCounter, path: number[], opts: { upperArm?: (i: number) => number; lean?: number; stepMs?: number; t0?: number } = {}): { events: CurlEvent[]; t: number } {
  const events: CurlEvent[] = [];
  let t = opts.t0 ?? 0;
  let k = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const steps = Math.max(1, Math.round(Math.abs(b - a) / 6));
    for (let s = 0; s < steps; s++) {
      const angle = a + ((b - a) * s) / steps;
      t += opts.stepMs ?? 33;
      const ev = counter.update(t, { angle, upperArm: opts.upperArm ? opts.upperArm(k) : 5, lean: opts.lean ?? 0 });
      k++;
      if (ev) events.push(ev);
    }
  }
  const last = counter.update(t + 33, { angle: path[path.length - 1], upperArm: 5, lean: opts.lean ?? 0 });
  if (last) events.push(last);
  return { events, t: t + 33 };
}

describe('Arm Curl counter', () => {
  it('sets "straight" from the arm at rest, between 135° and 150°', () => {
    expect(downDegFor(168)).toBe(DOWN_MAX_DEG);
    expect(downDegFor(158)).toBe(143);
    expect(downDegFor(120)).toBe(DOWN_MIN_DEG);
    expect(downDegFor(Number.NaN)).toBe(DOWN_MAX_DEG);
  });

  it('counts a full curl the moment it reaches full bend, once per curl', () => {
    const c = new CurlCounter(REST);
    const { events } = run(c, [168, 40, 168, 40, 168, 45, 168]);
    expect(events.map(e => e.kind)).toEqual(['pour', 'pour', 'pour']);
    expect(c.counts().pours).toBe(3);
    expect(c.counts().deepest).toBeLessThanOrEqual(45);
  });

  it('a lift that stops part way is a half lift (a dribble), not a curl', () => {
    const c = new CurlCounter(REST);
    const { events } = run(c, [168, 100, 168]);
    expect(events.map(e => e.kind)).toEqual(['dribble']);
    expect(c.counts().pours).toBe(0);
    expect(c.counts().dribbles).toBe(1);
  });

  it('a small wobble of the arm is neither a curl nor a half lift', () => {
    const c = new CurlCounter(REST);
    const { events } = run(c, [168, 128, 168]);
    expect(events).toEqual([]);
  });

  it('a swinging upper arm on the way up is a splash, not a pour', () => {
    const c = new CurlCounter(REST);
    const { events } = run(c, [168, 40, 168], { upperArm: k => (k > 4 ? 55 : 5) });
    expect(events.map(e => e.kind)).toEqual(['splash']);
    expect(events[0].swing).toBe('elbow');
    expect(c.counts().pours).toBe(0);
    expect(c.counts().splashes).toBe(1);
  });

  it('rocking the trunk is a splash too', () => {
    const c = new CurlCounter(REST);
    const { events } = run(c, [168, 40, 168], { lean: -26 });
    expect(events[0]?.kind).toBe('splash');
    expect(events[0]?.swing).toBe('rock');
  });

  it('the arm must come back down straight before the next curl counts', () => {
    const c = new CurlCounter(REST);
    const { events } = run(c, [168, 40, 120, 40, 168]);
    expect(events.map(e => e.kind)).toEqual(['pour', 'shortBottom']);
    expect(c.counts().pours).toBe(1);
  });

  it('a curl more than halfway up when the time ends counts; less than halfway does not', () => {
    const a = new CurlCounter(REST);
    const r = run(a, [168, 40, 168, 100]);
    expect(a.finish(r.t)?.kind).toBe('late');
    expect(a.counts().pours).toBe(2);
    expect(a.counts().late).toBe(1);

    const b = new CurlCounter(REST);
    const r2 = run(b, [168, 128]);
    expect(b.finish(r2.t)).toBeNull();
    expect(b.counts().pours).toBe(0);
  });

  it('a curl already counted at full bend is not counted again at the end', () => {
    const c = new CurlCounter(REST);
    const r = run(c, [168, 40, 90]);
    expect(c.finish(r.t)).toBeNull();
    expect(c.counts().pours).toBe(1);
  });

  it('an arm lost from sight mid-curl drops the curl; the next one starts from straight', () => {
    const c = new CurlCounter(REST);
    let { t } = run(c, [168, 110]);
    for (let i = 0; i < Math.ceil(LOST_REP_MS / 33) + 2; i++) {
      t += 33;
      c.update(t, null);
    }
    expect(c.phase).toBe('unknown');
    // Seen again already bent: nothing counts until the arm is straight.
    const r = run(c, [100, 40, 168, 40, 168], { t0: t });
    expect(r.events.map(e => e.kind)).toEqual(['pour']);
  });

  it('starts unknown: a bent arm at the start is not a curl', () => {
    const c = new CurlCounter(REST);
    const { events } = run(c, [60, 40, 60]);
    expect(events).toEqual([]);
    expect(c.phase).toBe('unknown');
  });
});

describe('Arm Curl geometry, seen side-on', () => {
  const A = 1280 / 720;
  for (const facing of [1, -1] as const) {
    it(`reads the elbow, the upper arm, the lean and the facing (facing ${facing})`, () => {
      const near = facing === 1 ? 'right' : 'left';
      const lm = seatedLandmarks({ hipX: 0.5, hipY: 0.76, TR: 0.32, aspect: A, facing, near, elbowDeg: 90, upperArmDeg: 20, leanDeg: 8 });
      expect(nearSide(lm)).toBe(near);
      expect(facingOf(lm, A, near)).toBe(facing);
      expect(elbowAngleDeg(lm, A, near)).toBeCloseTo(90, 0);
      expect(upperArmDeg(lm, A, near, facing)).toBeCloseTo(20, 0);
      expect(trunkLeanDeg(lm, A, near, facing)).toBeCloseTo(8, 0);
    });
  }
});
