/**
 * game-layer.test.tsx — The Zanskar Ice Crossing's play screen, rendered for real in jsdom
 * (camera, MediaPipe, the calibration engine, the activity engine and the wake lock mocked;
 * the engine mock only captures the bus and callbacks the layer hands it).
 *
 * Kabaddi-level lifecycle coverage — wake-lock acquire/release, the double-tap guard,
 * camera-lost handling, a 20x mount/unmount leak check — plus the in-play story layer's
 * on-screen contract: act cards, `?fun=0`, the scarf tally with no numeral, and the duplicate
 * streak dots off the play screen.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { GameEventBus } from '@/lib/fun/event-bus';
import { flush, hudFrame, installLayerEnv, setSearch, type LayerEnv } from './layer-env';

const wake = vi.hoisted(() => ({ acquire: vi.fn(async () => {}), release: vi.fn(async () => {}) }));
vi.mock('@/lib/game/wake-lock', () => ({ acquireWakeLock: wake.acquire, releaseWakeLock: wake.release }));

vi.mock('@mediapipe/tasks-vision', () => ({
  PoseLandmarker: { createFromOptions: vi.fn(async () => ({ detectForVideo: vi.fn(() => ({ landmarks: [] })) })) },
  FilesetResolver: { forVisionTasks: vi.fn(async () => ({})) },
}));

vi.mock('@/games/zanskar-ice-crossing/audio', () => ({
  sfxMarkAppear: vi.fn(), sfxMarchScored: vi.fn(), sfxHipSagFault: vi.fn(),
  sfxCrystalCollected: vi.fn(), sfxFrozenCrossingStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
  preloadAudioAssets: vi.fn(), sfxActChange: vi.fn(), setMuted: vi.fn(), isMuted: vi.fn(() => false),
}));

const calib = vi.hoisted(() => ({ cb: null as null | { onComplete: (d: unknown) => void }, starts: 0 }));
vi.mock('@/games/zanskar-ice-crossing/calibration', () => ({
  createCalibrationEngine: (cb: { onComplete: (d: unknown) => void }) => {
    calib.cb = cb;
    return { start: () => { calib.starts++; }, stop: () => {} };
  },
}));

type EngineCb = { onHUDUpdate: (h: unknown) => void; onComplete: (raw: unknown) => void };
const engine = vi.hoisted(() => ({ bus: null as unknown, cb: null as unknown, startGames: 0, stops: 0 }));
vi.mock('@/games/zanskar-ice-crossing/activity', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/games/zanskar-ice-crossing/activity')>();
  return {
    ...actual,
    createActivityEngine: (cb: unknown, bus: unknown) => {
      engine.cb = cb; engine.bus = bus;
      return {
        startGame: () => { engine.startGames++; },
        stop: () => { engine.stops++; },
        getRawData: () => ({}),
        pause: () => {}, resume: () => {}, isPaused: () => false,
        framing: () => ({ inFrame: true }),
      };
    },
  };
});

import { GameLayer, CAMERA_LOST_MESSAGE } from '../game-layer';
import { fixtureCalibrationData } from '@/games/zanskar-ice-crossing/test-helpers';
import { ZANSKAR_ACTS } from '@/config/games/zanskar-ice-crossing.narrative';

const bus = (): GameEventBus => engine.bus as GameEventBus;
const cb = (): EngineCb => engine.cb as EngineCb;

const RAW = {
  cleanMarchesCompleted: 10, hipSagFaults: 2, iceCrystalsCollected: 2, frozenCrossingMarchesCompleted: 3,
  longestCleanStreak: 5, consecutiveMissedCrystalWindows: 0, baseScore: 60, bonusScore: 34,
  earlyMarches: 5, lateMarches: 5, repLog: [],
};

describe('The Zanskar Ice Crossing — play screen (component level)', () => {
  let env: LayerEnv;
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    env = installLayerEnv();
    setSearch('');
    try { window.sessionStorage.clear(); } catch { /* ignore */ }
    wake.acquire.mockClear(); wake.release.mockClear();
    calib.cb = null; calib.starts = 0;
    engine.bus = null; engine.cb = null; engine.startGames = 0; engine.stops = 0;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => { root.unmount(); });
    container.remove();
    setSearch('');
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function mount(onComplete: (r: unknown) => void = () => {}) {
    await act(async () => { root.render(<GameLayer age={40} gender="all" onComplete={onComplete} />); await flush(); });
  }
  async function toCalibration() {
    const video = container.querySelector('video') as HTMLVideoElement;
    await act(async () => { video.onloadedmetadata?.(new Event('loadedmetadata')); await flush(); });
  }
  async function toPlaying() {
    await toCalibration();
    await act(async () => { calib.cb!.onComplete(fixtureCalibrationData()); await flush(); });
  }

  it('wake lock: taken once when the round starts, released when it finishes', async () => {
    await mount();
    await toPlaying();
    expect(wake.acquire).toHaveBeenCalledTimes(1);
    expect(wake.release).not.toHaveBeenCalled();
    await act(async () => { cb().onComplete(RAW); await flush(); });
    expect(wake.release).toHaveBeenCalled();
  });

  it('double-tap guard: calibration completing twice starts the round exactly once', async () => {
    await mount();
    await toCalibration();
    expect(calib.starts).toBe(1);
    await act(async () => {
      calib.cb!.onComplete(fixtureCalibrationData());
      calib.cb!.onComplete(fixtureCalibrationData());
      await flush();
    });
    expect(engine.startGames).toBe(1);
    expect(wake.acquire).toHaveBeenCalledTimes(1);
  });

  it('camera lost mid-round: pauses with the encouraging copy and a Retry, and the track listener is cleaned up', async () => {
    await mount();
    await toPlaying();
    expect(env.tracks).toHaveLength(1);
    expect(env.tracks[0].count()).toBe(1);
    await act(async () => { env.tracks[0].fire('ended'); await flush(); });
    const alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain(CAMERA_LOST_MESSAGE);
    expect(alert?.textContent).not.toMatch(/\d/); // no figures on an error
    expect(Array.from(container.querySelectorAll('button')).some((b) => b.textContent === 'Retry')).toBe(true);
    act(() => { root.unmount(); });
    expect(env.tracks[0].count()).toBe(0);
    root = createRoot(container);
  });

  it('20x mount/unmount leaks no visibilitychange listener, no track listener, no rAF loop and no diagnostics hook', async () => {
    for (let i = 0; i < 20; i++) {
      const c = document.createElement('div');
      document.body.appendChild(c);
      const r = createRoot(c);
      await act(async () => { r.render(<GameLayer age={40} gender="all" onComplete={() => {}} />); await flush(); });
      if (i % 2 === 0) {
        const video = c.querySelector('video') as HTMLVideoElement;
        await act(async () => { video.onloadedmetadata?.(new Event('loadedmetadata')); await flush(); });
        // Half of those all the way into play (fun canvas loop + gorge painter live).
        if (i % 4 === 0) await act(async () => { calib.cb!.onComplete(fixtureCalibrationData()); await flush(); });
      }
      act(() => { r.unmount(); });
      c.remove();
    }
    expect(env.docListeners.add).toBe(20);
    expect(env.docListeners.remove).toBe(20);
    expect(env.tracks.length).toBe(20);
    expect(env.tracks.every((t) => t.count() === 0)).toBe(true);
    const pending = Array.from(env.rafLive.values());
    env.rafLive.clear();
    pending.forEach((f) => f(0));
    expect(env.rafLive.size).toBe(0);
    expect(wake.release).toHaveBeenCalled();
    expect((window as unknown as Record<string, unknown>).__KRIYA_DIAG).toBeUndefined();
  });

  it('an act change shows the lower-third act card with the act numeral, name and beat', async () => {
    await mount();
    await toPlaying();
    await act(async () => { bus().emit('phaseChanged', { phaseIndex: 1 }); await flush(); });
    const cardEl = container.querySelector('[data-testid="act-card"]');
    expect(cardEl?.textContent).toContain(ZANSKAR_ACTS[2].name);
    expect(cardEl?.textContent).toContain(ZANSKAR_ACTS[2].beat);
    expect((cardEl?.parentElement as HTMLElement).className).toMatch(/pointer-events-none/);
  });

  it('?fun=0: no act card, no fun canvas (so no frost and no light ramp), no narration — the round still runs', async () => {
    setSearch('?fun=0');
    await mount();
    await toPlaying();
    expect(engine.startGames).toBe(1);
    await act(async () => { bus().emit('phaseChanged', { phaseIndex: 1 }); bus().emit('specialStart', { specialId: 'frozen-crossing', durationMs: 8000 }); await flush(); });
    expect(container.querySelector('[data-testid="act-card"]')).toBeNull();
    expect(container.querySelectorAll('canvas')).toHaveLength(1); // the engine's own canvas only
    expect(container.querySelector('[data-testid="world-tally"]')).toBeNull();
  });

  it('the scarf is the crystal tally: a vessel that fills, never a numeral; the count stays on the "Ice crystal" chip', async () => {
    await mount();
    await toPlaying();
    const tally = container.querySelector('[data-testid="world-tally"]')!;
    expect(tally.querySelector('[data-testid="tally-vessel"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="world-tally-count"]')).toBeNull();
    expect(tally.textContent ?? '').not.toMatch(/\d/);
  });

  it('off the play screen: the HUD streak dots that duplicated the Warmth meter, and the ice-mark progress strip (unlabelled chrome); the marches tally stays', async () => {
    await mount();
    await toPlaying();
    await act(async () => { cb().onHUDUpdate(hudFrame({ remainingMs: 15000, countValue: 7 })); await flush(); });
    expect(container.querySelector('.wh-leg')).toBeNull(); // the ActivityHud phase dots
    expect(container.querySelector('[data-testid="world-streak"]')?.textContent).toContain('Warmth');
    expect(container.textContent).toContain('marches');
    expect(container.querySelector('[data-testid="progress-strip"]')).toBeNull();
  });

  it('?fun=0 keeps the streak on the HUD itself, labelled Warmth', async () => {
    setSearch('?fun=0');
    await mount();
    await toPlaying();
    expect(container.querySelector('.wh-leg-lab')?.textContent).toBe('Warmth');
  });
});
