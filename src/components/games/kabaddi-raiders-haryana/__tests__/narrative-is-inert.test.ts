/**
 * narrative-is-inert.test.ts — the acts/finale narrative layer this prompt
 * adds (act/hold/raid cards, the voice budget, and the scene renderer's
 * presentation-only `freezeGoal()` on gameEnd) cannot move a single point.
 * Runs the SAME fixture frame log through the real activity engine twice —
 * once bare, once with a bus wired exactly the way game-layer.tsx wires it —
 * and asserts byte-identical `RawGameData`, entry for entry.
 *
 * The removed `defendersSlipped` React counter never existed in the scoring
 * path either (see stake-resolution.test.ts's source check); there is
 * nothing left to attach here for it.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('@/games/kabaddi-raiders-haryana/audio', () => ({
  sfxMarkerAppear: vi.fn(), sfxTuckScored: vi.fn(), sfxMomentumFault: vi.fn(),
  sfxRaidPointCollected: vi.fn(), sfxFinalRaidStart: vi.fn(), playCompleteChime: vi.fn(),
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
import { KABADDI_ACTS, KABADDI_FINALE_CARDS, KABADDI_VOICE_BUDGET } from '@/config/games/kabaddi-raiders-haryana.narrative';
import type { ActId } from '@/lib/fun/narrative/acts';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, FINAL_RAID_START_MS, FINAL_RAID_END_MS,
} from '@/games/kabaddi-raiders-haryana/test-helpers';
import type { RawGameData } from '@/games/kabaddi-raiders-haryana/types';

function wireNarrativeLayer(bus: GameEventBus): void {
  installFakePath2D();
  const acts = new ActBannerTracker({ actStartBoundariesMs: [0, 10000, 20000] });
  const renderer = new SceneRenderer(fixtureScene(), false);
  const { ctx } = makeFakeCtx();
  renderer.resize(ctx, 375, 812);
  const voiceGate = createVoiceGateState();
  let lastCardActIndex = -1;
  let cardKey: string | null = null; // stands in for game-layer.tsx's React `card` state
  let firstRaidPointSpoken = false;

  bus.on('phaseChanged', (p) => {
    const next = acts.update(p.phaseIndex * 10000);
    const meta = KABADDI_ACTS[(next.actIndex + 1) as ActId];
    if (next.actIndex !== lastCardActIndex && meta) {
      lastCardActIndex = next.actIndex;
      cardKey = `act-${meta.id}`;
      const elapsedNow = p.phaseIndex * 10000;
      const insideFinalRaid = elapsedNow >= FINAL_RAID_START_MS && elapsedNow < FINAL_RAID_END_MS;
      if (canSpeakAmbient(KABADDI_VOICE_BUDGET, voiceGate, elapsedNow / 1000, insideFinalRaid)
        && canRepeat(KABADDI_VOICE_BUDGET, voiceGate, cardKey, elapsedNow / 1000)) {
        noteAmbientSpoken(voiceGate, elapsedNow / 1000);
        noteLineSpoken(voiceGate, cardKey, elapsedNow / 1000);
      }
    }
  });
  bus.on('repScored', () => { /* the scene's foe-line goal only, presentation */ });
  bus.on('repMissed', () => { /* miss line only, presentation */ });
  bus.on('streakChanged', () => {});
  bus.on('collectibleEarned', () => {
    if (!firstRaidPointSpoken) firstRaidPointSpoken = true;
  });
  bus.on('specialStart', () => {
    cardKey = 'final-raid';
    void KABADDI_FINALE_CARDS.raid;
  });
  bus.on('specialEnd', () => { cardKey = null; });
  bus.on('gameEnd', () => {
    // The one point in the run where the defender line is allowed to stop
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
    const on = makeActivityHarness(bus);
    expect(() => driveRound(clock, on, (t) => cleanPerformerFrame(t))).not.toThrow();
    const rawOn = on.onComplete.mock.calls[0][0] as RawGameData;
    expect(rawOn).toEqual(rawOff);
  });
});
