// audio.ts — Web Audio + SpeechSynthesis for The Flamingo Watch of the Rann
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
    console.warn('[FlamingoWatchRann][AUDIO] tone failed:', (e as Error).message);
  }
}

// A salt-mark appears — soft, airy chime, like wind over the flats.
export function sfxMarkAppear(): void {
  playTone(720, 90, 'sine', 0.16);
  setTimeout(() => playTone(980, 110, 'sine', 0.12), 70);
}

// A mark is reached cleanly — gentle two-note wing-beat.
export function sfxMarkReached(): void {
  playTone(660, 80, 'sine', 0.24);
  setTimeout(() => playTone(880, 120, 'sine', 0.2), 90);
}

// A full leg's watch completes.
export function sfxLegComplete(): void {
  playTone(700, 100, 'sine', 0.26);
  setTimeout(() => playTone(900, 100, 'sine', 0.24), 120);
  setTimeout(() => playTone(1150, 200, 'sine', 0.22), 250);
}

// A salt-crystal feather is collected — light, sparkling flutter.
export function sfxFeatherCollected(): void {
  playTone(900, 60, 'sine', 0.22);
  setTimeout(() => playTone(1150, 60, 'sine', 0.2), 60);
  setTimeout(() => playTone(1450, 140, 'sine', 0.2), 120);
}

// Standing foot shifted or the other foot touched down — a soft caution tap,
// never harsh (this is a low-base-of-support balance game — no jarring cues).
export function sfxFootDownFault(): void {
  playTone(300, 110, 'sine', 0.16);
  setTimeout(() => playTone(240, 140, 'sine', 0.12), 90);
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

// Countdown tick
export function playCountdownTick(): void {
  playTone(900, 70, 'sine', 0.2);
}

// Set/leg start — energetic go signal
export function sfxGo(): void {
  playTone(800, 80, 'sine', 0.28);
  setTimeout(() => playTone(1000, 80, 'sine', 0.28), 90);
  setTimeout(() => playTone(1300, 160, 'sine', 0.28), 180);
}

// Leg switch — warm transitional chime
export function sfxLegSwitch(): void {
  playTone(700, 100, 'sine', 0.25);
  setTimeout(() => playTone(900, 100, 'sine', 0.25), 110);
  setTimeout(() => playTone(1100, 180, 'sine', 0.25), 220);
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
    if (e.error !== 'interrupted') console.warn('[FlamingoWatchRann][AUDIO] speech error:', e.error);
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
