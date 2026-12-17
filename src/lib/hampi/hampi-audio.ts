// hampi-audio.ts — every Boulders of Hampi sound and line, for all three
// levels. Synthesised only: no audio files. Its own lazy AudioContext, every
// call wrapped in try/catch, a guarded speech queue. Called on state changes
// and on the river's own slow timer, never once per video frame.
//
// Hampi at sunrise: the Tungabhadra running over its rocks, a koel calling
// from the banana groves, parakeets crossing to the ruins, and now and then a
// bell from the temple across the water. Under it all a tanpura drone, the
// four slow plucks of Pa, Sa, Sa, low Sa, the way a morning raga begins.
// Every still landing rings a small brass bell; at the end of a clean level
// the temple bells ring out.

let audioCtx: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;
let master: GainNode | null = null;

function getCtx(): AudioContext {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    audioCtx.onstatechange = () => {
      if (audioCtx && (audioCtx.state === 'interrupted' || audioCtx.state === 'suspended')) {
        audioCtx.resume().catch(() => {});
      }
    };
  }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

function out(ctx: AudioContext): AudioNode {
  if (!master) {
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
  }
  return master;
}

function noise(ctx: AudioContext): AudioBuffer {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

/** One enveloped tone, `delayMs` after now, optionally gliding to `toFreq`. */
function tone(freq: number, durationMs: number, type: OscillatorType = 'sine', gain = 0.25, delayMs = 0, toFreq?: number, attackMs = 6): void {
  try {
    const ctx = getCtx();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const start = ctx.currentTime + delayMs / 1000;
    const end = start + durationMs / 1000;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (toFreq) osc.frequency.exponentialRampToValueAtTime(toFreq, end);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + attackMs / 1000);
    g.gain.exponentialRampToValueAtTime(0.0008, end);
    osc.connect(g);
    g.connect(out(ctx));
    osc.start(start);
    osc.stop(end + 0.03);
  } catch (e) {
    console.warn('[Hampi][AUDIO] tone failed:', (e as Error).message);
  }
}

/** Filtered noise: water, breath, grit. */
function hiss(
  durationMs: number, filterHz: number, q: number, gain: number, type: BiquadFilterType = 'bandpass', delayMs = 0, attackMs = 4, toHz?: number,
): void {
  try {
    const ctx = getCtx();
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx);
    const f = ctx.createBiquadFilter();
    f.type = type;
    const start = ctx.currentTime + delayMs / 1000;
    const end = start + durationMs / 1000;
    f.frequency.setValueAtTime(filterHz, start);
    if (toHz) f.frequency.exponentialRampToValueAtTime(toHz, end);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + attackMs / 1000);
    g.gain.exponentialRampToValueAtTime(0.0008, end);
    src.connect(f);
    f.connect(g);
    g.connect(out(ctx));
    src.start(start, Math.random() * 1.2);
    src.stop(end + 0.03);
  } catch (e) {
    console.warn('[Hampi][AUDIO] noise failed:', (e as Error).message);
  }
}

/**
 * A cast bronze bell: the hum an octave down, the strike tone, a minor third,
 * a fifth, the octave and two bright upper partials, each dying away at its
 * own rate, and a breath of noise for the clapper.
 */
function bell(freq: number, gain = 0.1, delayMs = 0, ringMs = 2600): void {
  const partials: readonly (readonly [number, number, number])[] = [
    [0.5, 0.55, 1.0],
    [1, 1, 0.85],
    [1.19, 0.42, 0.6],
    [1.5, 0.3, 0.5],
    [2, 0.36, 0.42],
    [2.74, 0.16, 0.26],
    [3.76, 0.09, 0.18],
  ];
  for (const [ratio, level, life] of partials) {
    tone(freq * ratio * (1 + (Math.random() - 0.5) * 0.002), ringMs * life, 'sine', gain * level, delayMs, undefined, 3);
  }
  hiss(60, freq * 3, 2, gain * 0.25, 'bandpass', delayMs, 2);
}

// ============================================================
// Calibration and countdown
// ============================================================

export function playCalibrationBeep(): void {
  bell(880, 0.07, 0, 1400);
}

export function playCountdownTick(): void {
  tone(660, 130, 'sine', 0.12);
  tone(1320, 90, 'sine', 0.03);
}

export function playCountdownGo(): void {
  bell(523, 0.1, 0, 2200);
}

// ============================================================
// The crossings
// ============================================================

/** A rock lights: a soft two-note call, like a struck stone pillar of the Vittala temple. */
export function sfxLit(): void {
  tone(392, 380, 'sine', 0.06);
  tone(588, 520, 'sine', 0.045, 90);
  tone(1176, 260, 'sine', 0.012, 90);
}

/** The foot lands: a dry stone tok, low and short. */
export function sfxLand(): void {
  tone(150, 140, 'sine', 0.2, 0, 92, 2);
  hiss(70, 900, 1.2, 0.05, 'bandpass', 0, 2);
}

/** The rock turns gold: a small brass bell. */
export function sfxGold(): void {
  bell(1046, 0.055, 0, 1900);
  tone(2093, 600, 'sine', 0.012, 120);
}

/**
 * Where the level is played: the river bank (water over the rocks) or the
 * boulder field (wind over the granite, a kite overhead, grit at a slide).
 * Set once by the engine as the round starts.
 */
export type HampiAmbience = 'river' | 'field';
let ambience: HampiAmbience = 'river';

export function setHampiAmbience(a: HampiAmbience): void {
  ambience = a;
}

/** A leap leaves the rock: a soft rush of air. */
export function sfxTakeoff(): void {
  hiss(260, 520, 0.9, 0.05, 'bandpass', 0, 30, 1500);
}

/** A slide off the rock: a splash at the water's edge (or grit rattling down the gap), and a langur's whoop from the boulders. */
export function sfxSlide(): void {
  if (ambience === 'field') {
    // Chips of granite skittering off the edge and clattering down between the boulders, and the dust after them.
    for (let i = 0; i < 9; i++) {
      const d = 40 + i * 55 + Math.random() * 45;
      hiss(26, 2200 + Math.random() * 2400, 4, 0.05 * (1 - i / 12), 'bandpass', d, 1);
      tone(700 + Math.random() * 500, 40, 'triangle', 0.018, d + 6);
    }
    hiss(700, 380, 0.7, 0.05, 'lowpass', 60, 40);
    langurWhoop(320);
    return;
  }
  hiss(420, 1400, 0.8, 0.12, 'bandpass', 0, 6, 320);
  hiss(260, 3200, 1.5, 0.03, 'bandpass', 60, 4, 1400);
  for (let i = 0; i < 4; i++) tone(1400 + Math.random() * 900, 70, 'sine', 0.02, 120 + i * 70 + Math.random() * 40);
  langurWhoop(260);
}

function langurWhoop(delayMs: number): void {
  tone(430, 240, 'triangle', 0.035, delayMs, 820, 20);
  tone(800, 300, 'triangle', 0.03, delayMs + 240, 520, 10);
  tone(470, 200, 'triangle', 0.022, delayMs + 620, 760, 20);
}

/** A cue the player cannot miss without looking: a single low pillar note. */
export function sfxCue(): void {
  tone(294, 300, 'sine', 0.05);
}

/** Two still landings in a row on the two legs: a soft run of temple bells. */
export function sfxCheer(): void {
  bell(784, 0.05, 0, 1600);
  bell(988, 0.045, 160, 1600);
}

/** The halfway rest: a long breath of a bell, far off. */
export function sfxRest(): void {
  bell(392, 0.045, 0, 3200);
}

/** The ending: the temple's bells, all of them, ringing out across the river. */
export function playTempleBells(full: boolean): void {
  const run = full ? [392, 523, 659, 784, 523, 659, 392, 1046] : [392, 523, 392];
  run.forEach((f, i) => bell(f, 0.075, i * 340, 3000));
  if (full) bell(196, 0.09, run.length * 340 + 200, 5200);
}

export function playCompleteChime(): void {
  bell(523, 0.07, 0, 2600);
  bell(784, 0.05, 260, 2600);
}

// ============================================================
// The river: water, birds, the tanpura
// ============================================================

let river: { src: AudioBufferSourceNode; gain: GainNode; lfo: OscillatorNode; shimmer: AudioBufferSourceNode } | null = null;
let birdTimer: ReturnType<typeof setTimeout> | null = null;
let droneTimer: ReturnType<typeof setTimeout> | null = null;
let droneStep = 0;

/** One tanpura pluck: a bright string sound that blooms and fades slowly, with its own buzz (jivari). */
function tanpura(freq: number, gain: number): void {
  try {
    const ctx = getCtx();
    const start = ctx.currentTime;
    const end = start + 3.6;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'sawtooth';
    osc.frequency.value = freq;
    osc2.frequency.value = freq * 1.003;
    lp.type = 'lowpass';
    lp.Q.value = 6;
    lp.frequency.setValueAtTime(2600, start);
    lp.frequency.exponentialRampToValueAtTime(700, start + 1.2);
    lp.frequency.exponentialRampToValueAtTime(380, end);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.03);
    g.gain.exponentialRampToValueAtTime(gain * 0.45, start + 1.4);
    g.gain.exponentialRampToValueAtTime(0.0006, end);
    osc.connect(lp);
    osc2.connect(lp);
    lp.connect(g);
    g.connect(out(ctx));
    osc.start(start);
    osc2.start(start);
    osc.stop(end + 0.05);
    osc2.stop(end + 0.05);
  } catch (e) {
    console.warn('[Hampi][AUDIO] tanpura failed:', (e as Error).message);
  }
}

/** Sa at C#3. The cycle: Pa, Sa, Sa, low Sa. */
const SA = 138.6;
const DRONE_CYCLE: readonly number[] = [SA * 1.5, SA * 2, SA * 2, SA];

function droneNext(): void {
  if (!river) return;
  const f = DRONE_CYCLE[droneStep % DRONE_CYCLE.length];
  tanpura(f, droneStep % 4 === 3 ? 0.03 : 0.022);
  droneStep++;
  droneTimer = setTimeout(droneNext, droneStep % 4 === 0 ? 1700 : 1150);
}

function koel(): void {
  // Ku-oo, rising each time: the koel of an Indian summer morning.
  for (let i = 0; i < 3; i++) {
    const base = 620 + i * 60;
    tone(base, 170, 'sine', 0.018, i * 620);
    tone(base * 1.32, 330, 'sine', 0.022, i * 620 + 170, base * 1.45, 20);
  }
}

function parakeets(): void {
  for (let i = 0; i < 5; i++) tone(2400 + Math.random() * 700, 60, 'square', 0.004, i * 110 + Math.random() * 40, 3000, 2);
}

/** A Brahminy kite wheeling over the boulders: its thin, wavering, falling cry. */
function kite(): void {
  tone(1900, 900, 'sine', 0.014, 0, 1250, 60);
  tone(1960, 700, 'sine', 0.008, 30, 1300, 60);
  tone(1700, 600, 'sine', 0.01, 1050, 1150, 40);
}

/** Bee-eaters hawking from a thorn bush: a quick rolling trill. */
function beeEaters(): void {
  for (let i = 0; i < 6; i++) tone(2900 + (i % 2) * 260, 55, 'sine', 0.008, i * 70, 3300, 3);
}

function birdNext(): void {
  if (!river) return;
  const r = Math.random();
  if (ambience === 'field') {
    if (r < 0.35) kite();
    else if (r < 0.65) beeEaters();
    else if (r < 0.85) koel();
    else bell(330, 0.02, 0, 3000);
    birdTimer = setTimeout(birdNext, 8000 + Math.random() * 9000);
    return;
  }
  if (r < 0.4) koel();
  else if (r < 0.75) parakeets();
  else bell(330, 0.02, 0, 3000);
  birdTimer = setTimeout(birdNext, 9000 + Math.random() * 9000);
}

/** The river bank's sound, from the countdown to the end (idempotent). */
export function startRiver(): void {
  if (river) return;
  try {
    const ctx = getCtx();
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx);
    src.loop = true;
    // The river: a low rush. The boulder field: the wind, lower and gustier, rising and falling slowly.
    const field = ambience === 'field';
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = field ? 360 : 520;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(field ? 0.024 : 0.03, ctx.currentTime + 2.5);
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = field ? 0.06 : 0.09;
    lfoGain.gain.value = field ? 0.016 : 0.012;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    lfo.start();
    src.connect(lp);
    lp.connect(g);
    g.connect(out(ctx));
    src.start(0, Math.random());
    // The water over the rocks: a thin bright shimmer above the low rush.
    const shimmer = ctx.createBufferSource();
    shimmer.buffer = noise(ctx);
    shimmer.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    // The water over the rocks; or the wind's thin whistle through the gaps between the boulders.
    bp.frequency.value = field ? 1100 : 2200;
    bp.Q.value = field ? 2.2 : 0.7;
    const sg = ctx.createGain();
    sg.gain.value = field ? 0.0025 : 0.004;
    shimmer.connect(bp);
    bp.connect(sg);
    sg.connect(g);
    shimmer.start(0, Math.random());
    river = { src, gain: g, lfo, shimmer };
    droneStep = 0;
    droneTimer = setTimeout(droneNext, 600);
    birdTimer = setTimeout(birdNext, 3500);
  } catch (e) {
    console.warn('[Hampi][AUDIO] river failed:', (e as Error).message);
  }
}

/** Stop the river bank's sound (idempotent). */
export function stopRiver(): void {
  if (birdTimer) clearTimeout(birdTimer);
  if (droneTimer) clearTimeout(droneTimer);
  birdTimer = null;
  droneTimer = null;
  const r = river;
  river = null;
  if (!r) return;
  try {
    const ctx = getCtx();
    r.gain.gain.cancelScheduledValues(ctx.currentTime);
    r.gain.gain.setValueAtTime(Math.max(0.0001, r.gain.gain.value), ctx.currentTime);
    r.gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    r.src.stop(ctx.currentTime + 0.65);
    r.shimmer.stop(ctx.currentTime + 0.65);
    r.lfo.stop(ctx.currentTime + 0.65);
  } catch { /* already stopped */ }
}

// ============================================================
// Speech — guarded queue with priority
// ============================================================
let speechQueue: string[] = [];
let isSpeaking = false;
let currentUtterance: (SpeechSynthesisUtterance & { _text?: string }) | null = null;
let safetyTimeoutId: ReturnType<typeof setTimeout> | null = null;

function hasSpeech(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

/** Queue a line. Returns true when the line was queued or spoken. */
export function speak(text: string, priority: 'high' | 'normal' = 'normal'): boolean {
  try {
    if (!hasSpeech() || !text) return false;
    if (priority === 'high') {
      window.speechSynthesis.cancel();
      if (safetyTimeoutId) clearTimeout(safetyTimeoutId);
      speechQueue = [];
      isSpeaking = false;
      currentUtterance = null;
      speakNext(text);
      return true;
    }
    const alreadyQueued = speechQueue.includes(text);
    const alreadySpeaking = isSpeaking && currentUtterance?._text === text;
    if (alreadyQueued || alreadySpeaking) return false;
    // Keep the queue short: an old instruction is worse than none.
    if (speechQueue.length >= 2) speechQueue.shift();
    speechQueue.push(text);
    processQueue();
    return true;
  } catch {
    return false;
  }
}

export function cancelAllSpeech(): void {
  try {
    if (hasSpeech()) window.speechSynthesis.cancel();
  } catch { /* speech unavailable */ }
  if (safetyTimeoutId) clearTimeout(safetyTimeoutId);
  speechQueue = [];
  isSpeaking = false;
  currentUtterance = null;
}

function processQueue(): void {
  if (isSpeaking || speechQueue.length === 0) return;
  speakNext(speechQueue.shift() as string);
}

function speakNext(text: string): void {
  try {
    const utterance = new SpeechSynthesisUtterance(text) as SpeechSynthesisUtterance & { _text?: string };
    utterance.rate = 0.95;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;
    utterance._text = text;
    isSpeaking = true;
    currentUtterance = utterance;

    const done = () => {
      if (safetyTimeoutId) clearTimeout(safetyTimeoutId);
      if (currentUtterance !== utterance) return;
      isSpeaking = false;
      currentUtterance = null;
      processQueue();
    };
    utterance.onend = done;
    utterance.onerror = (e) => {
      if (e.error !== 'interrupted') console.warn('[Hampi][AUDIO] speech error:', e.error);
      done();
    };

    safetyTimeoutId = setTimeout(done, Math.max(3000, text.length * 110));
    window.speechSynthesis.speak(utterance);
  } catch {
    isSpeaking = false;
    currentUtterance = null;
  }
}
