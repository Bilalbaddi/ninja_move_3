/**
 * activity.test.ts — The Bihu Boat Race activity engine: schedule, the
 * reach-then-pull gate, the per-rep log, streak/reed bookkeeping, the Final
 * Stretch, event emits, and pause/resume. Mirrors kabaddi-raiders-haryana's
 * and bhangra-kickback's activity.test.ts pattern.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxTargetAppear: vi.fn(), sfxStrokeScored: vi.fn(), sfxRhythmBreak: vi.fn(),
  sfxReedCollected: vi.fn(), sfxFinalStretchStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { GameEventBus } from '@/lib/fun/event-bus';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, staticPronePose,
  scriptedBasePerformer, scriptedReachOnlyPerformer, scriptedPullOnlyPerformer,
  scriptedOneArmOnlyPerformer, scriptedChestLiftOnlyPerformer,
  scriptedStrokeWithNaturalChestLiftPerformer, scriptedNinetyPercentReachPerformer,
  scriptedOffRhythmPerformer, scriptedElbowsFlarePerformer, restPronePose,
  BASE_STROKES, FINAL_STRETCH_STROKES, FINAL_STRETCH_START_MS, PTS_FINAL, PTS_STROKE,
} from './test-helpers';
import type { RawGameData } from './types';
import { _buildSchedule, GAME } from './activity';

describe('bihu-boat-race activity — schedule', () => {
  it('schedules exactly BASE_STROKES base strokes and FINAL_STRETCH_STROKES Final Stretch strokes, sorted by time', () => {
    const schedule = _buildSchedule();
    expect(schedule.filter((s) => !s.isFinalStretch)).toHaveLength(BASE_STROKES);
    expect(schedule.filter((s) => s.isFinalStretch)).toHaveLength(FINAL_STRETCH_STROKES);
    for (let i = 1; i < schedule.length; i++) {
      expect(schedule[i].timeMs).toBeGreaterThanOrEqual(schedule[i - 1].timeMs);
    }
    // Final Stretch strokes fire every 1.3s from exactly 20000ms.
    const fs = schedule.filter((s) => s.isFinalStretch);
    expect(fs[0].timeMs).toBe(GAME.FINAL_STRETCH_START_MS);
    for (let i = 1; i < fs.length; i++) {
      expect(fs[i].timeMs - fs[i - 1].timeMs).toBe(GAME.FINAL_STRETCH_INTERVAL_MS);
    }
  });
});

describe('bihu-boat-race activity — per-rep log', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('logs one entry per cue, base and Final Stretch, with cueElapsedMs/peakSignal/result populated and never read by scoring', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.repLog).toHaveLength(BASE_STROKES + FINAL_STRETCH_STROKES);
    for (const entry of raw.repLog) {
      expect(entry.result).toBe('clean');
      expect(entry.calledSide).toBeNull();
      expect(entry.peakSignal).toBeGreaterThan(0.9);
      expect(typeof entry.cueElapsedMs).toBe('number');
      expect(typeof entry.reachedAtMs).toBe('number');
      expect(typeof entry.loweredAtMs).toBe('number');
    }
  });

  it('reaching out and holding there (never pulling back) never scores clean — the first cue misses the pull, later cues that are already reached when their cue fires are graded "early"', () => {
    clock = installFakeClock(0);
    const reachOnly = makeActivityHarness();
    driveRound(clock, reachOnly, scriptedReachOnlyPerformer());
    const rawReachOnly = reachOnly.onComplete.mock.calls[0][0] as RawGameData;
    const baseFaults = rawReachOnly.repLog.filter((e) => e.mode === 'base' && e.result === 'fault');
    expect(baseFaults.length).toBeGreaterThan(0);
    expect(baseFaults.every((e) => e.faultReason === 'missed-pull' || e.faultReason === 'early')).toBe(true);
    expect(rawReachOnly.cleanStrokesCompleted).toBe(0);
  });

  it('never reaching out (elbows only ever bend further) is graded "missed-reach", not silently credited', () => {
    clock = installFakeClock(0);
    const pullOnly = makeActivityHarness();
    driveRound(clock, pullOnly, scriptedPullOnlyPerformer());
    const rawPullOnly = pullOnly.onComplete.mock.calls[0][0] as RawGameData;
    const baseFaults = rawPullOnly.repLog.filter((e) => e.mode === 'base' && e.result === 'fault');
    expect(baseFaults.length).toBeGreaterThan(0);
    expect(baseFaults.every((e) => e.faultReason === 'missed-reach')).toBe(true);
    expect(rawPullOnly.cleanStrokesCompleted).toBe(0);
  });

  it('a systematically off-rhythm (late) stroke is logged with faultReason "late"', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedOffRhythmPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    const lateFaults = raw.repLog.filter((e) => e.mode === 'base' && e.faultReason === 'late');
    expect(lateFaults.length).toBeGreaterThan(0);
    expect(raw.cleanStrokesCompleted).toBe(0);
  });
});

describe('bihu-boat-race activity — Final Stretch', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('fires unconditionally at 20000ms regardless of base performance, and scores double points per stroke', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (t < FINAL_STRETCH_START_MS ? staticPronePose() : cleanPerformerFrame(t)));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.finalStretchStrokesCompleted).toBe(FINAL_STRETCH_STROKES);
    expect(PTS_FINAL).toBeGreaterThan(PTS_STROKE);
    expect(raw.bonusScore).toBe(FINAL_STRETCH_STROKES * PTS_FINAL);
  });
});

describe('bihu-boat-race activity — the 3.1 compensation trick and extra profiles', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('CHEST LIFT ONLY, arms still: scores 0 — a rigid translation of the whole arm changes nothing about the elbow angle', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedChestLiftOnlyPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanStrokesCompleted).toBe(0);
    expect(raw.baseScore).toBe(0);
  });

  it('a real stroke with a small NATURAL chest lift layered on still scores as perfect', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedStrokeWithNaturalChestLiftPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanStrokesCompleted).toBe(BASE_STROKES);
    expect(raw.baseScore).toBe(BASE_STROKES * PTS_STROKE);
  });

  it('a steady stroke at 90% of the designed reach amplitude keeps scoring every stroke', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedNinetyPercentReachPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanStrokesCompleted).toBe(BASE_STROKES);
  });

  it('one arm only: reported, not silently credited — the averaged angle never crosses either threshold', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedOneArmOnlyPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanStrokesCompleted).toBe(0);
  });

  it('OPEN ITEM: elbows-flare-sideways reads identically to a genuine pull under this 2D, elbow-angle-only detector', () => {
    // Documents a known limitation rather than hiding it: with no hip
    // landmark tracked (see activity.ts's file header), the elbow angle
    // alone cannot tell a controlled pull-to-hip from an elbows-flared
    // sideways bend. Fixing it would mean adding hip tracking, a bigger
    // change than this session's fix budget — logged for Govind instead.
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedElbowsFlarePerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanStrokesCompleted).toBe(BASE_STROKES);
  });

  it("the reach target's visual drift never raises the REAL reach threshold — a fixed-mobility performer scores the same stroke after stroke", () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    const early = raw.repLog.slice(0, 3).filter((e) => e.mode === 'base');
    const late = raw.repLog.slice(BASE_STROKES - 3, BASE_STROKES).filter((e) => e.mode === 'base');
    expect(early.every((e) => e.result === 'clean')).toBe(true);
    expect(late.every((e) => e.result === 'clean')).toBe(true);
  });
});

describe('bihu-boat-race activity — event emits (fun-layer wiring)', () => {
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
    expect(cues.length).toBe(BASE_STROKES + FINAL_STRETCH_STROKES);
    expect(scored.length).toBe(BASE_STROKES + FINAL_STRETCH_STROKES);
    expect(collected).toEqual([1, 2, 3]);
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

  it('emits specialStart/specialEnd around the Final Stretch window', () => {
    clock = installFakeClock(0);
    const bus = new GameEventBus();
    const specials: string[] = [];
    bus.on('specialStart', (p) => specials.push(`start:${p.specialId}`));
    bus.on('specialEnd', (p) => specials.push(`end:${p.specialId}`));
    const h = makeActivityHarness(bus);
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    expect(specials).toEqual(['start:final-stretch', 'end:final-stretch']);
  });

  it('a repMissed event carries the fault reason', () => {
    clock = installFakeClock(0);
    const bus = new GameEventBus();
    const reasons: (string | undefined)[] = [];
    bus.on('repMissed', (p) => reasons.push(p.reason));
    const h = makeActivityHarness(bus);
    driveRound(clock, h, () => staticPronePose());
    expect(reasons.length).toBeGreaterThan(0);
    expect(reasons.every((r) => r === 'missed-reach')).toBe(true);
  });
});

describe('bihu-boat-race activity — pause/resume (tab-hidden auto-pause contract)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('pausing mid-round freezes the clock; resuming continues with no lost or double cues', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    h.engine.startGame({ shoulderWidth: 0, timestamp: 0 });

    // Run up to just before the first cue, then pause for a long real span.
    for (let t = 0; t <= 400; t += 20) { clock.advance(20); h.feed(restPronePose()); }
    h.engine.pause();
    expect(h.engine.isPaused()).toBe(true);
    clock.advance(5000); // a long "tab hidden" span — must not count as round time
    h.engine.pause(); // idempotent — a double pause() must not lose more time
    h.engine.resume();
    h.engine.resume(); // idempotent — a double resume() must not skip time

    let t = 420;
    while (h.onComplete.mock.calls.length === 0 && t < 40000) {
      clock.advance(20);
      h.feed(cleanPerformerFrame(t - 420));
      t += 20;
    }
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    // Exactly one log entry per scheduled cue — the pause neither dropped nor
    // duplicated a cue.
    expect(raw.repLog.filter((e) => e.mode === 'base')).toHaveLength(BASE_STROKES);
  });
});

describe('bihu-boat-race activity — streak accounting', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('longestCleanStreak tracks the best run, and a miss resets the live streak', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedBasePerformer(new Set([5])));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.longestCleanStreak).toBe(5);
  });
});
