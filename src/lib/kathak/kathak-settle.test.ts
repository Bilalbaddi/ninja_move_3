import { describe, expect, it } from 'vitest';
import { SettleTracker, handsAtChest, type SettleEvent } from './kathak-settle';
import { StepCounter } from './kathak-steps';
import { IDX } from './kathak-geometry';
import { TEST_ASPECT, TEST_LL, TEST_SW_LL, TEST_TR_LL, kathakBody, type KathakBodyPose } from './kathak-test-body';

const TOGETHER = 0.1;

function run(poseAt: (t: number) => KathakBodyPose, until: number): { st: SettleTracker; ev: SettleEvent[] } {
  const st = new SettleTracker(0, TEST_LL, TEST_ASPECT);
  const steps = new StepCounter(TEST_LL);
  const ev: SettleEvent[] = [];
  for (let t = 0; t <= until; t += 33) {
    const lm = kathakBody({ stance: TOGETHER, angle: 180, arms: 'joined', ...poseAt(t) });
    const stepped = steps.step(t, lm);
    ev.push(...st.step(t, lm, stepped, steps.lifted));
  }
  return { st, ev };
}

describe('kathak settle tracker', () => {
  it('still from the stroke settles at about 0.0 s', () => {
    const { st } = run(() => ({}), 1500);
    expect(st.settleSec).toBe(0);
  });

  it('a sway for 0.8 s then still settles at about 0.8 s', () => {
    // 1.5625 Hz puts a peak of the sway at 0.8 s.
    const { st } = run(t => ({ sway: t < 800 ? 0.1 * Math.sin(2 * Math.PI * 1.5625 * (t / 1000)) : 0.1 }), 2500);
    expect(st.settleSec).not.toBeNull();
    expect(st.settleSec!).toBeGreaterThanOrEqual(0.7);
    expect(st.settleSec!).toBeLessThanOrEqual(1.0);
  });

  it('a sway past three seconds gives no settling within the limit', () => {
    const { st } = run(t => ({ sway: 0.1 * Math.sin(2 * Math.PI * 1.5 * (t / 1000)) }), 3400);
    expect(st.settledAt).toBeNull();
  });

  it('allows one closing step in the first second; a second step is an extra step', () => {
    const lift = (t: number, at: number) => (t >= at && t < at + 150 ? 0.1 : 0);
    const { ev, st } = run(t => ({ leftLift: lift(t, 300), rightLift: lift(t, 1200) }), 2500);
    expect(ev.filter(e => e.kind === 'closing-step')).toHaveLength(1);
    expect(ev.filter(e => e.kind === 'extra-step')).toHaveLength(1);
    expect(st.extraSteps).toBe(1);
  });

  it('settles only once the feet are together', () => {
    const { st } = run(t => ({ stance: t < 1000 ? 0.3 : TOGETHER }), 2500);
    expect(st.settleSec).toBe(1);
  });
});

describe('kathak hands record (Level 2)', () => {
  const SW0 = TEST_SW_LL * TEST_LL;
  const TR = TEST_TR_LL * TEST_LL;
  const facing = (pose: KathakBodyPose) => kathakBody({ angle: 360, stance: TOGETHER, ...pose });

  it('joined hands at the chest are joined', () => {
    expect(handsAtChest(facing({ arms: 'joined' }), TEST_ASPECT, SW0, TR)).toBe('joined');
  });

  it('hands at the sides are not joined', () => {
    expect(handsAtChest(facing({ arms: 'relaxed' }), TEST_ASPECT, SW0, TR)).toBe('not-joined');
  });

  it('one or both wrists hidden: not checked', () => {
    expect(handsAtChest(facing({ arms: 'joined', visibility: { [IDX.L_WRIST]: 0.3 } }), TEST_ASPECT, SW0, TR)).toBe('not-checked');
    expect(handsAtChest(facing({ arms: 'relaxed', visibility: { [IDX.L_WRIST]: 0.2, [IDX.R_WRIST]: 0.2 } }), TEST_ASPECT, SW0, TR)).toBe('not-checked');
  });

  it('with the back to the camera (Level 1) the wrists are hidden behind the body', () => {
    expect(handsAtChest(kathakBody({ angle: 180, stance: TOGETHER, arms: 'joined' }), TEST_ASPECT, SW0, TR)).toBe('not-checked');
  });
});
