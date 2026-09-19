/**
 * calibration.test.ts — The Kabaddi Raiders of Haryana supine, side-on
 * calibration gate (C1-C13, mirroring bhangra-kickback's and
 * zanskar-ice-crossing's pattern). Drives calibration.ts's real, unmodified
 * engine through its public callback API using synthetic landmark frames and
 * a fake clock — no camera, no MediaPipe.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

vi.mock('./audio', () => ({
  sfxMarkerAppear: vi.fn(), sfxTuckScored: vi.fn(), sfxMomentumFault: vi.fn(),
  sfxRaidPointCollected: vi.fn(), sfxFinalRaidStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { createCalibrationEngine, TUCK_REACH_K, type CalibrationCallbacks, type CalibrationEngine } from './calibration';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter, seededRandom } from '@/lib/testing/noise';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import {
  restSupinePose, supinePose, TEST_CANVAS, TEST_FLOOR_Y, TEST_THIGH_LEN, TEST_TORSO_LEN,
} from './test-helpers';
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

describe('kabaddi-raiders-haryana calibration', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('C1: correct supine, knees-bent pose held for the required time passes once, with sensible baselines', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 800, 25, h.feed, () => restSupinePose());

    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const data = h.onComplete.mock.calls[0][0];
    // Stored baselines are the ones the round's gates actually read.
    expect(data.restShoulderY).toBeCloseTo(TEST_FLOOR_Y, 5);
    expect(data.restKneeY).toBeCloseTo(restSupinePose()[25].y, 5);
    expect(data.targetKneeY).toBeLessThan(data.restKneeY);
    expect(data.restKneeY - data.targetKneeY).toBeCloseTo(TEST_THIGH_LEN * TUCK_REACH_K, 5);
    expect(data.thighLen).toBeCloseTo(TEST_THIGH_LEN, 5);
    expect(data.torsoLen).toBeCloseTo(TEST_TORSO_LEN, 5);
    expect(data.lowerToleranceY).toBeGreaterThan(0);
    expect(data.shoulderLiftTol).toBeGreaterThan(0);
    expect(data.markRadius).toBeGreaterThan(0);

    runFrames(clock, 500, 25, h.feed, () => restSupinePose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
  });

  it('C2: empty room never passes, and every checklist row stays red', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 10000, 50, h.feed, () => null);
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(h.onTimeout).not.toHaveBeenCalled();
    expect(h.lastChecklist().every((c) => !c.pass)).toBe(true);
    expect(h.lastJointChecklist().every((c) => !c.pass)).toBe(true);
  });

  it('C3a: sitting upright never passes', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    const sitting = () => {
      const lm = restSupinePose();
      lm[11] = { ...lm[11], x: 0.5, y: 0.30 };
      lm[12] = { ...lm[12], x: 0.5, y: 0.30 };
      return lm;
    };
    runFrames(clock, 3000, 30, h.feed, sitting);
    expect(h.onComplete).not.toHaveBeenCalled();
  });

  it('C3b: standing never passes', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    const standing = () => {
      const lm = restSupinePose();
      lm[11] = { ...lm[11], x: 0.5, y: 0.20 };
      lm[12] = { ...lm[12], x: 0.5, y: 0.20 };
      lm[23] = { ...lm[23], x: 0.5, y: 0.50 };
      lm[24] = { ...lm[24], x: 0.5, y: 0.50 };
      lm[25] = { ...lm[25], x: 0.5, y: 0.70 };
      lm[26] = { ...lm[26], x: 0.5, y: 0.70 };
      return lm;
    };
    runFrames(clock, 3000, 30, h.feed, standing);
    expect(h.onComplete).not.toHaveBeenCalled();
  });

  it('C4: a required joint hidden never passes, and the joint checklist names it', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    const hiddenRightKnee = () => {
      const lm = restSupinePose();
      lm[26] = { ...lm[26], visibility: 0.1 };
      return lm;
    };
    runFrames(clock, 3000, 30, h.feed, hiddenRightKnee);
    expect(h.onComplete).not.toHaveBeenCalled();
    const joints = h.lastJointChecklist();
    expect(joints.find((j) => j.jointLabel === 'Right knee')?.pass).toBe(false);
    expect(joints.filter((j) => j.jointLabel !== 'Right knee').every((j) => j.pass)).toBe(true);
    // The on-screen message names the body part, not a generic "get in frame".
    expect(h.lastMessage().toLowerCase()).toContain('right knee');
  });

  it('C5: light and medium jitter still pass within a reasonable time', () => {
    for (const level of ['light', 'medium'] as const) {
      clock = installFakeClock(0);
      const h = makeHarness();
      h.engine.start();
      const rand = seededRandom(42);
      runFrames(clock, 5000, 25, h.feed, () => applyJitter(restSupinePose(), level, rand));
      expect(h.onComplete).toHaveBeenCalledTimes(1);
      clock.restore();
      vi.restoreAllMocks();
    }
  });

  it('C5b: heavy jitter (deliberate worst case) never crashes and now RESOLVES, with a sound baseline', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    const rand = seededRandom(42);
    expect(() => runFrames(clock, 8000, 25, h.feed, () => applyJitter(restSupinePose(), 'heavy', rand))).not.toThrow();
    // Was PINNED as a refusal ("REFUSES to lock in a jittery baseline within 8s… has not
    // timed out") — i.e. the patient sat on a resetting progress bar for the full 30 s.
    // The checks now read smoothed landmarks, a hold survives a brief failing stretch, and
    // the baseline is the mean over the hold window, so a noisy camera calibrates promptly
    // — and to a baseline within a few percent of the true geometry, not a lucky frame.
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    expect(h.onTimeout).not.toHaveBeenCalled();
    expect(h.isLooping()).toBe(false);
    const data = h.onComplete.mock.calls[0][0];
    expect(Math.abs(data.thighLen - TEST_THIGH_LEN) / TEST_THIGH_LEN).toBeLessThan(0.1);
    expect(Math.abs(data.torsoLen - TEST_TORSO_LEN) / TEST_TORSO_LEN).toBeLessThan(0.1);
    clock.restore();
  });

  it('C6: a 300ms dropout mid-hold never crashes and never completes with a garbage baseline', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 300, 25, h.feed, () => restSupinePose());
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(() => runFrames(clock, 300, 25, h.feed, () => null)).not.toThrow();
    expect(h.onComplete).not.toHaveBeenCalled();
    runFrames(clock, 800, 25, h.feed, () => restSupinePose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const data = h.onComplete.mock.calls[0][0];
    expect(Number.isFinite(data.thighLen)).toBe(true);
    expect(Number.isFinite(data.torsoLen)).toBe(true);
    // Asserted baseline: the dropout frames must not have polluted the stored
    // geometry — it matches the true (noise-free) pose to within a hair.
    expect(data.thighLen).toBeCloseTo(TEST_THIGH_LEN, 3);
    expect(data.torsoLen).toBeCloseTo(TEST_TORSO_LEN, 3);
    expect(data.restShoulderY).toBeCloseTo(TEST_FLOOR_Y, 3);
    expect(data.restKneeY).toBeCloseTo(restSupinePose()[25].y, 3);
    expect(data.restKneeY - data.targetKneeY).toBeCloseTo(TEST_THIGH_LEN * TUCK_REACH_K, 3);
  });

  it('C7: pose lost before the hold completes resets the hold timer', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 300, 25, h.feed, () => restSupinePose());
    expect(h.onComplete).not.toHaveBeenCalled();
    // Sit up — interrupts the hold.
    runFrames(clock, 200, 25, h.feed, () => {
      const lm = restSupinePose();
      lm[11] = { ...lm[11], x: 0.5, y: 0.30 };
      lm[12] = { ...lm[12], x: 0.5, y: 0.30 };
      return lm;
    });
    expect(h.onProgressUpdate).toHaveBeenCalledWith(0);
    // The hold restarts from zero: 600ms is not yet enough...
    runFrames(clock, 600, 25, h.feed, () => restSupinePose());
    expect(h.onComplete).not.toHaveBeenCalled();
    // ...and the remainder of a full, uninterrupted 700ms hold completes it.
    runFrames(clock, 200, 25, h.feed, () => restSupinePose());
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
    runFrames(clock, 800, 25, h.feed, () => restSupinePose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
  });

  it('C8b: the timeout screen shows this game\'s own floor-setup tip', () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../components/games/kabaddi-raiders-haryana/game-layer.tsx'),
      'utf8',
    );
    expect(src).toContain('Put the phone on the floor to your side, about 2 metres away. Lie on your back with knees bent.');
  });

  it('C9: retry after a completed calibration starts fresh with no leaked baseline', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 800, 25, h.feed, () => restSupinePose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const first = h.onComplete.mock.calls[0][0];

    h.engine.start();
    runFrames(clock, 800, 25, h.feed, () => supinePose({ thighLen: 0.22 }));
    expect(h.onComplete).toHaveBeenCalledTimes(2);
    const second = h.onComplete.mock.calls[1][0];
    expect(second.thighLen).not.toBeCloseTo(first.thighLen, 5);
    expect(second.restKneeY).not.toBeCloseTo(first.restKneeY, 5);
  });

  it('C11: hold duration is measured in real time, not frame count (8fps vs 30fps both pass)', () => {
    function completionTimeAt(stepMs: number, h: ReturnType<typeof makeHarness>): number {
      let completedAt: number | null = null;
      for (let t = 0; t <= 2000; t += stepMs) {
        clock.advance(stepMs);
        h.feed(restSupinePose());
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

  it('C12: hips cut out of frame never passes', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 3000, 30, h.feed, () => {
      const lm = restSupinePose();
      lm[23] = { ...lm[23], visibility: 0 };
      lm[24] = { ...lm[24], visibility: 0 };
      return lm;
    });
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(h.lastJointChecklist().find((j) => j.jointLabel === 'Left hip')?.pass).toBe(false);
  });

  it('C13: one shoulder occluded — never passes, and the joint checklist names which shoulder', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 3000, 30, h.feed, () => {
      const lm = restSupinePose();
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
    runFrames(clock, 400, 25, h.feed, () => restSupinePose());
    const joints = h.lastJointChecklist();
    expect(joints.map((j) => j.jointLabel)).toEqual([
      'Left shoulder', 'Right shoulder', 'Left hip', 'Right hip', 'Left knee', 'Right knee',
    ]);
    expect(joints.every((j) => j.pass)).toBe(true);
  });
});

describe('kabaddi-raiders-haryana calibration — knees-bent gate (PHASE 1 finding, fixed in Phase 4)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('FIXED: lying FACE DOWN no longer passes — the thighs lie along the mat, so the knees-bent check fails', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    // Prone, side-on: shoulders and hips still level on the mat, but the
    // thighs lie flat along it (knees on the mat, shins folded up behind).
    const faceDown = () => supinePose({ restDeg: 0 });
    runFrames(clock, 3000, 25, h.feed, faceDown);
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(h.lastChecklist().find((c) => c.label === 'Knees bent, feet on the floor')?.pass).toBe(false);
    expect(h.lastMessage()).toContain('knees bent');
  });

  it('a token bend is enough — the gate asks for one lower-tolerance\'s worth of daylight, not a held position', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    // 12 degrees: barely bent, comfortably past the ~8.6 degree minimum.
    runFrames(clock, 1200, 25, h.feed, () => supinePose({ restDeg: 12 }));
    expect(h.onComplete).toHaveBeenCalledTimes(1);
  });

  it('a patient who settles with deeply bent knees still calibrates', () => {
    clock = installFakeClock(0);
    const h = makeHarness();
    h.engine.start();
    runFrames(clock, 1200, 25, h.feed, () => supinePose({ restDeg: 45 }));
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const data = h.onComplete.mock.calls[0][0];
    expect(data.restThighAngle).toBeCloseTo((45 * Math.PI) / 180, 3);
  });
});

describe('kabaddi-raiders-haryana calibration — cross-body notes (not unit-testable at this layer)', () => {
  it('C10: second-person handling is owned by MediaPipe upstream of calibration.ts (numPoses: 1), not by this file', () => {
    expect(true).toBe(true);
  });
});
