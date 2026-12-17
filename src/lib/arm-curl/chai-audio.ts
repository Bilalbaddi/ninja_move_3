// chai-audio.ts — the sounds of Raman Chettan's chai stall on the platform at
// Kozhikode, for every Arm Curl level. Synthesised only (no audio files): the
// station chime before an announcement, the long frothy pour of pulled tea
// and the clink of a full glass, a dribble for a half lift and a splash for a
// swinging arm, the guard's whistle when the thirty seconds are up, a diesel
// horn far down the line, and under it all the morning platform: a low murmur,
// crows in the coconut palms and the boiler simmering. Its own lazy
// AudioContext, every call in try/catch. Speech goes through the shared
// guarded queue (the Stapu one).

export { speak, cancelAllSpeech } from '@/lib/stapu/stapu-audio';

let audioCtx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let ambient: { nodes: AudioScheduledSourceNode[]; gain: GainNode; timer: ReturnType<typeof setTimeout> | null } | null = null;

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
    console.warn('[ArmCurl][AUDIO] tone failed:', (e as Error).message);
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
    console.warn('[ArmCurl][AUDIO] noise failed:', (e as Error).message);
  }
}

/** The platform chime before an announcement: ting, tong, ting. Also the countdown's last beat. */
export function sfxStationChime(): void {
  [[659, 0], [523, 0.32], [784, 0.64]].forEach(([f, d]) => {
    tone(f, 0.12, 1.2, d, 'sine');
    tone(f * 2.01, 0.03, 0.6, d, 'sine');
  });
}

/** One countdown beat: a small brass bell on the counter. */
export function sfxCountBeat(last = false): void {
  const f = last ? 1318 : 988;
  tone(f, last ? 0.16 : 0.11, last ? 0.9 : 0.5);
  tone(f * 2.76, 0.025, 0.25);
}

/**
 * The pour: pulled tea falling a long way into a glass. A frothy rush that
 * starts bright and drops as the glass fills, with bubbles rising in it, and a
 * clink as the glass is set down full.
 */
export function sfxPour(): void {
  hiss(0.95, 2600, 0.9, 0.06, 0, 'bandpass', 0.05, 900);
  hiss(0.9, 5200, 1.4, 0.018, 0.05, 'bandpass', 0.08, 2400);
  for (let i = 0; i < 7; i++) {
    const d = 0.25 + i * 0.09 + Math.random() * 0.04;
    tone(700 + Math.random() * 900, 0.02, 0.07, d, 'sine', 1400 + Math.random() * 800);
  }
  sfxGlassClink(1.05);
}

/** A full glass set down on the counter. */
export function sfxGlassClink(delayS = 0): void {
  tone(2637, 0.05, 0.5, delayS);
  tone(3951, 0.025, 0.35, delayS + 0.005);
  tone(5274, 0.012, 0.2, delayS + 0.01);
}

/** A half lift: only a few drops fall. */
export function sfxDribble(): void {
  [0, 0.17, 0.31].forEach((d, i) => tone(1500 - i * 180, 0.045, 0.09, d, 'sine', 700 - i * 60));
}

/** A swinging arm: tea splashes over the counter. */
export function sfxSplash(): void {
  hiss(0.4, 1400, 0.7, 0.07, 0, 'bandpass', 0.006, 500);
  for (let i = 0; i < 6; i++) tone(1200 + Math.random() * 1500, 0.025, 0.06, 0.08 + i * 0.05 + Math.random() * 0.03, 'sine', 600);
}

/** The guard's whistle: the thirty seconds are up. */
export function sfxWhistle(): void {
  try {
    const ctx = getCtx();
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2700, t0);
    const trill = ctx.createOscillator();
    trill.frequency.value = 28;
    const trillG = ctx.createGain();
    trillG.gain.value = 120;
    trill.connect(trillG);
    trillG.connect(osc.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.06, t0 + 0.03);
    g.gain.setValueAtTime(0.06, t0 + 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.8);
    osc.connect(g);
    g.connect(out());
    osc.start(t0);
    trill.start(t0);
    osc.stop(t0 + 0.85);
    trill.stop(t0 + 0.85);
  } catch (e) {
    console.warn('[ArmCurl][AUDIO] whistle failed:', (e as Error).message);
  }
}

/** A diesel horn far down the line: the first train is coming. Kept soft. */
export function sfxTrainHorn(near = false): void {
  try {
    const ctx = getCtx();
    const t0 = ctx.currentTime + 0.1;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = near ? 1600 : 900;
    const g = ctx.createGain();
    const peak = near ? 0.05 : 0.03;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.25);
    g.gain.setValueAtTime(peak, t0 + 1.1);
    g.gain.exponentialRampToValueAtTime(peak * 0.4, t0 + 1.25);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 1.45);
    g.gain.setValueAtTime(peak, t0 + 2.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.9);
    lp.connect(g);
    g.connect(out());
    for (const f of [277, 349, 415]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.connect(lp);
      o.start(t0);
      o.stop(t0 + 3);
    }
  } catch (e) {
    console.warn('[ArmCurl][AUDIO] horn failed:', (e as Error).message);
  }
}

/**
 * A chenda's festival flourish for the Onam finish (Level 3): fast rolls on
 * the drum's tight head, building, then three big strokes with the bass drum
 * and a ring of the ilathalam's cymbals over them.
 */
export function sfxChendaRoll(): void {
  // The roll: sharp, dry strokes, faster and louder as it goes.
  let t = 0;
  for (let i = 0; i < 22; i++) {
    const g = 0.035 + (i / 22) * 0.07;
    hiss(0.06, 1800 + (i % 2) * 400, 1.6, g, t, 'bandpass', 0.002);
    tone(330 + (i % 2) * 30, g * 0.5, 0.07, t, 'triangle', 220);
    t += Math.max(0.045, 0.11 - i * 0.003);
  }
  // Three big strokes: drum, bass, and the cymbals ringing.
  [0, 0.28, 0.56].forEach((d, i) => {
    const at = t + 0.08 + d;
    hiss(0.16, 1400, 1.2, 0.12, at, 'bandpass', 0.002);
    tone(110, 0.2, 0.5, at, 'sine', 70);
    tone(i === 2 ? 1760 : 1568, 0.03, i === 2 ? 1.6 : 0.7, at + 0.01, 'square');
    hiss(i === 2 ? 1.4 : 0.6, 7000, 0.9, 0.035, at + 0.01, 'highpass', 0.002);
  });
}

/** The camera check has locked. */
export function playCalibrationBeep(): void {
  tone(784, 0.2, 0.35);
  tone(1175, 0.16, 0.5, 0.12);
}

/** The round is over. */
export function playCompleteChime(): void {
  tone(880, 0.16, 0.4);
  tone(1175, 0.16, 0.45, 0.12);
  tone(1568, 0.14, 0.7, 0.26);
}

/** A crow in the palms beyond the tracks: two or three rough caws. */
function caw(delayS: number): void {
  const n = 2 + Math.floor(Math.random() * 2);
  for (let i = 0; i < n; i++) {
    const d = delayS + i * 0.32;
    tone(620 + Math.random() * 60, 0.018, 0.22, d, 'sawtooth', 420);
    hiss(0.2, 1100, 2.5, 0.012, d);
  }
}

/**
 * The morning platform under it all: a low murmur, the boiler simmering, and
 * now and then a crow in the coconut palms. Idempotent.
 */
export function startStation(): void {
  if (ambient) return;
  try {
    const ctx = getCtx();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 2.5);
    gain.connect(out());

    // The platform's murmur, far off.
    const murmur = ctx.createBufferSource();
    murmur.buffer = getNoise(ctx);
    murmur.loop = true;
    const mf = ctx.createBiquadFilter();
    mf.type = 'bandpass';
    mf.frequency.value = 520;
    mf.Q.value = 0.7;
    const mg = ctx.createGain();
    mg.gain.value = 0.011;
    murmur.connect(mf);
    mf.connect(mg);
    mg.connect(gain);

    // The boiler's simmer: low noise that rises and falls.
    const simmer = ctx.createBufferSource();
    simmer.buffer = getNoise(ctx);
    simmer.loop = true;
    const sf = ctx.createBiquadFilter();
    sf.type = 'lowpass';
    sf.frequency.value = 260;
    const sg = ctx.createGain();
    sg.gain.value = 0.02;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.21;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 0.012;
    lfo.connect(lfoG);
    lfoG.connect(sg.gain);
    simmer.connect(sf);
    sf.connect(sg);
    sg.connect(gain);

    murmur.start(0, 0.4);
    simmer.start(0, 1.1);
    lfo.start();
    const a = { nodes: [murmur, simmer, lfo] as AudioScheduledSourceNode[], gain, timer: null as ReturnType<typeof setTimeout> | null };
    const crows = () => {
      if (ambient !== a) return;
      caw(0);
      a.timer = setTimeout(crows, 7000 + Math.random() * 9000);
    };
    a.timer = setTimeout(crows, 2500);
    ambient = a;
  } catch (e) {
    console.warn('[ArmCurl][AUDIO] ambient failed:', (e as Error).message);
  }
}

export function stopStation(): void {
  if (!ambient || !audioCtx) {
    if (ambient?.timer) clearTimeout(ambient.timer);
    ambient = null;
    return;
  }
  const a = ambient;
  ambient = null;
  if (a.timer) clearTimeout(a.timer);
  try {
    const t = audioCtx.currentTime;
    a.gain.gain.cancelScheduledValues(t);
    a.gain.gain.setValueAtTime(Math.max(0.0001, a.gain.gain.value), t);
    a.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    for (const n of a.nodes) n.stop(t + 0.95);
  } catch { /* already stopped */ }
}
