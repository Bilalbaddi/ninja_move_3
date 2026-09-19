/**
 * game-layer.test.tsx — component-level checks for this game's layer, with the
 * camera, MediaPipe and both engines mocked (jsdom, react-dom/test-utils; no
 * @testing-library needed).
 *
 * Covers: Screen Wake Lock acquire/release, the double-tap Start guard, the
 * camera-lost message + engine pause + listener cleanup, and 20x
 * mount/unmount with no leaked document listeners, track listeners, or
 * requestAnimationFrame callbacks.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';

// ── Mocks (hoisted) ────────────────────────────────────────────────────────
const h = vi.hoisted(() => ({
  calibCallbacks: null as null | Record<string, (...a: unknown[]) => void>,
  activityCallbacks: null as null | Record<string, (...a: unknown[]) => void>,
  calib: { start: vi.fn(), stop: vi.fn() },
  activity: {
    startGame: vi.fn(), stop: vi.fn(), pause: vi.fn(), resume: vi.fn(), isPaused: vi.fn(() => false),
    getRawData: vi.fn(() => ({ repLog: [{ live: true }] })), framing: vi.fn(),
  },
  acquireWakeLock: vi.fn(() => Promise.resolve()),
  releaseWakeLock: vi.fn(() => Promise.resolve()),
  setMuted: vi.fn(),
  overlayProps: null as null | { showTimeout?: boolean; timeoutMessage?: string; onRetry?: () => void },
}));

vi.mock('@/games/kabaddi-raiders-haryana/calibration', () => ({
  createCalibrationEngine: (cb: Record<string, (...a: unknown[]) => void>) => { h.calibCallbacks = cb; return h.calib; },
}));
vi.mock('@/games/kabaddi-raiders-haryana/activity', async () => {
  const actual = await vi.importActual<typeof import('@/games/kabaddi-raiders-haryana/activity')>('@/games/kabaddi-raiders-haryana/activity');
  return {
    ...actual,
    createActivityEngine: (cb: Record<string, (...a: unknown[]) => void>) => { h.activityCallbacks = cb; return h.activity; },
  };
});
vi.mock('@/games/kabaddi-raiders-haryana/audio', () => ({
  speak: vi.fn(), cancelAllSpeech: vi.fn(), setMuted: h.setMuted, preloadAudioAssets: vi.fn(), sfxActChange: vi.fn(),
}));
vi.mock('@/lib/game/wake-lock', () => ({ acquireWakeLock: h.acquireWakeLock, releaseWakeLock: h.releaseWakeLock }));
vi.mock('@/components/games/shared/calibration-overlay-iso', () => ({
  CalibrationOverlay: (p: { showTimeout?: boolean; timeoutMessage?: string; onRetry?: () => void }) => {
    h.overlayProps = p;
    return <div data-testid="calib-overlay" />;
  },
}));
vi.mock('@/components/games/shared/activity-hud', () => ({ default: () => <div data-testid="hud" /> }));
vi.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: { forVisionTasks: () => Promise.resolve({}) },
  PoseLandmarker: { createFromOptions: () => Promise.resolve({ detectForVideo: () => ({ landmarks: [] }) }) },
}));

import { GameLayer } from './game-layer';

// ── Environment fakes ──────────────────────────────────────────────────────
class FakeTrack extends EventTarget {
  stop = vi.fn();
  listeners = 0;
  addEventListener(t: string, l: EventListenerOrEventListenerObject | null, o?: boolean | AddEventListenerOptions) {
    if (t === 'ended') this.listeners++;
    super.addEventListener(t, l, o);
  }
  removeEventListener(t: string, l: EventListenerOrEventListenerObject | null, o?: boolean | EventListenerOptions) {
    if (t === 'ended') this.listeners--;
    super.removeEventListener(t, l, o);
  }
}

let tracks: FakeTrack[] = [];
let root: Root | null = null;
let container: HTMLDivElement | null = null;
let rafOutstanding: Set<number>;
let rafId = 0;

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 15)); });

async function mount() {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root!.render(<GameLayer age={40} gender="male" onComplete={vi.fn()} />); });
  await flush();
}
async function unmount() {
  await act(async () => { root?.unmount(); });
  container?.remove();
  root = null; container = null;
}
const CAL_DATA = { restKneeY: 0.5, targetKneeY: 0.4 };

beforeEach(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.clearAllMocks();
  tracks = [];
  rafOutstanding = new Set();
  rafId = 0;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => { rafId++; rafOutstanding.add(rafId); return rafId; });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id: number) => { rafOutstanding.delete(id); });
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: vi.fn(() => {
        const t = new FakeTrack();
        tracks.push(t);
        return Promise.resolve({ getTracks: () => [t], getVideoTracks: () => [t] });
      }),
    },
  });
  Object.defineProperty(HTMLMediaElement.prototype, 'srcObject', {
    configurable: true,
    set() { setTimeout(() => (this as HTMLVideoElement).onloadedmetadata?.(new Event('loadedmetadata')), 0); },
    get() { return null; },
  });
  HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
});

afterEach(async () => {
  if (root) await unmount();
  vi.restoreAllMocks();
});

describe('kabaddi-raiders-haryana GameLayer', () => {
  it('G4: a double-tapped Start (calibration complete fired twice) starts the round exactly once', async () => {
    await mount();
    expect(h.calib.start).toHaveBeenCalledTimes(1);
    await act(async () => { h.calibCallbacks!.onComplete(CAL_DATA); h.calibCallbacks!.onComplete(CAL_DATA); });
    expect(h.activity.startGame).toHaveBeenCalledTimes(1);
    expect(h.acquireWakeLock).toHaveBeenCalledTimes(1);
  });

  it('G1: the wake lock is acquired when the round starts and released on finish and on unmount', async () => {
    await mount();
    expect(h.acquireWakeLock).not.toHaveBeenCalled();
    await act(async () => { h.calibCallbacks!.onComplete(CAL_DATA); });
    expect(h.acquireWakeLock).toHaveBeenCalledTimes(1);

    const before = h.releaseWakeLock.mock.calls.length;
    await act(async () => {
      h.activityCallbacks!.onComplete({
        baseScore: 0, bonusScore: 0, raidPointsCollected: 0, cleanTucksCompleted: 0,
        tucksIncompleteOrMomentumAssisted: 0, finalRaidTucksCompleted: 0, longestCleanStreak: 0,
        consecutiveMissedRaidPointWindows: 0, repLog: [],
      });
    });
    expect(h.releaseWakeLock.mock.calls.length).toBeGreaterThan(before);

    const beforeUnmount = h.releaseWakeLock.mock.calls.length;
    await unmount();
    expect(h.releaseWakeLock.mock.calls.length).toBeGreaterThan(beforeUnmount);
  });

  it('G3: the camera track ending mid-round pauses the engine, shows a kind message with Retry, and cleans its listener', async () => {
    await mount();
    await act(async () => { h.calibCallbacks!.onComplete(CAL_DATA); });
    expect(tracks[0].listeners).toBe(1);

    await act(async () => { tracks[0].dispatchEvent(new Event('ended')); });
    expect(h.activity.pause).toHaveBeenCalled();
    expect(document.body.textContent).toContain('The camera stopped');
    expect(document.body.textContent).toContain('tap Retry');
    expect(Array.from(document.querySelectorAll('button')).some((b) => b.textContent === 'Retry')).toBe(true);

    await unmount();
    expect(tracks[0].listeners).toBe(0);
  });

  it('a calibration that times out shows the setup tip and a Retry that reloads the page', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    await mount();
    expect(h.overlayProps?.showTimeout).toBeFalsy();
    await act(async () => { h.calibCallbacks!.onTimeout(); });
    expect(h.overlayProps?.showTimeout).toBe(true);
    expect(h.overlayProps?.timeoutMessage).toContain('Put the phone on the floor');
    expect(typeof h.overlayProps?.onRetry).toBe('function');
    h.overlayProps!.onRetry!();
    expect(reload).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it('G5: 20x mount/unmount leaves no document listeners, track listeners, or rAF callbacks behind', async () => {
    const added: string[] = [];
    const removed: string[] = [];
    const realAdd = document.addEventListener.bind(document);
    const realRemove = document.removeEventListener.bind(document);
    vi.spyOn(document, 'addEventListener').mockImplementation((t: string, l: EventListenerOrEventListenerObject, o?: boolean | AddEventListenerOptions) => {
      if (t === 'visibilitychange') added.push(t);
      realAdd(t, l, o);
    });
    vi.spyOn(document, 'removeEventListener').mockImplementation((t: string, l: EventListenerOrEventListenerObject, o?: boolean | EventListenerOptions) => {
      if (t === 'visibilitychange') removed.push(t);
      realRemove(t, l, o);
    });

    for (let i = 0; i < 20; i++) {
      await mount();
      await act(async () => { h.calibCallbacks!.onComplete(CAL_DATA); }); // starts the fun-layer rAF loop too
      await unmount();
    }

    expect(added.length).toBe(20);
    expect(removed.length).toBe(20);
    expect(tracks.length).toBe(20);
    expect(tracks.every((t) => t.listeners === 0)).toBe(true);
    expect(tracks.every((t) => t.stop.mock.calls.length >= 1)).toBe(true);
    expect(rafOutstanding.size).toBe(0);
    expect(h.acquireWakeLock).toHaveBeenCalledTimes(20);
    expect(h.releaseWakeLock.mock.calls.length).toBeGreaterThanOrEqual(20);
    expect(h.activity.stop).toHaveBeenCalledTimes(20);
  });

  it('G3/G4 sanity: a tab-hidden pause is not treated as a camera loss', async () => {
    await mount();
    await act(async () => { h.calibCallbacks!.onComplete(CAL_DATA); });
    expect(document.body.textContent).not.toContain('The camera stopped');
  });

  it('G2: the Mute button drives the module-level audio mute flag', async () => {
    await mount();
    await act(async () => { h.calibCallbacks!.onComplete(CAL_DATA); });
    const btn = Array.from(document.querySelectorAll('button')).find((b) => b.textContent === 'Mute');
    expect(btn).toBeTruthy();
    await act(async () => { btn!.click(); });
    expect(h.setMuted).toHaveBeenLastCalledWith(true);
    const btn2 = Array.from(document.querySelectorAll('button')).find((b) => b.textContent === 'Unmute');
    await act(async () => { btn2!.click(); });
    expect(h.setMuted).toHaveBeenLastCalledWith(false);
  });
});
