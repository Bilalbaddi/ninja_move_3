/**
 * fun-parity.test.ts — fun ON vs `?fun=0` must be byte-identical, on every
 * behaviour profile, INCLUDING the per-rep log (mirrors bhangra-kickback's
 * and zanskar-ice-crossing's pattern). "Fun ON" wires the REAL fun-layer
 * modules to a live GameEventBus exactly as this game's own game-layer.tsx
 * does — not stub listeners.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkerAppear: vi.fn(), sfxTuckScored: vi.fn(), sfxMomentumFault: vi.fn(),
  sfxRaidPointCollected: vi.fn(), sfxFinalRaidStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import { GameEventBus } from '@/lib/fun/event-bus';
import { StreakMeter } from '@/lib/fun/streak-meter';
import { ActBannerTracker } from '@/lib/fun/act-banner';
import { ParticlePool } from '@/lib/fun/particles';
import { AudioManager, type AudioPlayerHandle } from '@/lib/fun/audio-manager';
import { SpotlightRenderer } from '@/lib/joint-focus/spotlight';
import { recordRun } from '@/lib/fun/trophy-shelf';
import { OrbController, wireOrbs } from '@/lib/joint-focus/orbs';
import { createKabaddiOrbRules, kabaddiOrbScale } from '@/config/games/kabaddi-raiders-haryana.orbs';
import {
  makeActivityHarness, driveRound, fixtureCalibrationData, cleanPerformerFrame, staticSupinePose,
  scriptedHalfRangePerformer, scriptedSlowPerformer, scriptedCrunchOnlyPerformer,
  scriptedHipCurlOnlyPerformer, scriptedTuckWithNaturalHeadLiftPerformer, scriptedFinalRaidSlowPerformer, kneesHeldUpBouncingFrame, momentumSwingFrame,
  armsHuggingKneesFrame,
  STREAK_WINDOW, MAX_RAID_POINTS,
} from './test-helpers';
import type { RawGameData } from './types';

function stopsAt15s(t: number): RawLandmark[] {
  return t < 15000 ? cleanPerformerFrame(t) : staticSupinePose();
}

const PROFILES: { name: string; poseAt: (t: number) => RawLandmark[] | null }[] = [
  { name: 'perfect', poseAt: (t) => cleanPerformerFrame(t) },
  { name: 'half-range', poseAt: scriptedHalfRangePerformer() },
  { name: 'slow tucks', poseAt: scriptedSlowPerformer() },
  { name: 'tuck + natural head lift', poseAt: scriptedTuckWithNaturalHeadLiftPerformer() },
  { name: 'final raid slow', poseAt: scriptedFinalRaidSlowPerformer() },
  { name: 'crunch only', poseAt: scriptedCrunchOnlyPerformer() },
  { name: 'hip curl only', poseAt: scriptedHipCurlOnlyPerformer() },
  { name: 'knees held up, bouncing', poseAt: kneesHeldUpBouncingFrame },
  { name: 'swinging with momentum', poseAt: momentumSwingFrame },
  { name: 'arms hugging knees', poseAt: () => armsHuggingKneesFrame() },
  { name: 'does nothing', poseAt: () => staticSupinePose() },
  { name: 'stops at 15s', poseAt: stopsAt15s },
];

function wireRealFunLayer(bus: GameEventBus): void {
  const streak = new StreakMeter({ windowSize: STREAK_WINDOW, maxCollections: MAX_RAID_POINTS });
  const acts = new ActBannerTracker({ actStartBoundariesMs: [0, 10000, 20000] });
  const particles = new ParticlePool(64);
  const spotlight = new SpotlightRenderer();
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

  // The green-orb / return-orb / red-zone layer, wired through the same wireOrbs the game layer uses.
  const orbCal = fixtureCalibrationData();
  wireOrbs(bus, new OrbController({ rules: createKabaddiOrbRules(orbCal), scale: kabaddiOrbScale(orbCal) }));

  bus.on('cue', () => {
    acts.update(0);
    spotlight.update(performance.now(), ['hipPair', 'kneePair'], [
      { jointId: 'hipPair', x: 0.5, y: 0.6, visibility: 1 },
      { jointId: 'kneePair', x: 0.6, y: 0.5, visibility: 1 },
    ]);
  });
  bus.on('repScored', () => {
    streak.onClean();
    particles.spawn({ x: 0.5, y: 0.5, vx: 10, vy: -10, lifeMs: 500, kind: 'burst' });
    audio.play('scored');
  });
  bus.on('repMissed', () => { streak.onMiss(); audio.play('missed'); });
  bus.on('collectibleEarned', () => { audio.play('collect'); });
  bus.on('streakChanged', () => {});
  bus.on('phaseChanged', (p) => { acts.update(p.phaseIndex * 10000); });
  bus.on('poseQuality', () => {});
  bus.on('specialStart', () => { audio.play('cueVoice'); });
  bus.on('specialEnd', () => { audio.play('cueVoice'); });
  bus.on('gameEnd', () => { recordRun('kabaddi-raiders-haryana-parity-test', { score: 0, pinsEarnedThisRun: 0 }); });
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

      // Totals AND the per-rep log, entry for entry.
      expect(rawOn).toEqual(rawOff);
      expect(rawOn.repLog).toEqual(rawOff.repLog);
    });
  }

  it('a fun-layer listener that throws never breaks the round or changes a score', () => {
    clock = installFakeClock(0);
    const off = makeActivityHarness();
    driveRound(clock, off, (t) => cleanPerformerFrame(t));
    const rawOff = off.onComplete.mock.calls[0][0] as RawGameData;
    clock.restore();

    clock = installFakeClock(0);
    const bus = new GameEventBus({ onListenerError: () => {} });
    bus.on('repScored', () => { throw new Error('fun layer blew up'); });
    bus.on('cue', () => { throw new Error('fun layer blew up'); });
    const on = makeActivityHarness(bus);
    expect(() => driveRound(clock, on, (t) => cleanPerformerFrame(t))).not.toThrow();
    const rawOn = on.onComplete.mock.calls[0][0] as RawGameData;
    expect(rawOn).toEqual(rawOff);
  });
});
