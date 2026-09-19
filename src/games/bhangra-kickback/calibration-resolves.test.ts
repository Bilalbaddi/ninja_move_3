/**
 * calibration-resolves.test.ts — calibration ALWAYS resolves.
 *
 * Whatever the camera hands it — clean, jittery to the deliberate worst case,
 * flickering, blind, garbage, NaN, or nothing at all — calibration either
 * completes or times out (to the setup tip and a working Retry) within the
 * timeout. It must never sit forever on a resetting progress bar.
 *
 * Pinned regression: heavy-jitter calibration used to resolve only after up to
 * 25 s (the hold reset on any single failing frame), and never at all if the
 * frames stopped arriving.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxKickScored: vi.fn(), sfxKickIncomplete: vi.fn(),
  sfxBeatCollected: vi.fn(), sfxBaisakhiBeatStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { createCalibrationEngine, type CalibrationCallbacks } from './calibration';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter, seededRandom, type JitterLevel } from '@/lib/testing/noise';
import { blankFrame, standingPose, type RawLandmark } from '@/lib/testing/pose-landmarks';
import { restPose, TEST_CANVAS, TEST_HIP_X, TEST_HIP_Y, TEST_THIGH_LEN } from './test-helpers';

/** The engine's own timeout (calibration.ts TIMEOUT_DURATION). */
const TIMEOUT_MS = 30_000;
const FRAME_MS = 33;

type Input = (t: number, rand: () => number) => RawLandmark[] | null;

const jittered = (level: JitterLevel): Input => (_t, rand) => applyJitter(restPose(), level, rand);
const INPUTS: [string, Input][] = [
  ['clean rest pose', () => restPose()],
  ['light jitter', jittered('light')],
  ['medium jitter', jittered('medium')],
  ['heavy jitter (deliberate worst case)', jittered('heavy')],
  ['no body ever', () => null],
  ['body flickering every frame', (t) => (Math.floor(t / FRAME_MS) % 2 === 0 ? restPose() : null)],
  ['body present 1 frame in 5', (t) => (Math.floor(t / FRAME_MS) % 5 === 0 ? restPose() : null)],
  ['knees hidden (visibility 0.1)', () => restPose().map((l, i) => (i === 25 || i === 26 ? { ...l, visibility: 0.1 } : l))],
  ['everything low-visibility', () => restPose(0.2)],
  ['wrong pose: front-on, not side-on', () => standingPose({ hipX: TEST_HIP_X, hipY: TEST_HIP_Y, thighLen: TEST_THIGH_LEN, hipWidthX: 0.2 })],
  ['blank frame, all visibility 0', () => blankFrame()],
  ['garbage: random positions and visibility', (_t, rand) => blankFrame().map(() => ({ x: rand(), y: rand(), z: rand(), visibility: rand() }))],
  ['NaN coordinates', () => restPose().map((l) => ({ ...l, x: NaN, y: NaN }))],
  ['infinite coordinates', () => restPose().map((l) => ({ ...l, x: Infinity, y: -Infinity }))],
  ['landmark array too short', () => restPose().slice(0, 5)],
];

function makeEngine() {
  const events: string[] = [];
  let cb: ((lm: unknown, ctx: unknown, w: number, h: number) => void) | null = null;
  let looping = false;
  const callbacks = {
    startDetectionLoop: (c: never) => { cb = c; looping = true; },
    stopDetectionLoop: () => { looping = false; },
    onMessageUpdate: () => {}, onChecklistUpdate: () => {}, onJointChecklistUpdate: () => {},
    onProgressUpdate: () => {}, onTimerUpdate: () => {},
    onTimeout: () => { events.push('timeout'); },
    onComplete: () => { events.push('complete'); },
  } as unknown as CalibrationCallbacks;
  const engine = createCalibrationEngine(callbacks);
  const ctx = createFakeCanvasContext();
  return {
    engine, events,
    isLooping: () => looping,
    feed: (lm: unknown) => { if (looping && cb) cb(lm, ctx, TEST_CANVAS.w, TEST_CANVAS.h); },
  };
}

describe('bhangra calibration always resolves within the timeout, whatever the input', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.useRealTimers(); });

  describe.each(INPUTS)('%s', (_name, input) => {
    it.each([1, 2, 3, 4, 5])('seed %i: exactly one of complete / timeout, once, by the timeout', (seed) => {
      clock = installFakeClock(0);
      const h = makeEngine();
      h.engine.start();
      const rand = seededRandom(seed);
      let resolvedAt = -1;
      for (let t = 0; t <= TIMEOUT_MS + 2000; t += FRAME_MS) {
        clock.advance(FRAME_MS);
        expect(() => h.feed(input(t, rand))).not.toThrow();
        if (resolvedAt < 0 && h.events.length > 0) resolvedAt = t;
      }
      expect(h.events).toHaveLength(1);
      expect(['complete', 'timeout']).toContain(h.events[0]);
      expect(resolvedAt).toBeGreaterThanOrEqual(0);
      expect(resolvedAt).toBeLessThanOrEqual(TIMEOUT_MS + FRAME_MS * 2);
      expect(h.isLooping()).toBe(false);
    });
  });

  it('a noisy camera calibrates PROMPTLY, not at the timeout: heavy jitter completes inside 3 s on every seed', () => {
    for (let seed = 1; seed <= 10; seed++) {
      clock = installFakeClock(0);
      const h = makeEngine();
      h.engine.start();
      const rand = seededRandom(seed);
      for (let t = 0; t <= 3000 && h.events.length === 0; t += FRAME_MS) {
        clock.advance(FRAME_MS);
        h.feed(jittered('heavy')(t, rand));
      }
      expect([seed, h.events]).toEqual([seed, ['complete']]);
      clock.restore();
    }
  });

  it('a genuinely wrong pose still does NOT calibrate: it times out to the setup tip', () => {
    clock = installFakeClock(0);
    const h = makeEngine();
    h.engine.start();
    for (let t = 0; t <= TIMEOUT_MS + 1000; t += FRAME_MS) {
      clock.advance(FRAME_MS);
      h.feed(standingPose({ hipX: TEST_HIP_X, hipY: TEST_HIP_Y, thighLen: TEST_THIGH_LEN, hipWidthX: 0.2 }));
    }
    expect(h.events).toEqual(['timeout']);
  });

  it('frames that stop arriving altogether still time out (wall-clock backstop)', () => {
    vi.useFakeTimers();
    const h = makeEngine();
    h.engine.start();
    h.feed(restPose(0.1)); // one unusable frame, then the camera stalls
    expect(h.events).toEqual([]);
    vi.advanceTimersByTime(TIMEOUT_MS + 2000);
    expect(h.events).toEqual(['timeout']);
    expect(h.isLooping()).toBe(false);
  });

  it('the backstop does not fire after a normal completion, and stop() cancels it', () => {
    vi.useFakeTimers();
    const done = makeEngine();
    done.engine.start();
    const c = installFakeClock(0);
    clock = c;
    for (let t = 0; t <= 1500 && done.events.length === 0; t += FRAME_MS) { c.advance(FRAME_MS); done.feed(restPose()); }
    expect(done.events).toEqual(['complete']);
    vi.advanceTimersByTime(TIMEOUT_MS + 5000);
    expect(done.events).toEqual(['complete']);

    const stopped = makeEngine();
    stopped.engine.start();
    stopped.engine.stop();
    vi.advanceTimersByTime(TIMEOUT_MS + 5000);
    expect(stopped.events).toEqual([]);
  });
});
