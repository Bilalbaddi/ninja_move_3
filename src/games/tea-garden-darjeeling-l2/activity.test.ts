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
import { setTerrace, sfxLift, sfxTouchDown, speak } from './audio';
import type { RawGameData } from './types';
import { computeTeaGardenL2Score } from './scoring';
import { driveTea, type TeaDriveOptions } from '@/lib/tea-garden/tea-test-driver';
import { createPerformer, standingFrame, type Performer, type PerformerOptions } from '@/lib/tea-garden/tea-test-body';
import { NOT_MEASURED, teaMeasuredRows, teaTakeaway } from '@/lib/tea-garden/tea-report';
import { ONE_LEG, OneLegReader, feetLevel, liftOf } from '@/lib/tea-garden/tea-oneleg';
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

describe('Tea Garden of Darjeeling · Level 2 one-leg reader', () => {
  const LEG = 0.26;

  it('reads the lifted ankle against the standing one, and never an unseen ankle as down', () => {
    expect(liftOf(standingFrame({ liftR: 0.2 }), 'right', LEG)).toBeCloseTo(0.2, 2);
    expect(liftOf(standingFrame(), 'right', LEG)).toBeCloseTo(0, 3);
    expect(liftOf(standingFrame({ liftR: 0.2, visibility: { 28: 0.1 } }), 'right', LEG)).toBeNull();
    expect(feetLevel(standingFrame(), LEG)).toBe(true);
    expect(feetLevel(standingFrame({ liftL: 0.2 }), LEG)).toBe(false);
  });

  it('confirms a lift held for a moment, and a touch down held for a moment, with a gap between the lines', () => {
    const r = new OneLegReader(LEG);
    const up = standingFrame({ liftR: 0.2 });
    const low = standingFrame({ liftR: (ONE_LEG.UP_LEG + ONE_LEG.DOWN_LEG) / 2 });
    const down = standingFrame();
    let t = 0;
    let ev = null;
    for (; t < 1000 && ev === null; t += 33) ev = r.step(up, 'right', t);
    expect(ev).toBe('up');
    expect(t).toBeGreaterThanOrEqual(ONE_LEG.UP_MS);
    // A foot wavering between the lines stays up.
    for (let i = 0; i < 30; i++) expect(r.step(low, 'right', (t += 33))).toBeNull();
    expect(r.up).toBe(true);
    // Unseen: the reading holds.
    for (let i = 0; i < 30; i++) expect(r.step(standingFrame({ visibility: { 27: 0.1, 28: 0.1 } }), 'right', (t += 33))).toBeNull();
    expect(r.up).toBe(true);
    ev = null;
    for (let i = 0; i < 40 && ev === null; i++) ev = r.step(down, 'right', (t += 33));
    expect(ev).toBe('down');
    expect(r.up).toBe(false);
  });
});

describe('Tea Garden of Darjeeling · Level 2 engine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('ten plucks, each on the leg nearest the leaves: all clean, all on one leg, a clean run worth 120', () => {
    const { raw, stages } = run();
    expect(raw.gameId).toBe('tea-garden-darjeeling-l2');
    expect(raw.level).toBe(2);
    expect(raw.stance).toBe('pluckOnOneLeg');
    expect(raw.plucksFiled).toBe(10);
    expect(raw.plucksMade).toBe(10);
    expect(raw.plucksOnOneLeg).toBe(10);
    expect(raw.basket).toBe(10);
    expect(raw.cleanPlucks).toBe(10);
    expect(raw.slips).toBe(0);
    expect(raw.cleanRun).toBe(1);
    expect(raw.baseScore).toBe(120);
    expect(raw.steadyPlucks).toBe(10);
    expect(raw.oneLegLeftSec).toBeGreaterThan(1);
    expect(raw.oneLegRightSec).toBeGreaterThan(1);
    expect(raw.oneLegSteadyPct).toBeGreaterThan(50);
    expect(raw.liftPct).toBeGreaterThan(15);
    expect(raw.touchDownsLeft).toBe(0);
    expect(raw.pluckLog.every(p => p.oneLeg === true)).toBe(true);
    // The lift comes before every reach.
    for (let n = 1; n <= 10; n++) expect(stages.indexOf(`lift:${n}`)).toBeLessThan(stages.indexOf(`reach:${n}`));
    expect(stages.filter(s => s.startsWith('rest')).length).toBe(1);
    expect(vi.mocked(sfxLift)).toHaveBeenCalledTimes(10);
    expect(finiteEverywhere(raw)).toBe(true);
  });

  it('turns the terrace wind on for the round, and off at the end', () => {
    run();
    expect(vi.mocked(setTerrace).mock.calls[0][0]).toBe(true);
    expect(vi.mocked(setTerrace).mock.calls.at(-1)?.[0]).toBe(false);
  });

  it('the lifted foot coming down before the pluck is one slip: a touch down, and the leaves fall short', () => {
    const { raw } = run({ touchDownAt: [3] });
    expect(raw.slips).toBe(1);
    expect(raw.slipsTouchDown).toBe(1);
    expect(raw.slipsReach).toBe(1);
    // Leaves on the left: the right foot was lifted, the left leg standing.
    expect(raw.slipLog[0].foot).toBe('right');
    expect(raw.slipLog[0].side).toBe('left');
    expect(raw.touchDownsLeft).toBe(1);
    expect(raw.pluckLog[2].slipped).toBe(true);
    expect(raw.pluckLog[2].inBasket).toBe(false);
    expect(raw.basket).toBe(9);
    expect(raw.cleanRun).toBe(0);
    expect(vi.mocked(sfxTouchDown)).toHaveBeenCalledTimes(1);
    expect(raw.baseScore).toBeLessThan(120);
  });

  it('putting the foot down for the turn and the basket is never a slip', () => {
    const { raw } = run();
    expect(raw.slipsTouchDown).toBe(0);
    expect(raw.slipsTurn).toBe(0);
    expect(raw.slipsBack).toBe(0);
    expect(raw.turnsSeen).toBe(10);
  });

  it('the standing foot sliding is a slip; the lifted foot moving in the air is not', () => {
    // The performer slides its left foot: on pluck 3 (leaves left) that is the standing foot ...
    const a = run({ slipAt: [3] });
    expect(a.raw.slips).toBe(1);
    expect(a.raw.slipsFootShift).toBe(1);
    expect(a.raw.slipLog[0].foot).toBe('left');
    // ... on pluck 4 (leaves right) it is the lifted one, and only the standing foot is watched.
    const b = run({ slipAt: [4] });
    expect(b.raw.slipsFootShift).toBe(0);
    expect(b.raw.slipsReach).toBe(0);
  });

  it('a foot that never lifts: after a while the leaves are plucked on both feet, filed as not on one leg, never as a slip', () => {
    const { raw } = run({ noLift: [4] });
    expect(raw.plucksFiled).toBe(10);
    expect(raw.plucksMade).toBe(10);
    expect(raw.plucksOnOneLeg).toBe(9);
    expect(raw.pluckLog[3].oneLeg).toBe(false);
    expect(raw.pluckLog[3].oneLegMs).toBeUndefined();
    expect(raw.slips).toBe(0);
    expect(raw.cleanPlucks).toBe(9);
    expect(raw.cleanRun).toBe(0);
    expect(raw.baseScore).toBeLessThan(120);
    expect(vi.mocked(speak).mock.calls.some(c => /lift your left foot first/i.test(String(c[0])))).toBe(true);
    expect(vi.mocked(speak).mock.calls.some(c => /bend your left knee/i.test(String(c[0])))).toBe(true);
  });

  it('lifting the wrong foot first is named once, then the right lift counts, never a slip', () => {
    const { raw } = run({ wrongFootAt: [2] });
    expect(raw.plucksOnOneLeg).toBe(10);
    expect(raw.slips).toBe(0);
    expect(raw.cleanRun).toBe(1);
    const said = vi.mocked(speak).mock.calls.filter(c => /^Other foot\./.test(String(c[0])));
    expect(said.length).toBe(1);
    // Pluck 2's leaves are on the right: the right foot stays down, the left lifts.
    expect(String(said[0][0])).toMatch(/Keep your right foot down, and lift your left foot/);
  });

  it('a big sway on one leg marks the pluck as a wobble and costs its steady points', () => {
    const { raw } = run({ swayFor: { 5: 1.2 } });
    expect(raw.pluckLog[4].steadiness).toBe('wobble');
    expect(raw.baseScore).toBeLessThan(120);
  });

  it('the hips moving over the standing foot to lift are not counted as sway', () => {
    const { raw } = run({ weightShift: 0.6 });
    expect(raw.steadyPlucks).toBe(10);
    expect(raw.swayPct).toBeLessThan(45);
  });

  it('keeps every number finite and the round clean through a real camera\'s jitter', () => {
    const { raw } = runWith(jittery(createPerformer(), 0.0025, 11));
    expect(raw.plucksFiled).toBe(10);
    expect(raw.plucksMade).toBe(10);
    expect(raw.plucksOnOneLeg).toBe(10);
    expect(raw.slips).toBe(0);
    expect(finiteEverywhere(raw)).toBe(true);
  });

  it('a lower lift (a hand\'s height, about a tenth of the leg) still counts', () => {
    const { raw } = runWith(jittery(createPerformer({ liftHeight: 0.12 }), 0.002, 5));
    expect(raw.plucksOnOneLeg).toBe(10);
    expect(raw.slips).toBe(0);
  });

  it('survives losing the player for a few seconds mid-pluck, lifts again, and still finishes all ten', () => {
    const { raw } = run({ gap: { from: 34000, to: 37500 } });
    expect(raw.plucksFiled).toBe(10);
    expect(raw.heldMs).toBeGreaterThan(2000);
    expect(raw.slips).toBe(0);
    expect(finiteEverywhere(raw)).toBe(true);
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
    expect(raw.pauseCount).toBe(1);
    expect(raw.plucksFiled).toBe(10);
    expect(raw.slips).toBe(0);
    expect(stages.filter(s => s === 'lift:3').length).toBe(2);
  });

  it('the score scales with the base score through the spine', () => {
    const { raw } = run();
    const s = computeTeaGardenL2Score(raw, 40);
    expect(s.displayScore).toBeGreaterThan(0);
    expect(Number.isFinite(s.musculage)).toBe(true);
  });

  it('never speaks a line with an unfilled placeholder', () => {
    run({ miss: [2], noTurn: [5], touchDownAt: [7], noLift: [8] });
    for (const c of vi.mocked(speak).mock.calls) expect(String(c[0])).not.toMatch(/[{}]/);
  });
});

describe('Tea Garden of Darjeeling · Level 2 messages and report', () => {
  it('names the foot to lift and the leg to stand on', () => {
    const t = teaCueText('lift', { side: 'left', n: 1, total: 10, stance: 'pluckOnOneLeg', liftFoot: 'right' });
    expect(t.text).toBe('Lift your right foot');
    expect(t.detail).toMatch(/left leg/);
    expect(teaCueText('turn', { side: 'right', n: 2, total: 10, stance: 'pluckOnOneLeg', liftFoot: 'left' }).text).toMatch(/Foot down/);
    // Level 1's words are unchanged.
    expect(teaCueText('turn', { side: 'right', n: 2, total: 10 }).text).toBe('Over your right shoulder');
  });

  it('reads time on one leg for each leg, and how much of it was steady', () => {
    const rows = teaMeasuredRows(2, {
      plucksPlanned: 10, plucksMade: 10, cleanPlucks: 9, plucksOnOneLeg: 10, oneLegSec: 31.2, oneLegLeftSec: 16.4, oneLegRightSec: 14.8,
      oneLegSteadyPct: 82, oneLegSteadyLeftPct: 88, oneLegSteadyRightPct: 75, slips: 1, slipsTouchDown: 1, touchDownsLeft: 1, touchDownsRight: 0,
    });
    expect(rows.find(r => r.label === 'Stance')?.value).toBe('One foot lifted for the pluck only');
    expect(rows.find(r => r.label === 'Time on one leg')?.value).toBe('31.2 s (82% of it steady)');
    expect(rows.find(r => r.label === 'Time on one leg · left leg, then right')?.value).toBe('16.4 s (88% steady), then 14.8 s (75% steady)');
    expect(rows.find(r => r.label === 'Plucks made on one leg')?.value).toBe('10 of 10');
    expect(rows.find(r => r.label === 'Slips · the lifted foot touched down early')?.value).toBe('1');
    expect(rows.find(r => r.label === 'Sway on one leg')).toBeDefined();
  });

  it('a run with no one-leg reading says so, never 0', () => {
    const rows = teaMeasuredRows(2, { plucksPlanned: 10, plucksMade: 0 });
    expect(rows.find(r => r.label === 'Time on one leg')?.value).toBe(NOT_MEASURED);
  });

  it('the takeaway points at the lifted foot after a touch down, and at the ridge after a clean run', () => {
    expect(teaTakeaway(2, { plucksPlanned: 10, cleanPlucks: 9, slips: 1, slipsTouchDown: 1, swayPct: 20 }).tip).toMatch(/foot up/i);
    expect(teaTakeaway(2, {
      plucksPlanned: 10, cleanPlucks: 10, slips: 0, swayPct: 20, cleanRun: 1, plucksMade: 10, turnsSeen: 10, plucksOnOneLeg: 10, oneLegSteadyPct: 90,
    }).tip).toMatch(/Ridge/);
  });
});
