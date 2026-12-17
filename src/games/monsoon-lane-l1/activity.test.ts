import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/monsoon-lane/monsoon-audio', () => ({
  speak: vi.fn(() => true),
  cancelAllSpeech: vi.fn(),
  sfxAppear: vi.fn(),
  sfxDrum: vi.fn(),
  sfxStep: vi.fn(),
  sfxDry: vi.fn(),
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

import { createActivityEngine } from './activity';
import { sfxDrum, speak } from './audio';
import type { RawGameData } from './types';
import { computeMonsoonLaneL1Score } from './scoring';
import { driveMonsoon, type MonsoonDriveOptions } from '@/lib/monsoon-lane/monsoon-test-driver';
import { createMarchPerformer, type MarchPerformerOptions } from '@/lib/monsoon-lane/monsoon-march-body';
import { bodyFrame, type Performer } from '@/lib/monsoon-lane/monsoon-test-body';
import { MARCH, MarchTracker, type MarchBaseline } from '@/lib/monsoon-lane/monsoon-march';
import { MARCH_LEVEL1_SCRIPT } from '@/lib/monsoon-lane/monsoon-march-round';
import { marchMeasuredRows, marchTakeaway } from '@/lib/monsoon-lane/monsoon-march-report';
import { NOT_MEASURED } from '@/lib/monsoon-lane/monsoon-report';
import { measuredRowsFor } from '@/lib/isotropy/five-report-model';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import { getGameConfig } from '@/config/games';
import { seededRandom } from '@/lib/testing/noise';

/** The performer seen through a real camera: every landmark jitters (Gaussian, `sigma` of frame height). */
function jittery(p: Performer, sigma: number, seed: number): Performer {
  const r = seededRandom(seed);
  const g = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
  return { frame(i) { const f = p.frame(i); return f && f.map(l => ({ ...l, x: l.x + g() * sigma * (1280 / 720), y: l.y + g() * sigma })); } };
}

function drive(p: Performer, opts: MonsoonDriveOptions = {}) {
  const res = driveMonsoon<RawGameData>(cb => createActivityEngine(cb), p, opts);
  if (!res.raw) throw new Error(`round did not complete; calib: ${res.calibMessages.slice(-4).join(' | ')}; stages: ${res.stages.slice(-10).join(' ')}`);
  return { raw: res.raw, stages: res.stages, huds: res.huds, cal: res.cal };
}

function run(opts: MarchPerformerOptions = {}, d: MonsoonDriveOptions = {}) {
  return drive(createMarchPerformer(opts), d);
}

function finiteEverywhere(v: unknown): boolean {
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(finiteEverywhere);
  if (v && typeof v === 'object') return Object.values(v).every(finiteEverywhere);
  return true;
}

/** The steps the performer takes in `sec` seconds of marching, one every `stepMs` from 0.7 s on. */
const stepsIn = (sec: number, stepMs = 600) => Math.floor((sec * 1000 - 700) / stepMs) + 1;

describe('Monsoon Lane · Level 1 engine (march on the spot)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('two minutes of high, even marching: every step over the line, all twelve stretches dry, a clean run worth 120', () => {
    const { raw, cal, stages } = run();
    expect(cal).not.toBeNull();
    expect(stages.map(s => s.split(':')[0]).filter((s, i, a) => s !== a[i - 1])).toEqual(['intro', 'ready', 'march', 'ending']);
    expect(raw.gameId).toBe('monsoon-lane-l1');
    expect(raw.marchSec).toBe(120);
    expect(raw.marchTargetSec).toBe(120);
    expect(raw.linePct).toBe(25);
    expect(Math.abs(raw.steps - stepsIn(120))).toBeLessThanOrEqual(1);
    expect(raw.stepsCleared).toBe(raw.steps);
    expect(Math.abs(raw.stepsLeft - raw.stepsRight)).toBeLessThanOrEqual(1);
    expect(raw.splashes).toBe(0);
    expect(raw.stretchesFiled).toBe(12);
    expect(raw.dryStretches).toBe(12);
    expect(raw.restedStretches).toBe(0);
    expect(raw.cleanRun).toBe(1);
    expect(raw.baseScore).toBe(120);
    expect(raw.dryMeter).toBe(100);
    expect(raw.kneeLiftLeftPct).toBeGreaterThan(35);
    expect(raw.kneeLiftRightPct).toBeGreaterThan(35);
    expect(raw.cadenceSpm).toBeGreaterThan(95);
    expect(raw.cadenceSpm).toBeLessThan(105);
    expect(raw.stepIntervalSec).toBeCloseTo(0.6, 1);
    expect(raw.rhythmCvPct).toBeLessThan(10);
    expect(raw.first30Steps).toBeGreaterThan(40);
    expect(raw.last30Steps).toBeGreaterThan(40);
    expect(raw.trunkLeanDeg).toBeLessThan(5);
    expect(raw.hipHitchDeg).toBeLessThan(5);
    expect(raw.driftMaxPct).toBeLessThan(5);
    expect(raw.stepLog).toHaveLength(raw.steps);
    expect(raw.stepLog[0].foot).toBe('left');
    expect(raw.stepLog[1].foot).toBe('right');
    expect(finiteEverywhere(raw)).toBe(true);
    expect(sfxDrum).toHaveBeenCalledTimes(1);
  });

  it('the street lights come on one by one, one every ten seconds of marching', () => {
    const { huds } = run();
    const pips = huds.map(h => h.pips.length);
    for (let i = 1; i < pips.length; i++) expect(pips[i] - pips[i - 1]).toBeGreaterThanOrEqual(0);
    expect(pips[pips.length - 1]).toBe(12);
    expect(huds[huds.length - 1].allDry).toBe(true);
    expect(huds[huds.length - 1].dryKey).toBe(12);
  });

  it('nothing rewards speed: a slow, a comfortable and a brisk march all earn the full 120', () => {
    for (const stepMs of [1100, 600, 380]) {
      const { raw } = run({ stepMs });
      expect(raw.splashes, `step every ${stepMs} ms`).toBe(0);
      expect(raw.baseScore, `step every ${stepMs} ms`).toBe(120);
      expect(Math.abs(raw.steps - stepsIn(120, stepMs))).toBeLessThanOrEqual(1);
    }
  });

  it('a knee that stays under the water line is a splash, counted for that knee, and the voice does not nag every step', () => {
    const low = [5, 6, 7, 8, 9, 10];
    const { raw } = run({ lowSteps: low });
    expect(raw.lowKnee).toBe(low.length);
    expect(raw.lowKneeLeft).toBe(3);
    expect(raw.lowKneeRight).toBe(3);
    expect(raw.splashes).toBe(low.length);
    expect(raw.stepsCleared).toBe(raw.steps - low.length);
    expect(raw.dryMeter).toBe(100 - 2 * low.length);
    expect(raw.cleanRun).toBe(0);
    expect(raw.dryStretches).toBe(11);
    expect(raw.baseScore).toBeLessThan(120);
    expect(raw.baseScore).toBeGreaterThan(115);
    expect(raw.stepLog.filter(s => !s.cleared).map(s => s.liftPct).every(p => p < 25)).toBe(true);
    // Six low steps inside four seconds: one spoken correction per knee, not six.
    const said = vi.mocked(speak).mock.calls.filter(([text]) => /^Splash! Lift your (left|right) knee/.test(text));
    expect(said.length).toBe(1);
  });

  it('resting is never a splash: the stretches rested earn less, and a kind word says to march on when ready', () => {
    const { raw } = run({ rest: [40, 62] });
    expect(raw.splashes).toBe(0);
    expect(raw.restedStretches).toBeGreaterThanOrEqual(1);
    expect(raw.dryStretches).toBe(12);
    expect(raw.cleanRun).toBe(0);
    expect(raw.baseScore).toBeLessThan(110);
    expect(speak).toHaveBeenCalledWith(expect.stringMatching(/^March on when you are ready/), 'normal');
  });

  it('feet that wander off the spot are one splash, and coming back is praised, not punished', () => {
    const { raw } = run({ wander: { ll: 0.45, from: 30, to: 36 } });
    expect(raw.offSpot).toBe(1);
    expect(raw.splashes).toBe(raw.offSpot + raw.stumbles);
    expect(raw.driftMaxPct).toBeGreaterThan(30);
    expect(speak).toHaveBeenCalledWith(expect.stringMatching(/^Splash! Come back to your spot/), 'high');
    expect(speak).toHaveBeenCalledWith(expect.stringMatching(/^Back on your spot/), 'normal');
  });

  it('a sideways lurch of the hips is a stumble', () => {
    const { raw } = run({ lurchAt: [50] });
    expect(raw.stumbles).toBe(1);
    expect(raw.offSpot).toBe(0);
    expect(raw.splashLog[0].type).toBe('stumble');
  });

  it('tiring knees show in the first 30 seconds against the last 30', () => {
    const { raw } = run({ kneeFrac: 0.6, endKneeFrac: 0.3 });
    expect(raw.splashes).toBe(0);
    expect((raw.first30KneePct as number) - (raw.last30KneePct as number)).toBeGreaterThan(15);
    expect(marchTakeaway(1, raw as unknown as Record<string, unknown>).tip).toMatch(/last half minute/);
  });

  it('an uneven rhythm reads as uneven', () => {
    const { raw } = run({ uneven: 0.45 });
    expect(raw.rhythmCvPct).toBeGreaterThan(20);
    expect(marchMeasuredRows(1, raw as unknown as Record<string, unknown>).find(r => r.label === 'Step rhythm')?.value).toMatch(/^Uneven/);
  });

  it('trunk lean while lifting is read', () => {
    const { raw } = run({ leanDeg: 10 });
    expect(raw.trunkLeanDeg).toBeGreaterThan(6);
  });

  it('a camera gap freezes the two minutes: only marching the camera saw counts, and no step is judged across it', () => {
    const { raw } = run({ gap: { at: 45, ms: 3000 } });
    expect(raw.marchSec).toBe(120);
    expect(raw.splashes).toBe(0);
    expect(raw.heldMs).toBeGreaterThan(2500);
    expect(raw.cleanRun).toBe(1);
  });

  it('a pause in the middle of the march keeps the march whole', () => {
    let paused = false;
    let resumed = false;
    let pausedAt = 0;
    const { raw } = run({}, {
      hook: ({ hud, t, engine }) => {
        if (!paused && hud.stage === 'march' && hud.crossing === 4) {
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
    expect(raw.marchSec).toBe(120);
    expect(raw.stretchesFiled).toBe(12);
    expect(raw.pauseCount).toBe(1);
    expect(raw.splashes).toBe(0);
  });

  it('a player who never marches still gets home after two minutes, with nothing made up', () => {
    const still: Performer = { frame: () => bodyFrame() };
    const { raw } = drive(still);
    expect(raw.marchSec).toBe(120);
    expect(raw.steps).toBe(0);
    expect(raw.splashes).toBe(0);
    expect(raw.baseScore).toBe(0);
    expect(raw.restedStretches).toBe(12);
    expect(raw.kneeLiftPct).toBeUndefined();
    expect(raw.rhythmCvPct).toBeUndefined();
    const rows = marchMeasuredRows(1, raw as unknown as Record<string, unknown>);
    expect(rows.find(r => r.label === 'Knee lift, typical')?.value).toBe(NOT_MEASURED);
    expect(rows.find(r => r.label === 'Steps in two minutes')?.value).toBe('0');
  });

  it('camera jitter at 15 and 30 frames a second: no false splash, no false step', () => {
    for (const [seed, frameMs] of [[1, 66], [2, 33], [3, 66]] as const) {
      const res = drive(jittery(createMarchPerformer(), 0.004, seed), { frameMs });
      expect(res.raw.splashes, `seed ${seed} at ${frameMs} ms`).toBe(0);
      expect(Math.abs(res.raw.steps - stepsIn(120)), `seed ${seed}`).toBeLessThanOrEqual(2);
      expect(res.raw.cleanRun).toBe(1);
    }
  });

  it('camera jitter while resting makes no phantom steps', () => {
    const still: Performer = { frame: () => bodyFrame() };
    const res = drive(jittery(still, 0.004, 9), { frameMs: 33 });
    expect(res.raw.steps).toBe(0);
    expect(res.raw.splashes).toBe(0);
  });

  it('scores through the shared spine, and the report reads every row', () => {
    const { raw } = run({ lowSteps: [3, 4], lurchAt: [70] });
    const s = computeMonsoonLaneL1Score(raw, 40);
    expect(s.displayScore).toBeGreaterThan(0);
    const rec = raw as unknown as Record<string, unknown>;
    const rows = measuredRowsFor('monsoon-lane-l1', rec);
    expect(rows.find(r => r.label === 'Water line')?.value).toBe('A quarter of the way from kneecap to hip');
    expect(rows.find(r => r.label === 'Steps over the water line')?.value).toBe(`${raw.steps - 2} of ${raw.steps}`);
    expect(rows.find(r => r.label === 'Knee under the water line')?.value).toBe('2');
    expect(rows.find(r => r.label === 'Stumbles')?.value).toBe('1');
    expect(rows.find(r => r.label === 'Dry stretches')?.value).toBe('10 of 12');
    const take = marchTakeaway(1, rec);
    expect(take.headline).toBe(`${raw.steps - 2} of ${raw.steps} steps over the water line`);
    expect(take.tip).toBe('Lift each knee a little higher, over the water line.');
    const c = getGameConfig('monsoon-lane-l1');
    expect(c && scoreCardInputsFor(c, rec, 40)?.score).not.toBeNull();
  });
});

describe('Monsoon Lane · Level 1 water line', () => {
  const LL = 0.25;
  const aspect = 720 / 1280;
  const stand = bodyFrame();
  const base: MarchBaseline = {
    LL, aspect, leftDir: 1,
    kneeDropL: stand[25].y - (stand[23].y + stand[24].y) / 2,
    kneeDropR: stand[26].y - (stand[23].y + stand[24].y) / 2,
    hipY: (stand[23].y + stand[24].y) / 2,
    trunk: Math.abs((stand[11].y + stand[12].y) / 2 - (stand[23].y + stand[24].y) / 2),
    relBase: 0, spotX: 0.5, hipTilt0: 0, lean0: 0, lineFrac: MARCH_LEVEL1_SCRIPT.lineFrac,
  };

  /** One knee lifted `f` of the way to the hip, the way the performer draws it, for `ms`, then down. */
  function liftOnce(tracker: MarchTracker, f: number, t0: number): { cleared: boolean; peak: number } | null {
    let found: { cleared: boolean; peak: number } | null = null;
    for (let t = t0; t < t0 + 1400; t += 33) {
      const u = Math.min(1, Math.max(0, (t - t0) / 450));
      const up = t - t0 < 450 ? f * Math.sin(Math.PI * u) : 0;
      const pts = bodyFrame({ liftL: up * 0.5 });
      pts[25] = { ...pts[25], y: pts[23].y + 0.5 * LL * (1 - up) };
      for (const e of tracker.step(t, pts)) if (e.kind === 'step') found = { cleared: e.step.cleared, peak: e.step.peakFrac };
    }
    return found;
  }

  it('is drawn a quarter of the way up from the standing knee to the hip', () => {
    const tr = new MarchTracker(base);
    tr.step(0, stand);
    const hipY = base.hipY;
    const kneeY = (stand[25].y + stand[26].y) / 2;
    expect(tr.lineY).toBeCloseTo(kneeY - 0.25 * (kneeY - hipY), 6);
  });

  it('a knee at the line clears it; one clearly under it does not', () => {
    expect(liftOnce(new MarchTracker(base), 0.26, 0)?.cleared).toBe(true);
    expect(liftOnce(new MarchTracker(base), 0.18, 0)?.cleared).toBe(false);
    // The knee point's own jitter: within CLEAR_FRAC of the line still counts.
    expect(MARCH.CLEAR_FRAC * MARCH_LEVEL1_SCRIPT.lineFrac).toBeCloseTo(0.2125, 4);
  });

  it('a shuffle that barely lifts is not a step at all', () => {
    expect(liftOnce(new MarchTracker(base), 0.06, 0)).toBeNull();
  });

  it('holds the line when the player drifts a little toward the phone (the body grows on the screen)', () => {
    const tr = new MarchTracker(base);
    // Ten percent bigger, standing a little lower on the screen: the knees standing still read as standing.
    const near = bodyFrame({ LL: LL * 1.1, floorY: 0.9 });
    for (let t = 0; t < 8000; t += 33) tr.step(t, near);
    expect(Math.abs(tr.legs.left.frac)).toBeLessThan(0.05);
    expect(Math.abs(tr.legs.right.frac)).toBeLessThan(0.05);
  });
});
