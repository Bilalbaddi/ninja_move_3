/**
 * narrative-is-inert.test.ts — the acts/finale narrative layer this prompt
 * adds (act/rush cards, the voice budget, and the scene renderer's
 * presentation-only `freezeGoal()` on gameEnd) cannot move a single point.
 * Runs the SAME fixture frame log through the real activity engine twice —
 * once bare, once with a bus wired exactly the way game-layer.tsx wires it —
 * and asserts byte-identical `RawGameData`, entry for entry, ACROSS FOUR
 * different rival end states (the four ways the run can go: perfect,
 * all-miss, off-rhythm/late, and reach-only/never-pulls).
 *
 * The removed `rivalAheadBy` React counter never existed in the scoring path
 * either (see stake-resolution.test.ts's source check); there is nothing
 * left to attach here for it.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('@/games/bihu-boat-race/audio', () => ({
  sfxTargetAppear: vi.fn(), sfxStrokeScored: vi.fn(), sfxRhythmBreak: vi.fn(),
  sfxReedCollected: vi.fn(), sfxFinalStretchStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
  sfxActChange: vi.fn(), setMuted: vi.fn(), preloadAudioAssets: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { GameEventBus } from '@/lib/fun/event-bus';
import { ActBannerTracker } from '@/lib/fun/act-banner';
import { SceneRenderer } from '@/lib/fun/scene/renderer';
import { fixtureScene, installFakePath2D, makeFakeCtx } from '@/lib/fun/scene/test-utils';
import {
  createVoiceGateState, canSpeakAmbient, canRepeat, noteAmbientSpoken, noteLineSpoken,
} from '@/lib/fun/narrative/voice-budget';
import { BIHU_ACTS, BIHU_FINALE_CARDS, BIHU_VOICE_BUDGET } from '@/config/games/bihu-boat-race.narrative';
import type { ActId } from '@/lib/fun/narrative/acts';
import {
  makeActivityHarness, driveRound, cleanPerformerFrame, scriptedBasePerformer,
  scriptedOffRhythmPerformer, scriptedReachOnlyPerformer, FINAL_STRETCH_START_MS, FINAL_STRETCH_END_MS,
  BASE_STROKES,
} from '@/games/bihu-boat-race/test-helpers';
import type { RawGameData } from '@/games/bihu-boat-race/types';

function wireNarrativeLayer(bus: GameEventBus): void {
  installFakePath2D();
  const acts = new ActBannerTracker({ actStartBoundariesMs: [0, 10000, 20000] });
  const renderer = new SceneRenderer(fixtureScene(), false);
  const { ctx } = makeFakeCtx();
  renderer.resize(ctx, 375, 812);
  const voiceGate = createVoiceGateState();
  let lastCardActIndex = -1;
  let cardKey: string | null = null; // stands in for game-layer.tsx's React `card` state
  let firstReedSpoken = false;

  bus.on('phaseChanged', (p) => {
    const next = acts.update(p.phaseIndex * 10000);
    const meta = BIHU_ACTS[(next.actIndex + 1) as ActId];
    if (next.actIndex !== lastCardActIndex && meta) {
      lastCardActIndex = next.actIndex;
      cardKey = `act-${meta.id}`;
      const elapsedNow = p.phaseIndex * 10000;
      const insideFinalStretch = elapsedNow >= FINAL_STRETCH_START_MS && elapsedNow < FINAL_STRETCH_END_MS;
      if (canSpeakAmbient(BIHU_VOICE_BUDGET, voiceGate, elapsedNow / 1000, insideFinalStretch)
        && canRepeat(BIHU_VOICE_BUDGET, voiceGate, cardKey, elapsedNow / 1000)) {
        noteAmbientSpoken(voiceGate, elapsedNow / 1000);
        noteLineSpoken(voiceGate, cardKey, elapsedNow / 1000);
      }
    }
  });
  bus.on('repScored', () => { /* the scene's lane-race goal only, presentation */ });
  bus.on('repMissed', () => { /* miss line + the goal's soft catch-up only, presentation */ });
  bus.on('streakChanged', () => {});
  bus.on('collectibleEarned', () => {
    if (!firstReedSpoken) firstReedSpoken = true;
  });
  bus.on('specialStart', () => {
    cardKey = 'final-stretch-rush';
    void BIHU_FINALE_CARDS.rush;
  });
  bus.on('specialEnd', () => { cardKey = null; });
  bus.on('gameEnd', () => {
    // The one point in the run where the rival's lane-race goal is allowed
    // to stop moving — exactly what game-layer.tsx's gameEnd handler calls.
    renderer.freezeGoal();
  });
  void cardKey;
}

/** All 15 base strokes missed — a guaranteed, deterministic all-miss run. */
const ALL_MISS = scriptedBasePerformer(new Set(Array.from({ length: BASE_STROKES }, (_, i) => i)));

const VARIANTS: Array<[string, (elapsedMs: number) => ReturnType<typeof cleanPerformerFrame>]> = [
  ['perfect run — the rival never gets ahead', cleanPerformerFrame],
  ['all-miss run — the rival edges ahead every stroke', ALL_MISS],
  ['off-rhythm run — systematically late, never a flat-out miss', scriptedOffRhythmPerformer()],
  ['reach-only run — reaches but never pulls back, every stroke faults', scriptedReachOnlyPerformer()],
];

describe('narrative-is-inert — acts/finale layer cannot move a score, across all four rival end states', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  for (const [label, poseAt] of VARIANTS) {
    it(`${label}: byte-identical RawGameData with and without the narrative layer`, () => {
      clock = installFakeClock(0);
      const off = makeActivityHarness();
      driveRound(clock, off, (t) => poseAt(t));
      const rawOff = off.onComplete.mock.calls[0][0] as RawGameData;
      clock.restore();

      clock = installFakeClock(0);
      const bus = new GameEventBus();
      wireNarrativeLayer(bus);
      const on = makeActivityHarness(bus);
      driveRound(clock, on, (t) => poseAt(t));
      const rawOn = on.onComplete.mock.calls[0][0] as RawGameData;

      expect(rawOn).toEqual(rawOff);
      expect(rawOn.repLog).toEqual(rawOff.repLog);
      expect(rawOn.baseScore + rawOn.bonusScore).toBe(rawOff.baseScore + rawOff.bonusScore);
    });
  }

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
    bus.on('gameEnd', () => { throw new Error('narrative layer blew up'); });
    const on = makeActivityHarness(bus);
    expect(() => driveRound(clock, on, (t) => cleanPerformerFrame(t))).not.toThrow();
    const rawOn = on.onComplete.mock.calls[0][0] as RawGameData;
    expect(rawOn).toEqual(rawOff);
  });
});
