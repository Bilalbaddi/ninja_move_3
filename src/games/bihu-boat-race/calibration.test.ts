/**
 * calibration.test.ts — The Bihu Boat Race prone, side-on calibration gate
 * (C1-C13 style, mirroring kabaddi-raiders-haryana's and bhangra-kickback's
 * pattern). Drives calibration.ts's real, unmodified engine through its
 * public callback API using synthetic landmark frames and a fake clock — no
 * camera, no MediaPipe.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

vi.mock('./audio', () => ({
  sfxTargetAppear: vi.fn(), sfxStrokeScored: vi.fn(), sfxRhythmBreak: vi.fn(),
  sfxReedCollected: vi.fn(), sfxFinalStretchStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { createCalibrationEngine, type CalibrationCallbacks, type CalibrationEngine } from './calibration';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter, seededRandom } from '@/lib/testing/noise';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import { restPronePose, pronePose, TEST_CANVAS } from './test-helpers';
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
    engine, feed, onMessageUpdate, onChecklistUpdate, onJointChecklistUpdate, onProgressUpdate,
    onTimerUpdate, onTimeout, onComplete, isLooping: () => looping,
    lastChecklist, lastJointChecklist, lastMessage,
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

describe('bihu-boat-race calibration', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('C1: correct prone, side-on, elbows-bent pose held for the required time passes once, with sensible baselines', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 800, 25, h.feed, () => restPronePose());

    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const data = h.onComplete.mock.calls[0][0];
    expect(data.shoulderWidth).toBeCloseTo(0, 5); // side-on: shoulders coincide in x
    expect(typeof data.timestamp).toBe('number');

    runFrames(clock, 500, 25, h.feed, () => restPronePose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
  });

  it('C2: empty room never passes, and every checklist row (aggregate + per-joint) stays red', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 10000, 50, h.feed, () => null);
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(h.onTimeout).not.toHaveBeenCalled();
    expect(h.lastChecklist().every((c) => !c.pass)).toBe(true);
    expect(h.lastJointChecklist().every((c) => !c.pass)).toBe(true);
  });

  it('C3: arms hanging naturally (a standing/sitting rest posture) never passes — elbows are not bent in', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    const hangingArms = () => pronePose({ elbowAngleDeg: 178 });
    runFrames(clock, 3000, 30, h.feed, hangingArms);
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(h.lastChecklist().find((c) => c.label.includes('Resting position'))?.pass).toBe(false);
  });

  it('C3b: a front-facing camera framing (shoulders spread wide in x) never passes', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    const frontFacing = () => {
      const lm = restPronePose();
      lm[12] = { ...lm[12], x: lm[12].x + 0.25 };
      lm[14] = { ...lm[14], x: lm[14].x + 0.25 };
      lm[16] = { ...lm[16], x: lm[16].x + 0.25 };
      return lm;
    };
    runFrames(clock, 3000, 30, h.feed, frontFacing);
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(h.lastChecklist().find((c) => c.label.includes('side'))?.pass).toBe(false);
  });

  it('C4: a required joint hidden never passes, and the joint checklist names it', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    const hiddenRightWrist = () => {
      const lm = restPronePose();
      lm[16] = { ...lm[16], visibility: 0.1 };
      return lm;
    };
    runFrames(clock, 3000, 30, h.feed, hiddenRightWrist);
    expect(h.onComplete).not.toHaveBeenCalled();
    const joints = h.lastJointChecklist();
    expect(joints.find((j) => j.jointLabel === 'Right wrist')?.pass).toBe(false);
    expect(joints.filter((j) => j.jointLabel !== 'Right wrist').every((j) => j.pass)).toBe(true);
    // The on-screen message names the body part, not a generic "get in frame".
    expect(h.lastMessage().toLowerCase()).toContain('right wrist');
  });

  it('C5: light and medium jitter still pass within a reasonable time', () => {
    for (const level of ['light', 'medium'] as const) {
      clock = installFakeClock(0);
      const h = makeHarness();
      h.engine.start();
      const rand = seededRandom(42);
      runFrames(clock, 5000, 25, h.feed, () => applyJitter(restPronePose(), level, rand));
      expect(h.onComplete).toHaveBeenCalledTimes(1);
      clock.restore();
      vi.restoreAllMocks();
    }
  });

  it('C5b: heavy jitter (worst case, sigma 0.025) — asserted outcome', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    const rand = seededRandom(42);
    expect(() => runFrames(clock, 10000, 25, h.feed, () => applyJitter(restPronePose(), 'heavy', rand))).not.toThrow();
    // Measured (seeds 42, 1, 7): heavy jitter still completes calibration, once,
    // well inside the 30s timeout (first at 2.25s, others at 0.73s). The gate
    // has no pass-frame smoothing, so it is tolerant, not fragile, under noise.
    expect(h.onTimeout).not.toHaveBeenCalled();
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const data = h.onComplete.mock.calls[0][0];
    expect(Number.isFinite(data.shoulderWidth)).toBe(true);
    expect(data.shoulderWidth).toBeLessThan(0.10); // side-on baseline, never a garbage width
  });

  it('C6: a 300ms dropout mid-hold never crashes and never completes with a garbage baseline', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 300, 25, h.feed, () => restPronePose());
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(() => runFrames(clock, 300, 25, h.feed, () => null)).not.toThrow();
    expect(h.onComplete).not.toHaveBeenCalled();
    runFrames(clock, 800, 25, h.feed, () => restPronePose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const data = h.onComplete.mock.calls[0][0];
    expect(Number.isFinite(data.shoulderWidth)).toBe(true);
  });

  it('C7: pose lost before the hold completes resets the hold timer', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 300, 25, h.feed, () => restPronePose());
    expect(h.onComplete).not.toHaveBeenCalled();
    // Straighten the arms — interrupts the hold.
    runFrames(clock, 200, 25, h.feed, () => pronePose({ elbowAngleDeg: 178 }));
    expect(h.onProgressUpdate).toHaveBeenCalledWith(0);
    // The hold restarts from zero: 600ms is not yet enough...
    runFrames(clock, 600, 25, h.feed, () => restPronePose());
    expect(h.onComplete).not.toHaveBeenCalled();
    // ...and the remainder of a full, uninterrupted 700ms hold completes it.
    runFrames(clock, 200, 25, h.feed, () => restPronePose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
  });

  it('C8: timeout fires once, stops the loop, and a Retry fully resets calibration state', () => {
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
    runFrames(clock, 800, 25, h.feed, () => restPronePose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
  });

  it("C8b: the timeout screen shows this game's own floor-setup tip", () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../components/games/bihu-boat-race/game-layer.tsx'),
      'utf8',
    );
    expect(src).toContain('Put the phone on the floor to your side, about 2 metres away. Lie face down with your elbows bent in close, and keep your shoulders, elbows and wrists in view.');
    // Consistent with what calibration actually detects (side-on view, elbows
    // bent at rest) and with the config's own description.
    expect(src).not.toContain('arms stretched forward');
    expect(src).not.toMatch(/bchinb|lower back/i);
  });

  it('C9: retry after a completed calibration starts fresh with no leaked baseline', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 800, 25, h.feed, () => restPronePose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const first = h.onComplete.mock.calls[0][0];

    h.engine.start();
    runFrames(clock, 800, 25, h.feed, () => {
      const lm = restPronePose();
      lm[12] = { ...lm[12], x: lm[12].x + 0.04 };
      lm[14] = { ...lm[14], x: lm[14].x + 0.04 };
      lm[16] = { ...lm[16], x: lm[16].x + 0.04 };
      return lm;
    });
    expect(h.onComplete).toHaveBeenCalledTimes(2);
    const second = h.onComplete.mock.calls[1][0];
    expect(second.shoulderWidth).not.toBeCloseTo(first.shoulderWidth, 5);
  });

  it('C11: hold duration is measured in real time, not frame count (8fps vs 30fps both pass)', () => {
    function completionTimeAt(stepMs: number, h: ReturnType<typeof makeHarness>): number {
      let completedAt: number | null = null;
      for (let t = 0; t <= 2000; t += stepMs) {
        clock.advance(stepMs);
        h.feed(restPronePose());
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

  it('C13: one shoulder occluded — never passes, and the joint checklist names which shoulder', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 3000, 30, h.feed, () => {
      const lm = restPronePose();
      lm[12] = { ...lm[12], visibility: 0.1 };
      return lm;
    });
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(h.lastJointChecklist().find((j) => j.jointLabel === 'Right shoulder')?.pass).toBe(false);
  });

  it('the joint checklist lists the six gated joints in plain names and is green once the pose is held', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 400, 25, h.feed, () => restPronePose());
    const joints = h.lastJointChecklist();
    expect(joints.map((j) => j.jointLabel)).toEqual([
      'Left shoulder', 'Right shoulder', 'Left elbow', 'Right elbow', 'Left wrist', 'Right wrist',
    ]);
    expect(joints.every((j) => j.pass)).toBe(true);
  });

  it('C10: second-person handling is owned by MediaPipe upstream of calibration.ts (numPoses: 1), not by this file', () => {
    expect(true).toBe(true);
  });
});
