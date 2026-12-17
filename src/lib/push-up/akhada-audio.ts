// akhada-audio.ts — the sounds of the old akhada in Kolhapur before sunrise,
// for every Push-up Test level. Synthesised only (no audio files): the big
// dhol beaten once for every clean dand (a deep boom on the bass head and a
// crack on the treble), its roll for the count, the halgi's dry tap for a
// push-up that stopped short, a wooden knock for a body that bent, a cheer
// from the wrestlers on the wall, Ustad's brass bell to end the set, and under
// it all the dawn: a soft wind over the red earth, a temple bell far off,
// sparrows and a koel waking in the peepal tree. Its own lazy AudioContext,
// every call in try/catch. Speech goes through the shared guarded queue (the
// Stapu one).

export { speak, cancelAllSpeech } from '@/lib/stapu/stapu-audio';

let audioCtx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let ambient: { nodes: AudioScheduledSourceNode[]; gain: GainNode; timers: ReturnType<typeof setTimeout>[] } | null = null;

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

function getNoise(ctx: AudioContext): AudioBuffer {
  if (!noiseBuf) {
    const len = Math.floor(ctx.sampleRate * 2);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

/** A tone with a fast attack and an exponential decay. */
function tone(freq: number, gain: number, decayS: number, delayS = 0, type: OscillatorType = 'sine', glideTo?: number, attackS = 0.005): void {
  try {
    const ctx = getCtx();
    const t0 = ctx.currentTime + delayS;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t0 + decayS * 0.8);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attackS);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + decayS);
    osc.connect(g);
    g.connect(out());
    osc.start(t0);
    osc.stop(t0 + decayS + 0.05);
  } catch (e) {
    console.warn('[PushUp][AUDIO] tone failed:', (e as Error).message);
  }
}

/** A burst of filtered noise, its filter optionally sweeping. */
function hiss(durS: number, freq: number, q: number, gain: number, delayS = 0, type: BiquadFilterType = 'bandpass', attackS = 0.004, sweepTo?: number): void {
  try {
    const ctx = getCtx();
    const t0 = ctx.currentTime + delayS;
    const src = ctx.createBufferSource();
    src.buffer = getNoise(ctx);
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t0);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t0 + durS);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attackS);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + durS);
    src.connect(f);
    f.connect(g);
    g.connect(out());
    src.start(t0, Math.random() * 1.5);
    src.stop(t0 + durS + 0.05);
  } catch (e) {
    console.warn('[PushUp][AUDIO] noise failed:', (e as Error).message);
  }
}

/** The dhol's bass head: a deep boom that drops in pitch. */
function boom(delayS: number, gain: number): void {
  tone(96, gain, 0.62, delayS, 'sine', 54, 0.004);
  tone(150, gain * 0.35, 0.3, delayS, 'triangle', 90, 0.003);
  hiss(0.07, 260, 1.1, gain * 0.25, delayS, 'lowpass', 0.002);
}

/** The dhol's treble head, struck with the thin stick: a bright crack. */
function crack(delayS: number, gain: number): void {
  hiss(0.08, 2400, 1.6, gain, delayS, 'bandpass', 0.0015);
  tone(420, gain * 0.45, 0.12, delayS, 'triangle', 330, 0.002);
}

/** A clean dand: the big dhol beaten once, boom and crack together, with the wrestlers' "Ha!". */
export function sfxDhol(): void {
  boom(0, 0.34);
  crack(0.012, 0.14);
  // A short echo off the akhada's walls.
  boom(0.16, 0.06);
  hiss(0.16, 900, 1.4, 0.03, 0.05, 'bandpass', 0.01, 600);
}

/** One beat of the count before the set: the dhol's treble alone, the last one with the bass. */
export function sfxCountBeat(last = false): void {
  crack(0, last ? 0.16 : 0.1);
  if (last) boom(0, 0.28);
}

/** The dhol's roll: the set begins. */
export function sfxDholRoll(): void {
  let t = 0;
  for (let i = 0; i < 14; i++) {
    crack(t, 0.04 + (i / 14) * 0.06);
    t += Math.max(0.05, 0.1 - i * 0.004);
  }
  boom(t + 0.04, 0.32);
  crack(t + 0.05, 0.14);
}

/** A push-up that stopped short of a right angle: the halgi's dry, muted tap. */
export function sfxShallow(): void {
  hiss(0.05, 1300, 2.2, 0.05, 0, 'bandpass', 0.0015);
  tone(260, 0.05, 0.1, 0, 'triangle', 200);
}

/** A push-up with the body bent: a hollow knock on a teak plank. */
export function sfxBent(): void {
  tone(340, 0.09, 0.16, 0, 'square', 300, 0.002);
  tone(510, 0.04, 0.1, 0.01, 'triangle');
  hiss(0.05, 700, 2, 0.05, 0, 'bandpass', 0.001);
}

/** The wrestlers on the wall cheer: a swell of voices, short. */
export function sfxCheer(big = false): void {
  hiss(big ? 1.4 : 0.7, 820, 0.8, big ? 0.06 : 0.035, 0, 'bandpass', big ? 0.12 : 0.06, 1100);
  hiss(big ? 1.2 : 0.6, 1600, 1.2, big ? 0.03 : 0.018, 0.04, 'bandpass', 0.1, 1900);
  if (big) for (let i = 0; i < 4; i++) tone(520 + Math.random() * 160, 0.012, 0.3, 0.1 + i * 0.12, 'sawtooth', 680);
}

/** Ustad's brass bell: the set is over. */
export function sfxBell(): void {
  [0, 0.42].forEach(d => {
    tone(1046, 0.13, 1.6, d, 'sine');
    tone(1046 * 2.76, 0.03, 0.8, d, 'sine');
    tone(1046 * 5.4, 0.012, 0.4, d, 'sine');
  });
}

/** The camera check has locked. */
export function playCalibrationBeep(): void {
  tone(784, 0.2, 0.35);
  tone(1175, 0.16, 0.5, 0.12);
}

/** The round is over: a flourish on the dhol and a bright chime. */
export function playCompleteChime(): void {
  [0, 0.14, 0.28].forEach((d, i) => {
    crack(d, 0.1);
    if (i === 2) boom(d, 0.3);
  });
  tone(880, 0.12, 0.4, 0.4);
  tone(1175, 0.12, 0.45, 0.52);
  tone(1568, 0.1, 0.7, 0.66);
}

/** A sparrow's chirps in the peepal tree. */
function chirp(delayS: number): void {
  const n = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const f = 3600 + Math.random() * 1200;
    tone(f, 0.008, 0.07, delayS + i * 0.11, 'sine', f * 0.7);
  }
}

/** A koel far off: its rising two-note call. */
function koel(delayS: number): void {
  tone(880, 0.014, 0.32, delayS, 'sine', 1180, 0.04);
  tone(980, 0.016, 0.38, delayS + 0.45, 'sine', 1320, 0.04);
}

/** A temple bell, very far off. */
function templeBell(delayS: number): void {
  tone(587, 0.016, 2.6, delayS, 'sine');
  tone(587 * 2.71, 0.005, 1.4, delayS, 'sine');
}

/**
 * The akhada before sunrise under it all: a soft wind, and now and then
 * sparrows, a koel or a temple bell far off. Idempotent.
 */
export function startAkhada(): void {
  if (ambient) return;
  try {
    const ctx = getCtx();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 2.5);
    gain.connect(out());

    // The wind over the red earth, rising and falling.
    const wind = ctx.createBufferSource();
    wind.buffer = getNoise(ctx);
    wind.loop = true;
    const wf = ctx.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.value = 420;
    wf.Q.value = 0.5;
    const wg = ctx.createGain();
    wg.gain.value = 0.012;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 0.007;
    lfo.connect(lfoG);
    lfoG.connect(wg.gain);
    wind.connect(wf);
    wf.connect(wg);
    wg.connect(gain);
    wind.start(0, 0.6);
    lfo.start();

    const a = { nodes: [wind, lfo] as AudioScheduledSourceNode[], gain, timers: [] as ReturnType<typeof setTimeout>[] };
    const loop = (fn: (d: number) => void, first: number, min: number, spread: number) => {
      const run = () => {
        if (ambient !== a) return;
        fn(0);
        a.timers.push(setTimeout(run, min + Math.random() * spread));
      };
      a.timers.push(setTimeout(run, first));
    };
    loop(chirp, 1800, 4200, 6000);
    loop(koel, 6500, 14000, 12000);
    loop(templeBell, 3800, 19000, 14000);
    ambient = a;
  } catch (e) {
    console.warn('[PushUp][AUDIO] ambient failed:', (e as Error).message);
  }
}

export function stopAkhada(): void {
  if (!ambient || !audioCtx) {
    ambient?.timers.forEach(t => clearTimeout(t));
    ambient = null;
    return;
  }
  const a = ambient;
  ambient = null;
  a.timers.forEach(t => clearTimeout(t));
  try {
    const t = audioCtx.currentTime;
    a.gain.gain.cancelScheduledValues(t);
    a.gain.gain.setValueAtTime(Math.max(0.0001, a.gain.gain.value), t);
    a.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    for (const n of a.nodes) n.stop(t + 0.95);
  } catch { /* already stopped */ }
}
