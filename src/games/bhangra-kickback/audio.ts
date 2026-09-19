// audio.ts — Web Audio + SpeechSynthesis for The Bhangra Kickback
// Real audio files (public/games/<slug>/audio/) with synthesized tones + live speech as the fallback.
// State-change / event-edge only — never called raw inside the detection loop.

import { AssetAudio } from '@/lib/fun/asset-audio';
import { AUDIO_SPECS } from '@/config/games/audio-manifests';

let audioCtx: AudioContext | null = null;

// G2: module-level mute. When muted, every tone/sfx/chime/speech is silenced
// and any speech already in flight is cancelled.
let muted = false;

// Real audio files (public/games/<slug>/audio/) for every cue, rep, collectible, special moment and
// pre-recorded voice line. A missing or failed file falls back to the synth / live speech below.
const assets = new AssetAudio({ spec: AUDIO_SPECS['bhangra-kickback'], isMuted: () => muted });

/** Called during calibration: fetch the audio files so the first cue is never late. */
export function preloadAudioAssets(): void {
  if (typeof window !== 'undefined') assets.preload();
}

/** A soft two-note sting when the act changes — distinct from every cue and rep sound. */
export function sfxActChange(): void {
  assets.playSfx('act', () => {
    playTone(660, 90, 'sine', 0.16);
    setTimeout(() => playTone(880, 140, 'sine', 0.14), 90);
  });
}
export function setMuted(m: boolean): void {
  muted = m;
  if (m) cancelAllSpeech();
}
export function isMuted(): boolean { return muted; }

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
  if (muted) return;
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
    console.warn('[BhangraKickback][AUDIO] tone failed:', (e as Error).message);
  }
}

// The glowing marker lights up behind a heel — a bright, ready-to-dance cue.
export function sfxMarkAppear(): void {
  assets.playSfx('cue', () => {
    playTone(560, 80, 'sine', 0.16);
    setTimeout(() => playTone(720, 100, 'sine', 0.12), 65);
  });
}

// A clean kickback scored — a sharp dhol-beat thump.
export function sfxKickScored(): void {
  assets.playSfx('scored', () => {
    playTone(300, 90, 'triangle', 0.26);
    setTimeout(() => playTone(440, 120, 'sine', 0.22), 90);
  });
}

// The kickback fell short or didn't lower in time — a dull, muted fault.
export function sfxKickIncomplete(): void {
  assets.playSfx('fault', () => {
    playTone(220, 130, 'square', 0.14);
    setTimeout(() => playTone(160, 160, 'square', 0.1), 100);
  });
}

// A dhol beat sounds on the drum — bright, ringing chime.
export function sfxBeatCollected(): void {
  assets.playSfx('collect', () => {
    playTone(780, 65, 'sine', 0.24);
    setTimeout(() => playTone(1020, 75, 'sine', 0.22), 65);
    setTimeout(() => playTone(1280, 150, 'sine', 0.22), 135);
  });
}

// The dhol builds — the Baisakhi Beat begins.
export function sfxBaisakhiBeatStart(): void {
  assets.playSfx('special', () => {
    playTone(190, 240, 'sawtooth', 0.28);
    setTimeout(() => playTone(150, 240, 'sawtooth', 0.26), 200);
    setTimeout(() => playTone(250, 300, 'sawtooth', 0.24), 420);
  });
}

// Calibration confirm beep
export function playCalibrationBeep(): void {
  playTone(800, 200, 'sine', 0.3);
}

// Rising tone during calibration hold progress
export function playRisingTone(durationMs = 500): void {
  if (muted) return;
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
  assets.playSfx('complete', () => {
    playTone(800, 100, 'sine', 0.3);
    setTimeout(() => playTone(1000, 100, 'sine', 0.3), 120);
    setTimeout(() => playTone(1300, 200, 'sine', 0.3), 250);
  });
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
  // A sentence that has a pre-recorded file plays that file (never overlapping another voice line).
  if (!muted && assets.playVoiceText(text, priority)) return;
  if (muted || !hasSpeech) return;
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
  assets.stopVoice();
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
    if (e.error !== 'interrupted') console.warn('[BhangraKickback][AUDIO] speech error:', e.error);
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
