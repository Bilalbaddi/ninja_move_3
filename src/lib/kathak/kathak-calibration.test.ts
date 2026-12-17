import { describe, expect, it, vi } from 'vitest';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import {
  MSG_ARMS, MSG_FACE, MSG_HOLD, MSG_STEP_BACK, createKathakCalibrationEngine, evaluateGate,
  type KathakCalibration, type KathakFrameCallback,
} from './kathak-calibration';
import { FULL_FRAME, type Lm } from './kathak-geometry';
import { TEST_ASPECT, TEST_H, TEST_LL, TEST_W, kathakBody } from './kathak-test-body';

vi.mock('@/lib/kathak/kathak-audio', () => ({
  speak: vi.fn(() => true),
  cancelAllSpeech: vi.fn(),
  playCalibrationBeep: vi.fn(),
  playCountdownTick: vi.fn(),
  playCountdownGo: vi.fn(),
}));

function setup() {
  let now = 0;
  let loop: KathakFrameCallback | null = null;
  const done = vi.fn<(cal: KathakCalibration) => void>();
  const locked = vi.fn();
  const messages: string[] = [];
  const engine = createKathakCalibrationEngine(
    {
      onComplete: done,
      onChecklistUpdate: () => {},
      onProgressUpdate: () => {},
      onTimerUpdate: () => {},
      onMessageUpdate: m => { messages.push(m); },
      onTimeout: () => {},
      onLocked: () => locked(now),
      startDetectionLoop: cb => { loop = cb; },
      stopDetectionLoop: () => { loop = null; },
    },
    { now: () => now },
  );
  const ctx = createFakeCanvasContext();
  const run = (ms: number, frame: () => Lm[] | null) => {
    const end = now + ms;
    while (now < end && loop) {
      now += 33;
      loop(frame(), ctx, TEST_W, TEST_H);
    }
  };
  return { engine, run, done, locked, messages, last: () => messages[messages.length - 1], time: () => now };
}

describe('kathak calibration gate', () => {
  it('passes a body facing the camera with arms relaxed', () => {
    const r = evaluateGate(kathakBody(), TEST_ASPECT, FULL_FRAME);
    expect(r.checks).toEqual([true, true, true, true, true]);
    expect(r.message).toBe(MSG_HOLD);
  });

  it('a good body locks after about one second and completes about three seconds later', () => {
    const h = setup();
    h.engine.start();
    h.run(6000, () => kathakBody());
    expect(h.locked).toHaveBeenCalledTimes(1);
    const lockedAt = h.locked.mock.calls[0][0] as number;
    expect(lockedAt).toBeGreaterThanOrEqual(1000);
    expect(lockedAt).toBeLessThan(1300);
    expect(h.done).toHaveBeenCalledTimes(1);
    const cal = h.done.mock.calls[0][0];
    expect(cal.LL).toBeCloseTo(TEST_LL, 2);
    expect(cal.leftDir).toBe(1);
    expect(cal.circleX).toBeCloseTo(0.5, 3);
  });

  it('arms out reports the arms line and never locks', () => {
    const h = setup();
    h.engine.start();
    h.run(5000, () => kathakBody({ arms: 'chair' }));
    expect(h.last()).toBe(MSG_ARMS);
    expect(h.locked).not.toHaveBeenCalled();
  });

  it('the back to the camera reports "Face the camera."', () => {
    const h = setup();
    h.engine.start();
    h.run(3000, () => kathakBody({ angle: 180 }));
    expect(h.last()).toBe(MSG_FACE);
    expect(h.locked).not.toHaveBeenCalled();
  });

  it('a narrow visible frame reports "Step back a little."', () => {
    const h = setup();
    h.engine.setVisibleFrame({ x0: 0.3, x1: 0.7, y0: 0, y1: 1 });
    h.engine.start();
    h.run(3000, () => kathakBody());
    expect(h.last()).toBe(MSG_STEP_BACK);
    expect(h.locked).not.toHaveBeenCalled();
  });
});
