import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/mango-season/mango-audio', () => ({
  speak: vi.fn(() => true),
  cancelAllSpeech: vi.fn(),
  sfxAppear: vi.fn(),
  sfxTakeoff: vi.fn(),
  sfxPluck: vi.fn(),
  sfxShake: vi.fn(),
  sfxLand: vi.fn(),
  sfxGolden: vi.fn(),
  sfxRipe: vi.fn(),
  sfxBasket: vi.fn(),
  sfxLower: vi.fn(),
  sfxMonkey: vi.fn(),
  sfxFinale: vi.fn(),
  playCalibrationBeep: vi.fn(),
  playCountdownTick: vi.fn(),
  playCountdownGo: vi.fn(),
  playReachChime: vi.fn(),
  startOrchard: vi.fn(),
  stopOrchard: vi.fn(),
  setMonkeyChatter: vi.fn(),
  setStorm: vi.fn(),
  startRain: vi.fn(),
  stopRain: vi.fn(),
}));

import { GAME, createActivityEngine } from './activity';
import { setMonkeyChatter, setStorm, speak, startRain, stopRain } from './audio';
import { computeMangoSeasonL3Score } from './scoring';
import type { RawGameData } from './types';
import { driveMango, type MangoDriveOptions } from '@/lib/mango-season/mango-test-driver';
import { createPerformer, type PerformerOptions } from '@/lib/mango-season/mango-test-body';
import { LEVEL3_SCRIPT, LINES } from '@/lib/mango-season/mango-round';
import { mangoMeasuredRows, mangoTakeaway } from '@/lib/mango-season/mango-report';

function run(opts: PerformerOptions = {}, drive: MangoDriveOptions = {}) {
  const res = driveMango<RawGameData>(cb => createActivityEngine(cb), createPerformer(opts), drive);
  if (!res.raw) throw new Error(`round did not complete; calib: ${res.calibMessages.slice(-4).join(' | ')}; stages: ${res.stages.slice(-8).join(' ')}`);
  return { raw: res.raw, stages: res.stages, huds: res.huds, cal: res.cal };
}

function finiteEverywhere(v: unknown): boolean {
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(finiteEverywhere);
  if (v && typeof v === 'object') return Object.values(v).every(finiteEverywhere);
  return true;
}

describe('Mango Season · Level 3 engine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('eight calm, correct mangoes: all golden, all in the basket, a clean run worth 120', () => {
    const { raw } = run();
    expect(raw.gameId).toBe('mango-season-l3');
    expect(raw.level).toBe(3);
    expect(raw.mangoesPlanned).toBe(8);
    expect(raw.mangoesFiled).toBe(8);
    expect(raw.jumps).toBe(8);
    expect(raw.goldenLandings).toBe(8);
    expect(raw.mangoesInBasket).toBe(8);
    expect(raw.squatsClean).toBe(8);
    expect(raw.stumbles).toBe(0);
    expect(raw.cleanRun).toBe(1);
    expect(raw.baseScore).toBe(120);
    expect(raw.mangoLog.every(m => m.points === 15)).toBe(true);
    expect(raw.firstLandingSettleSec).toBeDefined();
    expect(raw.lastLandingSettleSec).toBeDefined();
    expect(raw.firstSquatDepthPct).toBeDefined();
    expect(raw.lastSquatDepthPct).toBeDefined();
    expect(finiteEverywhere(raw)).toBe(true);
  });

  it('plays each of the eight mangoes through every stage, and ends after the eighth', () => {
    const { stages, huds } = run();
    for (let n = 1; n <= 7; n++) {
      const seen = stages.filter(s => s.endsWith(`:${n}`)).map(s => s.split(':')[0]);
      expect(seen).toEqual(expect.arrayContaining(['ready', 'pluck', 'air', 'landing', 'basket', 'breath']));
    }
    expect(stages[stages.length - 1]).toBe('ending:8');
    expect(huds.every(h => h.total === 8)).toBe(true);
    expect(huds[huds.length - 1].pips).toBe('gggggggg');
  });

  it('tells the story: thunder at three, halfway at five, wind at seven, the last mango at eight', () => {
    run();
    const said = vi.mocked(speak).mock.calls.map(c => c[0]);
    expect(said).toContain(LEVEL3_SCRIPT.introLine);
    expect(said).toContain(LEVEL3_SCRIPT.firstJumpLine);
    for (const n of [3, 5, 7, 8]) expect(said).toContain(LEVEL3_SCRIPT.jumpLines?.[n]);
    // Mangoes two, four and six take the plain call.
    expect(said.filter(s => s === LEVEL3_SCRIPT.nextJumpLine)).toHaveLength(3);
    expect(said).toContain(LEVEL3_SCRIPT.endingLineAll);
  });

  it('the storm follows the harvest: it only grows, reaches overhead, and the rain starts once at the end', () => {
    run();
    const levels = vi.mocked(setStorm).mock.calls.map(c => c[0]);
    expect(levels.length).toBeGreaterThan(8);
    // The first call calms the sky before play; during play it never retreats.
    const play = levels.slice(1, -1);
    expect(play[0]).toBe(0);
    for (let i = 1; i < play.length; i++) expect(play[i]).toBeGreaterThanOrEqual(play[i - 1]);
    expect(Math.max(...levels)).toBe(1);
    expect(vi.mocked(startRain)).toHaveBeenCalledTimes(1);
    // The sky is calm again when the round is over.
    expect(levels[levels.length - 1]).toBe(0);
    expect(vi.mocked(stopRain).mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('the troop chatters during the round and falls quiet at the end', () => {
    run();
    const calls = vi.mocked(setMonkeyChatter).mock.calls.map(c => c[0]);
    expect(calls[0]).toBe(true);
    expect(calls[calls.length - 1]).toBe(false);
  });

  it('a step on landing at mango six: the monkey takes it, it earns 0.75 + 7.5', () => {
    const { raw } = run({ stepOnLanding: [6] });
    expect(raw.stumbleStepOnLanding).toBe(1);
    expect(raw.mangoesSnatched).toBe(1);
    expect(raw.mangoesInBasket).toBe(7);
    expect(raw.goldenLandings).toBe(7);
    expect(raw.mangoLog[5].landing).toBe('stumble');
    expect(raw.mangoLog[5].points).toBe(8.3);
    // Each mango keeps its tenth; the run's base score is a whole number.
    expect(raw.baseScore).toBe(113);
    expect(raw.cleanRun).toBe(0);
    expect(raw.stumbleLog[0].mango).toBe(6);
  });

  it('every stumble type is counted on its own mango', () => {
    const { raw } = run({ oneFootFirst: [1], thighPush: [4], shallowSquat: [8] });
    expect(raw.stumbleOneFootFirst).toBe(1);
    expect(raw.stumbleThighPush).toBe(1);
    expect(raw.stumbleSquatNotFinished).toBe(1);
    expect(raw.mangoLog[0].snatched).toBe(true);
    expect(raw.mangoLog[3].squat).toBe('thighPush');
    expect(raw.mangoLog[7].squat).toBe('notFinished');
    expect(raw.mangoesInBasket).toBe(5);
    expect(raw.stumbles).toBe(3);
  });

  it('a late and a wobbly landing are plucked but not golden', () => {
    const { raw } = run({ lateSettleMs: { 2: 2600 }, wobble: [7] });
    expect(raw.mangoLog[1].landing).toBe('late');
    expect(raw.mangoLog[6].landing).toBe('notSteady');
    expect(raw.settledLate).toBe(1);
    expect(raw.notSteady).toBe(1);
    expect(raw.mangoesInBasket).toBe(8);
    expect(raw.goldenLandings).toBe(6);
  });

  it('no jump: a breeze shakes the mango loose and the squat still happens', () => {
    const { raw } = run({ noJump: [3] });
    expect(vi.mocked(speak)).toHaveBeenCalledWith(LINES.jumpAgain, 'normal');
    expect(raw.noJumps).toBe(1);
    expect(raw.mangoLog[2].jump).toBe('none');
    expect(raw.mangoLog[2].squat).toBe('clean');
    expect(raw.jumps).toBe(7);
  });

  it('tracking lost in a flight: that jump is taken again, and the counts match a clean run', () => {
    const { raw } = run({ gapInFlight: { 7: 1200 } });
    expect(raw.voidJumps).toBe(1);
    expect(raw.goldenLandings).toBe(8);
    expect(raw.mangoesInBasket).toBe(8);
    expect(raw.cleanRun).toBe(0);
  });

  it('a pause through the shell in the landing hold: the jump is taken again', () => {
    let paused = false;
    let resumed = false;
    let pausedAt = 0;
    const { raw } = run({}, {
      hook: ({ hud, t, engine }) => {
        if (!paused && hud.stage === 'landing' && hud.mango === 6) {
          engine.pause();
          paused = true;
          pausedAt = t;
        } else if (paused && !resumed && t - pausedAt > 3000) {
          engine.resume();
          resumed = true;
        }
      },
    });
    expect(paused && resumed).toBe(true);
    expect(raw.voidJumps).toBe(1);
    expect(raw.pauseCount).toBe(1);
    expect(raw.mangoesFiled).toBe(8);
  });

  it('the longer round cap still files every mango', () => {
    const all = [1, 2, 3, 4, 5, 6, 7, 8];
    const { raw } = run({ noJump: all, shallowSquat: all }, { maxMs: 900000 });
    expect(raw.mangoesFiled).toBe(8);
    expect(raw.elapsedSec).toBeLessThanOrEqual(GAME.ROUND_CAP_MS / 1000);
    expect(finiteEverywhere(raw)).toBe(true);
  });

  it('getRawData is labelled as Level 3 mid-round too', () => {
    let mid: RawGameData | null = null;
    driveMango<RawGameData>(cb => {
      const e = createActivityEngine(cb);
      return {
        ...e,
        startGame: c => {
          e.startGame(c);
          mid = e.getRawData();
        },
      };
    }, createPerformer());
    expect(mid).not.toBeNull();
    expect((mid as unknown as RawGameData).gameId).toBe('mango-season-l3');
  });

  it('the score card and report read a Level 3 run', () => {
    const { raw } = run();
    const rec = raw as unknown as Record<string, unknown>;
    expect(mangoTakeaway(3, rec).headline).toBe('8 of 8 golden landings');
    expect(mangoTakeaway(3, rec).tip).toBe('Every mango gathered before the rain.');
    const rows = mangoMeasuredRows(3, rec);
    expect(rows.find(r => r.label === 'Mangoes in the basket')?.value).toBe('8 of 8');
    expect(rows.find(r => r.label === 'Settling · first mango, then last')?.value).not.toBe('Not measured this run');
    expect(computeMangoSeasonL3Score(raw, 30)).toBeDefined();
  });
});

describe('Mango Season · Level 3 on a noisy camera', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function noisy(opts: PerformerOptions, amp: number) {
    const p = createPerformer(opts);
    let s = 11;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646 - 0.5;
    };
    return {
      frame: (input: Parameters<typeof p.frame>[0]) => {
        const f = p.frame(input);
        return f ? f.map(l => ({ ...l, x: l.x + rnd() * 2 * amp, y: l.y + rnd() * 2 * amp })) : f;
      },
    };
  }

  for (const [label, frameMs, amp] of [['30 fps, light jitter', 33, 0.003], ['15 fps, jitter', 66, 0.004], ['10 fps, jitter', 100, 0.004]] as const) {
    it(`a clean round of eight still reads clean at ${label}`, () => {
      const res = driveMango<RawGameData>(cb => createActivityEngine(cb), noisy({}, amp), { frameMs });
      expect(res.raw).not.toBeNull();
      const raw = res.raw as RawGameData;
      expect(raw.jumps).toBe(8);
      expect(raw.goldenLandings).toBe(8);
      expect(raw.stumbles).toBe(0);
      expect(raw.mangoesInBasket).toBe(8);
    });
  }
});
