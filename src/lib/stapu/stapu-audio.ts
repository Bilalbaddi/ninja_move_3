// stapu-audio.ts — every Stapu sound and line, for all three levels.
// Synthesised only: no audio files. Its own lazy AudioContext, every call
// wrapped in try/catch, a guarded speech queue. Called on state changes only,
// never every frame.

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

/** One enveloped tone, `delayMs` after now on the audio clock. */
function playTone(freq: number, durationMs: number, type: OscillatorType = 'sine', gain = 0.3, delayMs = 0): void {
  try {
    const ctx = getCtx();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const start = ctx.currentTime + delayMs / 1000;
    const end = start + durationMs / 1000;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.setValueAtTime(gain, start);
    g.gain.exponentialRampToValueAtTime(0.001, end);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(start);
    osc.stop(end + 0.02);
  } catch (e) {
    console.warn('[Stapu][AUDIO] tone failed:', (e as Error).message);
  }
}

/** Filtered white noise: the stone sliding, the foot scuffing. */
function playNoise(durationMs: number, filterHz: number, q: number, gain: number, type: BiquadFilterType = 'bandpass'): void {
  try {
    const ctx = getCtx();
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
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
    const end = ctx.currentTime + durationMs / 1000;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, end);
    src.connect(f);
    f.connect(g);
    g.connect(ctx.destination);
    src.start();
    src.stop(end + 0.02);
  } catch (e) {
    console.warn('[Stapu][AUDIO] noise failed:', (e as Error).message);
  }
}

/** The toe touches the chalk box: a soft, woody "tok". */
export function sfxTok(): void {
  playTone(420, 70, 'triangle', 0.22);
  playTone(260, 60, 'sine', 0.12, 10);
}

/** The stone slides along the floor: a short filtered "shh". */
export function sfxSlide(): void {
  playNoise(260, 2400, 0.9, 0.12);
}

/** A clean tap: a small, bright chime. */
export function sfxClean(): void {
  playTone(1046, 90, 'sine', 0.2, 60);
  playTone(1568, 160, 'sine', 0.16, 130);
}

/** A slip: a low scuff. Cautionary, never harsh. */
export function sfxScuff(): void {
  playNoise(220, 380, 1.2, 0.18, 'lowpass');
  playTone(150, 160, 'sine', 0.12);
}

/** The lane friends cheer: a rising three-note figure. */
export function sfxCheer(): void {
  playTone(523, 110, 'triangle', 0.18);
  playTone(659, 110, 'triangle', 0.18, 110);
  playTone(784, 220, 'triangle', 0.2, 220);
}

/** The leg switch. */
export function sfxSwitch(): void {
  playTone(660, 140, 'sine', 0.2);
  playTone(880, 220, 'sine', 0.18, 150);
}

/** Calibration lock. */
export function playCalibrationBeep(): void {
  playTone(800, 200, 'sine', 0.3);
}

/** Countdown tick. */
export function playCountdownTick(): void {
  playTone(660, 90, 'sine', 0.22);
}

/** The countdown's last, brighter tone. */
export function playCountdownGo(): void {
  playTone(990, 260, 'sine', 0.28);
}

/** The round is over. */
export function playCompleteChime(): void {
  playTone(800, 100, 'sine', 0.3);
  playTone(1000, 100, 'sine', 0.3, 120);
  playTone(1300, 220, 'sine', 0.3, 250);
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
    if (e.error !== 'interrupted') console.warn('[Stapu][AUDIO] speech error:', e.error);
    done();
  };

  safetyTimeoutId = setTimeout(done, Math.max(3000, text.length * 120));
  window.speechSynthesis.speak(utterance);
}
