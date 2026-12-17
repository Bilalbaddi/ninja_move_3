// fsb-audio.ts — the sounds of the Pushkar fair, for every Four-Stage Balance
// level. Synthesised only (no audio files): the nagara drum that counts each
// second of a hold, the crowd and the marigolds when a stance is held, a soft
// falling phrase when it breaks, a shehnai flourish for the red turban, and
// the wind and murmur of the fairground under it all. Its own lazy
// AudioContext, every call in try/catch. Speech goes through the shared guarded
// queue (the Stapu one).

export { speak, cancelAllSpeech } from '@/lib/stapu/stapu-audio';

let audioCtx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let ambient: { nodes: AudioScheduledSourceNode[]; gain: GainNode; crowd: GainNode } | null = null;
/** The crowd's murmur at rest, before anyone has gathered. */
const CROWD_MURMUR = 0.012;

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
function tone(freq: number, gain: number, decayS: number, delayS = 0, type: OscillatorType = 'sine', glideTo?: number): void {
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
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + decayS);
    osc.connect(g);
    g.connect(out());
    osc.start(t0);
    osc.stop(t0 + decayS + 0.05);
  } catch (e) {
    console.warn('[FourStage][AUDIO] tone failed:', (e as Error).message);
  }
}

/** A burst of filtered noise. */
function hiss(durS: number, freq: number, q: number, gain: number, delayS = 0, type: BiquadFilterType = 'bandpass', attackS = 0.004): void {
  try {
    const ctx = getCtx();
    const t0 = ctx.currentTime + delayS;
    const src = ctx.createBufferSource();
    src.buffer = getNoise(ctx);
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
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
    console.warn('[FourStage][AUDIO] noise failed:', (e as Error).message);
  }
}

/**
 * One stroke of the nagara, the big kettle drum of the fair: a deep skin
 * thump that falls in pitch and a bright stick slap on top. `accent` is the
 * tenth beat of a hold, struck with both sticks.
 */
export function sfxDrumBeat(accent = false): void {
  tone(accent ? 120 : 150, accent ? 0.62 : 0.5, accent ? 0.75 : 0.42, 0, 'sine', 52);
  tone(accent ? 240 : 300, 0.12, 0.12, 0, 'triangle', 140);
  hiss(0.07, 2100, 1.2, accent ? 0.22 : 0.16);
  if (accent) {
    tone(118, 0.4, 0.6, 0.11, 'sine', 50);
    hiss(0.06, 2400, 1.2, 0.16, 0.11);
  }
}

/** The small dholak flourish that says "get set": a quick roll that settles. */
export function sfxDrumRoll(): void {
  for (let i = 0; i < 7; i++) {
    const d = i * 0.055;
    tone(260 - i * 8, 0.06 + i * 0.012, 0.1, d, 'triangle', 180);
    hiss(0.04, 2600, 1.4, 0.04 + i * 0.01, d);
  }
  tone(150, 0.3, 0.4, 0.42, 'sine', 60);
}

/** The crowd: a swell of voices (shaped noise), with a few claps. */
export function sfxCrowdCheer(level = 1): void {
  hiss(1.8, 900, 0.7, 0.07 * level, 0, 'bandpass', 0.25);
  hiss(1.5, 1600, 1.1, 0.045 * level, 0.08, 'bandpass', 0.2);
  hiss(1.2, 420, 0.9, 0.05 * level, 0.04, 'bandpass', 0.3);
  for (let i = 0; i < 9; i++) hiss(0.05, 1800 + Math.random() * 1400, 2.2, 0.08 * level, 0.15 + i * 0.13 + Math.random() * 0.05);
}

/** Marigolds thrown: a scatter of small bright bells. */
export function sfxMarigolds(): void {
  const notes = [1318, 1568, 1760, 2093, 1568, 1976, 2349];
  notes.forEach((f, i) => tone(f, 0.07, 0.5, 0.05 + i * 0.07, 'sine'));
}

/** A stance held for the full ten beats. */
export function sfxStanceHeld(): void {
  sfxDrumBeat(true);
  sfxCrowdCheer(1);
  sfxMarigolds();
}

/** A stance that ended early: a soft falling phrase, never harsh. */
export function sfxStanceBroke(): void {
  tone(392, 0.12, 0.45, 0, 'triangle');
  tone(330, 0.12, 0.5, 0.2, 'triangle');
  tone(262, 0.12, 0.8, 0.42, 'triangle');
  tone(98, 0.25, 0.6, 0, 'sine', 60);
}

/**
 * The red turban: a short shehnai phrase (a reedy sawtooth through a vowel
 * filter, with a little vibrato), then the crowd.
 */
export function sfxTurban(): void {
  try {
    const ctx = getCtx();
    const notes: [number, number, number][] = [
      [587, 0.0, 0.32], [659, 0.3, 0.26], [784, 0.54, 0.3], [740, 0.82, 0.22], [659, 1.02, 0.26], [784, 1.26, 0.9],
    ];
    for (const [f, d, len] of notes) {
      const t0 = ctx.currentTime + d;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 0.985, t0);
      osc.frequency.linearRampToValueAtTime(f, t0 + 0.06);
      const vib = ctx.createOscillator();
      const vibG = ctx.createGain();
      vib.frequency.value = 5.6;
      vibG.gain.value = f * 0.012;
      vib.connect(vibG);
      vibG.connect(osc.frequency);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1300;
      bp.Q.value = 2.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.04);
      g.gain.setValueAtTime(0.16, t0 + len * 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
      osc.connect(bp);
      bp.connect(g);
      g.connect(out());
      osc.start(t0);
      vib.start(t0);
      osc.stop(t0 + len + 0.05);
      vib.stop(t0 + len + 0.05);
    }
  } catch (e) {
    console.warn('[FourStage][AUDIO] shehnai failed:', (e as Error).message);
  }
  sfxDrumBeat(true);
  setTimeout(() => sfxCrowdCheer(1.2), 1400);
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

/**
 * The fairground under it all: desert wind and a far murmur of the crowd.
 * At night (Level 3) the wind is lower, the crowd nearer, and crickets sing
 * in the dunes. Idempotent.
 */
export function startFair(mood: 'day' | 'night' = 'day'): void {
  if (ambient) return;
  try {
    const ctx = getCtx();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 2.5);
    gain.connect(out());

    const wind = ctx.createBufferSource();
    wind.buffer = getNoise(ctx);
    wind.loop = true;
    const wf = ctx.createBiquadFilter();
    wf.type = 'lowpass';
    wf.frequency.value = 380;
    const wg = ctx.createGain();
    wg.gain.value = 0.035;
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    lfo.frequency.value = 0.09;
    lfoG.gain.value = 0.02;
    lfo.connect(lfoG);
    lfoG.connect(wg.gain);
    wind.connect(wf);
    wf.connect(wg);
    wg.connect(gain);

    const crowd = ctx.createBufferSource();
    crowd.buffer = getNoise(ctx);
    crowd.loop = true;
    const cf = ctx.createBiquadFilter();
    cf.type = 'bandpass';
    cf.frequency.value = 700;
    cf.Q.value = 0.8;
    const cg = ctx.createGain();
    cg.gain.value = CROWD_MURMUR;
    crowd.connect(cf);
    cf.connect(cg);
    cg.connect(gain);

    const nodes: AudioScheduledSourceNode[] = [wind, crowd, lfo];
    if (mood === 'night') {
      wg.gain.value = 0.02;
      cg.gain.value = CROWD_MURMUR * 1.8;
      // Crickets: a high tone pulsed in short trills.
      const chirp = ctx.createOscillator();
      chirp.type = 'sine';
      chirp.frequency.value = 4300;
      const amp = ctx.createGain();
      amp.gain.value = 0;
      const trill = ctx.createOscillator();
      trill.type = 'square';
      trill.frequency.value = 26;
      const trillG = ctx.createGain();
      trillG.gain.value = 0.004;
      const phrase = ctx.createOscillator();
      phrase.type = 'square';
      phrase.frequency.value = 0.9;
      const phraseG = ctx.createGain();
      phraseG.gain.value = 0.5;
      const gate = ctx.createGain();
      gate.gain.value = 0.5;
      trill.connect(trillG);
      trillG.connect(amp.gain);
      phrase.connect(phraseG);
      phraseG.connect(gate.gain);
      chirp.connect(amp);
      amp.connect(gate);
      gate.connect(gain);
      chirp.start();
      trill.start();
      phrase.start();
      nodes.push(chirp, trill, phrase);
    }
    wind.start();
    crowd.start(0, 0.7);
    lfo.start();
    ambient = { nodes, gain, crowd: cg };
  } catch (e) {
    console.warn('[FourStage][AUDIO] ambient failed:', (e as Error).message);
  }
}

/** The crowd gathers: its murmur grows with each group that has come to watch (0 = none yet). */
export function setFairCrowd(gathered: number): void {
  if (!ambient || !audioCtx) return;
  try {
    const t = audioCtx.currentTime;
    const g = ambient.crowd.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(0.0001, g.value), t);
    g.linearRampToValueAtTime(CROWD_MURMUR * (1 + 0.55 * Math.max(0, Math.min(5, gathered))), t + 2.5);
  } catch { /* the fair has stopped */ }
}

export function stopFair(): void {
  if (!ambient || !audioCtx) {
    ambient = null;
    return;
  }
  const a = ambient;
  ambient = null;
  try {
    const t = audioCtx.currentTime;
    a.gain.gain.cancelScheduledValues(t);
    a.gain.gain.setValueAtTime(Math.max(0.0001, a.gain.gain.value), t);
    a.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    for (const n of a.nodes) n.stop(t + 0.95);
  } catch { /* already stopped */ }
}

/** Paper sky lanterns let go: a soft rush of warm air and a few high, slow chimes. */
export function sfxSkyLanterns(big = false): void {
  hiss(big ? 2.4 : 1.4, 520, 0.6, big ? 0.05 : 0.035, 0, 'lowpass', 0.5);
  const notes = big ? [784, 988, 1175, 1568, 1319, 1760] : [988, 1319, 1568];
  notes.forEach((f, i) => tone(f, 0.05, 1.4, 0.2 + i * 0.22, 'sine'));
}

/**
 * The finale's fireworks, kept soft for an older ear: a whistle up, a muffled
 * thump and a crackle, a few times over.
 */
export function sfxFireworks(bursts = 5): void {
  for (let i = 0; i < bursts; i++) {
    const d = 0.3 + i * 0.6 + Math.random() * 0.2;
    tone(900 + Math.random() * 300, 0.025, 0.55, d - 0.55, 'sine', 1900);
    tone(90, 0.16, 0.5, d, 'sine', 45);
    hiss(0.35, 1200, 0.8, 0.05, d);
    for (let k = 0; k < 6; k++) hiss(0.04, 3000 + Math.random() * 2000, 2, 0.03, d + 0.15 + k * 0.07 + Math.random() * 0.05);
  }
}
