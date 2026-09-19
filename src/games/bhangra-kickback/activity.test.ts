/**
 * activity.test.ts — The Bhangra Kickback rep state machine and detection
 * (Section 8.3), plus the Phase 0 torso-lean compensation-gap finding (Q6)
 * and the lifecycle checks from Section 8.6 that don't need new features.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxKickScored: vi.fn(), sfxKickIncomplete: vi.fn(),
  sfxBeatCollected: vi.fn(), sfxBaisakhiBeatStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter, type JitterLevel, seededRandom } from '@/lib/testing/noise';
import { standingPose } from '@/lib/testing/pose-landmarks';
import { getPausableActivity } from '@/lib/game/pause-contract';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, halfRangePose,
  sidewaysLiftPose, scriptedSlowKickerPerformer, scriptedTorsoLeanPerformer,
  scriptedOppositeLegPerformer, legForIndex,
  mirroredBaseSchedule, mirroredBaisakhiSchedule, restPose, fixtureCalibrationData,
  BASE_KICK_COUNT, BAISAKHI_KICK_COUNT, BAISAKHI_BEAT_START_MS, TEST_THIGH_LEN, CLEAN_KICK_PERIOD_MS,
} from './test-helpers';
import { GAME } from './activity';
import type { RawGameData } from './types';

/** Extends immediately and stays extended forever (both legs) — used to
 *  prove a held kick cannot score without ever lowering. */
function cleanExtendedForever() {
  const back = 0.35 * 0.15 * 1.6;
  return standingPose({ hipX: 0.5, hipY: 0.55, thighLen: 0.15, leftKneeBack: back, rightKneeBack: back });
}

describe('bhangra-kickback rep state machine (Section 8.3)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('every scheduled rep resolves exactly once — never more, never fewer (no double-count, no skip)', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanKicksCompleted + raw.kicksIncomplete).toBe(BASE_KICK_COUNT);
  });

  it('a kick held extended and never lowered cannot score — it faults via the LOWER timeout, at most once per rep', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    // Extends immediately at round start and never comes back down, for the
    // whole base round — every rep's KICK resolves instantly, then every
    // rep's LOWER phase times out.
    driveRound(clock, h, (t) => (t < BAISAKHI_BEAT_START_MS ? cleanExtendedForever() : restPose()));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanKicksCompleted).toBe(0);
    expect(raw.kicksIncomplete).toBe(BASE_KICK_COUNT);
  });

  it('a lowered-then-raised-then-lowered kick inside one window scores once, not more', () => {
    // The default clean performer already oscillates far faster than any
    // rep's window (see S6) — restated here as a state-machine invariant.
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t, CLEAN_KICK_PERIOD_MS));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanKicksCompleted).toBeLessThanOrEqual(BASE_KICK_COUNT);
    expect(raw.cleanKicksCompleted).toBe(BASE_KICK_COUNT); // every rep scores exactly once
  });

  it('motion before a cue has no effect — a rep that "started" before its window is not credited early or twice', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    const schedule = mirroredBaseSchedule();
    const firstCueAt = schedule[0].timeMs;
    driveRound(clock, h, (t) => {
      // Extend+lower BEFORE the first cue exists — there is no ActiveKick
      // yet for this to attach to.
      if (t < firstCueAt) return cleanPerformerFrame(t, 60);
      if (t < BAISAKHI_BEAT_START_MS) return cleanPerformerFrame(t - firstCueAt, CLEAN_KICK_PERIOD_MS);
      return restPose();
    });
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    // Identical to the plain clean-performer result — the pre-cue motion
    // changed nothing.
    expect(raw.cleanKicksCompleted).toBe(BASE_KICK_COUNT);
    expect(raw.kicksIncomplete).toBe(0);
  });

  it('a half-range kickback (never reaches EXTENSION_TARGET_K) faults every base rep', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (t < BAISAKHI_BEAT_START_MS ? halfRangePose() : restPose()));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanKicksCompleted).toBe(0);
    expect(raw.kicksIncomplete).toBe(BASE_KICK_COUNT);
  });

  it('a sideways leg lift (knee rises in y, no x offset from the hip) is never counted as a kickback', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (t < BAISAKHI_BEAT_START_MS ? sidewaysLiftPose(Math.abs(Math.sin(t / 90))) : restPose()));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanKicksCompleted).toBe(0);
    expect(raw.kicksIncomplete).toBe(BASE_KICK_COUNT);
  });

  it('a slow kicker who just barely makes each rep\'s real window still scores cleanly', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedSlowKickerPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    // "Just barely" by design (90% of the kick window, 80% of the lower
    // window) — expect most or all reps to still land clean.
    // Was 9/10: the last base rep is still lowering at the 0:20 Baisakhi trigger and
    // used to be force-faulted while its own lower window was still open. It now
    // finishes on its own window (see _retire), so all 10 are credited.
    expect(raw.cleanKicksCompleted).toBe(BASE_KICK_COUNT);
  });

  // Addition 3: sweep realistic kick-and-lower total durations (half up,
  // half down) across the 0.8-1.0s range Section 8.3 asks about, against
  // the REAL per-rep Baisakhi window (imported schedule, not guessed).
  it.each([800, 900, 1000])('Baisakhi Beat sweep: a realistic %dms kick-and-lower performer is reported', (totalMs) => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    const schedule = mirroredBaisakhiSchedule();
    const half = totalMs / 2;
    driveRound(clock, h, (t) => {
      if (t < BAISAKHI_BEAT_START_MS) return restPose();
      let idx = -1;
      for (let i = schedule.length - 1; i >= 0; i--) if (t >= schedule[i].timeMs) { idx = i; break; }
      if (idx === -1) return restPose();
      const rel = t - schedule[idx].timeMs;
      const target = 0.35 * 0.15 * 1.3;
      let back: number;
      if (rel < half) back = target * (rel / half);
      else if (rel < totalMs) back = target * (1 - (rel - half) / half);
      else back = 0;
      return standingPose({ hipX: 0.5, hipY: 0.55, thighLen: 0.15, leftKneeBack: back, rightKneeBack: back });
    });
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    // G12: asserted, not just logged. Measured 5/5 credited at 800, 900 and
    // 1000ms — every realistic kick-and-lower duration fits the Baisakhi
    // window (BAISAKHI_KICK_WINDOW_FIRST + BAISAKHI_LOWER_WINDOW_MS).
    expect(raw.baisakhiBeatKicksCompleted).toBe(BAISAKHI_KICK_COUNT);
  });
});

describe('bhangra-kickback compensation gate (B1): torso/hip-forward lean must score 0', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  // BEFORE the B1 fix (extension read only hip.x - knee.x, so a planted knee
  // with the hip pushed forward looked exactly like a kickback), lean-only
  // clean kicks (of 10, seed 7): none 10 | light 10 | medium 10 | heavy 10.
  // AFTER (a frame where the hip midpoint has travelled forward of the
  // calibrated rest hip by more than GAME.LEAN_ALLOWANCE_K thigh-lengths MORE
  // than the standing knee has cannot count as "reached", and holds the gate
  // shut GAME.LEAN_HOLD_MS): 0 | 0 | 0 | 0, asserted below. Genuine traces
  // (perfect, slow, Baisakhi special moment, small tilt) verified identical to
  // the pre-fix engine at none/light/medium (repLog identical at none); at
  // heavy jitter (sigma 17% of the thigh) a few genuine reps are lost to
  // noise-flagged lean frames — see robustness.test.ts.
  it.each(['none', 'light', 'medium', 'heavy'] as const)('hip-forward lean with a planted knee scores 0 clean kicks (%s noise)', (level) => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    const perf = scriptedTorsoLeanPerformer();
    const rand = seededRandom(7);
    driveRound(clock, h, (t) => (level === 'none' ? perf(t) : applyJitter(perf(t), level as JitterLevel, rand)));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanKicksCompleted).toBe(0);
    expect(raw.baisakhiBeatKicksCompleted).toBe(0);
  });

  it('a genuine kick with a natural small forward torso tilt (within the allowance) loses no reps', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    const tilt = GAME.LEAN_ALLOWANCE_K * 0.6 * TEST_THIGH_LEN;
    driveRound(clock, h, (t) => {
      const base = cleanPerformerFrame(t);
      return base.map((l) => ({ ...l, x: l.x + tilt }));
    });
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanKicksCompleted).toBe(BASE_KICK_COUNT);
    expect(raw.baisakhiBeatKicksCompleted).toBe(BAISAKHI_KICK_COUNT);
  });
});

describe('bhangra-kickback wrong-side credit (addition 1, using the new per-rep log)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('a left kick is never credited to a right cue, and vice versa — 0 clean kicks moving only the uncalled leg', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, scriptedOppositeLegPerformer());
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.cleanKicksCompleted).toBe(0);
    expect(raw.kicksIncomplete).toBe(BASE_KICK_COUNT);

    // Cross-check via the per-rep log: every base rep's logged `leg` must
    // match the real engine's own alternation, and every one must be a
    // fault — a clean entry here would be a genuine wrong-side credit.
    const baseEntries = raw.repLog.filter((e) => e.mode === 'base');
    expect(baseEntries).toHaveLength(BASE_KICK_COUNT);
    for (const entry of baseEntries) {
      expect(entry.leg).toBe(legForIndex(entry.idx));
      expect(entry.result).toBe('fault');
    }
  });

  it('the per-rep log records a plausible peak extension and fault reason for a half-range performer', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => (t < BAISAKHI_BEAT_START_MS ? halfRangePose() : restPose()));
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    const baseEntries = raw.repLog.filter((e) => e.mode === 'base');
    expect(baseEntries).toHaveLength(BASE_KICK_COUNT);
    for (const entry of baseEntries) {
      expect(entry.result).toBe('fault');
      expect(entry.faultReason).toBe('kick-timeout');
      expect(entry.peakExtension).toBeGreaterThan(0);
      expect(entry.peakExtension).toBeLessThan(0.35); // never reached EXTENSION_TARGET_K
      expect(entry.reachedAtMs).toBeUndefined();
    }
  });
});

describe('bhangra-kickback lifecycle (Section 8.6 — no new features needed)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('pause() freezes scoring and the round clock; resume() continues from exactly where it froze', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    h.engine.startGame(fixtureCalibrationData());
    // Run up to just before the first cue resolves anything.
    for (let t = 0; t <= 400; t += 20) { clock.advance(20); h.feed(cleanPerformerFrame(t)); }
    h.engine.pause();
    expect(h.engine.isPaused()).toBe(true);
    const hudCallsBeforePause = h.onHUDUpdate.mock.calls.length;
    // Advance real/fake time a lot while paused, feeding frames — nothing
    // should change (the clock is frozen and _onFrame returns before the
    // HUD update site).
    for (let t = 0; t < 5000; t += 20) { clock.advance(20); h.feed(cleanPerformerFrame(t)); }
    expect(h.onComplete).not.toHaveBeenCalled();
    expect(h.onHUDUpdate.mock.calls.length).toBe(hudCallsBeforePause);
    h.engine.resume();
    expect(h.engine.isPaused()).toBe(false);
    // Finish the round from here — it must still take ~30s of UNPAUSED
    // time, not be short-changed by the paused interval.
    for (let t = 0; t < 31000; t += 20) {
      if (h.onComplete.mock.calls.length > 0) break;
      clock.advance(20);
      h.feed(cleanPerformerFrame(t));
    }
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    const raw = h.onComplete.mock.calls[0][0] as RawGameData;
    expect(raw.baseScore).toBe(120); // paused time didn't eat into the round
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
        h.feed(restPose());
        h.engine.stop();
      }
    }).not.toThrow();
    expect(getPausableActivity()).toBeNull();
  });
});
