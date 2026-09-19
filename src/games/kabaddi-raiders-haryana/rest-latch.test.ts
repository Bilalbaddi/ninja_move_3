/**
 * rest-latch.test.ts — The Kabaddi Raiders of Haryana (D1).
 *
 * The rest state is judged on every sighted frame, against the patient's own
 * resting level: a patient who rests with the knees well up must still be able to
 * rep, and a rep that cannot start because the knees never came down is named,
 * not silently failed.
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkerAppear: vi.fn(), sfxTuckScored: vi.fn(), sfxMomentumFault: vi.fn(),
  sfxRaidPointCollected: vi.fn(), sfxFinalRaidStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { planReps, levelAt, buildFrames } from '@/lib/testing/rep-scenarios';
import { runFrames } from '@/lib/testing/session-replay';
import { CUE_TIMES, TARGET_TUCK_FRAC, TOTAL_CUES, BASE_N, normalShape, createEngineFor } from './audit-cases';
import { fixtureCalibrationData, supinePose } from './test-helpers';
import type { RawGameData, HUDState } from './types';

function run(restFrac: number, shapeFor: (k: number) => ReturnType<typeof normalShape> | null) {
  const plan = planReps(CUE_TIMES, shapeFor);
  const frames = buildFrames((t) => supinePose({ tuckFrac: (restFrac + levelAt(plan, t).level) * TARGET_TUCK_FRAC }));
  return runFrames<ReturnType<typeof fixtureCalibrationData>, RawGameData>(createEngineFor, fixtureCalibrationData(), frames);
}

describe('rest latch (Kabaddi)', () => {
  it.each([0.25, 0.51, 0.86])('a patient who rests at %s of the marker reach is credited on every base rep', (restFrac) => {
    const { raw } = run(restFrac, (k) => normalShape(k, 1.3));
    expect(raw!.repLog).toHaveLength(TOTAL_CUES);
    // The base round: nothing is locked out. (The special moment's own lower window is D4's.)
    expect(raw!.repLog.filter((r) => r.mode === 'base' && r.result === 'clean')).toHaveLength(BASE_N);
  });

  it('a rep that cannot start because the knees never came down logs not-returned-to-rest, never a silent rise-timeout', () => {
    // Knees are up before the first cue and stay up through the first three cues
    // (held until the third cue's whole window has closed, whatever the cadence).
    const heldMs = CUE_TIMES[3] - CUE_TIMES[0] + 400;
    const held = (k: number) => (k === 0 ? { ...normalShape(k), offsetMs: -400, holdMs: heldMs } : k <= 2 ? null : normalShape(k));
    const { raw, huds } = run(0, held);
    const log = raw!.repLog;
    const named = log.filter((r) => r.faultReason === 'not-returned-to-rest');
    expect(named.length).toBeGreaterThan(0);
    expect(log.some((r) => r.faultReason === 'rise-timeout' && r.cueElapsedMs < heldMs)).toBe(false);
    // The patient is told, kindly, and it never reaches the score.
    expect((huds as unknown as HUDState[]).some((h) => h.restHint)).toBe(true);
  });

  it('the hint stays off for an ordinary run', () => {
    const { huds } = run(0, (k) => normalShape(k, 1.3));
    expect((huds as unknown as HUDState[]).some((h) => h.restHint)).toBe(false);
  });
});
