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
import {
  auditCases, runCase, runCaseSeeds, CUE_TIMES, TOTAL_CUES, kickPose, type AuditCase,
} from './audit-cases';
import { GAME } from './activity';
import { restPose, TEST_HIP_X, TEST_HIP_Y, TEST_THIGH_LEN } from './test-helpers';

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

describe('sanity of the audit fixtures themselves', () => {
  it('rest is well inside the lowered tolerance and a 1.3x kick well past the marker', () => {
    const rest = restPose();
    const kicked = standingPose({ hipX: TEST_HIP_X, hipY: TEST_HIP_Y, thighLen: TEST_THIGH_LEN, leftKneeBack: 1.3 * GAME.EXTENSION_TARGET_K * TEST_THIGH_LEN });
    expect(rest[25].x - kicked[25].x).toBeGreaterThan(GAME.EXTENSION_TARGET_K * TEST_THIGH_LEN);
  });
});
