/**
 * audio.test.ts — Mute silences EVERYTHING. activity.ts and calibration.ts
 * call audio.ts directly, so the mute flag has to live in audio.ts itself and
 * guard every tone and every utterance, and cancel speech already in flight.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

function installWebAudioAndSpeech() {
  const createOscillator = vi.fn(() => ({
    type: 'sine',
    frequency: { value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() },
    connect: vi.fn(), start: vi.fn(), stop: vi.fn(),
  }));
  const ctx = {
    state: 'running', currentTime: 0, destination: {},
    resume: vi.fn(() => Promise.resolve()),
    createOscillator,
    createGain: vi.fn(() => ({
      gain: { value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
    })),
  };
  (window as unknown as { AudioContext: unknown }).AudioContext = vi.fn(function () { return ctx; });
  const speechSynthesis = { speak: vi.fn(), cancel: vi.fn() };
  (window as unknown as { speechSynthesis: unknown }).speechSynthesis = speechSynthesis;
  (globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class {
    text: string;
    constructor(t: string) { this.text = t; }
  };
  return { createOscillator, speechSynthesis };
}

describe('kabaddi-raiders-haryana audio: setMuted silences every sound and voice', () => {
  beforeEach(() => { vi.resetModules(); vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it('unmuted: tones and speech reach the browser APIs (control case)', async () => {
    const env = installWebAudioAndSpeech();
    const audio = await import('./audio');
    audio.sfxTuckScored();
    audio.playCalibrationBeep();
    audio.speak('Raid!', 'high');
    vi.advanceTimersByTime(500);
    expect(env.createOscillator).toHaveBeenCalled();
    expect(env.speechSynthesis.speak).toHaveBeenCalledTimes(1);
  });

  it('muted: every sfx*, tone, chime and speak() is a no-op, including delayed second notes', async () => {
    const env = installWebAudioAndSpeech();
    const audio = await import('./audio');
    audio.setMuted(true);
    expect(audio.isMuted()).toBe(true);

    audio.sfxMarkerAppear();
    audio.sfxTuckScored();
    audio.sfxMomentumFault();
    audio.sfxRaidPointCollected();
    audio.sfxFinalRaidStart();
    audio.playCalibrationBeep();
    audio.playRisingTone(300);
    audio.playCompleteChime();
    audio.speak('Keep your shoulders down', 'normal');
    audio.speak('The raid is complete.', 'high');
    vi.advanceTimersByTime(2000); // the chained setTimeout notes must stay silent too

    expect(env.createOscillator).not.toHaveBeenCalled();
    expect(env.speechSynthesis.speak).not.toHaveBeenCalled();
  });

  it('muting cancels speech that is already in flight', async () => {
    const env = installWebAudioAndSpeech();
    const audio = await import('./audio');
    audio.speak('A long instruction', 'high');
    expect(env.speechSynthesis.speak).toHaveBeenCalledTimes(1);
    env.speechSynthesis.cancel.mockClear();
    audio.setMuted(true);
    expect(env.speechSynthesis.cancel).toHaveBeenCalled();
  });

  it('unmuting restores sound', async () => {
    const env = installWebAudioAndSpeech();
    const audio = await import('./audio');
    audio.setMuted(true);
    audio.setMuted(false);
    audio.sfxTuckScored();
    audio.speak('Back again', 'high');
    vi.advanceTimersByTime(300);
    expect(env.createOscillator).toHaveBeenCalled();
    expect(env.speechSynthesis.speak).toHaveBeenCalled();
  });
});
