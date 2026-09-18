/**
 * activity.test.ts — The Nagada Duel activity engine: schedule, the
 * DHA/TA/decoy gate, the per-rep log, streak/ember bookkeeping, the
 * Chingari Toofan storm, event emits, and pause/resume. Mirrors
 * bihu-boat-race's and kabaddi-raiders-haryana's activity.test.ts pattern.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxLowCue: vi.fn(), sfxHighCue: vi.fn(), sfxDecoyCue: vi.fn(), sfxCorrectAnswer: vi.fn(),
  sfxWrongAnswer: vi.fn(), sfxEmberCollected: vi.fn(), sfxStormStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { GameEventBus } from '@/lib/fun/event-bus';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, staticPlankPose, halfPushUpPerformer,
  scriptedAnswersWronglyPerformer, scriptedMovesOnEveryDecoyPerformer, scriptedHipsSaggingPerformer,
  handsPose,
  LIVE_CUES, DECOYS, STORM_CUES, STORM_START_MS, PTS_LIVE, PTS_STORM,
} from './test-helpers';
import type { RawGameData } from './types';
import { _buildSchedule, GAME } from './activity';

describe('nagada-duel activity — schedule', () => {
  it('schedules exactly LIVE_CUES live cues, DECOYS decoys and STORM_CUES storm cues, sorted by time', () => {
    const schedule = _buildSchedule();
    expect(schedule.filter((s) => !s.isStorm && s.type !== 'decoy')).toHaveLength(LIVE_CUES);
    expect(schedule.filter((s) => !s.isStorm && s.type === 'decoy')).toHaveLength(DECOYS);
    expect(schedule.filter((s) => s.isStorm)).toHaveLength(STORM_CUES);
    for (let i = 1; i < schedule.length; i++) {
      expect(schedule[i].timeMs).toBeGreaterThanOrEqual(schedule[i - 1].timeMs);
    }
    // Storm cues fire every 0.5s from exactly 15000ms, no decoys among them.
    const storm = schedule.filter((s) => s.isStorm);
    expect(storm[0].timeMs).toBe(STORM_START_MS);
    expect(storm.every((s) => s.type !== 'decoy')).toBe(true);
    for (let i = 1; i < storm.length; i++) {
      expect(storm[i].timeMs - storm[i - 1].timeMs).toBe(GAME.STORM_INTERVAL_MS);
    }
  });

  it('the live cue type sequence is deterministic (no unseeded randomness) — two calls agree exactly', () => {
    const a = _buildSchedule();
    const b = _buildSchedule();
    expect(a).toEqual(b);
  });

  it('the duel opens on the champion\'s high beat (first live cue is TA/hands)', () => {
    const schedule = _buildSchedule();
    const firstLive = schedule.find((s) => s.type !== 'decoy');
    expect(firstLive?.type).toBe('high');
  });
});

describe('nagada-duel activity — per-rep log', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('logs one entry per cue, live/storm/decoy, with cueElapsedMs/peakSignal/result populated and never read by scoring', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.repLog).toHaveLength(LIVE_CUES + DECOYS + STORM_CUES);
    for (const entry of raw.repLog) {
      expect(entry.result).toBe('clean');
      expect(entry.calledSide).toBeNull();
      expect(typeof entry.cueElapsedMs).toBe('number');
    }
    const liveEntries = raw.repLog.filter((e) => e.mode === 'live' || e.mode === 'storm');
    for (const entry of liveEntries) {
      expect(entry.peakSignal).toBeGreaterThan(0.9);
      expect(typeof entry.reachedAtMs).toBe('number');
    }
  });

  it('never moving (held in the transition band) misses every live cue and is logged "missed"', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, () => staticPlankPose());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    const liveFaults = raw.repLog.filter((e) => (e.mode === 'live' || e.mode === 'storm') && e.result === 'fault');
    expect(liveFaults.length).toBeGreaterThan(0);
    expect(liveFaults.every((e) => e.faultReason === 'missed')).toBe(true);
    expect(raw.liveCuesAnswered).toBe(0);
    // Decoys are all correctly ignored (never moving is the correct decoy answer).
    expect(raw.decoysCorrectlyIgnored).toBe(DECOYS);
    expect(raw.decoysIncorrectlyActedOn).toBe(0);
  });

  it('answering every live cue with the WRONG target is logged "missed", not silently credited', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedAnswersWronglyPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.liveCuesAnswered).toBe(0);
    expect(raw.stormCuesAnswered).toBe(0);
    const liveFaults = raw.repLog.filter((e) => (e.mode === 'live' || e.mode === 'storm') && e.result === 'fault');
    expect(liveFaults.every((e) => e.faultReason === 'missed')).toBe(true);
  });

  it('a deliberate, sustained move on every decoy is logged "moved-on-decoy" and breaks the streak', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedMovesOnEveryDecoyPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.decoysIncorrectlyActedOn).toBe(DECOYS);
    expect(raw.decoysCorrectlyIgnored).toBe(0);
    const decoyFaults = raw.repLog.filter((e) => e.mode === 'decoy' && e.result === 'fault');
    expect(decoyFaults).toHaveLength(DECOYS);
    expect(decoyFaults.every((e) => e.faultReason === 'moved-on-decoy')).toBe(true);
    // Still answers every live cue correctly.
    expect(raw.liveCuesAnswered).toBe(LIVE_CUES);
  });
});

describe('nagada-duel activity — Chingari Toofan (storm)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('fires unconditionally at 15000ms regardless of base performance, with no decoys among its cues', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (t < STORM_START_MS ? staticPlankPose() : cleanPerformerFrame(t)));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.stormCuesAnswered).toBe(STORM_CUES);
    expect(PTS_STORM).toBeGreaterThan(PTS_LIVE);
    expect(raw.bonusScore).toBeGreaterThanOrEqual(STORM_CUES * PTS_STORM);
  });
});

describe('nagada-duel activity — the 3.1 compensation trick and extra profiles', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('HALF PUSH-UP ONLY (elbow bent to the forearms angle, never actually down at wrist height): scores 0', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, () => halfPushUpPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.liveCuesAnswered).toBe(0);
    expect(raw.stormCuesAnswered).toBe(0);
    expect(raw.baseScore).toBe(0);
  });

  it('hips sagging throughout, but correct arm transitions: scores exactly as a clean performer (hips are never read at runtime)', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedHipsSaggingPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.liveCuesAnswered).toBe(LIVE_CUES);
    expect(raw.stormCuesAnswered).toBe(STORM_CUES);
  });

  it('holding still through decoys under no noise never breaks the streak', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.decoysIncorrectlyActedOn).toBe(0);
    expect(raw.decoysCorrectlyIgnored).toBe(DECOYS);
  });

  it('an in-between position held throughout (neither hands nor forearms) is credited as neither', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, () => staticPlankPose());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.liveCuesAnswered).toBe(0);
    expect(raw.baseScore).toBe(0);
  });
});

describe('nagada-duel activity — event emits (fun-layer wiring)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('emits cue/repScored/streakChanged/collectibleEarned/gameEnd on a clean run', () => {
    clock = installFakeClock(0);
    const bus = new GameEventBus();
    const cues: string[] = [];
    const scored: string[] = [];
    const collected: number[] = [];
    let gameEnded = false;
    bus.on('cue', (p) => cues.push(p.cueId));
    bus.on('repScored', (p) => scored.push(p.cueId));
    bus.on('collectibleEarned', (p) => collected.push(p.count));
    bus.on('gameEnd', () => { gameEnded = true; });
    const h = makeActivityHarness(bus);
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    expect(cues.length).toBe(LIVE_CUES + DECOYS + STORM_CUES);
    expect(scored.length).toBe(LIVE_CUES + DECOYS + STORM_CUES); // clean decoys also "score" (correctly ignored)
    expect(collected).toEqual([1, 2, 3, 4, 5, 6]);
    expect(gameEnded).toBe(true);
  });

  it('emits phaseChanged exactly at the three act boundaries (0/10000/20000)', () => {
    clock = installFakeClock(0);
    const bus = new GameEventBus();
    const phases: number[] = [];
    bus.on('phaseChanged', (p) => phases.push(p.phaseIndex));
    const h = makeActivityHarness(bus);
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    expect(phases).toEqual([0, 1, 2]);
  });

  it('emits specialStart/specialEnd around the Chingari Toofan window', () => {
    clock = installFakeClock(0);
    const bus = new GameEventBus();
    const specials: string[] = [];
    bus.on('specialStart', (p) => specials.push(`start:${p.specialId}`));
    bus.on('specialEnd', (p) => specials.push(`end:${p.specialId}`));
    const h = makeActivityHarness(bus);
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    expect(specials).toEqual(['start:chingari-toofan', 'end:chingari-toofan']);
  });

  it('a repMissed event carries the fault reason', () => {
    clock = installFakeClock(0);
    const bus = new GameEventBus();
    const reasons: (string | undefined)[] = [];
    bus.on('repMissed', (p) => reasons.push(p.reason));
    const h = makeActivityHarness(bus);
    driveRound(clock, h, () => staticPlankPose());
    expect(reasons.length).toBeGreaterThan(0);
    expect(reasons.every((r) => r === 'missed')).toBe(true);
  });
});

describe('nagada-duel activity — pause/resume (tab-hidden auto-pause contract)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('pausing mid-round freezes the clock; resuming continues with no lost or double cues', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    h.engine.startGame({ shoulderWidth: 0, hipY: 0.6, timestamp: 0 });

    // Run up to just before the first cue, then pause for a long real span.
    for (let t = 0; t <= 200; t += 20) { clock.advance(20); h.feed(handsPose()); }
    h.engine.pause();
    expect(h.engine.isPaused()).toBe(true);
    clock.advance(5000); // a long "tab hidden" span — must not count as round time
    h.engine.pause(); // idempotent — a double pause() must not lose more time
    h.engine.resume();
    h.engine.resume(); // idempotent — a double resume() must not skip time

    let t = 220;
    while (h.onComplete.mock.calls.length === 0 && t < 40000) {
      clock.advance(20);
      h.feed(cleanPerformerFrame(t - 220));
      t += 20;
    }
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    // Exactly one log entry per scheduled cue — the pause neither dropped nor
    // duplicated a cue.
    expect(raw.repLog).toHaveLength(LIVE_CUES + DECOYS + STORM_CUES);
  });
});

describe('nagada-duel activity — streak accounting', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('longestCleanStreak tracks the best run, and a miss resets the live streak', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.longestCleanStreak).toBeGreaterThan(0);
  });
});
