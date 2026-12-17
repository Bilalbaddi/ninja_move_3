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
  setFlood: vi.fn(),
}));

import { FLOOD_RAIN, createActivityEngine } from './activity';
import { setFlood, setRainLevel, speak, sfxDrum } from './audio';
import type { RawGameData } from './types';
import { computeMonsoonLaneL2Score } from './scoring';
import { driveMonsoon, type MonsoonDriveOptions } from '@/lib/monsoon-lane/monsoon-test-driver';
import { createMarchPerformer, type MarchPerformerOptions } from '@/lib/monsoon-lane/monsoon-march-body';
import { bodyFrame, type Performer } from '@/lib/monsoon-lane/monsoon-test-body';
import { MARCH, MarchTracker, type MarchBaseline } from '@/lib/monsoon-lane/monsoon-march';
import { MARCH_LEVEL1_SCRIPT, MARCH_LEVEL2_SCRIPT } from '@/lib/monsoon-lane/monsoon-march-round';
import { marchTakeaway } from '@/lib/monsoon-lane/monsoon-march-report';
import { measuredRowsFor } from '@/lib/isotropy/five-report-model';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import { getGameConfig } from '@/config/games';
import { seededRandom } from '@/lib/testing/noise';

/** A steady adult's step-test knee: well over the halfway line. */
const HIGH_KNEE = 0.7;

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
  return drive(createMarchPerformer({ kneeFrac: HIGH_KNEE, ...opts }), d);
}

function finiteEverywhere(v: unknown): boolean {
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(finiteEverywhere);
  if (v && typeof v === 'object') return Object.values(v).every(finiteEverywhere);
  return true;
}

/** The steps the performer takes in `sec` seconds of marching, one every `stepMs` from 0.7 s on. */
const stepsIn = (sec: number, stepMs = 600) => Math.floor((sec * 1000 - 700) / stepMs) + 1;

describe('Monsoon Lane · Level 2 script', () => {
  it('changes one thing from Level 1: the water line, from a quarter of the way to the hip to halfway', () => {
    expect(MARCH_LEVEL2_SCRIPT.level).toBe(2);
    expect(MARCH_LEVEL2_SCRIPT.levelName).toBe('Flooded Lane');
    expect(MARCH_LEVEL1_SCRIPT.lineFrac).toBe(0.25);
    expect(MARCH_LEVEL2_SCRIPT.lineFrac).toBe(0.5);
    // The pace and the two minutes stay the same.
    expect(MARCH_LEVEL2_SCRIPT.marchMs).toBe(MARCH_LEVEL1_SCRIPT.marchMs);
    expect(MARCH_LEVEL2_SCRIPT.marchMs).toBe(120000);
    expect(MARCH_LEVEL2_SCRIPT.stretchMs).toBe(MARCH_LEVEL1_SCRIPT.stretchMs);
  });

  it('tells the Flooded Lane story, and no line promises speed', () => {
    expect(MARCH_LEVEL2_SCRIPT.introCaption.line).toBe('The water rises, and the potholes hide.');
    const lines = [
      MARCH_LEVEL2_SCRIPT.introLine, MARCH_LEVEL2_SCRIPT.startLine, MARCH_LEVEL2_SCRIPT.endingLineAll, MARCH_LEVEL2_SCRIPT.endingLineSome,
      ...MARCH_LEVEL2_SCRIPT.storyLines.map(l => l.text),
    ];
    for (const l of lines) expect(l).not.toMatch(/\b(fast|faster|quick|quickly|hurry|race)\b/i);
    expect(MARCH_LEVEL2_SCRIPT.introLine).toMatch(/halfway/);
    for (const l of MARCH_LEVEL2_SCRIPT.storyLines) expect(l.atSec).toBeLessThan(120);
  });
});

describe('Monsoon Lane · Level 2 engine (march on the spot, knee-deep water)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('two minutes of high-knee marching: every step over the halfway line, twelve dry stretches, a clean run worth 120, labelled Level 2', () => {
    const { raw, cal, stages } = run();
    expect(cal).not.toBeNull();
    expect(stages.map(s => s.split(':')[0]).filter((s, i, a) => s !== a[i - 1])).toEqual(['intro', 'ready', 'march', 'ending']);
    expect(raw.gameId).toBe('monsoon-lane-l2');
    expect(raw.level).toBe(2);
    expect(raw.linePct).toBe(50);
    expect(raw.marchSec).toBe(120);
    expect(raw.marchTargetSec).toBe(120);
    expect(Math.abs(raw.steps - stepsIn(120))).toBeLessThanOrEqual(1);
    expect(raw.stepsCleared).toBe(raw.steps);
    expect(Math.abs(raw.stepsLeft - raw.stepsRight)).toBeLessThanOrEqual(1);
    expect(raw.splashes).toBe(0);
    expect(raw.stretchesFiled).toBe(12);
    expect(raw.dryStretches).toBe(12);
    expect(raw.cleanRun).toBe(1);
    expect(raw.baseScore).toBe(120);
    expect(raw.dryMeter).toBe(100);
    expect(raw.kneeLiftLeftPct).toBeGreaterThan(55);
    expect(raw.kneeLiftRightPct).toBeGreaterThan(55);
    expect(raw.rhythmCvPct).toBeLessThan(10);
    expect(raw.stepLog).toHaveLength(raw.steps);
    expect(finiteEverywhere(raw)).toBe(true);
    expect(sfxDrum).toHaveBeenCalledTimes(1);
  });

  it('the rain comes down harder and the drain gurgles while it plays, and both go back after', () => {
    run();
    expect(setRainLevel).toHaveBeenCalledWith(FLOOD_RAIN);
    expect(setFlood).toHaveBeenCalledWith(true);
    expect(vi.mocked(setFlood).mock.calls.at(-1)).toEqual([false]);
    expect(vi.mocked(setRainLevel).mock.calls.at(-1)).toEqual([0.45]);
  });

  it('stopping the round puts the sound back too', () => {
    const engine = createActivityEngine({
      startDetectionLoop: () => {}, stopDetectionLoop: () => {}, onHUDUpdate: () => {}, onPoseLost: () => {}, onComplete: () => {},
    });
    engine.stop();
    expect(vi.mocked(setFlood).mock.calls.at(-1)).toEqual([false]);
    expect(vi.mocked(setRainLevel).mock.calls.at(-1)).toEqual([0.45]);
  });

  it('speaks the flood story, the start and the ending', () => {
    run();
    const said = vi.mocked(speak).mock.calls.map(([text]) => text);
    expect(said).toContain(MARCH_LEVEL2_SCRIPT.introLine);
    expect(said).toContain(MARCH_LEVEL2_SCRIPT.startLine);
    for (const l of MARCH_LEVEL2_SCRIPT.storyLines) expect(said).toContain(l.text);
    expect(said).toContain(MARCH_LEVEL2_SCRIPT.endingLineAll);
  });

  it('a Level 1 knee lift (over the quarter line) stays under the halfway line: every step is a splash, said once a while, not every step', () => {
    const { raw } = run({ kneeFrac: 0.35 });
    expect(raw.steps).toBeGreaterThan(150);
    expect(raw.stepsCleared).toBe(0);
    expect(raw.lowKnee).toBe(raw.steps);
    expect(raw.lowKneeLeft + raw.lowKneeRight).toBe(raw.steps);
    expect(raw.cleanRun).toBe(0);
    expect(raw.dryMeter).toBe(0);
    // The knees still earn the steady points: only the knee share is lost.
    expect(raw.baseScore).toBe(48);
    const said = vi.mocked(speak).mock.calls.filter(([text]) => /^Splash! Lift your (left|right) knee/.test(text));
    // At most one correction every six seconds over the two minutes.
    expect(said.length).toBeLessThanOrEqual(21);
    expect(said.length).toBeGreaterThan(0);
  });

  it('a knee that stays under the water line is a splash, counted for that knee', () => {
    const low = [5, 6, 7, 8];
    const { raw } = run({ lowSteps: low, lowFrac: 0.3 });
    expect(raw.lowKnee).toBe(low.length);
    expect(raw.lowKneeLeft).toBe(2);
    expect(raw.lowKneeRight).toBe(2);
    expect(raw.splashes).toBe(low.length);
    expect(raw.stepsCleared).toBe(raw.steps - low.length);
    expect(raw.dryMeter).toBe(100 - 2 * low.length);
    expect(raw.cleanRun).toBe(0);
    expect(raw.dryStretches).toBe(11);
    expect(raw.stepLog.filter(s => !s.cleared).map(s => s.liftPct).every(p => p < 50)).toBe(true);
  });

  it('resting is never a splash, feet wandering off the spot are one, and a lurch is a stumble', () => {
    const rest = run({ rest: [40, 62] }).raw;
    expect(rest.splashes).toBe(0);
    expect(rest.restedStretches).toBeGreaterThanOrEqual(1);
    expect(rest.cleanRun).toBe(0);
    const wander = run({ wander: { ll: 0.45, from: 30, to: 36 } }).raw;
    expect(wander.offSpot).toBe(1);
    const lurch = run({ lurchAt: [50] }).raw;
    expect(lurch.stumbles).toBe(1);
    expect(lurch.offSpot).toBe(0);
  });

  it('a camera gap freezes the two minutes, and a pause keeps the march whole', () => {
    const gap = run({ gap: { at: 45, ms: 3000 } }).raw;
    expect(gap.marchSec).toBe(120);
    expect(gap.splashes).toBe(0);
    expect(gap.heldMs).toBeGreaterThan(2500);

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

  it('camera jitter at 15 and 30 frames a second: no false splash, no false step', () => {
    for (const [seed, frameMs] of [[4, 66], [5, 33], [6, 66]] as const) {
      const res = drive(jittery(createMarchPerformer({ kneeFrac: HIGH_KNEE }), 0.004, seed), { frameMs });
      expect(res.raw.splashes, `seed ${seed} at ${frameMs} ms`).toBe(0);
      expect(Math.abs(res.raw.steps - stepsIn(120)), `seed ${seed}`).toBeLessThanOrEqual(2);
      expect(res.raw.cleanRun).toBe(1);
    }
  });

  it('scores through the shared spine, and the report reads every row as Level 2', () => {
    const { raw } = run({ lowSteps: [3, 4], lowFrac: 0.3, lurchAt: [70] });
    const s = computeMonsoonLaneL2Score(raw, 40);
    expect(s.displayScore).toBeGreaterThan(0);
    const rec = raw as unknown as Record<string, unknown>;
    const rows = measuredRowsFor('monsoon-lane-l2', rec);
    expect(rows.find(r => r.label === 'Water line')?.value).toBe('Halfway from kneecap to hip, the clinic step-test height');
    expect(rows.find(r => r.label === 'Steps over the water line')?.value).toBe(`${raw.steps - 2} of ${raw.steps}`);
    expect(rows.find(r => r.label === 'Knee under the water line')?.value).toBe('2');
    expect(rows.find(r => r.label === 'Stumbles')?.value).toBe('1');
    expect(rows.find(r => r.label === 'Dry stretches')?.value).toBe('10 of 12');
    const take = marchTakeaway(2, rec);
    expect(take.headline).toBe(`${raw.steps - 2} of ${raw.steps} steps over the water line`);
    expect(take.tip).toBe('Lift each knee a little higher, over the water line.');
    const c = getGameConfig('monsoon-lane-l2');
    expect(c && scoreCardInputsFor(c, rec, 40)?.score).not.toBeNull();
  });

  it('a clean run points on to the High Tide', () => {
    const { raw } = run();
    const take = marchTakeaway(2, raw as unknown as Record<string, unknown>);
    expect(take.tip).toBe('Level 3 is the High Tide.');
    expect(take.stat?.note).toBe('Above the water line');
    expect(take.stat?.tone).toBe('good');
  });
});

describe('Monsoon Lane · Level 2 water line', () => {
  const LL = 0.25;
  const aspect = 720 / 1280;
  const stand = bodyFrame();
  const base: MarchBaseline = {
    LL, aspect, leftDir: 1,
    kneeDropL: stand[25].y - (stand[23].y + stand[24].y) / 2,
    kneeDropR: stand[26].y - (stand[23].y + stand[24].y) / 2,
    hipY: (stand[23].y + stand[24].y) / 2,
    trunk: Math.abs((stand[11].y + stand[12].y) / 2 - (stand[23].y + stand[24].y) / 2),
    relBase: 0, spotX: 0.5, hipTilt0: 0, lean0: 0, lineFrac: MARCH_LEVEL2_SCRIPT.lineFrac,
  };

  /** One knee lifted `f` of the way to the hip, the way the performer draws it, then down. */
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

  it('is drawn halfway up from the standing knee to the hip', () => {
    const tr = new MarchTracker(base);
    tr.step(0, stand);
    const hipY = base.hipY;
    const kneeY = (stand[25].y + stand[26].y) / 2;
    expect(tr.lineY).toBeCloseTo(kneeY - 0.5 * (kneeY - hipY), 6);
  });

  it('a knee at the line clears it; one clearly under it (a Level 1 lift) does not', () => {
    expect(liftOnce(new MarchTracker(base), 0.5, 0)?.cleared).toBe(true);
    expect(liftOnce(new MarchTracker(base), 0.36, 0)?.cleared).toBe(false);
    // The knee point's own jitter: within CLEAR_FRAC of the line still counts.
    expect(MARCH.CLEAR_FRAC * MARCH_LEVEL2_SCRIPT.lineFrac).toBeCloseTo(0.425, 4);
  });
});
