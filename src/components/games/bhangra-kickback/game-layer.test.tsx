/**
 * game-layer.test.tsx — component-level lifecycle: mount/unmount x20 in jsdom
 * with the camera, MediaPipe and the shared overlays mocked. Asserts no leaked
 * document listeners, no outstanding rAF, no leaked track listeners, and that
 * the wake lock is released on every cleanup (acquire-on-round-start is asserted at source level in games/bhangra-kickback/hardening.test.ts).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';

const wake = vi.hoisted(() => ({ acquire: vi.fn(async () => {}), release: vi.fn(async () => {}) }));
vi.mock('@/lib/game/wake-lock', () => ({ acquireWakeLock: wake.acquire, releaseWakeLock: wake.release }));
vi.mock('@/components/games/shared/calibration-overlay-iso', () => ({ CalibrationOverlay: () => null }));
vi.mock('@/components/games/shared/activity-hud', () => ({ default: () => null }));
vi.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: { forVisionTasks: async () => ({}) },
  PoseLandmarker: { createFromOptions: async () => ({ detectForVideo: () => ({ landmarks: [] }) }) },
}));

import { GameLayer } from './game-layer';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface Tracker {
  docAdds: Map<string, number>; docRemoves: Map<string, number>;
  trackAdds: number; trackRemoves: number;
  rafOutstanding: Set<number>;
}

function install(): { t: Tracker; restore: () => void; endTrack: () => void } {
  const t: Tracker = { docAdds: new Map(), docRemoves: new Map(), trackAdds: 0, trackRemoves: 0, rafOutstanding: new Set() };
  const origAdd = document.addEventListener.bind(document);
  const origRemove = document.removeEventListener.bind(document);
  const origRaf = window.requestAnimationFrame;
  const origCaf = window.cancelAnimationFrame;
  document.addEventListener = ((type: string, ...rest: unknown[]) => {
    if (type === 'visibilitychange') t.docAdds.set(type, (t.docAdds.get(type) ?? 0) + 1);
    return (origAdd as (...a: unknown[]) => void)(type, ...rest);
  }) as typeof document.addEventListener;
  document.removeEventListener = ((type: string, ...rest: unknown[]) => {
    if (type === 'visibilitychange') t.docRemoves.set(type, (t.docRemoves.get(type) ?? 0) + 1);
    return (origRemove as (...a: unknown[]) => void)(type, ...rest);
  }) as typeof document.removeEventListener;
  window.requestAnimationFrame = ((cb: FrameRequestCallback) => {
    const id = origRaf.call(window, (ts) => { t.rafOutstanding.delete(id); cb(ts); });
    t.rafOutstanding.add(id);
    return id;
  }) as typeof window.requestAnimationFrame;
  window.cancelAnimationFrame = ((id: number) => { t.rafOutstanding.delete(id); origCaf.call(window, id); }) as typeof window.cancelAnimationFrame;

  let endedHandlers: (() => void)[] = [];
  const track = {
    stop: vi.fn(),
    addEventListener: (type: string, h: () => void) => { if (type === 'ended') { t.trackAdds++; endedHandlers.push(h); } },
    removeEventListener: (type: string, h: () => void) => {
      if (type === 'ended') { t.trackRemoves++; endedHandlers = endedHandlers.filter((x) => x !== h); }
    },
  };
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: vi.fn(async () => stream) },
  });
  const ctxStub = createFakeCanvasContext();
  const origGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = (() => ctxStub) as unknown as typeof origGetContext;
  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = (async () => {}) as typeof origPlay;

  return {
    t,
    endTrack: () => { [...endedHandlers].forEach((h) => h()); },
    restore: () => {
      document.addEventListener = origAdd as typeof document.addEventListener;
      document.removeEventListener = origRemove as typeof document.removeEventListener;
      window.requestAnimationFrame = origRaf;
      window.cancelAnimationFrame = origCaf;
      HTMLCanvasElement.prototype.getContext = origGetContext;
      HTMLMediaElement.prototype.play = origPlay;
    },
  };
}

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

describe('bhangra-kickback GameLayer lifecycle', () => {
  afterEach(() => { vi.clearAllMocks(); });

  it('20x mount/unmount leaves no leaked document listeners, track listeners or animation frames', async () => {
    const h = install();
    try {
      for (let i = 0; i < 20; i++) {
        const host = document.createElement('div');
        document.body.appendChild(host);
        const root = createRoot(host);
        await act(async () => { root.render(<GameLayer age={40} gender="female" onComplete={() => {}} />); });
        await flush();
        // Let init() reach the camera-metadata wait, then finish it.
        const video = host.querySelector('video') as HTMLVideoElement;
        Object.defineProperty(video, 'videoWidth', { configurable: true, value: 640 });
        Object.defineProperty(video, 'videoHeight', { configurable: true, value: 480 });
        await act(async () => { video.onloadedmetadata?.(new Event('loadedmetadata')); });
        await flush();
        await act(async () => { root.unmount(); });
        host.remove();
      }
      expect(h.t.docAdds.get('visibilitychange')).toBe(20);
      expect(h.t.docRemoves.get('visibilitychange')).toBe(20);
      expect(h.t.trackAdds).toBe(h.t.trackRemoves);
      expect(h.t.trackAdds).toBeGreaterThan(0);
      expect(h.t.rafOutstanding.size).toBe(0);
      // Wake lock is only taken once a round starts, and released on every cleanup.
      expect(wake.acquire).not.toHaveBeenCalled();
      expect(wake.release.mock.calls.length).toBeGreaterThanOrEqual(20);
    } finally {
      h.restore();
    }
  }, 30_000);

  it('a camera track that ends shows an encouraging Retry message, not a red-only error', async () => {
    const h = install();
    try {
      const host = document.createElement('div');
      document.body.appendChild(host);
      const root = createRoot(host);
      await act(async () => { root.render(<GameLayer age={40} gender="female" onComplete={() => {}} />); });
      await flush();
      await flush();
      await act(async () => { h.endTrack(); });
      expect(host.textContent).toContain('The camera stopped');
      expect(host.textContent).toContain('Retry');
      expect(host.innerHTML).not.toContain('text-red-400');
      await act(async () => { root.unmount(); });
      expect(h.t.trackAdds).toBe(h.t.trackRemoves);
      host.remove();
    } finally {
      h.restore();
    }
  });
});
