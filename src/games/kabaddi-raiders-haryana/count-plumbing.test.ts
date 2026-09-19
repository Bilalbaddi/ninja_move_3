/**
 * count-plumbing.test.ts — The Kabaddi Raiders of Haryana: the on-screen tally, the
 * per-rep log and the scored count are ONE count, on every audit profile.
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkerAppear: vi.fn(), sfxTuckScored: vi.fn(), sfxMomentumFault: vi.fn(),
  sfxRaidPointCollected: vi.fn(), sfxFinalRaidStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { auditCases, runCase, TOTAL_CUES, BASE_N } from './audit-cases';
import { GAME } from './activity';
import { computeKabaddiRaidersScore } from './scoring';
import { buildReportProps } from '@/components/games/kabaddi-raiders-haryana/report-adapter';
import { measuredRowsFor } from '@/lib/isotropy/five-report-model';
import type { RawGameData } from './types';

/** Replays the streak rule over the per-rep log, in resolution order. */
function streakFromLog(log: RawGameData['repLog']) {
  let streak = 0, longest = 0, seg = 0, beats = 0;
  for (const r of log.filter((x) => x.mode === 'base')) {
    if (r.result === 'clean') {
      streak++; longest = Math.max(longest, streak); seg++;
      if (seg === GAME.STREAK_WINDOW) { beats = Math.min(GAME.MAX_RAID_POINTS, beats + 1); seg = 0; }
    } else { streak = 0; seg = 0; }
  }
  return { beats, longest };
}

describe('one count: HUD tally = per-rep log = scored count, on every profile', () => {
  const cases = auditCases();
  it.each(cases.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    const { row, result } = runCase(c);
    const raw = result.raw!;
    const clean = raw.repLog.filter((r) => r.result === 'clean');

    // On-screen tally (last HUD countValue) = base clean = the score's base count.
    expect(row.hudTally).toBe(raw.cleanTucksCompleted);
    // The per-rep log is the same events, base + Final Raid.
    expect(clean.filter((r) => r.mode === 'base')).toHaveLength(raw.cleanTucksCompleted);
    expect(clean.filter((r) => r.mode === 'final-raid')).toHaveLength(raw.finalRaidTucksCompleted);
    // Every cue accounted for exactly once — none missing, none twice.
    expect(raw.repLog).toHaveLength(TOTAL_CUES);
    expect(new Set(raw.repLog.map((r) => `${r.mode}:${r.idx}`)).size).toBe(TOTAL_CUES);
    expect(raw.cleanTucksCompleted + raw.tucksIncompleteOrMomentumAssisted).toBe(BASE_N);
    // The score is built from those same counts.
    expect(raw.baseScore).toBe(raw.cleanTucksCompleted * GAME.PTS_BASE);
    expect(raw.bonusScore).toBe(raw.raidPointsCollected * GAME.PTS_RAID_POINT + raw.finalRaidTucksCompleted * GAME.PTS_FINAL_RAID);
    // Collectibles and streaks come from the same clean-rep events.
    const s = streakFromLog(raw.repLog);
    expect(raw.raidPointsCollected).toBe(s.beats);
    expect(raw.longestCleanStreak).toBe(s.longest);
    // The report screens print the same number.
    const props = buildReportProps(raw as unknown as Record<string, unknown>, { age: 45, gender: 'female' });
    expect(props.performance.stats[0].value).toBe(`${raw.cleanTucksCompleted}/${GAME.BASE_TUCK_COUNT}`);
    const rows = measuredRowsFor('kabaddi-raiders-haryana', raw as unknown as Record<string, unknown>);
    expect(rows[0].value).toBe(`${raw.cleanTucksCompleted} of ${GAME.BASE_TUCK_COUNT}`);
    expect(rows[1].value).toBe(`${raw.finalRaidTucksCompleted} of ${GAME.FINAL_RAID_TUCK_COUNT}`);
    expect(computeKabaddiRaidersScore(raw, 45).baseScore).toBeDefined();
  }, 30_000);
});
