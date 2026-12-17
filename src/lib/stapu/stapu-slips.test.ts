import { describe, it, expect } from 'vitest';
import { StapuSlipDetector, type SlipEvent, type SlipFrame } from './stapu-slips';

const base = (t: number, over: Partial<SlipFrame> = {}): SlipFrame => ({
  t,
  inAttempt: true,
  freeAtFloor: false,
  freeHome: false,
  freeInBox: false,
  freeXLL: 0,
  freeYLL: 0,
  g: 0.3,
  hipTowardFreeLL: 0.1,
  standLiftLL: 0,
  standShiftLL: 0,
  wristExcessL: 0,
  wristExcessR: 0,
  msSinceTouch: null,
  ...over,
});

function run(d: StapuSlipDetector, from: number, to: number, over: Partial<SlipFrame>): SlipEvent[] {
  const all: SlipEvent[] = [];
  for (let t = from; t <= to; t += 20) all.push(...d.step(base(t, over)));
  return all;
}

describe('StapuSlipDetector', () => {
  it('counts a foot left in the box past 900 ms, once', () => {
    const d = new StapuSlipDetector();
    d.beginAttempt();
    const ev = run(d, 0, 2000, { freeAtFloor: true, freeInBox: true, g: 0.5 });
    expect(ev.filter(e => e.kind === 'slip')).toEqual([{ kind: 'slip', slip: 'footDown' }]);
    expect(d.slipped).toBe(true);
  });

  it('does not count a light tap in the box', () => {
    const d = new StapuSlipDetector();
    d.beginAttempt();
    run(d, 0, 400, { freeAtFloor: true, freeInBox: true, g: 0.5 });
    run(d, 420, 1000, { g: 0.4 });
    expect(d.slipped).toBe(false);
  });

  it('counts a still foot down between home and the box', () => {
    const d = new StapuSlipDetector();
    d.beginAttempt();
    run(d, 0, 400, { freeAtFloor: true, g: -0.2, freeXLL: 0.3 });
    expect(d.flags.footDown).toBe(true);
  });

  it('counts weight moving onto the tapping foot', () => {
    const d = new StapuSlipDetector();
    d.beginAttempt();
    run(d, 0, 260, { freeAtFloor: true, freeInBox: true, g: 0.5, hipTowardFreeLL: 0.25 });
    expect(d.flags.footDown).toBe(true);
  });

  it('counts a foot not home within 3 s of the touch', () => {
    const d = new StapuSlipDetector();
    d.beginAttempt();
    d.step(base(0, { msSinceTouch: 3100 }));
    expect(d.flags.footDown).toBe(true);
  });

  it('counts a hop only past 80 ms', () => {
    const d = new StapuSlipDetector();
    d.beginAttempt();
    run(d, 0, 60, { standLiftLL: 0.1 });
    expect(d.flags.hop).toBe(false);
    run(d, 80, 120, { standLiftLL: 0.1 });
    expect(d.flags.hop).toBe(true);
  });

  it('counts the standing foot moving and asks for a re-plant, but not mid-cross', () => {
    const d = new StapuSlipDetector();
    d.beginAttempt();
    run(d, 0, 400, { standShiftLL: 0.15, g: 0.05 });
    expect(d.flags.standMoved).toBe(false);
    const ev = run(d, 420, 800, { standShiftLL: 0.15, g: 0.5 });
    expect(d.flags.standMoved).toBe(true);
    expect(ev.some(e => e.kind === 'replant')).toBe(true);
  });

  it('re-plants outside an attempt without counting', () => {
    const d = new StapuSlipDetector();
    const ev = run(d, 0, 400, { inAttempt: false, standShiftLL: 0.15, g: 0.3 });
    expect(ev.some(e => e.kind === 'replant')).toBe(true);
    expect(d.slipped).toBe(false);
  });

  it('counts hands off hips after 400 ms and re-arms', () => {
    const d = new StapuSlipDetector();
    d.beginAttempt();
    run(d, 0, 500, { wristExcessL: 0.6 });
    expect(d.flags.handsOff).toBe(true);
    expect(d.flags.support).toBe(false);
  });

  it('records a reach for support instead of hands off', () => {
    const d = new StapuSlipDetector();
    d.beginAttempt();
    const ev = run(d, 0, 1000, { wristExcessR: 1.2 });
    expect(d.flags.support).toBe(true);
    expect(d.flags.handsOff).toBe(false);
    expect(d.slipped).toBe(false);
    expect(ev.some(e => e.kind === 'support')).toBe(true);
  });

  it('turns an earlier hands off into support within the same episode', () => {
    const d = new StapuSlipDetector();
    d.beginAttempt();
    run(d, 0, 500, { wristExcessL: 0.6 });
    expect(d.flags.handsOff).toBe(true);
    const ev = run(d, 520, 1400, { wristExcessL: 1.1 });
    expect(ev.some(e => e.kind === 'retractHandsOff')).toBe(true);
    expect(d.flags.handsOff).toBe(false);
    expect(d.flags.support).toBe(true);
  });

  it('counts nothing outside an attempt', () => {
    const d = new StapuSlipDetector();
    run(d, 0, 2000, { inAttempt: false, freeAtFloor: true, freeInBox: true, standLiftLL: 0.2, wristExcessL: 0.6 });
    expect(d.slipped).toBe(false);
  });
});
