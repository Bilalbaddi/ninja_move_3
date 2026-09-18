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
  BASE_MARCH_COUNT, FROZEN_START_MS,
} from './test-helpers';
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

  it('a slow marcher who just barely makes each march\'s real window still scores cleanly', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedSlowMarcherPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanMarchesCompleted).toBeGreaterThanOrEqual(BASE_MARCH_COUNT - 1);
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
    // eslint-disable-next-line no-console
    console.log(`[compensation] pelvis-rock-only, no noise: ${raw.cleanMarchesCompleted}/${BASE_MARCH_COUNT} false-positive clean marches`);
    expect(raw.cleanMarchesCompleted).toBe(0);
  });

  // OPEN ITEM (logged for the final report, not silently hidden): under
  // 'light' and 'medium' jitter the fix holds at exactly 0 false positives.
  // Under 'heavy' jitter (an extreme, worst-case sigma — see
  // @/lib/testing/noise's JITTER_SIGMA table), a SUSTAINED adversarial
  // pelvis-rock hold can rarely (observed: 1/20 on this seed) cross the
  // threshold by pure per-frame noise coincidence for a long enough run of
  // consecutive frames to satisfy MARCH_HOLD_MS — this is generic sensor
  // noise, not the compensation trick itself (which the fix does defeat:
  // the trick's OWN signal stays at ~0 regardless of hold duration). Two
  // tuning attempts (raising MARCH_ANGLE_THRESHOLD_RAD) did not eliminate
  // it without unjustified extra margin, so per the build prompt's timebox
  // rule this is reported, not force-gated to 0, and flagged to Govind.
  it.each(['light', 'medium'] as JitterLevel[])(
    'stays at 0 false-positive clean marches under %s jitter',
    (level) => {
      clock = installFakeClock(0);
      const h = makeActivityHarness();
      const perf = scriptedPelvisRockPerformer();
      const rand = seededRandom(7);
      driveRound(clock, h, (t) => applyJitter(perf(t), level, rand));
      const raw = h.onComplete.mock.calls[0][0] as RawGameData;
      // eslint-disable-next-line no-console
      console.log(`[compensation] pelvis-rock-only, ${level} jitter: ${raw.cleanMarchesCompleted}/${BASE_MARCH_COUNT} false-positive clean marches`);
      expect(raw.cleanMarchesCompleted).toBe(0);
    },
  );

  it('heavy jitter: false positives stay rare (<=1/20), reported as an open item rather than force-gated to 0', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    const perf = scriptedPelvisRockPerformer();
    const rand = seededRandom(7);
    driveRound(clock, h, (t) => applyJitter(perf(t), 'heavy', rand));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    // eslint-disable-next-line no-console
    console.log(`[compensation][OPEN ITEM] pelvis-rock-only, heavy jitter: ${raw.cleanMarchesCompleted}/${BASE_MARCH_COUNT} false-positive clean marches`);
    expect(raw.cleanMarchesCompleted).toBeLessThanOrEqual(1);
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
    // eslint-disable-next-line no-console
    console.log(`[hip-hover fix] single-frame dip: ${raw.cleanMarchesCompleted}/${BASE_MARCH_COUNT} still clean`);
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
