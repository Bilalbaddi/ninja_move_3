/**
 * hardening.test.ts — The Bhangra Kickback cross-cutting hardening: mute,
 * double-start, wake lock, tab-hidden pause, ?debug=1, patient-copy rules and
 * derived-ceiling copy. Source-level scans are used where mounting is not
 * needed (the mount/unmount x20 lifecycle test lives in
 * components/games/bhangra-kickback/game-layer.test.tsx).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { GAME, REACHABLE_DHOL_BEATS } from './activity';
import { BONUS_CEILING, BASE_CEILING, TOTAL_CEILING } from './scoring';
import { TEN_WORLDS_BASE_CEILING } from '@/lib/scoring/ten-worlds-spine';
import { bhangraKickbackConfig } from '@/config/games/bhangra-kickback.config';
import { makeActivityHarness, fixtureCalibrationData, restPose } from './test-helpers';

const read = (rel: string) => fs.readFileSync(path.resolve(__dirname, rel), 'utf8');
const layerSrc = read('../../components/games/bhangra-kickback/game-layer.tsx');
const adapterSrc = read('../../components/games/bhangra-kickback/report-adapter.ts');
const uiSrc = read('./ui.ts');

describe('G2: mute silences everything (audio.ts)', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('when muted, no tone is created and speech is cancelled and never spoken; unmuting restores sound', async () => {
    const createOscillator = vi.fn(() => ({
      connect: vi.fn(), start: vi.fn(), stop: vi.fn(),
      frequency: { value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() }, type: 'sine',
    }));
    const ctxStub = {
      state: 'running', currentTime: 0, destination: {}, resume: vi.fn(),
      createOscillator,
      createGain: () => ({ gain: { value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn() }),
    };
    const w = window as unknown as Record<string, unknown>;
    w.AudioContext = function AudioContextStub() { return ctxStub; };
    const cancel = vi.fn();
    const speakFn = vi.fn();
    w.speechSynthesis = { cancel, speak: speakFn };
    w.SpeechSynthesisUtterance = function Utterance(this: { text: string }, t: string) { this.text = t; };
    vi.resetModules();
    const audio = await import('./audio');

    audio.setMuted(true);
    expect(cancel).toHaveBeenCalled(); // in-flight speech cancelled on mute
    audio.sfxMarkAppear(); audio.sfxKickScored(); audio.sfxKickIncomplete();
    audio.sfxBeatCollected(); audio.sfxBaisakhiBeatStart();
    audio.playCalibrationBeep(); audio.playRisingTone(); audio.playCompleteChime();
    audio.speak('hello', 'high'); audio.speak('again', 'normal');
    expect(createOscillator).not.toHaveBeenCalled();
    expect(speakFn).not.toHaveBeenCalled();

    audio.setMuted(false);
    audio.sfxKickScored();
    expect(createOscillator).toHaveBeenCalled();
    audio.cancelAllSpeech();
    delete w.AudioContext; delete w.speechSynthesis; delete w.SpeechSynthesisUtterance;
  });
});

describe('G4: double-tap Start starts once (engine)', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('a second startGame() while running is ignored — the round is not reset', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    h.engine.startGame(fixtureCalibrationData());
    for (let t = 0; t < 400; t += 20) { clock.advance(20); h.feed(restPose()); }
    const before = h.onHUDUpdate.mock.calls.length;
    h.engine.startGame(fixtureCalibrationData());
    // A restart would push a fresh initial HUD (full 30s) immediately.
    expect(h.onHUDUpdate.mock.calls.length).toBe(before);
    clock.advance(20); h.feed(restPose());
    const last = h.onHUDUpdate.mock.calls.slice(-1)[0][0];
    expect(last.remainingMs).toBeLessThan(GAME.DURATION_MS - 300);
  });

  it('the game layer guards the completion callback with a started flag', () => {
    expect(layerSrc).toMatch(/let activityStarted = false/);
    expect(layerSrc).toMatch(/if \(!alive \|\| activityStarted\) return/);
  });
});

describe('G1/B3/G3/B4: game-layer wiring (source-level)', () => {
  it('acquires the wake lock when the round starts and releases it on finish and cleanup', () => {
    expect(layerSrc).toContain("from '@/lib/game/wake-lock'");
    expect(layerSrc).toMatch(/void acquireWakeLock\(\);\s*\n\s*engines\.activity!\.startGame/);
    expect((layerSrc.match(/void releaseWakeLock\(\)/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('tab-hidden pause/resume goes through engine.pause()/resume() and drives the HUD paused flag', () => {
    expect(layerSrc).toContain("document.addEventListener('visibilitychange'");
    expect(layerSrc).toContain("document.removeEventListener('visibilitychange'");
    expect(layerSrc).toMatch(/document\.hidden\)\s*\{\s*engines\.activity\.pause\(\)/);
    expect(layerSrc).toContain('paused={paused}');
    expect(layerSrc).not.toContain('paused={false}');
  });

  it('a lost camera track pauses the activity and shows an encouraging Retry, and the listener is removed', () => {
    expect(layerSrc).toContain("track.addEventListener('ended'");
    expect(layerSrc).toContain("track.removeEventListener('ended'");
    expect(layerSrc).toContain('The camera stopped — check it and tap Retry.');
    expect(layerSrc).toMatch(/engines\.activity\?\.pause\(\);\s*\n\s*setCameraError/);
  });

  it('exposes ?debug=1 and window.__KRIYA_DIAG() with the per-rep log, calibration log, seed and ceilings', () => {
    expect(layerSrc).toContain("get('debug') === '1'");
    expect(layerSrc).toContain('__KRIYA_DIAG');
    expect(layerSrc).toMatch(/seed:\s*cosmeticSeed/);
    expect(layerSrc).toMatch(/repLog:\s*lastRawDataRef/);
    expect(layerSrc).toMatch(/calibrationLog:\s*calibLogRef/);
    expect(layerSrc).toMatch(/ceilings:\s*\{ base: TEN_WORLDS_BASE_CEILING, bonus: BONUS_CEILING, total: TOTAL_CEILING \}/);
  });

  it('respects prefers-reduced-motion and the ?fun=0 kill switch in the cosmetic layer', () => {
    expect(layerSrc).toContain('prefers-reduced-motion');
    expect(layerSrc).toContain('isFunLayerEnabled');
    expect(layerSrc).toContain('if (!reducedMotionRef.current)');
    expect(uiSrc).toMatch(/fadeFrac <= 0 \|\| reducedMotion/);
  });

  it('the Mute button and mutedRef both drive the module-level audio mute', () => {
    expect(layerSrc).toMatch(/setAudioMuted\(next\)/);
    expect(layerSrc).toMatch(/mutedRef\.current = muted;\s*\n\s*setAudioMuted\(muted\)/);
  });

  it('rawScore divides by the derived reachable ceiling, never a hard-coded 180/170', () => {
    expect(layerSrc).toContain('TOTAL_CEILING');
    expect(layerSrc).not.toMatch(/\/\s*(180|170)\s*\)\s*\*\s*100/);
  });
});

describe('G6: patient-visible copy and sizes', () => {
  it('no patient-visible Tailwind text under 18px in the game layer (debug overlay exempt)', () => {
    const small = Array.from(layerSrc.matchAll(/text-\[(\d+)px\]/g)).filter((m) => Number(m[1]) < 18);
    // The only allowed one is the ?debug=1 overlay's 11px.
    expect(small.map((m) => m[1])).toEqual(['11']);
    const at = layerSrc.indexOf('text-[11px]');
    expect(layerSrc.slice(Math.max(0, at - 600), at)).toContain('debugEnabled');
  });

  it('canvas text is at least 18px', () => {
    const sizes = Array.from(uiSrc.matchAll(/(\d+)px "Space Grotesk"/g)).map((m) => Number(m[1]));
    for (const px of sizes) expect(px).toBeGreaterThanOrEqual(18);
    expect(uiSrc).toContain('Math.max(18, Math.round(w * 0.026))');
  });

  it('camera error and out-of-frame messages are amber with words, never red-only', () => {
    expect(layerSrc).not.toMatch(/text-red-|bg-red-/);
    expect(layerSrc).toContain('role="alert"');
    expect(layerSrc).not.toContain('Get back in frame');
  });

  it('report copy uses activity/perform wording', () => {
    expect(adapterSrc).toContain('Perform again and lock it in');
    expect(adapterSrc).toContain("'More activities'");
    expect(adapterSrc).not.toMatch(/Play again|More games/);
    const d = bhangraKickbackConfig.detailedInstructions!;
    const cfg = [d.title, d.subtitle, ...d.quickSteps, d.safetyNotice, bhangraKickbackConfig.description,
      ...bhangraKickbackConfig.instructions!.map((i) => i.text)].join(' ');
    expect(cfg).not.toMatch(/\b(play|played|playing|games?)\b/i);
  });

  it('the end screen is the shared world end screen, with "Perform again" wording', () => {
    expect(layerSrc).toContain('<WorldEndScreen');
    expect(read('../../components/games/shared/world/end-screen.tsx')).toContain('Perform again');
  });
});

describe('B2/G9: ceilings and copy derive from the constants', () => {
  it('BONUS_CEILING is derived from the reachable constants (beats x PTS_BEAT + Baisakhi kicks x PTS_BAISAKHI)', () => {
    expect(REACHABLE_DHOL_BEATS).toBe(Math.floor(GAME.BASE_KICK_COUNT / GAME.STREAK_WINDOW));
    expect(BASE_CEILING).toBe(TEN_WORLDS_BASE_CEILING);
    expect(BONUS_CEILING).toBe(REACHABLE_DHOL_BEATS * GAME.PTS_BEAT + GAME.BAISAKHI_KICK_COUNT * GAME.PTS_BAISAKHI);
    expect(TOTAL_CEILING).toBe(BASE_CEILING + BONUS_CEILING);
  });

  it('report-adapter has no stale numeric literals for counts (/10, /4, /5)', () => {
    expect(adapterSrc).not.toMatch(/\/10`|\/4`|\/5 danced|\/ 10\)|\/ 5\)|=== 5/);
    expect(adapterSrc).toContain('GAME.BASE_KICK_COUNT');
    expect(adapterSrc).toContain('REACHABLE_DHOL_BEATS');
  });

  it('config copy numbers equal the constants and say the legs alternate', () => {
    const cfg = bhangraKickbackConfig;
    expect(cfg.durationSeconds).toBe(GAME.DURATION_MS / 1000);
    const steps = cfg.detailedInstructions!.quickSteps.join(' ');
    expect(steps).toContain(`up to ${REACHABLE_DHOL_BEATS} in the first ${GAME.BASE_KICK_COUNT} kicks`);
    expect(steps).toContain(`up to ${GAME.BAISAKHI_KICK_COUNT} rapid`);
    expect(steps).toContain('alternates on every cue');
    expect(cfg.description).toContain(`${GAME.BASE_KICK_COUNT} kickbacks over ${GAME.DURATION_MS / 1000} seconds`);
    expect(cfg.isotropySetup!.levelCard!.tags.map((t) => t.label)).toContain(`${GAME.BASE_KICK_COUNT} KICKBACKS`);
  });

  it('the initial HUD strings come from GAME', () => {
    expect(layerSrc).toContain('`${GAME.DURATION_MS / 1000}s`');
    expect(layerSrc).toContain("`0/${REP_OPPORTUNITIES_TOTAL}`");
    expect(layerSrc).not.toContain("'30s'");
  });
});
