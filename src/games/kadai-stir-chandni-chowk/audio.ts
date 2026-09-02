// audio.ts — Web Audio + SpeechSynthesis for The Kadai Stir of Chandni Chowk
// Synthesized tones only — no audio files anywhere in this repo.
// State-change / event-edge only — never called raw inside the detection loop.

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    audioCtx.onstatechange = () => {
      if (audioCtx && (audioCtx.state === 'interrupted' || audioCtx.state === 'suspended')) {
        audioCtx.resume().catch(() => {});
      }
    };
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function playTone(freq: number, durationMs: number, type: OscillatorType = 'sine', gain = 0.3): void {
  try {
    const ctx = getCtx();
    const osc = ctx.createOscillator();
    const g   = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = gain;
    const endTime = ctx.currentTime + durationMs / 1000;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, endTime);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(endTime);
  } catch (e) {
    console.warn('[KadaiStirChandniChowk][AUDIO] tone failed:', (e as Error).message);
  }
}

// A ladle-mark lights up near the shoulder — soft metal clink.
export function sfxLadleMarkAppear(): void {
  playTone(580, 60, 'sine', 0.16);
  setTimeout(() => playTone(720, 80, 'sine', 0.12), 55);
}

// A clean, full curl-and-return scored — satisfied brass chime.
export function sfxStirScored(): void {
  playTone(350, 90, 'triangle', 0.26);
  setTimeout(() => playTone(490, 120, 'sine', 0.22), 90);
}

// The curl never reached full range, or was already curled when the mark appeared — soft warning buzz.
export function sfxPartialCurlFault(): void {
  playTone(245, 130, 'square', 0.16);
  setTimeout(() => playTone(195, 150, 'square', 0.12), 100);
}

// A sugar swirl forms in the syrup — bright, sticky-sweet chime.
export function sfxSwirlCollected(): void {
  playTone(830, 60, 'sine', 0.22);
  setTimeout(() => playTone(1050, 60, 'sine', 0.2), 55);
  setTimeout(() => playTone(1270, 130, 'sine', 0.2), 110);
}

// The Jalebi Rush begins — the pan starts sizzling faster.
export function sfxJalebiRushStart(): void {
  playTone(650, 160, 'sine', 0.26);
  setTimeout(() => playTone(870, 160, 'sine', 0.24), 150);
  setTimeout(() => playTone(1090, 220, 'sine', 0.22), 320);
}

// Calibration confirm beep
export function playCalibrationBeep(): void {
  playTone(800, 200, 'sine', 0.3);
}

// Rising tone during calibration hold progress
export function playRisingTone(durationMs = 500): void {
  try {
    const ctx = getCtx();
    const osc = ctx.createOscillator();
    const g   = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(400, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(700, ctx.currentTime + durationMs / 1000);
    g.gain.value = 0.15;
    const endTime = ctx.currentTime + durationMs / 1000;
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, endTime);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(endTime);
  } catch { /* audio unavailable */ }
}

// Game complete chime
export function playCompleteChime(): void {
  playTone(800, 100, 'sine', 0.3);
  setTimeout(() => playTone(1000, 100, 'sine', 0.3), 120);
  setTimeout(() => playTone(1300, 200, 'sine', 0.3), 250);
}

// ============================================================
// Speech — queue-based with priority
// ============================================================
let speechQueue: string[]       = [];
let isSpeaking                  = false;
let currentUtterance: (SpeechSynthesisUtterance & { _text?: string }) | null = null;
let safetyTimeoutId: ReturnType<typeof setTimeout> | null = null;
const hasSpeech                 = typeof window !== 'undefined' && 'speechSynthesis' in window;

export function speak(text: string, priority: 'high' | 'normal' = 'normal'): void {
  if (!hasSpeech) return;
  if (priority === 'high') {
    window.speechSynthesis.cancel();
    if (safetyTimeoutId) clearTimeout(safetyTimeoutId);
    speechQueue      = [];
    isSpeaking       = false;
    currentUtterance = null;
    _speakNext(text);
  } else {
    const alreadyQueued   = speechQueue.includes(text);
    const alreadySpeaking = isSpeaking && currentUtterance && currentUtterance._text === text;
    if (!alreadyQueued && !alreadySpeaking) speechQueue.push(text);
    _processQueue();
  }
}

export function cancelAllSpeech(): void {
  if (hasSpeech) window.speechSynthesis.cancel();
  if (safetyTimeoutId) clearTimeout(safetyTimeoutId);
  speechQueue      = [];
  isSpeaking       = false;
  currentUtterance = null;
}

function _processQueue(): void {
  if (isSpeaking || speechQueue.length === 0) return;
  _speakNext(speechQueue.shift()!);
}

function _speakNext(text: string): void {
  const utterance  = new SpeechSynthesisUtterance(text) as SpeechSynthesisUtterance & { _text?: string };
  utterance.rate   = 0.95;
  utterance.pitch  = 1.0;
  utterance.volume = 1.0;
  utterance._text  = text;
  isSpeaking       = true;
  currentUtterance = utterance;

  utterance.onend = () => {
    if (safetyTimeoutId) clearTimeout(safetyTimeoutId);
    isSpeaking       = false;
    currentUtterance = null;
    _processQueue();
  };
  utterance.onerror = (e) => {
    if (safetyTimeoutId) clearTimeout(safetyTimeoutId);
    isSpeaking       = false;
    currentUtterance = null;
    if (e.error !== 'interrupted') console.warn('[KadaiStirChandniChowk][AUDIO] speech error:', e.error);
    _processQueue();
  };

  const maxDuration = Math.max(3000, text.length * 120);
  safetyTimeoutId   = setTimeout(() => {
    if (isSpeaking && currentUtterance === utterance) {
      isSpeaking       = false;
      currentUtterance = null;
      _processQueue();
    }
  }, maxDuration);

  window.speechSynthesis.speak(utterance);
}
