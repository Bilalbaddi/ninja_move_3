/**
 * narrative-is-inert.test.ts — the acts/finale narrative layer this prompt
 * adds (act cards, the voice budget, the goal-freeze presentation call)
 * cannot move a single point. Runs the SAME fixture frame log through the
 * real activity engine twice — once bare, once with a bus wired exactly the
 * way game-layer.tsx wires it (act-card state changes, budgeted speak
 * calls, and the scene renderer's presentation-only `freezeGoal()`) — and
 * asserts byte-identical `RawGameData`, entry for entry.
 *
 * The old "fire bar" DOM chip this prompt removed never existed in the
 * scoring path either (see stake-resolution.test.ts's source check); there
 * is nothing left to attach here for it.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('@/games/nagada-duel/audio', () => ({
  sfxLowCue: vi.fn(), sfxHighCue: vi.fn(), sfxDecoyCue: vi.fn(), sfxCorrectAnswer: vi.fn(),
  sfxWrongAnswer: vi.fn(), sfxEmberCollected: vi.fn(), sfxStormStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { GameEventBus } from '@/lib/fun/event-bus';
import { ActBannerTracker } from '@/lib/fun/act-banner';
import { SceneRenderer } from '@/lib/fun/scene/renderer';
import { fixtureScene, installFakePath2D, makeFakeCtx } from '@/lib/fun/scene/test-utils';
import {
  createVoiceGateState, canSpeakAmbient, canRepeat, noteAmbientSpoken, noteLineSpoken,
} from '@/lib/fun/narrative/voice-budget';
import { NAGADA_ACTS, NAGADA_FINALE_CARDS, NAGADA_VOICE_BUDGET } from '@/config/games/nagada-duel.narrative';
import type { ActId } from '@/lib/fun/narrative/acts';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, STORM_START_MS, STORM_END_MS,
} from '@/games/nagada-duel/test-helpers';
import type { RawGameData } from '@/games/nagada-duel/types';

function wireNarrativeLayer(bus: GameEventBus): void {
  installFakePath2D();
  const acts = new ActBannerTracker({ actStartBoundariesMs: [0, 10000, 20000] });
  const renderer = new SceneRenderer(fixtureScene(), false);
  const { ctx } = makeFakeCtx();
  renderer.resize(ctx, 375, 812);
  const voiceGate = createVoiceGateState();
  let lastCardActIndex = -1;
  let cardKey: string | null = null; // stands in for game-layer.tsx's React `card` state

  bus.on('phaseChanged', (p) => {
    const next = acts.update(p.phaseIndex * 10000);
    const meta = NAGADA_ACTS[(next.actIndex + 1) as ActId];
    if (next.actIndex !== lastCardActIndex && meta) {
      lastCardActIndex = next.actIndex;
      cardKey = `act-${meta.id}`;
      const elapsedNow = p.phaseIndex * 10000;
      const insideStorm = elapsedNow >= STORM_START_MS && elapsedNow < STORM_END_MS;
      if (canSpeakAmbient(NAGADA_VOICE_BUDGET, voiceGate, elapsedNow / 1000, insideStorm)
        && canRepeat(NAGADA_VOICE_BUDGET, voiceGate, cardKey, elapsedNow / 1000)) {
        noteAmbientSpoken(voiceGate, elapsedNow / 1000);
        noteLineSpoken(voiceGate, cardKey, elapsedNow / 1000);
      }
    }
  });
  bus.on('repScored', () => { /* reaction-label caption only, presentation */ });
  bus.on('repMissed', () => { /* miss line only, presentation */ });
  bus.on('streakChanged', () => {});
  bus.on('collectibleEarned', () => {});
  bus.on('specialStart', () => {
    cardKey = 'storm-rush';
    void NAGADA_FINALE_CARDS.rush;
  });
  bus.on('specialEnd', () => { cardKey = null; });
  bus.on('gameEnd', () => {
    // The one point in the run where the fire is allowed to stop moving —
    // exactly what game-layer.tsx's funRenderLoop calls near the end of play.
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
    const on = makeActivityHarness(bus);
    expect(() => driveRound(clock, on, (t) => cleanPerformerFrame(t))).not.toThrow();
    const rawOn = on.onComplete.mock.calls[0][0] as RawGameData;
    expect(rawOn).toEqual(rawOff);
  });
});
