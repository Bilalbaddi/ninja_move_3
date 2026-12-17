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
import { setWind, sfxSplash, speak } from './audio';
import type { RawGameData } from './types';
import { computeShikaraDalLakeL2Score } from './scoring';
import { driveShikara, type ShikaraDriveOptions } from '@/lib/shikara/shikara-test-driver';
import { createPerformer, type Performer, type PerformerOptions } from '@/lib/shikara/shikara-test-body';
import { NOT_MEASURED, shikaraMeasuredRows, shikaraTakeaway } from '@/lib/shikara/shikara-report';
import { FEET, FeetReader } from '@/lib/shikara/shikara-feet';
import { seatedFrame } from '@/lib/shikara/shikara-test-body';
import { seededRandom } from '@/lib/testing/noise';

/** Feet held about a hand's width up (the source), in trunk heights. */
const LIFT = 0.2;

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
  return runWith(createPerformer({ feetLift: LIFT, ...opts }), drive);
}

function finiteEverywhere(v: unknown): boolean {
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(finiteEverywhere);
  if (v && typeof v === 'object') return Object.values(v).every(finiteEverywhere);
  return true;
}

describe('Shikara on Dal Lake · Level 2 feet reader', () => {
  const TRv = 0.17;
  const floor = seatedFrame()[27].y;
  const at = (lift: number, liftR = lift) => seatedFrame({ feetLiftL: lift, feetLiftR: liftR });

  it('reads both feet lifted a hand’s width as up, and flat feet as touching', () => {
    const f = new FeetReader(floor, floor, TRv);
    f.step(at(LIFT), 0);
    expect(f.up).toBe(true);
    expect(f.touching).toBe(false);
    expect(f.liftL).toBeCloseTo(LIFT, 3);
    f.step(at(0), 33);
    expect(f.touching).toBe(true);
  });

  it('counts one touchdown once it has held, and not again until the feet come back up', () => {
    const f = new FeetReader(floor, floor, TRv);
    const downs: string[] = [];
    let t = 0;
    const feed = (lift: number, ms: number, liftR = lift) => {
      for (const end = t + ms; t < end; t += 33) for (const e of f.step(at(lift, liftR), t)) if (e.kind === 'down') downs.push(e.foot);
    };
    feed(LIFT, 500);
    feed(0, 200);
    expect(downs).toEqual([]); // a brush shorter than the confirm time is not a touchdown
    feed(LIFT, 300);
    feed(0, 1500, LIFT);
    expect(downs).toEqual(['left']);
    feed(0.06, 600); // hovering low: never re-armed, never counted again
    feed(0, 800);
    expect(downs).toEqual(['left']);
    feed(LIFT, 400);
    feed(0, 600);
    expect(downs).toEqual(['left', 'both']);
  });

  it('never reads an ankle it cannot see as down', () => {
    const f = new FeetReader(floor, floor, TRv);
    const unseen = seatedFrame({ visibility: { 27: 0.1, 28: 0.1 } });
    const events = Array.from({ length: 40 }, (_, i) => f.step(unseen, i * 33)).flat();
    expect(events).toEqual([]);
    expect(f.liftL).toBeNull();
    expect(f.up).toBe(false);
  });

  it('a hand’s width sits well above the bar for “up”, which sits above the bar for “down”', () => {
    expect(FEET.TARGET_TRV).toBeGreaterThan(FEET.UP_TRV);
    expect(FEET.UP_TRV).toBeGreaterThan(FEET.REARM_TRV);
    expect(FEET.REARM_TRV).toBeGreaterThan(FEET.DOWN_TRV);
  });
});

describe('Shikara on Dal Lake · Level 2 engine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('eighteen steady strokes with both feet held up: a clean run worth 120, feet up the whole way', () => {
    const { raw, cal } = run();
    expect(cal).not.toBeNull();
    expect(raw.gameId).toBe('shikara-dal-lake-l2');
    expect(raw.level).toBe(2);
    expect(raw.support).toBe('seat');
    expect(raw.strokesPlanned).toBe(18);
    expect(raw.strokesMade).toBe(18);
    expect(raw.strokesLeftMade).toBe(9);
    expect(raw.strokesRightMade).toBe(9);
    expect(raw.missedStrokes).toBe(0);
    expect(raw.footDowns).toBe(0);
    expect(raw.rocks).toBe(0);
    expect(raw.strokesFeetUp).toBe(18);
    expect(raw.feetUpPct).toBe(100);
    expect(raw.firstStretchFeetUpPct).toBe(100);
    expect(raw.lastStretchFeetUpPct).toBe(100);
    expect(raw.feetLiftPct).toBeGreaterThanOrEqual(18);
    expect(raw.feetLiftPct).toBeLessThanOrEqual(22);
    expect(raw.cleanRun).toBe(1);
    expect(raw.baseScore).toBe(120);
    expect(raw.kingfishers).toBe(3);
    expect(raw.baskets).toBe(raw.basketsPlanned);
    expect(raw.strokeLog.every(r => r.feetUp === true)).toBe(true);
    expect(raw.stretchLog.every(s => s.footDowns === 0 && s.feetUpPct === 100)).toBe(true);
    expect(finiteEverywhere(raw)).toBe(true);
  });

  it('turns the wind on for its round and off at the end', () => {
    run();
    expect(vi.mocked(setWind).mock.calls[0]).toEqual([true]);
    expect(vi.mocked(setWind).mock.calls.at(-1)).toEqual([false]);
  });

  it('plays intro, then ready, stretch and rest three times, and ends', () => {
    const { stages } = run();
    expect(stages).toEqual([
      'intro:1', 'ready:1', 'stretch:1', 'rest:2', 'ready:2', 'stretch:2', 'rest:3', 'ready:3', 'stretch:3', 'ending:3',
    ]);
  });

  it('a foot put down mid-stretch is a rock: logged with the foot and the stroke, the stroke loses its feet points, no kingfisher there', () => {
    const { raw } = run({ footDownAt: [4], footDownFoot: 'left' });
    expect(raw.strokesMade).toBe(18);
    expect(raw.footDowns).toBe(1);
    expect(raw.rocks).toBe(1);
    expect(raw.footDownLeftFoot).toBe(1);
    expect(raw.footDownRightFoot).toBe(0);
    const rock = raw.rockLog[0];
    expect(rock.type).toBe('footDown');
    expect(rock.foot).toBe('left');
    expect(rock.cue).toBe(4);
    expect(rock.stretch).toBe(1);
    expect(raw.strokeLog.find(r => r.cue === 4)?.feetUp).toBe(false);
    expect(raw.strokesFeetUp).toBe(17);
    expect(raw.kingfishers).toBe(2);
    expect(raw.stretchLog[0].footDowns).toBe(1);
    expect(raw.stretchLog[0].feetUpPct).toBeLessThan(100);
    expect(raw.cleanRun).toBe(0);
    expect(raw.baseScore).toBeLessThan(120);
    expect(raw.baseScore).toBeGreaterThan(110);
    expect(vi.mocked(sfxSplash)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(speak).mock.calls.some(c => /Feet up/.test(c[0]))).toBe(true);
  });

  it('both feet down on a right stroke reads as both feet, paddling right', () => {
    const { raw } = run({ footDownAt: [8], footDownFoot: 'both' });
    expect(raw.footDowns).toBe(1);
    expect(raw.footDownBothFeet).toBe(1);
    const rock = raw.rockLog.find(r => r.type === 'footDown');
    expect(rock?.cue).toBe(8);
    expect(raw.footDownPaddlingRight).toBe(1);
    expect(raw.footDownPaddlingLeft).toBe(0);
  });

  it('a stroke and a foot both lost are two rocks of two types', () => {
    const { raw } = run({ miss: [3], footDownAt: [11], footDownFoot: 'right' });
    expect(raw.rocks).toBe(2);
    expect(raw.rockLog.map(r => r.type).sort()).toEqual(['footDown', 'missed']);
    expect(raw.missedStrokes).toBe(1);
    expect(raw.footDowns).toBe(1);
  });

  it('a player who cannot lift the feet: each stretch starts after a wait, one rock each, and the run still ends', () => {
    const { raw } = run({ feetLift: 0 });
    expect(raw.strokesMade).toBe(18);
    expect(raw.footDowns).toBe(3);
    expect(raw.rockLog.filter(r => r.type === 'footDown').map(r => r.stretch)).toEqual([1, 2, 3]);
    expect(raw.feetUpPct).toBeLessThan(10);
    expect(raw.strokesFeetUp).toBe(0);
    expect(raw.kingfishers).toBe(0);
    expect(raw.cleanRun).toBe(0);
    // Steady strokes still bank their stroke and trunk points: 6 of 8 each.
    expect(raw.baseScore).toBe(90);
    expect(vi.mocked(speak).mock.calls.some(c => /Lift both feet a hand/.test(c[0]))).toBe(true);
  });

  it('feet that come up late in the ready stage are waited for: no rock, every stroke made', () => {
    const { raw } = run({ liftAfterMs: 6000 });
    expect(raw.footDowns).toBe(0);
    expect(raw.strokesMade).toBe(18);
    expect(raw.cleanRun).toBe(1);
  });

  it('rests with the feet down are free: only a stretch counts the feet', () => {
    const { raw, huds } = run();
    expect(huds.some(h => h.stage === 'rest' && h.feetState === 'down')).toBe(true);
    expect(raw.footDowns).toBe(0);
  });

  it('stays exact through camera jitter: no foot read as down while held up, no stroke missed', () => {
    for (const seed of [5, 23]) {
      const { raw } = runWith(jittery(createPerformer({ feetLift: LIFT }), 0.004, seed));
      expect(raw.strokesMade).toBe(18);
      expect(raw.footDowns).toBe(0);
    }
  });

  it('feet hovering low but off the floor are not a rock', () => {
    const { raw } = runWith(jittery(createPerformer({ feetLift: 0.13 }), 0.003, 9));
    expect(raw.footDowns).toBe(0);
    expect(raw.feetUpPct).toBe(100);
  });

  it('works at 15 frames a second', () => {
    const { raw } = run({ footDownAt: [6] }, { frameMs: 66 });
    expect(raw.strokesMade).toBe(18);
    expect(raw.footDowns).toBe(1);
  });

  it('holds still through a long loss of tracking mid-stretch, and counts no foot for it', () => {
    const { raw } = run({ gap: { from: 24000, to: 26500 } });
    expect(raw.strokesMade).toBe(18);
    expect(raw.footDowns).toBe(0);
    expect(raw.heldMs).toBeGreaterThan(1500);
  });

  it('scores through the Ten Worlds spine', () => {
    const { raw } = run();
    const s = computeShikaraDalLakeL2Score(raw, 60);
    expect(s.baseScore).toBe(120);
    expect(s.displayScore).toBeGreaterThan(90);
  });
});

describe('Shikara on Dal Lake · Level 2 report', () => {
  it('reads the position held and the feet put down', () => {
    const { raw } = run({ footDownAt: [4], footDownFoot: 'left' });
    const r = raw as unknown as Record<string, unknown>;
    const rows = shikaraMeasuredRows(2, r);
    expect(rows.find(x => x.label === 'Support')?.value).toBe('Chair only, feet lifted');
    expect(rows.find(x => x.label === 'Feet held off the floor')?.value).toMatch(/^\d+% of each stretch$/);
    expect(rows.find(x => x.label === 'Rocks · foot put down')?.value).toBe('1');
    expect(rows.find(x => x.label === 'Foot put down · left foot, right foot, both')?.value).toBe('1, 0, 0');
    expect(rows.find(x => x.label === 'Strokes made with both feet up')?.value).toBe('17 of 18');
    expect(rows.find(x => x.label === 'Rocks · all')?.value).toBe('1');
    const t = shikaraTakeaway(2, r);
    expect(t.headline).toBe('18 of 18 strokes');
    expect(t.tip).toMatch(/feet off the floor/);
  });

  it('says "not measured" for feet readings a run did not produce', () => {
    const rows = shikaraMeasuredRows(2, { strokesPlanned: 18, strokesMade: 0 });
    expect(rows.find(x => x.label === 'Feet held off the floor')?.value).toBe(NOT_MEASURED);
    expect(rows.find(x => x.label === 'Height the feet were held')?.value).toBe(NOT_MEASURED);
  });

  it('Level 1 rows carry none of the feet rows', () => {
    const rows = shikaraMeasuredRows(1, { strokesPlanned: 18, strokesMade: 18 });
    expect(rows.some(x => /[Ff]oot|[Ff]eet/.test(x.label))).toBe(false);
  });
});
