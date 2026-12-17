/**
 * intro-gate.test.ts — the run-start line ("Hips up. Let's cross.") speaks once per session,
 * gated under `kriya:zanskar-ice-crossing:intro-seen` in try/catch, and not on a second run.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { flush, installLayerEnv, setSearch } from './layer-env';

vi.mock('@/lib/game/wake-lock', () => ({ acquireWakeLock: vi.fn(async () => {}), releaseWakeLock: vi.fn(async () => {}) }));
vi.mock('@mediapipe/tasks-vision', () => ({
  PoseLandmarker: { createFromOptions: vi.fn(async () => ({ detectForVideo: vi.fn(() => ({ landmarks: [] })) })) },
  FilesetResolver: { forVisionTasks: vi.fn(async () => ({})) },
}));
const audio = vi.hoisted(() => ({ speak: vi.fn() }));
vi.mock('@/games/zanskar-ice-crossing/audio', () => ({
  sfxMarkAppear: vi.fn(), sfxMarchScored: vi.fn(), sfxHipSagFault: vi.fn(),
  sfxCrystalCollected: vi.fn(), sfxFrozenCrossingStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: audio.speak, cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
  preloadAudioAssets: vi.fn(), sfxActChange: vi.fn(), setMuted: vi.fn(), isMuted: vi.fn(() => false),
}));
const calib = vi.hoisted(() => ({ cb: null as null | { onComplete: (d: unknown) => void } }));
vi.mock('@/games/zanskar-ice-crossing/calibration', () => ({
  createCalibrationEngine: (cb: { onComplete: (d: unknown) => void }) => { calib.cb = cb; return { start: () => {}, stop: () => {} }; },
}));

import { GameLayer, INTRO_SEEN_KEY, claimRunStartLine } from '../game-layer';
import { ZANSKAR_VOICE_LINES } from '@/config/games/zanskar-ice-crossing.narrative';
import { fixtureCalibrationData } from '@/games/zanskar-ice-crossing/test-helpers';

const runStartSpoken = (): number => audio.speak.mock.calls.filter((c) => c[0] === ZANSKAR_VOICE_LINES.runStart).length;

describe('intro-gate — the run-start line, once per session', () => {
  beforeEach(() => {
    installLayerEnv();
    setSearch('');
    window.sessionStorage.clear();
    audio.speak.mockClear();
  });
  afterEach(() => { setSearch(''); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  async function oneRun(): Promise<void> {
    const c = document.createElement('div');
    document.body.appendChild(c);
    const r = createRoot(c);
    await act(async () => { r.render(React.createElement(GameLayer, { age: 40, gender: 'all', onComplete: () => {} })); await flush(); });
    const video = c.querySelector('video') as HTMLVideoElement;
    await act(async () => { video.onloadedmetadata?.(new Event('loadedmetadata')); await flush(); });
    await act(async () => { calib.cb!.onComplete(fixtureCalibrationData()); await flush(); });
    act(() => { r.unmount(); });
    c.remove();
  }

  it('the key and the line are the specified ones', () => {
    expect(INTRO_SEEN_KEY).toBe('kriya:zanskar-ice-crossing:intro-seen');
    expect(ZANSKAR_VOICE_LINES.runStart).toBe("Hips up. Let's cross.");
  });

  it('speaks on the first run of a session and not on the second', async () => {
    await oneRun();
    expect(runStartSpoken()).toBe(1);
    expect(window.sessionStorage.getItem(INTRO_SEEN_KEY)).toBe('1');
    await oneRun();
    expect(runStartSpoken()).toBe(1);
  });

  it('a fresh session speaks it again', async () => {
    await oneRun();
    window.sessionStorage.clear();
    await oneRun();
    expect(runStartSpoken()).toBe(2);
  });

  it('never speaks with ?fun=0 (it is narration, not a cue)', async () => {
    setSearch('?fun=0');
    await oneRun();
    expect(runStartSpoken()).toBe(0);
  });

  it('claimRunStartLine: true once, then false; storage that throws is silent, never a crash', () => {
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); } };
    expect(claimRunStartLine(storage)).toBe(true);
    expect(claimRunStartLine(storage)).toBe(false);
    const throwing = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(() => claimRunStartLine(throwing)).not.toThrow();
    expect(claimRunStartLine(throwing)).toBe(false);
    expect(claimRunStartLine(null)).toBe(false);
  });
});
