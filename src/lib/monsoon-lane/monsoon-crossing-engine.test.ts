import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/monsoon-lane/monsoon-audio', () => ({
  speak: vi.fn(() => true),
  cancelAllSpeech: vi.fn(),
  sfxAppear: vi.fn(),
  sfxLift: vi.fn(),
  sfxClear: vi.fn(),
  sfxLand: vi.fn(),
  sfxDry: vi.fn(),
  sfxLate: vi.fn(),
  sfxSplash: vi.fn(),
  sfxLamp: vi.fn(),
  sfxFinale: vi.fn(),
  playCalibrationBeep: vi.fn(),
  playCountdownTick: vi.fn(),
  playCountdownGo: vi.fn(),
  startLane: vi.fn(),
  stopLane: vi.fn(),
  setRainLevel: vi.fn(),
}));

import { createCrossingEngine, type MonsoonCrossingRaw as RawGameData } from './monsoon-crossing-engine';
import { speak } from './monsoon-audio';
import { LEVEL1_SCRIPT } from './monsoon-round';
import { computeTenWorldsScore } from '@/lib/scoring/ten-worlds-spine';
import { driveMonsoon, type MonsoonDriveOptions } from '@/lib/monsoon-lane/monsoon-test-driver';
import { createPerformer, type PerformerOptions } from '@/lib/monsoon-lane/monsoon-test-body';
import { monsoonMeasuredRows, monsoonTakeaway, NOT_MEASURED } from '@/lib/monsoon-lane/monsoon-report';
import type { Performer } from '@/lib/monsoon-lane/monsoon-test-body';
import { seededRandom } from '@/lib/testing/noise';

/** The performer seen through a real camera: every landmark jitters (Gaussian, `sigma` of frame height). */
function jittery(p: Performer, sigma: number, seed: number): Performer {
  const r = seededRandom(seed);
  const g = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
  return { frame(i) { const f = p.frame(i); return f && f.map(l => ({ ...l, x: l.x + g() * sigma * (1280 / 720), y: l.y + g() * sigma })); } };
}

function run(opts: PerformerOptions = {}, drive: MonsoonDriveOptions = {}) {
  const res = driveMonsoon<RawGameData>(cb => createCrossingEngine(cb, { script: LEVEL1_SCRIPT }), createPerformer(opts), drive);
  if (!res.raw) throw new Error(`round did not complete; calib: ${res.calibMessages.slice(-4).join(' | ')}; stages: ${res.stages.slice(-10).join(' ')}`);
  return { raw: res.raw, stages: res.stages, huds: res.huds, cal: res.cal };
}

function finiteEverywhere(v: unknown): boolean {
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(finiteEverywhere);
  if (v && typeof v === 'object') return Object.values(v).every(finiteEverywhere);
  return true;
}

// The crossing engine run with the ankle-high bar it was built for (Level 1's
// before Level 1 became a march on the spot): the shared rules every crossing
// level plays by.
describe('Monsoon Lane crossing engine · ankle-high bar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('twelve calm, high, steady crossings: all dry, six each way, a clean run worth 120', () => {
    const { raw, cal } = run();
    expect(cal).not.toBeNull();
    expect(raw.crossingsFiled).toBe(12);
    expect(raw.crossed).toBe(12);
    expect(raw.dryCrossings).toBe(12);
    expect(raw.splashes).toBe(0);
    expect(raw.steadyLandings).toBe(12);
    expect(raw.cleanRun).toBe(1);
    expect(raw.baseScore).toBe(120);
    expect(raw.dryMeter).toBe(100);
    expect(raw.crossingLog.filter(r => r.dir === 'left')).toHaveLength(6);
    expect(raw.crossingLog.filter(r => r.dir === 'right')).toHaveLength(6);
    expect(raw.leadClearPct).toBeGreaterThan(0);
    expect(raw.trailClearPct).toBeGreaterThan(0);
    expect(raw.oneLegLeftSec).toBeGreaterThan(0.2);
    expect(raw.oneLegRightSec).toBeGreaterThan(0.2);
    expect(raw.settleSec).toBeLessThan(1.5);
    expect(raw.firstSettleSec).toBeDefined();
    expect(raw.trunkLeanDeg).toBeLessThan(5);
    expect(raw.barPct).toBe(10);
    expect(finiteEverywhere(raw)).toBe(true);
  });

  it('crossings alternate sides, and the near foot leads', () => {
    const { raw } = run();
    for (let i = 1; i < raw.crossingLog.length; i++) {
      expect(raw.crossingLog[i].dir).not.toBe(raw.crossingLog[i - 1].dir);
    }
    for (const r of raw.crossingLog) expect(r.leadFoot).toBe(r.dir);
  });

  it('plays the first crossing as move, ready, cross, settle, verdict, and ends at home', () => {
    const { stages } = run();
    const first = stages.filter(s => s.endsWith(':1')).map(s => s.split(':')[0]);
    expect(first).toEqual(['intro', 'move', 'ready', 'cross', 'settle', 'verdict']);
    // After the first, the player is already on the right dry step: no move.
    const second = stages.filter(s => s.endsWith(':2')).map(s => s.split(':')[0]);
    expect(second).toEqual(['ready', 'cross', 'settle', 'verdict']);
    expect(stages[stages.length - 1]).toBe('ending:12');
  });

  it('a leading foot that slides under the bar clips it: a splash, and that foot earns nothing', () => {
    const { raw } = run({ clipLead: [2] });
    expect(raw.clipLead).toBe(1);
    expect(raw.clipTrail).toBe(0);
    expect(raw.splashes).toBe(1);
    expect(raw.dryCrossings).toBe(11);
    const r = raw.crossingLog[1];
    expect(r.leadClipped).toBe(true);
    expect(r.dry).toBe(false);
    expect(r.points).toBe(0 + 3 + 4);
    expect(r.leadClearPct).toBeLessThan(0);
    expect(raw.cleanRun).toBe(0);
    expect(raw.dryMeter).toBe(92);
    expect(speak).toHaveBeenCalledWith(expect.stringMatching(/^Splash! Lift your (left|right) foot higher/), 'high');
  });

  it('a following foot that clips the bar is its own splash type', () => {
    const { raw } = run({ clipTrail: [3] });
    expect(raw.clipTrail).toBe(1);
    expect(raw.clipLead).toBe(0);
    expect(raw.crossingLog[2].trailClipped).toBe(true);
    expect(raw.crossingLog[2].points).toBe(3 + 0 + 4);
  });

  it('a foot put down in the puddle is a splash', () => {
    const { raw } = run({ puddleStep: [4] });
    expect(raw.puddleSteps).toBe(1);
    expect(raw.crossingLog[3].inPuddle).toBe(true);
    expect(raw.crossingLog[3].dry).toBe(false);
    expect(raw.crossed).toBe(12);
  });

  it('an extra step after landing is a stumble: a splash, and no stillness points', () => {
    const { raw } = run({ stumble: [5] });
    expect(raw.stumbles).toBe(1);
    expect(raw.crossingLog[4].settle).toBe('stumble');
    expect(raw.crossingLog[4].points).toBe(3 + 3 + 0);
  });

  it('a sway that never settles is not steady, but is no splash', () => {
    const { raw } = run({ wobble: [6] });
    expect(raw.notSteady).toBe(1);
    expect(raw.splashes).toBe(0);
    expect(raw.crossingLog[5].settle).toBe('notSteady');
    expect(raw.crossingLog[5].dry).toBe(true);
    expect(raw.crossingLog[5].points).toBe(3 + 3 + 1);
  });

  it('settling late is measured and named', () => {
    const { raw } = run({ lateSettleMs: { 7: 2600 } });
    expect(raw.settledLate).toBe(1);
    expect(raw.crossingLog[6].settle).toBe('late');
    expect(raw.crossingLog[6].settleSec).toBeGreaterThan(1.5);
  });

  it('a crossing that never comes is filed as not crossed, and the round still finishes six each way', () => {
    const { raw } = run({ noCross: [2] });
    expect(raw.notCrossed).toBe(1);
    expect(raw.crossingsFiled).toBe(12);
    expect(raw.crossed).toBe(11);
    expect(raw.crossingLog.filter(r => r.dir === 'left')).toHaveLength(6);
    expect(raw.crossingLog.filter(r => r.dir === 'right')).toHaveLength(6);
    expect(raw.crossingLog[1].points).toBe(0);
  });

  it('the camera losing the player mid-swing throws that crossing away and offers it again', () => {
    const { raw } = run({ gapInSwing: { 3: 1500 } });
    expect(raw.voidCrossings).toBe(1);
    expect(raw.crossed).toBe(12);
    expect(raw.crossingsFiled).toBe(12);
    expect(raw.cleanRun).toBe(0);
  });

  it('a lean of the trunk while stepping is measured as borrowed movement', () => {
    const { raw } = run({ leanDeg: 14 });
    expect(raw.trunkLeanDeg).toBeGreaterThan(8);
    expect(raw.trunkLeanLeftDeg).toBeGreaterThan(8);
    expect(raw.trunkLeanRightDeg).toBeGreaterThan(8);
  });

  it('a crossover (the far foot first) still counts, and names the foot that led', () => {
    const { raw } = run({ wrongFoot: [1] });
    const r = raw.crossingLog[0];
    expect(r.outcome).toBe('crossed');
    expect(r.leadFoot).not.toBe(r.dir);
  });

  it('a pause in the middle of a crossing offers that crossing again on resume', () => {
    let paused = false;
    let resumed = false;
    let pausedAt = 0;
    const { raw } = run({}, {
      hook: ({ hud, t, engine }) => {
        if (!paused && hud.stage === 'cross' && hud.crossing === 3) {
          paused = true;
          pausedAt = t;
          engine.pause();
        } else if (paused && !resumed && t - pausedAt > 5000) {
          resumed = true;
          engine.resume();
        }
      },
    });
    expect(paused && resumed).toBe(true);
    expect(raw.crossingsFiled).toBe(12);
    expect(raw.pauseCount).toBe(1);
  });

  it('scores through the shared spine, and the report reads every row', () => {
    const { raw } = run({ clipLead: [2], stumble: [5] });
    const s = computeTenWorldsScore({ baseScore: raw.baseScore, bonusScore: raw.bonusScore, age: 40 });
    expect(s.displayScore).toBeGreaterThan(0);
    const rows = monsoonMeasuredRows(1, raw as unknown as Record<string, unknown>);
    expect(rows.find(r => r.label === 'Dry crossings')?.value).toBe('10 of 12');
    expect(rows.find(r => r.label === 'Clipped bars · leading foot')?.value).toBe('1');
    expect(rows.find(r => r.label === 'Stumbled on landing')?.value).toBe('1');
    expect(rows.find(r => r.label === 'Bar height')?.value).toBe('Ankle-high');
    const take = monsoonTakeaway(1, raw as unknown as Record<string, unknown>);
    expect(take.headline).toBe('10 of 12 dry crossings');
    expect(take.tip).toBeTruthy();
  });

  it('camera jitter at a slow 15 frames a second gives no false splash and no false stumble', () => {
    for (const seed of [1, 2, 3]) {
      const res = driveMonsoon<RawGameData>(cb => createCrossingEngine(cb, { script: LEVEL1_SCRIPT }), jittery(createPerformer(), 0.004, seed), { frameMs: 66 });
      expect(res.raw?.crossed).toBe(12);
      expect(res.raw?.splashes).toBe(0);
      expect(res.raw?.cleanRun).toBe(1);
    }
  });

  it('a run with nothing measured reads "Not measured this run", never 0', () => {
    const rows = monsoonMeasuredRows(1, { crossingsPlanned: 12, dryCrossings: 0, crossed: 0 });
    expect(rows.find(r => r.label === 'Settling time after landing')?.value).toBe(NOT_MEASURED);
    expect(rows.find(r => r.label === 'Foot clearance · leading foot')?.value).toBe(NOT_MEASURED);
  });
});
