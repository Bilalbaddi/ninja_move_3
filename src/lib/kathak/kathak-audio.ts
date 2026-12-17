// kathak-audio.ts — every Kathak sound and spoken line, for all three levels.
// Synthesised only: no audio files. Its own lazy AudioContext, every call
// wrapped so a failure never throws, a guarded speech queue. Called on state
// changes and on the tabla's own beat schedule, never once per video frame.
//
// The player often has their back to the screen, so the tabla is the cue:
// a short count, a slow even rhythm while turning, and one strong closing
// stroke that falls silent — "the moment the tabla falls silent".

let audioCtx: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;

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

// ---------------------------------------------------------------------------
// The hall (Level 3): a soft room echo on every sound, off unless a level asks
// ---------------------------------------------------------------------------

/** The echo's length: a decaying noise impulse. */
const HALL_IMPULSE_S = 1.2;
/** The echo is mixed this low under the dry sound. */
const HALL_WET = 0.22;
let hallOn = false;
let hallIn: GainNode | null = null;

function hallImpulse(ctx: AudioContext): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * HALL_IMPULSE_S);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  return buf;
}

/** Where every sound goes: the speakers, or (on stage) the speakers plus the hall's echo. */
function out(ctx: AudioContext): AudioNode {
  if (!hallOn) return ctx.destination;
  if (!hallIn || hallIn.context !== ctx) {
    const input = ctx.createGain();
    input.connect(ctx.destination);
    const conv = ctx.createConvolver();
    conv.buffer = hallImpulse(ctx);
    const wet = ctx.createGain();
    wet.gain.value = HALL_WET;
    input.connect(conv);
    conv.connect(wet);
    wet.connect(ctx.destination);
    hallIn = input;
  }
  return hallIn;
}

/** Level 3 turns the hall's echo on for its run and off when it ends. */
export function setHallEcho(on: boolean): void {
  hallOn = on;
}

/** One enveloped partial at audio-clock time `at`, into `dest`. */
function partial(
  ctx: AudioContext, dest: AudioNode, at: number, freq: number, decayS: number, gain: number,
  type: OscillatorType = 'sine', glideTo?: number, glideS = 0,
): void {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (glideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(glideTo, at + Math.max(0.01, glideS));
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(gain, at + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0008, at + decayS);
  osc.connect(g);
  g.connect(dest);
  osc.start(at);
  osc.stop(at + decayS + 0.05);
}

/** A burst of filtered noise at audio-clock time `at`, into `dest`. */
function noise(
  ctx: AudioContext, dest: AudioNode, at: number, durS: number, filterHz: number, q: number, gain: number,
  type: BiquadFilterType = 'bandpass', attackS = 0.002,
): void {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.2), ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = filterHz;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(gain, at + attackS);
  g.gain.exponentialRampToValueAtTime(0.0008, at + durS);
  src.connect(f);
  f.connect(g);
  g.connect(dest);
  src.start(at, Math.random() * 0.5);
  src.stop(at + durS + 0.05);
}

// ---------------------------------------------------------------------------
// Tabla strokes
// ---------------------------------------------------------------------------

export type TablaBol = 'Na' | 'Tin' | 'Ge' | 'Dha' | 'Dhin';

/** Na: the sharp ringing stroke of the right drum. */
function na(ctx: AudioContext, dest: AudioNode, at: number, level: number): void {
  noise(ctx, dest, at, 0.025, 3200, 1.2, 0.18 * level, 'bandpass', 0.001);
  partial(ctx, dest, at, 520, 0.25, 0.22 * level, 'sine');
  partial(ctx, dest, at, 1040 * 1.01, 0.16, 0.07 * level, 'sine');
  partial(ctx, dest, at, 1560 * 1.02, 0.1, 0.04 * level, 'sine');
}

/** Tin: the muted right-drum stroke. */
function tin(ctx: AudioContext, dest: AudioNode, at: number, level: number): void {
  noise(ctx, dest, at, 0.018, 2600, 1.4, 0.1 * level, 'bandpass', 0.001);
  partial(ctx, dest, at, 520, 0.12, 0.12 * level, 'sine');
  partial(ctx, dest, at, 1040, 0.07, 0.035 * level, 'sine');
}

/** Ge: the deep left-drum stroke, its pitch gliding down. */
function ge(ctx: AudioContext, dest: AudioNode, at: number, level: number, ringS = 0.6): void {
  noise(ctx, dest, at, 0.05, 180, 0.8, 0.22 * level, 'lowpass', 0.002);
  partial(ctx, dest, at, 90, ringS, 0.42 * level, 'sine', 65, 0.4);
  partial(ctx, dest, at, 180, ringS * 0.5, 0.08 * level, 'sine', 132, 0.4);
}

function playBol(ctx: AudioContext, dest: AudioNode, bol: TablaBol, at: number, level: number): void {
  switch (bol) {
    case 'Na': na(ctx, dest, at, level); break;
    case 'Tin': tin(ctx, dest, at, level); break;
    case 'Ge': ge(ctx, dest, at, level); break;
    case 'Dha': na(ctx, dest, at, level); ge(ctx, dest, at, level); break;
    case 'Dhin': tin(ctx, dest, at, level); ge(ctx, dest, at, level * 0.8); break;
  }
}

/** One stroke now. Used for the count: three light Na, then a strong Dha for "go". */
export function tablaStroke(bol: TablaBol, level = 1): void {
  try {
    const ctx = getCtx();
    playBol(ctx, out(ctx), bol, ctx.currentTime + 0.01, level);
  } catch (e) {
    console.warn('[Kathak][AUDIO] stroke failed:', (e as Error).message);
  }
}

/** The closing stroke: a louder Dha with the left drum's ring held about a second, then silence. */
export function tablaClosingStroke(): void {
  stopTablaRhythm();
  try {
    const ctx = getCtx();
    const at = ctx.currentTime + 0.01;
    na(ctx, out(ctx), at, 1.35);
    ge(ctx, out(ctx), at, 1.35, 1.1);
  } catch (e) {
    console.warn('[Kathak][AUDIO] closing stroke failed:', (e as Error).message);
  }
}

// ---------------------------------------------------------------------------
// The rhythm while turning: slow, even, scheduled ahead on the audio clock
// ---------------------------------------------------------------------------

/** Beats per minute of the turning rhythm. It never speeds up. */
export const TABLA_BPM = 72;
const BEAT_S = 60 / TABLA_BPM;
/** A gentle cycle in the spirit of teentaal. */
const CYCLE: readonly TablaBol[] = [
  'Dha', 'Dhin', 'Dhin', 'Dha',
  'Dha', 'Dhin', 'Dhin', 'Dha',
  'Dha', 'Tin', 'Tin', 'Na',
  'Na', 'Dhin', 'Dhin', 'Dha',
];
const LOOKAHEAD_S = 0.35;
const SCHEDULER_MS = 100;
const RHYTHM_LEVEL = 0.45;

let rhythmBus: GainNode | null = null;
let rhythmTimer: ReturnType<typeof setInterval> | null = null;
let rhythmNext = 0;
let rhythmIndex = 0;

function scheduleRhythm(): void {
  try {
    const ctx = getCtx();
    if (!rhythmBus) return;
    while (rhythmNext < ctx.currentTime + LOOKAHEAD_S) {
      const bol = CYCLE[rhythmIndex % CYCLE.length];
      // The sam (first beat) a touch stronger, so the cycle can be felt.
      playBol(ctx, rhythmBus, bol, rhythmNext, rhythmIndex % CYCLE.length === 0 ? 1 : 0.85);
      rhythmIndex += 1;
      rhythmNext += BEAT_S;
    }
  } catch { /* audio unavailable */ }
}

/** Start the slow turning rhythm, one beat from now. */
export function startTablaRhythm(): void {
  stopTablaRhythm();
  try {
    const ctx = getCtx();
    rhythmBus = ctx.createGain();
    rhythmBus.gain.value = RHYTHM_LEVEL;
    rhythmBus.connect(out(ctx));
    rhythmNext = ctx.currentTime + BEAT_S;
    rhythmIndex = 0;
    scheduleRhythm();
    rhythmTimer = setInterval(scheduleRhythm, SCHEDULER_MS);
  } catch (e) {
    console.warn('[Kathak][AUDIO] rhythm failed:', (e as Error).message);
  }
}

/** Stop the rhythm at once: strokes already scheduled go into a muted bus. */
export function stopTablaRhythm(): void {
  if (rhythmTimer) clearInterval(rhythmTimer);
  rhythmTimer = null;
  try {
    if (rhythmBus && audioCtx) {
      rhythmBus.gain.cancelScheduledValues(audioCtx.currentTime);
      rhythmBus.gain.setValueAtTime(0, audioCtx.currentTime);
      const old = rhythmBus;
      setTimeout(() => { try { old.disconnect(); } catch { /* already gone */ } }, 2000);
    }
  } catch { /* audio unavailable */ }
  rhythmBus = null;
}

export function tablaRhythmPlaying(): boolean {
  return rhythmBus !== null;
}

// ---------------------------------------------------------------------------
// Bells, lamps, applause, stumble
// ---------------------------------------------------------------------------

/** Twelve tiny bell tones between 3 and 6 kHz, a few cents apart. */
const BELL_FREQS: readonly number[] = Array.from({ length: 12 }, (_, i) => 3000 + i * 260 + (i % 3) * 7);

/** A clean ring of the ankle bells: all struck within 15 ms, bright, decaying over 800 ms. */
export function bellsRingClean(): void {
  try {
    const ctx = getCtx();
    const at = ctx.currentTime + 0.01;
    BELL_FREQS.forEach((f, i) => {
      partial(ctx, out(ctx), at + (i % 4) * 0.004, f, 0.8, 0.028, 'sine');
    });
    noise(ctx, out(ctx), at, 0.06, 7000, 2, 0.05, 'highpass');
  } catch (e) {
    console.warn('[Kathak][AUDIO] bells failed:', (e as Error).message);
  }
}

/** A loose, uneven jangle: struck unevenly over 400 ms, duller and quieter. */
export function bellsJangle(): void {
  try {
    const ctx = getCtx();
    const at = ctx.currentTime + 0.01;
    BELL_FREQS.forEach((f, i) => {
      const off = ((i * 37) % 11) / 11 * 0.4;
      partial(ctx, out(ctx), at + off, f * 0.82, 0.3, 0.016, 'triangle');
    });
    for (let k = 0; k < 4; k++) noise(ctx, out(ctx), at + k * 0.09 + (k % 2) * 0.03, 0.05, 4200, 1.5, 0.03, 'bandpass');
  } catch (e) {
    console.warn('[Kathak][AUDIO] jangle failed:', (e as Error).message);
  }
}

/** A brief bell sparkle for one lifted foot (a turning step). Quiet. */
export function bellsStep(): void {
  try {
    const ctx = getCtx();
    const at = ctx.currentTime + 0.01;
    for (let i = 0; i < 4; i++) partial(ctx, out(ctx), at + i * 0.012, BELL_FREQS[(i * 3) % 12], 0.25, 0.008, 'sine');
  } catch { /* audio unavailable */ }
}

/** A lamp lighting: a soft breath of flame, then a small bronze temple bell. */
export function lampLight(): void {
  try {
    const ctx = getCtx();
    const at = ctx.currentTime + 0.01;
    noise(ctx, out(ctx), at, 0.45, 900, 0.7, 0.07, 'bandpass', 0.15);
    const f = 880;
    const bell = at + 0.3;
    partial(ctx, out(ctx), bell, f, 2.6, 0.09, 'sine');
    partial(ctx, out(ctx), bell, f * 2.76, 1.6, 0.04, 'sine');
    partial(ctx, out(ctx), bell, f * 5.4, 0.9, 0.018, 'sine');
    partial(ctx, out(ctx), bell, f * 8.93, 0.5, 0.008, 'sine');
  } catch (e) {
    console.warn('[Kathak][AUDIO] lamp failed:', (e as Error).message);
  }
}

/** The classmates' soft claps: a few short noise bursts, unevenly spaced, quiet. */
export function applauseSoft(): void {
  try {
    const ctx = getCtx();
    const at = ctx.currentTime + 0.02;
    const offs = [0, 0.13, 0.21, 0.37, 0.46, 0.62, 0.71, 0.88];
    offs.forEach((o, i) => noise(ctx, out(ctx), at + o, 0.05, 1400 + (i % 3) * 300, 1.1, 0.06, 'bandpass', 0.001));
  } catch { /* audio unavailable */ }
}

/** A stumble: a low, muffled wooden knock. Never harsh. */
export function stumbleKnock(): void {
  try {
    const ctx = getCtx();
    const at = ctx.currentTime + 0.01;
    partial(ctx, out(ctx), at, 150, 0.18, 0.16, 'sine', 120, 0.15);
    noise(ctx, out(ctx), at, 0.08, 400, 1, 0.08, 'lowpass');
  } catch { /* audio unavailable */ }
}

// ---------------------------------------------------------------------------
// Level 2: the full ghungroo, the bells being tied on, the harmonium, the hall
// ---------------------------------------------------------------------------

/** About twenty bell tones for three rows of bells, spread a little wider and lower than the strand. */
const GHUNGROO_FREQS: readonly number[] = Array.from({ length: 20 }, (_, i) => 2600 + i * 190 + (i % 4) * 9);

/** A clean ring of the full ghungroo: fuller and a touch longer than the practice strand. */
export function ghungrooRingClean(): void {
  try {
    const ctx = getCtx();
    const at = ctx.currentTime + 0.01;
    GHUNGROO_FREQS.forEach((f, i) => {
      partial(ctx, out(ctx), at + (i % 5) * 0.003, f, 1.0, 0.022, 'sine');
    });
    noise(ctx, out(ctx), at, 0.08, 6500, 1.6, 0.06, 'highpass');
  } catch (e) {
    console.warn('[Kathak][AUDIO] ghungroo failed:', (e as Error).message);
  }
}

/** A heavy jangle of the full ghungroo: many bells struck unevenly over 450 ms, duller. */
export function ghungrooJangle(): void {
  try {
    const ctx = getCtx();
    const at = ctx.currentTime + 0.01;
    GHUNGROO_FREQS.forEach((f, i) => {
      const off = ((i * 41) % 13) / 13 * 0.45;
      partial(ctx, out(ctx), at + off, f * 0.8, 0.32, 0.015, 'triangle');
    });
    for (let k = 0; k < 6; k++) noise(ctx, out(ctx), at + k * 0.07 + (k % 2) * 0.025, 0.05, 3800, 1.4, 0.035, 'bandpass');
  } catch (e) {
    console.warn('[Kathak][AUDIO] jangle failed:', (e as Error).message);
  }
}

/** A soft chink of a few bells for one turning step. */
export function ghungrooStep(): void {
  try {
    const ctx = getCtx();
    const at = ctx.currentTime + 0.01;
    for (let i = 0; i < 5; i++) partial(ctx, out(ctx), at + i * 0.01, GHUNGROO_FREQS[(i * 7) % 20], 0.22, 0.008, 'sine');
    noise(ctx, out(ctx), at, 0.03, 5200, 1.5, 0.012, 'bandpass', 0.001);
  } catch { /* audio unavailable */ }
}

/** The bells being tied on: a rising run of single small bell tones over about two seconds. */
export function bellsTyingOn(count = 8, spanS = 2): void {
  try {
    const ctx = getCtx();
    const at = ctx.currentTime + 0.05;
    for (let i = 0; i < count; i++) {
      const f = 2400 * Math.pow(2, (i * 2.5) / 12);
      partial(ctx, out(ctx), at + (i / Math.max(1, count - 1)) * spanS, f, 0.45, 0.025, 'sine');
    }
  } catch { /* audio unavailable */ }
}

/** The harmonium drone: a very soft reed chord under the tabla while the player turns. */
const DRONE_LEVEL = 0.035;
const DRONE_FADE_S = 0.6;
let droneBus: GainNode | null = null;
let droneOscs: OscillatorNode[] = [];

export function startHarmoniumDrone(): void {
  stopHarmoniumDrone();
  try {
    const ctx = getCtx();
    const at = ctx.currentTime;
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, at);
    bus.gain.linearRampToValueAtTime(DRONE_LEVEL, at + DRONE_FADE_S);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    lp.Q.value = 0.7;
    lp.connect(bus);
    bus.connect(out(ctx));
    // Sa, Pa and the upper Sa, each a little detuned so the reed beats softly.
    const notes: readonly [number, number][] = [[130.8, -6], [196.0, 4], [261.6, 7]];
    droneOscs = notes.map(([f, cents]) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = cents;
      o.connect(lp);
      o.start(at);
      return o;
    });
    droneBus = bus;
  } catch (e) {
    console.warn('[Kathak][AUDIO] drone failed:', (e as Error).message);
  }
}

/** Fade the drone out (with the closing stroke) and release it. */
export function stopHarmoniumDrone(): void {
  const bus = droneBus;
  const oscs = droneOscs;
  droneBus = null;
  droneOscs = [];
  if (!bus) return;
  try {
    if (audioCtx) {
      const now = audioCtx.currentTime;
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(bus.gain.value, now);
      bus.gain.linearRampToValueAtTime(0.0001, now + DRONE_FADE_S);
      oscs.forEach(o => { try { o.stop(now + DRONE_FADE_S + 0.05); } catch { /* already stopped */ } });
    }
    setTimeout(() => { try { bus.disconnect(); } catch { /* already gone */ } }, (DRONE_FADE_S + 0.5) * 1000);
  } catch { /* audio unavailable */ }
}

/** A small group's warm applause: denser, lower claps than the classmates', with a soft swell. */
export function applauseWarm(): void {
  try {
    const ctx = getCtx();
    const at = ctx.currentTime + 0.02;
    for (let i = 0; i < 22; i++) {
      const o = (i / 22) * 1.6 + ((i * 29) % 7) * 0.012;
      const swell = Math.sin(Math.PI * Math.min(1, o / 1.6));
      noise(ctx, out(ctx), at + o, 0.05, 1100 + (i % 4) * 220, 1.0, 0.03 + 0.04 * swell, 'bandpass', 0.001);
    }
  } catch { /* audio unavailable */ }
}

// ---------------------------------------------------------------------------
// Level 3: the change roll, the hall falling silent, a full hall's applause
// ---------------------------------------------------------------------------

/** One quick Na at a given pitch, for the change roll. */
function naAt(ctx: AudioContext, dest: AudioNode, at: number, level: number, freq: number): void {
  noise(ctx, dest, at, 0.02, freq * 6, 1.2, 0.14 * level, 'bandpass', 0.001);
  partial(ctx, dest, at, freq, 0.16, 0.2 * level, 'sine');
  partial(ctx, dest, at, freq * 2.02, 0.1, 0.06 * level, 'sine');
}

/**
 * The change roll: four fast Na strokes on the right drum, rising in pitch.
 * It tells the player to change direction; the rhythm carries on under it.
 */
export function tablaChangeRoll(): void {
  try {
    const ctx = getCtx();
    const at = ctx.currentTime + 0.01;
    for (let k = 0; k < 4; k++) naAt(ctx, out(ctx), at + k * 0.085, 0.75 + k * 0.12, 520 * Math.pow(2, (k * 3) / 12));
  } catch (e) {
    console.warn('[Kathak][AUDIO] change roll failed:', (e as Error).message);
  }
}

/** A full hall murmuring, then falling silent over `fadeS` seconds (under "curtain up"). */
export function hallMurmurFade(fadeS = 4.5): void {
  try {
    const ctx = getCtx();
    const at = ctx.currentTime + 0.02;
    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    // Brown-ish noise: the low, many-voiced rumble of a room full of people.
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04;
      d[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 520;
    f.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(0.09, at + 0.4);
    g.gain.setValueAtTime(0.09, at + fadeS * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0005, at + fadeS);
    src.connect(f);
    f.connect(g);
    g.connect(out(ctx));
    src.start(at);
    src.stop(at + fadeS + 0.1);
  } catch { /* audio unavailable */ }
}

/** Many hands clapping over `spanS` seconds, swelling to `peak` and dying away. */
function clapField(ctx: AudioContext, at: number, claps: number, spanS: number, peak: number): void {
  for (let i = 0; i < claps; i++) {
    const o = (i / claps) * spanS + ((i * 29) % 11) * 0.009;
    const u = Math.min(1, o / spanS);
    const swell = Math.sin(Math.PI * Math.min(1, u * 1.15));
    noise(ctx, out(ctx), at + o, 0.045, 900 + (i % 5) * 260, 1.0, 0.012 + peak * swell, 'bandpass', 0.001);
  }
}

/** A ripple of applause through the hall, for the first lamp: soft and short. */
export function applauseRipple(): void {
  try {
    const ctx = getCtx();
    clapField(ctx, ctx.currentTime + 0.4, 26, 1.4, 0.03);
  } catch { /* audio unavailable */ }
}

/** A full hall's warm applause, seated: richer and longer than the rehearsal's. */
export function applauseHall(): void {
  try {
    const ctx = getCtx();
    clapField(ctx, ctx.currentTime + 0.02, 80, 3.2, 0.05);
  } catch { /* audio unavailable */ }
}

/** The standing ovation: applause swelling over 4 seconds, with a few bright cheers. */
export function applauseOvation(): void {
  try {
    const ctx = getCtx();
    const at = ctx.currentTime + 0.02;
    clapField(ctx, at, 120, 4, 0.065);
    // The cheers: short bright bursts with a lifting voice-like tone.
    const cheers = [0.6, 1.25, 1.9, 2.6, 3.1];
    cheers.forEach((o, i) => {
      noise(ctx, out(ctx), at + o, 0.22, 2600 + (i % 3) * 400, 2.2, 0.035, 'bandpass', 0.03);
      partial(ctx, out(ctx), at + o, 420 + i * 35, 0.3, 0.018, 'triangle', 560 + i * 40, 0.2);
    });
  } catch { /* audio unavailable */ }
}

// ---------------------------------------------------------------------------
// Calibration
// ---------------------------------------------------------------------------

export function playCalibrationBeep(): void {
  try {
    const ctx = getCtx();
    partial(ctx, out(ctx), ctx.currentTime + 0.01, 784, 0.25, 0.16, 'sine');
  } catch { /* audio unavailable */ }
}

/** A soft tabla tick for each count of the 3, 2, 1. */
export function playCountdownTick(): void {
  tablaStroke('Tin', 0.9);
}

/** The deeper stroke at the end of the 3, 2, 1. */
export function playCountdownGo(): void {
  tablaStroke('Dha', 1.1);
}

// ---------------------------------------------------------------------------
// Speech: calm, unhurried, through a guarded queue
// ---------------------------------------------------------------------------

let speechQueue: string[] = [];
let isSpeaking = false;
let currentUtterance: (SpeechSynthesisUtterance & { _text?: string }) | null = null;
let safetyTimeoutId: ReturnType<typeof setTimeout> | null = null;

function hasSpeech(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

/** Queue a line (or, with 'high', speak it now). Returns true when the line was queued. */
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
    utterance.rate = 0.88;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;
    utterance._text = text;
    isSpeaking = true;
    currentUtterance = utterance;
    utterance.onend = () => {
      if (safetyTimeoutId) clearTimeout(safetyTimeoutId);
      isSpeaking = false;
      currentUtterance = null;
      processQueue();
    };
    utterance.onerror = () => {
      if (safetyTimeoutId) clearTimeout(safetyTimeoutId);
      isSpeaking = false;
      currentUtterance = null;
      processQueue();
    };
    const maxDuration = Math.max(3000, text.length * 130);
    safetyTimeoutId = setTimeout(() => {
      if (isSpeaking && currentUtterance === utterance) {
        isSpeaking = false;
        currentUtterance = null;
        processQueue();
      }
    }, maxDuration);
    window.speechSynthesis.speak(utterance);
  } catch {
    isSpeaking = false;
    currentUtterance = null;
  }
}
