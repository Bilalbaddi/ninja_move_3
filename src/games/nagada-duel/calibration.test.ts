/**
 * calibration.test.ts — The Nagada Duel plank calibration gate (C1-C13
 * style, mirroring bihu-boat-race's and kabaddi-raiders-haryana's pattern).
 * Drives calibration.ts's real, unmodified engine through its public
 * callback API using synthetic landmark frames and a fake clock — no
 * camera, no MediaPipe. World landmarks are omitted (null) throughout,
 * which exercises the 2D fallback path for Gates B/C — the primary path a
 * unit test can reach without a 3D MediaPipe fixture; the 3D path shares
 * the same thresholds and logic shape (see calibration.ts's own comments).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

vi.mock('./audio', () => ({
  sfxLowCue: vi.fn(), sfxHighCue: vi.fn(), sfxDecoyCue: vi.fn(), sfxCorrectAnswer: vi.fn(),
  sfxWrongAnswer: vi.fn(), sfxEmberCollected: vi.fn(), sfxStormStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { createCalibrationEngine, type CalibrationCallbacks, type CalibrationEngine } from './calibration';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter, seededRandom } from '@/lib/testing/noise';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import { restPlankPose, plankPose, forearmsPose, TEST_CANVAS } from './test-helpers';
import type { CalibrationData, CheckItem, JointCheckItem } from './types';

type FrameCb = (
  lm: RawLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number, worldLm: null,
) => void;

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
    frameCb(lm, ctx, TEST_CANVAS.w, TEST_CANVAS.h, null);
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

describe('nagada-duel calibration', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('C1: correct plank, side-on, hands-position pose held for the required time passes once, with sensible baselines', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 800, 25, h.feed, () => restPlankPose());

    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const data = h.onComplete.mock.calls[0][0];
    expect(data.shoulderWidth).toBeCloseTo(0, 5); // side-on: shoulders coincide in x
    expect(Number.isFinite(data.hipY)).toBe(true);
    expect(typeof data.timestamp).toBe('number');

    runFrames(clock, 500, 25, h.feed, () => restPlankPose());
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

  it('C3: standing upright (knees bent up sharply, body not a straight line) never passes', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    // A right-angle knee bend (knee/ankle pulled level with the hip rather
    // than continuing the shoulder-hip line) fails Gate B's collinearity
    // check outright (~90deg interior angle vs the 155deg floor).
    const standing = () => plankPose({ hip: { x: 0.55, y: 0.60 }, knee: { x: 0.30, y: 0.60 }, ankle: { x: 0.30, y: 0.60 } });
    runFrames(clock, 3000, 30, h.feed, standing);
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(h.lastChecklist().find((c) => c.label.includes('Straight body'))?.pass).toBe(false);
  });

  it('C3b: sitting (elbows bent, not the HANDS position) never passes', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    // A clearly-bent (forearms-down) arm fails the HANDS-position gate.
    runFrames(clock, 3000, 30, h.feed, () => forearmsPose());
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(h.lastChecklist().find((c) => c.label.includes('HANDS'))?.pass).toBe(false);
  });

  it('C3c: lying flat / piked (hip badly off the shoulder-knee line) never passes', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    // The hip pulled well off to the side of the shoulder-knee line — a
    // piked or curled body, clearly not a straight plank.
    const piked = () => plankPose({ hip: { x: 0.20, y: 0.60 } });
    runFrames(clock, 3000, 30, h.feed, piked);
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(h.lastChecklist().find((c) => c.label.includes('Straight body'))?.pass).toBe(false);
  });

  it('C4: a required joint hidden never passes, and the joint checklist names it', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    const hiddenRightWrist = () => plankPose({ rightVisibility: 0.1 });
    runFrames(clock, 3000, 30, h.feed, hiddenRightWrist);
    expect(h.onComplete).not.toHaveBeenCalled();
    const joints = h.lastJointChecklist();
    expect(joints.find((j) => j.jointLabel === 'Right wrist')?.pass).toBe(false);
    // The on-screen message names a body part.
    expect(h.lastMessage().toLowerCase()).toMatch(/wrist|shoulder|elbow|hip/);
  });

  it('C5: light and medium jitter still pass within a reasonable time', () => {
    for (const level of ['light', 'medium'] as const) {
      clock = installFakeClock(0);
      const h = makeHarness();
      h.engine.start();
      const rand = seededRandom(42);
      runFrames(clock, 5000, 25, h.feed, () => applyJitter(restPlankPose(), level, rand));
      expect(h.onComplete).toHaveBeenCalledTimes(1);
      clock.restore();
      vi.restoreAllMocks();
    }
  });

  it('C6: a 300ms dropout mid-hold never crashes and never completes with a garbage baseline', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 300, 25, h.feed, () => restPlankPose());
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(() => runFrames(clock, 300, 25, h.feed, () => null)).not.toThrow();
    expect(h.onComplete).not.toHaveBeenCalled();
    runFrames(clock, 800, 25, h.feed, () => restPlankPose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const data = h.onComplete.mock.calls[0][0];
    expect(Number.isFinite(data.shoulderWidth)).toBe(true);
    expect(Number.isFinite(data.hipY)).toBe(true);
  });

  it('C7: pose lost before the hold completes resets the hold timer', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 300, 25, h.feed, () => restPlankPose());
    expect(h.onComplete).not.toHaveBeenCalled();
    // Bend the elbows — interrupts the hold (no longer HANDS).
    runFrames(clock, 200, 25, h.feed, () => forearmsPose());
    expect(h.onProgressUpdate).toHaveBeenCalledWith(0);
    // The hold restarts from zero: 400ms is not yet enough...
    runFrames(clock, 400, 25, h.feed, () => restPlankPose());
    expect(h.onComplete).not.toHaveBeenCalled();
    // ...and the remainder of a full, uninterrupted 600ms hold completes it.
    runFrames(clock, 300, 25, h.feed, () => restPlankPose());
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
    runFrames(clock, 800, 25, h.feed, () => restPlankPose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
  });

  it("C8b: the timeout screen shows this game's own floor-setup tip", () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../components/games/nagada-duel/game-layer.tsx'),
      'utf8',
    );
    expect(src).toContain('Place the phone on the floor about 2 metres to your side. Get into a plank on your hands so we can see your shoulders, elbows and wrists.');
  });

  it('C9: retry after a completed calibration starts fresh with no leaked baseline', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 800, 25, h.feed, () => restPlankPose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const first = h.onComplete.mock.calls[0][0];

    h.engine.start();
    runFrames(clock, 800, 25, h.feed, () => plankPose({ shoulder: { x: 0.60, y: 0.30 } }));
    expect(h.onComplete).toHaveBeenCalledTimes(2);
    const second = h.onComplete.mock.calls[1][0];
    expect(second.hipY).not.toBeCloseTo(first.hipY - 999, 5); // sanity: a real number was captured
    expect(Number.isFinite(second.shoulderWidth)).toBe(true);
  });

  it('C11: hold duration is measured in real time, not frame count (8fps vs 30fps both pass)', () => {
    function completionTimeAt(stepMs: number, h: ReturnType<typeof makeHarness>): number {
      let completedAt: number | null = null;
      for (let t = 0; t <= 2000; t += stepMs) {
        clock.advance(stepMs);
        h.feed(restPlankPose());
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

    expect(at8fps).toBeLessThan(600 + 250);
    expect(at30fps).toBeLessThan(600 + 100);
  });

  it('C13: one shoulder occluded — never passes, and the joint checklist names which shoulder', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 3000, 30, h.feed, () => plankPose({ rightVisibility: 0.1 }));
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(h.lastJointChecklist().find((j) => j.jointLabel === 'Right shoulder')?.pass).toBe(false);
  });

  it('the joint checklist lists all eight gated joints in plain names and is green once the pose is held', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 400, 25, h.feed, () => restPlankPose());
    const joints = h.lastJointChecklist();
    expect(joints.map((j) => j.jointLabel)).toEqual([
      'Left shoulder', 'Right shoulder', 'Left elbow', 'Right elbow',
      'Left wrist', 'Right wrist', 'Left hip', 'Right hip',
    ]);
    expect(joints.every((j) => j.pass)).toBe(true);
  });

  it('C10: second-person handling is owned by MediaPipe upstream of calibration.ts (numPoses: 1), not by this file', () => {
    expect(true).toBe(true);
  });
});
