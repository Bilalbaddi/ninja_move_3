/**
 * asset-audio.ts — real recorded/rendered audio files for a game's cues, reps and voice lines,
 * with the game's own synth as the fallback.
 *
 * - `preload()` (called during calibration) fetches every file once; a file that fails to load
 *   is remembered as bad and its key silently falls back to the synth — never a crash, never
 *   silence where a cue should be.
 * - Sound effects may overlap freely. Voice lines never overlap each other: a normal line waits
 *   for the current one, a high-priority line replaces it. A voice line also waits (up to
 *   VOICE_MAX_WAIT_MS) until no cue sound has just played, so it does not mask a cue.
 * - Mute silences everything, including a voice line already playing or waiting.
 *
 * The engine still decides WHEN a sound plays (its own sfx*() / speak() calls); this only
 * changes what those calls sound like. Nothing here reads or writes a score.
 */

export interface AudioSpecEntry { file: string }
export interface AudioVoiceEntry { file: string; text: string }
export interface AudioSpec {
  /** Folder under the site root, ending in "/". */
  base: string;
  sfx: Record<string, AudioSpecEntry>;
  voice: Record<string, AudioVoiceEntry>;
}

/** Minimal element surface — injectable so tests never touch a real HTMLAudioElement. */
export interface AudioElementLike {
  src: string;
  volume: number;
  currentTime: number;
  preload: string;
  play(): Promise<void> | void;
  pause(): void;
  load(): void;
  addEventListener(type: string, cb: () => void, opts?: { once?: boolean }): void;
}

export interface AssetAudioOptions {
  spec: AudioSpec;
  isMuted: () => boolean;
  createElement?: (url: string) => AudioElementLike;
  now?: () => number;
  setTimer?: (cb: () => void, ms: number) => unknown;
  clearTimer?: (id: unknown) => void;
}

export const VOICE_MAX_WAIT_MS = 2500;
const CUE_QUIET_MS = 650;
const VOICE_VOLUME = 0.85;

/** Lower-cased, punctuation-light key used to look a spoken sentence up. */
export function normaliseSpeech(text: string): string {
  return text.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

export class AssetAudio {
  private readonly spec: AudioSpec;
  private readonly isMuted: () => boolean;
  private readonly make: (url: string) => AudioElementLike;
  private readonly customElement: boolean;
  private readonly now: () => number;
  private readonly setTimer: (cb: () => void, ms: number) => unknown;
  private readonly clearTimer: (id: unknown) => void;
  private readonly ready = new Map<string, AudioElementLike>();
  private readonly bad = new Set<string>();
  private readonly textToKey = new Map<string, string>();
  private lastSfxAt = -1e9;
  private voiceEl: AudioElementLike | null = null;
  private voicePending: { key: string; priority: 'high' | 'normal'; since: number } | null = null;
  private waitTimer: unknown = null;

  constructor(o: AssetAudioOptions) {
    this.spec = o.spec;
    this.isMuted = o.isMuted;
    this.customElement = !!o.createElement;
    this.make = o.createElement ?? ((url) => {
      const el = new Audio(url) as unknown as AudioElementLike;
      return el;
    });
    this.now = o.now ?? (() => Date.now());
    this.setTimer = o.setTimer ?? ((cb, ms) => setTimeout(cb, ms));
    this.clearTimer = o.clearTimer ?? ((id) => clearTimeout(id as ReturnType<typeof setTimeout>));
    for (const [key, v] of Object.entries(o.spec.voice)) this.textToKey.set(normaliseSpeech(v.text), key);
  }

  private urlFor(file: string): string { return this.spec.base + file; }

  /** Fetch every file once. Safe to call repeatedly and in environments with no Audio. */
  preload(): void {
    if (typeof Audio === 'undefined') return;
    // jsdom has no media pipeline; tests inject `createElement` instead.
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent) && !this.customElement) return;
    const all = [...Object.values(this.spec.sfx).map((e) => e.file), ...Object.values(this.spec.voice).map((e) => e.file)];
    for (const file of all) {
      if (this.ready.has(file) || this.bad.has(file)) continue;
      try {
        const el = this.make(this.urlFor(file));
        el.preload = 'auto';
        el.addEventListener('canplaythrough', () => { this.ready.set(file, el); }, { once: true });
        el.addEventListener('error', () => { this.bad.add(file); this.ready.delete(file); }, { once: true });
        el.load();
      } catch {
        this.bad.add(file);
      }
    }
  }

  /** True when this key has a loaded file. */
  has(key: string): boolean {
    const e = this.spec.sfx[key] ?? this.spec.voice[key];
    return !!e && this.ready.has(e.file) && !this.bad.has(e.file);
  }

  /** Plays the file for `key`, or calls `fallback` (the game's synth). Mute silences both. */
  playSfx(key: string, fallback: () => void): void {
    if (this.isMuted()) return;
    const entry = this.spec.sfx[key];
    if (!entry || !this.ready.has(entry.file) || this.bad.has(entry.file)) { fallback(); return; }
    this.lastSfxAt = this.now();
    try {
      // A clone of the preloaded element (its data is already buffered), so rapid cues overlap cleanly.
      const base = this.ready.get(entry.file) as unknown as { cloneNode?: (deep: boolean) => AudioElementLike };
      const el = base.cloneNode ? base.cloneNode(true) : this.make(this.urlFor(entry.file));
      el.volume = 1;
      const p = el.play();
      if (p && typeof (p as Promise<void>).catch === 'function') {
        (p as Promise<void>).catch(() => { this.bad.add(entry.file); fallback(); });
      }
    } catch {
      this.bad.add(entry.file);
      fallback();
    }
  }

  /** True if `text` is a known pre-recorded line (regardless of load state). */
  knowsText(text: string): boolean { return this.textToKey.has(normaliseSpeech(text)); }

  /**
   * Plays the pre-recorded line for `text` if it is known and loaded; returns true when it took
   * over (the caller must then NOT speak it live). Returns false to let the caller use live speech.
   */
  playVoiceText(text: string, priority: 'high' | 'normal' = 'normal'): boolean {
    const key = this.textToKey.get(normaliseSpeech(text));
    if (!key) return false;
    return this.playVoice(key, priority);
  }

  playVoice(key: string, priority: 'high' | 'normal' = 'normal'): boolean {
    const entry = this.spec.voice[key];
    if (!entry || !this.ready.has(entry.file) || this.bad.has(entry.file)) return false;
    if (this.isMuted()) return true; // muted: nothing plays, and live speech is muted too
    if (this.voiceEl && priority === 'high') this.stopVoice();
    if (this.voiceEl || this.voicePending) {
      // A line is already playing or waiting: a normal line waits its turn (one deep), never overlaps.
      if (priority === 'normal' && !this.voicePending) this.voicePending = { key, priority, since: this.now() };
      return true;
    }
    this.voicePending = { key, priority, since: this.now() };
    this.tryStartVoice();
    return true;
  }

  private tryStartVoice(): void {
    const p = this.voicePending;
    if (!p) return;
    if (this.isMuted()) { this.voicePending = null; return; }
    const quiet = this.now() - this.lastSfxAt >= CUE_QUIET_MS;
    const waited = this.now() - p.since;
    if (!quiet && waited < VOICE_MAX_WAIT_MS) {
      this.waitTimer = this.setTimer(() => this.tryStartVoice(), 120);
      return;
    }
    this.voicePending = null;
    const entry = this.spec.voice[p.key];
    try {
      const el = this.make(this.urlFor(entry.file));
      el.volume = VOICE_VOLUME;
      this.voiceEl = el;
      el.addEventListener('ended', () => { if (this.voiceEl === el) { this.voiceEl = null; this.next(); } }, { once: true });
      const r = el.play();
      if (r && typeof (r as Promise<void>).catch === 'function') {
        (r as Promise<void>).catch(() => { this.bad.add(entry.file); if (this.voiceEl === el) { this.voiceEl = null; this.next(); } });
      }
    } catch {
      this.bad.add(entry.file);
      this.voiceEl = null;
    }
  }

  private next(): void { if (this.voicePending) this.tryStartVoice(); }

  /** Stops the playing line and forgets any waiting one (mute, cancelAllSpeech, unmount). */
  stopVoice(): void {
    if (this.waitTimer !== null) { this.clearTimer(this.waitTimer); this.waitTimer = null; }
    this.voicePending = null;
    if (this.voiceEl) {
      try { this.voiceEl.pause(); } catch { /* ignore */ }
      this.voiceEl = null;
    }
  }

  get isVoicePlaying(): boolean { return this.voiceEl !== null; }
}
