import { describe, it, expect } from 'vitest';
import { IDX } from './stapu-geometry';
import { stapuBody } from './stapu-test-body';
import {
  HOP_BOX_LL, HOP_HOLD_MS, RECENTRE_MS, SteadyDetector, StapuHopMachine, hopCourtFits, hopTrackingUnsure,
  type HopEvent, type HopFrame,
} from './stapu-hops';

const STEP = 33;

/** A hand-cranked machine: every frame is a copy of `base` with overrides. */
function rig(opts: { fits?: (c: number) => boolean } = {}) {
  const m = new StapuHopMachine(opts);
  m.startLeg();
  let t = 0;
  const events: HopEvent[] = [];
  const base: HopFrame = {
    t: 0, hopX: 0, hopLift: 0, hopAtFloor: true, freeAtFloor: false, freeVis: 1, hipX: 0, handsOnHips: true,
  };
  const feed = (ms: number, over: Partial<HopFrame> | ((tl: number) => Partial<HopFrame>) = {}) => {
    const start = t;
    const end = t + ms;
    while (t < end) {
      t += STEP;
      const o = typeof over === 'function' ? over(t - start) : over;
      events.push(...m.step({ ...base, ...o, t }));
    }
  };
  return { m, feed, events, now: () => t };
}

/** Stand on one leg at the centre until the box lights. */
function light(r: ReturnType<typeof rig>) {
  r.feed(800, { hopX: 0 });
  expect(r.m.phase).toBe('lit');
}

/** Hop to `x` (LL): two lifted frames on the way, then planted there. */
function hopTo(r: ReturnType<typeof rig>, from: number, x: number) {
  r.feed(100, tl => ({ hopX: from + (x - from) * Math.min(1, tl / 100), hopLift: 0.12, hopAtFloor: false, hipX: from + (x - from) * Math.min(1, tl / 100) }));
}

describe('stapu hop machine: landing', () => {
  it('a landing inside the zone at floor level for 80 ms sets t0', () => {
    const r = rig();
    light(r);
    hopTo(r, 0, HOP_BOX_LL);
    const before = r.now();
    r.feed(150, { hopX: HOP_BOX_LL, hipX: HOP_BOX_LL });
    expect(r.m.phase).toBe('hold');
    expect(r.m.t0).toBeGreaterThan(before);
    expect(r.m.t0).toBeLessThanOrEqual(before + STEP);
    expect(r.events.some(e => e.kind === 'landed')).toBe(true);
  });

  it('a landing 0.2 short of the box centre does not', () => {
    const r = rig();
    light(r);
    hopTo(r, 0, HOP_BOX_LL - 0.2);
    r.feed(150, { hopX: HOP_BOX_LL - 0.2, hopAtFloor: false, hipX: 0.3 });
    expect(r.m.t0).toBeNull();
    expect(r.events.some(e => e.kind === 'landed')).toBe(false);
  });
});

describe('stapu hop machine: time to steady', () => {
  function landAndHold(hip: (tl: number) => number) {
    const r = rig();
    light(r);
    hopTo(r, 0, HOP_BOX_LL);
    r.feed(HOP_HOLD_MS + 200, tl => ({ hopX: HOP_BOX_LL, hipX: HOP_BOX_LL + hip(tl) }));
    return r;
  }
  const steadyOf = (evs: HopEvent[]) => evs.find((e): e is Extract<HopEvent, { kind: 'steady' }> => e.kind === 'steady');

  it('a hip still from t0 gives 0.0', () => {
    const r = rig();
    light(r);
    // The hip already over the box when the foot lands.
    r.feed(100, tl => ({ hopX: HOP_BOX_LL * Math.min(1, tl / 100), hopLift: 0.12, hopAtFloor: false, hipX: HOP_BOX_LL }));
    r.feed(HOP_HOLD_MS + 200, { hopX: HOP_BOX_LL, hipX: HOP_BOX_LL });
    const s = steadyOf(r.events);
    expect(s).toBeDefined();
    expect(Math.round((s?.settleMs ?? 99) / 100) / 10).toBe(0);
  });

  it('a hip that sways for 0.5 s and then stills gives about 0.5', () => {
    const r = landAndHold(tl => (tl < 500 ? 0.06 * Math.sin((tl / 1000) * Math.PI * 2 * 3) : 0));
    const s = steadyOf(r.events);
    expect(s).toBeDefined();
    expect((s?.settleMs ?? 0) / 1000).toBeGreaterThan(0.35);
    expect((s?.settleMs ?? 0) / 1000).toBeLessThan(0.65);
  });

  it('a hip that sways past 2 s gives none, and the landing is not steady in time', () => {
    const r = landAndHold(tl => 0.06 * Math.sin((tl / 1000) * Math.PI * 2 * 3));
    expect(steadyOf(r.events)).toBeUndefined();
    expect(r.events).toContainEqual({ kind: 'holdEnd', steady: false });
    r.feed(800, { hopX: 0, hipX: 0 });
    const out = r.events.find(e => e.kind === 'outcome');
    expect(out).toMatchObject({ outcome: 'unsettled', landed: true, settleMs: null });
  });

  it('the detector alone: still samples from t0 give t0', () => {
    const d = new SteadyDetector();
    for (let t = 0; t <= 1000; t += STEP) d.push(t, 0.5);
    d.arm(500);
    for (let t = 1033; t <= 1500; t += STEP) d.push(t, 0.5);
    expect(d.steadyAt).not.toBeNull();
    expect(d.steadyAt).toBeGreaterThanOrEqual(500);
    expect(d.steadyAt).toBeLessThan(540);
  });
});

describe('stapu hop machine: slips', () => {
  it('the extra-hop rule fires on a second rise after the grace, and not inside the grace', () => {
    const inside = rig();
    light(inside);
    hopTo(inside, 0, HOP_BOX_LL);
    inside.feed(100, { hopX: HOP_BOX_LL, hipX: HOP_BOX_LL });
    // A rise 100-200 ms after landing: inside the 250 ms grace.
    inside.feed(120, { hopX: HOP_BOX_LL, hipX: HOP_BOX_LL, hopLift: 0.12, hopAtFloor: false });
    inside.feed(HOP_HOLD_MS, { hopX: HOP_BOX_LL, hipX: HOP_BOX_LL });
    expect(inside.m.flags.hop).toBe(false);
    expect(inside.events.some(e => e.kind === 'slip')).toBe(false);

    const after = rig();
    light(after);
    hopTo(after, 0, HOP_BOX_LL);
    after.feed(600, { hopX: HOP_BOX_LL, hipX: HOP_BOX_LL });
    after.feed(150, { hopX: HOP_BOX_LL, hipX: HOP_BOX_LL, hopLift: 0.12, hopAtFloor: false });
    expect(after.events).toContainEqual({ kind: 'slip', slip: 'hop' });
  });

  it('a free foot at floor level in flight is a foot-down', () => {
    const r = rig();
    light(r);
    r.feed(200, tl => ({ hopX: 0.4 * Math.min(1, tl / 100), hopLift: 0.1, hopAtFloor: false, freeAtFloor: true }));
    expect(r.events).toContainEqual({ kind: 'slip', slip: 'footDown' });
    expect(r.m.phase).toBe('back');
  });

  it('the same foot resting at the centre between attempts is not', () => {
    const r = rig();
    r.feed(3000, { hopX: 0, freeAtFloor: true });
    expect(r.events.some(e => e.kind === 'slip')).toBe(false);
    expect(r.m.phase).toBe('ready');
    expect(r.events.some(e => e.kind === 'lit')).toBe(false);
  });

  it('a free ankle with visibility 0.2 counts as lifted and does not hold the round', () => {
    const r = rig();
    r.feed(800, { hopX: 0, freeAtFloor: true, freeVis: 0.2 });
    expect(r.m.phase).toBe('lit');
    const lm = stapuBody({ visibility: { [IDX.L_ANKLE]: 0.2, [IDX.L_TOE]: 0.2 } });
    expect(hopTrackingUnsure(lm, 'right')).toBe(false);
    expect(hopTrackingUnsure(lm, 'left')).toBe(true);
  });
});

describe('stapu hop machine: the court', () => {
  it('re-centres after 1.5 s steady outside the centre zone', () => {
    const r = rig();
    r.feed(200, { hopX: 0 });
    expect(r.m.centre).toBe(0);
    // One leg, at floor level, 0.3 LL off centre — but with the hands off, so the box never lights.
    r.feed(RECENTRE_MS - 300, { hopX: 0.3, handsOnHips: false });
    expect(r.m.centre).toBe(0);
    r.feed(500, { hopX: 0.3, handsOnHips: false });
    expect(r.m.centre).toBe(0.3);
    expect(r.events).toContainEqual({ kind: 'slide', from: 0, to: 0.3 });
  });

  it('holds placing while the boxes do not fit, then places where they do', () => {
    const r = rig({ fits: c => Math.abs(c) < 0.2 });
    r.feed(300, { hopX: 1 });
    expect(r.m.phase).toBe('place');
    expect(r.m.needsRoom).toBe(true);
    r.feed(100, { hopX: 0.1 });
    expect(r.m.phase).toBe('ready');
    expect(r.m.centre).toBe(0.1);
  });

  it('hopCourtFits checks both far edges against the visible frame', () => {
    // LL 0.25 frame-height units, aspect 9/16: 0.65 LL is about 0.29 of the width.
    const vf = { x0: 0, x1: 1, y0: 0, y1: 1 };
    const aspect = 9 / 16;
    const atRaw = (x: number) => (x * aspect) / 0.25;
    expect(hopCourtFits(atRaw(0.5), 1, aspect, 0.25, vf)).toBe(true);
    expect(hopCourtFits(atRaw(0.2), 1, aspect, 0.25, vf)).toBe(false);
  });
});
