// mango-audio.ts — every Mango Season sound and line, for all three levels.
// Synthesised only: no audio files. Its own lazy AudioContext, every call
// wrapped in try/catch, a guarded speech queue. Called on state changes and on
// the orchard's own slow timer, never once per video frame.
//
// The orchard: a warm breeze in the leaves, a koel calling from the far trees
// now and then (the bird of the Indian summer), a bulbul answering.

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
    console.warn('[Mango][AUDIO] tone failed:', (e as Error).message);
  }
}

/** Filtered noise: leaves, dust, straw. */
function hiss(durationMs: number, filterHz: number, q: number, gain: number, type: BiquadFilterType = 'bandpass', delayMs = 0, attackMs = 4): void {
  try {
    const ctx = getCtx();
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx);
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = filterHz;
    f.Q.value = q;
    const g = ctx.createGain();
    const start = ctx.currentTime + delayMs / 1000;
    const end = start + durationMs / 1000;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + attackMs / 1000);
    g.gain.exponentialRampToValueAtTime(0.0008, end);
    src.connect(f);
    f.connect(g);
    g.connect(out(ctx));
    src.start(start, Math.random() * 1.2);
    src.stop(end + 0.03);
  } catch (e) {
    console.warn('[Mango][AUDIO] noise failed:', (e as Error).message);
  }
}

// ============================================================
// The moments
// ============================================================

/** A new mango glows on the branch: a soft rising shimmer. */
export function sfxAppear(): void {
  tone(880, 380, 'sine', 0.08, 0, 1320, 60);
  tone(1320, 420, 'sine', 0.06, 120, 1760, 60);
}

/** Feet leave the floor: a light whoosh. */
export function sfxTakeoff(): void {
  hiss(260, 900, 0.7, 0.08, 'bandpass', 0, 60);
}

/** The mango comes off the branch: a leafy rustle and a crisp snap. */
export function sfxPluck(): void {
  hiss(320, 3200, 0.8, 0.16, 'bandpass', 0, 10);
  tone(1500, 45, 'square', 0.06, 30);
  tone(760, 140, 'triangle', 0.12, 40, 520);
}

/** A jump that fell short shakes the branch, and the mango drops into the hands. */
export function sfxShake(): void {
  hiss(520, 2600, 0.6, 0.14, 'bandpass', 0, 20);
  hiss(380, 1800, 0.6, 0.1, 'bandpass', 160, 20);
}

/** Feet back on the red earth: a soft, low thud. */
export function sfxLand(): void {
  tone(110, 160, 'sine', 0.28, 0, 60, 3);
  hiss(220, 420, 0.9, 0.12, 'lowpass');
}

/** A steady landing turns the mango gold: a bright, warm arpeggio with a shimmer. */
export function sfxGolden(): void {
  const notes = [784, 988, 1175, 1568];
  notes.forEach((f, i) => tone(f, 420, 'sine', 0.13, i * 70, undefined, 8));
  tone(2349, 700, 'sine', 0.04, 260, 2637, 30);
}

/** A landing that settled late: a single gentle note. */
export function sfxRipe(): void {
  tone(660, 260, 'triangle', 0.12);
}

/** The mango drops into the straw of the basket: a rustle and a woody thump. */
export function sfxBasket(): void {
  hiss(300, 1500, 0.7, 0.14, 'bandpass', 0, 10);
  tone(180, 140, 'triangle', 0.2, 30, 120);
  tone(523, 120, 'sine', 0.08, 120);
  tone(784, 200, 'sine', 0.08, 200);
}

/** "A little lower": two soft descending notes. */
export function sfxLower(): void {
  tone(587, 130, 'sine', 0.1);
  tone(440, 180, 'sine', 0.1, 140);
}

/** A monkey chatters and snatches the mango: quick, cheeky "kek-kek-kek". */
export function sfxMonkey(): void {
  for (let i = 0; i < 5; i++) {
    tone(900 + (i % 2) * 260, 55, 'square', 0.05, i * 85, 1400 + (i % 2) * 200, 3);
  }
  hiss(420, 2400, 1.2, 0.12, 'bandpass', 90, 10);
}

/** The finale: Grandfather's brass bell and a bright chord. */
export function sfxFinale(): void {
  tone(523, 1400, 'sine', 0.12, 0, undefined, 10);
  tone(659, 1400, 'sine', 0.1, 80, undefined, 10);
  tone(784, 1400, 'sine', 0.1, 160, undefined, 10);
  tone(1046, 1600, 'sine', 0.08, 260, undefined, 10);
  tone(2093, 900, 'sine', 0.03, 300, undefined, 10);
}

/** Calibration lock. */
export function playCalibrationBeep(): void {
  tone(800, 200, 'sine', 0.28);
}

/** Countdown tick: a woody knock. */
export function playCountdownTick(): void {
  tone(520, 90, 'triangle', 0.2);
}

/** The countdown's last, brighter tone. */
export function playCountdownGo(): void {
  tone(880, 260, 'sine', 0.24);
  tone(1320, 320, 'sine', 0.12, 60);
}

/** The arms-up reach is measured. */
export function playReachChime(): void {
  tone(988, 160, 'sine', 0.16);
  tone(1319, 240, 'sine', 0.14, 120);
}

// ============================================================
// The orchard: breeze and birds, on a slow timer
// ============================================================

let breeze: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
let birdTimer: ReturnType<typeof setTimeout> | null = null;

/** The koel: a rising two-note "ku-oo", repeated a few times, each a little higher. */
function koel(): void {
  const base = 620 + Math.random() * 80;
  for (let i = 0; i < 3; i++) {
    const d = i * 620;
    const f = base * (1 + i * 0.06);
    tone(f * 0.82, 160, 'sine', 0.035, d, f * 0.9, 30);
    tone(f, 300, 'sine', 0.045, d + 170, f * 1.12, 40);
  }
}

/** A red-whiskered bulbul: a quick, liquid phrase. */
function bulbul(): void {
  const b = 1800 + Math.random() * 300;
  tone(b, 90, 'sine', 0.025, 0, b * 1.3, 10);
  tone(b * 1.25, 80, 'sine', 0.022, 110, b * 0.9, 10);
  tone(b * 1.1, 140, 'sine', 0.022, 210, b * 1.4, 10);
}

/** Level 2: the troop on the wall chatters now and then, far off and quiet. */
let chatter = false;

/** Turn the troop's distant chatter on or off (it plays only while the orchard ambience runs). */
export function setMonkeyChatter(on: boolean): void {
  chatter = on;
}

/** A bonnet macaque's soft "krr-kek-kek", far away. */
function troopChatter(): void {
  const b = 1150 + Math.random() * 250;
  const n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    tone(b * (i % 2 ? 1.18 : 1), 45, 'triangle', 0.018, i * 110, b * 1.35, 4);
  }
  hiss(260, 2200, 1.4, 0.03, 'bandpass', 40, 12);
}

// ------------------------------------------------------------
// Level 3, Before the Rain: the monsoon closing in
// ------------------------------------------------------------

/** How close the monsoon is, 0..1 (Level 3 only; 0 everywhere else). */
let storm = 0;
/** The breeze's resting gain; the wind rises with the storm. */
const BREEZE_GAIN = 0.03;
const STORM_WIND_GAIN = 0.035;

let rainWanted = false;
let rain: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
let dripTimer: ReturnType<typeof setTimeout> | null = null;

function breezeTarget(): number {
  return BREEZE_GAIN + STORM_WIND_GAIN * storm;
}

/**
 * Set how close the monsoon is, 0..1. The wind in the leaves rises with it,
 * and far-off thunder rolls in now and then. Never a crack overhead: the
 * thunder is always distant, so nothing startles.
 */
export function setStorm(level: number): void {
  storm = Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : 0;
  const b = breeze;
  if (!b) return;
  try {
    const ctx = getCtx();
    b.gain.gain.setTargetAtTime(breezeTarget(), ctx.currentTime, 1.5);
  } catch { /* the breeze keeps its level */ }
}

/** Distant monsoon thunder: a long, low roll from far over the sea. */
function thunder(): void {
  const g = 0.05 + 0.06 * storm;
  hiss(2800, 240, 0.7, g, 'lowpass', 0, 480);
  hiss(2000, 380, 0.8, g * 0.55, 'lowpass', 380, 300);
  hiss(1500, 180, 0.6, g * 0.7, 'lowpass', 900, 520);
}

function scheduleDrip(): void {
  dripTimer = setTimeout(() => {
    if (!rain) return;
    // A heavy drop on a leaf: a short, high plink.
    const f = 1900 + Math.random() * 1600;
    tone(f, 40, 'sine', 0.018, 0, f * 0.7, 2);
    scheduleDrip();
  }, 140 + Math.random() * 320);
}

function beginRain(): void {
  if (rain) return;
  try {
    const ctx = getCtx();
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx);
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 2.5);
    src.connect(hp);
    hp.connect(lp);
    lp.connect(g);
    g.connect(out(ctx));
    src.start();
    rain = { src, gain: g };
    scheduleDrip();
  } catch (e) {
    console.warn('[Mango][AUDIO] rain failed:', (e as Error).message);
  }
}

function endRain(): void {
  if (dripTimer) clearTimeout(dripTimer);
  dripTimer = null;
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

/** The first drops: soft monsoon rain over the orchard (plays while the orchard ambience runs; a pause silences it, a resume brings it back). */
export function startRain(): void {
  rainWanted = true;
  if (breeze) beginRain();
}

/** Stop the rain (idempotent). */
export function stopRain(): void {
  rainWanted = false;
  endRain();
}

function scheduleBird(): void {
  birdTimer = setTimeout(() => {
    if (!breeze) return;
    if (storm > 0.15 && Math.random() < 0.2 + storm * 0.4) thunder();
    else if (chatter && Math.random() < 0.4) troopChatter();
    // The birds fall quieter as the storm comes in.
    else if (Math.random() < storm * 0.4) { /* a hush */ }
    else if (Math.random() < 0.55) koel();
    else bulbul();
    scheduleBird();
  }, 6000 + Math.random() * 7000);
}

/** Start the orchard's ambience (idempotent). */
export function startOrchard(): void {
  try {
    if (breeze) return;
    const ctx = getCtx();
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx);
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 700;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(breezeTarget(), ctx.currentTime + 2);
    // A slow swell, like wind moving through the canopy.
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.12;
    lfoGain.gain.value = 0.012;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    lfo.start();
    src.connect(f);
    f.connect(g);
    g.connect(out(ctx));
    src.start();
    breeze = { src, gain: g };
    if (rainWanted) beginRain();
    else setTimeout(koel, 1200);
    scheduleBird();
  } catch (e) {
    console.warn('[Mango][AUDIO] orchard failed:', (e as Error).message);
  }
}

/** Stop the orchard's ambience (idempotent). */
export function stopOrchard(): void {
  if (birdTimer) clearTimeout(birdTimer);
  birdTimer = null;
  endRain();
  const b = breeze;
  breeze = null;
  if (!b) return;
  try {
    const ctx = getCtx();
    b.gain.gain.cancelScheduledValues(ctx.currentTime);
    b.gain.gain.setValueAtTime(Math.max(0.0001, b.gain.gain.value), ctx.currentTime);
    b.gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    b.src.stop(ctx.currentTime + 0.45);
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
    if (e.error !== 'interrupted') console.warn('[Mango][AUDIO] speech error:', e.error);
    done();
  };

  safetyTimeoutId = setTimeout(done, Math.max(3000, text.length * 110));
  window.speechSynthesis.speak(utterance);
}
