/**
 * cadence.test.ts — The Kabaddi Raiders (Prompt D-bis R1).
 *
 * The cues sit at the pace the movement actually costs: 10 base cues at real gaps of
 * 2.4 / 2.0 / 1.7 s, the last one closing before the 0:20 special moment, and a rep that
 * starts on the called leg can be finished before the other leg is called.
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkerAppear: vi.fn(), sfxTuckScored: vi.fn(), sfxMomentumFault: vi.fn(),
  sfxRaidPointCollected: vi.fn(), sfxFinalRaidStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { planReps, levelAt, buildFrames } from '@/lib/testing/rep-scenarios';
import { runFrames } from '@/lib/testing/session-replay';
import { GAME, _buildBaseSchedule, _buildFinalRaidSchedule } from './activity';
import { CUE_TIMES, BASE_N, TARGET_TUCK_FRAC, createEngineFor } from './audit-cases';
import { fixtureCalibrationData, supinePose } from './test-helpers';
import type { RawGameData } from './types';

describe('kabaddi base cue schedule (R1)', () => {
  const base = _buildBaseSchedule();
  const gaps = base.slice(1).map((c, i) => c.timeMs - base[i].timeMs);

  it('offers exactly BASE_TUCK_COUNT (10) cues', () => {
    expect(GAME.BASE_TUCK_COUNT).toBe(10);
    expect(base).toHaveLength(GAME.BASE_TUCK_COUNT);
  });

  it('is three real phases: 2.4 s before 0:10, 2.0 s from 0:10, 1.7 s from the last stretch', () => {
    expect(GAME.CADENCE_MS).toEqual([2400, 2000, 1700]);
    base.slice(0, -1).forEach((c, i) => {
      const expected = c.timeMs < GAME.MIDDLE_PHASE_START_MS ? 2400 : c.timeMs < GAME.LAST_STRETCH_START_MS ? 2000 : 1700;
      expect(gaps[i]).toBe(expected);
    });
    expect(new Set(gaps)).toEqual(new Set([2400, 2000, 1700]));
  });

  it('never closer than 1.7 s, and the last cue’s window closes by the special moment', () => {
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(1700);
    const last = base[base.length - 1];
    expect(last.timeMs + last.windowMs).toBeLessThanOrEqual(GAME.FINAL_RAID_START_MS);
  });

  it('the Final Raid is 6 cues over the same 8 s (~1.3 s each)', () => {
    const special = _buildFinalRaidSchedule();
    expect(GAME.FINAL_RAID_TUCK_COUNT).toBe(6);
    expect(special).toHaveLength(6);
    expect(special[0].timeMs).toBe(GAME.FINAL_RAID_START_MS);
    expect(special[5].timeMs).toBeLessThan(GAME.FINAL_RAID_END_MS);
    const g = special.slice(1).map((c, i) => c.timeMs - special[i].timeMs);
    for (const x of g) expect(x).toBeGreaterThanOrEqual(1300);
  });

  it('points per rep: 12, so the base ceiling stays exactly 120', () => {
    expect(GAME.PTS_BASE).toBe(12);
    expect(GAME.BASE_TUCK_COUNT * GAME.PTS_BASE).toBe(120);
  });
});

describe('kabaddi rep finishes inside the minimum gap (R1)', () => {
  // A comfortable rep that starts the moment its cue lands: 400 ms up, 100 ms hold, 1100 ms down
  // = 1600 ms, inside the 1700 ms minimum gap.
  const plan = planReps(CUE_TIMES, (k) => (k < BASE_N
    ? { offsetMs: 0, riseMs: 400, holdMs: 100, lowerMs: 1100, amp: 1.5 }
    : { offsetMs: 100, riseMs: 300, holdMs: 100, lowerMs: 300, amp: 1.5 }));
  const frames = buildFrames((t) => {
    const { level, cue } = levelAt(plan, t);
    return cue < 0 ? supinePose({ tuckFrac: 0 }) : supinePose({ tuckFrac: level * TARGET_TUCK_FRAC });
  });
  const { raw } = runFrames<ReturnType<typeof fixtureCalibrationData>, RawGameData>(createEngineFor, fixtureCalibrationData(), frames);

  it('every base rep is credited', () => {
    expect(raw!.cleanTucksCompleted).toBe(GAME.BASE_TUCK_COUNT);
  });

  it('every base rep is back at rest before the next cue lands', () => {
    const log = raw!.repLog.filter((r) => r.mode === 'base' && r.result === 'clean');
    expect(log).toHaveLength(GAME.BASE_TUCK_COUNT);
    // Every rep but the last is back at rest before the next cue. The last cue cannot be: with
    // real gaps of 2.4 / 2.0 / 1.7 s ten cues put it at ~18.9 s, so a 1.6 s rep ends just after
    // 0:20 — that one is carried by the trailing rule and still credited (asserted above).
    for (const r of log.filter((x) => x.idx + 1 < BASE_N)) expect(r.loweredAtMs!).toBeLessThan(CUE_TIMES[r.idx + 1]);
  });
});
