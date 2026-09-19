/**
 * activity.test.ts — The Zanskar Ice Crossing march state machine and
 * detection, plus the pelvis-rock/whole-body-raise compensation-gap finding
 * and lifecycle checks (mirrors bhangra-kickback's activity.test.ts pattern).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxMarchScored: vi.fn(), sfxHipSagFault: vi.fn(),
  sfxCrystalCollected: vi.fn(), sfxFrozenCrossingStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter, type JitterLevel, seededRandom } from '@/lib/testing/noise';
import { getPausableActivity } from '@/lib/game/pause-contract';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, halfLiftPose, staticBridgePose,
  footSlidePose, bothKneesLiftedPose, saggedHipsPose, scriptedSlowMarcherPerformer, scriptedPelvisRockPerformer,
  scriptedOppositeSidePerformer, sideForIndex, mirroredBaseSchedule, restBridgePose, bridgePose,
  fixtureCalibrationData, marchWithNaturalTiltPose, _liftAndReturnFrac,
  BASE_MARCH_COUNT, FROZEN_START_MS, REACHABLE_FROZEN, PTS_BASE, PTS_CRYSTAL, PTS_FROZEN, MAX_CRYSTALS,
  naturalTiltPerformer, realisticFrozenCrossingPerformer, slowWholeRoundPerformer,
} from './test-helpers';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import type { RawGameData } from './types';

describe('zanskar-ice-crossing march state machine', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('every scheduled base march resolves exactly once — never more, never fewer', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanMarchesCompleted + raw.hipSagFaults).toBeGreaterThanOrEqual(BASE_MARCH_COUNT);
    const baseEntries = raw.repLog.filter((e) => e.mode === 'base');
    expect(baseEntries).toHaveLength(BASE_MARCH_COUNT);
  });

  it('a half-lift (never reaches MARCH_ANGLE_THRESHOLD_RAD) faults every base march', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (t < FROZEN_START_MS ? halfLiftPose('left') : staticBridgePose()));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanMarchesCompleted).toBe(0);
  });

  it('a foot slide (ankle moves, hip/knee stay at rest) is never counted as a march', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (t < FROZEN_START_MS ? footSlidePose(Math.abs(Math.sin(t / 90))) : staticBridgePose()));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanMarchesCompleted).toBe(0);
  });

  it('both knees lifted together credits at most 1 march (never a full clean run)', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (t < FROZEN_START_MS ? bothKneesLiftedPose(1) : staticBridgePose()));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanMarchesCompleted).toBeLessThanOrEqual(1);
  });

  it('a genuine march with a small natural pelvis tilt still scores as clean (immune to shared rotation)', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    const schedule = mirroredBaseSchedule();
    driveRound(clock, h, (t) => {
      if (t >= FROZEN_START_MS) return staticBridgePose();
      let idx = -1;
      for (let i = schedule.length - 1; i >= 0; i--) if (t >= schedule[i].timeMs) { idx = i; break; }
      if (idx === -1) return staticBridgePose();
      const rel = t - schedule[idx].timeMs;
      const liftFrac = _liftAndReturnFrac(rel);
      return marchWithNaturalTiltPose(schedule[idx].side, liftFrac);
    });
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanMarchesCompleted).toBe(BASE_MARCH_COUNT);
  });

  it.each<JitterLevel | 'none'>(['none', 'light'])(
    "a slow marcher who just barely makes each march's real window scores EXACTLY every march (%s noise)",
    (level) => {
      clock = installFakeClock(0);
      const h = makeActivityHarness();
      const perf = scriptedSlowMarcherPerformer();
      const rand = seededRandom(3);
      driveRound(clock, h, (t) => (level === 'none' ? perf(t) : applyJitter(perf(t), level, rand)));
      const raw = h.onComplete.mock.calls[0][0] as RawGameData;
      expect(raw.cleanMarchesCompleted).toBe(BASE_MARCH_COUNT);
    },
  );

  it('a slow marcher through the WHOLE round (base + Frozen Crossing) scores every base march and every reachable Frozen march', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, slowWholeRoundPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanMarchesCompleted).toBe(BASE_MARCH_COUNT);
    expect(raw.frozenCrossingMarchesCompleted).toBe(REACHABLE_FROZEN);
  });

  it('a realistic Frozen Crossing (slower ramp + natural tilt on every march) scores every reachable march', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, realisticFrozenCrossingPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanMarchesCompleted).toBe(BASE_MARCH_COUNT);
    expect(raw.frozenCrossingMarchesCompleted).toBe(REACHABLE_FROZEN);
  });

  it('a natural small pelvis tilt on every march still scores every march at none and light noise', () => {
    for (const level of ['none', 'light'] as const) {
      clock = installFakeClock(0);
      const h = makeActivityHarness();
      const perf = naturalTiltPerformer();
      const rand = seededRandom(5);
      driveRound(clock, h, (t) => (level === 'none' ? perf(t) : applyJitter(perf(t), level, rand)));
      const raw = h.onComplete.mock.calls[0][0] as RawGameData;
      expect(raw.cleanMarchesCompleted).toBe(BASE_MARCH_COUNT);
      clock.restore();
    }
  });

  it('the clean perfect trace is exactly the golden trace (detection changes must never move it)', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanMarchesCompleted).toBe(BASE_MARCH_COUNT);
    expect(raw.frozenCrossingMarchesCompleted).toBe(REACHABLE_FROZEN);
    expect(raw.iceCrystalsCollected).toBe(MAX_CRYSTALS);
    expect(raw.baseScore).toBe(BASE_MARCH_COUNT * PTS_BASE);
    expect(raw.bonusScore).toBe(MAX_CRYSTALS * PTS_CRYSTAL + REACHABLE_FROZEN * PTS_FROZEN);
    // First rep of the golden trace (recorded from the pre-Z3 engine; the
    // noiseless trace is unchanged by the baseline smoothing).
    expect(raw.repLog[0]).toMatchObject({ mode: 'base', idx: 0, side: 'left', cueElapsedMs: 500, reachedAtMs: 560, result: 'clean' });
    expect(raw.repLog[0].peakSignal).toBeCloseTo(0.63, 10); // full lift = 1.8 x MARCH_ANGLE_THRESHOLD_RAD (0.35), noiseless;
  });

  it('motion before a cue has no effect — a march that "started" before its window is not credited early or twice', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    const schedule = mirroredBaseSchedule();
    const firstCueAt = schedule[0].timeMs;
    driveRound(clock, h, (t) => {
      // Arbitrary motion before any mark exists yet — must have no effect.
      if (t < firstCueAt) return bridgePose({ leftLiftFrac: 1 });
      return cleanPerformerFrame(t);
    });
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanMarchesCompleted).toBe(BASE_MARCH_COUNT);
  });
});

describe('zanskar-ice-crossing compensation-gap finding: pelvis rock / whole-body raise vs a real march', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('FIXED: rocking the pelvis (both thighs rotate together) with no real knee march scores 0 clean marches', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedPelvisRockPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanMarchesCompleted).toBe(0);
  });

  // Z3 — heavy-jitter false positives: BEFORE / AFTER (25 seeds, pelvis-rock
  // with no knee lift, sigma 0.025 = 'heavy'):
  //   before (single-frame per-mark baseline): 3/25 seeds scored 1 false-positive
  //     clean march (seeds 6, 7, 10) -> the old assertion could only say <= 1.
  //   after  (per-mark baseline = mean of the last GAME.BASELINE_WINDOW_MS of
  //     frames): 0/25 seeds score anything. Cause: one noisy frame at the
  //     moment a mark activated used to bake a persistent offset into the
  //     signal for that whole march; averaging removes it.
  // Genuine performer under the same change (25 seeds, clean marches out of 20,
  // summed): none/light 500 -> 500 (unchanged, 20 every seed);
  //   medium 336 -> 439 (13.4 -> 17.6 per run, improved);
  //   heavy   86 ->  51 (sigma 0.025 is ~17% of a thigh length: both before and
  //     after, a genuine run is noise-dominated there; reported, not gated).
  const SEEDS_25 = Array.from({ length: 25 }, (_, i) => i + 1);
  const MEDIUM_GENUINE_TOTAL_BEFORE_Z3 = 336;

  function runOnce(perf: (t: number) => RawLandmark[], level: JitterLevel | 'none', seed: number): RawGameData {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    const rand = seededRandom(seed);
    driveRound(clock, h, (t) => (level === 'none' ? perf(t) : applyJitter(perf(t), level, rand)));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    clock.restore();
    return raw;
  }

  it.each(['none', 'light', 'medium', 'heavy'] as (JitterLevel | 'none')[])(
    'pelvis-rock with no knee lift scores EXACTLY 0 at %s noise across 25 seeds',
    (level) => {
      const totals = SEEDS_25.map((seed) => runOnce(scriptedPelvisRockPerformer(), level, seed).cleanMarchesCompleted);
      expect(totals.reduce((a, b) => a + b, 0)).toBe(0);
    },
  );

  it('the seed-7 heavy-jitter pelvis-rock run (the previously documented open item) now scores 0', () => {
    const raw = runOnce(scriptedPelvisRockPerformer(), 'heavy', 7);
    expect(raw.cleanMarchesCompleted).toBe(0);
  });

  it('every genuine run still scores all 20 at none and light noise (zero lost reps)', () => {
    for (const level of ['none', 'light'] as const) {
      for (const seed of [1, 2, 3, 4, 5]) {
        expect(runOnce(cleanPerformerFrame, level, seed).cleanMarchesCompleted).toBe(BASE_MARCH_COUNT);
      }
    }
  });

  it('medium noise: genuine marching improved versus the pre-Z3 single-frame baseline (sum over 25 seeds)', () => {
    const total = SEEDS_25
      .map((seed) => runOnce(cleanPerformerFrame, 'medium', seed).cleanMarchesCompleted)
      .reduce((a, b) => a + b, 0);
    expect(total).toBeGreaterThan(MEDIUM_GENUINE_TOTAL_BEFORE_Z3);
  });
});

describe('zanskar-ice-crossing wrong-side credit (using the per-rep log)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('a left march is never credited to a right cue, and vice versa', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedOppositeSidePerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanMarchesCompleted).toBe(0);

    const baseEntries = raw.repLog.filter((e) => e.mode === 'base');
    expect(baseEntries).toHaveLength(BASE_MARCH_COUNT);
    for (const entry of baseEntries) {
      expect(entry.side).toBe(sideForIndex(entry.idx));
      expect(entry.result).toBe('fault');
    }
  });

  it('the per-rep log records a plausible peak signal and fault reason for a half-lift performer', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (t < FROZEN_START_MS ? halfLiftPose('left') : staticBridgePose()));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    const baseEntries = raw.repLog.filter((e) => e.mode === 'base');
    expect(baseEntries).toHaveLength(BASE_MARCH_COUNT);
    for (const entry of baseEntries) {
      expect(entry.result).toBe('fault');
      // Usually 'lift-timeout' (its own deadline expires first); occasionally
      // 'preempted' if the next mark's activation frame coincides with that
      // deadline at this stepMs's granularity — both mean "never scored",
      // which is the actual invariant under test.
      expect(['lift-timeout', 'preempted']).toContain(entry.faultReason);
      expect(entry.reachedAtMs).toBeUndefined();
    }
  });
});

describe('zanskar-ice-crossing hip-line hover (flicker fix)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('a single noisy frame that dips just below the bridge line mid-march does not fault an otherwise clean march', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    const schedule = mirroredBaseSchedule();
    const cal = fixtureCalibrationData();
    driveRound(clock, h, (t) => {
      if (t >= FROZEN_START_MS) return staticBridgePose();
      let idx = -1;
      for (let i = schedule.length - 1; i >= 0; i--) if (t >= schedule[i].timeMs) { idx = i; break; }
      if (idx === -1) return staticBridgePose();
      const rel = t - schedule[idx].timeMs;
      // A single ~20ms dip just past the line at the START of the march
      // (well under HIP_DROP_CONFIRM_MS), then a clean march resumes.
      const dipping = rel >= 20 && rel < 40;
      if (dipping) return bridgePose({ hipY: cal.targetHipY + cal.lineTol + 0.01 });
      const liftFrac = rel >= 40 ? _liftAndReturnFrac(rel - 40) : 0;
      const side = schedule[idx].side;
      return bridgePose({
        leftLiftFrac: side === 'left' ? liftFrac : 0,
        rightLiftFrac: side === 'right' ? liftFrac : 0,
      });
    }, 20, cal);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanMarchesCompleted).toBe(BASE_MARCH_COUNT);
  });

  it('genuine sustained hip sag through a whole march window still faults it (fix does not weaken real detection)', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, () => saggedHipsPose());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    const baseEntries = raw.repLog.filter((e) => e.mode === 'base');
    expect(baseEntries.every((e) => e.result === 'fault')).toBe(true);
    expect(baseEntries.every((e) => e.faultReason === 'hip-sag')).toBe(true);
  });
});

describe('zanskar-ice-crossing lifecycle (no new features needed)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('pause() freezes scoring and the round clock; resume() continues from exactly where it froze', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    h.engine.startGame(fixtureCalibrationData());
    // `elapsed` tracks the engine's own unpaused round time cumulatively —
    // never reset across phases — so cleanPerformerFrame's schedule lookup
    // stays in sync with the engine's real internal elapsed time even
    // across the paused gap (see test-helpers.ts's _liftAndReturnFrac doc
    // comment on why a fixture's own "elapsed" must track the engine's).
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
    expect(raw.baseScore).toBe(120);
  });

  it('stop() unregisters from the shared pause-contract activity bus', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    h.engine.startGame(fixtureCalibrationData());
    expect(getPausableActivity()).toBe(h.engine);
    h.engine.stop();
    expect(getPausableActivity()).toBeNull();
  });

  it('G4: a double-tapped Start starts exactly once (second startGame is ignored, the round is not re-seeded)', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    h.engine.startGame(fixtureCalibrationData());
    clock.advance(400);
    h.feed(restBridgePose());
    h.engine.startGame(fixtureCalibrationData()); // the second tap
    h.engine.startGame(fixtureCalibrationData()); // and a third
    // Exactly one fresh "0/20, full clock" reset push, from the first start.
    const resetPushes = h.onHUDUpdate.mock.calls.filter((c) => c[0].remainingMs === 30000 && c[0].countValue === 0).length;
    expect(resetPushes).toBe(1);
    clock.advance(20);
    h.feed(restBridgePose());
    const last = h.onHUDUpdate.mock.calls[h.onHUDUpdate.mock.calls.length - 1][0];
    expect(last.remainingMs).toBeLessThan(30000); // the round clock was not restarted
    expect(getPausableActivity()).toBe(h.engine);
    h.engine.stop();
    expect(getPausableActivity()).toBeNull();
  });

  it('repeated start/stop (simulating rapid mount/unmount) never throws and always leaves a clean registration', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    expect(() => {
      for (let i = 0; i < 20; i++) {
        h.engine.startGame(fixtureCalibrationData());
        clock.advance(50);
        h.feed(restBridgePose());
        h.engine.stop();
      }
    }).not.toThrow();
    expect(getPausableActivity()).toBeNull();
  });
});
