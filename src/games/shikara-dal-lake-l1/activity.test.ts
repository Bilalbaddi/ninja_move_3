import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/shikara/shikara-audio', () => ({
  speak: vi.fn(() => true),
  cancelAllSpeech: vi.fn(),
  sfxCue: vi.fn(),
  sfxStroke: vi.fn(),
  sfxBasket: vi.fn(),
  sfxLotus: vi.fn(),
  sfxBoat: vi.fn(),
  sfxWrong: vi.fn(),
  sfxRock: vi.fn(),
  sfxGo: vi.fn(),
  sfxRest: vi.fn(),
  sfxKingfisher: vi.fn(),
  sfxFinale: vi.fn(),
  sfxSplash: vi.fn(),
  setWind: vi.fn(),
  playCalibrationBeep: vi.fn(),
  playCountdownTick: vi.fn(),
  playCountdownGo: vi.fn(),
  startLake: vi.fn(),
  stopLake: vi.fn(),
}));

import { createActivityEngine } from './activity';
import { speak } from './audio';
import type { RawGameData } from './types';
import { computeShikaraDalLakeL1Score } from './scoring';
import { driveShikara, type ShikaraDriveOptions } from '@/lib/shikara/shikara-test-driver';
import { createPerformer, seatedFrame, type Performer, type PerformerOptions } from '@/lib/shikara/shikara-test-body';
import { NOT_MEASURED, shikaraMeasuredRows, shikaraTakeaway } from '@/lib/shikara/shikara-report';
import { evaluateGate } from '@/lib/shikara/shikara-calibration';
import { FULL_FRAME } from '@/lib/shikara/shikara-geometry';
import { seededRandom } from '@/lib/testing/noise';

/** The performer seen through a real camera: every landmark jitters (Gaussian, `sigma` of frame height). */
function jittery(p: Performer, sigma: number, seed: number): Performer {
  const r = seededRandom(seed);
  const g = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
  return { frame(i) { const f = p.frame(i); return f && f.map(l => ({ ...l, x: l.x + g() * sigma * (1280 / 720), y: l.y + g() * sigma })); } };
}

function runWith(performer: Performer, drive: ShikaraDriveOptions = {}) {
  const res = driveShikara<RawGameData>(cb => createActivityEngine(cb), performer, drive);
  if (!res.raw) throw new Error(`round did not complete; calib: ${res.calibMessages.slice(-4).join(' | ')}; stages: ${res.stages.slice(-10).join(' ')}`);
  return { raw: res.raw, stages: res.stages, huds: res.huds, cal: res.cal };
}

function run(opts: PerformerOptions = {}, drive: ShikaraDriveOptions = {}) {
  return runWith(createPerformer(opts), drive);
}

function finiteEverywhere(v: unknown): boolean {
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(finiteEverywhere);
  if (v && typeof v === 'object') return Object.values(v).every(finiteEverywhere);
  return true;
}

describe('Shikara on Dal Lake · Level 1 calibration gate', () => {
  it('passes a seated player facing the camera, hands at the chest', () => {
    const g = evaluateGate(seatedFrame(), 720 / 1280, FULL_FRAME);
    expect(g.checks.every(Boolean)).toBe(true);
  });

  it('asks for the hands at the chest when they rest in the lap', () => {
    const g = evaluateGate(seatedFrame({ mu: 0, mv: 1.05, gap: 0.62 }), 720 / 1280, FULL_FRAME);
    expect(g.checks[5]).toBe(false);
    expect(g.message).toMatch(/chest/);
  });

  it('asks the player to sit when the knees hang far below the hips (standing)', () => {
    const standing = seatedFrame();
    // Knees and ankles dropped well below the hips, as when standing.
    standing[25] = { ...standing[25], y: standing[23].y + 0.16 };
    standing[26] = { ...standing[26], y: standing[24].y + 0.16 };
    standing[27] = { ...standing[27], y: standing[23].y + 0.33 };
    standing[28] = { ...standing[28], y: standing[24].y + 0.33 };
    const g = evaluateGate(standing, 720 / 1280, FULL_FRAME);
    expect(g.checks[4]).toBe(false);
  });

  it('asks for room when the chair sits at the edge of the picture', () => {
    const g = evaluateGate(seatedFrame({ hipX: 0.82 }), 720 / 1280, FULL_FRAME);
    expect(g.checks[2]).toBe(false);
  });
});

describe('Shikara on Dal Lake · Level 1 engine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('eighteen calm, steady strokes: every one made, nine each way, a clean run worth 120', () => {
    const { raw, cal } = run();
    expect(cal).not.toBeNull();
    expect(raw.strokesPlanned).toBe(18);
    expect(raw.strokesFiled).toBe(18);
    expect(raw.strokesMade).toBe(18);
    expect(raw.missedStrokes).toBe(0);
    expect(raw.rocks).toBe(0);
    expect(raw.wrongSideFirst).toBe(0);
    expect(raw.strokesLeftMade).toBe(9);
    expect(raw.strokesRightMade).toBe(9);
    expect(raw.steadyStrokes).toBe(18);
    expect(raw.cleanRun).toBe(1);
    expect(raw.baseScore).toBe(120);
    expect(raw.baskets).toBe(raw.basketsPlanned);
    expect(raw.kingfishers).toBe(3);
    expect(raw.stretchesDone).toBe(3);
    expect(raw.tipDeg).toBeLessThan(12);
    expect(raw.reachLeftPct).toBeGreaterThan(42);
    expect(raw.reachRightPct).toBeGreaterThan(42);
    expect(raw.firstStretchMade).toBe(6);
    expect(raw.lastStretchMade).toBe(6);
    expect(raw.support).toBe('seatFeet');
    expect(finiteEverywhere(raw)).toBe(true);
  });

  it('plays intro, then ready, stretch and rest three times, and ends', () => {
    const { stages } = run();
    expect(stages).toEqual([
      'intro:1', 'ready:1', 'stretch:1', 'rest:2', 'ready:2', 'stretch:2', 'rest:3', 'ready:3', 'stretch:3', 'ending:3',
    ]);
  });

  it('a stroke let pass is a missed stroke: the boat rocks, and that stretch earns no kingfisher', () => {
    const { raw } = run({ miss: [3, 10] });
    expect(raw.strokesMade).toBe(16);
    expect(raw.missedStrokes).toBe(2);
    expect(raw.rocks).toBe(2);
    expect(raw.rockLog.map(r => r.cue)).toEqual([3, 10]);
    expect(raw.rockLog.every(r => r.type === 'missed')).toBe(true);
    expect(raw.cleanRun).toBe(0);
    expect(raw.kingfishers).toBe(1);
    expect(raw.baseScore).toBeLessThan(120);
    expect(raw.strokeLog.find(r => r.cue === 3)?.points).toBe(0);
  });

  it('the other side first is noted, and the stroke still counts when it is made in its window', () => {
    const { raw } = run({ wrongFirst: [5] });
    expect(raw.wrongSideFirst).toBe(1);
    expect(raw.strokeLog.find(r => r.cue === 5)?.outcome).toBe('made');
    expect(raw.strokesMade).toBe(18);
    expect(vi.mocked(speak).mock.calls.some(c => /Other side/.test(c[0]))).toBe(true);
  });

  it('a trunk that tips on a stroke is read as tipped, and scores less than a steady one', () => {
    const { raw } = run({ tipFor: { 2: 28, 8: 28 } });
    expect(raw.strokesMade).toBe(18);
    expect(raw.tippedStrokes).toBe(2);
    const two = raw.strokeLog.find(r => r.cue === 2);
    expect(two?.steadiness).toBe('tip');
    expect(two?.tipDeg).toBeGreaterThan(20);
    expect(two?.tipToStroke).toBe(true);
    expect(raw.baseScore).toBeLessThan(120);
    expect(raw.baseScore).toBeGreaterThan(110);
  });

  it('nothing rewards speed: a slow, careful paddler scores the same as a quick one', () => {
    const slow = run({ reactMs: 1100, sweepMs: 850 }).raw;
    expect(slow.strokesMade).toBe(18);
    expect(slow.baseScore).toBe(120);
  });

  it('holds still through a long loss of tracking mid-stretch, and every stroke is still made', () => {
    // The camera loses the player for 2.5 s during the first stretch.
    const { raw } = run({ gap: { from: 22000, to: 24500 } });
    expect(raw.strokesMade).toBe(18);
    expect(raw.missedStrokes).toBe(0);
    expect(raw.heldMs).toBeGreaterThan(1500);
  });

  it('a pause in the middle of a stretch freezes it; after it, the stretch goes on', () => {
    let paused = false;
    let resumed = false;
    const { raw } = run({}, {
      hook: ({ hud, t, engine }) => {
        if (!paused && hud.stage === 'stretch' && hud.cueN === 2 && t > 0) {
          paused = true;
          engine.pause();
        } else if (paused && !resumed && engine.isPaused()) {
          // Stay paused for ~4 s of real time.
          if (t > 0 && (globalThis as unknown as { __pausedAt?: number }).__pausedAt === undefined) {
            (globalThis as unknown as { __pausedAt?: number }).__pausedAt = t;
          }
          const at = (globalThis as unknown as { __pausedAt?: number }).__pausedAt ?? t;
          if (t - at > 4000) {
            resumed = true;
            engine.resume();
          }
        }
      },
    });
    delete (globalThis as unknown as { __pausedAt?: number }).__pausedAt;
    expect(paused && resumed).toBe(true);
    expect(raw.pauseCount).toBe(1);
    expect(raw.strokesMade).toBe(18);
  });

  it('stays exact through camera jitter: no stroke missed, none to the wrong side', () => {
    for (const seed of [3, 17]) {
      const { raw } = runWith(jittery(createPerformer(), 0.004, seed));
      expect(raw.strokesMade).toBe(18);
      expect(raw.wrongSideFirst).toBe(0);
      expect(raw.tipDeg).toBeLessThan(12);
    }
  });

  it('works at 15 frames a second', () => {
    const { raw } = run({}, { frameMs: 66 });
    expect(raw.strokesMade).toBe(18);
  });

  it('a player who never paddles misses every stroke, banks nothing, and the run still ends', () => {
    const { raw } = run({ miss: Array.from({ length: 18 }, (_, i) => i + 1) });
    expect(raw.strokesMade).toBe(0);
    expect(raw.missedStrokes).toBe(18);
    expect(raw.baseScore).toBe(0);
    expect(raw.tipDeg).toBeUndefined();
  });

  it('scores through the Ten Worlds spine', () => {
    const { raw } = run();
    const s = computeShikaraDalLakeL1Score(raw, 45);
    expect(s.baseScore).toBe(120);
    expect(s.displayScore).toBeGreaterThan(90);
  });
});

describe('Shikara on Dal Lake · Level 1 report', () => {
  it('reads the rows and the takeaway of a real run', () => {
    const { raw } = run({ miss: [7] });
    const r = raw as unknown as Record<string, unknown>;
    const rows = shikaraMeasuredRows(1, r);
    expect(rows.find(x => x.label === 'Support')?.value).toBe('Chair, both feet flat on the floor');
    expect(rows.find(x => x.label === 'Strokes made')?.value).toBe('17 of 18');
    expect(rows.find(x => x.label === 'Rocks · missed strokes')?.value).toBe('1');
    const t = shikaraTakeaway(1, r);
    expect(t.kind).toBe('reading');
    expect(t.headline).toBe('17 of 18 strokes');
  });

  it('says "not measured" for readings a run did not produce, never a made-up 0', () => {
    const rows = shikaraMeasuredRows(1, { strokesPlanned: 18, strokesMade: 0 });
    expect(rows.find(x => x.label === 'Trunk tip during strokes')?.value).toBe(NOT_MEASURED);
    expect(rows.find(x => x.label === 'Reach of the stroke · left, then right')?.value).toBe(NOT_MEASURED);
  });
});
