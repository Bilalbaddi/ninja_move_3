// audio.ts — Web Audio + SpeechSynthesis for The Seraikella Chhau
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
    console.warn('[SeraikellaChhau][AUDIO] tone failed:', (e as Error).message);
  }
}

// A glowing drum-mark lights up below the chin — a soft, low drum-beat cue.
export function sfxDrumMarkAppear(): void {
  playTone(180, 80, 'triangle', 0.18);
  setTimeout(() => playTone(140, 100, 'sine', 0.13), 55);
}

// A clean nod-and-return scored on the centre line — a bright, satisfied chime.
export function sfxNodScored(): void {
  playTone(340, 90, 'triangle', 0.25);
  setTimeout(() => playTone(480, 130, 'sine', 0.2), 90);
}

// The head tilted to one side during the nod — a soft warning tap.
export function sfxSideTiltFault(): void {
  playTone(225, 120, 'square', 0.15);
  setTimeout(() => playTone(175, 140, 'square', 0.11), 95);
}

// A mask nod collected (every 5-clean streak) — bright cluster of tiny chimes.
export function sfxMaskNodCollected(): void {
  playTone(800, 55, 'sine', 0.2);
  setTimeout(() => playTone(1020, 55, 'sine', 0.18), 50);
  setTimeout(() => playTone(1240, 120, 'sine', 0.18), 100);
}

// The drummers pick up the tempo — the Mask Reveal begins.
export function sfxMaskRevealStart(): void {
  playTone(200, 140, 'triangle', 0.26);
  setTimeout(() => playTone(260, 140, 'triangle', 0.24), 150);
  setTimeout(() => playTone(340, 200, 'sine', 0.22), 320);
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
    if (e.error !== 'interrupted') console.warn('[SeraikellaChhau][AUDIO] speech error:', e.error);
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
