/**
 * count-fixes.test.ts — The Bhangra Kickback: the rep-count fixes, pinned.
 *
 * Every rule here is one the count-audit found broken. Each section says which.
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxKickScored: vi.fn(), sfxKickIncomplete: vi.fn(),
  sfxBeatCollected: vi.fn(), sfxBaisakhiBeatStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { standingPose } from '@/lib/testing/pose-landmarks';
import { buildFrames, withPause } from '@/lib/testing/rep-scenarios';
import { runFrames } from '@/lib/testing/session-replay';
import {
  auditCases, runCase, runCaseSeeds, CUE_TIMES, TOTAL_CUES, kickPose, createEngineFor, type AuditCase,
} from './audit-cases';
import { GAME } from './activity';
import { restPose, fixtureCalibrationData, TEST_HIP_X, TEST_HIP_Y, TEST_THIGH_LEN } from './test-helpers';
import type { RawGameData } from './types';

const byName = (name: string): AuditCase => {
  const c = auditCases().find((x) => x.name === name);
  if (!c) throw new Error(`no audit case named "${name}"`);
  return c;
};

describe('noise: no-movement and cheats score 0 at every jitter level up to heavy', () => {
  const CHEATS = [
    'no movement, no noise', 'no movement + light jitter', 'no movement + medium jitter', 'no movement + heavy jitter',
    'hip-forward lean, no kick', 'hip-forward lean + light jitter', 'hip-forward lean + medium jitter',
    'hip-forward lean + heavy jitter', 'sideways leg lift, not backwards', 'wrong leg only',
  ];
  it.each(CHEATS)('%s => 0 credited (25 seeds where noise is involved)', (name) => {
    const c = byName(name);
    const s = runCaseSeeds(c, c.noise?.jitter ? 25 : 1);
    expect([name, s.max]).toEqual([name, 0]);
  }, 60_000);

  it('a single-sample tracking spike past the marker is not a rep', () => {
    // One 20 ms frame with the called knee far behind the hip, at every cue.
    const spikeAt = CUE_TIMES.map((t) => t + 400);
    const c: AuditCase = {
      name: 'single-frame spike', performed: 0,
      poseAt: (t) => {
        const k = spikeAt.findIndex((s) => t >= s && t < s + 20);
        return k >= 0 ? kickPose(2, k) : restPose();
      },
    };
    expect(runCase(c).row.credited).toBe(0);
  });

  it('but a real kick held ~100 ms past the marker is credited', () => {
    const hold = CUE_TIMES.map((t) => t + 300);
    const c: AuditCase = {
      name: 'short but real kick', performed: TOTAL_CUES,
      poseAt: (t) => {
        const k = hold.findIndex((s) => t >= s && t < s + 120);
        return k >= 0 ? kickPose(1.6, k) : restPose();
      },
    };
    expect(runCase(c).row.credited).toBe(TOTAL_CUES);
  });
});

describe('a genuine performance loses zero reps at the jitter real cameras produce', () => {
  it.each(['genuine + light jitter', 'genuine + medium jitter'])('%s => 15/15 on every one of 25 seeds', (name) => {
    const s = runCaseSeeds(byName(name), 25);
    expect(s.min).toBe(TOTAL_CUES);
  }, 60_000);

  it('the clean perfect trace is unchanged: 15/15 credited, every cue CCC…', () => {
    const r = runCase(byName('middle of window')).row;
    expect(r.outcomes).toBe('C'.repeat(TOTAL_CUES));
    expect([r.baseCredited, r.specialCredited]).toEqual([GAME.BASE_KICK_COUNT, GAME.BAISAKHI_KICK_COUNT]);
  });
});

describe('cue boundaries: a rep still lowering finishes on its own window, once', () => {
  it('the last base rep lowering across the 0:20 Baisakhi start is credited exactly once', () => {
    const r = runCase(byName('last base rep lowers across 0:20, nothing after')).row;
    expect(r.credited).toBe(1);
    expect(r.outcomes[GAME.BASE_KICK_COUNT - 1]).toBe('C');
  });

  it('a genuine slow kicker loses no rep at none / light jitter and at most one at medium', () => {
    expect(runCase(byName('slow kicker (audit profile)')).row.baseCredited).toBe(GAME.BASE_KICK_COUNT);
    expect(runCaseSeeds(byName('slow kicker + light jitter'), 25).min).toBe(GAME.BASE_KICK_COUNT);
    expect(runCaseSeeds(byName('slow kicker + medium jitter'), 25).rows.every((x) => x.baseCredited >= GAME.BASE_KICK_COUNT - 1)).toBe(true);
  }, 60_000);

  it('a kick held up across two cues is credited no more than the reps actually performed', () => {
    const r = runCase(byName('kick held up across two cues')).row;
    expect(r.credited).toBeLessThanOrEqual(r.performed);
    // Cue 4 shares rep 2's leg: it must not be credited for the stale hold.
    expect(r.outcomes[4]).toBe('x');
  });

  it('a rep reaching the marker 100 ms before its window closes is credited', () => {
    { const r = runCase(byName('late (reach 100ms before close)')).row; expect(r.credited).toBe(r.performed); }
  });
});

describe('tracking dropout: blind time is not graded against the patient', () => {
  it('an 800 ms dropout while the leg is coming down still credits the rep (peak and rest were both seen)', () => {
    expect(runCase(byName('dropout while lowering (rep 5)')).row.credited).toBe(TOTAL_CUES);
  });

  it('a dropout that hides the whole peak is not credited, and is logged, not lost', () => {
    const r = runCase(byName('800ms dropout mid-rep (rep 5)')).row;
    expect(r.credited).toBe(TOTAL_CUES - 1);
    expect(r.outcomes).not.toContain('.');
  });

  it('tracking lost from 24 s to the end: every cue still has a log entry, none credited', () => {
    const c = byName('middle of window');
    const blind: AuditCase = { ...c, noise: { dropouts: [{ startMs: 24000, durationMs: 20000 }] } };
    const r = runCase(blind).row;
    expect(r.outcomes).not.toContain('.');
    expect(r.hudTally).toBe(r.credited);
    expect(r.logClean).toBe(r.credited);
  });
});

describe('sanity of the audit fixtures themselves', () => {
  it('rest is well inside the lowered tolerance and a 1.3x kick well past the marker', () => {
    const rest = restPose();
    const kicked = standingPose({ hipX: TEST_HIP_X, hipY: TEST_HIP_Y, thighLen: TEST_THIGH_LEN, leftKneeBack: 1.3 * GAME.EXTENSION_TARGET_K * TEST_THIGH_LEN });
    expect(rest[25].x - kicked[25].x).toBeGreaterThan(GAME.EXTENSION_TARGET_K * TEST_THIGH_LEN);
  });
});

describe('pause and resume mid-rep', () => {
  // Pause 30 s in the middle of rep 5's kick, and again in the middle of its
  // lowering: the frozen span is not round time, so the rep neither drops nor
  // double-counts, and the round still ends with every cue accounted for.
  const c = () => byName('middle of window');
  it.each([
    ['rising', CUE_TIMES[4] + 450],
    ['lowering', CUE_TIMES[4] + 300 + 400 + 200 + 150],
  ])('paused while %s => still 15/15, once each', (_label, atMs) => {
    const frames = buildFrames(c().poseAt, { seed: 1234 });
    const { frames: paused, events } = withPause(frames, atMs, 30_000);
    const out = runFrames<ReturnType<typeof fixtureCalibrationData>, RawGameData>(createEngineFor, fixtureCalibrationData(), paused, { events });
    expect(out.completed).toBe(true);
    const raw = out.raw!;
    expect(raw.cleanKicksCompleted + raw.baisakhiBeatKicksCompleted).toBe(TOTAL_CUES);
    expect(raw.repLog).toHaveLength(TOTAL_CUES);
    expect(new Set(raw.repLog.map((r) => `${r.mode}:${r.idx}`)).size).toBe(TOTAL_CUES);
  });
});
