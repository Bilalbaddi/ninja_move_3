/**
 * sway-reminder.test.ts — the "Hold your chair" sway reminder (Section
 * 5.8): display-only, at most once every 8s, and must never affect
 * scoring. Isolates sway from the torso-lean compensation bug by shifting
 * the HIP AND KNEE together (a true whole-body lateral shift, e.g. a
 * camera nudge or the patient repositioning) — since `_extension` is
 * `hip.x - knee.x`, shifting both by the same amount leaves it completely
 * unchanged, so any score difference here would prove sway detection
 * leaked into scoring, not just that torso-lean (Q6, a DIFFERENT known
 * bug) did.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxKickScored: vi.fn(), sfxKickIncomplete: vi.fn(),
  sfxBeatCollected: vi.fn(), sfxBaisakhiBeatStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { standingPose } from '@/lib/testing/pose-landmarks';
import { GameEventBus } from '@/lib/fun/event-bus';
import { cleanPerformerFrame, driveRound, makeActivityHarness } from './test-helpers';
import type { RawGameData } from './types';

const SWAY_SHIFT = 0.10; // > GAME.SWAY_DRIFT_K (0.5 thigh-lengths = 0.075 here)

function wholeBodyShiftedCleanFrame(elapsedMs: number) {
  const half = 100; // matches cleanPerformerFrame's default period/2
  const extended = Math.floor(elapsedMs / half) % 2 === 0;
  const back = extended ? 0.35 * 0.15 * 1.6 : 0;
  return standingPose({
    hipX: 0.5 + SWAY_SHIFT, hipY: 0.55, thighLen: 0.15,
    leftKneeBack: back, rightKneeBack: back, // same offsets as cleanPerformerFrame — hip.x-knee.x unchanged
  });
}

describe('sway reminder (Section 5.8)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('fires at most once every 8 seconds over a full round', () => {
    clock = installFakeClock(0);
    const bus = new GameEventBus();
    const swayAtMs: number[] = [];
    bus.on('swayWarning', () => { swayAtMs.push(clock.now()); });
    const h = makeActivityHarness(bus);
    driveRound(clock, h, wholeBodyShiftedCleanFrame);

    expect(swayAtMs.length).toBeGreaterThan(0);
    for (let i = 1; i < swayAtMs.length; i++) {
      expect(swayAtMs[i] - swayAtMs[i - 1]).toBeGreaterThanOrEqual(8000);
    }
    // At most one per 8s across a 30s round.
    expect(swayAtMs.length).toBeLessThanOrEqual(4);
  });

  it('never affects scoring — a whole-body-shifted clean performer scores IDENTICALLY to an unshifted one', () => {
    clock = installFakeClock(0);
    const baseline = makeActivityHarness();
    driveRound(clock, baseline, (t) => cleanPerformerFrame(t, 200));
    const rawBaseline = baseline.onComplete.mock.calls[0][0] as RawGameData;
    clock.restore();

    clock = installFakeClock(0);
    const shifted = makeActivityHarness();
    driveRound(clock, shifted, wholeBodyShiftedCleanFrame);
    const rawShifted = shifted.onComplete.mock.calls[0][0] as RawGameData;

    expect(rawShifted.baseScore).toBe(rawBaseline.baseScore);
    expect(rawShifted.bonusScore).toBe(rawBaseline.bonusScore);
    expect(rawShifted.cleanKicksCompleted).toBe(rawBaseline.cleanKicksCompleted);
  });

  it('never fires for a performer who never sways (no false reminders)', () => {
    clock = installFakeClock(0);
    const bus = new GameEventBus();
    const sway = vi.fn();
    bus.on('swayWarning', sway);
    const h = makeActivityHarness(bus);
    driveRound(clock, h, (t) => cleanPerformerFrame(t, 200));
    expect(sway).not.toHaveBeenCalled();
  });
});
