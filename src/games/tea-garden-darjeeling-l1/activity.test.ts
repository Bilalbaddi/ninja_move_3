import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/tea-garden/tea-audio', () => ({
  speak: vi.fn(() => true),
  cancelAllSpeech: vi.fn(),
  sfxCall: vi.fn(),
  sfxPluck: vi.fn(),
  sfxDrop: vi.fn(),
  sfxFell: vi.fn(),
  sfxSlip: vi.fn(),
  sfxFade: vi.fn(),
  sfxGo: vi.fn(),
  sfxRest: vi.fn(),
  sfxFinale: vi.fn(),
  sfxHint: vi.fn(),
  sfxLift: vi.fn(),
  sfxTouchDown: vi.fn(),
  setTerrace: vi.fn(),
  playCalibrationBeep: vi.fn(),
  playCountdownTick: vi.fn(),
  playCountdownGo: vi.fn(),
  startGarden: vi.fn(),
  stopGarden: vi.fn(),
}));

import { createActivityEngine } from './activity';
import { speak } from './audio';
import type { RawGameData } from './types';
import { computeTeaGardenL1Score } from './scoring';
import { driveTea, type TeaDriveOptions } from '@/lib/tea-garden/tea-test-driver';
import { createPerformer, standingFrame, type Performer, type PerformerOptions } from '@/lib/tea-garden/tea-test-body';
import { NOT_MEASURED, teaMeasuredRows, teaTakeaway } from '@/lib/tea-garden/tea-report';
import { evaluateGate } from '@/lib/tea-garden/tea-calibration';
import { FULL_FRAME } from '@/lib/tea-garden/tea-geometry';
import { seededRandom } from '@/lib/testing/noise';

/** The performer seen through a real camera: every landmark jitters (Gaussian, `sigma` of frame height). */
function jittery(p: Performer, sigma: number, seed: number): Performer {
  const r = seededRandom(seed);
  const g = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
  return { frame(i) { const f = p.frame(i); return f && f.map(l => ({ ...l, x: l.x + g() * sigma * (1280 / 720), y: l.y + g() * sigma })); } };
}

function runWith(performer: Performer, drive: TeaDriveOptions = {}) {
  const res = driveTea<RawGameData>(cb => createActivityEngine(cb), performer, drive);
  if (!res.raw) throw new Error(`round did not complete; calib: ${res.calibMessages.slice(-4).join(' | ')}; stages: ${res.stages.slice(-12).join(' ')}`);
  return { raw: res.raw, stages: res.stages, huds: res.huds, cal: res.cal };
}

function run(opts: PerformerOptions = {}, drive: TeaDriveOptions = {}) {
  return runWith(createPerformer(opts), drive);
}

function finiteEverywhere(v: unknown): boolean {
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(finiteEverywhere);
  if (v && typeof v === 'object') return Object.values(v).every(finiteEverywhere);
  return true;
}

const ASPECT = 720 / 1280;

describe('Tea Garden of Darjeeling · Level 1 calibration gate', () => {
  it('passes a player standing tall facing the camera, feet together, arms by the sides', () => {
    const g = evaluateGate(standingFrame(), ASPECT, FULL_FRAME);
    expect(g.checks.every(Boolean)).toBe(true);
  });

  it('asks for the feet together when they stand hip-width apart', () => {
    const g = evaluateGate(standingFrame({ feetGap: 1.3 }), ASPECT, FULL_FRAME);
    expect(g.checks[4]).toBe(false);
    expect(g.message).toMatch(/feet together/i);
  });

  it('asks for the arms by the sides when one is held out', () => {
    const g = evaluateGate(standingFrame({ armL: { abduct: 60 } }), ASPECT, FULL_FRAME);
    expect(g.checks[5]).toBe(false);
    expect(g.message).toMatch(/arms/i);
  });

  it('asks for room to reach when the player stands at the edge of the picture', () => {
    const g = evaluateGate(standingFrame({ hipX: 0.8 }), ASPECT, FULL_FRAME);
    expect(g.checks[2]).toBe(false);
  });

  it('asks the player to face the camera when side-on', () => {
    const g = evaluateGate(standingFrame({ q: 0.3 }), ASPECT, FULL_FRAME);
    expect(g.checks[3]).toBe(false);
  });

  it('measures the arm length from the straight hanging arms', () => {
    const { cal } = run();
    expect(cal).not.toBeNull();
    expect(cal?.arm).toBeGreaterThan(0.15);
    expect(cal?.arm).toBeLessThan(0.16);
  });
});

describe('Tea Garden of Darjeeling · Level 1 engine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('ten calm plucks, five each side: every one clean, all in the basket, a clean run worth 120', () => {
    const { raw } = run();
    expect(raw.plucksPlanned).toBe(10);
    expect(raw.plucksFiled).toBe(10);
    expect(raw.plucksMade).toBe(10);
    expect(raw.turnsSeen).toBe(10);
    expect(raw.basket).toBe(10);
    expect(raw.cleanPlucks).toBe(10);
    expect(raw.slips).toBe(0);
    expect(raw.outOfReach).toBe(0);
    expect(raw.plucksLeftMade).toBe(5);
    expect(raw.plucksRightMade).toBe(5);
    expect(raw.steadyPlucks).toBe(10);
    expect(raw.cleanRun).toBe(1);
    expect(raw.baseScore).toBe(120);
    expect(raw.reachLeftPct).toBeGreaterThan(85);
    expect(raw.reachRightPct).toBeGreaterThan(85);
    expect(raw.swayPct).toBeLessThan(45);
    expect(raw.turnSec).toBeGreaterThan(0);
    expect(raw.stance).toBe('twoFeet');
    expect(raw.level).toBe(1);
    expect(finiteEverywhere(raw)).toBe(true);
  });

  it('alternates sides and rests once, halfway', () => {
    const { stages, raw } = run();
    expect(raw.pluckLog.map(p => p.side)).toEqual(['left', 'right', 'left', 'right', 'left', 'right', 'left', 'right', 'left', 'right']);
    expect(stages.filter(s => s.startsWith('rest')).length).toBe(1);
    expect(stages.indexOf('rest:6')).toBeGreaterThan(stages.indexOf('back:5'));
  });

  it('a foot sliding out during a reach is one slip: the leaves fall short, the rest are clean', () => {
    const { raw } = run({ slipAt: [3] });
    expect(raw.slips).toBe(1);
    expect(raw.slipsFootShift).toBe(1);
    expect(raw.slipsReach).toBe(1);
    expect(raw.slipLog[0].pluck).toBe(3);
    expect(raw.slipLog[0].foot).toBe('left');
    expect(raw.basket).toBe(9);
    expect(raw.cleanPlucks).toBe(9);
    expect(raw.cleanRun).toBe(0);
    expect(raw.pluckLog[2].slipped).toBe(true);
    expect(raw.pluckLog[2].inBasket).toBe(false);
    expect(raw.baseScore).toBeLessThan(120);
    expect(raw.baseScore).toBeGreaterThan(110);
  });

  it('a hop during the turn is counted as a hop', () => {
    const { raw } = run({ hopAt: [6] });
    expect(raw.slipsHop).toBe(1);
    expect(raw.slipsTurn).toBe(1);
    expect(raw.slipLog[0].foot).toBe('both');
  });

  it('leaves the player cannot reach are given up after a while, and the garden moves on', () => {
    const { raw } = run({ miss: [4] });
    expect(raw.outOfReach).toBe(1);
    expect(raw.plucksMade).toBe(9);
    expect(raw.pluckLog[3].outcome).toBe('missed');
    expect(raw.pluckLog[3].reachPct).toBeLessThan(85);
    expect(raw.plucksFiled).toBe(10);
    expect(vi.mocked(speak).mock.calls.some(c => /a little further/i.test(String(c[0])))).toBe(true);
  });

  it('a pluck with no turn to the basket is filed without the turn, and the leaves fall', () => {
    const { raw } = run({ noTurn: [2] });
    expect(raw.turnsSeen).toBe(9);
    expect(raw.pluckLog[1].turned).toBe(false);
    expect(raw.pluckLog[1].inBasket).toBe(false);
    expect(raw.basket).toBe(9);
  });

  it('a big sway of the hips marks the pluck as a wobble and costs its steady points', () => {
    const { raw } = run({ swayFor: { 7: 1.2 } });
    expect(raw.pluckLog[6].steadiness).toBe('wobble');
    expect(raw.wobblyPlucks).toBe(1);
    expect(raw.baseScore).toBeLessThan(120);
  });

  it('keeps every number finite and the round complete through a real camera\'s jitter', () => {
    const { raw } = runWith(jittery(createPerformer(), 0.0025, 7));
    expect(raw.plucksFiled).toBe(10);
    expect(raw.plucksMade).toBe(10);
    expect(raw.slips).toBe(0);
    expect(finiteEverywhere(raw)).toBe(true);
  });

  it('survives losing the player for a few seconds mid-reach, and still finishes all ten', () => {
    const { raw } = run({ gap: { from: 30000, to: 33500 } });
    expect(raw.plucksFiled).toBe(10);
    expect(raw.heldMs).toBeGreaterThan(2000);
    expect(finiteEverywhere(raw)).toBe(true);
  });

  it('a pause mid-reach freezes the round and calls the leaves again on resume', () => {
    let paused = false;
    let resumed = false;
    const { raw } = run({}, {
      hook: ({ hud, t, engine }) => {
        if (!paused && hud.stage === 'reach' && hud.n === 3) {
          paused = true;
          engine.pause();
          (globalThis as Record<string, unknown>).__pauseAt = t;
        }
        const at = (globalThis as Record<string, unknown>).__pauseAt as number | undefined;
        if (paused && !resumed && at !== undefined && t - at > 5000) {
          resumed = true;
          engine.resume();
        }
      },
    });
    expect(paused && resumed).toBe(true);
    expect(raw.pauseCount).toBe(1);
    expect(raw.plucksFiled).toBe(10);
  });

  it('the score scales with the base score through the spine', () => {
    const { raw } = run();
    const s = computeTeaGardenL1Score(raw, 40);
    expect(s.displayScore).toBeGreaterThan(0);
    expect(Number.isFinite(s.musculage)).toBe(true);
  });

  it('never speaks a line with an unfilled placeholder', () => {
    run({ miss: [2], noTurn: [5], slipAt: [7] });
    for (const c of vi.mocked(speak).mock.calls) expect(String(c[0])).not.toMatch(/[{}]/);
  });
});

describe('Tea Garden of Darjeeling · Level 1 report', () => {
  it('names the stance and reads both feet down for time on one leg', () => {
    const rows = teaMeasuredRows(1, { plucksPlanned: 10, plucksMade: 10, cleanPlucks: 10 });
    expect(rows.find(r => r.label === 'Stance')?.value).toBe('Both feet on the ground, feet together');
    expect(rows.find(r => r.label === 'Time on one leg')?.value).toBe('Both feet down at this level');
    expect(rows.find(r => r.label === 'Sideways reach managed')?.value).toBe(NOT_MEASURED);
  });

  it('the takeaway points at the feet after a slip, and at the next level after a clean run', () => {
    expect(teaTakeaway(1, { plucksPlanned: 10, cleanPlucks: 9, slips: 1, swayPct: 20 }).tip).toMatch(/feet/i);
    expect(teaTakeaway(1, { plucksPlanned: 10, cleanPlucks: 10, slips: 0, swayPct: 20, cleanRun: 1, plucksMade: 10, turnsSeen: 10 }).tip).toMatch(/Steep Terrace/);
  });
});
