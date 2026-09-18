/**
 * audio-manager.ts — per Q5: every sound/voice line is registered by KEY
 * with an optional pre-recorded asset URL and a required synthesized
 * fallback. `play(key)`: file present and loadable → play the file;
 * missing or failed → fall back to the existing synth tone / speech call.
 * Swapping in a real recording later is a config change (add `assetUrl`),
 * never a code change.
 *
 * Game-agnostic: this file knows nothing about dhol beats. A game's own
 * audio.ts supplies the `synthFallback` closures (its existing
 * `sfxKickScored`, `speak(...)`, etc.) and the asset map lives in the
 * game's own theme config, not here.
 */

export interface AudioAssetEntry {
  kind: 'sfx' | 'voice';
  /** A pre-recorded file, if one exists yet. Omit to always use the fallback. */
  assetUrl?: string;
  /** The existing synthesized tone/speech call — required so this key
   *  always has SOMETHING to play even with no asset or a failed load. */
  synthFallback: () => void;
}

/** Minimal player surface — injectable so tests never touch a real
 *  HTMLAudioElement. The default implementation uses `Audio` when present. */
export interface AudioPlayerHandle {
  preload(url: string): Promise<void>;
  play(url: string): Promise<void>;
  stop(): void;
}

function createDefaultPlayer(): AudioPlayerHandle {
  let current: HTMLAudioElement | null = null;
  return {
    preload(url: string) {
      return new Promise((resolve, reject) => {
        if (typeof Audio === 'undefined') { reject(new Error('Audio unavailable')); return; }
        const el = new Audio();
        el.oncanplaythrough = () => resolve();
        el.onerror = () => reject(new Error(`failed to preload ${url}`));
        el.src = url;
        el.load();
      });
    },
    play(url: string) {
      if (typeof Audio === 'undefined') return Promise.reject(new Error('Audio unavailable'));
      const el = new Audio(url);
      current = el;
      return el.play().catch((err) => { throw err; });
    },
    stop() {
      if (current) { try { current.pause(); } catch { /* ignore */ } }
      current = null;
    },
  };
}

export interface AudioManagerOptions {
  assets: Record<string, AudioAssetEntry>;
  createPlayer?: () => AudioPlayerHandle;
}

export class AudioManager {
  private readonly assets: Record<string, AudioAssetEntry>;
  private readonly sfxPlayer: AudioPlayerHandle;
  /** Single-slot exclusivity for voice lines only — sfx may overlap freely. */
  private readonly voicePlayer: AudioPlayerHandle;
  private muted = false;
  private readonly failedUrls = new Set<string>();
  private preloaded = false;

  constructor(options: AudioManagerOptions) {
    this.assets = options.assets;
    const factory = options.createPlayer ?? createDefaultPlayer;
    this.sfxPlayer = factory();
    this.voicePlayer = factory();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.voicePlayer.stop();
  }

  isMuted(): boolean {
    return this.muted;
  }

  /** Preload every asset with a URL, once. A failed preload marks that URL
   *  as known-bad so `play()` skips straight to the fallback rather than
   *  re-attempting a broken file every call. Never throws. */
  async preloadAll(): Promise<void> {
    if (this.preloaded) return;
    this.preloaded = true;
    const urls = Object.values(this.assets)
      .map((a) => a.assetUrl)
      .filter((u): u is string => !!u);
    await Promise.all(urls.map(async (url) => {
      try {
        await this.sfxPlayer.preload(url);
      } catch {
        this.failedUrls.add(url);
      }
    }));
  }

  /** Plays `key`: the asset if present and not known-failed, else the
   *  synth fallback. No-ops entirely while muted — including the fallback,
   *  so a muted round is truly silent. */
  play(key: string): void {
    if (this.muted) return;
    const entry = this.assets[key];
    if (!entry) return;

    if (entry.kind === 'voice') this.voicePlayer.stop(); // never overlap voice lines

    const url = entry.assetUrl;
    if (!url || this.failedUrls.has(url)) {
      entry.synthFallback();
      return;
    }
    const player = entry.kind === 'voice' ? this.voicePlayer : this.sfxPlayer;
    Promise.resolve(player.play(url)).catch(() => {
      this.failedUrls.add(url);
      entry.synthFallback();
    });
  }
}
