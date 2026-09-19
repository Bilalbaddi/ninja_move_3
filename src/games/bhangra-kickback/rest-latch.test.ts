/**
 * rest-latch.test.ts — The Bhangra Kickback (D1).
 *
 * Each leg's rest state is judged on every sighted frame, not only inside its own
 * cue window, and against that leg's own resting level. A leg parked behind the
 * hip between kicks must still score; a rep that cannot start because the leg
 * never came down is named, not silently failed.
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxKickScored: vi.fn(), sfxKickIncomplete: vi.fn(),
  sfxBeatCollected: vi.fn(), sfxBaisakhiBeatStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { standingPose } from '@/lib/testing/pose-landmarks';
import { planReps, levelAt, buildFrames } from '@/lib/testing/rep-scenarios';
import { runFrames } from '@/lib/testing/session-replay';
import { GAME, _legForIndex } from './activity';
import { CUE_TIMES, TOTAL_CUES, BASE_N, normalShape, createEngineFor } from './audit-cases';
import { fixtureCalibrationData, TEST_HIP_X, TEST_HIP_Y, TEST_THIGH_LEN } from './test-helpers';
import type { RawGameData, HUDState } from './types';

/** Every leg rests `restExt` thigh-lengths behind the hip; the called leg kicks on top. */
function run(restExt: number, shapeFor: (k: number) => ReturnType<typeof normalShape> | null) {
  const plan = planReps(CUE_TIMES, shapeFor);
  const frames = buildFrames((t) => {
    const { level, cue } = levelAt(plan, t);
    const called = cue < 0 ? null : _legForIndex(cue);
    const ext = (leg: 'LEFT' | 'RIGHT') => (restExt + (called === leg ? level * GAME.EXTENSION_TARGET_K : 0)) * TEST_THIGH_LEN;
    return standingPose({
      hipX: TEST_HIP_X, hipY: TEST_HIP_Y, thighLen: TEST_THIGH_LEN,
      leftKneeBack: ext('LEFT'), rightKneeBack: ext('RIGHT'),
    });
  });
  return runFrames<ReturnType<typeof fixtureCalibrationData>, RawGameData>(createEngineFor, fixtureCalibrationData(), frames);
}

describe('rest latch (Bhangra)', () => {
  // The resting offsets are the same 23% / 51% / 86% of the marker they were at the old
  // 0.35 target (0.08 / 0.18 / 0.30 thigh-lengths); the absolute values move with the target.
  it.each([0.23, 0.51, 0.86])('a leg parked at %s of the marker behind the hip between kicks scores every base rep', (restFrac) => {
    const restExt = restFrac * GAME.EXTENSION_TARGET_K;
    const { raw } = run(restExt, (k) => normalShape(k, 1.3));
    expect(raw!.repLog).toHaveLength(TOTAL_CUES);
    // The base round: nothing is locked out. (The special moment's own lower window is D4's.)
    expect(raw!.repLog.filter((r) => r.mode === 'base' && r.result === 'clean')).toHaveLength(BASE_N);
    // Neither leg ends up locked out: both legs score in the base round.
    expect(new Set(raw!.repLog.filter((r) => r.result === 'clean' && r.mode === 'base').map((r) => r.leg))).toEqual(new Set(['LEFT', 'RIGHT']));
  });

  it('a rep that cannot start because the leg never came down logs not-returned-to-rest', () => {
    const held = (k: number) => (k === 0 ? { ...normalShape(k), offsetMs: -400, holdMs: 9000 } : k <= 3 ? null : normalShape(k));
    const { raw, huds } = run(0, held);
    expect(raw!.repLog.filter((r) => r.faultReason === 'not-returned-to-rest').length).toBeGreaterThan(0);
    expect((huds as unknown as HUDState[]).some((h) => h.restHint)).toBe(true);
  });

  it('the hint stays off for an ordinary run', () => {
    const { huds } = run(0, (k) => normalShape(k, 1.3));
    expect((huds as unknown as HUDState[]).some((h) => h.restHint)).toBe(false);
  });
});
