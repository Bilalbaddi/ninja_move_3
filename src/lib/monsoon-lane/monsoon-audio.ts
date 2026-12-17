// monsoon-audio.ts — every Monsoon Lane sound and line, for all three levels.
// Synthesised only: no audio files. Its own lazy AudioContext, every call
// wrapped in try/catch, a guarded speech queue. Called on state changes and on
// the lane's own slow timer, never once per video frame.
//
// The lane: soft monsoon rain on the road and on tin awnings, drips off the
// eaves, a crow now and then, far-off thunder rolling over the sea, and once
// in a while a bicycle bell going past at the end of the lane.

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
    console.warn('[Monsoon][AUDIO] tone failed:', (e as Error).message);
  }
}

/** Filtered noise: water, rain, paper. */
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
    console.warn('[Monsoon][AUDIO] noise failed:', (e as Error).message);
  }
}

// ============================================================
// The moments
// ============================================================

/** The puddle fills and the bar appears: a trickle of water and a soft rising shimmer. */
export function sfxAppear(): void {
  for (let i = 0; i < 4; i++) tone(520 + i * 140, 90, 'sine', 0.05, i * 70, 760 + i * 160, 6);
  hiss(520, 1400, 0.8, 0.05, 'bandpass', 40, 120);
  tone(988, 380, 'sine', 0.05, 260, 1320, 50);
}

/** A foot leaves the ground: a light whoosh. */
export function sfxLift(): void {
  hiss(220, 900, 0.7, 0.06, 'bandpass', 0, 50);
}

/** A foot rises over the bar: a bright little bell. */
export function sfxClear(): void {
  tone(1568, 260, 'sine', 0.1, 0, undefined, 4);
  tone(2349, 340, 'sine', 0.05, 30, undefined, 4);
}

/** Both feet down on the wet stone: a soft step and a tiny splash. */
export function sfxLand(): void {
  tone(120, 140, 'sine', 0.22, 0, 70, 3);
  hiss(160, 2400, 0.9, 0.05, 'bandpass', 10, 6);
}

/** A dry crossing: a warm, rising three-note chime and a soft shimmer, like rain on glass. */
export function sfxDry(): void {
  const notes = [659, 880, 1175];
  notes.forEach((f, i) => tone(f, 460, 'sine', 0.12, i * 85, undefined, 8));
  tone(1760, 700, 'sine', 0.04, 240, 1976, 30);
  for (let i = 0; i < 5; i++) tone(2400 + Math.random() * 1600, 40, 'sine', 0.015, 300 + i * 70, undefined, 2);
}

/** Across, but settled late: one gentle note. */
export function sfxLate(): void {
  tone(587, 260, 'triangle', 0.11);
}

/** A splash: a burst of water, a plop, and drops falling back. */
export function sfxSplash(): void {
  hiss(420, 1800, 0.6, 0.2, 'bandpass', 0, 4, 500);
  hiss(260, 3800, 1.2, 0.08, 'bandpass', 20, 4);
  tone(380, 120, 'sine', 0.14, 30, 140, 3);
  for (let i = 0; i < 6; i++) {
    const f = 1500 + Math.random() * 1800;
    tone(f, 45, 'sine', 0.03, 180 + i * 55 + Math.random() * 30, f * 0.7, 2);
  }
}

/** A street light comes on: a faint electric hum and a clear tink. */
export function sfxLamp(): void {
  tone(120, 360, 'sawtooth', 0.012, 0, undefined, 40);
  tone(1319, 220, 'sine', 0.06, 120, undefined, 4);
}

/** Home: the door bell's "ding-dong", and a warm chord. */
export function sfxFinale(): void {
  tone(1047, 900, 'sine', 0.13, 0, undefined, 5);
  tone(831, 1300, 'sine', 0.13, 420, undefined, 5);
  tone(523, 1600, 'sine', 0.08, 900, undefined, 20);
  tone(659, 1600, 'sine', 0.07, 960, undefined, 20);
  tone(784, 1600, 'sine', 0.07, 1020, undefined, 20);
}

/**
 * Level 3: a scooter goes by at the end of the lane, and its wave surges down
 * it. A two-stroke engine passing (its pitch dropping as it goes), a quick
 * double toot of its horn, and the water rolling in under the foot.
 */
export function sfxWave(): void {
  tone(150, 1300, 'sawtooth', 0.022, 0, 92, 260);
  tone(300, 1100, 'square', 0.008, 60, 180, 240);
  tone(440, 110, 'square', 0.03, 120, undefined, 6);
  tone(440, 150, 'square', 0.03, 300, undefined, 6);
  hiss(1600, 420, 0.7, 0.1, 'lowpass', 500, 700, 900);
  hiss(1200, 1400, 0.8, 0.045, 'bandpass', 750, 500, 600);
}

/** Level 3: the wave has passed. The water settles, and one clear, calm note. */
export function sfxPassed(): void {
  hiss(700, 900, 0.7, 0.03, 'lowpass', 0, 200, 400);
  tone(784, 520, 'sine', 0.09, 60, undefined, 10);
  tone(1175, 620, 'sine', 0.05, 160, undefined, 14);
}

/**
 * Level 1: the drum that starts the march. A dhol's opening phrase: the deep
 * bass head twice, the high slap, and the bass again, then it falls silent
 * (the player marches at their own pace, never to a beat).
 */
export function sfxDrum(): void {
  const bass = (delayMs: number, gain: number) => {
    tone(110, 320, 'sine', gain, delayMs, 52, 3);
    hiss(90, 300, 1.2, gain * 0.25, 'lowpass', delayMs, 2);
  };
  const slap = (delayMs: number) => {
    tone(420, 90, 'triangle', 0.09, delayMs, 300, 2);
    hiss(80, 2600, 1.4, 0.07, 'bandpass', delayMs, 2);
  };
  bass(0, 0.34);
  bass(230, 0.26);
  slap(460);
  slap(580);
  bass(700, 0.36);
}

/** Level 1: a clean step, the knee over the line: a soft slap of the foot on wet road and a small plip. */
export function sfxStep(): void {
  hiss(110, 1500, 0.9, 0.035, 'bandpass', 0, 4);
  tone(900, 70, 'sine', 0.028, 15, 1250, 3);
}

/** Calibration lock. */
export function playCalibrationBeep(): void {
  tone(800, 200, 'sine', 0.28);
}

/** Countdown tick: a drop on a tin roof. */
export function playCountdownTick(): void {
  tone(700, 70, 'triangle', 0.2, 0, 420, 2);
}

/** The countdown's last, brighter tone. */
export function playCountdownGo(): void {
  tone(880, 260, 'sine', 0.24);
  tone(1320, 320, 'sine', 0.12, 60);
}

// ============================================================
// The lane: rain, drips, a crow, thunder far away
// ============================================================

let rain: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
let dripTimer: ReturnType<typeof setTimeout> | null = null;
let eventTimer: ReturnType<typeof setTimeout> | null = null;
/** How hard it rains, 0..1 (Level 1's first showers are light). */
let rainLevel = 0.45;

function rainGain(): number {
  return 0.018 + 0.05 * rainLevel;
}

/** Set how hard it rains, 0..1. */
export function setRainLevel(level: number): void {
  rainLevel = Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : 0.45;
  const r = rain;
  if (!r) return;
  try {
    const ctx = getCtx();
    r.gain.gain.setTargetAtTime(rainGain(), ctx.currentTime, 1.2);
  } catch { /* the rain keeps its level */ }
}

/** A crow on the wires: two hoarse caws. */
function crow(): void {
  for (let i = 0; i < 2; i++) {
    tone(520, 220, 'sawtooth', 0.018, i * 320, 380, 20);
    hiss(240, 900, 2, 0.02, 'bandpass', i * 320, 20);
  }
}

/** Distant monsoon thunder: a long, low roll from far over the sea. Never a crack overhead. */
function thunder(): void {
  hiss(2600, 220, 0.7, 0.06, 'lowpass', 0, 480);
  hiss(1800, 340, 0.8, 0.035, 'lowpass', 400, 300);
}

/** A bicycle bell at the end of the lane. */
function bicycleBell(): void {
  for (let i = 0; i < 2; i++) {
    tone(2637, 160, 'sine', 0.022, i * 140, undefined, 2);
    tone(3520, 120, 'sine', 0.012, i * 140, undefined, 2);
  }
}

function scheduleDrip(): void {
  dripTimer = setTimeout(() => {
    if (!rain) return;
    // A drop off the eaves into a puddle: a short, falling plink.
    const f = 1200 + Math.random() * 1400;
    tone(f, 60, 'sine', 0.016 + rainLevel * 0.01, 0, f * 0.55, 2);
    scheduleDrip();
  }, 220 + Math.random() * 520);
}

// The Flooded Lane (Level 2): an open drain gurgling, water sloshing past.
let floodOn = false;
let floodTimer: ReturnType<typeof setTimeout> | null = null;

/** Water swallowed by a drain: a run of low bubbles, each rising in pitch. */
function gurgle(): void {
  const n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const f = 140 + Math.random() * 120;
    tone(f, 90, 'sine', 0.03, i * (70 + Math.random() * 60), f * 1.9, 8);
  }
}

/** A slow wave of floodwater sloshing along the walls. */
function slosh(): void {
  hiss(1400, 520, 0.6, 0.03, 'lowpass', 0, 420);
}

function scheduleFlood(): void {
  floodTimer = setTimeout(() => {
    if (!rain || !floodOn) return;
    if (Math.random() < 0.6) gurgle();
    else slosh();
    scheduleFlood();
  }, 2600 + Math.random() * 3200);
}

/** The flood's own sounds, under the rain (Level 2). Kept across a pause; off by default. */
export function setFlood(on: boolean): void {
  floodOn = on;
  if (floodTimer) clearTimeout(floodTimer);
  floodTimer = null;
  if (on && rain) scheduleFlood();
}

// High Tide (Level 3): the sea booming on the wall at the end of the lane,
// and the backwash hissing down the stones after each breaker.
let tideOn = false;
let tideTimer: ReturnType<typeof setTimeout> | null = null;

/** A breaker on the sea wall: a deep boom, then the backwash. */
function breaker(): void {
  hiss(2200, 160, 0.6, 0.075, 'lowpass', 0, 260, 90);
  tone(58, 900, 'sine', 0.06, 40, 40, 120);
  hiss(1900, 1200, 0.5, 0.025, 'bandpass', 900, 600, 2600);
}

function scheduleTide(): void {
  tideTimer = setTimeout(() => {
    if (!rain || !tideOn) return;
    breaker();
    scheduleTide();
  }, 4200 + Math.random() * 3800);
}

/** The sea's own sounds, under the rain (Level 3). Kept across a pause; off by default. */
export function setTide(on: boolean): void {
  tideOn = on;
  if (tideTimer) clearTimeout(tideTimer);
  tideTimer = null;
  if (on && rain) scheduleTide();
}

function scheduleEvent(): void {
  eventTimer = setTimeout(() => {
    if (!rain) return;
    const r = Math.random();
    if (r < 0.35) crow();
    else if (r < 0.6) thunder();
    else if (r < 0.75) bicycleBell();
    scheduleEvent();
  }, 7000 + Math.random() * 8000);
}

/** Start the lane's rain (idempotent). */
export function startLane(): void {
  try {
    if (rain) return;
    const ctx = getCtx();
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx);
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 700;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 6500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(rainGain(), ctx.currentTime + 2.2);
    // A slow swell, like gusts sweeping the rain along the lane.
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.09;
    lfoGain.gain.value = 0.008;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    lfo.start();
    src.connect(hp);
    hp.connect(lp);
    lp.connect(g);
    g.connect(out(ctx));
    src.start();
    rain = { src, gain: g };
    scheduleDrip();
    scheduleEvent();
    if (floodOn) scheduleFlood();
    if (tideOn) scheduleTide();
  } catch (e) {
    console.warn('[Monsoon][AUDIO] lane failed:', (e as Error).message);
  }
}

/** Stop the lane's rain (idempotent). */
export function stopLane(): void {
  if (dripTimer) clearTimeout(dripTimer);
  if (eventTimer) clearTimeout(eventTimer);
  if (floodTimer) clearTimeout(floodTimer);
  if (tideTimer) clearTimeout(tideTimer);
  dripTimer = null;
  eventTimer = null;
  floodTimer = null;
  tideTimer = null;
  const r = rain;
  rain = null;
  if (!r) return;
  try {
    const ctx = getCtx();
    r.gain.gain.cancelScheduledValues(ctx.currentTime);
    r.gain.gain.setValueAtTime(Math.max(0.0001, r.gain.gain.value), ctx.currentTime);
    r.gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    r.src.stop(ctx.currentTime + 0.55);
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
    utterance.rate = 0.97;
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
      if (e.error !== 'interrupted') console.warn('[Monsoon][AUDIO] speech error:', e.error);
      done();
    };

    safetyTimeoutId = setTimeout(done, Math.max(3000, text.length * 110));
    window.speechSynthesis.speak(utterance);
  } catch {
    isSpeaking = false;
    currentUtterance = null;
  }
}
