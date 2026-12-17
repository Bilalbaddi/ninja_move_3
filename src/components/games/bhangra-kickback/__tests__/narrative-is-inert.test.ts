/**
 * narrative-is-inert.test.ts — the acts/finale narrative layer this prompt
 * adds (act/hold/rush cards, the voice budget, and the scene renderer's
 * presentation-only `freezeGoal()` on gameEnd) cannot move a single point.
 * Runs the SAME fixture frame log through the real activity engine twice —
 * once bare, once with a bus wired exactly the way game-layer.tsx wires it —
 * and asserts byte-identical `RawGameData`, entry for entry.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('@/games/bhangra-kickback/audio', () => ({
  sfxMarkAppear: vi.fn(), sfxKickScored: vi.fn(), sfxKickIncomplete: vi.fn(),
  sfxBeatCollected: vi.fn(), sfxBaisakhiBeatStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
  sfxActChange: vi.fn(), setMuted: vi.fn(), isMuted: vi.fn(() => false), preloadAudioAssets: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { GameEventBus } from '@/lib/fun/event-bus';
import { ActBannerTracker } from '@/lib/fun/act-banner';
import { StreakMeter } from '@/lib/fun/streak-meter';
import { SceneRenderer } from '@/lib/fun/scene/renderer';
import { fixtureScene, installFakePath2D, makeFakeCtx } from '@/lib/fun/scene/test-utils';
import {
  createVoiceGateState, canSpeakAmbient, canRepeat, noteAmbientSpoken, noteLineSpoken,
} from '@/lib/fun/narrative/voice-budget';
import { BHANGRA_ACTS, BHANGRA_VOICE_BUDGET } from '@/config/games/bhangra-kickback.narrative';
import type { ActId } from '@/lib/fun/narrative/acts';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame,
} from '@/games/bhangra-kickback/test-helpers';
import { GAME } from '@/games/bhangra-kickback/activity';
import type { RawGameData } from '@/games/bhangra-kickback/types';

function wireNarrativeLayer(bus: GameEventBus): void {
  installFakePath2D();
  const acts = new ActBannerTracker({ actStartBoundariesMs: [0, 10000, 20000] });
  const renderer = new SceneRenderer(fixtureScene(), false);
  const { ctx } = makeFakeCtx();
  renderer.resize(ctx, 375, 812);
  const streakMeter = new StreakMeter({ windowSize: GAME.STREAK_WINDOW, maxCollections: GAME.MAX_BEATS });
  const voiceGate = createVoiceGateState();
  let lastCardActIndex = -1;
  let cardKey: string | null = null; // stands in for game-layer.tsx's React `card` state
  let firstBeatSpoken = false;

  bus.on('phaseChanged', (p) => {
    const next = acts.update(p.phaseIndex * 10000);
    const meta = BHANGRA_ACTS[(next.actIndex + 1) as ActId];
    if (next.actIndex !== lastCardActIndex && meta) {
      lastCardActIndex = next.actIndex;
      cardKey = `act-${meta.id}`;
      const elapsedNow = p.phaseIndex * 10000;
      const insideBaisakhi = elapsedNow >= GAME.BAISAKHI_BEAT_START_MS && elapsedNow < GAME.BAISAKHI_BEAT_END_MS;
      if (canSpeakAmbient(BHANGRA_VOICE_BUDGET, voiceGate, elapsedNow / 1000, insideBaisakhi)
        && canRepeat(BHANGRA_VOICE_BUDGET, voiceGate, cardKey, elapsedNow / 1000)) {
        noteAmbientSpoken(voiceGate, elapsedNow / 1000);
        noteLineSpoken(voiceGate, cardKey, elapsedNow / 1000);
      }
    }
  });
  bus.on('repScored', () => { streakMeter.onClean(); /* the scene's own row goal only, presentation */ });
  bus.on('repMissed', () => { streakMeter.onMiss(); /* miss caption only, presentation */ });
  streakMeter.onEvent((e) => {
    if (e.type === 'filled' && !firstBeatSpoken) firstBeatSpoken = true;
  });
  bus.on('sideCalled', () => { /* body map only, presentation */ });
  bus.on('specialStart', () => { cardKey = 'baisakhi-rush'; });
  bus.on('specialEnd', () => { cardKey = null; });
  bus.on('swayWarning', () => { /* tier-1 message only, presentation — registered unconditionally in game-layer.tsx */ });
  bus.on('gameEnd', () => {
    // The one point in the run where the row you reached is allowed to stop
    // moving — exactly what game-layer.tsx's gameEnd handler calls.
    renderer.freezeGoal();
  });
  void cardKey;
}

describe('narrative-is-inert — acts/finale layer cannot move a score', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('a perfect run: byte-identical RawGameData with and without the narrative layer', () => {
    clock = installFakeClock(0);
    const off = makeActivityHarness();
    driveRound(clock, off, (t) => cleanPerformerFrame(t));
    const rawOff = off.onComplete.mock.calls[0][0] as RawGameData;
    clock.restore();

    clock = installFakeClock(0);
    const bus = new GameEventBus();
    wireNarrativeLayer(bus);
    const on = makeActivityHarness(bus);
    driveRound(clock, on, (t) => cleanPerformerFrame(t));
    const rawOn = on.onComplete.mock.calls[0][0] as RawGameData;

    expect(rawOn).toEqual(rawOff);
    expect(rawOn.repLog).toEqual(rawOff.repLog);
    expect(rawOn.baseScore + rawOn.bonusScore).toBe(rawOff.baseScore + rawOff.bonusScore);
  });

  it('a listener that throws inside the narrative layer never breaks the round or changes a score', () => {
    clock = installFakeClock(0);
    const off = makeActivityHarness();
    driveRound(clock, off, (t) => cleanPerformerFrame(t));
    const rawOff = off.onComplete.mock.calls[0][0] as RawGameData;
    clock.restore();

    clock = installFakeClock(0);
    const bus = new GameEventBus({ onListenerError: () => {} });
    bus.on('phaseChanged', () => { throw new Error('narrative layer blew up'); });
    bus.on('specialStart', () => { throw new Error('narrative layer blew up'); });
    bus.on('swayWarning', () => { throw new Error('narrative layer blew up'); });
    const on = makeActivityHarness(bus);
    expect(() => driveRound(clock, on, (t) => cleanPerformerFrame(t))).not.toThrow();
    const rawOn = on.onComplete.mock.calls[0][0] as RawGameData;
    expect(rawOn).toEqual(rawOff);
  });
});
