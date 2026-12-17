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
  sfxStand: vi.fn(),
  sfxThighs: vi.fn(),
  setWind: vi.fn(),
  setMarket: vi.fn(),
  playCalibrationBeep: vi.fn(),
  playCountdownTick: vi.fn(),
  playCountdownGo: vi.fn(),
  startLake: vi.fn(),
  stopLake: vi.fn(),
}));

import { createActivityEngine } from './activity';
import { setMarket, sfxStand, sfxThighs, speak } from './audio';
import type { RawGameData } from './types';
import { computeShikaraDalLakeL3Score } from './scoring';
import { CALIBRATION_POSTURE } from './calibration';
import { driveShikara, type ShikaraDriveOptions } from '@/lib/shikara/shikara-test-driver';
import { createPerformer, seatedFrame, standingPose, type Performer, type PerformerOptions } from '@/lib/shikara/shikara-test-body';
import { NOT_MEASURED, shikaraMeasuredRows, shikaraTakeaway } from '@/lib/shikara/shikara-report';
import { HANDS, HandsRestReader, SIT, SitReader } from '@/lib/shikara/shikara-sit';
import { evaluateGate, MSG_STAND } from '@/lib/shikara/shikara-calibration';
import { FULL_FRAME, handsReading } from '@/lib/shikara/shikara-geometry';
import { seededRandom } from '@/lib/testing/noise';

/** A held sit about half way to knee height on screen, comfortably past the bar for "low". */
const DEPTH = 0.55;
const TRv = 0.17;
const STAND_HIP = 0.48;

/** The performer seen through a real camera: every landmark jitters (Gaussian, `sigma` of frame height). */
function jittery(p: Performer, sigma: number, seed: number): Performer {
  const r = seededRandom(seed);
  const g = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
  return { frame(i) { const f = p.frame(i); return f && f.map(l => ({ ...l, x: l.x + g() * sigma * (1280 / 720), y: l.y + g() * sigma })); } };
}

function runWith(performer: Performer, drive: ShikaraDriveOptions = {}) {
  const res = driveShikara<RawGameData>(cb => createActivityEngine(cb), performer, { posture: CALIBRATION_POSTURE, ...drive });
  if (!res.raw) throw new Error(`round did not complete; calib: ${res.calibMessages.slice(-4).join(' | ')}; stages: ${res.stages.slice(-10).join(' ')}`);
  return { raw: res.raw, stages: res.stages, huds: res.huds, cal: res.cal };
}

type SitOpts = NonNullable<PerformerOptions['sit']>;

function run(opts: Omit<PerformerOptions, 'sit'> & { sit?: Partial<SitOpts> } = {}, drive: ShikaraDriveOptions = {}) {
  const { sit, ...rest } = opts;
  return runWith(createPerformer({ ...rest, sit: { depth: DEPTH, standHipY: STAND_HIP, ...sit } }), drive);
}

function finiteEverywhere(v: unknown): boolean {
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(finiteEverywhere);
  if (v && typeof v === 'object') return Object.values(v).every(finiteEverywhere);
  return true;
}

/** The standing body (or sunk to `depth`) as the camera sees it. */
const body = (depth: number, extra: Parameters<typeof seatedFrame>[0] = {}) => seatedFrame({ ...standingPose(depth, STAND_HIP, TRv), ...extra });
const THIGH = 0.9 * TRv;

describe('Shikara on Dal Lake · Level 3 sit reader', () => {
  it('reads standing tall as drop 0 and the sit as its depth', () => {
    const s = new SitReader(THIGH, TRv);
    s.step(body(0), 0);
    expect(s.drop).toBeCloseTo(0, 3);
    expect(s.state).toBe('up');
    s.step(body(DEPTH), 33);
    expect(s.drop).toBeCloseTo(DEPTH, 3);
    expect(s.low).toBe(true);
    expect(s.state).toBe('low');
    s.step(body(0.2), 66);
    expect(s.state).toBe('high');
  });

  it('counts one stand-up once it has held, and not again until the player sinks', () => {
    const s = new SitReader(THIGH, TRv);
    const ups: number[] = [];
    let t = 0;
    const feed = (d: number, ms: number) => {
      for (const end = t + ms; t < end; t += 33) for (const e of s.step(body(d), t)) if (e.kind === 'up') ups.push(t);
    };
    feed(DEPTH, 500);
    feed(0, 300);
    expect(ups).toHaveLength(0); // a bob shorter than the confirm time is not a stand-up
    feed(DEPTH, 400);
    feed(0, 1500);
    expect(ups).toHaveLength(1);
    feed(0.18, 800); // half way down, never sunk past the re-arm line: never counted again
    feed(0, 800);
    expect(ups).toHaveLength(1);
    feed(DEPTH, 400);
    feed(0.05, 700);
    expect(ups).toHaveLength(2);
  });

  it('never reads knees it cannot see as standing', () => {
    const s = new SitReader(THIGH, TRv);
    const unseen = body(0, { visibility: { 25: 0.1, 26: 0.1 } });
    const events = Array.from({ length: 40 }, (_, i) => s.step(unseen, i * 33)).flat();
    expect(events).toEqual([]);
    expect(s.drop).toBeNull();
    expect(s.state).toBe('unseen');
  });

  it('the bars sit in order: standing, re-arm, low, and the gauge target past them all', () => {
    expect(SIT.UP_DROP).toBeLessThan(SIT.REARM_DROP);
    expect(SIT.REARM_DROP).toBeLessThan(SIT.LOW_DROP);
    expect(SIT.LOW_DROP).toBeLessThan(SIT.TARGET_DROP);
  });

  it('reads hands on the thighs, and never a stroke or the paddle at the chest', () => {
    const frame = { SW: 0.1, TRv, leftDir: 1 as const };
    const aspect = 720 / 1280;
    const read = (p: Parameters<typeof seatedFrame>[0]) => handsReading(body(DEPTH, p), frame, aspect);
    expect(HandsRestReader.isResting(read({ mu: 0, mv: 1.02, gap: 0.92 }))).toBe(true);
    expect(HandsRestReader.isResting(read({ mu: 0, mv: 0.36, gap: 0.16 }))).toBe(false); // the paddle at the chest
    expect(HandsRestReader.isResting(read({ mu: 0.78, mv: 0.95, gap: 0.2 }))).toBe(false); // a stroke to the left
    expect(HandsRestReader.isResting(read({ mu: -0.78, mv: 0.95, gap: 0.2 }))).toBe(false); // a stroke to the right
    const h = new HandsRestReader();
    const rests: number[] = [];
    for (let t = 0; t < HANDS.CONFIRM_MS + 400; t += 33) for (const e of h.step(read({ mu: 0, mv: 1.02, gap: 0.92 }), t, true)) if (e.kind === 'rest') rests.push(t);
    expect(rests).toHaveLength(1);
  });
});

describe('Shikara on Dal Lake · Level 3 camera check', () => {
  const aspect = 720 / 1280;

  it('is taken standing tall: standing passes, and sitting on a chair is asked to stand', () => {
    const standing = evaluateGate(body(0), aspect, FULL_FRAME, 'standing');
    expect(standing.checks.every(Boolean)).toBe(true);
    const seated = evaluateGate(seatedFrame(), aspect, FULL_FRAME, 'standing');
    expect(seated.checks[4]).toBe(false);
    expect(seated.message).toBe(MSG_STAND);
  });

  it('a crouch is not standing tall, so the thigh is always measured standing', () => {
    const crouched = evaluateGate(body(0.5), aspect, FULL_FRAME, 'standing');
    expect(crouched.checks[4]).toBe(false);
  });
});

describe('Shikara on Dal Lake · Level 3 engine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('eighteen steady strokes in a held sit: a clean run worth 120, the hips low the whole way', () => {
    const { raw, cal } = run();
    expect(cal).not.toBeNull();
    // The thigh the sit is read against comes from the standing check.
    expect(((cal?.kneeY ?? 0) - (cal?.hipY ?? 0)) / (cal?.TRv ?? 1)).toBeCloseTo(0.9, 2);
    expect(raw.gameId).toBe('shikara-dal-lake-l3');
    expect(raw.level).toBe(3);
    expect(raw.support).toBe('none');
    expect(raw.strokesPlanned).toBe(18);
    expect(raw.strokesMade).toBe(18);
    expect(raw.strokesLeftMade).toBe(9);
    expect(raw.strokesRightMade).toBe(9);
    expect(raw.missedStrokes).toBe(0);
    expect(raw.standUps).toBe(0);
    expect(raw.handsOnThighs).toBe(0);
    expect(raw.rocks).toBe(0);
    expect(raw.strokesSitHeld).toBe(18);
    expect(raw.sitPct).toBe(100);
    expect(raw.firstStretchSitPct).toBe(100);
    expect(raw.lastStretchSitPct).toBe(100);
    expect(raw.sitDepthPct).toBeGreaterThanOrEqual(52);
    expect(raw.sitDepthPct).toBeLessThanOrEqual(58);
    expect(raw.cleanRun).toBe(1);
    expect(raw.baseScore).toBe(120);
    expect(raw.kingfishers).toBe(3);
    expect(raw.baskets).toBe(raw.basketsPlanned);
    expect(raw.strokeLog.every(r => r.sitHeld === true && r.feetUp === undefined)).toBe(true);
    expect(raw.stretchLog.every(s => s.standUps === 0 && s.handsRests === 0 && s.sitPct === 100)).toBe(true);
    // Level 2's feet are not read at Level 3.
    expect(raw.footDowns).toBeUndefined();
    expect(finiteEverywhere(raw)).toBe(true);
  });

  it('turns the market on for its round and off at the end', () => {
    run();
    expect(vi.mocked(setMarket).mock.calls[0]).toEqual([true]);
    expect(vi.mocked(setMarket).mock.calls.at(-1)).toEqual([false]);
  });

  it('plays intro, then ready, stretch and rest three times, and ends', () => {
    const { stages } = run();
    expect(stages).toEqual([
      'intro:1', 'ready:1', 'stretch:1', 'rest:2', 'ready:2', 'stretch:2', 'rest:3', 'ready:3', 'stretch:3', 'ending:3',
    ]);
  });

  it('standing up mid-stretch is a rock, counted once and gently: the stroke loses its sit points, no kingfisher there', () => {
    const { raw } = run({ sit: { standAt: [4], standMs: 1600 } });
    expect(raw.strokesMade).toBe(18);
    expect(raw.standUps).toBe(1);
    expect(raw.rocks).toBe(1);
    const rock = raw.rockLog[0];
    expect(rock.type).toBe('stoodUp');
    expect(rock.cue).toBe(4);
    expect(rock.stretch).toBe(1);
    expect(rock.side).toBe('right');
    expect(raw.standUpPaddlingRight).toBe(1);
    expect(raw.strokeLog.find(r => r.cue === 4)?.sitHeld).toBe(false);
    expect(raw.strokesSitHeld).toBe(17);
    expect(raw.kingfishers).toBe(2);
    expect(raw.stretchLog[0].standUps).toBe(1);
    expect(raw.stretchLog[0].sitPct).toBeLessThan(100);
    expect(raw.cleanRun).toBe(0);
    expect(raw.baseScore).toBeLessThan(120);
    expect(raw.baseScore).toBeGreaterThan(110);
    expect(vi.mocked(sfxStand)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(speak).mock.calls.some(c => /stood up\. That is fine/.test(c[0]))).toBe(true);
  });

  it('hands rested on the thighs are a rock of their own, and the stroke is still made', () => {
    const { raw } = run({ sit: { thighsAt: [9], thighsMs: 1300 } });
    expect(raw.strokesMade).toBe(18);
    expect(raw.handsOnThighs).toBe(1);
    expect(raw.standUps).toBe(0);
    expect(raw.rocks).toBe(1);
    const rock = raw.rockLog[0];
    expect(rock.type).toBe('handsOnThighs');
    expect(rock.cue).toBe(9);
    expect(raw.strokeLog.find(r => r.cue === 9)?.sitHeld).toBe(false);
    expect(vi.mocked(sfxThighs)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(speak).mock.calls.some(c => /Hands off your thighs/.test(c[0]))).toBe(true);
  });

  it('a stroke missed, a stand-up and a hands rest are three rocks of three types', () => {
    const { raw } = run({ miss: [3], sit: { standAt: [8], thighsAt: [14] } });
    expect(raw.rocks).toBe(3);
    expect(raw.rockLog.map(r => r.type).sort()).toEqual(['handsOnThighs', 'missed', 'stoodUp']);
    expect(raw.missedStrokes).toBe(1);
  });

  it('a player who cannot hold the sit: each stretch starts after a wait, one stand-up each, and the run still ends', () => {
    const { raw } = run({ sit: { depth: 0 } });
    expect(raw.strokesMade).toBe(18);
    expect(raw.standUps).toBe(3);
    expect(raw.rockLog.filter(r => r.type === 'stoodUp').map(r => r.stretch)).toEqual([1, 2, 3]);
    expect(raw.sitPct).toBe(0);
    expect(raw.strokesSitHeld).toBe(0);
    expect(raw.kingfishers).toBe(0);
    expect(raw.cleanRun).toBe(0);
    // Steady strokes still bank their stroke and trunk points: 6 of 8 each.
    expect(raw.baseScore).toBe(90);
    expect(vi.mocked(speak).mock.calls.some(c => /Sink into the sit: hips back/.test(c[0]))).toBe(true);
  });

  it('a sit that comes late in the ready stage is waited for: no rock, every stroke made', () => {
    const { raw } = run({ sit: { sinkAfterMs: 6000 } });
    expect(raw.standUps).toBe(0);
    expect(raw.strokesMade).toBe(18);
    expect(raw.cleanRun).toBe(1);
  });

  it('rests on the feet are free: only a stretch counts the sit', () => {
    const { raw, huds } = run();
    expect(huds.some(h => h.stage === 'rest' && h.sitState === 'up')).toBe(true);
    expect(raw.standUps).toBe(0);
    expect(raw.handsOnThighs).toBe(0);
  });

  it('a shallower sit, past the bar for low, still holds', () => {
    const { raw } = runWith(jittery(createPerformer({ sit: { depth: 0.36, standHipY: STAND_HIP } }), 0.003, 9), { posture: 'standing' });
    expect(raw.standUps).toBe(0);
    expect(raw.strokesMade).toBe(18);
  });

  it('stays exact through camera jitter: no stand-up or hands rest read while held, no stroke missed', () => {
    for (const seed of [5, 23]) {
      const { raw } = runWith(jittery(createPerformer({ sit: { depth: DEPTH, standHipY: STAND_HIP } }), 0.004, seed), { posture: 'standing' });
      expect(raw.strokesMade).toBe(18);
      expect(raw.standUps).toBe(0);
      expect(raw.handsOnThighs).toBe(0);
    }
  });

  it('works at 15 frames a second', () => {
    const { raw } = run({ sit: { standAt: [6] } }, { frameMs: 66 });
    expect(raw.strokesMade).toBe(18);
    expect(raw.standUps).toBe(1);
  });

  it('holds still through a long loss of tracking mid-stretch, and counts no rock for it', () => {
    const { raw } = run({ gap: { from: 25000, to: 27500 } });
    expect(raw.strokesMade).toBe(18);
    expect(raw.standUps).toBe(0);
    expect(raw.heldMs).toBeGreaterThan(1500);
  });

  it('scores through the Ten Worlds spine', () => {
    const { raw } = run();
    const s = computeShikaraDalLakeL3Score(raw, 60);
    expect(s.baseScore).toBe(120);
    expect(s.displayScore).toBeGreaterThan(90);
  });
});

describe('Shikara on Dal Lake · Level 3 report', () => {
  it('reads the sit held and its rocks', () => {
    const { raw } = run({ sit: { standAt: [4] } });
    const r = raw as unknown as Record<string, unknown>;
    const rows = shikaraMeasuredRows(3, r);
    expect(rows.find(x => x.label === 'Support')?.value).toBe('No chair, held sitting position');
    expect(rows.find(x => x.label === 'Hips held low')?.value).toMatch(/^\d+% of each stretch$/);
    expect(rows.find(x => x.label === 'Depth of the sit')?.value).toMatch(/% of the way to knee height$/);
    expect(rows.find(x => x.label === 'Rocks · stood up')?.value).toBe('1');
    expect(rows.find(x => x.label === 'Rocks · hands on the thighs')?.value).toBe('0');
    expect(rows.find(x => x.label === 'Strokes made with the sit held')?.value).toBe('17 of 18');
    expect(rows.find(x => x.label === 'Rocks · all')?.value).toBe('1');
    const t = shikaraTakeaway(3, r);
    expect(t.headline).toBe('18 of 18 strokes');
    expect(t.tip).toMatch(/Hold the sit/);
  });

  it('says "not measured" for sit readings a run did not produce', () => {
    const rows = shikaraMeasuredRows(3, { strokesPlanned: 18, strokesMade: 0 });
    expect(rows.find(x => x.label === 'Hips held low')?.value).toBe(NOT_MEASURED);
    expect(rows.find(x => x.label === 'Depth of the sit')?.value).toBe(NOT_MEASURED);
  });

  it('Levels 1 and 2 carry none of the sit rows', () => {
    for (const level of [1, 2] as const) {
      const rows = shikaraMeasuredRows(level, { strokesPlanned: 18, strokesMade: 18 });
      expect(rows.some(x => /sit|[Ss]tood|thighs/.test(x.label))).toBe(false);
    }
  });
});
