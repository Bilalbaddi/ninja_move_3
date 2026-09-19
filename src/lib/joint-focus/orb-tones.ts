/**
 * orb-tones.ts — four short synthesized tones for the orb states, so the
 * feedback works by ear (Bihu is played face-down). Same shape as the games'
 * own audio.ts helpers: a lazily created AudioContext, safe when there is no
 * audio (SSR, tests), and silent while muted.
 *
 * reach = one soft rising note, pull = two quick notes, burst = bright
 * three-note arpeggio, red = one low gentle double-pulse (a nudge, not a buzzer).
 */
import type { OrbSoundKey } from './orbs';

let ctx: AudioContext | null = null;
let muted = false;

export function setOrbTonesMuted(m: boolean): void { muted = m; }

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext });
      const Ctor = AC.AudioContext ?? AC.webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

function note(freq: number, startS: number, durS: number, gain: number, type: OscillatorType = 'sine'): void {
  const c = audio();
  if (!c) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    const t0 = c.currentTime + startS;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + durS);
    o.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0 + durS + 0.02);
  } catch { /* audio is cosmetic — never throw into the game */ }
}

export function playOrbTone(key: OrbSoundKey): void {
  if (muted) return;
  switch (key) {
    case 'reach': note(392, 0, 0.28, 0.12); note(523, 0.1, 0.3, 0.1); break;
    case 'pull': note(330, 0, 0.14, 0.13, 'triangle'); note(330, 0.18, 0.2, 0.13, 'triangle'); break;
    case 'burst': note(523, 0, 0.16, 0.14); note(659, 0.09, 0.16, 0.14); note(784, 0.18, 0.3, 0.14); break;
    case 'red': note(196, 0, 0.16, 0.1, 'triangle'); note(196, 0.2, 0.2, 0.1, 'triangle'); break;
  }
}
