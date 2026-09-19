/**
 * count-plumbing.test.ts — The Kabaddi Raiders of Haryana: ONE rep counter.
 *
 * creditedRepsTotal (base clean + Final Raid clean) and REP_OPPORTUNITIES_TOTAL
 * (base cues + Final Raid cues) are the only tally and denominator any display
 * reads. On every behaviour profile — including a round that ends mid-rep and one
 * that is paused — they must equal:
 *
 *   creditedRepsTotal === the count of result === 'clean' in the per-rep log
 *                     === baseScore / PTS_BASE + specialScore / PTS_FINAL_RAID
 */
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

vi.mock('./audio', () => ({
  sfxMarkerAppear: vi.fn(), sfxTuckScored: vi.fn(), sfxMomentumFault: vi.fn(),
  sfxRaidPointCollected: vi.fn(), sfxFinalRaidStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import {
  auditCases, runCase, createEngineFor, CUE_TIMES, TOTAL_CUES, BASE_N, TARGET_TUCK_FRAC, normalShape,
} from './audit-cases';
import { GAME, REP_OPPORTUNITIES_TOTAL, creditedRepsTotal } from './activity';
import { computeKabaddiRaidersScore } from './scoring';
import { fixtureCalibrationData, supinePose } from './test-helpers';
import { buildReportProps } from '@/components/games/kabaddi-raiders-haryana/report-adapter';
import { measuredRowsFor } from '@/lib/isotropy/five-report-model';
import { planReps, levelAt, buildFrames, withPause } from '@/lib/testing/rep-scenarios';
import { runFrames } from '@/lib/testing/session-replay';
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

function assertOneCount(name: string, raw: RawGameData, hudTally: number, hudTotal: number) {
  const clean = raw.repLog.filter((r) => r.result === 'clean');
  const credited = creditedRepsTotal(raw);
  const specialScore = raw.bonusScore - raw.raidPointsCollected * GAME.PTS_RAID_POINT;

  // The three-way equality.
  expect([name, credited]).toEqual([name, clean.length]);
  expect([name, credited]).toEqual([name, raw.baseScore / GAME.PTS_BASE + specialScore / GAME.PTS_FINAL_RAID]);
  // The raw record, the HUD and the denominator all carry those two numbers.
  expect([name, raw.creditedRepsTotal]).toEqual([name, credited]);
  expect([name, raw.repOpportunitiesTotal]).toEqual([name, REP_OPPORTUNITIES_TOTAL]);
  expect([name, hudTally]).toEqual([name, credited]);
  expect([name, hudTotal]).toEqual([name, REP_OPPORTUNITIES_TOTAL]);
  // Base and special counters still feed scoring separately.
  expect(clean.filter((r) => r.mode === 'base')).toHaveLength(raw.cleanTucksCompleted);
  expect(clean.filter((r) => r.mode === 'final-raid')).toHaveLength(raw.finalRaidTucksCompleted);
  // Every cue accounted for exactly once — none missing, none twice.
  expect(raw.repLog).toHaveLength(TOTAL_CUES);
  expect(new Set(raw.repLog.map((r) => `${r.mode}:${r.idx}`)).size).toBe(TOTAL_CUES);
  expect(raw.cleanTucksCompleted + raw.tucksIncompleteOrMomentumAssisted).toBe(BASE_N);
  // Collectibles and streaks come from the same clean-rep events.
  const s = streakFromLog(raw.repLog);
  expect(raw.raidPointsCollected).toBe(s.beats);
  expect(raw.longestCleanStreak).toBe(s.longest);
  // The report screens print the same two numbers.
  const props = buildReportProps(raw as unknown as Record<string, unknown>, { age: 45, gender: 'female' });
  expect(props.performance.stats[0].value).toBe(`${credited}/${REP_OPPORTUNITIES_TOTAL}`);
  const rows = measuredRowsFor('kabaddi-raiders-haryana', raw as unknown as Record<string, unknown>);
  expect(rows[0].value).toBe(`${credited} of ${REP_OPPORTUNITIES_TOTAL}`);
  expect(computeKabaddiRaidersScore(raw, 45).baseScore).toBeDefined();
}

function lastHud(huds: unknown[]): { countValue: number; countTotal: number; tucksText: string } {
  return huds[huds.length - 1] as { countValue: number; countTotal: number; tucksText: string };
}

describe('one count: credited total = per-rep log = scored count, on every profile', () => {
  const cases = auditCases();
  it.each(cases.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    const { result } = runCase(c);
    const raw = result.raw!;
    const hud = lastHud(result.huds);
    assertOneCount(c.name, raw, hud.countValue, hud.countTotal);
    expect(hud.tucksText).toBe(`${hud.countValue}/${hud.countTotal}`);
  }, 30_000);

  const rep = (k: number) => ({ ...normalShape(k, 1.3) });
  const poseFor = (plan: ReturnType<typeof planReps>) => (t: number) =>
    supinePose({ tuckFrac: levelAt(plan, t).level * TARGET_TUCK_FRAC });

  it('a round that ends mid-rep', () => {
    // The last cue's tuck is still held up when the 30 s round ends.
    const plan = planReps(CUE_TIMES, (k) => (k === TOTAL_CUES - 1 ? { ...rep(k), holdMs: 9000 } : rep(k)));
    const { raw, huds } = runFrames<ReturnType<typeof fixtureCalibrationData>, RawGameData>(
      createEngineFor, fixtureCalibrationData(), buildFrames(poseFor(plan)),
    );
    expect(raw).not.toBeNull();
    assertOneCount('ends mid-rep', raw!, lastHud(huds).countValue, lastHud(huds).countTotal);
  });

  it('a round with a pause in the middle of a rep', () => {
    const plan = planReps(CUE_TIMES, rep);
    const { frames, events } = withPause(buildFrames(poseFor(plan)), CUE_TIMES[3] + 300, 4000);
    const { raw, huds } = runFrames<ReturnType<typeof fixtureCalibrationData>, RawGameData>(
      createEngineFor, fixtureCalibrationData(), frames, { events },
    );
    expect(raw).not.toBeNull();
    assertOneCount('pause mid-rep', raw!, lastHud(huds).countValue, lastHud(huds).countTotal);
  });

  it('the canvas progress label reads the same two numbers (source-level)', () => {
    const src = readFileSync(resolve(__dirname, 'activity.ts'), 'utf8');
    expect(src).toContain('`Tucks ${credited}/${REP_OPPORTUNITIES_TOTAL}`');
    expect(src).not.toMatch(/tucksText: `\$\{cleanTucksCompleted\}/);
    const layer = readFileSync(resolve(__dirname, '../../components/games/kabaddi-raiders-haryana/game-layer.tsx'), 'utf8');
    expect(layer).toContain('creditedRepsTotal');
    expect(layer).toContain('repOpportunitiesTotal: REP_OPPORTUNITIES_TOTAL');
  });
});

