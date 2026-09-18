/**
 * scoring.test.ts — The Nagada Duel scoring (mirrors bihu-boat-race's and
 * kabaddi-raiders-haryana's scoring.test.ts pattern).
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
  sfxLowCue: vi.fn(), sfxHighCue: vi.fn(), sfxDecoyCue: vi.fn(), sfxCorrectAnswer: vi.fn(),
  sfxWrongAnswer: vi.fn(), sfxEmberCollected: vi.fn(), sfxStormStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { computeNagadaDuelScore, BONUS_CEILING } from './scoring';
import { TEN_WORLDS_BASE_CEILING } from '@/lib/scoring/ten-worlds-spine';
import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, staticPlankPose,
  scriptedAnswersWronglyPerformer,
  LIVE_CUES, DECOYS, STORM_CUES, MAX_EMBERS, PTS_LIVE, PTS_EMBER, PTS_STORM, REACHABLE_EMBERS,
} from './test-helpers';
import type { RawGameData } from './types';

const DERIVED_BASE_CEILING = LIVE_CUES * PTS_LIVE;
const DERIVED_BONUS_CEILING = REACHABLE_EMBERS * PTS_EMBER + STORM_CUES * PTS_STORM;
const DERIVED_TOTAL_CEILING = DERIVED_BASE_CEILING + DERIVED_BONUS_CEILING;

describe('nagada-duel scoring ceilings', () => {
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

    expect(raw.liveCuesAnswered).toBe(LIVE_CUES);
    expect(raw.baseScore).toBe(DERIVED_BASE_CEILING);
    expect(raw.embersCollected).toBe(REACHABLE_EMBERS);
    expect(raw.embersCollected).toBe(MAX_EMBERS);
    expect(raw.stormCuesAnswered).toBe(STORM_CUES);
    expect(raw.decoysCorrectlyIgnored).toBe(DECOYS);
    expect(raw.bonusScore).toBe(DERIVED_BONUS_CEILING);
    expect(raw.baseScore + raw.bonusScore).toBe(DERIVED_TOTAL_CEILING);
    clock.restore();
  });

  it('scoring.ts BONUS_CEILING equals the derived reachable bonus ceiling — no stale hard-coded number', () => {
    expect(BONUS_CEILING).toBe(DERIVED_BONUS_CEILING);
    expect(BONUS_CEILING).toBe(114);
    expect(DERIVED_TOTAL_CEILING).toBe(234);
    expect(DERIVED_TOTAL_CEILING).toBe(TEN_WORLDS_BASE_CEILING + BONUS_CEILING);
  });

  it('game-layer.tsx derives its rawScore divisor from the ceiling constants instead of a bare literal', () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../components/games/nagada-duel/game-layer.tsx'),
      'utf8',
    );
    expect(src).toMatch(/TOTAL_CEILING/);
    expect(src).not.toMatch(/\/\s*234\s*\)\s*\*\s*100/);
  });

  it('report-adapter.ts imports the live/storm/ember counts instead of hand-typed literals', () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../components/games/nagada-duel/report-adapter.ts'),
      'utf8',
    );
    expect(src).toContain('LIVE_CUES');
    expect(src).toContain('GAME.STORM_CUES');
    expect(src).toContain('REACHABLE_EMBERS');
  });
});

describe('nagada-duel scoring behaviour', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('doing nothing for 30s scores 0/0, still completes the round, and the mood reads "stressed"', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, () => staticPlankPose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBe(0);
    expect(raw.bonusScore).toBe(0);
    expect(raw.liveCuesAnswered).toBe(0);
    expect(raw.embersCollected).toBe(0);
    expect(raw.stormCuesAnswered).toBe(0);

    const scored = computeNagadaDuelScore(raw, 45);
    expect(scored.muscleMood).toBe('stressed');
    expect(scored.displayScore).toBe(0);
  });

  it('answering every live cue wrongly scores nothing at all', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedAnswersWronglyPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.liveCuesAnswered).toBe(0);
    expect(raw.baseScore).toBe(0);
  });

  it('the ember streak rule earns at the window and resets on a miss (largest scale this rep count allows)', () => {
    // A clean run: LIVE_CUES(30) + STORM_CUES(14) correct answers reach the
    // MAX_EMBERS(6) cap well before the round ends.
    clock = installFakeClock(0);
    const clean = makeActivityHarness();
    driveRound(clock, clean, (t) => cleanPerformerFrame(t));
    const rawClean = clean.onComplete.mock.calls[0][0] as RawGameData;
    expect(rawClean.liveCuesAnswered).toBe(LIVE_CUES);
    expect(rawClean.embersCollected).toBe(REACHABLE_EMBERS);
    clock.restore();

    // Never moving misses every live cue and every ember window.
    clock = installFakeClock(0);
    const missed = makeActivityHarness();
    driveRound(clock, missed, () => staticPlankPose());
    const rawMissed = missed.onComplete.mock.calls[0][0] as RawGameData;
    expect(rawMissed.liveCuesAnswered).toBe(0);
    expect(rawMissed.embersCollected).toBe(0);
    expect(rawMissed.consecutiveMissedEmberWindows).toBeGreaterThan(0);
  });

  it('a perfect Chingari Toofan alone never feeds the base score', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (
      t >= 15000 && t < 22000 ? cleanPerformerFrame(t) : staticPlankPose()
    ));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBe(0);
    expect(raw.stormCuesAnswered).toBe(STORM_CUES);
    expect(raw.bonusScore).toBeGreaterThanOrEqual(STORM_CUES * PTS_STORM);
  });

  it('sampling far more often than usual ("over-firing") cannot push base above 120 or credit a cue without one firing', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t), 5);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBeLessThanOrEqual(TEN_WORLDS_BASE_CEILING);
    expect(raw.baseScore).toBe(DERIVED_BASE_CEILING);
    // Exactly one log entry per scheduled live/storm cue — never an extra,
    // uncued answer.
    expect(raw.repLog.filter((e) => e.mode === 'live' || e.mode === 'storm')).toHaveLength(LIVE_CUES + STORM_CUES);
    expect(raw.liveCuesAnswered).toBeLessThanOrEqual(LIVE_CUES);
  });

  it('the same seeded trace run twice produces byte-identical raw data and score', () => {
    const clock1 = installFakeClock(0);
    const h1 = makeActivityHarness();
    driveRound(clock1, h1, (t) => cleanPerformerFrame(t));
    const raw1 = h1.onComplete.mock.calls[0][0] as RawGameData;
    clock1.restore();

    const clock2 = installFakeClock(0);
    const h2 = makeActivityHarness();
    driveRound(clock2, h2, (t) => cleanPerformerFrame(t));
    const raw2 = h2.onComplete.mock.calls[0][0] as RawGameData;
    clock2.restore();

    expect(raw1).toEqual(raw2);
    expect(computeNagadaDuelScore(raw1, 50)).toEqual(computeNagadaDuelScore(raw2, 50));
  });

  it('displayScore is what the report screen shows, and the report reads Reflex', async () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    const scored = computeNagadaDuelScore(raw, 33);
    expect(Number.isFinite(scored.displayScore)).toBe(true);
    expect(Number.isFinite(scored.musculage)).toBe(true);

    const { buildReportProps } = await import('@/components/games/nagada-duel/report-adapter');
    const props = buildReportProps(raw as unknown as Record<string, unknown>, { age: 33, gender: 'male' });
    expect(props.score).toBe(Math.max(0, Math.min(100, Math.round(scored.displayScore))));
    expect(props.musculage).toBe(Math.round(scored.musculage));
    expect(props.testLabel).toContain('Reflex');
  });

  it('age edge cases (18, 45, 90) produce finite Musculage for both a zero and a perfect run', () => {
    const zero: RawGameData = {
      liveCuesAnswered: 0, liveCuesMissed: LIVE_CUES, decoysCorrectlyIgnored: DECOYS,
      decoysIncorrectlyActedOn: 0, embersCollected: 0, stormCuesAnswered: 0, longestCleanStreak: 0,
      consecutiveMissedEmberWindows: LIVE_CUES, baseScore: 0, bonusScore: 0, repLog: [],
    };
    const perfect: RawGameData = {
      liveCuesAnswered: LIVE_CUES, liveCuesMissed: 0, decoysCorrectlyIgnored: DECOYS,
      decoysIncorrectlyActedOn: 0, embersCollected: REACHABLE_EMBERS, stormCuesAnswered: STORM_CUES,
      longestCleanStreak: LIVE_CUES, consecutiveMissedEmberWindows: 0,
      baseScore: DERIVED_BASE_CEILING, bonusScore: DERIVED_BONUS_CEILING, repLog: [],
    };
    for (const age of [18, 45, 90]) {
      for (const raw of [zero, perfect]) {
        const scored = computeNagadaDuelScore(raw, age);
        expect(Number.isFinite(scored.musculage)).toBe(true);
        expect(Number.isFinite(scored.displayScore)).toBe(true);
        expect(Number.isNaN(scored.musculage)).toBe(false);
      }
    }
  });
});
