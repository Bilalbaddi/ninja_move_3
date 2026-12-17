/**
 * layer-env.ts — the jsdom environment the Zanskar play-screen component tests share: a fake
 * camera (with 'ended'-able tracks), a stubbed rAF that never runs on its own, counted
 * visibilitychange listeners, and a null canvas context. Not a test file (not matched by the
 * vitest include) — imported only by this folder's *.test.tsx / *.test.ts files, which keep
 * their own vi.mock() calls (mocks must be hoisted in the test file itself).
 */
import { vi } from 'vitest';
import React from 'react';

// Shared components (e.g. the health disclaimer) use JSX without importing React.
(globalThis as unknown as { React: typeof React }).React = React;

export interface FakeTrack {
  listeners: Map<string, Set<() => void>>;
  addEventListener: (t: string, f: () => void) => void;
  removeEventListener: (t: string, f: () => void) => void;
  stop: () => void;
  fire: (t: string) => void;
  count: () => number;
}

function makeTrack(): FakeTrack {
  const listeners = new Map<string, Set<() => void>>();
  return {
    listeners,
    addEventListener: (t, f) => { if (!listeners.has(t)) listeners.set(t, new Set()); listeners.get(t)!.add(f); },
    removeEventListener: (t, f) => { listeners.get(t)?.delete(f); },
    stop: () => {},
    fire: (t) => { Array.from(listeners.get(t) ?? []).forEach((f) => f()); },
    count: () => Array.from(listeners.values()).reduce((n, s) => n + s.size, 0),
  };
}

export interface LayerEnv {
  tracks: FakeTrack[];
  rafLive: Map<number, FrameRequestCallback>;
  docListeners: { add: number; remove: number };
}

export const flush = async (): Promise<void> => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

/** Call from beforeEach. Undo with `vi.restoreAllMocks(); vi.unstubAllGlobals(); setSearch('')`. */
export function installLayerEnv(): LayerEnv {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const env: LayerEnv = { tracks: [], rafLive: new Map(), docListeners: { add: 0, remove: 0 } };
  let rafId = 0;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { rafId++; env.rafLive.set(rafId, cb); return rafId; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => { env.rafLive.delete(id); });
  window.requestAnimationFrame = globalThis.requestAnimationFrame;
  window.cancelAnimationFrame = globalThis.cancelAnimationFrame;

  const origAdd = document.addEventListener.bind(document);
  const origRemove = document.removeEventListener.bind(document);
  vi.spyOn(document, 'addEventListener').mockImplementation((t: string, l: EventListenerOrEventListenerObject, o?: boolean | AddEventListenerOptions) => {
    if (t === 'visibilitychange') env.docListeners.add++;
    origAdd(t, l, o);
  });
  vi.spyOn(document, 'removeEventListener').mockImplementation((t: string, l: EventListenerOrEventListenerObject, o?: boolean | EventListenerOptions) => {
    if (t === 'visibilitychange') env.docListeners.remove++;
    origRemove(t, l, o);
  });

  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: vi.fn(async () => {
        const track = makeTrack();
        env.tracks.push(track);
        return { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream;
      }),
    },
  });
  HTMLMediaElement.prototype.play = vi.fn(async () => {});
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;
  return env;
}

/** `?fun=0` and friends — the kill switch reads `window.location.search` on mount. */
export function setSearch(search: string): void {
  window.history.replaceState({}, '', `/${search}`);
}

/** A HUD update with every field the engine sends, overridable. */
export function hudFrame(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    timerText: '20s', marchesText: '0/20', streakText: '0', crystalsText: '0/4', frozenCrossingActive: false,
    remainingMs: 20000, countValue: 0, countTotal: 20, streakLit: 0, streakSize: 5, bonusCount: 0,
    liveLiftFrac: null, activeSide: null, hipLineDown: false, kneesSwapped: false,
    ...over,
  };
}
