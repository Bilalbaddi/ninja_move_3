/**
 * side-swap.test.ts — The Bhangra Kickback (D6).
 *
 * Side-on the two knees overlap and MediaPipe routinely swaps the LEFT / RIGHT
 * landmark labels for a few frames. The engine tells the knees apart by
 * continuity (lib/joint-focus/pair-identity.ts, on the shared SideMappingStabilizer):
 * a 1-5 frame swap during a KICK must not credit the wrong leg and must not drop the
 * rep; a change that persists is real and is followed.
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxKickScored: vi.fn(), sfxKickIncomplete: vi.fn(),
  sfxBeatCollected: vi.fn(), sfxBaisakhiBeatStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { applySwap } from '@/lib/testing/noise';
import { buildFrames, type ScenarioNoise } from '@/lib/testing/rep-scenarios';
import { runFrames, type TimedFrame } from '@/lib/testing/session-replay';
import { auditCases, CUE_TIMES, normalShape, createEngineFor, type AuditCase } from './audit-cases';
import { fixtureCalibrationData } from './test-helpers';
import type { RawGameData, HUDState } from './types';

const byName = (name: string): AuditCase => {
  const c = auditCases().find((x) => x.name === name);
  if (!c) throw new Error(`no audit case named "${name}"`);
  return c;
};

/** MediaPipe swaps every left/right pair at once; hips coincide side-on, knees do not. */
function swapLandmarks(frame: TimedFrame): TimedFrame {
  if (!frame.lm) return frame;
  let lm = applySwap(frame.lm, 23, 24);
  lm = applySwap(lm, 25, 26);
  lm = applySwap(lm, 27, 28);
  return { ...frame, lm };
}

/** Swap the labels for `frames` frames starting at `startMs` (frames are 20 ms apart). */
function withSwaps(frames: TimedFrame[], windows: { startMs: number; frames: number }[]): TimedFrame[] {
  return frames.map((f) => (windows.some((w) => f.t >= w.startMs && f.t < w.startMs + w.frames * 20) ? swapLandmarks(f) : f));
}

function play(c: AuditCase, windows: { startMs: number; frames: number }[], noise: ScenarioNoise = {}) {
  const frames = withSwaps(buildFrames(c.poseAt, { ...c.noise, ...noise, seed: 1234 }), windows);
  return runFrames<ReturnType<typeof fixtureCalibrationData>, RawGameData>(createEngineFor, fixtureCalibrationData(), frames);
}

/** A swap at the TOP of the KICK of reps 3, 6, 9 and 14 (a base rep each phase): the moment
 *  the two labels read furthest apart, so the moment a swap does the most harm. */
const swapWindowsFor = (n: number) => [3, 6, 9, 14].map((k) => {
  const s = normalShape(k);
  return { startMs: CUE_TIMES[k] + s.offsetMs + 0.85 * s.riseMs, frames: n };
});

describe('a 1-5 frame label swap during the KICK never credits the wrong leg and never drops the rep', () => {
  const baseline = play(byName('middle of window'), []);
  it('the baseline credits every cue on its called leg', () => {
    expect(baseline.raw!.repLog.every((r) => r.result === 'clean')).toBe(true);
  });

  it.each([1, 2, 3, 4, 5])('%i-frame swap: the same reps are credited on the same legs', (n) => {
    const out = play(byName('middle of window'), swapWindowsFor(n));
    // The whole per-rep log — legs, results, peaks and the instant each rep lowered — is the
    // baseline's: the swap left no trace.
    expect(out.raw!.repLog).toEqual(baseline.raw!.repLog);
    expect(out.raw!.baseScore).toBe(baseline.raw!.baseScore);
    expect(out.raw!.bonusScore).toBe(baseline.raw!.bonusScore);
  });

  it.each([3, 4, 5])('%i-frame swap while the WRONG leg is kicked: still 0 credited', (n) => {
    const out = play(byName('wrong leg only'), swapWindowsFor(n));
    expect(out.raw!.repLog.filter((r) => r.result === 'clean')).toHaveLength(0);
  });

  it('the overlay is told which assignment the engine used (kneesSwapped) — for the swapped frames only', () => {
    const out = play(byName('middle of window'), swapWindowsFor(3));
    const flags = (out.huds as unknown as HUDState[]).map((h) => h.kneesSwapped);
    expect(flags.some(Boolean)).toBe(true);
    // Never more than the five frames the stabilizer holds through, in any single run.
    let run = 0, longest = 0;
    for (const f of flags) { run = f ? run + 1 : 0; longest = Math.max(longest, run); }
    expect(longest).toBeLessThanOrEqual(5);
  });

  it('with light jitter the same holds', () => {
    const out = play(byName('middle of window'), swapWindowsFor(3), { jitter: 'light' });
    expect(out.raw!.repLog.filter((r) => r.result === 'clean')).toHaveLength(out.raw!.repLog.length);
  });
});

describe('a genuine change of stance (a label flip that persists 500 ms+) is followed', () => {
  it('after the stabilizer’s few frames the engine stops correcting and reads the labels', () => {
    const s = normalShape(6);
    const startMs = CUE_TIMES[6] + s.offsetMs + 0.6 * s.riseMs;
    const out = play(byName('middle of window'), [{ startMs, frames: 30 }]); // 600 ms
    const flags = (out.huds as unknown as HUDState[]).map((h) => h.kneesSwapped);
    let run = 0, longest = 0;
    for (const f of flags) { run = f ? run + 1 : 0; longest = Math.max(longest, run); }
    expect(longest).toBeGreaterThan(0);
    expect(longest).toBeLessThanOrEqual(5); // corrected for at most 5 frames, then the flip is accepted as real
  });
});
