import { describe, it, expect } from 'vitest';
import { L1_SEQUENCE, StapuTapMachine, fixedDistancePolicy, type TapEvent, type TapFrame } from './stapu-taps';
import { ControlTracker, controlMedians, kneeOffsetFromLine } from './stapu-control';

const HOME = 0.22;

function drive(m: StapuTapMachine, t0: number, t1: number, f: Partial<TapFrame>): { t: number; ev: TapEvent[] } {
  const ev: TapEvent[] = [];
  let t = t0;
  for (; t <= t1; t += 20) {
    ev.push(...m.step({ t, g: HOME, freeAtFloor: true, standLifted: false, attemptSlipped: false, ...f }));
  }
  return { t, ev };
}

function newMachine(): StapuTapMachine {
  const m = new StapuTapMachine(fixedDistancePolicy(0.5));
  m.startLeg('right', L1_SEQUENCE, 0);
  return m;
}

describe('StapuTapMachine', () => {
  it('lights the box 500 ms after the start, once the foot is home', () => {
    const m = newMachine();
    let r = drive(m, 0, 480, {});
    expect(r.ev).toEqual([]);
    r = drive(m, 500, 520, {});
    expect(r.ev[0]).toEqual({ kind: 'lit', box: 'side', distance: 0.5 });
    expect(m.lit).toBe(true);
  });

  it('files a clean side tap', () => {
    const m = newMachine();
    drive(m, 0, 600, {});
    let r = drive(m, 620, 800, { g: 0.35, freeAtFloor: false });
    expect(r.ev.some(e => e.kind === 'reach')).toBe(true);
    r = drive(m, 820, 1000, { g: 0.52 });
    expect(r.ev.some(e => e.kind === 'touch')).toBe(true);
    drive(m, 1020, 1200, { g: 0.3, freeAtFloor: false });
    r = drive(m, 1220, 1500, {});
    const out = r.ev.find(e => e.kind === 'outcome');
    expect(out).toMatchObject({ outcome: 'clean', box: 'side', touched: true });
    expect(out && out.kind === 'outcome' ? out.peakG : null).toBeCloseTo(0.52, 5);
    expect(m.box).toBe('cross');
  });

  it('only counts a cross touch on the cross side', () => {
    const m = newMachine();
    drive(m, 0, 600, {});
    drive(m, 620, 700, { g: 0.1, freeAtFloor: false });
    drive(m, 720, 1000, { g: 0.55 }); // wrong side for... the side box is lit: this one counts
    drive(m, 1020, 1300, {});
    expect(m.box).toBe('cross');
    drive(m, 1320, 2000, {});
    drive(m, 2020, 2100, { g: 0.1, freeAtFloor: false });
    const r = drive(m, 2120, 2400, { g: 0.55 });
    expect(r.ev.some(e => e.kind === 'touch')).toBe(false);
  });

  it('files a slip when the attempt had one', () => {
    const m = newMachine();
    drive(m, 0, 600, {});
    drive(m, 620, 700, { g: 0.4, freeAtFloor: false });
    drive(m, 720, 900, { g: 0.52 });
    const r = drive(m, 920, 1200, { attemptSlipped: true });
    expect(r.ev.find(e => e.kind === 'outcome')).toMatchObject({ outcome: 'slipped' });
  });

  it('files a miss when the foot comes home without a touch', () => {
    const m = newMachine();
    drive(m, 0, 600, {});
    drive(m, 620, 900, { g: 0.38, freeAtFloor: false });
    const r = drive(m, 920, 1200, {});
    expect(r.ev.find(e => e.kind === 'outcome')).toMatchObject({ outcome: 'missed', touched: false });
  });

  it('cues at 6 s and files a miss at 12 s with no reach', () => {
    const m = newMachine();
    drive(m, 0, 520, {});
    let r = drive(m, 540, 6600, {});
    expect(r.ev).toContainEqual({ kind: 'cue', cue: 'tap' });
    r = drive(m, 6620, 12600, {});
    expect(r.ev.find(e => e.kind === 'outcome')).toMatchObject({ outcome: 'missed' });
  });

  it('says other foot when the standing foot lifts while waiting, and does not start', () => {
    const m = newMachine();
    drive(m, 0, 520, {});
    const r = drive(m, 540, 800, { standLifted: true });
    expect(r.ev).toEqual([{ kind: 'cue', cue: 'otherFoot' }]);
    expect(m.inAttempt).toBe(false);
  });

  it('runs out after ten attempts', () => {
    const m = newMachine();
    let t = 0;
    for (let i = 0; i < 10; i++) {
      t = drive(m, t, t + 600, {}).t;
      t = drive(m, t, t + 100, { g: 0.1, freeAtFloor: false }).t;
      t = drive(m, t, t + 200, { g: m.box === 'side' ? 0.52 : -0.52 }).t;
      t = drive(m, t, t + 300, {}).t;
    }
    expect(m.done).toBe(true);
  });
});

describe('ControlTracker', () => {
  const base = { LL: 0.25, HW: 0.055, TR: 0.15, hipDiffBase: 0 };
  const sample = (kneeX: number, hipDiffY: number, trunkOffsetX: number) => ({
    hipX: 0, hipY: 0, kneeX, kneeY: 0.125, ankleX: 0, ankleY: 0.25, hipDiffY, trunkOffsetX,
  });

  it('measures knee travel from the hip-ankle line', () => {
    expect(Math.abs(kneeOffsetFromLine(sample(0.01, 0, 0)))).toBeCloseTo(0.01, 6);
  });

  it('keeps per-attempt peaks and per-leg medians', () => {
    const c = new ControlTracker(base);
    c.begin();
    c.sample(sample(-0.005, 0.0022, 0.0075));
    c.sample(sample(0.01, 0, 0));
    const p = c.end();
    expect(p).toEqual({ kneeWobblePct: 6, hipDropPct: 4, trunkLeanPct: 5 });
    expect(controlMedians([p!, { kneeWobblePct: 10, hipDropPct: 8, trunkLeanPct: 1 }, { kneeWobblePct: 2, hipDropPct: 2, trunkLeanPct: 9 }]))
      .toEqual({ kneeWobblePct: 6, hipDropPct: 4, trunkLeanPct: 5 });
  });

  it('saves nothing without samples', () => {
    const c = new ControlTracker(base);
    c.begin();
    expect(c.end()).toBeNull();
    expect(controlMedians([])).toBeNull();
  });
});
