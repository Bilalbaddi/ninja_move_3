// shikara-audio.ts — every Shikara on Dal Lake sound and line, for all three
// levels. Synthesised only: no audio files. Its own lazy AudioContext, every
// call wrapped in try/catch, a guarded speech queue. Called on state changes
// and on the lake's own slow timer, never once per video frame.
//
// The lake at first light: water lapping softly on the hull, a drop falling
// from the paddle now and then, a bulbul and a kingfisher calling from the
// willows, and far across the water another boatman's paddle. The music is a
// santoor's hammered strings, in the bright, open notes of a morning raga.
//
// The open lake (Level 2) lays the wind over it: a steady breath through the
// canopy that swells into gusts, waves slapping the hull, now and then spray
// rattling across the deck. A foot put down lands with a splash.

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
    console.warn('[Shikara][AUDIO] tone failed:', (e as Error).message);
  }
}

/** Filtered noise: water, leaves, wood. */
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
    console.warn('[Shikara][AUDIO] noise failed:', (e as Error).message);
  }
}

/**
 * A santoor note: a hammered steel string, bright on the strike and fading
 * fast, struck twice in quick succession as the player's hammers do.
 */
function santoor(freq: number, delayMs = 0, gain = 0.09): void {
  for (const [d, g] of [[0, 1], [64, 0.45]] as const) {
    tone(freq, 1100, 'triangle', gain * g, delayMs + d, undefined, 2);
    tone(freq * 2.003, 620, 'sine', gain * 0.35 * g, delayMs + d, undefined, 2);
    tone(freq * 3.01, 300, 'sine', gain * 0.14 * g, delayMs + d, undefined, 2);
  }
}

/* A morning raga's open notes (Bhupali: Sa Re Ga Pa Dha), around D. */
const SA = 293.66;
const NOTE = { sa: SA, re: SA * 9 / 8, ga: SA * 5 / 4, pa: SA * 3 / 2, dha: SA * 5 / 3, sa2: SA * 2, re2: SA * 9 / 4, ga2: SA * 5 / 2 };

// ============================================================
// The moments
// ============================================================

/** A stroke is called: a soft rising pair of santoor notes. */
export function sfxCue(): void {
  santoor(NOTE.pa, 0, 0.06);
  santoor(NOTE.sa2, 90, 0.06);
}

/** The paddle bites the water: a deep plunge, the swirl, and drops falling off the blade. */
export function sfxStroke(): void {
  hiss(380, 900, 0.7, 0.16, 'lowpass', 0, 10, 260);
  tone(170, 220, 'sine', 0.16, 0, 80, 4);
  hiss(520, 1800, 0.9, 0.05, 'bandpass', 120, 80, 700);
  for (let i = 0; i < 4; i++) {
    const f = 1300 + Math.random() * 1500;
    tone(f, 55, 'sine', 0.025, 330 + i * 90 + Math.random() * 40, f * 0.6, 2);
  }
}

/** A flower basket aboard: three bright santoor notes going up. */
export function sfxBasket(): void {
  santoor(NOTE.ga2 / 2, 120, 0.08);
  santoor(NOTE.pa, 210, 0.08);
  santoor(NOTE.sa2, 300, 0.09);
}

/** Slipping past a lotus bed: the leaves brushing the hull. */
export function sfxLotus(): void {
  hiss(520, 3200, 0.6, 0.05, 'bandpass', 80, 120, 1800);
  santoor(NOTE.dha, 260, 0.05);
}

/** A boat glides by: its boatman's little bell. */
export function sfxBoat(): void {
  tone(2093, 420, 'sine', 0.05, 160, undefined, 2);
  tone(2637, 380, 'sine', 0.03, 160, undefined, 2);
  tone(2093, 420, 'sine', 0.04, 420, undefined, 2);
}

/** The other side first: one low, gentle note. Never a buzzer. */
export function sfxWrong(): void {
  tone(220, 260, 'triangle', 0.09, 0, 196, 6);
}

/** A missed stroke: the hull knocks a lotus bed and the boat rocks, water sloshing along it. */
export function sfxRock(): void {
  tone(140, 180, 'triangle', 0.16, 0, 100, 3);
  tone(96, 260, 'sine', 0.12, 20, 70, 3);
  hiss(900, 700, 0.6, 0.07, 'lowpass', 80, 160, 300);
  hiss(800, 600, 0.6, 0.05, 'lowpass', 600, 160, 260);
}

/** A stretch begins: the paddle lifts from the boat, one clear note. */
export function sfxGo(): void {
  santoor(NOTE.sa, 0, 0.07);
  santoor(NOTE.pa, 110, 0.06);
}

/** Rest: a slow, settled chord. */
export function sfxRest(): void {
  santoor(NOTE.sa, 0, 0.05);
  santoor(NOTE.ga, 180, 0.045);
  santoor(NOTE.pa, 360, 0.045);
}

/** The kingfisher lands on the bow: its high, piping call, and a warm chord. */
export function sfxKingfisher(): void {
  for (let i = 0; i < 3; i++) {
    tone(3600, 90, 'sine', 0.035, i * 150, 4200, 4);
    tone(4200, 70, 'sine', 0.02, i * 150 + 60, 3800, 4);
  }
  santoor(NOTE.sa2, 520, 0.06);
  santoor(NOTE.ga2, 620, 0.05);
}

/** The ending: a santoor run up the morning raga, and a held open fifth. */
export function sfxFinale(): void {
  const run = [NOTE.sa, NOTE.re, NOTE.ga, NOTE.pa, NOTE.dha, NOTE.sa2, NOTE.re2, NOTE.ga2];
  run.forEach((f, i) => santoor(f, i * 120, 0.075));
  tone(NOTE.sa, 2200, 'sine', 0.05, 1000, undefined, 300);
  tone(NOTE.pa, 2200, 'sine', 0.04, 1000, undefined, 300);
}

/** A foot put down in the water sloshing in the boat: a splash, and the drops falling back. */
export function sfxSplash(): void {
  hiss(260, 1400, 0.8, 0.14, 'bandpass', 0, 6, 520);
  hiss(520, 700, 0.7, 0.1, 'lowpass', 30, 30, 260);
  tone(210, 160, 'sine', 0.1, 0, 90, 3);
  for (let i = 0; i < 6; i++) {
    const f = 1500 + Math.random() * 1800;
    tone(f, 50, 'sine', 0.02, 180 + i * 70 + Math.random() * 50, f * 0.55, 2);
  }
}

/**
 * Level 3, the player stands up: the boat's boards creak as the weight shifts
 * and water slaps the hull. Soft, never a penalty sound: standing is allowed.
 */
export function sfxStand(): void {
  tone(196, 320, 'triangle', 0.05, 0, 174, 30);
  tone(233, 260, 'triangle', 0.035, 140, 207, 30);
  hiss(600, 900, 0.7, 0.06, 'lowpass', 120, 80, 280);
}

/** Level 3, the hands come to rest on the thighs: one low, gentle santoor note. */
export function sfxThighs(): void {
  santoor(NOTE.sa / 2 * 1.5, 0, 0.06);
  tone(196, 300, 'sine', 0.05, 40, 185, 8);
}

/** Calibration lock. */
export function playCalibrationBeep(): void {
  santoor(NOTE.sa2, 0, 0.12);
}

/** Countdown tick: a drop off the paddle into still water. */
export function playCountdownTick(): void {
  tone(900, 80, 'sine', 0.16, 0, 520, 2);
}

/** The countdown's last, brighter tone. */
export function playCountdownGo(): void {
  santoor(NOTE.sa2, 0, 0.12);
  santoor(NOTE.pa * 2, 80, 0.08);
}

// ============================================================
// The lake: water lapping, birds in the willows, a far paddle
// ============================================================

let lake: { src: AudioBufferSourceNode; gain: GainNode; lfo: OscillatorNode } | null = null;
let dripTimer: ReturnType<typeof setTimeout> | null = null;
let eventTimer: ReturnType<typeof setTimeout> | null = null;

// The floating market (Level 3): wanted or not, and its running nodes.
let marketWanted = false;
let market: { src: AudioBufferSourceNode; gain: GainNode; lfo: OscillatorNode } | null = null;
let marketTimer: ReturnType<typeof setTimeout> | null = null;

// The open lake's wind (Level 2): wanted or not, and the running nodes.
let windWanted = false;
let wind: { src: AudioBufferSourceNode; gain: GainNode; lfo: OscillatorNode; lfo2: OscillatorNode } | null = null;
let gustTimer: ReturnType<typeof setTimeout> | null = null;

/** A wave slapping the hull, or spray rattling across the deck. */
function slap(): void {
  if (Math.random() < 0.6) {
    hiss(340, 900, 0.7, 0.035, 'lowpass', 0, 20, 300);
    tone(120, 140, 'sine', 0.03, 0, 80, 4);
  } else {
    hiss(700, 3400, 0.6, 0.022, 'bandpass', 0, 60, 1800);
  }
}

function scheduleGust(): void {
  gustTimer = setTimeout(() => {
    if (!wind) return;
    try {
      const ctx = getCtx();
      const g = wind.gain.gain;
      // A gust: the breath swells, and falls away.
      g.cancelScheduledValues(ctx.currentTime);
      g.setValueAtTime(Math.max(0.0001, g.value), ctx.currentTime);
      g.linearRampToValueAtTime(0.05 + Math.random() * 0.02, ctx.currentTime + 1.2);
      g.linearRampToValueAtTime(0.022, ctx.currentTime + 3.6);
    } catch { /* the wind goes on as it was */ }
    slap();
    scheduleGust();
  }, 3800 + Math.random() * 4200);
}

function startWind(): void {
  try {
    if (wind) return;
    const ctx = getCtx();
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx);
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 520;
    bp.Q.value = 0.7;
    // The wind's pitch wanders as it breathes through the canopy.
    const lfo2 = ctx.createOscillator();
    const lfo2Gain = ctx.createGain();
    lfo2.frequency.value = 0.09;
    lfo2Gain.gain.value = 220;
    lfo2.connect(lfo2Gain);
    lfo2Gain.connect(bp.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.022, ctx.currentTime + 3);
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.21;
    lfoGain.gain.value = 0.008;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    lfo.start();
    lfo2.start();
    src.connect(bp);
    bp.connect(g);
    g.connect(out(ctx));
    src.start();
    wind = { src, gain: g, lfo, lfo2 };
    scheduleGust();
  } catch (e) {
    console.warn('[Shikara][AUDIO] wind failed:', (e as Error).message);
  }
}

function stopWind(): void {
  if (gustTimer) clearTimeout(gustTimer);
  gustTimer = null;
  const w = wind;
  wind = null;
  if (!w) return;
  try {
    const ctx = getCtx();
    w.gain.gain.cancelScheduledValues(ctx.currentTime);
    w.gain.gain.setValueAtTime(Math.max(0.0001, w.gain.gain.value), ctx.currentTime);
    w.gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    w.src.stop(ctx.currentTime + 0.65);
    w.lfo.stop(ctx.currentTime + 0.65);
    w.lfo2.stop(ctx.currentTime + 0.65);
  } catch { /* already stopped */ }
}

/**
 * The open lake's wind on or off (Level 2 turns it on for its round and off
 * after). It plays only while the lake does: a pause, which stops the lake,
 * silences it, and the lake's restart brings it back.
 */
export function setWind(on: boolean): void {
  windWanted = on;
  if (on && lake) startWind();
  if (!on) stopWind();
}

/** A seller's boat bell across the market: two or three small strikes. */
function marketBell(): void {
  const f = 1760 + Math.random() * 700;
  const n = 2 + Math.floor(Math.random() * 2);
  for (let i = 0; i < n; i++) {
    tone(f, 520, 'sine', 0.018, i * 230, undefined, 2);
    tone(f * 2.76, 240, 'sine', 0.006, i * 230, undefined, 2);
  }
}

/** Two boats nudging hull to hull: a hollow wooden knock and the water between them. */
function hullKnock(): void {
  tone(150, 140, 'triangle', 0.035, 0, 110, 3);
  tone(150, 110, 'triangle', 0.02, 190, 115, 3);
  hiss(420, 500, 0.7, 0.02, 'lowpass', 60, 60, 260);
}

function scheduleMarket(): void {
  marketTimer = setTimeout(() => {
    if (!market) return;
    const r = Math.random();
    if (r < 0.45) marketBell();
    else if (r < 0.8) hullKnock();
    else farPaddle();
    scheduleMarket();
  }, 2600 + Math.random() * 3600);
}

function startMarket(): void {
  try {
    if (market) return;
    const ctx = getCtx();
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx);
    src.loop = true;
    // The murmur of sellers calling across the water: a band of voices, too far off for words.
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 460;
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.016, ctx.currentTime + 3);
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.33;
    lfoGain.gain.value = 0.007;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    lfo.start();
    src.connect(bp);
    bp.connect(g);
    g.connect(out(ctx));
    src.start();
    market = { src, gain: g, lfo };
    scheduleMarket();
  } catch (e) {
    console.warn('[Shikara][AUDIO] market failed:', (e as Error).message);
  }
}

function stopMarket(): void {
  if (marketTimer) clearTimeout(marketTimer);
  marketTimer = null;
  const m = market;
  market = null;
  if (!m) return;
  try {
    const ctx = getCtx();
    m.gain.gain.cancelScheduledValues(ctx.currentTime);
    m.gain.gain.setValueAtTime(Math.max(0.0001, m.gain.gain.value), ctx.currentTime);
    m.gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    m.src.stop(ctx.currentTime + 0.65);
    m.lfo.stop(ctx.currentTime + 0.65);
  } catch { /* already stopped */ }
}

/**
 * The floating market's murmur, bells and knocking hulls on or off (Level 3
 * turns it on for its round and off after). Like the wind, it plays only
 * while the lake does, so a pause silences it.
 */
export function setMarket(on: boolean): void {
  marketWanted = on;
  if (on && lake) startMarket();
  if (!on) stopMarket();
}

/** A bulbul in the willows: a quick, bubbling phrase. */
function bulbul(): void {
  const base = 1800 + Math.random() * 500;
  const n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const f = base * (1 + (i % 2 ? 0.25 : 0) + Math.random() * 0.1);
    tone(f, 90, 'sine', 0.018, i * 110, f * (i % 2 ? 0.8 : 1.2), 8);
  }
}

/** Far across the water, another boatman's paddle: two soft dips. */
function farPaddle(): void {
  hiss(420, 600, 0.6, 0.025, 'lowpass', 0, 60, 300);
  hiss(420, 600, 0.6, 0.02, 'lowpass', 1300, 60, 300);
}

/** A kite (the bird) high over the lake: a thin, falling whistle. */
function kite(): void {
  tone(2600, 900, 'sine', 0.012, 0, 1700, 120);
}

function scheduleDrip(): void {
  dripTimer = setTimeout(() => {
    if (!lake) return;
    // Water against the hull: a soft, low lap, or a drop.
    if (Math.random() < 0.5) hiss(500, 520, 0.8, 0.018, 'lowpass', 0, 160, 300);
    else {
      const f = 900 + Math.random() * 900;
      tone(f, 70, 'sine', 0.012, 0, f * 0.6, 3);
    }
    scheduleDrip();
  }, 900 + Math.random() * 1600);
}

function scheduleEvent(): void {
  eventTimer = setTimeout(() => {
    if (!lake) return;
    const r = Math.random();
    if (r < 0.5) bulbul();
    else if (r < 0.75) farPaddle();
    else if (r < 0.88) kite();
    scheduleEvent();
  }, 5500 + Math.random() * 6500);
}

/** Start the lake's sound (idempotent). */
export function startLake(): void {
  try {
    if (lake) return;
    const ctx = getCtx();
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx);
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.03, ctx.currentTime + 2.5);
    // The slow breathing of small waves.
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.16;
    lfoGain.gain.value = 0.014;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    lfo.start();
    src.connect(lp);
    lp.connect(g);
    g.connect(out(ctx));
    src.start();
    lake = { src, gain: g, lfo };
    scheduleDrip();
    scheduleEvent();
    if (windWanted) startWind();
    if (marketWanted) startMarket();
  } catch (e) {
    console.warn('[Shikara][AUDIO] lake failed:', (e as Error).message);
  }
}

/** Stop the lake's sound (idempotent). */
export function stopLake(): void {
  if (dripTimer) clearTimeout(dripTimer);
  if (eventTimer) clearTimeout(eventTimer);
  dripTimer = null;
  eventTimer = null;
  stopWind();
  stopMarket();
  const l = lake;
  lake = null;
  if (!l) return;
  try {
    const ctx = getCtx();
    l.gain.gain.cancelScheduledValues(ctx.currentTime);
    l.gain.gain.setValueAtTime(Math.max(0.0001, l.gain.gain.value), ctx.currentTime);
    l.gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    l.src.stop(ctx.currentTime + 0.55);
    l.lfo.stop(ctx.currentTime + 0.55);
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
      if (e.error !== 'interrupted') console.warn('[Shikara][AUDIO] speech error:', e.error);
      done();
    };

    safetyTimeoutId = setTimeout(done, Math.max(3000, text.length * 110));
    window.speechSynthesis.speak(utterance);
  } catch {
    isSpeaking = false;
    currentUtterance = null;
  }
}
