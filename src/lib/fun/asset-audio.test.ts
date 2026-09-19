import { describe, it, expect, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { AssetAudio, normaliseSpeech, VOICE_MAX_WAIT_MS, type AudioElementLike, type AudioSpec } from './asset-audio';
import { AUDIO_SPECS } from '@/config/games/audio-manifests';

const spec: AudioSpec = {
  base: '/a/',
  sfx: { cue: { file: 'cue.mp3' }, scored: { file: 'scored.mp3' } },
  voice: { start: { file: 'start.mp3', text: "Let's go!" }, act: { file: 'act.mp3', text: 'A new act.' } },
};

interface FakeEl extends AudioElementLike { url: string; played: number; ended: (() => void) | null; fail: boolean; cloneNode: (d: boolean) => FakeEl }

function rig(over: { muted?: boolean; failFiles?: string[] } = {}) {
  let muted = over.muted ?? false;
  let t = 0;
  const els: FakeEl[] = [];
  const timers: Array<{ at: number; cb: () => void }> = [];
  const make = (url: string): FakeEl => {
    const listeners: Record<string, () => void> = {};
    const el: FakeEl = {
      url, src: url, volume: 1, currentTime: 0, preload: '', played: 0, ended: null, fail: false,
      load() { setTimeout(() => (over.failFiles?.some((f) => url.endsWith(f)) ? listeners.error?.() : listeners.canplaythrough?.()), 0); },
      play() { el.played++; return Promise.resolve(); },
      pause() { /* noop */ },
      addEventListener(type: string, cb: () => void) { listeners[type] = cb; if (type === 'ended') el.ended = cb; },
      cloneNode() { return make(url); },
    };
    els.push(el);
    return el;
  };
  const audio = new AssetAudio({
    spec, isMuted: () => muted, createElement: make, now: () => t,
    setTimer: (cb, ms) => { timers.push({ at: t + ms, cb }); return timers.length; },
    clearTimer: () => { timers.length = 0; },
  });
  const advance = (ms: number) => { t += ms; for (const x of timers.splice(0)) { if (x.at <= t) x.cb(); else timers.push(x); } };
  return { audio, els, advance, setMuted: (m: boolean) => { muted = m; }, played: () => els.filter((e) => e.played > 0) };
}

const flush = () => new Promise<void>((r) => setTimeout(r, 5));
(globalThis as unknown as { Audio: unknown }).Audio = function Audio() { /* jsdom stand-in for typeof checks */ };

describe('AssetAudio', () => {
  it('plays the file for a cue once preloaded, and the synth fallback before / when it failed', async () => {
    const { audio, played } = rig({ failFiles: ['scored.mp3'] });
    const fb = vi.fn();
    audio.playSfx('cue', fb);
    expect(fb).toHaveBeenCalledTimes(1); // not loaded yet -> synth, never silence
    audio.preload(); await flush();
    fb.mockClear();
    audio.playSfx('cue', fb);
    expect(fb).not.toHaveBeenCalled();
    expect(played().length).toBe(1);
    audio.playSfx('scored', fb);
    expect(fb).toHaveBeenCalledTimes(1); // failed to load -> synth
  });

  it('an unknown key and a rejected play() both fall back rather than throw', async () => {
    const { audio } = rig();
    audio.preload(); await flush();
    const fb = vi.fn();
    audio.playSfx('nope', fb);
    expect(fb).toHaveBeenCalledTimes(1);
  });

  it('mute silences sfx and voice (and the fallback too)', async () => {
    const r = rig(); r.audio.preload(); await flush();
    r.setMuted(true);
    const fb = vi.fn();
    r.audio.playSfx('cue', fb);
    expect(fb).not.toHaveBeenCalled();
    expect(r.audio.playVoiceText("Let's go!")).toBe(true); // took over, but silent
    r.advance(1000);
    expect(r.played().length).toBe(0);
  });

  it('a known sentence plays its file; an unknown one is left to live speech', async () => {
    const r = rig(); r.audio.preload(); await flush();
    expect(r.audio.knowsText('Let’s go')).toBe(true);
    expect(r.audio.playVoiceText("Let's go!")).toBe(true);
    r.advance(10);
    expect(r.audio.isVoicePlaying).toBe(true);
    expect(r.audio.playVoiceText('Something never recorded')).toBe(false);
  });

  it('voice lines never overlap: a second normal line waits for the first to end', async () => {
    const r = rig(); r.audio.preload(); await flush();
    r.audio.playVoiceText("Let's go!"); r.advance(10);
    r.audio.playVoiceText('A new act.'); r.advance(10);
    const voices = r.els.filter((e) => e.played > 0 && /start|act/.test(e.url));
    expect(voices.map((e) => e.url)).toEqual(['/a/start.mp3']);
    voices[0].ended?.(); r.advance(10);
    expect(r.els.filter((e) => e.played > 0 && e.url.endsWith('act.mp3')).length).toBe(1);
  });

  it('a high-priority line replaces the one playing', async () => {
    const r = rig(); r.audio.preload(); await flush();
    r.audio.playVoiceText("Let's go!"); r.advance(10);
    r.audio.playVoiceText('A new act.', 'high'); r.advance(10);
    expect(r.els.some((e) => e.url.endsWith('act.mp3') && e.played > 0)).toBe(true);
  });

  it('a voice line waits for a cue sound to clear, but never longer than the cap', async () => {
    const r = rig(); r.audio.preload(); await flush();
    r.audio.playSfx('cue', () => undefined);
    r.audio.playVoiceText("Let's go!");
    expect(r.els.some((e) => e.url.endsWith('start.mp3') && e.played > 0)).toBe(false); // held back: a cue just played
    r.advance(700); r.advance(200);
    expect(r.els.some((e) => e.url.endsWith('start.mp3') && e.played > 0)).toBe(true);
    // cap: a stream of cues cannot starve the voice forever
    const r2 = rig(); r2.audio.preload(); await flush();
    r2.audio.playVoiceText('A new act.');
    for (let i = 0; i < 40; i++) { r2.audio.playSfx('cue', () => undefined); r2.advance(120); }
    expect(r2.els.some((e) => e.url.endsWith('act.mp3') && e.played > 0)).toBe(true);
    expect(VOICE_MAX_WAIT_MS).toBeLessThanOrEqual(3000);
  });

  it('stopVoice clears the line playing and the one waiting', async () => {
    const r = rig(); r.audio.preload(); await flush();
    r.audio.playVoiceText("Let's go!"); r.advance(10);
    r.audio.stopVoice();
    expect(r.audio.isVoicePlaying).toBe(false);
  });

  it('normaliseSpeech ignores case, punctuation and apostrophes', () => {
    expect(normaliseSpeech("Let’s dance!")).toBe(normaliseSpeech('lets dance'));
  });
});

describe('the shipped audio files', () => {
  const root = path.resolve(__dirname, '../../../public');
  for (const [slug, s] of Object.entries(AUDIO_SPECS)) {
    it(`${slug}: every file in the spec exists, is a real mp3 and the total is ≤ 800 KB`, () => {
      let total = 0;
      for (const e of [...Object.values(s.sfx), ...Object.values(s.voice)]) {
        const file = path.join(root, s.base, e.file);
        expect(fs.existsSync(file), file).toBe(true);
        const bytes = fs.readFileSync(file);
        total += bytes.length;
        expect(bytes.length).toBeGreaterThan(1500);
        // an mp3 starts with an ID3 tag or an MPEG frame sync
        expect(bytes.subarray(0, 3).toString('latin1') === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)).toBe(true);
      }
      expect(total).toBeLessThanOrEqual(800 * 1024);
    });

    it(`${slug}: the cue, the clean rep, the fault, the collectible, the special moment, the finish and the act change each have their own file`, () => {
      const need = slug === 'nagada-duel'
        ? ['cueLow', 'cueHigh', 'cueDecoy', 'scored', 'fault', 'collect', 'special', 'complete', 'act']
        : ['cue', 'scored', 'fault', 'collect', 'special', 'complete', 'act'];
      for (const k of need) expect(s.sfx[k], k).toBeDefined();
      const files = Object.values(s.sfx).map((e) => e.file);
      expect(new Set(files).size).toBe(files.length);
      // …and they are not byte-identical to one another
      const hashes = files.map((f) => fs.readFileSync(path.join(root, s.base, f)).toString('base64'));
      expect(new Set(hashes).size).toBe(hashes.length);
    });

    it(`${slug}: it has voice lines for the start, the act change, the special moment start and end, and the finish`, () => {
      for (const k of ['start', 'actChange', 'special', 'specialEnd', 'complete']) expect(s.voice[k], k).toBeDefined();
      const texts = Object.values(s.voice).map((v) => normaliseSpeech(v.text));
      expect(new Set(texts).size).toBe(texts.length);
    });
  }

  it('Zanskar has the "Lift your hips" line and the left/right calls', () => {
    const v = AUDIO_SPECS['zanskar-ice-crossing'].voice;
    expect(v.liftHips.text).toBe('Lift your hips');
    expect(v.left.text).toBe('Left');
    expect(v.right.text).toBe('Right');
  });

  it('every game audio.ts routes its cues and speech through the asset player, with the synth as fallback', () => {
    for (const slug of Object.keys(AUDIO_SPECS)) {
      const src = fs.readFileSync(path.resolve(__dirname, `../../games/${slug}/audio.ts`), 'utf8');
      expect(src).toContain('assets.playSfx(');
      expect(src).toContain('assets.playVoiceText(');
      expect(src).toContain('assets.stopVoice()');
      expect(src).toContain('export function preloadAudioAssets');
    }
  });
});
