// audio.ts — Web Audio + SpeechSynthesis for The Living Root Bridge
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
    const g = ctx.createGain();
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
    console.warn('[LivingRootBridge][AUDIO] tone failed:', (e as Error).message);
  }
}

// A new heel-mark lights up on the root-wood ahead — soft, woody tap.
export function sfxMarkAppear(): void {
  playTone(560, 80, 'sine', 0.16);
  setTimeout(() => playTone(700, 100, 'sine', 0.12), 65);
}

// A clean heel-down, toes-lifted step held — a settled, confident tap.
export function sfxCleanStep(): void {
  playTone(340, 90, 'triangle', 0.24);
  setTimeout(() => playTone(460, 120, 'sine', 0.2), 90);
}

// A flat-footed stumble on the wet root-wood — a soft, cautionary thud.
// Never harsh — this is a standing/walking balance game, no jarring cues.
export function sfxStumble(): void {
  playTone(260, 130, 'sine', 0.16);
  setTimeout(() => playTone(200, 160, 'sine', 0.12), 100);
}

// The wet, glistening root mark caught underfoot — a dull, slippery thud.
export function sfxWetRootStepped(): void {
  playTone(220, 140, 'square', 0.14);
  setTimeout(() => playTone(160, 170, 'square', 0.1), 100);
}

// A rain pearl caught in the gourd — a bright, clear droplet chime.
export function sfxPearlCollected(): void {
  playTone(780, 70, 'sine', 0.24);
  setTimeout(() => playTone(1000, 80, 'sine', 0.22), 70);
  setTimeout(() => playTone(1260, 150, 'sine', 0.22), 140);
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
    const g = ctx.createGain();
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
let speechQueue: string[] = [];
let isSpeaking = false;
let currentUtterance: (SpeechSynthesisUtterance & { _text?: string }) | null = null;
let safetyTimeoutId: ReturnType<typeof setTimeout> | null = null;
const hasSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;

export function speak(text: string, priority: 'high' | 'normal' = 'normal'): void {
  if (!hasSpeech) return;
  if (priority === 'high') {
    window.speechSynthesis.cancel();
    if (safetyTimeoutId) clearTimeout(safetyTimeoutId);
    speechQueue = [];
    isSpeaking = false;
    currentUtterance = null;
    _speakNext(text);
  } else {
    const alreadyQueued = speechQueue.includes(text);
    const alreadySpeaking = isSpeaking && currentUtterance && currentUtterance._text === text;
    if (!alreadyQueued && !alreadySpeaking) speechQueue.push(text);
    _processQueue();
  }
}

export function cancelAllSpeech(): void {
  if (hasSpeech) window.speechSynthesis.cancel();
  if (safetyTimeoutId) clearTimeout(safetyTimeoutId);
  speechQueue = [];
  isSpeaking = false;
  currentUtterance = null;
}

function _processQueue(): void {
  if (isSpeaking || speechQueue.length === 0) return;
  _speakNext(speechQueue.shift()!);
}

function _speakNext(text: string): void {
  const utterance = new SpeechSynthesisUtterance(text) as SpeechSynthesisUtterance & { _text?: string };
  utterance.rate = 0.95;
  utterance.pitch = 1.0;
  utterance.volume = 1.0;
  utterance._text = text;
  isSpeaking = true;
  currentUtterance = utterance;

  utterance.onend = () => {
    if (safetyTimeoutId) clearTimeout(safetyTimeoutId);
    isSpeaking = false;
    currentUtterance = null;
    _processQueue();
  };
  utterance.onerror = (e) => {
    if (safetyTimeoutId) clearTimeout(safetyTimeoutId);
    isSpeaking = false;
    currentUtterance = null;
    if (e.error !== 'interrupted') console.warn('[LivingRootBridge][AUDIO] speech error:', e.error);
    _processQueue();
  };

  const maxDuration = Math.max(3000, text.length * 120);
  safetyTimeoutId = setTimeout(() => {
    if (isSpeaking && currentUtterance === utterance) {
      isSpeaking = false;
      currentUtterance = null;
      _processQueue();
    }
  }, maxDuration);

  window.speechSynthesis.speak(utterance);
}
