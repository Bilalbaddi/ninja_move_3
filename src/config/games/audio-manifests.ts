/**
 * audio-manifests.ts — the audio asset map for each of the five games: which file plays for
 * which cue, rep, collectible, special moment and voice line. Pure data, read from
 * audio-spec.json (the same file scripts/worlds/make-audio.mjs renders the files from).
 *
 * Files live under public/games/<slug>/audio/ (≤ 800 KB per game). Any file can be replaced
 * by a studio recording of the same name; a file that is missing or fails to load falls back
 * to the game's own synth tone / live speech, never silence and never a crash.
 */
import spec from './audio-spec.json';
import type { AudioSpec } from '@/lib/fun/asset-audio';

export const AUDIO_SPECS = spec as unknown as Record<string, AudioSpec>;

/** URL of a voice line's file — used as the `assetUrl` of that key in the game's AudioManager. */
export function voiceUrl(slug: string, key: string): string | undefined {
  const s = AUDIO_SPECS[slug];
  const e = s?.voice[key];
  return e ? s.base + e.file : undefined;
}

/** URL of a sound effect's file. */
export function sfxUrl(slug: string, key: string): string | undefined {
  const s = AUDIO_SPECS[slug];
  const e = s?.sfx[key];
  return e ? s.base + e.file : undefined;
}
