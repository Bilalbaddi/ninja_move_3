// walk-audio.ts — the sounds of the ghat at evening, for every Walk Speed level.
// Synthesised only (no audio files): a brass temple bell, the small bell of
// the countdown, the conch that starts the walk, a soft chime for the floating
// diya and the river under it all. Its own lazy AudioContext, every call in
// try/catch. Speech goes through the shared guarded queue.

export { speak, cancelAllSpeech } from '@/lib/stapu/stapu-audio';

let audioCtx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let river: { src: AudioBufferSourceNode; gain: GainNode; lfo: OscillatorNode } | null = null;

function getCtx(): AudioContext {
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new Ctor();
    master = audioCtx.createGain();
    master.gain.value = 0.9;
    master.connect(audioCtx.destination);
    audioCtx.onstatechange = () => {
      if (audioCtx && (audioCtx.state === 'interrupted' || audioCtx.state === 'suspended')) audioCtx.resume().catch(() => {});
    };
  }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

function out(): AudioNode {
  getCtx();
  return master as GainNode;
}

/** One partial: a sine with its own level and decay. */
function partial(freq: number, gain: number, decayS: number, delayS = 0, type: OscillatorType = 'sine'): void {
  try {
    const ctx = getCtx();
    const t0 = ctx.currentTime + delayS;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + decayS);
    osc.connect(g);
    g.connect(out());
    osc.start(t0);
    osc.stop(t0 + decayS + 0.05);
  } catch (e) {
    console.warn('[WalkSpeed][AUDIO] partial failed:', (e as Error).message);
  }
}

function getNoise(ctx: AudioContext): AudioBuffer {
  if (!noiseBuf) {
    const len = Math.floor(ctx.sampleRate * 3);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    // Brown noise: the low rush of moving water.
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.2;
    }
  }
  return noiseBuf;
}

/**
 * A brass temple bell: a strike and a long, shimmering ring. The partials
 * are a bell's (not a harmonic series), each decaying at its own rate.
 */
export function sfxTempleBell(pitch = 1, level = 1, delayS = 0): void {
  const f = 392 * pitch;
  const g = 0.16 * level;
  partial(f * 0.5, g * 0.55, 3.6, delayS);
  partial(f, g, 3.0, delayS);
  partial(f * 1.19, g * 0.5, 2.4, delayS);
  partial(f * 1.56, g * 0.42, 2.0, delayS);
  partial(f * 2.0, g * 0.36, 1.6, delayS);
  partial(f * 2.74, g * 0.26, 1.1, delayS);
  partial(f * 3.76, g * 0.16, 0.7, delayS);
  partial(f * 5.4, g * 0.1, 0.35, delayS, 'triangle');
}

/** The bells along the garland swing: three strikes, high to low (a walk read, Level 3). */
export function sfxBellsSwing(): void {
  sfxTempleBell(1.5, 0.5, 0);
  sfxTempleBell(1.26, 0.45, 0.16);
  sfxTempleBell(1.0, 0.42, 0.34);
}

/**
 * The aarti begins (Level 3's ending): the conch, then the temple bells
 * pealing together, big and small, over two and a half seconds.
 */
export function sfxBellPeal(): void {
  sfxConch();
  const strikes: Array<[number, number, number]> = [
    [0.75, 0.9, 0.5], [1.26, 0.6, 0.72], [1.0, 0.75, 0.95], [1.5, 0.5, 1.15], [0.84, 0.7, 1.4],
    [1.26, 0.55, 1.6], [1.0, 0.65, 1.85], [1.68, 0.4, 2.05], [0.75, 0.8, 2.35],
  ];
  for (const [pitch, level, at] of strikes) sfxTempleBell(pitch, level, at);
}

/** The small bell of the countdown (a manjira's ting). */
export function sfxTing(): void {
  partial(1760, 0.11, 0.55);
  partial(2637, 0.07, 0.4);
  partial(3951, 0.04, 0.25);
}

/**
 * The conch: the walk begins. A breathy, swelling horn with a slow vibrato,
 * as the priests sound it at the start of the aarti.
 */
export function sfxConch(): void {
  try {
    const ctx = getCtx();
    const t0 = ctx.currentTime + 0.02;
    const dur = 1.6;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(220, t0);
    osc.frequency.linearRampToValueAtTime(233, t0 + 0.35);
    osc2.frequency.setValueAtTime(440, t0);
    osc2.frequency.linearRampToValueAtTime(466, t0 + 0.35);
    vib.frequency.value = 5.2;
    vibGain.gain.value = 2.4;
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);
    vibGain.connect(osc2.frequency);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(500, t0);
    filter.frequency.linearRampToValueAtTime(1500, t0 + 0.5);
    filter.frequency.linearRampToValueAtTime(800, t0 + dur);
    filter.Q.value = 2.5;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.32);
    g.gain.setValueAtTime(0.12, t0 + dur - 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(out());
    for (const o of [osc, osc2, vib]) {
      o.start(t0);
      o.stop(t0 + dur + 0.05);
    }
  } catch (e) {
    console.warn('[WalkSpeed][AUDIO] conch failed:', (e as Error).message);
  }
}

/** A lamp post lights: a soft whoosh of flame and the bell. */
export function sfxLampLit(pitch = 1): void {
  try {
    const ctx = getCtx();
    const src = ctx.createBufferSource();
    src.buffer = getNoise(ctx);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 900;
    f.Q.value = 0.8;
    const g = ctx.createGain();
    const t0 = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
    src.connect(f);
    f.connect(g);
    g.connect(out());
    src.start(t0);
    src.stop(t0 + 0.65);
  } catch { /* audio unavailable */ }
  sfxTempleBell(pitch, 0.9);
}

/** The row of diyas catching flame one after another. */
export function sfxRowLit(count: number, spanMs: number): void {
  const notes = [1046, 1175, 1318, 1568, 1760, 2093, 2349, 2637, 3136];
  for (let i = 0; i < count; i++) {
    const d = (spanMs / 1000) * (i / Math.max(1, count - 1));
    partial(notes[i % notes.length], 0.05, 0.6, d);
  }
}

/** The diya set on the river. */
export function sfxDiya(): void {
  partial(1318, 0.09, 1.4);
  partial(1976, 0.06, 1.2, 0.12);
  partial(2637, 0.05, 1.6, 0.26);
}

/** A lamp post planted in the camera check. */
export function sfxPlant(): void {
  partial(196, 0.18, 0.35, 0, 'triangle');
  sfxTempleBell(1.5, 0.55);
}

/** A walk that did not count: a low, gentle note. */
export function sfxAgain(): void {
  partial(294, 0.12, 0.6, 0, 'triangle');
  partial(220, 0.1, 0.8, 0.18, 'triangle');
}

/** The river, a low rush with a slow swell. Idempotent. */
export function startRiver(): void {
  if (river) return;
  try {
    const ctx = getCtx();
    const src = ctx.createBufferSource();
    src.buffer = getNoise(ctx);
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 520;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 2.5);
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.12;
    lfoGain.gain.value = 0.018;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    src.connect(f);
    f.connect(gain);
    gain.connect(out());
    src.start();
    lfo.start();
    river = { src, gain, lfo };
  } catch (e) {
    console.warn('[WalkSpeed][AUDIO] river failed:', (e as Error).message);
  }
}

export function stopRiver(): void {
  if (!river || !audioCtx) {
    river = null;
    return;
  }
  const r = river;
  river = null;
  try {
    const t = audioCtx.currentTime;
    r.gain.gain.cancelScheduledValues(t);
    r.gain.gain.setValueAtTime(Math.max(0.0001, r.gain.gain.value), t);
    r.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    r.src.stop(t + 0.85);
    r.lfo.stop(t + 0.85);
  } catch { /* already stopped */ }
}
