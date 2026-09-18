/**
 * voice-cue-timing.test.ts — a voice line must never delay or mask a cue
 * sound (Phase 3 acceptance criterion). Proven at two levels:
 *
 * 1. AudioManager dispatch: starting a (slow-to-resolve) voice line and
 *    then immediately playing a cue sfx must not make the sfx wait for the
 *    voice's playback promise — voice and sfx use SEPARATE player
 *    instances and neither call is awaited before the next one starts.
 * 2. Muted vs unmuted: the SAME sequence of calls happens whether or not
 *    audio is muted — muting only suppresses playback, it never changes
 *    call timing/order, so cue dispatch timing cannot depend on the mute
 *    state.
 */
import { describe, it, expect } from 'vitest';
import { AudioManager, type AudioPlayerHandle } from './audio-manager';

describe('voice lines never delay or mask a cue sound', () => {
  it('a slow-resolving voice line does not block a cue sfx played immediately after', async () => {
    const order: string[] = [];
    let resolveVoice: (() => void) | null = null;
    const slowVoicePlayer: AudioPlayerHandle = {
      preload: () => Promise.resolve(),
      play: (url) => {
        order.push(`voice-start:${url}`);
        return new Promise<void>((resolve) => { resolveVoice = () => { order.push(`voice-resolved:${url}`); resolve(); }; });
      },
      stop: () => {},
    };
    const fastSfxPlayer: AudioPlayerHandle = {
      preload: () => Promise.resolve(),
      play: (url) => { order.push(`sfx-play:${url}`); return Promise.resolve(); },
      stop: () => {},
    };
    // AudioManager constructs sfxPlayer first, voicePlayer second.
    let calls = 0;
    const mgr = new AudioManager({
      assets: {
        cueVoice: { kind: 'voice', assetUrl: '/voice.mp3', synthFallback: () => {} },
        cueSfx: { kind: 'sfx', assetUrl: '/sfx.mp3', synthFallback: () => {} },
      },
      createPlayer: () => (calls++ === 0 ? fastSfxPlayer : slowVoicePlayer),
    });

    mgr.play('cueVoice'); // starts, never resolved yet
    mgr.play('cueSfx'); // must fire immediately, not wait on the voice promise

    expect(order).toEqual(['voice-start:/voice.mp3', 'sfx-play:/sfx.mp3']);
    expect(resolveVoice).not.toBeNull();
    resolveVoice!(); // clean up
    await Promise.resolve();
  });

  it('starting a new voice line stops the previous one rather than layering audio, but never blocks the caller', () => {
    const stops: string[] = [];
    let playCalls = 0;
    const player: AudioPlayerHandle = {
      preload: () => Promise.resolve(),
      play: () => { playCalls++; return Promise.resolve(); },
      stop: () => { stops.push('stopped'); },
    };
    const mgr = new AudioManager({
      assets: {
        v1: { kind: 'voice', assetUrl: '/v1.mp3', synthFallback: () => {} },
        v2: { kind: 'voice', assetUrl: '/v2.mp3', synthFallback: () => {} },
      },
      createPlayer: () => player,
    });
    mgr.play('v1'); // a voice play always stops any prior voice first (idempotent when nothing was playing)
    expect(() => mgr.play('v2')).not.toThrow();
    expect(stops).toEqual(['stopped', 'stopped']);
    expect(playCalls).toBe(2);
  });

  it('mute changes only whether audio plays, never the call order/timing of a cue sequence', () => {
    const unmutedOrder: string[] = [];
    const mutedOrder: string[] = [];

    function run(target: string[], muted: boolean) {
      const player: AudioPlayerHandle = {
        preload: () => Promise.resolve(),
        play: (url) => { target.push(`play:${url}`); return Promise.resolve(); },
        stop: () => { target.push('stop'); },
      };
      const mgr = new AudioManager({
        assets: {
          cueVoice: { kind: 'voice', assetUrl: '/voice.mp3', synthFallback: () => target.push('fallback:voice') },
          cueSfx: { kind: 'sfx', assetUrl: '/sfx.mp3', synthFallback: () => target.push('fallback:sfx') },
        },
        createPlayer: () => player,
      });
      mgr.setMuted(muted);
      mgr.play('cueVoice');
      mgr.play('cueSfx');
    }

    run(unmutedOrder, false);
    run(mutedOrder, true);

    // Unmuted: the voice play's own stop() (idempotent — nothing was
    // playing) fires, then both actually play. Muted: setMuted(true) itself
    // stops any voice (also idempotent here), but nothing plays and there
    // is no fallback. In NEITHER case does the sfx call wait on the voice.
    expect(unmutedOrder).toEqual(['stop', 'play:/voice.mp3', 'play:/sfx.mp3']);
    expect(mutedOrder).toEqual(['stop']);
  });
});
