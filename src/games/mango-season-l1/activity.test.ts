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
}));

import { createActivityEngine } from './activity';
import { speak } from './audio';
import type { RawGameData } from './types';
import { driveMango, type MangoDriveOptions } from '@/lib/mango-season/mango-test-driver';
import { createPerformer, type PerformerOptions } from '@/lib/mango-season/mango-test-body';
import { LINES } from '@/lib/mango-season/mango-round';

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

describe('Mango Season · Level 1 engine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('three calm, correct mangoes: all golden, all in the basket, a clean run worth 120', () => {
    const { raw, cal } = run();
    expect(cal?.reachEstimated).toBe(false);
    expect(raw.mangoesFiled).toBe(3);
    expect(raw.jumps).toBe(3);
    expect(raw.goldenLandings).toBe(3);
    expect(raw.mangoesInBasket).toBe(3);
    expect(raw.squatsClean).toBe(3);
    expect(raw.stumbles).toBe(0);
    expect(raw.plucked).toBe(3);
    expect(raw.cleanRun).toBe(1);
    expect(raw.baseScore).toBe(120);
    expect(raw.landingSettleSec).toBeLessThan(1.0);
    expect(raw.jumpHeightPct).toBeGreaterThan(3);
    expect(raw.squatDepthPct).toBeGreaterThanOrEqual(95);
    expect(Math.abs(raw.squatShiftPct ?? 99)).toBeLessThan(10);
    expect(raw.kneeDriftLandings).toBe(0);
    expect(finiteEverywhere(raw)).toBe(true);
  });

  it('plays each mango as ready, pluck, air, landing, basket, then a breath', () => {
    const { stages } = run();
    const first = stages.filter(s => s.endsWith(':1')).map(s => s.split(':')[0]);
    expect(first).toEqual(['intro', 'ready', 'pluck', 'air', 'landing', 'basket', 'breath']);
    expect(stages[stages.length - 1]).toBe('ending:3');
  });

  it('a step on landing: a stumble, the monkey takes that mango, and it earns landing points of 2', () => {
    const { raw } = run({ stepOnLanding: [2] });
    expect(raw.stumbleStepOnLanding).toBe(1);
    expect(raw.mangoesSnatched).toBe(1);
    expect(raw.mangoesInBasket).toBe(2);
    expect(raw.goldenLandings).toBe(2);
    expect(raw.mangoLog[1].landing).toBe('stumble');
    expect(raw.mangoLog[1].points).toBe(2 + 20);
    expect(raw.cleanRun).toBe(0);
  });

  it('landing one foot first is its own stumble', () => {
    const { raw } = run({ oneFootFirst: [1] });
    expect(raw.stumbleOneFootFirst).toBe(1);
    expect(raw.mangoLog[0].oneFootFirst).toBe(true);
    expect(raw.mangoLog[0].snatched).toBe(true);
  });

  it('pushing on the thighs to stand: a stumble, and the monkey takes it from the basket', () => {
    const { raw } = run({ thighPush: [3] });
    expect(raw.stumbleThighPush).toBe(1);
    expect(raw.mangoLog[2].squat).toBe('thighPush');
    expect(raw.mangoLog[2].inBasket).toBe(false);
    expect(raw.mangoesInBasket).toBe(2);
  });

  it('a squat that never reaches the basket times out as not finished', () => {
    const { raw } = run({ shallowSquat: [1] });
    expect(raw.stumbleSquatNotFinished).toBe(1);
    expect(raw.mangoLog[0].squat).toBe('notFinished');
    expect(raw.mangoLog[0].squatDepthPct).toBeLessThan(60);
    expect(vi.mocked(speak)).toHaveBeenCalledWith(LINES.lower, 'normal');
  });

  it('a landing that settles late is plucked but not golden', () => {
    const { raw } = run({ lateSettleMs: { 2: 2600 } });
    expect(raw.mangoLog[1].landing).toBe('late');
    expect(raw.mangoLog[1].golden).toBe(false);
    expect(raw.mangoLog[1].inBasket).toBe(true);
    expect(raw.settledLate).toBe(1);
  });

  it('a landing that never goes still is not steady, and has no settling time', () => {
    const { raw } = run({ wobble: [1] });
    expect(raw.mangoLog[0].landing).toBe('notSteady');
    expect(raw.mangoLog[0].settleSec).toBeUndefined();
    expect(raw.notSteady).toBe(1);
  });

  it('hands that fall short shake the mango loose: the jump and landing still count', () => {
    const { raw } = run({ lowReach: [1, 2, 3] });
    expect(raw.plucked).toBe(0);
    expect(raw.pluckMeasured).toBe(3);
    expect(raw.goldenLandings).toBe(3);
    expect(raw.mangoesInBasket).toBe(3);
  });

  it('knees drawn inward on landing are reported', () => {
    const { raw } = run({ kneeIn: [1, 2, 3] });
    expect(raw.kneeDriftLandings).toBe(3);
    expect(raw.kneeInLeftPct).toBeGreaterThan(6);
    expect(raw.kneeInRightPct).toBeGreaterThan(6);
  });

  it('no jump: the call repeats, then a breeze shakes the mango loose and the squat still happens', () => {
    const { raw } = run({ noJump: [2] });
    expect(vi.mocked(speak)).toHaveBeenCalledWith(LINES.jumpAgain, 'normal');
    expect(raw.noJumps).toBe(1);
    expect(raw.mangoLog[1].jump).toBe('none');
    expect(raw.mangoLog[1].squat).toBe('clean');
    expect(raw.jumps).toBe(2);
  });

  it('tracking lost in the middle of a flight: that jump is taken again, and the counts match a clean run', () => {
    const { raw } = run({ gapInFlight: { 1: 1200 } });
    expect(raw.voidJumps).toBe(1);
    expect(raw.goldenLandings).toBe(3);
    expect(raw.mangoesInBasket).toBe(3);
    expect(raw.cleanRun).toBe(0);
  });

  it('a pause through the shell in the landing hold: the jump is taken again', () => {
    let paused = false;
    let resumed = false;
    let pausedAt = 0;
    const { raw } = run({}, {
      hook: ({ hud, t, engine }) => {
        if (!paused && hud.stage === 'landing' && hud.mango === 1) {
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
    expect(raw.mangoesFiled).toBe(3);
  });

  it('the round cap files what was done', () => {
    const { raw } = run({ noJump: [1, 2, 3], shallowSquat: [1, 2, 3] }, { maxMs: 400000 });
    expect(raw.mangoesFiled).toBe(3);
    expect(raw.elapsedSec).toBeLessThanOrEqual(240);
    expect(finiteEverywhere(raw)).toBe(true);
  });
});

describe('Mango Season · Level 1 on a noisy camera', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  /** Wrap a performer so every landmark jitters by up to `amp` (frame units), deterministically. */
  function noisy(opts: PerformerOptions, amp: number) {
    const p = createPerformer(opts);
    let s = 7;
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
    it(`a clean round still reads clean at ${label}`, () => {
      const res = driveMango<RawGameData>(cb => createActivityEngine(cb), noisy({}, amp), { frameMs });
      expect(res.raw).not.toBeNull();
      const raw = res.raw as RawGameData;
      expect(raw.jumps).toBe(3);
      expect(raw.goldenLandings).toBe(3);
      expect(raw.stumbles).toBe(0);
      expect(raw.mangoesInBasket).toBe(3);
    });
  }
});
