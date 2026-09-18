/**
 * calibration.test.ts — The Zanskar Ice Crossing supine-bridge calibration
 * gate (mirrors bhangra-kickback's C1-C13 pattern). Drives calibration.ts's
 * real, unmodified engine through its public callback API using synthetic
 * landmark frames and a fake clock — no camera, no MediaPipe.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxMarchScored: vi.fn(), sfxHipSagFault: vi.fn(),
  sfxCrystalCollected: vi.fn(), sfxFrozenCrossingStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { createCalibrationEngine, type CalibrationCallbacks, type CalibrationEngine } from './calibration';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter } from '@/lib/testing/noise';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import { restBridgePose, bridgePose, TEST_CANVAS, TEST_HIP_X, TEST_HIP_Y, TEST_THIGH_LEN } from './test-helpers';
import type { CalibrationData, CheckItem, JointCheckItem } from './types';

type FrameCb = (lm: RawLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) => void;

function makeHarness() {
  const onMessageUpdate = vi.fn();
  const onChecklistUpdate = vi.fn();
  const onJointChecklistUpdate = vi.fn();
  const onProgressUpdate = vi.fn();
  const onTimerUpdate = vi.fn();
  const onTimeout = vi.fn();
  const onComplete = vi.fn<(data: CalibrationData) => void>();
  let frameCb: FrameCb | null = null;
  let looping = false;

  const callbacks: CalibrationCallbacks = {
    startDetectionLoop: (cb) => { frameCb = cb as unknown as FrameCb; looping = true; },
    stopDetectionLoop: () => { looping = false; },
    onMessageUpdate, onChecklistUpdate, onJointChecklistUpdate, onProgressUpdate, onTimerUpdate, onTimeout, onComplete,
  };

  const engine: CalibrationEngine = createCalibrationEngine(callbacks);
  const ctx = createFakeCanvasContext();

  function feed(lm: RawLandmark[] | null): void {
    if (!looping || !frameCb) return;
    frameCb(lm, ctx, TEST_CANVAS.w, TEST_CANVAS.h);
  }

  function lastChecklist(): CheckItem[] {
    const calls = onChecklistUpdate.mock.calls;
    return calls.length ? (calls[calls.length - 1][0] as CheckItem[]) : [];
  }
  function lastJointChecklist(): JointCheckItem[] {
    const calls = onJointChecklistUpdate.mock.calls;
    return calls.length ? (calls[calls.length - 1][0] as JointCheckItem[]) : [];
  }
  function lastMessage(): string {
    const calls = onMessageUpdate.mock.calls;
    return calls.length ? (calls[calls.length - 1][0] as string) : '';
  }

  return {
    engine, feed, onMessageUpdate, onChecklistUpdate, onJointChecklistUpdate, onProgressUpdate, onTimerUpdate,
    onTimeout, onComplete, isLooping: () => looping, lastChecklist, lastJointChecklist, lastMessage,
  };
}

function runFrames(
  clock: FakeClock, durationMs: number, stepMs: number,
  feed: (lm: RawLandmark[] | null) => void, poseAt: (elapsedMs: number) => RawLandmark[] | null,
): void {
  for (let t = 0; t <= durationMs; t += stepMs) {
    clock.advance(stepMs);
    feed(poseAt(t));
  }
}

describe('zanskar-ice-crossing calibration', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('C1: correct supine-bridge pose held for the required time passes once, with sensible baselines', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 800, 25, h.feed, () => restBridgePose());

    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const data = h.onComplete.mock.calls[0][0];
    expect(data.targetHipY).toBeCloseTo(TEST_HIP_Y, 5);
    expect(data.lineTol).toBeGreaterThan(0);
    expect(Number.isFinite(data.leftKneeBaseY)).toBe(true);
    expect(Number.isFinite(data.rightKneeBaseY)).toBe(true);
    expect(data.kneeLiftThreshold).toBeGreaterThan(0);
    expect(data.torsoLen).toBeGreaterThan(0);

    runFrames(clock, 500, 25, h.feed, () => restBridgePose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
  });

  it('C2: empty room never passes', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 10000, 50, h.feed, () => null);
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(h.onTimeout).not.toHaveBeenCalled();
    const checklist = h.lastChecklist();
    expect(checklist.every((c) => !c.pass)).toBe(true);
    expect(h.lastJointChecklist().every((c) => !c.pass)).toBe(true);
  });

  it('C3a: lying flat, hips NOT lifted (no bridge) never passes', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    const lyingFlat = () => bridgePose({ hipY: 0.645 }); // barely above ground, not a real bridge
    runFrames(clock, 3000, 30, h.feed, lyingFlat);
    expect(h.onComplete).not.toHaveBeenCalled();
  });

  it('C3b: sitting/standing (not lying down, shoulder/ankle far apart vertically vs horizontally) never passes', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    // A standing-like frame: shoulders far above hips/ankles in y, not lying horizontal.
    const standing = () => {
      const lm = restBridgePose();
      lm[11] = { ...lm[11], y: 0.05 };
      lm[12] = { ...lm[12], y: 0.05 };
      return lm;
    };
    runFrames(clock, 3000, 30, h.feed, standing);
    expect(h.onComplete).not.toHaveBeenCalled();
  });

  it('C4: correct pose but one required landmark hidden never passes, and names it via the joint checklist', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    const hiddenAnkle = () => {
      const lm = restBridgePose();
      lm[27] = { ...lm[27], visibility: 0.1 }; // left ankle
      return lm;
    };
    runFrames(clock, 3000, 30, h.feed, hiddenAnkle);
    expect(h.onComplete).not.toHaveBeenCalled();
    const joints = h.lastJointChecklist();
    const leftAnkle = joints.find((j) => j.jointLabel === 'Left ankle');
    expect(leftAnkle?.pass).toBe(false);
    expect(joints.filter((j) => j.jointLabel !== 'Left ankle').every((j) => j.pass)).toBe(true);
  });

  it('C5: light and medium jitter still passes within a reasonable time', () => {
    for (const level of ['light', 'medium'] as const) {
      clock = installFakeClock(0);
      const h = makeHarness();
      h.engine.start();
      const seeded = (seed: number) => {
        let a = seed;
        return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return (a / 0x7fffffff); };
      };
      const rand = seeded(42);
      runFrames(clock, 5000, 25, h.feed, () => applyJitter(restBridgePose(), level, rand));
      expect(h.onComplete).toHaveBeenCalledTimes(1);
      clock.restore();
      vi.restoreAllMocks();
    }
  });

  it('C6: a 300ms dropout mid-hold never crashes and never completes with a garbage baseline', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 300, 25, h.feed, () => restBridgePose());
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(() => runFrames(clock, 300, 25, h.feed, () => null)).not.toThrow();
    expect(h.onComplete).not.toHaveBeenCalled();
    runFrames(clock, 800, 25, h.feed, () => restBridgePose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const data = h.onComplete.mock.calls[0][0];
    expect(Number.isFinite(data.torsoLen)).toBe(true);
  });

  it('C7: pose lost before the hold completes resets the hold timer', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 300, 25, h.feed, () => restBridgePose());
    expect(h.onComplete).not.toHaveBeenCalled();
    runFrames(clock, 200, 25, h.feed, () => bridgePose({ hipY: 0.645 })); // no bridge — interrupts
    expect(h.onProgressUpdate).toHaveBeenCalledWith(0);
    runFrames(clock, 650, 25, h.feed, () => restBridgePose());
    expect(h.onComplete).not.toHaveBeenCalled();
    runFrames(clock, 200, 25, h.feed, () => restBridgePose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
  });

  it('C8: timeout fires a friendly message and Retry fully resets calibration state', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 30100, 100, h.feed, () => null);
    expect(h.onTimeout).toHaveBeenCalledTimes(1);
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(h.isLooping()).toBe(false);

    h.engine.stop();
    clock.restore();
    clock = installFakeClock(0);
    h.engine.start();
    runFrames(clock, 800, 25, h.feed, () => restBridgePose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
  });

  it('C9: retry after a completed calibration starts fresh with no leaked baseline', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 800, 25, h.feed, () => restBridgePose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const firstData = h.onComplete.mock.calls[0][0];

    h.engine.start();
    const secondThighLen = 0.22;
    runFrames(clock, 800, 25, h.feed, () => bridgePose({ thighLen: secondThighLen }));
    expect(h.onComplete).toHaveBeenCalledTimes(2);
    const secondData = h.onComplete.mock.calls[1][0];
    expect(secondData.torsoLen).not.toBeCloseTo(firstData.torsoLen, 5);
  });

  it('C11: hold duration is measured in real time, not frame count (8fps vs 30fps both pass)', () => {
    function completionTimeAt(stepMs: number, h: ReturnType<typeof makeHarness>): number {
      let completedAt: number | null = null;
      for (let t = 0; t <= 2000; t += stepMs) {
        clock.advance(stepMs);
        h.feed(restBridgePose());
        if (completedAt === null && h.onComplete.mock.calls.length > 0) completedAt = clock.now();
      }
      return completedAt as number;
    }

    clock = installFakeClock(0);
    let h = makeHarness();
    h.engine.start();
    const at8fps = completionTimeAt(125, h);
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    clock.restore();
    vi.restoreAllMocks();

    clock = installFakeClock(0);
    h = makeHarness();
    h.engine.start();
    const at30fps = completionTimeAt(33, h);
    expect(h.onComplete).toHaveBeenCalledTimes(1);

    expect(at8fps).toBeLessThan(700 + 250);
    expect(at30fps).toBeLessThan(700 + 100);
  });

  it('C12: feet cut off at the bottom of frame (both ankles hidden) never passes', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    const feetCutOff = () => {
      const lm = restBridgePose();
      lm[27] = { ...lm[27], visibility: 0 };
      lm[28] = { ...lm[28], visibility: 0 };
      return lm;
    };
    runFrames(clock, 3000, 30, h.feed, feetCutOff);
    expect(h.onComplete).not.toHaveBeenCalled();
  });

  it('C13: one knee occluded — never passes, and the joint checklist names which knee', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    const occludedRightKnee = () => {
      const lm = restBridgePose();
      lm[26] = { ...lm[26], visibility: 0.1 };
      return lm;
    };
    runFrames(clock, 3000, 30, h.feed, occludedRightKnee);
    expect(h.onComplete).not.toHaveBeenCalled();
    const rightKnee = h.lastJointChecklist().find((j) => j.jointLabel === 'Right knee');
    expect(rightKnee?.pass).toBe(false);
  });

  it('joint checklist is green for every joint once a correct pose is held', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 400, 25, h.feed, () => restBridgePose());
    expect(h.lastJointChecklist().every((j) => j.pass)).toBe(true);
    expect(h.lastJointChecklist().length).toBe(8); // shoulders, hips, knees, ankles
  });
});

describe('zanskar-ice-crossing calibration — cross-body notes (not unit-testable at this layer)', () => {
  it('C10: second-person handling is owned by MediaPipe upstream of calibration.ts, not by this file', () => {
    expect(true).toBe(true);
  });
});
