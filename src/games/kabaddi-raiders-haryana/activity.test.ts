/**
 * activity.test.ts — The Kabaddi Raiders of Haryana tuck state machine and
 * detection, plus the compensation-gap findings and lifecycle checks
 * (mirrors bhangra-kickback's and zanskar-ice-crossing's pattern).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

vi.mock('./audio', () => ({
  sfxMarkerAppear: vi.fn(), sfxTuckScored: vi.fn(), sfxMomentumFault: vi.fn(),
  sfxRaidPointCollected: vi.fn(), sfxFinalRaidStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter, seededRandom, type JitterLevel } from '@/lib/testing/noise';
import { getPausableActivity } from '@/lib/game/pause-contract';
import { pickCosmetics } from '@/lib/fun/cosmetic-scheduler';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, staticSupinePose, restSupinePose,
  scriptedHalfRangePerformer, scriptedSlowPerformer, scriptedCrunchOnlyPerformer,
  scriptedHipCurlOnlyPerformer, scriptedTuckWithNaturalHeadLiftPerformer,
  scriptedTuckWithShoulderRockPerformer,
  kneesHeldUpBouncingFrame, momentumSwingFrame, armsHuggingKneesFrame,
  fixtureCalibrationData, calibrationDataFor, mirroredBaseSchedule, supinePose,
  _tuckAndLowerFrac,
  BASE_TUCK_COUNT, FINAL_RAID_TUCK_COUNT, FINAL_RAID_START_MS,
} from './test-helpers';
import type { RawGameData } from './types';

describe('kabaddi-raiders-haryana tuck state machine', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('every scheduled base tuck resolves exactly once — never more, never fewer', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    const baseEntries = raw.repLog.filter((e) => e.mode === 'base');
    expect(baseEntries).toHaveLength(BASE_TUCK_COUNT);
    expect(baseEntries.map((e) => e.idx)).toEqual(Array.from({ length: BASE_TUCK_COUNT }, (_, i) => i));
    expect(raw.cleanTucksCompleted + raw.tucksIncompleteOrMomentumAssisted).toBe(BASE_TUCK_COUNT);
  });

  it('the Final Raid schedules and resolves its own reps, all of them reachable', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.repLog.filter((e) => e.mode === 'final-raid')).toHaveLength(FINAL_RAID_TUCK_COUNT);
    expect(raw.finalRaidTucksCompleted).toBe(FINAL_RAID_TUCK_COUNT);
  });

  it('this activity is symmetric — no rep ever records a called side', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.repLog.every((e) => e.calledSide === null)).toBe(true);
  });

  it('a half-range tuck that never reaches the marker faults every base cue with "rise-timeout"', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedHalfRangePerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanTucksCompleted).toBe(0);
    const baseEntries = raw.repLog.filter((e) => e.mode === 'base');
    expect(baseEntries).toHaveLength(BASE_TUCK_COUNT);
    for (const e of baseEntries) {
      expect(e.result).toBe('fault');
      expect(e.faultReason).toBe('rise-timeout');
      expect(e.reachedAtMs).toBeUndefined();
      // The per-rep log's peak signal is a real reading of how far they got.
      expect(e.peakSignal).toBeGreaterThan(0);
      expect(e.peakSignal).toBeLessThan(1);
    }
  });

  it('a slow tucker who only just makes each cue\'s real window still scores cleanly', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedSlowPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanTucksCompleted).toBe(BASE_TUCK_COUNT);
  });

  it('a real tuck with a small natural head lift still scores as perfect (under the momentum tolerance)', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedTuckWithNaturalHeadLiftPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanTucksCompleted).toBe(BASE_TUCK_COUNT);
    expect(raw.repLog.filter((e) => e.faultReason === 'shoulder-momentum')).toHaveLength(0);
  });

  it.each(['light', 'medium'] as JitterLevel[])(
    'a real tuck with a natural head lift keeps every rep under %s jitter — a single noisy shoulder frame cannot condemn it',
    (level) => {
      clock = installFakeClock(0);
      const h = makeActivityHarness();
      const perf = scriptedTuckWithNaturalHeadLiftPerformer();
      const rand = seededRandom(11);
      driveRound(clock, h, (t) => applyJitter(perf(t), level, rand));
      const raw = h.onComplete.mock.calls[0][0] as RawGameData;
      expect(raw.cleanTucksCompleted).toBe(BASE_TUCK_COUNT);
    },
  );

  it('a genuine sustained shoulder rock still faults every rep — the flicker fix did not weaken the momentum gate', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedTuckWithShoulderRockPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanTucksCompleted).toBe(0);
    const baseEntries = raw.repLog.filter((e) => e.mode === 'base');
    expect(baseEntries).toHaveLength(BASE_TUCK_COUNT);
    expect(baseEntries.every((e) => e.faultReason === 'shoulder-momentum')).toBe(true);
    // It reached the marker — the rep failed on the rock, not on range.
    expect(baseEntries.every((e) => e.reachedAtMs !== undefined)).toBe(true);
  });

  it('knees held up over the chest and bounced credits at most 1 tuck (no controlled return, no rep)', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, kneesHeldUpBouncingFrame);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanTucksCompleted).toBeLessThanOrEqual(1);
  });

  it('arms hugging the knees (knees occluded) scores nothing, never throws, and still resolves every cue', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    expect(() => driveRound(clock, h, () => armsHuggingKneesFrame())).not.toThrow();
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanTucksCompleted).toBe(0);
    const baseEntries = raw.repLog.filter((e) => e.mode === 'base');
    expect(baseEntries).toHaveLength(BASE_TUCK_COUNT);
    // While the knees are invisible the engine deliberately holds the rep's
    // clock open (a frame the camera couldn't see is not a rep the patient
    // failed), so each rep ends when the NEXT cue arrives rather than by its
    // own deadline. Either way it never scores, which is the invariant here.
    for (const e of baseEntries) {
      expect(e.result).toBe('fault');
      expect(['no-landmarks-timeout', 'preempted-rise']).toContain(e.faultReason);
      expect(e.peakSignal).toBe(0);
    }
  });

  it('REPORTED, NOT GATED: legs swung continuously with momentum do move through the full range, so reps are credited', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, momentumSwingFrame);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    // eslint-disable-next-line no-console
    console.log(`[robustness] momentum-swing (not synced to any cue): ${raw.cleanTucksCompleted}/${BASE_TUCK_COUNT} base, ${raw.finalRaidTucksCompleted}/${FINAL_RAID_TUCK_COUNT} Final Raid`);
    // The gate asks for range and control, not rhythm — a continuous full-range
    // swing genuinely performs the movement, so this is reported rather than
    // treated as a fake. It can never exceed the scheduled rep count.
    expect(raw.cleanTucksCompleted).toBeLessThanOrEqual(BASE_TUCK_COUNT);
    expect(raw.repLog.filter((e) => e.mode === 'base')).toHaveLength(BASE_TUCK_COUNT);
  });

  it('motion before the first cue exists has no effect on the first rep', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    const firstCueAt = mirroredBaseSchedule()[0].timeMs;
    driveRound(clock, h, (t) => (t < firstCueAt ? cleanPerformerFrame(firstCueAt + 200) : cleanPerformerFrame(t)));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.repLog.filter((e) => e.mode === 'base')).toHaveLength(BASE_TUCK_COUNT);
  });
});

describe('kabaddi-raiders-haryana compensation gap: faking the tuck', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('TRICK A — the ab crunch (head and shoulders lift, knees never move) scores 0 clean tucks', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedCrunchOnlyPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    // eslint-disable-next-line no-console
    console.log(`[compensation] crunch-only: ${raw.cleanTucksCompleted}/${BASE_TUCK_COUNT} false-positive clean tucks`);
    expect(raw.cleanTucksCompleted).toBe(0);
  });

  it.each(['light', 'medium', 'heavy'] as JitterLevel[])(
    'TRICK A stays at 0 false-positive clean tucks under %s jitter',
    (level) => {
      clock = installFakeClock(0);
      const h = makeActivityHarness();
      const perf = scriptedCrunchOnlyPerformer();
      const rand = seededRandom(7);
      driveRound(clock, h, (t) => applyJitter(perf(t), level, rand));
      const raw = h.onComplete.mock.calls[0][0] as RawGameData;
      expect(raw.cleanTucksCompleted).toBe(0);
    },
  );

  // FIXED in Phase 4 (was a PHASE 1 expected-fail scoring a full 8/8): the
  // RISE gate used to compare the knee midpoint's ABSOLUTE image height
  // against a baseline, so lifting the whole pelvis off the mat — a bridge,
  // or simply shuffling up the frame — raised the knees past that height with
  // no knee-to-chest travel whatsoever and scored a perfect round. The gate is
  // now the hip-to-knee vector projected onto the floor line frozen at
  // calibration, which a shared hip+knee rise cannot move.
  it('TRICK B — a pure hip curl with no knee travel scores 0 clean tucks', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedHipCurlOnlyPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    // eslint-disable-next-line no-console
    console.log(`[compensation] hip-curl-only (no knee travel): ${raw.cleanTucksCompleted}/${BASE_TUCK_COUNT} false-positive clean tucks, baseScore ${raw.baseScore}`);
    expect(raw.cleanTucksCompleted).toBe(0);
    expect(raw.baseScore).toBe(0);
  });

  it.each(['light', 'medium', 'heavy'] as JitterLevel[])(
    'TRICK B stays at 0 false-positive clean tucks under %s jitter',
    (level) => {
      clock = installFakeClock(0);
      const h = makeActivityHarness();
      const perf = scriptedHipCurlOnlyPerformer();
      const rand = seededRandom(7);
      driveRound(clock, h, (t) => applyJitter(perf(t), level, rand));
      const raw = h.onComplete.mock.calls[0][0] as RawGameData;
      // eslint-disable-next-line no-console
      console.log(`[compensation] hip-curl-only, ${level} jitter: ${raw.cleanTucksCompleted}/${BASE_TUCK_COUNT} false-positive clean tucks`);
      expect(raw.cleanTucksCompleted).toBe(0);
    },
  );

  it('a patient who calibrates with DEEPLY bent knees can still reach the marker on every rep', () => {
    // A perpendicular-height gate would lock this patient out for good: from a
    // 45-degree resting thigh there is only 1 - sin(45) = 0.29 thigh-lengths of
    // vertical headroom left, and the marker asks for TUCK_REACH_K. The swept-angle
    // gate asks for a rotation instead, which is always available.
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    const cal = calibrationDataFor(supinePose({ restDeg: 45 }));
    const schedule = mirroredBaseSchedule();
    driveRound(clock, h, (t) => {
      if (t >= FINAL_RAID_START_MS) return supinePose({ restDeg: 45 });
      let idx = -1;
      for (let i = schedule.length - 1; i >= 0; i--) if (t >= schedule[i].timeMs) { idx = i; break; }
      if (idx === -1) return supinePose({ restDeg: 45 });
      const frac = _tuckAndLowerFrac(t - schedule[idx].timeMs);
      return supinePose({ restDeg: 45, fullDeg: 100, tuckFrac: frac });
    }, 20, cal);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanTucksCompleted).toBe(BASE_TUCK_COUNT);
    expect(raw.baseScore).toBe(120);
  });

  it('a whole-body shuffle up the frame (patient or phone drifting) credits nothing', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    // Everything — shoulders, hips, knees, ankles — translates up together.
    driveRound(clock, h, (t) => {
      const shift = Math.min(0.12, (t / 30000) * 0.12);
      return staticSupinePose().map((l) => ({ ...l, y: l.y - shift }));
    });
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanTucksCompleted).toBe(0);
  });
});

describe('kabaddi-raiders-haryana lifecycle', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('pause() freezes scoring and the round clock; resume() continues from exactly where it froze', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    h.engine.startGame(fixtureCalibrationData());
    let elapsed = 0;
    for (; elapsed <= 400; elapsed += 20) { clock.advance(20); h.feed(cleanPerformerFrame(elapsed)); }
    h.engine.pause();
    expect(h.engine.isPaused()).toBe(true);
    const hudCallsBeforePause = h.onHUDUpdate.mock.calls.length;
    for (let t = 0; t < 5000; t += 20) { clock.advance(20); h.feed(cleanPerformerFrame(elapsed)); }
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(h.onHUDUpdate.mock.calls.length).toBe(hudCallsBeforePause);
    h.engine.resume();
    expect(h.engine.isPaused()).toBe(false);
    for (; elapsed < 31000; elapsed += 20) {
      if (h.onComplete.mock.calls.length > 0) break;
      clock.advance(20);
      h.feed(cleanPerformerFrame(elapsed));
    }
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    // No cue was lost and none was doubled across the pause.
    expect(raw.repLog.filter((e) => e.mode === 'base')).toHaveLength(BASE_TUCK_COUNT);
    expect(raw.baseScore).toBe(120);
  });

  it('a pose lost mid-round raises onPoseLost(true) and clears again when the body returns', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (t >= 6000 && t < 8500 ? null : cleanPerformerFrame(t)));
    expect(h.onPoseLost).toHaveBeenCalledWith(true);
    expect(h.onPoseLost).toHaveBeenCalledWith(false);
    expect(h.onComplete).toHaveBeenCalledTimes(1);
  });

  it('stop() unregisters from the shared pause-contract activity bus', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    h.engine.startGame(fixtureCalibrationData());
    expect(getPausableActivity()).toBe(h.engine);
    h.engine.stop();
    expect(getPausableActivity()).toBeNull();
  });

  it('repeated start/stop (20x rapid mount/unmount) never throws and always leaves a clean registration', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    expect(() => {
      for (let i = 0; i < 20; i++) {
        h.engine.startGame(fixtureCalibrationData());
        clock.advance(50);
        h.feed(restSupinePose());
        h.engine.stop();
      }
    }).not.toThrow();
    expect(getPausableActivity()).toBeNull();
  });

  it('starting twice in a row (a double-tapped Start) still runs exactly one round', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    h.engine.startGame(fixtureCalibrationData());
    h.engine.startGame(fixtureCalibrationData());
    for (let t = 0; t <= 31000; t += 20) {
      if (h.onComplete.mock.calls.length > 0) break;
      clock.advance(20);
      h.feed(cleanPerformerFrame(t));
    }
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.repLog.filter((e) => e.mode === 'base')).toHaveLength(BASE_TUCK_COUNT);
  });

  it('the round timeline runs on performance.now(), so a fake clock alone drives a full 30s round', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, () => staticSupinePose());
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    // Completed purely because the FAKE clock advanced 30s — no real waiting.
    expect(clock.now()).toBeGreaterThanOrEqual(30000);
  });

  it('a denied/unplugged camera shows a friendly message and never saves a score', () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../components/games/kabaddi-raiders-haryana/game-layer.tsx'),
      'utf8',
    );
    expect(src).toContain('We could not reach the camera');
    expect(src).toContain('The camera stopped');
    // onComplete (the only path that saves a score) is reached from
    // finishGame(), which is only ever called by the activity engine's own
    // onComplete — never from the camera-error branch.
    expect(src).not.toMatch(/setCameraError[\s\S]{0,200}onCompleteRef/);
  });

  // FIXED in Phase 4 (was a PHASE 1 expected-fail): the out-of-frame banner
  // used to read "Get back in frame!" in a red box — an instruction with an
  // exclamation mark, against the patient-copy rule that nothing may read as
  // a failure. The five-game house-treatment pass later moved this into the
  // shared GameMessageSlot with the one wording used everywhere: "Step back
  // into frame" (see game-message.ts's trackingLostMessage()).
  it('losing the body out of frame shows the shared "Step back into frame" tracking message, not a red failure', () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../components/games/kabaddi-raiders-haryana/game-layer.tsx'),
      'utf8',
    );
    expect(src).toContain('trackingLostMessage()');
    expect(src).not.toContain('Get back in frame');
    expect(src).not.toMatch(/text-red-|bg-red-/);
  });

  it('backgrounding the tab pauses this game via its own visibilitychange wiring, not the shared shell', () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../components/games/kabaddi-raiders-haryana/game-layer.tsx'),
      'utf8',
    );
    expect(src).toContain("document.addEventListener('visibilitychange'");
    expect(src).toContain("document.removeEventListener('visibilitychange'");
    expect(src).toMatch(/document\.hidden\s*\)\s*engines\.activity\.pause\(\)/);
  });

  it('pause()/resume() are idempotent, so a fast tab switch cannot lose or double a cue', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    h.engine.startGame(fixtureCalibrationData());
    let elapsed = 0;
    for (; elapsed <= 2000; elapsed += 20) { clock.advance(20); h.feed(cleanPerformerFrame(elapsed)); }
    // Tab hidden twice in a row, then visible twice in a row.
    h.engine.pause(); h.engine.pause();
    expect(h.engine.isPaused()).toBe(true);
    for (let t = 0; t < 3000; t += 20) { clock.advance(20); h.feed(cleanPerformerFrame(elapsed)); }
    h.engine.resume(); h.engine.resume();
    expect(h.engine.isPaused()).toBe(false);
    for (; elapsed < 31000; elapsed += 20) {
      if (h.onComplete.mock.calls.length > 0) break;
      clock.advance(20);
      h.feed(cleanPerformerFrame(elapsed));
    }
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.repLog.filter((e) => e.mode === 'base')).toHaveLength(BASE_TUCK_COUNT);
    expect(raw.baseScore).toBe(120);
  });
});

describe('kabaddi-raiders-haryana fun-layer guarantees (display only)', () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../components/games/kabaddi-raiders-haryana/game-layer.tsx'),
    'utf8',
  );

  it('cosmetic surprises only ever land after a cue reach and never in the Final Raid', () => {
    const schedule = mirroredBaseSchedule();
    // The cue windows run into each other, so "between" them is the tail of each one.
    const QUIET = 0.6;
    const safeWindows = schedule
      .map((cue, i, all) => ({
        startMs: cue.timeMs + QUIET * cue.windowMs,
        endMs: i + 1 < all.length ? all[i + 1].timeMs : FINAL_RAID_START_MS,
      }))
      .filter((w) => w.endMs - w.startMs > 250 && w.endMs <= FINAL_RAID_START_MS);
    expect(safeWindows.length).toBeGreaterThan(0);

    for (let seed = 1; seed <= 50; seed++) {
      const picks = pickCosmetics(seed, ['a', 'b', 'c', 'd', 'e', 'f'], safeWindows, 3);
      expect(picks.length).toBeGreaterThanOrEqual(2);
      expect(picks.length).toBeLessThanOrEqual(3);
      for (const pick of picks) {
        expect(pick.atMs).toBeLessThan(FINAL_RAID_START_MS);
        // Never inside the part of a cue's window the patient spends reaching.
        for (const cue of schedule) {
          const inReach = pick.atMs >= cue.timeMs && pick.atMs < cue.timeMs + QUIET * cue.windowMs;
          expect(inReach).toBe(false);
        }
      }
    }
  });

  it('the same seed replays the same cosmetics, and different seeds vary', () => {
    const safeWindows = mirroredBaseSchedule().map((cue, i, all) => ({
      startMs: cue.timeMs + 0.6 * cue.windowMs,
      endMs: i + 1 < all.length ? all[i + 1].timeMs : FINAL_RAID_START_MS,
    })).filter((w) => w.endMs - w.startMs > 250);
    const pool = ['a', 'b', 'c', 'd', 'e', 'f'];
    expect(pickCosmetics(7, pool, safeWindows, 3)).toEqual(pickCosmetics(7, pool, safeWindows, 3));
    expect(pickCosmetics(7, pool, safeWindows, 3)).not.toEqual(pickCosmetics(8, pool, safeWindows, 3));
  });

  it('the game layer exposes ?debug=1 and window.__KRIYA_DIAG() with the per-rep log, calibration log and seed', () => {
    expect(src).toContain("get('debug') === '1'");
    expect(src).toContain('__KRIYA_DIAG');
    expect(src).toMatch(/seed:\s*cosmeticSeed/);
    expect(src).toMatch(/repLog:[\s\S]*?lastRawDataRef/);
    expect(src).toMatch(/calibrationLog:\s*calibLogRef/);
  });

  it('the fun layer respects prefers-reduced-motion and the ?fun=0 kill switch', () => {
    expect(src).toContain('prefers-reduced-motion');
    expect(src).toContain('isFunLayerEnabled');
    expect(src).toContain('if (!reducedMotionRef.current)');
  });

  it('the miss line is encouraging — never "OUT", "Wrong" or "Fail"', () => {
    const theme = fs.readFileSync(
      path.resolve(__dirname, '../../config/games/kabaddi-raiders-haryana.theme.ts'),
      'utf8',
    );
    // The one patient-facing miss string, and nothing harsher anywhere in the
    // theme's copy.
    expect(theme).toContain("missLine: 'Close one — go again!'");
    const patientStrings = theme.match(/'[^']*'/g) ?? [];
    for (const str of patientStrings) {
      expect(str).not.toMatch(/\bOUT\b/);
      expect(str).not.toMatch(/\bWrong\b/i);
      expect(str).not.toMatch(/\bFail(ed|ure)?\b/i);
    }
  });
});

describe('kabaddi-raiders-haryana Final Raid boundary', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('the Final Raid fires unconditionally at 0:20 even for a player who has done nothing', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (t < FINAL_RAID_START_MS ? staticSupinePose() : cleanPerformerFrame(t)));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.finalRaidTucksCompleted).toBe(FINAL_RAID_TUCK_COUNT);
    const hudCalls = h.onHUDUpdate.mock.calls.map((c) => c[0]);
    expect(hudCalls.some((s) => s.finalRaidActive)).toBe(true);
  });
});
