/**
 * audio.test.ts — Mute must silence EVERYTHING this game can make: the engines
 * call audio.ts's sfx*, speak and tone helpers directly, so the guard lives in
 * audio.ts (module-level flag), not only in the fun layer.
 */
import { describe, it, expect, vi } from 'vitest';

async function loadAudio() {
  vi.resetModules();
  const oscillators: number[] = [];
  const makeCtx = () => ({
    createOscillator: () => {
      oscillators.push(1);
      return {
        type: 'sine',
        frequency: { value: 0, setValueAtTime: () => {}, linearRampToValueAtTime: () => {} },
        connect: () => {}, start: () => {}, stop: () => {},
      };
    },
    createGain: () => ({
      gain: { value: 0, setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
      connect: () => {},
    }),
    currentTime: 0, state: 'running', destination: {}, resume: () => Promise.resolve(), onstatechange: null,
  });
  // A constructable fake AudioContext.
  (window as unknown as Record<string, unknown>).AudioContext = function FakeAudioContext() { return makeCtx(); };
  const speakSpy = vi.fn();
  const cancelSpy = vi.fn();
  (window as unknown as Record<string, unknown>).speechSynthesis = { speak: speakSpy, cancel: cancelSpy };
  (globalThis as unknown as Record<string, unknown>).SpeechSynthesisUtterance = function FakeUtterance(this: { text: string }, t: string) { this.text = t; };
  const audio = await import('./audio');
  return { audio, oscillators, speakSpy, cancelSpy };
}

describe('bihu-boat-race audio mute', () => {
  it('unmuted: sfx and speech make sound (control)', async () => {
    const { audio, oscillators, speakSpy } = await loadAudio();
    audio.sfxStrokeScored();
    audio.speak('hello', 'high');
    expect(oscillators.length).toBeGreaterThan(0);
    expect(speakSpy).toHaveBeenCalledTimes(1);
  });

  it('muted: every sfx, tone, chime and speak is silent, and in-flight speech is cancelled', async () => {
    const { audio, oscillators, speakSpy, cancelSpy } = await loadAudio();
    audio.setMuted(true);
    expect(cancelSpy).toHaveBeenCalled();
    audio.sfxTargetAppear();
    audio.sfxStrokeScored();
    audio.sfxRhythmBreak();
    audio.sfxReedCollected();
    audio.sfxFinalStretchStart();
    audio.playCalibrationBeep();
    audio.playRisingTone(200);
    audio.playCompleteChime();
    audio.speak('a', 'high');
    audio.speak('b', 'normal');
    // Let the staggered follow-up tones' timers fire.
    await new Promise((r) => setTimeout(r, 500));
    expect(oscillators.length).toBe(0);
    expect(speakSpy).not.toHaveBeenCalled();
  });

  it('unmuting restores sound', async () => {
    const { audio, oscillators } = await loadAudio();
    audio.setMuted(true);
    audio.setMuted(false);
    audio.sfxStrokeScored();
    expect(oscillators.length).toBeGreaterThan(0);
  });
});
