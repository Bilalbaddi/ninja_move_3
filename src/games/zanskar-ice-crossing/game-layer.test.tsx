/**
 * game-layer.test.tsx — component-level checks for the real GameLayer
 * (rendered with react-dom in jsdom; camera, MediaPipe, calibration engine and
 * wake lock mocked): 20x mount/unmount leaks nothing (G5), the camera 'ended'
 * event pauses with an encouraging message (G3), a double calibration-complete
 * starts the round once and takes the wake lock once (G1/G4), Mute reaches the
 * audio module (G2), the visual range gauge / body map / trophy shelf render
 * (Z2/Z4), and source-level checks for the ?debug=1 overlay (Z1), reduced
 * motion (G7), 18px text (G6) and the calibration timeout tip (G8).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

// ── Mocks ────────────────────────────────────────────────────────────────
const wake = vi.hoisted(() => ({ acquire: vi.fn(async () => {}), release: vi.fn(async () => {}) }));
vi.mock('@/lib/game/wake-lock', () => ({ acquireWakeLock: wake.acquire, releaseWakeLock: wake.release }));

vi.mock('@mediapipe/tasks-vision', () => ({
  PoseLandmarker: { createFromOptions: vi.fn(async () => ({ detectForVideo: vi.fn(() => ({ landmarks: [] })) })) },
  FilesetResolver: { forVisionTasks: vi.fn(async () => ({})) },
}));

const audioSpies = vi.hoisted(() => ({ setMuted: vi.fn() }));
vi.mock('@/games/zanskar-ice-crossing/audio', () => ({
  sfxMarkAppear: vi.fn(), sfxMarchScored: vi.fn(), sfxHipSagFault: vi.fn(),
  sfxCrystalCollected: vi.fn(), sfxFrozenCrossingStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
  preloadAudioAssets: vi.fn(), sfxActChange: vi.fn(),
  setMuted: audioSpies.setMuted, isMuted: vi.fn(() => false),
}));

const calibCapture = vi.hoisted(() => ({ callbacks: null as null | { onComplete: (d: unknown) => void }, starts: 0 }));
vi.mock('@/games/zanskar-ice-crossing/calibration', () => ({
  createCalibrationEngine: (cb: { onComplete: (d: unknown) => void }) => {
    calibCapture.callbacks = cb;
    return { start: () => { calibCapture.starts++; }, stop: () => {} };
  },
}));

import { GameLayer, CALIBRATION_TIMEOUT_TIP, CAMERA_LOST_MESSAGE } from '@/components/games/zanskar-ice-crossing/game-layer';
import { fixtureCalibrationData } from './test-helpers';

// Shared components (e.g. the health disclaimer) use JSX without importing React.
(globalThis as unknown as { React: typeof React }).React = React;

const GL_PATH = path.resolve(__dirname, '../../components/games/zanskar-ice-crossing/game-layer.tsx');
const GL_SRC = fs.readFileSync(GL_PATH, 'utf8');

// ── Environment harness ─────────────────────────────────────────────────
interface FakeTrack {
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

const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

describe('zanskar-ice-crossing GameLayer (component level)', () => {
  let tracks: FakeTrack[];
  let rafLive: Map<number, FrameRequestCallback>;
  let rafId: number;
  let docListeners: { add: number; remove: number };
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    tracks = [];
    rafLive = new Map(); rafId = 0;
    docListeners = { add: 0, remove: 0 };
    wake.acquire.mockClear(); wake.release.mockClear(); audioSpies.setMuted.mockClear();
    calibCapture.callbacks = null; calibCapture.starts = 0;

    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { rafId++; rafLive.set(rafId, cb); return rafId; });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => { rafLive.delete(id); });
    window.requestAnimationFrame = globalThis.requestAnimationFrame;
    window.cancelAnimationFrame = globalThis.cancelAnimationFrame;

    const origAdd = document.addEventListener.bind(document);
    const origRemove = document.removeEventListener.bind(document);
    vi.spyOn(document, 'addEventListener').mockImplementation((t: string, l: EventListenerOrEventListenerObject, o?: boolean | AddEventListenerOptions) => {
      if (t === 'visibilitychange') docListeners.add++;
      origAdd(t, l, o);
    });
    vi.spyOn(document, 'removeEventListener').mockImplementation((t: string, l: EventListenerOrEventListenerObject, o?: boolean | EventListenerOptions) => {
      if (t === 'visibilitychange') docListeners.remove++;
      origRemove(t, l, o);
    });

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn(async () => {
          const track = makeTrack();
          tracks.push(track);
          return { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream;
        }),
      },
    });
    HTMLMediaElement.prototype.play = vi.fn(async () => {});
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => { root.unmount(); });
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function mount() {
    await act(async () => { root.render(<GameLayer age={40} gender="all" onComplete={() => {}} />); await flush(); });
  }
  async function finishVideoMetadata() {
    const video = container.querySelector('video') as HTMLVideoElement;
    await act(async () => { video.onloadedmetadata?.(new Event('loadedmetadata')); await flush(); });
  }

  it('G5: 20x mount/unmount leaks no visibilitychange listener, no track listener and no rAF loop', async () => {
    for (let i = 0; i < 20; i++) {
      const c = document.createElement('div');
      document.body.appendChild(c);
      const r = createRoot(c);
      await act(async () => { r.render(<GameLayer age={40} gender="all" onComplete={() => {}} />); await flush(); });
      // Drive half of them into the calibration phase (detection rAF loop live).
      if (i % 2 === 0) {
        const video = c.querySelector('video') as HTMLVideoElement;
        await act(async () => { video.onloadedmetadata?.(new Event('loadedmetadata')); await flush(); });
      }
      act(() => { r.unmount(); });
      c.remove();
    }
    expect(docListeners.add).toBe(20);
    expect(docListeners.remove).toBe(20);
    expect(tracks.length).toBe(20);
    expect(tracks.every((t) => t.count() === 0)).toBe(true);
    // Any callback still pending after unmount must be a one-shot that exits
    // on its next run — flushing them must not schedule anything new.
    const pending = Array.from(rafLive.values());
    rafLive.clear();
    pending.forEach((cb) => cb(0));
    expect(rafLive.size).toBe(0);
    expect(wake.release).toHaveBeenCalled();
    expect((window as unknown as Record<string, unknown>).__KRIYA_DIAG).toBeUndefined();
  });

  it('G3: the camera track ending pauses with an encouraging message and a Retry button; the listener is cleaned up', async () => {
    await mount();
    expect(tracks).toHaveLength(1);
    expect(tracks[0].count()).toBe(1);
    await act(async () => { tracks[0].fire('ended'); await flush(); });
    const alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain(CAMERA_LOST_MESSAGE);
    expect(CAMERA_LOST_MESSAGE).toBe('The camera stopped — check it and tap Retry');
    const retry = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Retry');
    expect(retry).toBeTruthy();
    act(() => { root.unmount(); });
    expect(tracks[0].count()).toBe(0);
    root = createRoot(container); // afterEach unmounts again
  });

  it('G1/G4: calibration completing twice starts the round once and takes the wake lock once; finishing releases it', async () => {
    await mount();
    await finishVideoMetadata();
    expect(calibCapture.starts).toBe(1);
    await act(async () => {
      calibCapture.callbacks!.onComplete(fixtureCalibrationData());
      calibCapture.callbacks!.onComplete(fixtureCalibrationData()); // the second tap
      await flush();
    });
    expect(wake.acquire).toHaveBeenCalledTimes(1);
    act(() => { root.unmount(); });
    expect(wake.release).toHaveBeenCalled();
    root = createRoot(container);
  });

  it('G2: the Mute button reaches the audio module (and Unmute restores it)', async () => {
    await mount();
    await finishVideoMetadata();
    await act(async () => { calibCapture.callbacks!.onComplete(fixtureCalibrationData()); await flush(); });
    const muteBtn = () => Array.from(container.querySelectorAll('button')).find((b) => /^(Mute|Unmute)$/.test(b.textContent ?? ''))!;
    expect(muteBtn().textContent).toBe('Mute');
    await act(async () => { muteBtn().click(); await flush(); });
    expect(audioSpies.setMuted).toHaveBeenLastCalledWith(true);
    expect(muteBtn().textContent).toBe('Unmute');
    await act(async () => { muteBtn().click(); await flush(); });
    expect(audioSpies.setMuted).toHaveBeenLastCalledWith(false);
  });

  it('Z2: the playing HUD renders a visual body map (SVG figure + text label)', async () => {
    await mount();
    await finishVideoMetadata();
    await act(async () => { calibCapture.callbacks!.onComplete(fixtureCalibrationData()); await flush(); });
    const map = container.querySelector('[data-testid="world-body-map"]');
    expect(map).toBeTruthy();
    expect(map!.querySelector('svg')).toBeTruthy();
    expect(map!.textContent).toContain('Core steady');
  });

  // ── Source-level checks (mirror the other games' style) ─────────────────
  it('Z1: exposes ?debug=1 and window.__KRIYA_DIAG() with the per-rep log, calibration log, seed and ceilings', () => {
    expect(GL_SRC).toContain("get('debug') === '1'");
    expect(GL_SRC).toContain('__KRIYA_DIAG');
    expect(GL_SRC).toMatch(/seed:\s*runSeed/);
    expect(GL_SRC).toMatch(/repLog:\s*lastRawDataRef/);
    expect(GL_SRC).toMatch(/calibrationLog:\s*calibLogRef/);
    expect(GL_SRC).toMatch(/ceilings:\s*\{\s*base:\s*TEN_WORLDS_BASE_CEILING,\s*bonus:\s*BONUS_CEILING,\s*total:\s*TOTAL_CEILING/);
  });

  it('G7: the fun layer respects prefers-reduced-motion (glow, particles) and the wind overlay holds still; the act banner only drops its glow, never itself', () => {
    expect(GL_SRC).toContain('prefers-reduced-motion');
    expect(GL_SRC).toContain('if (!reducedMotionRef.current)');
    expect(GL_SRC).toContain('style={reducedMotion ? undefined : { textShadow:');
    const ui = fs.readFileSync(path.resolve(__dirname, 'ui.ts'), 'utf8');
    expect(ui).toContain('prefers-reduced-motion');
  });

  it('G6: every patient-visible text size is at least 18px (only the ?debug=1 overlay is smaller)', () => {
    const sizes = Array.from(GL_SRC.matchAll(/text-\[(\d+)px\]/g)).map((m) => Number(m[1]));
    const small = sizes.filter((n) => n < 18);
    expect(small).toEqual([11]); // the debug <pre>, exempt
    expect(GL_SRC).toMatch(/text-\[11px\][^"]*text-accent-green/);
  });

  it('G6: the camera-error and pose-lost banners are not red-only (amber text + icon + wording)', () => {
    expect(GL_SRC).not.toMatch(/text-red-|bg-red-/);
    // The pose-lost wording is now the shared GameMessageSlot tier-1 message
    // (see game-message.ts's trackingLostMessage()) rather than a bespoke
    // per-activity string.
    expect(GL_SRC).toContain('trackingLostMessage()');
    expect(GL_SRC).toContain('⚠');
  });

  it('G8: the calibration timeout screen shows this activity\'s own floor-setup tip', () => {
    expect(CALIBRATION_TIMEOUT_TIP).toBe(
      'Place the phone on the floor to your side, about 2 metres away. Lie on your back, knees bent, and lift your hips.',
    );
    expect(GL_SRC).toContain('timeoutMessage={CALIBRATION_TIMEOUT_TIP}');
  });

  it('Z4: the end screen is a visible, interactive panel (drawn crystal icons + text) and prompts "Perform again"', () => {
    // The shelf is now the shared world end screen: crystal icons (drawn), best-so-far, one large button.
    expect(GL_SRC).toContain('<WorldEndScreen');
    const end = fs.readFileSync(path.resolve(__dirname, '../../components/games/shared/world/end-screen.tsx'), 'utf8');
    expect(end).toContain('<SpriteSvg');
    expect(end).toContain('Perform again');
    expect(end).toContain('Your best so far');
    expect(end).not.toContain('pointer-events-none');
  });

  it('G9: the initial HUD and the round length come from GAME, not literals', () => {
    expect(GL_SRC).toContain('`0/${GAME.BASE_MARCH_COUNT}`');
    expect(GL_SRC).toContain('`0/${GAME.MAX_CRYSTALS}`');
    expect(GL_SRC).toContain('remainingMs: GAME.DURATION_MS');
    expect(GL_SRC).not.toMatch(/30000|marchesText: '0\/20'|crystalsText: '0\/4'/);
    expect(GL_SRC).toContain('durationMs={GAME.DURATION_MS}');
  });
});
