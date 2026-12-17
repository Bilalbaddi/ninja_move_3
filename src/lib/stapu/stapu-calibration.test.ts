import { describe, it, expect, vi } from 'vitest';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import {
  MSG_CLOSER, MSG_FEET, MSG_HANDS, MSG_HOLD, MSG_MIDDLE, MSG_NO_BODY, MSG_STEP_BACK, MSG_TALL,
  createStapuCalibrationEngine, evaluateGate, type StapuCalibration, type StapuFrameCallback,
} from './stapu-calibration';
import { FULL_FRAME, IDX } from './stapu-geometry';
import { TEST_ASPECT, stapuBody } from './stapu-test-body';

const W = 720;
const H = 1280;

describe('evaluateGate', () => {
  it('passes a body standing tall with hands on hips', () => {
    const r = evaluateGate(stapuBody(), TEST_ASPECT, FULL_FRAME);
    expect(r.checks).toEqual([true, true, true, true, true]);
    expect(r.message).toBe(MSG_HOLD);
  });

  it('reports the first failing line in table order', () => {
    expect(evaluateGate(null, TEST_ASPECT, FULL_FRAME).message).toBe(MSG_NO_BODY);
    expect(evaluateGate(stapuBody({ visibility: { [IDX.L_ANKLE]: 0.1 } }), TEST_ASPECT, FULL_FRAME).message).toBe(MSG_FEET);
    expect(evaluateGate(stapuBody({ legLen: 0.12, floorY: 0.6 }), TEST_ASPECT, FULL_FRAME).message).toBe(MSG_CLOSER);
    expect(evaluateGate(stapuBody({ hipX: 0.3 }), TEST_ASPECT, FULL_FRAME).message).toBe(MSG_MIDDLE);
    expect(evaluateGate(stapuBody({ legLen: 0.4, floorY: 0.95 }), TEST_ASPECT, FULL_FRAME).message).toBe(MSG_STEP_BACK);
    expect(evaluateGate(stapuBody({ leftFoot: { side: 0.3 } }), TEST_ASPECT, FULL_FRAME).message).toBe(MSG_TALL);
    expect(evaluateGate(stapuBody({ leftWrist: { dx: 1.2 } }), TEST_ASPECT, FULL_FRAME).message).toBe(MSG_HANDS);
  });
});

describe('createStapuCalibrationEngine', () => {
  function setup() {
    let now = 0;
    let loop: StapuFrameCallback | null = null;
    const done = vi.fn<(cal: StapuCalibration) => void>();
    const locked = vi.fn();
    const timeout = vi.fn();
    const engine = createStapuCalibrationEngine(
      {
        onComplete: done,
        onChecklistUpdate: () => {},
        onProgressUpdate: () => {},
        onTimerUpdate: () => {},
        onMessageUpdate: () => {},
        onTimeout: timeout,
        onLocked: locked,
        startDetectionLoop: cb => { loop = cb; },
        stopDetectionLoop: () => { loop = null; },
      },
      { now: () => now },
    );
    const ctx = createFakeCanvasContext();
    const run = (ms: number, frame: () => ReturnType<typeof stapuBody> | null) => {
      const end = now + ms;
      while (now < end && loop) {
        now += 33;
        loop(frame(), ctx, W, H);
      }
    };
    return { engine, run, done, locked, timeout, isLooping: () => loop !== null };
  }

  it('locks after a one-second hold, counts down, then hands over the calibration', () => {
    const t = setup();
    t.engine.start();
    t.run(900, () => stapuBody());
    expect(t.locked).not.toHaveBeenCalled();
    t.run(300, () => stapuBody());
    expect(t.locked).toHaveBeenCalledTimes(1);
    expect(t.done).not.toHaveBeenCalled();
    t.run(3200, () => stapuBody());
    expect(t.done).toHaveBeenCalledTimes(1);
    const cal = t.done.mock.calls[0][0];
    expect(cal.LL).toBeCloseTo(0.25, 2);
    expect(cal.leftDir).toBe(1);
    expect(cal.toeFloorY).not.toBeNull();
    expect(cal.wristBaseL).toBeCloseTo(0.12, 2);
    expect(t.isLooping()).toBe(false);
  });

  it('keeps toeFloorY null when the toes are not seen', () => {
    const t = setup();
    t.engine.start();
    t.run(4500, () => stapuBody({ visibility: { [IDX.L_TOE]: 0.1, [IDX.R_TOE]: 0.1 } }));
    expect(t.done.mock.calls[0][0].toeFloorY).toBeNull();
  });

  it('survives one noisy frame inside the hold', () => {
    const t = setup();
    t.engine.start();
    let n = 0;
    t.run(1300, () => (++n === 15 ? null : stapuBody()));
    expect(t.locked).toHaveBeenCalledTimes(1);
  });

  it('times out after 40 seconds without a lock', () => {
    const t = setup();
    t.engine.start();
    t.run(41000, () => stapuBody({ leftWrist: { dx: 1.5 } }));
    expect(t.timeout).toHaveBeenCalledTimes(1);
    expect(t.locked).not.toHaveBeenCalled();
  });
});
