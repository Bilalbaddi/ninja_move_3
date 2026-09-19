/**
 * side-swap.test.ts — The Zanskar Ice Crossing (D6).
 *
 * A march reads one side against the other, and the model routinely swaps the LEFT /
 * RIGHT labels for a few frames. Probed FIRST, against the engine without protection:
 * a swap landing on the lifted hold cost a rep at 2 frames and three reps at 3+ — so
 * the shared PairIdentity (lib/joint-focus/pair-identity.ts) is wired in here too.
 * This pins that: a 1-5 frame swap at the top of a march leaves the whole per-rep log
 * identical to the swap-free run.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxMarchScored: vi.fn(), sfxHipSagFault: vi.fn(),
  sfxCrystalCollected: vi.fn(), sfxFrozenCrossingStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applySwap } from '@/lib/testing/noise';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import { makeActivityHarness, driveRound, cleanPerformer, mirroredBaseSchedule } from './test-helpers';
import type { RawGameData, HUDState } from './types';

let clock: FakeClock;
afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

interface Played { raw: RawGameData; swappedFlags: boolean[] }

function play(windows: { startMs: number; frames: number }[]): Played {
  clock = installFakeClock(0);
  const h = makeActivityHarness();
  const base = cleanPerformer();
  const poseAt = (t: number): RawLandmark[] => {
    let lm = base(t);
    if (windows.some((w) => t >= w.startMs && t < w.startMs + w.frames * 20)) {
      // The model swaps every left/right pair at once.
      lm = applySwap(lm, 11, 12); lm = applySwap(lm, 23, 24); lm = applySwap(lm, 25, 26); lm = applySwap(lm, 27, 28);
    }
    return lm;
  };
  driveRound(clock, h, poseAt);
  const raw = h.onComplete.mock.calls[0][0] as RawGameData;
  const swappedFlags = h.onHUDUpdate.mock.calls.map((c) => (c[0] as HUDState).kneesSwapped);
  clock.restore();
  return { raw, swappedFlags };
}

/** A swap on the lifted hold of marches 3, 6 and 9 (the hold is 130-300 ms after the cue). */
const swapWindows = (n: number, offsetMs = 160) => {
  const sched = mirroredBaseSchedule();
  return [3, 6, 9].map((k) => ({ startMs: sched[k].timeMs + offsetMs, frames: n }));
};

describe('a 1-5 frame label swap on the lifted hold never costs a march (Zanskar)', () => {
  const baseline = play([]);

  it('the swap-free baseline credits every march', () => {
    expect(baseline.raw.cleanMarchesCompleted).toBe(20);
  });

  it.each([1, 2, 3, 4, 5])('%i-frame swap: the per-rep log is identical to the baseline', (n) => {
    const out = play(swapWindows(n));
    expect(out.raw.repLog).toEqual(baseline.raw.repLog);
    expect(out.raw.baseScore).toBe(baseline.raw.baseScore);
    expect(out.raw.bonusScore).toBe(baseline.raw.bonusScore);
  });

  it('the overlay is told which assignment the engine used, for the swapped frames only', () => {
    const out = play(swapWindows(3));
    expect(out.swappedFlags.some(Boolean)).toBe(true);
    let run = 0, longest = 0;
    for (const f of out.swappedFlags) { run = f ? run + 1 : 0; longest = Math.max(longest, run); }
    expect(longest).toBeLessThanOrEqual(5);
  });

  it('a label flip that persists (a real change) is followed: the engine stops correcting after a few frames', () => {
    const out = play(swapWindows(30));
    let run = 0, longest = 0;
    for (const f of out.swappedFlags) { run = f ? run + 1 : 0; longest = Math.max(longest, run); }
    expect(longest).toBeGreaterThan(0);
    expect(longest).toBeLessThanOrEqual(5);
  });
});
