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
  setRidge: vi.fn(),
  playCalibrationBeep: vi.fn(),
  playCountdownTick: vi.fn(),
  playCountdownGo: vi.fn(),
  startGarden: vi.fn(),
  stopGarden: vi.fn(),
}));

import { createActivityEngine } from './activity';
import { setRidge, sfxDrop, sfxLift, sfxTouchDown, speak } from './audio';
import type { RawGameData } from './types';
import { computeTeaGardenL3Score } from './scoring';
import { driveTea, type TeaDriveOptions } from '@/lib/tea-garden/tea-test-driver';
import { createPerformer, type Performer, type PerformerOptions } from '@/lib/tea-garden/tea-test-body';
import { NOT_MEASURED, teaMeasuredRows, teaTakeaway } from '@/lib/tea-garden/tea-report';
import { teaCueText } from '@/lib/tea-garden/tea-hud';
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

describe('Tea Garden of Darjeeling · Level 3 engine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('ten plucks, each on one leg from the bush to the basket: all clean, a clean run worth 120', () => {
    const { raw, stages, huds } = run();
    expect(raw.gameId).toBe('tea-garden-darjeeling-l3');
    expect(raw.level).toBe(3);
    expect(raw.stance).toBe('oneLeg');
    expect(raw.plucksFiled).toBe(10);
    expect(raw.plucksMade).toBe(10);
    expect(raw.plucksOnOneLeg).toBe(10);
    expect(raw.turnsOnOneLeg).toBe(10);
    expect(raw.turnsSeen).toBe(10);
    expect(raw.basket).toBe(10);
    expect(raw.cleanPlucks).toBe(10);
    expect(raw.slips).toBe(0);
    expect(raw.touchDownsReach).toBe(0);
    expect(raw.touchDownsTurn).toBe(0);
    expect(raw.cleanRun).toBe(1);
    expect(raw.baseScore).toBe(120);
    expect(raw.steadyPlucks).toBe(10);
    expect(raw.pluckLog.every(p => p.oneLeg === true && p.turnOnOneLeg === true)).toBe(true);
    // The lift comes before every reach, and the foot is still up through the turn.
    for (let n = 1; n <= 10; n++) expect(stages.indexOf(`lift:${n}`)).toBeLessThan(stages.indexOf(`reach:${n}`));
    expect(huds.some(h => h.stage === 'turn' && h.footUp)).toBe(true);
    expect(huds.filter(h => h.stage === 'back').every(h => !h.footUp)).toBe(true);
    expect(stages.filter(s => s.startsWith('rest')).length).toBe(1);
    expect(vi.mocked(sfxLift)).toHaveBeenCalledTimes(10);
    expect(vi.mocked(sfxDrop)).toHaveBeenCalledTimes(10);
    expect(finiteEverywhere(raw)).toBe(true);
  });

  it('time on one leg runs from the lift to the drop: longer than the pluck alone', () => {
    const { raw } = run();
    for (const p of raw.pluckLog) {
      expect(p.oneLegMs).toBeGreaterThan((p.reachMs ?? 0) - (p.liftMs ?? 0));
    }
    expect(raw.oneLegLeftSec).toBeGreaterThan(2);
    expect(raw.oneLegRightSec).toBeGreaterThan(2);
    expect(raw.oneLegSteadyPct).toBeGreaterThan(50);
    expect(raw.swayTurnPct).toBeDefined();
  });

  it('turns the ridge wind on for the round, and off at the end', () => {
    run();
    expect(vi.mocked(setRidge).mock.calls[0][0]).toBe(true);
    expect(vi.mocked(setRidge).mock.calls.at(-1)?.[0]).toBe(false);
  });

  it('putting the foot down during the turn, before the drop, is one slip: a touch down in the turn, the leaves fall short', () => {
    const { raw } = run({ downInTurnAt: [3] });
    expect(raw.slips).toBe(1);
    expect(raw.slipsTouchDown).toBe(1);
    expect(raw.slipsTurn).toBe(1);
    expect(raw.touchDownsTurn).toBe(1);
    expect(raw.touchDownsReach).toBe(0);
    expect(raw.slipLog[0].phase).toBe('turn');
    // Leaves on the left: the right foot was lifted, the left leg standing.
    expect(raw.slipLog[0].foot).toBe('right');
    expect(raw.pluckLog[2].slipped).toBe(true);
    expect(raw.pluckLog[2].inBasket).toBe(false);
    expect(raw.pluckLog[2].turnOnOneLeg).toBe(false);
    expect(raw.turnsOnOneLeg).toBe(9);
    expect(raw.basket).toBe(9);
    expect(raw.cleanRun).toBe(0);
    expect(vi.mocked(sfxTouchDown)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(speak).mock.calls.some(c => /until the leaves are in the basket/.test(String(c[0])))).toBe(true);
    expect(raw.baseScore).toBeLessThan(120);
  });

  it('putting the foot down during the reach is a touch down in the reach', () => {
    const { raw } = run({ touchDownAt: [4] });
    expect(raw.slips).toBe(1);
    expect(raw.touchDownsReach).toBe(1);
    expect(raw.touchDownsTurn).toBe(0);
    expect(raw.slipsReach).toBe(1);
    expect(raw.pluckLog[3].inBasket).toBe(false);
  });

  it('the foot coming down after the drop, to face the front, is never a slip', () => {
    const { raw } = run();
    expect(raw.slipsBack).toBe(0);
    expect(raw.slipsTouchDown).toBe(0);
  });

  it('the standing foot sliding during the turn is a slip', () => {
    // The performer slides its left foot from partway through the reach: on pluck 3 (leaves left) the standing foot.
    const { raw } = run({ slipAt: [3] });
    expect(raw.slips).toBe(1);
    expect(raw.slipsFootShift).toBe(1);
    expect(raw.slipLog[0].foot).toBe('left');
  });

  it('a hop on the standing foot mid-turn is a slip', () => {
    const { raw } = run({ hopAt: [6] });
    expect(raw.slips).toBe(1);
    expect(raw.slipsHop + raw.slipsFootShift).toBe(1);
    expect(raw.slipLog[0].phase).toBe('turn');
  });

  it('a foot that never lifts: plucked on both feet, filed as not on one leg, never as a slip', () => {
    const { raw } = run({ noLift: [4] });
    expect(raw.plucksFiled).toBe(10);
    expect(raw.plucksMade).toBe(10);
    expect(raw.plucksOnOneLeg).toBe(9);
    expect(raw.turnsOnOneLeg).toBe(9);
    expect(raw.pluckLog[3].oneLeg).toBe(false);
    expect(raw.slips).toBe(0);
    expect(raw.cleanRun).toBe(0);
    expect(raw.baseScore).toBeLessThan(120);
  });

  it('a big sway on one leg marks the pluck as a wobble and costs its steady points', () => {
    const { raw } = run({ swayFor: { 5: 1.2 } });
    expect(raw.pluckLog[4].steadiness).toBe('wobble');
    expect(raw.baseScore).toBeLessThan(120);
  });

  it('the hips moving over the standing foot to lift are not counted as sway', () => {
    const { raw } = run({ weightShift: 0.6 });
    expect(raw.steadyPlucks).toBe(10);
  });

  it('keeps every number finite and the round clean through a real camera\'s jitter', () => {
    const { raw } = runWith(jittery(createPerformer(), 0.0025, 13));
    expect(raw.plucksFiled).toBe(10);
    expect(raw.plucksMade).toBe(10);
    expect(raw.turnsOnOneLeg).toBe(10);
    expect(raw.slips).toBe(0);
    expect(finiteEverywhere(raw)).toBe(true);
  });

  it('a lower lift (a hand\'s height) held through the turn still counts', () => {
    const { raw } = runWith(jittery(createPerformer({ liftHeight: 0.12 }), 0.002, 7));
    expect(raw.plucksOnOneLeg).toBe(10);
    expect(raw.turnsOnOneLeg).toBe(10);
    expect(raw.slips).toBe(0);
  });

  it('a slow, careful player still finishes all ten, never timed out of a pluck', () => {
    const { raw } = run({ reactMs: 1600, reachMs: 1800, turnMs: 1700, backMs: 1400 });
    expect(raw.plucksMade).toBe(10);
    expect(raw.turnsOnOneLeg).toBe(10);
    expect(raw.slips).toBe(0);
  });

  it('survives losing the player for a few seconds mid-pluck, and still finishes all ten', () => {
    const { raw } = run({ gap: { from: 40000, to: 43500 } });
    expect(raw.plucksFiled).toBe(10);
    expect(raw.heldMs).toBeGreaterThan(2000);
    expect(raw.slips).toBe(0);
    expect(finiteEverywhere(raw)).toBe(true);
  });

  it('a pause mid-turn forgives the foot for that pluck: never a slip, filed as not turned on one leg', () => {
    let paused = false;
    let resumed = false;
    let at = 0;
    const { raw } = run({}, {
      hook: ({ hud, t, engine }) => {
        if (!paused && hud.stage === 'turn' && hud.n === 4) {
          paused = true;
          at = t;
          engine.pause();
        }
        if (paused && !resumed && t - at > 5000) {
          resumed = true;
          engine.resume();
        }
      },
    });
    expect(paused && resumed).toBe(true);
    expect(raw.pauseCount).toBe(1);
    expect(raw.plucksFiled).toBe(10);
    expect(raw.slips).toBe(0);
  });

  it('a pause mid-reach asks for the foot again on resume, never a slip', () => {
    let paused = false;
    let resumed = false;
    let at = 0;
    const { raw, stages } = run({}, {
      hook: ({ hud, t, engine }) => {
        if (!paused && hud.stage === 'reach' && hud.n === 3) {
          paused = true;
          at = t;
          engine.pause();
        }
        if (paused && !resumed && t - at > 5000) {
          resumed = true;
          engine.resume();
        }
      },
    });
    expect(paused && resumed).toBe(true);
    expect(raw.slips).toBe(0);
    expect(stages.filter(s => s === 'lift:3').length).toBe(2);
  });

  it('the score scales with the base score through the spine', () => {
    const { raw } = run();
    const s = computeTeaGardenL3Score(raw, 40);
    expect(s.displayScore).toBeGreaterThan(0);
    expect(Number.isFinite(s.musculage)).toBe(true);
  });

  it('never speaks a line with an unfilled placeholder', () => {
    run({ miss: [2], noTurn: [5], touchDownAt: [7], noLift: [8], downInTurnAt: [9] });
    for (const c of vi.mocked(speak).mock.calls) expect(String(c[0])).not.toMatch(/[{}]/);
  });
});

describe('Tea Garden of Darjeeling · Level 3 messages and report', () => {
  it('asks for the foot to stay up through the turn, and down only to face the front', () => {
    expect(teaCueText('turn', { side: 'right', n: 2, total: 10, stance: 'oneLeg', liftFoot: 'left' }).text).toBe('Foot up, over your right shoulder');
    expect(teaCueText('front', { side: 'right', n: 2, total: 10, stance: 'oneLeg', liftFoot: 'left' }).text).toMatch(/Foot down/);
    expect(teaCueText('touchDown', { side: 'left', n: 1, total: 10, stance: 'oneLeg', liftFoot: 'right' }).detail).toMatch(/in the basket/);
    // Level 2's words are unchanged.
    expect(teaCueText('turn', { side: 'right', n: 2, total: 10, stance: 'pluckOnOneLeg', liftFoot: 'left' }).text).toMatch(/^Foot down/);
  });

  it('reads the turn on one leg, and touch downs in the reach and in the turn', () => {
    const rows = teaMeasuredRows(3, {
      plucksPlanned: 10, plucksMade: 10, cleanPlucks: 8, plucksOnOneLeg: 10, turnsOnOneLeg: 9, oneLegSec: 52.4, oneLegLeftSec: 27, oneLegRightSec: 25.4,
      oneLegSteadyPct: 78, oneLegSteadyLeftPct: 82, oneLegSteadyRightPct: 74, swayReachPct: 20, swayTurnPct: 38, slips: 2, slipsTouchDown: 1,
      touchDownsReach: 0, touchDownsTurn: 1, touchDownsLeft: 1, touchDownsRight: 0,
    });
    expect(rows.find(r => r.label === 'Stance')?.value).toBe('One foot stays lifted through the pluck, the turn and the basket');
    expect(rows.find(r => r.label === 'Time on one leg')?.value).toBe('52.4 s (78% of it steady)');
    expect(rows.find(r => r.label === 'Turns made on one leg')?.value).toBe('9 of 10');
    expect(rows.find(r => r.label === 'Sway on one leg during the reach')?.value).toBe('Steady (20% of hip width)');
    expect(rows.find(r => r.label === 'Sway on one leg during the turn')?.value).toBe('Steady (38% of hip width)');
    expect(rows.find(r => r.label === 'Early touch downs · during the reach, then the turn')?.value).toBe('0, then 1');
    expect(rows.find(r => r.label === 'Sway during the turn, both feet down')).toBeUndefined();
  });

  it('a run with no one-leg reading says so, never 0', () => {
    const rows = teaMeasuredRows(3, { plucksPlanned: 10, plucksMade: 0 });
    expect(rows.find(r => r.label === 'Time on one leg')?.value).toBe(NOT_MEASURED);
    expect(rows.find(r => r.label === 'Turns made on one leg')?.value).toBe(NOT_MEASURED);
  });

  it('the takeaway points at the turn after a touch down in it, and celebrates a clean ridge', () => {
    expect(teaTakeaway(3, { plucksPlanned: 10, cleanPlucks: 9, slips: 1, slipsTouchDown: 1, touchDownsTurn: 1, swayPct: 20 }).tip).toMatch(/basket/i);
    expect(teaTakeaway(3, {
      plucksPlanned: 10, cleanPlucks: 10, slips: 0, swayPct: 20, cleanRun: 1, plucksMade: 10, turnsSeen: 10, plucksOnOneLeg: 10, oneLegSteadyPct: 90,
    }).tip).toMatch(/ridge/i);
  });
});
