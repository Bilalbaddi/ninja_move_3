/**
 * count-plumbing.test.ts — The Bhangra Kickback: the on-screen tally, the
 * per-rep log and the scored count are ONE count, on every audit profile.
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxKickScored: vi.fn(), sfxKickIncomplete: vi.fn(),
  sfxBeatCollected: vi.fn(), sfxBaisakhiBeatStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { auditCases, runCase, TOTAL_CUES, BASE_N } from './audit-cases';
import { GAME } from './activity';
import { computeBhangraKickbackScore } from './scoring';
import { buildReportProps } from '@/components/games/bhangra-kickback/report-adapter';
import { measuredRowsFor } from '@/lib/isotropy/five-report-model';
import type { RawGameData } from './types';

/** Replays the streak rule over the per-rep log, in resolution order. */
function streakFromLog(log: RawGameData['repLog']) {
  let streak = 0, longest = 0, seg = 0, beats = 0;
  for (const r of log.filter((x) => x.mode === 'base')) {
    if (r.result === 'clean') {
      streak++; longest = Math.max(longest, streak); seg++;
      if (seg === GAME.STREAK_WINDOW) { beats = Math.min(GAME.MAX_BEATS, beats + 1); seg = 0; }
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
    expect(row.hudTally).toBe(raw.cleanKicksCompleted);
    // The per-rep log is the same events, base + Baisakhi.
    expect(clean.filter((r) => r.mode === 'base')).toHaveLength(raw.cleanKicksCompleted);
    expect(clean.filter((r) => r.mode === 'baisakhi')).toHaveLength(raw.baisakhiBeatKicksCompleted);
    // Every cue accounted for exactly once — none missing, none twice.
    expect(raw.repLog).toHaveLength(TOTAL_CUES);
    expect(new Set(raw.repLog.map((r) => `${r.mode}:${r.idx}`)).size).toBe(TOTAL_CUES);
    expect(raw.cleanKicksCompleted + raw.kicksIncomplete).toBe(BASE_N);
    // The score is built from those same counts.
    expect(raw.baseScore).toBe(raw.cleanKicksCompleted * GAME.PTS_BASE);
    expect(raw.bonusScore).toBe(raw.dholBeatsCollected * GAME.PTS_BEAT + raw.baisakhiBeatKicksCompleted * GAME.PTS_BAISAKHI);
    // Collectibles and streaks come from the same clean-rep events.
    const s = streakFromLog(raw.repLog);
    expect(raw.dholBeatsCollected).toBe(s.beats);
    expect(raw.longestCleanStreak).toBe(s.longest);
    // The report screens print the same number.
    const props = buildReportProps(raw as unknown as Record<string, unknown>, { age: 45, gender: 'female' });
    expect(props.performance.stats[0].value).toBe(`${raw.cleanKicksCompleted}/${GAME.BASE_KICK_COUNT}`);
    const rows = measuredRowsFor('bhangra-kickback', raw as unknown as Record<string, unknown>);
    expect(rows[0].value).toBe(`${raw.cleanKicksCompleted} of ${GAME.BASE_KICK_COUNT}`);
    expect(rows[1].value).toBe(`${raw.baisakhiBeatKicksCompleted} of ${GAME.BAISAKHI_KICK_COUNT}`);
    expect(computeBhangraKickbackScore(raw, 45).baseScore).toBeDefined();
  }, 30_000);
});
