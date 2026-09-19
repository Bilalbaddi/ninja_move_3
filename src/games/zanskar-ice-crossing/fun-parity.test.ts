/**
 * fun-parity.test.ts — fun ON vs `?fun=0` must be byte-identical, on every
 * behaviour profile, including the per-rep log (mirrors bhangra-kickback's
 * fun-parity.test.ts pattern). "Fun ON" wires the REAL Phase 2 fun-layer
 * modules to a live GameEventBus exactly as this game's own game-layer.tsx
 * does in Phase 3 — not stub listeners.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxMarchScored: vi.fn(), sfxHipSagFault: vi.fn(),
  sfxCrystalCollected: vi.fn(), sfxFrozenCrossingStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import { GameEventBus } from '@/lib/fun/event-bus';
import { StreakMeter } from '@/lib/fun/streak-meter';
import { ActBannerTracker } from '@/lib/fun/act-banner';
import { ParticlePool } from '@/lib/fun/particles';
import { AudioManager, type AudioPlayerHandle } from '@/lib/fun/audio-manager';
import { recordRun } from '@/lib/fun/trophy-shelf';
import { OrbController, wireOrbs } from '@/lib/joint-focus/orbs';
import { createZanskarOrbRules, zanskarOrbScale } from '@/config/games/zanskar-ice-crossing.orbs';
import { applyJitter, seededRandom } from '@/lib/testing/noise';
import {
  scriptedSlowMarcherPerformer, naturalTiltPerformer, realisticFrozenCrossingPerformer, slowWholeRoundPerformer,
  driveRound, cleanPerformerFrame, halfLiftPose, footSlidePose,
  staticBridgePose, scriptedPelvisRockPerformer, scriptedOppositeSidePerformer, makeActivityHarness,
  FROZEN_START_MS, fixtureCalibrationData,
} from './test-helpers';
import type { RawGameData } from './types';

function stopsAt15s(t: number) {
  return t < 15000 ? cleanPerformerFrame(t) : staticBridgePose();
}

const PROFILES: { name: string; poseAt: (t: number) => RawLandmark[] | null }[] = [
  { name: 'perfect', poseAt: (t) => cleanPerformerFrame(t) },
  { name: 'half-lift', poseAt: (t) => (t < FROZEN_START_MS ? halfLiftPose('left') : staticBridgePose()) },
  { name: 'foot-slide', poseAt: (t) => (t < FROZEN_START_MS ? footSlidePose(Math.abs(Math.sin(t / 90))) : staticBridgePose()) },
  { name: 'pelvis-rock', poseAt: scriptedPelvisRockPerformer() },
  { name: 'does-nothing', poseAt: () => staticBridgePose() },
  { name: 'stops-at-15s', poseAt: stopsAt15s },
  { name: 'opposite-side-every-time', poseAt: scriptedOppositeSidePerformer() },
  // G10 — the genuine profiles the parity suite used to lack.
  { name: 'slow-marcher', poseAt: scriptedSlowMarcherPerformer() },
  { name: 'slow-whole-round', poseAt: slowWholeRoundPerformer() },
  { name: 'natural-tilt', poseAt: naturalTiltPerformer() },
  { name: 'realistic-frozen-crossing', poseAt: realisticFrozenCrossingPerformer() },
  // Deterministic per-frame jitter (seeded from the frame time, so the OFF and
  // ON runs see byte-identical input).
  { name: 'perfect + light jitter', poseAt: (t) => applyJitter(cleanPerformerFrame(t), 'light', seededRandom(Math.floor(t) + 1)) },
  { name: 'perfect + heavy jitter', poseAt: (t) => applyJitter(cleanPerformerFrame(t), 'heavy', seededRandom(Math.floor(t) + 1)) },
  { name: 'pelvis-rock + heavy jitter', poseAt: (() => { const p = scriptedPelvisRockPerformer(); return (t: number) => applyJitter(p(t), 'heavy', seededRandom(Math.floor(t) + 1)); })() },
];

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

  // The green-orb / hip-line layer, wired through the same wireOrbs the game layer uses.
  const orbCal = fixtureCalibrationData();
  wireOrbs(bus, new OrbController({ rules: createZanskarOrbRules(orbCal), scale: zanskarOrbScale(orbCal) }));

  bus.on('cue', () => { acts.update(0); });
  bus.on('repScored', () => {
    streak.onClean();
    particles.spawn({ x: 0.5, y: 0.5, vx: 10, vy: -10, lifeMs: 500, kind: 'burst' });
    audio.play('scored');
  });
  bus.on('repMissed', () => { streak.onMiss(); audio.play('missed'); });
  bus.on('collectibleEarned', () => { audio.play('collect'); });
  bus.on('phaseChanged', (p) => { acts.update(p.phaseIndex * 10000); });
  bus.on('specialStart', () => { audio.play('cueVoice'); });
  bus.on('gameEnd', () => { recordRun('zanskar-ice-crossing-parity-test', { score: 0, pinsEarnedThisRun: 0 }); });
}

describe('fun ON vs ?fun=0 parity', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  for (const profile of PROFILES) {
    it(`${profile.name}: fun ON (real fun-layer listeners) produces byte-identical RawGameData to fun OFF`, () => {
      clock = installFakeClock(0);
      const off = makeActivityHarness();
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
});
