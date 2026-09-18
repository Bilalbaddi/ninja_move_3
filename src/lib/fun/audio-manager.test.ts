import { describe, it, expect, vi } from 'vitest';
import { AudioManager, type AudioPlayerHandle } from './audio-manager';

function fakePlayer(opts: { preloadFails?: boolean; playFails?: boolean } = {}): AudioPlayerHandle {
  return {
    preload: vi.fn(() => (opts.preloadFails ? Promise.reject(new Error('preload failed')) : Promise.resolve())),
    play: vi.fn(() => (opts.playFails ? Promise.reject(new Error('play failed')) : Promise.resolve())),
    stop: vi.fn(),
  };
}

function flush(): Promise<void> {
  return new Promise((r) => setTimeout(r, 0));
}

describe('AudioManager', () => {
  it('plays the synth fallback when a key has no assetUrl', () => {
    const fallback = vi.fn();
    const mgr = new AudioManager({ assets: { scored: { kind: 'sfx', synthFallback: fallback } } });
    mgr.play('scored');
    expect(fallback).toHaveBeenCalledTimes(1);
  });

  it('plays the asset file (not the fallback) when a URL is present and playback succeeds', async () => {
    const player = fakePlayer();
    const fallback = vi.fn();
    const mgr = new AudioManager({
      assets: { scored: { kind: 'sfx', assetUrl: '/a.mp3', synthFallback: fallback } },
      createPlayer: () => player,
    });
    mgr.play('scored');
    await flush();
    expect(player.play).toHaveBeenCalledWith('/a.mp3');
    expect(fallback).not.toHaveBeenCalled();
  });

  it('falls back to synth when the asset fails to play', async () => {
    const player = fakePlayer({ playFails: true });
    const fallback = vi.fn();
    const mgr = new AudioManager({
      assets: { scored: { kind: 'sfx', assetUrl: '/broken.mp3', synthFallback: fallback } },
      createPlayer: () => player,
    });
    mgr.play('scored');
    await flush();
    expect(fallback).toHaveBeenCalledTimes(1);
  });

  it('a failed preload marks the URL bad so play() goes straight to fallback without retrying', async () => {
    const player = fakePlayer({ preloadFails: true });
    const fallback = vi.fn();
    const mgr = new AudioManager({
      assets: { scored: { kind: 'sfx', assetUrl: '/missing.mp3', synthFallback: fallback } },
      createPlayer: () => player,
    });
    await mgr.preloadAll();
    mgr.play('scored');
    await flush();
    expect(player.play).not.toHaveBeenCalled();
    expect(fallback).toHaveBeenCalledTimes(1);
  });

  it('muted silences everything, including the fallback', () => {
    const player = fakePlayer();
    const fallback = vi.fn();
    const mgr = new AudioManager({
      assets: { start: { kind: 'voice', assetUrl: '/start.mp3', synthFallback: fallback } },
      createPlayer: () => player,
    });
    mgr.setMuted(true);
    mgr.play('start');
    expect(player.play).not.toHaveBeenCalled();
    expect(fallback).not.toHaveBeenCalled();
  });

  it('a new voice line stops the previous one before playing — voice lines never overlap', () => {
    const player = fakePlayer();
    const mgr = new AudioManager({
      assets: {
        v1: { kind: 'voice', assetUrl: '/v1.mp3', synthFallback: vi.fn() },
        v2: { kind: 'voice', assetUrl: '/v2.mp3', synthFallback: vi.fn() },
      },
      createPlayer: () => player,
    });
    mgr.play('v1');
    mgr.play('v2');
    expect(player.stop).toHaveBeenCalled();
  });

  it('sfx never triggers a stop() call — multiple sfx are allowed to overlap', () => {
    const player = fakePlayer();
    const mgr = new AudioManager({
      assets: {
        s1: { kind: 'sfx', assetUrl: '/s1.mp3', synthFallback: vi.fn() },
        s2: { kind: 'sfx', assetUrl: '/s2.mp3', synthFallback: vi.fn() },
      },
      createPlayer: () => player,
    });
    mgr.play('s1');
    mgr.play('s2');
    expect(player.stop).not.toHaveBeenCalled();
  });

  it('setMuted(true) stops any voice line already playing', () => {
    const player = fakePlayer();
    const mgr = new AudioManager({
      assets: { v1: { kind: 'voice', assetUrl: '/v1.mp3', synthFallback: vi.fn() } },
      createPlayer: () => player,
    });
    mgr.play('v1');
    mgr.setMuted(true);
    expect(player.stop).toHaveBeenCalled();
  });

  it('an unknown key is a safe no-op', () => {
    const mgr = new AudioManager({ assets: {} });
    expect(() => mgr.play('does-not-exist')).not.toThrow();
  });
});
