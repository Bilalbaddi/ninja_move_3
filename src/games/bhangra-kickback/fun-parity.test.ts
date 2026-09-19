/**
 * fun-parity.test.ts — Section 8.4: fun ON vs `?fun=0` must be byte-
 * identical, on every behaviour profile, including the per-rep log.
 *
 * "Fun ON" here means the REAL Phase 2 fun-layer modules (StreakMeter,
 * ActBannerTracker, ParticlePool, AudioManager, trophy-shelf), wired to a
 * live GameEventBus exactly the way Bhangra's own game-layer.tsx wires
 * them in Phase 3 — not stub listeners. If one-way data flow ever broke (a
 * listener mutating engine state), this is where it would show up.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxKickScored: vi.fn(), sfxKickIncomplete: vi.fn(),
  sfxBeatCollected: vi.fn(), sfxBaisakhiBeatStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter, createDropoutSchedule, seededRandom } from '@/lib/testing/noise';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import { GameEventBus } from '@/lib/fun/event-bus';
import { StreakMeter } from '@/lib/fun/streak-meter';
import { ActBannerTracker } from '@/lib/fun/act-banner';
import { ParticlePool } from '@/lib/fun/particles';
import { AudioManager, type AudioPlayerHandle } from '@/lib/fun/audio-manager';
import { recordRun } from '@/lib/fun/trophy-shelf';
import { OrbController, wireOrbs } from '@/lib/joint-focus/orbs';
import { createBhangraOrbRules, bhangraOrbScale } from '@/config/games/bhangra-kickback.orbs';
import {
  driveRound, cleanPerformerFrame, scriptedSlowKickerPerformer, scriptedRealisticSpecialMomentPerformer,
  scriptedSmallCompensationPerformer, halfRangePose, sidewaysLiftPose,
  staticPose, scriptedTorsoLeanPerformer, scriptedOppositeLegPerformer, makeActivityHarness,
  BAISAKHI_BEAT_START_MS, fixtureCalibrationData,
} from './test-helpers';
import type { RawGameData } from './types';

function stopsAt15s(t: number) {
  return t < 15000 ? cleanPerformerFrame(t) : staticPose();
}

const PROFILES: { name: string; poseAt: (t: number) => RawLandmark[] | null }[] = [
  { name: 'perfect', poseAt: (t) => cleanPerformerFrame(t) },
  { name: 'half-range', poseAt: (t) => (t < BAISAKHI_BEAT_START_MS ? halfRangePose() : staticPose()) },
  { name: 'sideways-lift', poseAt: (t) => (t < BAISAKHI_BEAT_START_MS ? sidewaysLiftPose(Math.abs(Math.sin(t / 90))) : staticPose()) },
  { name: 'torso-lean', poseAt: scriptedTorsoLeanPerformer() },
  { name: 'does-nothing', poseAt: () => staticPose() },
  { name: 'stops-at-15s', poseAt: stopsAt15s },
  { name: 'opposite-leg-every-time', poseAt: scriptedOppositeLegPerformer() },
  { name: 'slow-kicker', poseAt: scriptedSlowKickerPerformer() },
  { name: 'realistic-special-moment', poseAt: scriptedRealisticSpecialMomentPerformer(800) },
  { name: 'natural-small-compensation', poseAt: scriptedSmallCompensationPerformer() },
];

// Noisy sources need a fresh seeded generator per run so fun ON and OFF see
// exactly the same frames — built through factories, called per run below.
const NOISY_PROFILES: { name: string; make: () => (t: number) => RawLandmark[] | null }[] = [
  { name: 'perfect + heavy jitter', make: () => { const rand = seededRandom(5); return (t) => applyJitter(cleanPerformerFrame(t), 'heavy', rand); } },
  { name: 'perfect + 800ms dropout', make: () => { const gate = createDropoutSchedule([{ startMs: 5000, durationMs: 800 }]); return (t) => gate(t, cleanPerformerFrame(t)); } },
];

/** Wires the REAL fun-layer modules to `bus` — a faithful stand-in for what
 *  Bhangra's game-layer.tsx does in Phase 3's "fun ON" wiring. */
function wireRealFunLayer(bus: GameEventBus): void {
  const streak = new StreakMeter({ windowSize: 5, maxCollections: 4 });
  const acts = new ActBannerTracker({ actStartBoundariesMs: [0, 10000, 20000] });
  const particles = new ParticlePool(64);
  const fakePlayer: AudioPlayerHandle = {
    preload: () => Promise.resolve(), play: () => Promise.resolve(), stop: () => {},
  };
  const audio = new AudioManager({
    assets: {
      scored: { kind: 'sfx', synthFallback: () => {} },
      missed: { kind: 'sfx', synthFallback: () => {} },
      collect: { kind: 'sfx', synthFallback: () => {} },
      cueVoice: { kind: 'voice', synthFallback: () => {} },
    },
    createPlayer: () => fakePlayer,
  });

  // The green-orb / red-band layer, wired through the same wireOrbs the game layer uses.
  const orbCal = fixtureCalibrationData();
  wireOrbs(bus, new OrbController({ rules: createBhangraOrbRules(orbCal), scale: bhangraOrbScale(orbCal) }));

  bus.on('cue', () => { acts.update(0); }); // exercised; result never fed back anywhere
  bus.on('repScored', () => {
    streak.onClean();
    particles.spawn({ x: 0.5, y: 0.5, vx: 10, vy: -10, lifeMs: 500, kind: 'burst' });
    audio.play('scored');
  });
  bus.on('repMissed', () => { streak.onMiss(); audio.play('missed'); });
  bus.on('collectibleEarned', () => { audio.play('collect'); });
  bus.on('phaseChanged', (p) => { acts.update(p.phaseIndex * 10000); });
  bus.on('specialStart', () => { audio.play('cueVoice'); });
  bus.on('gameEnd', () => { recordRun('bhangra-kickback-parity-test', { score: 0, pinsEarnedThisRun: 0 }); });
}

describe('fun ON vs ?fun=0 parity (Section 8.4)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  for (const profile of PROFILES) {
    it(`${profile.name}: fun ON (real fun-layer listeners) produces byte-identical RawGameData to fun OFF`, () => {
      clock = installFakeClock(0);
      const off = makeActivityHarness(); // "off" = no bus at all
      driveRound(clock, off, profile.poseAt);
      const rawOff = off.onComplete.mock.calls[0][0] as RawGameData;
      clock.restore();

      clock = installFakeClock(0);
      const bus = new GameEventBus();
      wireRealFunLayer(bus);
      const on = makeActivityHarness(bus);
      driveRound(clock, on, profile.poseAt);
      const rawOn = on.onComplete.mock.calls[0][0] as RawGameData;

      expect(rawOn).toEqual(rawOff);
    });
  }

  for (const noisy of NOISY_PROFILES) {
    it(`${noisy.name}: fun ON produces byte-identical RawGameData to fun OFF`, () => {
      clock = installFakeClock(0);
      const off = makeActivityHarness();
      driveRound(clock, off, noisy.make());
      const rawOff = off.onComplete.mock.calls[0][0] as RawGameData;
      clock.restore();

      clock = installFakeClock(0);
      const bus = new GameEventBus();
      wireRealFunLayer(bus);
      const on = makeActivityHarness(bus);
      driveRound(clock, on, noisy.make());
      expect(on.onComplete.mock.calls[0][0]).toEqual(rawOff);
    });
  }
});
