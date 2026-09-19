/**
 * audio.test.ts — G2: the Mute button silences EVERYTHING this game can make
 * (every sfx*, tone, chime and speech), and muting cancels speech in flight.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

type AudioModule = typeof import('./audio');

function installFakeAudio() {
  const oscillators: number[] = [];
  class FakeAudioContext {
    state = 'running';
    currentTime = 0;
    destination = {};
    onstatechange: (() => void) | null = null;
    resume() { return Promise.resolve(); }
    createOscillator() {
      oscillators.push(1);
      return { type: 'sine', frequency: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {}, start() {}, stop() {} };
    }
    createGain() {
      return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
    }
  }
  const speechSynthesis = { speak: vi.fn(), cancel: vi.fn() };
  class FakeUtterance { constructor(public text: string) {} onend: (() => void) | null = null; onerror: (() => void) | null = null; rate = 1; pitch = 1; volume = 1; }
  Object.assign(window, { AudioContext: FakeAudioContext, speechSynthesis });
  Object.assign(globalThis, { SpeechSynthesisUtterance: FakeUtterance });
  return { oscillators, speechSynthesis };
}

describe('zanskar-ice-crossing audio mute (G2)', () => {
  let audio: AudioModule;
  let fake: ReturnType<typeof installFakeAudio>;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetModules();
    fake = installFakeAudio();
    audio = await import('./audio');
  });
  afterEach(() => { audio.setMuted(false); vi.useRealTimers(); });

  it('unmuted: sfx tones and speech are produced (sanity — the guard is what silences them)', () => {
    audio.sfxMarkAppear();
    expect(fake.oscillators.length).toBeGreaterThan(0);
    audio.speak('Hello', 'high');
    expect(fake.speechSynthesis.speak).toHaveBeenCalledTimes(1);
  });

  it('muted: EVERY sfx, tone, chime, rising tone and speak call is silent', () => {
    audio.setMuted(true);
    expect(audio.isMuted()).toBe(true);
    audio.sfxMarkAppear();
    audio.sfxMarchScored();
    audio.sfxHipSagFault();
    audio.sfxCrystalCollected();
    audio.sfxFrozenCrossingStart();
    audio.playCalibrationBeep();
    audio.playRisingTone(300);
    audio.playCompleteChime();
    vi.advanceTimersByTime(2000); // the delayed second/third tones of each sfx
    expect(fake.oscillators).toHaveLength(0);
    audio.speak('Lift your hips', 'high');
    audio.speak('Left', 'normal');
    expect(fake.speechSynthesis.speak).not.toHaveBeenCalled();
  });

  it('muting cancels speech already in flight, and unmuting restores sound', () => {
    audio.speak('A long sentence', 'high');
    expect(fake.speechSynthesis.speak).toHaveBeenCalledTimes(1);
    const cancelsBefore = fake.speechSynthesis.cancel.mock.calls.length;
    audio.setMuted(true);
    expect(fake.speechSynthesis.cancel.mock.calls.length).toBeGreaterThan(cancelsBefore);
    audio.setMuted(false);
    audio.sfxMarchScored();
    expect(fake.oscillators.length).toBeGreaterThan(0);
  });
});
