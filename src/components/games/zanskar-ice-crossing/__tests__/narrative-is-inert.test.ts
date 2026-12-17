/**
 * narrative-is-inert.test.ts — the story cannot move the score.
 *
 * Runs the SAME fixture frame log through the REAL activity engine twice — once bare, once with
 * the whole in-play story layer wired to the bus the way game-layer.tsx wires it: the act
 * tracker, the act/finale card state, the voice gate, the real world runtime drawing the real
 * Zanskar scene every frame, and the real gorge painter (light ramp + frost) reading the live
 * `hipLineDown` / `liveLiftFrac` HUD signals the engine surfaces. It asserts byte-identical
 * rawData and GameResult — across every warmth outcome (warm, frozen, mixed, idle) — and also
 * proves the frost genuinely reacted, so the equality is not vacuous.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('@/games/zanskar-ice-crossing/audio', () => ({
  sfxMarkAppear: vi.fn(), sfxMarchScored: vi.fn(), sfxHipSagFault: vi.fn(),
  sfxCrystalCollected: vi.fn(), sfxFrozenCrossingStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
  preloadAudioAssets: vi.fn(), sfxActChange: vi.fn(), setMuted: vi.fn(), isMuted: vi.fn(() => false),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import { GameEventBus } from '@/lib/fun/event-bus';
import { ActBannerTracker } from '@/lib/fun/act-banner';
import { ParticlePool } from '@/lib/fun/particles';
import { createWorldRuntime } from '@/lib/fun/scene/world-runtime';
import { installFakePath2D, makeFakeCtx } from '@/lib/fun/scene/test-utils';
import {
  createVoiceGateState, canSpeakAmbient, canRepeat, noteAmbientSpoken, noteLineSpoken,
} from '@/lib/fun/narrative/voice-budget';
import { finaleWindows, isHeldBeat } from '@/lib/fun/narrative/finale';
import type { ActId } from '@/lib/fun/narrative/acts';
import { TEN_WORLDS_BASE_CEILING } from '@/lib/scoring/ten-worlds-spine';
import { BONUS_CEILING, computeZanskarIceCrossingScore } from '@/games/zanskar-ice-crossing/scoring';
import { GAME } from '@/games/zanskar-ice-crossing/activity';
import {
  makeActivityHarness, cleanPerformerFrame, saggedHipsPose, staticBridgePose, fixtureCalibrationData,
  type ActivityHarness,
} from '@/games/zanskar-ice-crossing/test-helpers';
import type { HUDState, RawGameData } from '@/games/zanskar-ice-crossing/types';
import { ZANSKAR_ICE_CROSSING_THEME } from '@/config/games/zanskar-ice-crossing.theme';
import { ZANSKAR_FROST, ZANSKAR_LIGHT } from '@/config/games/zanskar-ice-crossing.scene';
import {
  ZANSKAR_ACTS, ZANSKAR_FINALE_CARDS, ZANSKAR_VOICE_BUDGET,
} from '@/config/games/zanskar-ice-crossing.narrative';
import { createGorgePainter, type GorgePainter } from '../gorge-painter';
import { FINAL_MARCH_CUE_ID, SHOW_HOLD_CARD } from '../game-layer';

/** The GameResult game-layer.tsx builds — the same formula, the same fields. */
function gameResult(raw: RawGameData) {
  const total = TEN_WORLDS_BASE_CEILING + BONUS_CEILING;
  const rawScore = Math.round(Math.min(100, Math.max(0, ((raw.baseScore + raw.bonusScore) / total) * 100)));
  return { rawScore, duration: GAME.DURATION_MS / 1000, rawData: raw as unknown as Record<string, unknown> };
}

interface Layer { gorge: GorgePainter; frame: (t: number) => void; maxFrost: number; cards: string[] }

/** Everything game-layer.tsx hangs on the bus when the fun layer is on. */
function wireStoryLayer(bus: GameEventBus, harness: () => ActivityHarness): Layer {
  installFakePath2D();
  const hud = (): HUDState | undefined => harness().onHUDUpdate.mock.lastCall?.[0];
  const elapsed = (): number => GAME.DURATION_MS - (hud()?.remainingMs ?? GAME.DURATION_MS);
  const gorge = createGorgePainter({
    light: ZANSKAR_LIGHT, frost: ZANSKAR_FROST,
    hipLineDown: () => hud()?.hipLineDown ?? false,
    liveLiftFrac: () => hud()?.liveLiftFrac ?? null,
  });
  const world = createWorldRuntime({
    bus, scene: ZANSKAR_ICE_CROSSING_THEME.scene, particles: new ParticlePool(48),
    reducedMotion: () => false, sceneEnabled: true, getJoint: () => null, cosmeticSeed: 7,
    progress: () => elapsed() / GAME.DURATION_MS, painter: gorge, collectBurst: false,
  });
  const { ctx } = makeFakeCtx();
  const acts = new ActBannerTracker({ actStartBoundariesMs: ZANSKAR_ICE_CROSSING_THEME.acts.map((a) => a.startMs) });
  const gate = createVoiceGateState();
  const cards: string[] = [];
  let lastAct = -1;
  const fw = finaleWindows(GAME.DURATION_MS, GAME.FROZEN_START_MS, GAME.FROZEN_END_MS);
  let holdArmed = false;

  bus.on('phaseChanged', (p) => {
    const next = acts.update(p.phaseIndex * 10000);
    const meta = ZANSKAR_ACTS[(next.actIndex + 1) as ActId];
    if (next.actIndex !== lastAct && meta) {
      lastAct = next.actIndex;
      cards.push(`act-${meta.id}`);
      const s = elapsed() / 1000;
      const inX = elapsed() >= GAME.FROZEN_START_MS && elapsed() < GAME.FROZEN_END_MS;
      if (meta.id !== 1 && canSpeakAmbient(ZANSKAR_VOICE_BUDGET, gate, s, inX) && canRepeat(ZANSKAR_VOICE_BUDGET, gate, `act-${meta.id}`, s)) {
        noteAmbientSpoken(gate, s); noteLineSpoken(gate, `act-${meta.id}`, s);
      }
    }
  });
  bus.on('repScored', (p) => { gorge.warm(elapsed()); if (p.cueId === FINAL_MARCH_CUE_ID) gorge.settle(); });
  bus.on('repMissed', (p) => { if (p.cueId === FINAL_MARCH_CUE_ID) gorge.settle(); });
  bus.on('collectibleEarned', () => { gorge.glint(null, elapsed()); });
  bus.on('specialStart', () => { gorge.setHold(0); cards.push('frozen-crossing'); void ZANSKAR_FINALE_CARDS.rush; });
  bus.on('specialEnd', () => { gorge.settle(); });
  bus.on('gameEnd', () => { gorge.settle(); });

  const layer: Layer = {
    gorge, cards, maxFrost: 0,
    frame: (t) => {
      if (SHOW_HOLD_CARD && !holdArmed && isHeldBeat(elapsed(), fw)) { holdArmed = true; gorge.setHold(1); cards.push('hold'); }
      world.frame(ctx, 375, 812, t);
      layer.maxFrost = Math.max(layer.maxFrost, gorge.frost.level);
    },
  };
  return layer;
}

/** driveRound, plus one world frame per engine frame when a story layer is attached. */
function drive(clock: FakeClock, h: ActivityHarness, poseAt: (t: number) => RawLandmark[] | null, layer?: Layer): RawGameData {
  h.engine.startGame(fixtureCalibrationData());
  for (let t = 0; t <= 35000; t += 20) {
    if (h.onComplete.mock.calls.length > 0) break;
    clock.advance(20);
    h.feed(poseAt(t));
    layer?.frame(t);
  }
  return h.onComplete.mock.calls[0][0] as RawGameData;
}

const OUTCOMES: { name: string; poseAt: (t: number) => RawLandmark[] | null }[] = [
  { name: 'warm — every march clean', poseAt: (t) => cleanPerformerFrame(t) },
  { name: 'frozen — hips down the whole run', poseAt: () => saggedHipsPose() },
  { name: 'mixed — clean, then the hips drop at 12 s', poseAt: (t) => (t < 12000 ? cleanPerformerFrame(t) : saggedHipsPose()) },
  { name: 'idle — hips up, never marching', poseAt: () => staticBridgePose() },
];

describe('narrative-is-inert — the story cannot move the score', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  const frostByOutcome: Record<string, number> = {};

  it.each(OUTCOMES)('byte-identical rawData and GameResult with and without the narrative layer, frost and light ramp — $name', ({ name, poseAt }) => {
    clock = installFakeClock(0);
    const off = makeActivityHarness();
    const rawOff = drive(clock, off, poseAt);
    clock.restore();

    clock = installFakeClock(0);
    const bus = new GameEventBus();
    let on: ActivityHarness | null = null;
    const layer = wireStoryLayer(bus, () => on!);
    on = makeActivityHarness(bus);
    const rawOn = drive(clock, on, poseAt, layer);

    expect(rawOn).toEqual(rawOff);
    expect(JSON.stringify(rawOn)).toBe(JSON.stringify(rawOff));
    expect(gameResult(rawOn)).toEqual(gameResult(rawOff));
    expect(computeZanskarIceCrossingScore(rawOn, 45)).toEqual(computeZanskarIceCrossingScore(rawOff, 45));
    // The layer really ran: every act card, the crossing, and the frost settled at the end.
    expect(layer.cards).toEqual(expect.arrayContaining(['act-1', 'act-2', 'act-3', 'frozen-crossing', 'hold']));
    expect(layer.gorge.frost.settled).toBe(true);
    frostByOutcome[name] = layer.maxFrost;
  });

  it('…and the frost genuinely answered the body, so the equality above is not vacuous', () => {
    expect(frostByOutcome['frozen — hips down the whole run']).toBeGreaterThan(0.9);
    expect(frostByOutcome['warm — every march clean']).toBeLessThan(frostByOutcome['frozen — hips down the whole run']);
  });

  it('a painter that throws cannot break the round or change a score (the bus isolates listeners)', () => {
    clock = installFakeClock(0);
    const off = makeActivityHarness();
    const rawOff = drive(clock, off, (t) => cleanPerformerFrame(t));
    clock.restore();

    clock = installFakeClock(0);
    const bus = new GameEventBus({ onListenerError: () => {} });
    bus.on('repScored', () => { throw new Error('frost blew up'); });
    bus.on('phaseChanged', () => { throw new Error('act card blew up'); });
    const on = makeActivityHarness(bus);
    expect(() => drive(clock, on, (t) => cleanPerformerFrame(t))).not.toThrow();
    expect(on.onComplete.mock.calls[0][0]).toEqual(rawOff);
  });
});
