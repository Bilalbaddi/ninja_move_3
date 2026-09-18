/**
 * scoring.test.ts — The Bhangra Kickback scoring (Section 4b, S1-S11).
 *
 * Per Govind's decision after the Phase 0 audit: the docx's literal 84/204
 * ceiling is superseded. The reachable maximum given the LIVE constants
 * (BASE_KICK_COUNT=10, STREAK_WINDOW=5, MAX_BEATS=4, BAISAKHI_KICK_COUNT=5)
 * is base 120 + bonus 50 (2 reachable dhol beats, not 4) = total 170. That
 * derivation is asserted below from first principles, not hard-coded, so a
 * future constant change fails this test loudly instead of silently
 * shipping a wrong ceiling again.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import * as fs from 'fs';

// Sfx/speech are presentation-only side effects with no bearing on scoring;
// they also schedule real (non-fake-clock) setTimeouts, which would
// otherwise dangle past a fast synthetic test run. Stubbing them out avoids
// noisy/flaky teardown without touching activity.ts/calibration.ts.
vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxKickScored: vi.fn(), sfxKickIncomplete: vi.fn(),
  sfxBeatCollected: vi.fn(), sfxBaisakhiBeatStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));
import * as path from 'path';
import { computeBhangraKickbackScore, BONUS_CEILING } from './scoring';
import { TEN_WORLDS_BASE_CEILING } from '@/lib/scoring/ten-worlds-spine';
import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { standingPose } from '@/lib/testing/pose-landmarks';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, scriptedBasePerformer,
  staticPose,
  BASE_KICK_COUNT, STREAK_WINDOW, MAX_BEATS, BAISAKHI_KICK_COUNT,
  PTS_BASE, PTS_BEAT, PTS_BAISAKHI,
} from './test-helpers';
import type { RawGameData } from './types';

/** Derived, not hard-coded — see Q1. */
const REACHABLE_DHOL_BEATS = Math.min(MAX_BEATS, Math.floor(BASE_KICK_COUNT / STREAK_WINDOW));
const DERIVED_BONUS_CEILING = REACHABLE_DHOL_BEATS * PTS_BEAT + BAISAKHI_KICK_COUNT * PTS_BAISAKHI;
const DERIVED_BASE_CEILING = BASE_KICK_COUNT * PTS_BASE;
const DERIVED_TOTAL_CEILING = DERIVED_BASE_CEILING + DERIVED_BONUS_CEILING;

describe('bhangra-kickback scoring ceilings (Q1)', () => {
  it('the base ceiling constant matches the shared Ten Worlds base ceiling', () => {
    expect(DERIVED_BASE_CEILING).toBe(TEN_WORLDS_BASE_CEILING);
  });

  it('S1: a perfect-performer simulation reaches exactly the derived ceilings (base 120, bonus 50, total 170)', () => {
    const clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;

    expect(raw.baseScore).toBe(DERIVED_BASE_CEILING);
    expect(raw.baseScore).toBe(120);
    expect(raw.dholBeatsCollected).toBe(REACHABLE_DHOL_BEATS);
    expect(raw.dholBeatsCollected).toBe(2); // NOT 4 — MAX_BEATS=4 is unreachable at BASE_KICK_COUNT=10
    expect(raw.baisakhiBeatKicksCompleted).toBe(BAISAKHI_KICK_COUNT);
    expect(raw.bonusScore).toBe(DERIVED_BONUS_CEILING);
    expect(raw.bonusScore).toBe(50);
    expect(raw.baseScore + raw.bonusScore).toBe(DERIVED_TOTAL_CEILING);
    expect(raw.baseScore + raw.bonusScore).toBe(170);

    clock.restore();
  });

  // KNOWN BUG (Phase 0 finding A, Q1): scoring.ts hard-codes BONUS_CEILING
  // to 60 (assuming all 4 MAX_BEATS dhol beats are reachable), but only 2
  // are reachable given BASE_KICK_COUNT=10 and STREAK_WINDOW=5. Marked
  // known-failing until Phase 4 derives BONUS_CEILING from the same
  // constants instead of hard-coding it.
  it.fails('scoring.ts BONUS_CEILING should equal the derived reachable bonus ceiling (currently hard-coded to 60)', () => {
    expect(BONUS_CEILING).toBe(DERIVED_BONUS_CEILING);
  });

  // KNOWN BUG (Phase 0 finding A, Q1 / S8): game-layer.tsx's rawScore
  // divides by a hard-coded 180 (120 base + assumed-reachable 60 bonus)
  // instead of the derived 170 total ceiling. Detected here via a source
  // scan rather than mounting the component, since game-layer.tsx has no
  // camera/MediaPipe-free way to unit test its raw JSX; this is fixed
  // properly in Phase 4 by deriving the divisor from BONUS_CEILING.
  it.fails('game-layer.tsx should not divide rawScore by a hard-coded stale ceiling', () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../components/games/bhangra-kickback/game-layer.tsx'),
      'utf8',
    );
    expect(src).not.toMatch(/\/\s*180\s*\)\s*\*\s*100/);
  });
});

describe('bhangra-kickback scoring behaviour (S2-S11)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('S2: doing nothing for 30s scores 0/0, completes cleanly, and mood is "stressed"', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, () => staticPose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBe(0);
    expect(raw.bonusScore).toBe(0);
    expect(raw.cleanKicksCompleted).toBe(0);
    expect(raw.dholBeatsCollected).toBe(0);
    expect(raw.baisakhiBeatKicksCompleted).toBe(0);

    const scored = computeBhangraKickbackScore(raw, 45);
    expect(scored.muscleMood).toBe('stressed');
    expect(scored.displayScore).toBe(0);
  });

  it('S3 (adapted for BASE_KICK_COUNT=10 — see file header): 5 clean, 1 miss, 4 clean earns exactly 1 dhol beat, not 2', () => {
    // The original spec's "5 clean, 1 miss, 5 clean => 2 collectibles" needs
    // 11 base reps; BASE_KICK_COUNT is now 10 (see Phase 0 finding + Q2).
    // This still exercises the same rule (a streak of 5 catches a beat; a
    // miss resets the count) at the largest scale the round allows.
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedBasePerformer(new Set([5])));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanKicksCompleted).toBe(9);
    expect(raw.kicksIncomplete).toBe(1);
    expect(raw.dholBeatsCollected).toBe(1);
  });

  it('S4: 4 clean, 1 miss, repeated (4+miss+4+miss) never reaches a 5-streak — 0 collectibles', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedBasePerformer(new Set([4, 9])));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanKicksCompleted).toBe(8);
    expect(raw.kicksIncomplete).toBe(2);
    expect(raw.dholBeatsCollected).toBe(0);
  });

  it('S5: perfect only during the Baisakhi Beat, nothing in the base round', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (t < 20000 ? staticPose() : cleanPerformerFrame(t - 20000)));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBe(0);
    expect(raw.dholBeatsCollected).toBe(0); // Baisakhi kicks never feed the base streak (Phase 0 finding).
    expect(raw.baisakhiBeatKicksCompleted).toBe(BAISAKHI_KICK_COUNT);
    expect(raw.bonusScore).toBe(BAISAKHI_KICK_COUNT * PTS_BAISAKHI);
    expect(raw.bonusScore).toBe(40);
  });

  it('S6: sampling far more often than usual (detector "over-firing") still cannot double-count or exceed the ceiling', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    // 4x the usual sample rate (5ms instead of 20ms) against the same clean
    // oscillation used everywhere else — many more extend/lower CYCLES pass
    // through the gate per rep than a real repetition would ever produce.
    driveRound(clock, h, (t) => cleanPerformerFrame(t), 5);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBeLessThanOrEqual(DERIVED_BASE_CEILING);
    expect(raw.baseScore).toBe(DERIVED_BASE_CEILING);
    expect(raw.cleanKicksCompleted + raw.kicksIncomplete).toBe(BASE_KICK_COUNT);
  });

  it('S7: the same seeded trace run twice produces byte-identical raw data and score', () => {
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
    expect(computeBhangraKickbackScore(raw1, 50)).toEqual(computeBhangraKickbackScore(raw2, 50));
  });

  it('S8 (redefined per Govind): displayScore equals what the report screen shows and what the spine returns', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    const scored = computeBhangraKickbackScore(raw, 33);
    const reportScore = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
    expect(reportScore).toBe(Math.round(scored.displayScore));
    expect(Number.isFinite(scored.displayScore)).toBe(true);
    expect(Number.isFinite(scored.musculage)).toBe(true);
  });

  it('S9: age edge cases (18, 45, 90) produce finite Musculage for both a zero and a perfect run', () => {
    const zero: RawGameData = {
      cleanKicksCompleted: 0, kicksIncomplete: BASE_KICK_COUNT, dholBeatsCollected: 0,
      baisakhiBeatKicksCompleted: 0, longestCleanStreak: 0, consecutiveMissedBeatWindows: BASE_KICK_COUNT,
      baseScore: 0, bonusScore: 0, repLog: [],
    };
    const perfect: RawGameData = {
      cleanKicksCompleted: BASE_KICK_COUNT, kicksIncomplete: 0, dholBeatsCollected: REACHABLE_DHOL_BEATS,
      baisakhiBeatKicksCompleted: BAISAKHI_KICK_COUNT, longestCleanStreak: BASE_KICK_COUNT,
      consecutiveMissedBeatWindows: 0, baseScore: DERIVED_BASE_CEILING, bonusScore: DERIVED_BONUS_CEILING, repLog: [],
    };
    for (const age of [18, 45, 90]) {
      for (const raw of [zero, perfect]) {
        const scored = computeBhangraKickbackScore(raw, age);
        expect(Number.isFinite(scored.musculage)).toBe(true);
        expect(Number.isFinite(scored.displayScore)).toBe(true);
        expect(Number.isNaN(scored.musculage)).toBe(false);
      }
    }
  });

  it('S10/S11: a performer who only ever moves ONE leg scores only that leg\'s calls (~half), never the other', () => {
    // Per Phase 0 Q10/Q11: the engine has no notion of "wrong leg" beyond
    // "did the CALLED leg reach target" — it never reads the uncalled leg.
    // "Kicks the wrong leg on every cue" (S10) and "only ever kicks the
    // left leg" (S11) are therefore the SAME behaviour at the engine level:
    // a fixed physical bias to one side. _legForIndex alternates RIGHT,
    // LEFT,... starting RIGHT across 10 reps => exactly 5 of each side, so
    // a left-only mover scores exactly the 5 LEFT-called reps and faults
    // every RIGHT-called one — it never gets credited for the leg it
    // didn't move.
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, singleLeftLegPerformer);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanKicksCompleted).toBe(5);
    expect(raw.kicksIncomplete).toBe(5);
    expect(raw.baseScore).toBe(5 * PTS_BASE);
  });
});

function singleLeftLegPerformer(elapsedMs: number) {
  if (elapsedMs >= 20000) return staticPose();
  const half = 40;
  const extended = Math.floor(elapsedMs / half) % 2 === 0;
  const back = extended ? 0.35 * 0.15 * 1.6 : 0;
  return standingPose({ hipX: 0.5, hipY: 0.55, thighLen: 0.15, leftKneeBack: back, rightKneeBack: 0 });
}
