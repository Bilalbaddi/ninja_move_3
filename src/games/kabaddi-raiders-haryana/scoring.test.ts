/**
 * scoring.test.ts — The Kabaddi Raiders of Haryana scoring (mirrors
 * bhangra-kickback's and zanskar-ice-crossing's scoring.test.ts pattern).
 *
 * Every ceiling asserted here is DERIVED from activity.ts's own exported
 * constants (imported through test-helpers.ts, never mirrored), and then
 * cross-checked against a perfect-performer simulation of the real engine —
 * so a future constant change fails this file loudly instead of silently
 * drifting.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

vi.mock('./audio', () => ({
  sfxMarkerAppear: vi.fn(), sfxTuckScored: vi.fn(), sfxMomentumFault: vi.fn(),
  sfxRaidPointCollected: vi.fn(), sfxFinalRaidStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { computeKabaddiRaidersScore, BONUS_CEILING } from './scoring';
import { REACHABLE_RAID_POINTS } from './activity';
import { TEN_WORLDS_BASE_CEILING } from '@/lib/scoring/ten-worlds-spine';
import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, scriptedBasePerformer,
  staticSupinePose, scriptedHalfRangePerformer,
  BASE_TUCK_COUNT, FINAL_RAID_TUCK_COUNT,
  PTS_BASE, PTS_RAID_POINT, PTS_FINAL_RAID, FINAL_RAID_START_MS,
} from './test-helpers';
import type { RawGameData } from './types';

// REACHABLE_RAID_POINTS is imported from ./activity (the engine's own export),
// never re-derived here: the most a perfect run can collect is one raid point
// per full streak window inside the base rep count.
const DERIVED_BASE_CEILING = BASE_TUCK_COUNT * PTS_BASE;
const DERIVED_BONUS_CEILING = REACHABLE_RAID_POINTS * PTS_RAID_POINT + FINAL_RAID_TUCK_COUNT * PTS_FINAL_RAID;
const DERIVED_TOTAL_CEILING = DERIVED_BASE_CEILING + DERIVED_BONUS_CEILING;

describe('kabaddi-raiders-haryana scoring ceilings', () => {
  it('the base ceiling reaches the shared Ten Worlds base ceiling exactly', () => {
    expect(DERIVED_BASE_CEILING).toBe(TEN_WORLDS_BASE_CEILING);
    expect(DERIVED_BASE_CEILING).toBe(120);
  });

  it('a perfect-performer simulation reaches exactly the derived ceilings', () => {
    const clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;

    expect(raw.cleanTucksCompleted).toBe(BASE_TUCK_COUNT);
    expect(raw.baseScore).toBe(DERIVED_BASE_CEILING);
    expect(raw.raidPointsCollected).toBe(REACHABLE_RAID_POINTS);
    expect(raw.finalRaidTucksCompleted).toBe(FINAL_RAID_TUCK_COUNT);
    expect(raw.bonusScore).toBe(DERIVED_BONUS_CEILING);
    expect(raw.baseScore + raw.bonusScore).toBe(DERIVED_TOTAL_CEILING);
    clock.restore();
  });

  // Raid points are fed ONLY by the base round's 5-in-a-row streak, so the
  // ceiling is DERIVED: floor(BASE_TUCK_COUNT(20) / STREAK_WINDOW(5)) = 4 raid
  // points x 5 + FINAL_RAID_TUCK_COUNT(8) x 8 = 84, total 204 — the spec's own
  // numbers, restored with the spec's rep budget (it was 45 / 165 at 8 base reps).
  it('scoring.ts BONUS_CEILING equals the derived reachable bonus ceiling', () => {
    expect(BONUS_CEILING).toBe(DERIVED_BONUS_CEILING);
    expect(BONUS_CEILING).toBe(84);
    expect(DERIVED_TOTAL_CEILING).toBe(204);
    expect(DERIVED_TOTAL_CEILING).toBe(TEN_WORLDS_BASE_CEILING + BONUS_CEILING);
  });

  it('game-layer.tsx derives its rawScore divisor instead of hard-coding a stale ceiling literal', () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../components/games/kabaddi-raiders-haryana/game-layer.tsx'),
      'utf8',
    );
    // Derived, never typed: not even the (now correct) 204.
    expect(src).not.toMatch(/\/\s*204\s*\)\s*\*\s*100/);
    expect(src).not.toMatch(/\/\s*180\s*\)\s*\*\s*100/);
    expect(src).not.toMatch(/\/\s*165\s*\)\s*\*\s*100/);
  });
});

describe('kabaddi-raiders-haryana scoring behaviour', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('doing nothing for 30s scores 0/0, still completes the round, and the mood reads "stressed"', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, () => staticSupinePose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBe(0);
    expect(raw.bonusScore).toBe(0);
    expect(raw.cleanTucksCompleted).toBe(0);
    expect(raw.raidPointsCollected).toBe(0);
    expect(raw.finalRaidTucksCompleted).toBe(0);

    const scored = computeKabaddiRaidersScore(raw, 45);
    expect(scored.muscleMood).toBe('stressed');
    expect(scored.displayScore).toBe(0);
  });

  it('half-range tucks that never reach the marker score nothing at all', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedHalfRangePerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanTucksCompleted).toBe(0);
    expect(raw.baseScore).toBe(0);
  });

  it('the raid-point streak rule earns at the window and resets on a miss (largest scale this rep count allows)', () => {
    // A clean run: BASE_TUCK_COUNT(20) / STREAK_WINDOW(5) = exactly 4 raid points.
    clock = installFakeClock(0);
    const clean = makeActivityHarness();
    driveRound(clock, clean, scriptedBasePerformer());
    const rawClean = clean.onComplete.mock.calls[0][0] as RawGameData;
    expect(rawClean.cleanTucksCompleted).toBe(BASE_TUCK_COUNT);
    expect(rawClean.raidPointsCollected).toBe(REACHABLE_RAID_POINTS);
    clock.restore();

    // One miss placed in the first window resets the streak; 15 clean reps remain,
    // which complete three further windows.
    clock = installFakeClock(0);
    const missed = makeActivityHarness();
    driveRound(clock, missed, scriptedBasePerformer(new Set([4])));
    const rawMissed = missed.onComplete.mock.calls[0][0] as RawGameData;
    expect(rawMissed.cleanTucksCompleted).toBe(BASE_TUCK_COUNT - 1);
    expect(rawMissed.repLog.filter((e) => e.mode === 'base' && e.result === 'fault')).toHaveLength(1);
    expect(rawMissed.raidPointsCollected).toBe(REACHABLE_RAID_POINTS - 1);
    expect(rawMissed.consecutiveMissedRaidPointWindows).toBeGreaterThan(0);
  });

  it('a perfect Final Raid alone never feeds the base streak or the base score', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (t < FINAL_RAID_START_MS ? staticSupinePose() : cleanPerformerFrame(t)));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBe(0);
    expect(raw.raidPointsCollected).toBe(0);
    expect(raw.finalRaidTucksCompleted).toBe(FINAL_RAID_TUCK_COUNT);
    expect(raw.bonusScore).toBe(FINAL_RAID_TUCK_COUNT * PTS_FINAL_RAID);
  });

  it('sampling far more often than usual ("over-firing") cannot push base above 120 or credit a rep without a cue', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t), 5);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBeLessThanOrEqual(TEN_WORLDS_BASE_CEILING);
    expect(raw.baseScore).toBe(DERIVED_BASE_CEILING);
    // Exactly one log entry per scheduled cue — never an extra, uncued rep.
    expect(raw.repLog.filter((e) => e.mode === 'base')).toHaveLength(BASE_TUCK_COUNT);
    expect(raw.cleanTucksCompleted).toBeLessThanOrEqual(BASE_TUCK_COUNT);
  });

  it('tucking hard before the first cue exists is never credited early or twice', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (t < 500 ? cleanPerformerFrame(600) : cleanPerformerFrame(t)));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.repLog.filter((e) => e.mode === 'base')).toHaveLength(BASE_TUCK_COUNT);
    expect(raw.cleanTucksCompleted).toBeLessThanOrEqual(BASE_TUCK_COUNT);
  });

  it('the same seeded trace run twice produces byte-identical raw data and score', () => {
    clock = installFakeClock(0);
    const h1 = makeActivityHarness();
    driveRound(clock, h1, (t) => cleanPerformerFrame(t));
    const raw1 = h1.onComplete.mock.calls[0][0] as RawGameData;
    clock.restore();

    clock = installFakeClock(0);
    const h2 = makeActivityHarness();
    driveRound(clock, h2, (t) => cleanPerformerFrame(t));
    const raw2 = h2.onComplete.mock.calls[0][0] as RawGameData;

    expect(raw1).toEqual(raw2);
    expect(computeKabaddiRaidersScore(raw1, 50)).toEqual(computeKabaddiRaidersScore(raw2, 50));
  });

  it('displayScore is what the report screen shows, and the report reads Range of Motion', async () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    const scored = computeKabaddiRaidersScore(raw, 33);
    expect(Number.isFinite(scored.displayScore)).toBe(true);
    expect(Number.isFinite(scored.musculage)).toBe(true);

    const { buildReportProps } = await import('@/components/games/kabaddi-raiders-haryana/report-adapter');
    const props = buildReportProps(raw as unknown as Record<string, unknown>, { age: 33, gender: 'male' });
    expect(props.score).toBe(Math.max(0, Math.min(100, Math.round(scored.displayScore))));
    expect(props.musculage).toBe(Math.round(scored.musculage));
    expect(props.testLabel).toContain('Range of Motion');
  });

  it('age edge cases (18, 45, 90) produce finite Musculage for both a zero and a perfect run', () => {
    const zero: RawGameData = {
      cleanTucksCompleted: 0, tucksIncompleteOrMomentumAssisted: BASE_TUCK_COUNT,
      raidPointsCollected: 0, finalRaidTucksCompleted: 0, longestCleanStreak: 0,
      consecutiveMissedRaidPointWindows: BASE_TUCK_COUNT, baseScore: 0, bonusScore: 0,
      creditedRepsTotal: 0, repOpportunitiesTotal: BASE_TUCK_COUNT + FINAL_RAID_TUCK_COUNT, repLog: [],
    };
    const perfect: RawGameData = {
      cleanTucksCompleted: BASE_TUCK_COUNT, tucksIncompleteOrMomentumAssisted: 0,
      raidPointsCollected: REACHABLE_RAID_POINTS, finalRaidTucksCompleted: FINAL_RAID_TUCK_COUNT,
      longestCleanStreak: BASE_TUCK_COUNT, consecutiveMissedRaidPointWindows: 0,
      baseScore: DERIVED_BASE_CEILING, bonusScore: DERIVED_BONUS_CEILING,
      creditedRepsTotal: BASE_TUCK_COUNT + FINAL_RAID_TUCK_COUNT, repOpportunitiesTotal: BASE_TUCK_COUNT + FINAL_RAID_TUCK_COUNT, repLog: [],
    };
    for (const age of [18, 45, 90]) {
      for (const raw of [zero, perfect]) {
        const scored = computeKabaddiRaidersScore(raw, age);
        expect(Number.isFinite(scored.musculage)).toBe(true);
        expect(Number.isFinite(scored.displayScore)).toBe(true);
        expect(Number.isNaN(scored.musculage)).toBe(false);
      }
    }
  });
});
