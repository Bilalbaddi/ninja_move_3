// tea-audio.ts — every Tea Garden of Darjeeling sound and line, for all three
// levels. Synthesised only: no audio files. Its own lazy AudioContext, every
// call wrapped in try/catch, a guarded speech queue. Called on state changes
// and on the garden's own slow timer, never once per video frame.
//
// A Darjeeling garden in the morning: a breeze moving through the rows of
// tea, a cuckoo calling across the valley, bulbuls in the shade trees, now and
// then the far whistle of the toy train on its loop round the hill. Higher
// up the wind rises: off the valley on the Steep Terrace, and over the top of
// the garden on the Ridge, where prayer flags snap and a bell sounds far off. The music
// is a bamboo flute, soft and breathy, in the open notes of a morning raga.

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
    console.warn('[TeaGarden][AUDIO] tone failed:', (e as Error).message);
  }
}

/** Filtered noise: leaves, breath, pebbles, wicker. */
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
    console.warn('[TeaGarden][AUDIO] noise failed:', (e as Error).message);
  }
}

/**
 * A bamboo flute note: a soft sine with a little of its octave, a breath of
 * air at the start, and a gentle vibrato blooming once the note settles.
 */
function flute(freq: number, durationMs: number, delayMs = 0, gain = 0.07): void {
  try {
    const ctx = getCtx();
    const start = ctx.currentTime + delayMs / 1000;
    const end = start + durationMs / 1000;
    const osc = ctx.createOscillator();
    const over = ctx.createOscillator();
    const g = ctx.createGain();
    const og = ctx.createGain();
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    osc.type = 'sine';
    over.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.985, start);
    osc.frequency.exponentialRampToValueAtTime(freq, start + 0.07);
    over.frequency.setValueAtTime(freq * 2, start);
    vib.frequency.value = 5.2;
    vibGain.gain.setValueAtTime(0, start);
    vibGain.gain.linearRampToValueAtTime(freq * 0.007, start + Math.min(0.4, durationMs / 2000));
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.06);
    g.gain.setValueAtTime(gain, Math.max(start + 0.07, end - 0.18));
    g.gain.exponentialRampToValueAtTime(0.0008, end);
    og.gain.value = 0.12;
    osc.connect(g);
    over.connect(og);
    og.connect(g);
    g.connect(out(ctx));
    osc.start(start);
    over.start(start);
    vib.start(start);
    osc.stop(end + 0.05);
    over.stop(end + 0.05);
    vib.stop(end + 0.05);
  } catch (e) {
    console.warn('[TeaGarden][AUDIO] flute failed:', (e as Error).message);
  }
  // The breath across the mouth hole.
  hiss(Math.min(220, durationMs), freq * 2.2, 1.4, gain * 0.35, 'bandpass', delayMs, 20);
}

/** A small glass chime, the glint of fresh leaves catching the light. */
function chime(freq: number, delayMs = 0, gain = 0.035): void {
  tone(freq, 900, 'sine', gain, delayMs, undefined, 2);
  tone(freq * 2.76, 420, 'sine', gain * 0.3, delayMs, undefined, 2);
}

/* A morning raga's open notes (Bhupali: Sa Re Ga Pa Dha), around E. */
const SA = 329.63;
const NOTE = { saL: SA / 2, paL: (SA * 3) / 4, dhaL: (SA * 5) / 6, sa: SA, re: (SA * 9) / 8, ga: (SA * 5) / 4, pa: (SA * 3) / 2, dha: (SA * 5) / 3, sa2: SA * 2, re2: (SA * 9) / 4, ga2: (SA * 5) / 2 };

// ============================================================
// The moments
// ============================================================

/** Leaves glow on a bush: two soft flute notes and a glint. */
export function sfxCall(): void {
  flute(NOTE.pa, 340, 0, 0.055);
  flute(NOTE.sa2, 520, 160, 0.05);
  chime(2637, 120, 0.02);
  chime(3136, 260, 0.016);
}

/** The leaves snap off between finger and thumb, with a rustle of the bush. */
export function sfxPluck(): void {
  hiss(45, 4200, 0.9, 0.16, 'highpass', 0, 1);
  tone(1900, 34, 'triangle', 0.07, 0, 950, 1);
  hiss(220, 3600, 1.1, 0.05, 'bandpass', 30, 30, 2200);
  chime(2349, 60, 0.018);
}

/** Into the basket: a whoosh over the shoulder, the leaves landing in the wicker, two bright notes. */
export function sfxDrop(): void {
  hiss(360, 700, 0.8, 0.06, 'bandpass', 0, 120, 2600);
  tone(170, 140, 'triangle', 0.09, 330, 110, 3);
  hiss(240, 2600, 0.9, 0.05, 'bandpass', 330, 10, 1500);
  flute(NOTE.ga, 260, 380, 0.05);
  flute(NOTE.pa, 520, 540, 0.055);
  chime(3520, 560, 0.016);
}

/** The leaves fall short: a soft falling phrase and a flutter. */
export function sfxFell(): void {
  hiss(500, 3000, 0.8, 0.035, 'bandpass', 0, 60, 1400);
  flute(NOTE.ga, 260, 80, 0.045);
  flute(NOTE.re, 260, 300, 0.042);
  flute(NOTE.sa, 520, 520, 0.04);
}

/** A foot moved: pebbles rattle away down the slope. */
export function sfxSlip(): void {
  hiss(380, 1300, 0.7, 0.06, 'lowpass', 0, 8, 500);
  let at = 40;
  for (let i = 0; i < 7; i++) {
    const f = 900 + Math.random() * 1500;
    tone(f, 26, 'triangle', 0.05 * (1 - i * 0.11), at, f * 0.7, 1);
    at += 70 + Math.random() * 90;
  }
}

/** On one leg: the foot leaves the slope, and the flute rises with it. */
export function sfxLift(): void {
  flute(NOTE.ga, 200, 0, 0.045);
  flute(NOTE.dha, 420, 120, 0.048);
  chime(2794, 160, 0.014);
}

/**
 * The lifted foot came down too soon: grit scuffs under it and a few pebbles
 * skitter away over the terrace edge, falling, the last ones far below.
 */
export function sfxTouchDown(): void {
  hiss(220, 900, 0.8, 0.07, 'lowpass', 0, 4, 420);
  let at = 60;
  for (let i = 0; i < 6; i++) {
    const f = 1200 + Math.random() * 1400;
    tone(f, 24, 'triangle', 0.05 * (1 - i * 0.12), at, f * 0.72, 1);
    at += 90 + Math.random() * 110;
  }
  // Over the edge: two last clicks, faint and far down the slope.
  tone(1500, 20, 'triangle', 0.016, at + 420, 1100, 1);
  tone(1300, 20, 'triangle', 0.01, at + 820, 950, 1);
}

/** Leaves out of reach: one low, gentle note. Never a buzzer. */
export function sfxFade(): void {
  flute(NOTE.dhaL, 520, 0, 0.045);
}

/** A gentle reminder: one soft chime. */
export function sfxHint(): void {
  chime(1975, 0, 0.025);
}

/** The first leaves are called: the flute lifts. */
export function sfxGo(): void {
  flute(NOTE.sa, 220, 0, 0.05);
  flute(NOTE.pa, 380, 150, 0.05);
}

/** The halfway rest: a slow, settled phrase. */
export function sfxRest(): void {
  flute(NOTE.sa, 520, 0, 0.045);
  flute(NOTE.ga, 520, 380, 0.042);
  flute(NOTE.pa, 900, 760, 0.042);
}

/** The ending: a flute run up the morning raga over a held drone. */
export function sfxFinale(): void {
  const run = [NOTE.sa, NOTE.re, NOTE.ga, NOTE.pa, NOTE.dha, NOTE.sa2, NOTE.re2, NOTE.ga2];
  run.forEach((f, i) => flute(f, i === run.length - 1 ? 1400 : 300, i * 170, 0.05));
  tone(NOTE.saL, 3200, 'sine', 0.04, 600, undefined, 600);
  tone(NOTE.paL, 3200, 'sine', 0.03, 600, undefined, 600);
  chime(2637, 1500, 0.02);
  chime(3951, 1750, 0.016);
}

/** The camera check has the player: one clear flute note. */
export function playCalibrationBeep(): void {
  flute(NOTE.sa2, 420, 0, 0.06);
}

/** A wooden tok for each count. */
export function playCountdownTick(): void {
  tone(880, 70, 'triangle', 0.08, 0, 640, 2);
  hiss(60, 1800, 1, 0.03, 'bandpass', 0, 2);
}

/** Go: the flute and a glint. */
export function playCountdownGo(): void {
  flute(NOTE.pa, 260, 0, 0.06);
  flute(NOTE.sa2, 560, 140, 0.06);
  chime(2637, 200, 0.022);
}

// ============================================================
// The garden itself
// ============================================================

interface Garden {
  src: AudioBufferSourceNode;
  gain: GainNode;
  lfo: OscillatorNode;
}

let garden: Garden | null = null;
/** The Steep Terrace: the wind up off the valley, and the kites crying below. */
let terrace = false;
/** The Ridge: the high wind over the top of the garden, prayer flags snapping in it, a monastery bell far off. */
let ridge = false;
let gust: Garden | null = null;
let eventTimer: ReturnType<typeof setTimeout> | null = null;
let rustleTimer: ReturnType<typeof setTimeout> | null = null;

/** The Indian cuckoo across the valley: its four falling notes, far off. */
function cuckoo(): void {
  const f = 980 + Math.random() * 80;
  [1, 0.89, 0.84, 0.75].forEach((k, i) => tone(f * k, 230, 'sine', 0.014, i * 300, f * k * 0.98, 30));
}

/** A bulbul in the silver oaks: a quick, bubbling phrase. */
function bulbul(): void {
  const base = 1800 + Math.random() * 500;
  const n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const f = base * (1 + (i % 2 ? 0.25 : 0) + Math.random() * 0.1);
    tone(f, 90, 'sine', 0.016, i * 110, f * (i % 2 ? 0.8 : 1.2), 8);
  }
}

/** Far below, the toy train on its loop: a thin two-note whistle and the chuff of its engine. */
function toyTrain(): void {
  tone(740, 900, 'triangle', 0.008, 0, 760, 120);
  tone(932, 900, 'triangle', 0.006, 0, 950, 120);
  for (let i = 0; i < 6; i++) hiss(140, 600, 0.8, 0.008, 'lowpass', 1100 + i * 260, 20);
}

/** A black kite wheeling over the valley below: its thin, falling, whinnying cry. */
function kite(): void {
  const f = 2300 + Math.random() * 300;
  tone(f, 520, 'sine', 0.012, 0, f * 0.82, 40);
  for (let i = 0; i < 4; i++) tone(f * 0.86, 70, 'sine', 0.009 * (1 - i * 0.18), 560 + i * 95, f * 0.8, 10);
}

/** Prayer flags on the ridge snapping in a gust: a few quick flaps of cloth. */
function flagFlap(): void {
  let at = 0;
  const n = 4 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) {
    hiss(50 + Math.random() * 40, 1300 + Math.random() * 900, 0.7, 0.016 * (1 - i * 0.08), 'bandpass', at, 3);
    at += 70 + Math.random() * 120;
  }
}

/** A monastery bell far across the valley: one deep, slow stroke and its long shimmer. */
function monasteryBell(): void {
  const f = 180 + Math.random() * 20;
  tone(f, 3400, 'sine', 0.011, 0, undefined, 4);
  tone(f * 2.4, 2600, 'sine', 0.006, 0, undefined, 4);
  tone(f * 3.9, 1500, 'sine', 0.004, 0, undefined, 3);
  tone(f * 1.003, 3400, 'sine', 0.007, 30, undefined, 4);
}

/** A plucker down the row, humming a few notes. */
function farSong(): void {
  const phrase = [NOTE.ga, NOTE.pa, NOTE.dha, NOTE.pa, NOTE.ga];
  phrase.forEach((f, i) => tone(f / 2, 420, 'sine', 0.008, i * 380, undefined, 80));
}

function scheduleRustle(): void {
  rustleTimer = setTimeout(() => {
    if (!garden) return;
    hiss(700 + Math.random() * 600, 2800 + Math.random() * 1200, 0.7, 0.012, 'bandpass', 0, 220);
    scheduleRustle();
  }, 1800 + Math.random() * 2600);
}

function scheduleEvent(): void {
  eventTimer = setTimeout(() => {
    if (!garden) return;
    const r = Math.random();
    if (ridge) {
      // The top of the garden: the wind and its flags, kites below on both sides, a bell across the valley.
      if (r < 0.26) flagFlap();
      else if (r < 0.42) kite();
      else if (r < 0.56) monasteryBell();
      else if (r < 0.68) cuckoo();
      else if (r < 0.78) bulbul();
      else if (r < 0.88) farSong();
    } else if (terrace) {
      // Higher up: kites below, the train small and far down on its loop, fewer songbirds.
      if (r < 0.3) kite();
      else if (r < 0.48) cuckoo();
      else if (r < 0.64) bulbul();
      else if (r < 0.8) toyTrain();
      else if (r < 0.9) farSong();
    } else if (r < 0.32) cuckoo();
    else if (r < 0.66) bulbul();
    else if (r < 0.78) toyTrain();
    else if (r < 0.9) farSong();
    scheduleEvent();
  }, 5000 + Math.random() * 6500);
}

/** Start the garden's sound (idempotent). */
export function startGarden(): void {
  try {
    if (garden) return;
    const ctx = getCtx();
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx);
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    bp.Q.value = 0.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.018, ctx.currentTime + 2.5);
    // The breeze rising and falling along the slope.
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.09;
    lfoGain.gain.value = 0.011;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    lfo.start();
    src.connect(bp);
    bp.connect(g);
    g.connect(out(ctx));
    src.start();
    garden = { src, gain: g, lfo };
    scheduleEvent();
    scheduleRustle();
    if (terrace || ridge) startGust();
  } catch (e) {
    console.warn('[TeaGarden][AUDIO] garden failed:', (e as Error).message);
  }
}

/** The wind coming up off the valley onto the terrace: low, hollow, rising and falling slowly. */
function startGust(): void {
  try {
    if (gust) return;
    const ctx = getCtx();
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx);
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    // On the Ridge the wind is higher and stronger: nothing stands between it and the snows.
    lp.frequency.value = ridge ? 560 : 420;
    lp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(ridge ? 0.028 : 0.022, ctx.currentTime + 3);
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = ridge ? 0.075 : 0.06;
    lfoGain.gain.value = ridge ? 0.02 : 0.016;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    lfo.start();
    src.connect(lp);
    lp.connect(g);
    g.connect(out(ctx));
    src.start(0, Math.random());
    gust = { src, gain: g, lfo };
  } catch (e) {
    console.warn('[TeaGarden][AUDIO] wind failed:', (e as Error).message);
  }
}

function stopGust(): void {
  const gd = gust;
  gust = null;
  if (!gd) return;
  try {
    const ctx = getCtx();
    gd.gain.gain.cancelScheduledValues(ctx.currentTime);
    gd.gain.gain.setValueAtTime(Math.max(0.0001, gd.gain.gain.value), ctx.currentTime);
    gd.gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    gd.src.stop(ctx.currentTime + 0.65);
    gd.lfo.stop(ctx.currentTime + 0.65);
  } catch { /* already stopped */ }
}

/**
 * The Steep Terrace's own sound: the wind off the valley and kites below. Set
 * before the garden starts; it plays only while the garden does, so a pause
 * (which stops the garden) silences it too.
 */
export function setTerrace(on: boolean): void {
  terrace = on;
  if (!on && !ridge) stopGust();
  else if (on && garden) startGust();
}

/**
 * The Ridge's own sound: the high wind, prayer flags snapping in it, kites on
 * both sides and a monastery bell far across the valley. Set before the
 * garden starts; it plays only while the garden does.
 */
export function setRidge(on: boolean): void {
  ridge = on;
  if (!on && !terrace) stopGust();
  else if (on && garden) startGust();
}

/** Stop the garden's sound (idempotent). */
export function stopGarden(): void {
  if (eventTimer) clearTimeout(eventTimer);
  if (rustleTimer) clearTimeout(rustleTimer);
  eventTimer = null;
  rustleTimer = null;
  stopGust();
  const gd = garden;
  garden = null;
  if (!gd) return;
  try {
    const ctx = getCtx();
    gd.gain.gain.cancelScheduledValues(ctx.currentTime);
    gd.gain.gain.setValueAtTime(Math.max(0.0001, gd.gain.gain.value), ctx.currentTime);
    gd.gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    gd.src.stop(ctx.currentTime + 0.55);
    gd.lfo.stop(ctx.currentTime + 0.55);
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
    utterance.rate = 0.96;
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
      if (e.error !== 'interrupted') console.warn('[TeaGarden][AUDIO] speech error:', e.error);
      done();
    };

    safetyTimeoutId = setTimeout(done, Math.max(3000, text.length * 110));
    window.speechSynthesis.speak(utterance);
  } catch {
    isSpeaking = false;
    currentUtterance = null;
  }
}
