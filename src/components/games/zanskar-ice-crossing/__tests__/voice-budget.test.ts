/**
 * voice-budget.test.ts — The Zanskar Ice Crossing's narration budget, and the cues that sit
 * OUTSIDE it. Pure timeline checks of ZANSKAR_VOICE_BUDGET, then the real play screen (engine
 * mocked to capture its bus): "Lift your hips" fires with the ambient budget exhausted AND with
 * `?fun=0`, and the "Left"/"Right" side calls stay limited to the first two marches.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { GameEventBus } from '@/lib/fun/event-bus';
import { flush, hudFrame, installLayerEnv, setSearch } from './layer-env';

vi.mock('@/lib/game/wake-lock', () => ({ acquireWakeLock: vi.fn(async () => {}), releaseWakeLock: vi.fn(async () => {}) }));
vi.mock('@mediapipe/tasks-vision', () => ({
  PoseLandmarker: { createFromOptions: vi.fn(async () => ({ detectForVideo: vi.fn(() => ({ landmarks: [] })) })) },
  FilesetResolver: { forVisionTasks: vi.fn(async () => ({})) },
}));

const audio = vi.hoisted(() => ({ speak: vi.fn(), cancel: vi.fn() }));
vi.mock('@/games/zanskar-ice-crossing/audio', () => ({
  sfxMarkAppear: vi.fn(), sfxMarchScored: vi.fn(), sfxHipSagFault: vi.fn(),
  sfxCrystalCollected: vi.fn(), sfxFrozenCrossingStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: audio.speak, cancelAllSpeech: audio.cancel, playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
  preloadAudioAssets: vi.fn(), sfxActChange: vi.fn(), setMuted: vi.fn(), isMuted: vi.fn(() => false),
}));

const calib = vi.hoisted(() => ({ cb: null as null | { onComplete: (d: unknown) => void } }));
vi.mock('@/games/zanskar-ice-crossing/calibration', () => ({
  createCalibrationEngine: (cb: { onComplete: (d: unknown) => void }) => { calib.cb = cb; return { start: () => {}, stop: () => {} }; },
}));

const engine = vi.hoisted(() => ({ bus: null as unknown, cb: null as unknown }));
vi.mock('@/games/zanskar-ice-crossing/activity', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/games/zanskar-ice-crossing/activity')>();
  return {
    ...actual,
    createActivityEngine: (cb: unknown, bus: unknown) => {
      engine.cb = cb; engine.bus = bus;
      return {
        startGame: () => {}, stop: () => {}, getRawData: () => ({}),
        pause: () => {}, resume: () => {}, isPaused: () => false, framing: () => ({ inFrame: true }),
      };
    },
  };
});

// "Budget exhausted" switch: when on, the ambient gate refuses everything.
const budget = vi.hoisted(() => ({ exhausted: false }));
vi.mock('@/lib/fun/narrative/voice-budget', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/fun/narrative/voice-budget')>();
  return {
    ...actual,
    canSpeakAmbient: (...args: Parameters<typeof actual.canSpeakAmbient>) => (budget.exhausted ? false : actual.canSpeakAmbient(...args)),
  };
});

import {
  createVoiceGateState, canSpeakAmbient, canRepeat, noteAmbientSpoken, noteLineSpoken,
} from '@/lib/fun/narrative/voice-budget';
import { GameLayer } from '../game-layer';
import { ZANSKAR_ACTS, ZANSKAR_VOICE_BUDGET } from '@/config/games/zanskar-ice-crossing.narrative';
import { GAME } from '@/games/zanskar-ice-crossing/activity';
import { fixtureCalibrationData } from '@/games/zanskar-ice-crossing/test-helpers';

const GL_SRC = fs.readFileSync(path.resolve(__dirname, '../game-layer.tsx'), 'utf8');
const spoken = (): string[] => audio.speak.mock.calls.map((c) => String(c[0]));

describe('voice-budget — ZANSKAR_VOICE_BUDGET over a synthetic 30 s timeline', () => {
  it('is the specified budget', () => {
    expect(ZANSKAR_VOICE_BUDGET).toEqual({ ambientSpacingS: 8, maxAmbient: 3, repeatGapS: 12 });
  });

  it('caps and spacing are honoured over the whole run', () => {
    const state = createVoiceGateState();
    const at: number[] = [];
    for (let s = 0; s <= 30; s += 0.5) {
      const ms = s * 1000;
      const inCrossing = ms >= GAME.FROZEN_START_MS && ms < GAME.FROZEN_END_MS;
      if (canSpeakAmbient(ZANSKAR_VOICE_BUDGET, state, s, inCrossing) && canRepeat(ZANSKAR_VOICE_BUDGET, state, `l${s}`, s)) {
        noteAmbientSpoken(state, s); noteLineSpoken(state, `l${s}`, s); at.push(s);
      }
    }
    expect(at.length).toBeLessThanOrEqual(ZANSKAR_VOICE_BUDGET.maxAmbient);
    for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThanOrEqual(ZANSKAR_VOICE_BUDGET.ambientSpacingS);
  });

  it('no ambient line inside the Frozen Crossing', () => {
    const state = createVoiceGateState();
    for (let ms = GAME.FROZEN_START_MS; ms < GAME.FROZEN_END_MS; ms += 250) {
      expect(canSpeakAmbient(ZANSKAR_VOICE_BUDGET, state, ms / 1000, true)).toBe(false);
    }
  });

  it('the same line never repeats inside repeatGapS', () => {
    const state = createVoiceGateState();
    noteLineSpoken(state, 'act-2', 10);
    expect(canRepeat(ZANSKAR_VOICE_BUDGET, state, 'act-2', 10 + ZANSKAR_VOICE_BUDGET.repeatGapS - 0.5)).toBe(false);
    expect(canRepeat(ZANSKAR_VOICE_BUDGET, state, 'act-2', 10 + ZANSKAR_VOICE_BUDGET.repeatGapS)).toBe(true);
  });

  it('act-change narration: at most 2 per run — Act I opens the run silently, Act III lands inside the Frozen Crossing', () => {
    // Act III starts at 20 s, exactly the Frozen Crossing's start, so the gate refuses it.
    expect(GAME.FROZEN_START_MS).toBe(20000);
    const state = createVoiceGateState();
    let n = 0;
    for (const ms of [10000, 20000]) {
      const inCrossing = ms >= GAME.FROZEN_START_MS && ms < GAME.FROZEN_END_MS;
      if (canSpeakAmbient(ZANSKAR_VOICE_BUDGET, state, ms / 1000, inCrossing)) { noteAmbientSpoken(state, ms / 1000); n++; }
    }
    expect(n).toBeLessThanOrEqual(2);
    expect(GL_SRC).toMatch(/if \(meta\.id !== 1\) \{/);
  });

  it('"Lift your hips" is never behind the voice gate (source check)', () => {
    const call = GL_SRC.indexOf('audioManager.play(ZANSKAR_ICE_CROSSING_THEME.voiceLineKeys.hipsDropped)');
    expect(call).toBeGreaterThan(-1);
    const before = GL_SRC.slice(Math.max(0, call - 260), call);
    expect(before).not.toMatch(/canSpeakAmbient|canRepeat|speakAmbient|speakAlways|funEnabled/);
    expect(before).toMatch(/lastHipsDroppedSpeechMs/);
    // Its text is untouched and not in the narrative module.
    expect(GL_SRC).toContain("speak('Lift your hips', 'normal')");
  });
});

describe('voice-budget — the play screen, engine mocked', () => {
  let container: HTMLDivElement;
  let root: Root;
  const bus = (): GameEventBus => engine.bus as GameEventBus;

  beforeEach(() => {
    installLayerEnv();
    setSearch('');
    try { window.sessionStorage.clear(); } catch { /* ignore */ }
    audio.speak.mockClear(); audio.cancel.mockClear();
    budget.exhausted = false;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => { root.unmount(); });
    container.remove();
    setSearch('');
    budget.exhausted = false;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function play() {
    await act(async () => { root.render(React.createElement(GameLayer, { age: 40, gender: 'all', onComplete: () => {} })); await flush(); });
    const video = container.querySelector('video') as HTMLVideoElement;
    await act(async () => { video.onloadedmetadata?.(new Event('loadedmetadata')); await flush(); });
    await act(async () => { calib.cb!.onComplete(fixtureCalibrationData()); await flush(); });
  }

  it('"Lift your hips" fires with the ambient budget exhausted — while the act beat it would compete with is refused', async () => {
    budget.exhausted = true;
    await play();
    audio.speak.mockClear();
    await act(async () => {
      (engine.cb as { onHUDUpdate: (h: unknown) => void }).onHUDUpdate(hudFrame({ remainingMs: GAME.DURATION_MS - 10000 }));
      bus().emit('phaseChanged', { phaseIndex: 1 });
      bus().emit('repMissed', { cueId: 'base-8', reason: 'hip-sag' });
      await flush();
    });
    expect(spoken()).not.toContain(ZANSKAR_ACTS[2].beat);
    expect(spoken()).toContain('Lift your hips');
  });

  it('(control) with budget to spare, the Act II beat IS spoken on the act change — and Act III is not, inside the Frozen Crossing', async () => {
    await play();
    audio.speak.mockClear();
    const onHud = (engine.cb as { onHUDUpdate: (h: unknown) => void }).onHUDUpdate;
    await act(async () => { onHud(hudFrame({ remainingMs: GAME.DURATION_MS - 10000 })); await flush(); });
    await act(async () => { bus().emit('phaseChanged', { phaseIndex: 1 }); await flush(); });
    expect(spoken()).toContain(ZANSKAR_ACTS[2].beat);
    await act(async () => { onHud(hudFrame({ remainingMs: GAME.DURATION_MS - 20000 })); await flush(); });
    await act(async () => { bus().emit('phaseChanged', { phaseIndex: 2 }); await flush(); });
    expect(spoken()).not.toContain(ZANSKAR_ACTS[3].beat);
  });

  it('"Lift your hips" fires with ?fun=0 — spoken, and on screen in the one message slot', async () => {
    setSearch('?fun=0');
    await play();
    audio.speak.mockClear();
    await act(async () => {
      (engine.cb as { onHUDUpdate: (h: unknown) => void }).onHUDUpdate(hudFrame({ hipLineDown: true }));
      bus().emit('repMissed', { cueId: 'base-3', reason: 'hip-sag' });
      await flush();
    });
    expect(spoken()).toContain('Lift your hips');
    expect(container.querySelector('[data-testid="game-message-slot"]')?.textContent).toContain('Lift your hips');
    // …and nothing else narrates with the fun layer off.
    await act(async () => { bus().emit('phaseChanged', { phaseIndex: 1 }); await flush(); });
    expect(spoken().filter((t) => t !== 'Lift your hips')).toEqual([]);
  });

  it('"Lift your hips" keeps its own 5 s throttle and never speaks for a non-hip miss', async () => {
    await play();
    audio.speak.mockClear();
    await act(async () => {
      bus().emit('repMissed', { cueId: 'base-1', reason: 'lift-timeout' });
      bus().emit('repMissed', { cueId: 'base-2', reason: 'hip-sag' });
      bus().emit('repMissed', { cueId: 'base-3', reason: 'hip-sag' });
      await flush();
    });
    expect(spoken().filter((t) => t === 'Lift your hips')).toHaveLength(1);
  });

  it('the side calls stay limited to the first two marches', async () => {
    await play();
    audio.speak.mockClear();
    await act(async () => {
      bus().emit('sideCalled', { side: 'LEFT' });
      bus().emit('sideCalled', { side: 'RIGHT' });
      bus().emit('sideCalled', { side: 'LEFT' });
      bus().emit('sideCalled', { side: 'RIGHT' });
      await flush();
    });
    expect(spoken().filter((t) => t === 'Left' || t === 'Right')).toEqual(['Left', 'Right']);
  });

  it('the Frozen Crossing beats always speak, even with the ambient budget exhausted', async () => {
    budget.exhausted = true;
    await play();
    audio.speak.mockClear();
    await act(async () => { bus().emit('specialStart', { specialId: 'frozen-crossing', durationMs: 8000 }); await flush(); });
    expect(spoken().some((t) => /marches\. Stay warm through it\.$/.test(t))).toBe(true);
  });
});
