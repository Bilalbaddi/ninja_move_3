/**
 * hardening.test.ts — audit-gap fixes: double-tap Start, copy/number ties to
 * the constants, patient-text rules and wiring checks on the game layer's
 * source (the component-level mount test lives in game-layer.test.tsx).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

vi.mock('./audio', () => ({
  sfxTargetAppear: vi.fn(), sfxStrokeScored: vi.fn(), sfxRhythmBreak: vi.fn(),
  sfxReedCollected: vi.fn(), sfxFinalStretchStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { GAME, BASE_CEILING_PTS, roundTimerText } from './activity';
import { bihuBoatRaceConfig } from '@/config/games/bihu-boat-race.config';
import { makeActivityHarness, driveRound, cleanPerformerFrame, fixtureCalibrationData } from './test-helpers';
import type { RawGameData } from './types';

const ROOT = path.resolve(__dirname, '../../');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('double-tapped Start', () => {
  let clock: FakeClock;
  afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

  it('a second startGame() while running is ignored: one round, one completion, unchanged result', () => {
    clock = installFakeClock(0);
    const ref = makeActivityHarness();
    driveRound(clock, ref, (t) => cleanPerformerFrame(t));
    const expected = ref.onComplete.mock.calls[0][0] as RawGameData;
    clock.restore();

    clock = installFakeClock(0);
    const h = makeActivityHarness();
    h.engine.startGame(fixtureCalibrationData());
    const hudCallsAfterFirst = h.onHUDUpdate.mock.calls.length;
    h.engine.startGame(fixtureCalibrationData()); // the double tap
    expect(h.onHUDUpdate.mock.calls.length).toBe(hudCallsAfterFirst); // no second reset or announce
    for (let t = 0; t <= 35000 && h.onComplete.mock.calls.length === 0; t += 20) {
      clock.advance(20);
      h.feed(cleanPerformerFrame(t));
    }
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    expect(h.onComplete.mock.calls[0][0]).toEqual(expected);
  });

  it('after the round ends a fresh Start is allowed again', () => {
    clock = installFakeClock(0);
    const h = makeActivityHarness();
    driveRound(clock, h, (t) => cleanPerformerFrame(t));
    expect(h.onComplete).toHaveBeenCalledTimes(1);
    h.engine.startGame(fixtureCalibrationData());
    expect(h.isLooping()).toBe(true);
    h.engine.stop();
  });

  it('the game layer also guards a duplicate calibration-complete', () => {
    expect(read('components/games/bihu-boat-race/game-layer.tsx')).toContain('if (roundStarted) return;');
  });
});

describe('ceilings and copy come from the constants', () => {
  it('base ceiling and the timer label are derived', () => {
    expect(BASE_CEILING_PTS).toBe(GAME.BASE_STROKES * GAME.PTS_STROKE);
    expect(roundTimerText(GAME.DURATION_MS)).toBe(`${GAME.DURATION_MS / 1000}s`);
    expect(roundTimerText(-5)).toBe('0s');
    const src = read('games/bihu-boat-race/activity.ts');
    expect(src).not.toMatch(/Math\.min\(120,/);
    expect(src).not.toContain("'30s'");
    const layer = read('components/games/bihu-boat-race/game-layer.tsx');
    expect(layer).not.toContain("'30s'");
    expect(layer).not.toMatch(/duration:\s*30,/);
  });

  it('every number in the config copy ties to GAME', () => {
    const c = bihuBoatRaceConfig;
    const secs = GAME.DURATION_MS / 1000;
    const finalStart = GAME.FINAL_STRETCH_START_MS / 1000;
    // The Final Stretch window is START..END (20s..28s = 8s), not 'the last 8 of 30s'.
    const finalLen = (GAME.FINAL_STRETCH_END_MS - GAME.FINAL_STRETCH_START_MS) / 1000;
    const mmss = `0:${String(finalStart).padStart(2, '0')}`;
    expect(c.durationSeconds).toBe(secs);
    expect(c.isotropySetup!.briefing.runLabel).toContain(`${secs} SECONDS`);
    const tags = c.isotropySetup!.levelCard.tags.map((t) => t.label);
    expect(tags).toContain(`${secs} SECONDS`);
    expect(tags).toContain(`${GAME.BASE_STROKES} STROKES`);
    expect(tags).toContain(`FINAL STRETCH AT ${mmss}`);
    expect(c.isotropySetup!.levelCard.storyLine).toContain(mmss);
    expect(c.basicInfo!.durationLabel).toBe(`${secs} seconds`);
    expect(c.basicInfo!.highlights!.join(' ')).toContain(mmss);
    expect(c.description).toContain(`${secs} seconds`);
    expect(c.description).toContain(`${finalLen}-second Final Stretch`);
    expect(c.description).toContain(`starting at ${mmss}`);
    expect(c.detailedInstructions!.quickSteps.join(' ')).toContain(`for ${finalLen} seconds, starting at ${mmss}`);
    // 'fifteen' spelled out in the story line must equal BASE_STROKES.
    expect(GAME.BASE_STROKES).toBe(15);
    expect(c.isotropySetup!.levelCard.storyLine.toLowerCase()).toContain('fifteen');
    expect(GAME.FINAL_STRETCH_END_MS).toBeLessThanOrEqual(GAME.DURATION_MS);
  });
});

describe('patient-visible text rules (source-level)', () => {
  const layer = read('components/games/bihu-boat-race/game-layer.tsx');
  const config = JSON.stringify(bihuBoatRaceConfig);

  it('no font below 18px in the game layer except the ?debug=1 overlay and the aria-hidden glyph', () => {
    const lines = layer.split('\n').filter((l) => /text-\[(\d+)px\]/.test(l));
    expect(lines.length).toBeGreaterThan(5);
    for (const l of lines) {
      for (const m of Array.from(l.matchAll(/text-\[(\d+)px\]/g))) {
        if (Number(m[1]) < 18) {
          expect(l.includes('leading-tight text-accent-green') || l.includes('aria-hidden')).toBe(true);
        }
      }
    }
  });

  it('camera error is not red-only', () => {
    expect(layer).not.toContain('text-red-400');
  });

  it("uses 'activity'/'perform', never 'game'/'play' in patient copy", () => {
    expect(config).not.toMatch(/This game|More games|Play again/i);
    const report = read('components/games/bihu-boat-race/report-adapter.ts');
    expect(report).toContain('Perform again and lock it in');
    expect(report).toContain('More activities');
    expect(report).not.toContain('Play again');
    expect(report).not.toContain('More games');
  });

  it('the intro line says only what the code detects', () => {
    expect(layer).not.toMatch(/\bchin\b|lower back/i);
    expect(layer).toContain('camera at your side');
  });
});

describe('reduced motion gates every cosmetic animation', () => {
  it('spotlight glow and Final Stretch pulse consult it; the act banner only drops its glow, never itself', () => {
    const layer = read('components/games/bihu-boat-race/game-layer.tsx');
    expect(layer).toContain('calm ? 0 : 12');
    // FIXED in the five-game house-treatment pass: this used to read
    // `actState.showBanner && currentAct && !reducedMotion &&`, which
    // suppressed the whole banner for a reduced-motion session instead of
    // just dropping its text-shadow — a bug, not a kindness. The banner now
    // renders unconditionally; only its shadow is reduced-motion-gated.
    const bannerLine = layer.split('\n').find((l) => l.includes('actState.showBanner'))!;
    expect(bannerLine).not.toMatch(/!reducedMotion/);
    expect(layer).toContain('style={reducedMotion ? undefined : { textShadow:');
    expect(layer).toContain('isReducedMotion: () => reducedMotionRef.current');
    expect(read('games/bihu-boat-race/ui.ts')).toContain('reducedMotion ? 0.10');
  });
});

describe('wake lock, camera loss and mute wiring', () => {
  const layer = read('components/games/bihu-boat-race/game-layer.tsx');
  it('acquires when playing starts and releases on finish and cleanup', () => {
    expect(layer).toContain("from '@/lib/game/wake-lock'");
    expect((layer.match(/acquireWakeLock\(\)/g) ?? []).length).toBe(1);
    expect((layer.match(/releaseWakeLock\(\)/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
  it('a lost camera pauses the engine with an encouraging message and cleans up its listener', () => {
    expect(layer).toContain("addEventListener('ended', onTrackEnded)");
    expect(layer).toContain("removeEventListener('ended', onTrackEnded)");
    expect(layer).toContain('The camera stopped');
    expect(layer).toMatch(/onTrackEnded[\s\S]*engines\.activity\?\.pause\(\)/);
  });
  it('the Mute button drives the module-level audio flag', () => {
    expect(layer).toContain('setAudioMuted(muted)');
  });
});
