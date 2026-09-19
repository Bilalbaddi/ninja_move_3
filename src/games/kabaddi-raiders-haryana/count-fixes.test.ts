/**
 * count-fixes.test.ts — The Kabaddi Raiders of Haryana: the rep-count fixes,
 * pinned. Every rule here is one the count-audit found broken.
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkerAppear: vi.fn(), sfxTuckScored: vi.fn(), sfxMomentumFault: vi.fn(),
  sfxRaidPointCollected: vi.fn(), sfxFinalRaidStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { buildFrames, withPause } from '@/lib/testing/rep-scenarios';
import { runFrames } from '@/lib/testing/session-replay';
import { auditCases, runCase, runCaseSeeds, TOTAL_CUES, CUE_TIMES, createEngineFor, type AuditCase } from './audit-cases';
import { fixtureCalibrationData } from './test-helpers';
import type { RawGameData } from './types';
import { GAME } from './activity';

const byName = (name: string): AuditCase => {
  const c = auditCases().find((x) => x.name === name);
  if (!c) throw new Error(`no audit case named "${name}"`);
  return c;
};

describe('cheats and no-movement score 0 at every jitter level up to heavy', () => {
  const CHEATS = [
    'no movement, no noise', 'no movement + light jitter', 'no movement + medium jitter', 'no movement + heavy jitter',
    'crunch, knees still', 'crunch, knees still + light jitter', 'crunch, knees still + medium jitter',
    'crunch, knees still + heavy jitter', 'hip curl / bridge, thighs still', 'real tuck + shoulder rock',
    'arms hugging knees (knees hidden)', 'knees held up and bounced',
  ];
  it.each(CHEATS)('%s => 0 credited (25 seeds where noise is involved)', (name) => {
    const c = byName(name);
    const s = runCaseSeeds(c, c.noise?.jitter ? 25 : 1);
    expect([name, s.max]).toEqual([name, 0]);
  }, 60_000);
});

describe('a genuine performance loses zero reps at the jitter real cameras produce', () => {
  it.each(['genuine + light jitter', 'genuine + medium jitter'])('%s => 13/13 on every one of 25 seeds', (name) => {
    expect(runCaseSeeds(byName(name), 25).min).toBe(TOTAL_CUES);
  }, 60_000);

  it('the clean perfect trace is unchanged: 13/13 credited, every cue C', () => {
    const r = runCase(byName('middle of window')).row;
    expect(r.outcomes).toBe('C'.repeat(TOTAL_CUES));
    expect([r.baseCredited, r.specialCredited]).toEqual([GAME.BASE_TUCK_COUNT, GAME.FINAL_RAID_TUCK_COUNT]);
  });

  it('a natural head lift under the momentum tolerance still scores every rep', () => {
    expect(runCase(byName('real tuck + natural head lift')).row.credited).toBe(TOTAL_CUES);
  });
});

describe('slow devices: the smoothing lag no longer costs quick reps', () => {
  it.each([10, 12, 15, 24, 30])('%i fps => 13/13', (fps) => {
    expect(runCase(byName(`pose rate ${fps} fps`)).row.credited).toBe(TOTAL_CUES);
  });
  it('12 fps with +-30% irregular timing => 13/13', () => {
    expect(runCase(byName('pose rate 12 fps, +-30% timing')).row.credited).toBe(TOTAL_CUES);
  });
  it('8 fps loses at most one rapid Final Raid rep (was 5 of 13)', () => {
    expect(runCase(byName('pose rate 8 fps')).row.credited).toBeGreaterThanOrEqual(TOTAL_CUES - 1);
  });
});

describe('cue boundaries: a rep spanning one is judged on its merits, and one movement is credited once', () => {
  it('knees that stay up across 0:20 (slower than the lower window) are NOT credited on the spot', () => {
    // Was credited 1 (unverified, at the boundary) — and the Final Raid's first
    // rep could then read the same raised knees as its own rise.
    const r = runCase(byName('knees stay up across 0:20 (slow 2.2s lowering), nothing else')).row;
    expect(r.credited).toBe(0);
    expect(r.outcomes).not.toContain('.');
  });

  it('a last base rep that DOES lower inside its own window across 0:20 is credited exactly once', () => {
    const r = runCase(byName('last base rep lowers across 0:20, nothing after')).row;
    expect(r.credited).toBe(1);
    expect(r.outcomes[GAME.BASE_TUCK_COUNT - 1]).toBe('C');
  });

  it('knees held up across two cues are never credited more than the reps performed', () => {
    const r = runCase(byName('knees held up across two cues')).row;
    expect(r.credited).toBeLessThanOrEqual(r.performed);
  });

  it('knees held up and bounced for the whole round credit nothing (a rep reaches only from rest)', () => {
    expect(runCase(byName('knees held up and bounced')).row.credited).toBe(0);
  });

  it('a rep reaching the marker 100 ms before its window closes is credited', () => {
    { const r = runCase(byName('late (reach 100ms before close)')).row; expect(r.credited).toBe(r.performed); }
  });
});

describe('tracking dropout and the end of the round', () => {
  it('a dropout while the knees are coming down still credits the rep', () => {
    expect(runCase(byName('dropout while lowering (rep 5)')).row.credited).toBe(TOTAL_CUES);
  });

  it('knees hidden for the whole round: every cue is logged (the last one no longer vanishes)', () => {
    const r = runCase(byName('arms hugging knees (knees hidden)')).row;
    expect(r.outcomes).not.toContain('.');
    expect(r.credited).toBe(0);
    expect(r.hudTally).toBe(r.credited);
  });

  it('tracking lost from 24 s to the end: log, tally and score agree, none credited late', () => {
    const c = byName('middle of window');
    const r = runCase({ ...c, noise: { dropouts: [{ startMs: 24000, durationMs: 20000 }] } }).row;
    expect(r.outcomes).not.toContain('.');
    expect(r.hudTally).toBe(r.credited);
    expect(r.logClean).toBe(r.credited);
  });
});

describe('pause and resume mid-rep', () => {
  // Pause 30 s in the middle of rep 5's rise, and again in the middle of its
  // lowering: the frozen span is not round time, so the rep neither drops nor
  // double-counts, and the round still ends with every cue accounted for.
  const c = () => byName('middle of window');
  it.each([
    ['rising', CUE_TIMES[4] + 550],
    ['lowering', CUE_TIMES[4] + 300 + 500 + 200 + 250],
  ])('paused while %s => still 13/13, once each', (_label, atMs) => {
    const frames = buildFrames(c().poseAt, { seed: 1234 });
    const { frames: paused, events } = withPause(frames, atMs, 30_000);
    const out = runFrames<ReturnType<typeof fixtureCalibrationData>, RawGameData>(createEngineFor, fixtureCalibrationData(), paused, { events });
    expect(out.completed).toBe(true);
    const raw = out.raw!;
    expect(raw.cleanTucksCompleted + raw.finalRaidTucksCompleted).toBe(TOTAL_CUES);
    expect(raw.repLog).toHaveLength(TOTAL_CUES);
    expect(new Set(raw.repLog.map((r) => `${r.mode}:${r.idx}`)).size).toBe(TOTAL_CUES);
  });
});
