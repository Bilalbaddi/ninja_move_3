/**
 * hardening.test.tsx — audit-gap fixes for The Nagada Duel: mute silences
 * everything, double-start idempotence, camera-lost handling, mount/unmount
 * leak check, and copy tied to the timing constants.
 */
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';

const wake = vi.hoisted(() => ({ acquire: vi.fn(async () => {}), release: vi.fn(async () => {}) }));
vi.mock('@/lib/game/wake-lock', () => ({ acquireWakeLock: wake.acquire, releaseWakeLock: wake.release }));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { GAME } from './activity';
import { makeActivityHarness, driveRound, cleanPerformerFrame, fixtureCalibrationData } from './test-helpers';
import type { RawGameData } from './types';
import { GameLayer } from '@/components/games/nagada-duel/game-layer';

// Some shared components use the classic JSX runtime without importing React.
(globalThis as unknown as Record<string, unknown>).React = React;

// ── G2: mute silences everything (real audio.ts, no mock) ────────────────
describe('audio mute', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

  it('setMuted(true) blocks every tone, chime and speech call; unmuting restores them', async () => {
    const oscillators = vi.fn();
    class FakeCtx {
      state = 'running'; currentTime = 0; destination = {};
      createOscillator() { oscillators(); return { type: '', frequency: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {}, start() {}, stop() {} }; }
      createGain() { return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
      resume() { return Promise.resolve(); }
    }
    const spoken = vi.fn();
    const cancel = vi.fn();
    vi.stubGlobal('AudioContext', FakeCtx);
    (window as unknown as Record<string, unknown>).AudioContext = FakeCtx;
    (window as unknown as Record<string, unknown>).speechSynthesis = { speak: spoken, cancel };
    vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} });
    vi.resetModules();
    const audio = await import('./audio');
    vi.useFakeTimers();
    try {
      audio.setMuted(true);
      expect(cancel).toHaveBeenCalled(); // muting cancels in-flight speech
      audio.sfxLowCue(); audio.sfxHighCue(); audio.sfxDecoyCue(); audio.sfxCorrectAnswer();
      audio.sfxWrongAnswer(); audio.sfxEmberCollected(); audio.sfxStormStart();
      audio.playCalibrationBeep(); audio.playRisingTone(); audio.playCompleteChime(); audio.playCountdownTick();
      audio.speak('hello', 'high'); audio.speak('again', 'normal');
      vi.advanceTimersByTime(2000);
      expect(oscillators).not.toHaveBeenCalled();
      expect(spoken).not.toHaveBeenCalled();

      audio.setMuted(false);
      audio.sfxCorrectAnswer();
      audio.speak('hello', 'high');
      vi.advanceTimersByTime(2000);
      expect(oscillators).toHaveBeenCalled();
      expect(spoken).toHaveBeenCalled();
    } finally { vi.useRealTimers(); }
  });
});

// ── G4: double-tap Start ─────────────────────────────────────────────────
describe('startGame idempotence', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); });

  it('a second startGame() during a round changes nothing: same rawData and repLog as a single start', () => {
    clock = installFakeClock(0);
    const single = makeActivityHarness();
    driveRound(clock, single, (t) => cleanPerformerFrame(t));
    const rawSingle = single.onComplete.mock.calls[0][0] as RawGameData;
    clock.restore();

    clock = installFakeClock(0);
    const dbl = makeActivityHarness();
    const startSpy = vi.spyOn(dbl.engine, 'startGame');
    dbl.engine.startGame(fixtureCalibrationData());
    dbl.engine.startGame(fixtureCalibrationData()); // the double tap
    expect(startSpy).toHaveBeenCalledTimes(2);
    for (let t = 0; t <= 35000; t += 20) {
      if (dbl.onComplete.mock.calls.length > 0) break;
      clock.advance(20);
      dbl.feed(cleanPerformerFrame(t));
      if (t === 9000) dbl.engine.startGame(fixtureCalibrationData()); // and a late one, mid-round
    }
    expect(dbl.onComplete).toHaveBeenCalledTimes(1);
    const rawDouble = dbl.onComplete.mock.calls[0][0] as RawGameData;
    expect(rawDouble).toEqual(rawSingle);
    expect(rawDouble.repLog).toEqual(rawSingle.repLog);
    expect(rawDouble.liveCuesAnswered).toBe(rawSingle.liveCuesAnswered);
  });

  it('the engine can still be started again after a round has ended', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    h.engine.startGame(fixtureCalibrationData());
    expect(h.isLooping()).toBe(true);
    h.engine.stop();
  });
});

// ── G9: patient copy derives from / is tied to the constants ─────────────
describe('copy is tied to timing constants', () => {
  it('config copy names the real round length and storm length', () => {
    const cfg = fs.readFileSync(path.resolve(__dirname, '../../config/games/nagada-duel.config.ts'), 'utf8');
    const roundS = GAME.DURATION_MS / 1000;
    const stormS = (GAME.STORM_END_MS - GAME.STORM_START_MS) / 1000;
    for (const m of Array.from(cfg.matchAll(/(\d+)[ -]seconds?\b/g))) {
      expect([roundS, stormS]).toContain(Number(m[1]));
    }
    for (const m of Array.from(cfg.matchAll(/(\d+)-second/g))) expect(Number(m[1])).toBe(stormS);
    expect(cfg).toContain(`${roundS} seconds`);
    expect(cfg).not.toMatch(/floor-based game/);
  });

  it('report adapter has no hard-coded duration literal and no game/play wording', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../../components/games/nagada-duel/report-adapter.ts'), 'utf8');
    expect(src).not.toMatch(/'[^']*\b30-second/);
    expect(src).toContain('Perform again and lock it in');
    expect(src).toContain('More activities');
  });

  it('game-layer patient text is at least 18px', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../../components/games/nagada-duel/game-layer.tsx'), 'utf8');
    const small = Array.from(src.matchAll(/text-\[(\d+)px\]/g)).map((m) => Number(m[1])).filter((n) => n < 18);
    // Only the ?debug=1 overlay (11px) is exempt.
    expect(small).toEqual([11]);
  });
});

// ── G3 / G5: component mount, camera loss, leak check ────────────────────
describe('GameLayer lifecycle', () => {
  beforeEach(() => {
    (globalThis as unknown as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    wake.acquire.mockClear(); wake.release.mockClear();
  });
  afterEach(() => { vi.restoreAllMocks(); });

  function fakeStream() {
    const track = new EventTarget() as EventTarget & { stop: () => void; kind: string };
    track.stop = () => {};
    track.kind = 'video';
    const stream = { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream;
    return { track, stream };
  }

  it('camera track ending mid-session shows an encouraging message with Retry, and the listener is cleaned up', async () => {
    const { track, stream } = fakeStream();
    const removed = vi.spyOn(track, 'removeEventListener');
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true, value: { getUserMedia: vi.fn().mockResolvedValue(stream) },
    });
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => { root.render(<GameLayer age={40} gender="m" onComplete={() => {}} />); });
    await act(async () => { await Promise.resolve(); });

    await act(async () => { track.dispatchEvent(new Event('ended')); });
    expect(host.textContent).toContain('The camera stopped — check it and tap Retry');
    expect(host.textContent).toContain('Retry');

    await act(async () => { root.unmount(); });
    expect(removed).toHaveBeenCalledWith('ended', expect.any(Function));
    host.remove();
  });

  it('20x mount/unmount leaves no leaked document listeners or animation frames', async () => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true, value: { getUserMedia: vi.fn().mockRejectedValue(new Error('denied')) },
    });
    const added = new Map<string, number>();
    const bump = (t: string, d: number) => added.set(t, (added.get(t) ?? 0) + d);
    const addSpy = vi.spyOn(document, 'addEventListener').mockImplementation(((t: string) => { bump(t, 1); }) as never);
    vi.spyOn(document, 'removeEventListener').mockImplementation(((t: string) => { bump(t, -1); }) as never);
    let rafOpen = 0;
    const ids = new Set<number>();
    let nextId = 1;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => { const id = nextId++; ids.add(id); rafOpen++; return id; });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id: number) => { if (ids.delete(id)) rafOpen--; });

    for (let i = 0; i < 20; i++) {
      const host = document.createElement('div');
      document.body.appendChild(host);
      const root = createRoot(host);
      await act(async () => { root.render(<GameLayer age={40} gender="m" onComplete={() => {}} />); });
      await act(async () => { await Promise.resolve(); });
      await act(async () => { root.unmount(); });
      host.remove();
    }
    expect(addSpy).toHaveBeenCalled();
    expect(added.get('visibilitychange') ?? 0).toBe(0);
    for (const n of Array.from(added.values())) expect(n).toBe(0);
    expect(rafOpen).toBe(0);
    // Wake lock is released on every teardown.
    expect(wake.release.mock.calls.length).toBeGreaterThanOrEqual(20);
  }, 30_000);
});
