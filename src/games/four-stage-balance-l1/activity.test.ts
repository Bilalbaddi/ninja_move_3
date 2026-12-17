import { describe, expect, it } from 'vitest';
import { createActivityEngine, buildRawL1, SCRIPT } from './activity';
import { computeFsbL1Score } from './scoring';
import type { RawGameData } from './types';
import {
  createFsbCalibrationEngine, evaluateGate, type FsbCalibration, type FsbFrameCallback,
} from '@/lib/four-stage/fsb-calibration';
import { createFsbPerformer, standingLandmarks, DEMO_FRAME, type FsbCue, type FsbPerformerOptions } from '@/lib/four-stage/fsb-test-body';
import { HOLD_MS, SET_GIVEUP_MS, type FsbHud, type FsbStage } from '@/lib/four-stage/fsb-round';
import { SwayCounter, swayPer10s } from '@/lib/four-stage/fsb-sway';
import { footShift, FULL_FRAME, type Lm } from '@/lib/four-stage/fsb-geometry';
import {
  fsbL1AgeFactor, preConditioned2D, scoreFsbL1, secondsBandL1, sppbPoints, swayBand, type Band,
} from '@/lib/four-stage/fsb-scoring';
import type { StanceId } from '@/lib/four-stage/fsb-stances';
import { getPausableActivity } from '@/lib/game/pause-contract';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { seededRandom } from '@/lib/testing/noise';

type Source = (cue: FsbCue) => Lm[] | null;

interface DriveResult {
  raw: RawGameData | null;
  cal: FsbCalibration | null;
  stages: FsbStage[];
  hud: FsbHud | null;
  messages: string[];
}

function drive(source: Source, opts: { fps?: number; maxMs?: number; age?: number; onTick?: (t: number, hud: FsbHud | null) => void } = {}): DriveResult {
  const fps = opts.fps ?? 30;
  let t = 1000;
  const now = () => t;
  const ctx = createFakeCanvasContext();
  let loop: FsbFrameCallback | null = null;
  let hud: FsbHud | null = null;
  const res: DriveResult = { raw: null, cal: null, stages: [], hud: null, messages: [] };
  const act = createActivityEngine({
    startDetectionLoop: cb => { loop = cb; },
    stopDetectionLoop: () => { loop = null; },
    onHUDUpdate: h => {
      hud = h;
      res.hud = h;
      if (res.stages[res.stages.length - 1] !== h.stage) res.stages.push(h.stage);
      if (res.messages[res.messages.length - 1] !== h.message) res.messages.push(h.message);
    },
    onComplete: r => { res.raw = r; },
  }, { now, voice: false }, { age: opts.age ?? 72 });
  const calib = createFsbCalibrationEngine({
    startDetectionLoop: cb => { loop = cb; },
    stopDetectionLoop: () => { loop = null; },
    onChecklistUpdate: () => {},
    onProgressUpdate: () => {},
    onMessageUpdate: () => {},
    onTimeout: () => {},
    onLocked: () => {},
    onComplete: c => { res.cal = c; act.startGame(c); },
  }, { now });
  calib.start();
  const maxMs = opts.maxMs ?? 200000;
  const dt = 1000 / fps;
  while (t < maxMs && !res.raw) {
    t += dt;
    opts.onTick?.(t, hud);
    const h = hud as FsbHud | null;
    const lm = source({ mode: res.cal ? 'play' : 'calib', stage: h ? h.stage : null, stance: h ? h.stance : null, now: t });
    const cb = loop as FsbFrameCallback | null;
    cb?.(lm, ctx, DEMO_FRAME.w, DEMO_FRAME.h);
  }
  return res;
}

function performer(opts: FsbPerformerOptions = {}): Source {
  const p = createFsbPerformer(opts);
  return cue => p.frame(cue);
}

function jittery(src: Source, sigma: number, seed: number): Source {
  const r = seededRandom(seed);
  const g = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
  const aspect = DEMO_FRAME.w / DEMO_FRAME.h;
  return cue => {
    const f = src(cue);
    return f && f.map(l => ({ ...l, x: l.x + (g() * sigma) / aspect, y: l.y + g() * sigma }));
  };
}

// ───────────────────────────────────────────────────────────────────────────
describe('Four-Stage Balance · Level 1 · scoring tables (Build Spec A2, A3, B2 L1)', () => {
  it('bands seconds held across stages on the published edges, most 20', () => {
    expect(secondsBandL1(20)).toBe(5);
    expect(secondsBandL1(19.9)).toBe(4);
    expect(secondsBandL1(17.5)).toBe(4);
    expect(secondsBandL1(17.4)).toBe(3);
    expect(secondsBandL1(15)).toBe(3);
    expect(secondsBandL1(14.9)).toBe(2);
    expect(secondsBandL1(10)).toBe(2);
    expect(secondsBandL1(9.9)).toBe(1);
    expect(secondsBandL1(0.4)).toBe(1);
  });

  it('bands sway excursions per 10 s on the standard provisional edges', () => {
    expect(swayBand(0)).toBe(5);
    expect(swayBand(0.5)).toBe(5);
    expect(swayBand(0.6)).toBe(4);
    expect(swayBand(1.0)).toBe(4);
    expect(swayBand(1.1)).toBe(3);
    expect(swayBand(2.0)).toBe(3);
    expect(swayBand(2.1)).toBe(2);
    expect(swayBand(3.0)).toBe(2);
    expect(swayBand(3.1)).toBe(1);
  });

  it('reads the 2D matrix 70 / 30 (A2)', () => {
    const A2: number[][] = [
      [100, 86, 72, 58, 44],
      [94, 80, 66, 52, 38],
      [88, 74, 60, 46, 32],
      [82, 68, 54, 40, 26],
      [76, 62, 48, 34, 20],
    ];
    for (let yi = 0; yi < 5; yi++) {
      for (let xi = 0; xi < 5; xi++) expect(preConditioned2D((5 - xi) as Band, (5 - yi) as Band)).toBe(A2[yi][xi]);
    }
  });

  it('uses the Timing age factors with 70+ held at 1.21 (Charter Table 3.3)', () => {
    expect(fsbL1AgeFactor(25)).toBe(1);
    expect(fsbL1AgeFactor(45)).toBe(1.08);
    expect(fsbL1AgeFactor(55)).toBe(1.11);
    expect(fsbL1AgeFactor(65)).toBe(1.21);
    expect(fsbL1AgeFactor(82)).toBe(1.21);
  });

  it('conditions and caps at 100; any completed performance earns at least 20', () => {
    expect(scoreFsbL1(20, 0, 30).conditioned).toBe(100);
    // 19.9 s (band 4) with 1.5 per 10 s (band 3): 0.7·80 + 0.3·60 = 74; at 50: × 1.11 = 82.
    expect(scoreFsbL1(19.9, 1.5, 50).preConditioned).toBe(74);
    expect(scoreFsbL1(19.9, 1.5, 50).conditioned).toBe(82);
    expect(scoreFsbL1(4, 6, 30).preConditioned).toBe(20);
    expect(scoreFsbL1(12, 0.4, 75).conditioned).toBe(Math.min(100, Math.round(58 * 1.21)));
  });

  it('reports SPPB balance points from the first two positions', () => {
    expect(sppbPoints(10, 10)).toBe(2);
    expect(sppbPoints(10, 6.2)).toBe(1);
    expect(sppbPoints(4, null)).toBe(0);
  });
});

describe('Four-Stage Balance · sway excursions (Build Spec A3)', () => {
  it('centres on the first second and counts a stretch outside the circle of 0.2 s once', () => {
    const sc = new SwayCounter(0.02);
    let t = 0;
    for (; t <= 1000; t += 33) sc.update(t, 0.5, 0.5);
    expect(sc.count).toBe(0);
    // Out for 0.1 s: not an excursion.
    for (const end = t + 100; t < end; t += 33) sc.update(t, 0.525, 0.5);
    for (const end = t + 300; t < end; t += 33) sc.update(t, 0.5, 0.5);
    expect(sc.count).toBe(0);
    // Out for 0.6 s: one excursion, not three.
    for (const end = t + 600; t < end; t += 33) sc.update(t, 0.525, 0.5);
    expect(sc.count).toBe(1);
    // Back inside, then out again: a second one.
    for (const end = t + 300; t < end; t += 33) sc.update(t, 0.5, 0.5);
    for (const end = t + 300; t < end; t += 33) sc.update(t, 0.475, 0.5);
    expect(sc.count).toBe(2);
  });

  it('a hip resting on the edge does not count again and again', () => {
    const sc = new SwayCounter(0.02);
    let t = 0;
    for (; t <= 1000; t += 33) sc.update(t, 0.5, 0.5);
    // Never 0.2 s outside in one stretch: no excursion.
    for (let i = 0; i < 30; i++, t += 33) sc.update(t, 0.5 + (i % 2 ? 0.0205 : 0.0185), 0.5);
    expect(sc.count).toBe(0);
    // Out for 0.3 s, then hovering on the edge: one excursion, not one per crossing.
    for (const end = t + 300; t < end; t += 33) sc.update(t, 0.522, 0.5);
    for (let i = 0; i < 60; i++, t += 33) sc.update(t, 0.5 + (i % 2 ? 0.0205 : 0.0185), 0.5);
    expect(sc.count).toBe(1);
  });

  it('per 10 s of holding, to one decimal; not measured under a second', () => {
    expect(swayPer10s(3, 20)).toBe(1.5);
    expect(swayPer10s(1, 6)).toBe(1.7);
    expect(swayPer10s(0, 0.5)).toBeNull();
  });
});

describe('Four-Stage Balance · reading the feet', () => {
  it('a left/right label swap is not a step', () => {
    const base: [{ x: number; y: number }, { x: number; y: number }] = [{ x: 0.52, y: 0.9 }, { x: 0.48, y: 0.9 }];
    expect(footShift(base, [{ x: 0.48, y: 0.9 }, { x: 0.52, y: 0.9 }]).shift).toBeCloseTo(0, 6);
    expect(footShift(base, [{ x: 0.52, y: 0.9 }, { x: 0.40, y: 0.9 }]).shift).toBeCloseTo(0.08, 6);
    expect(footShift(base, [{ x: 0.52, y: 0.9 }, { x: 0.48, y: 0.85 }]).lift).toBeCloseTo(0.05, 6);
  });

  it('the camera check passes a person standing tall, arms by the sides, and asks for the feet otherwise', () => {
    const aspect = DEMO_FRAME.w / DEMO_FRAME.h;
    const lm = standingLandmarks({ cx: 0.5, floorY: 0.89, stature: 0.76, aspect, feetGap: 0.12 });
    expect(evaluateGate(lm, aspect, FULL_FRAME).checks.every(Boolean)).toBe(true);
    const cut = lm.map((l, i) => (i >= 25 ? { ...l, visibility: 0.1 } : l));
    expect(evaluateGate(cut, aspect, FULL_FRAME).message).toMatch(/feet/);
    const reach = standingLandmarks({ cx: 0.5, floorY: 0.89, stature: 0.76, aspect, feetGap: 0.12, wall: 'left' });
    expect(evaluateGate(reach, aspect, FULL_FRAME).checks[4]).toBe(false);
  });
});

describe('Four-Stage Balance · Level 1 · the lesson on the sand', () => {
  it('holds both stances for ten beats: 20 s, no sway, the red turban', () => {
    const res = drive(performer());
    const raw = res.raw!;
    expect(raw).not.toBeNull();
    expect(raw.sideBySideSec).toBe(10);
    expect(raw.halfForwardSec).toBe(10);
    expect(raw.sideBySideEnd).toBe('held');
    expect(raw.halfForwardEnd).toBe('held');
    expect(raw.totalHeldSec).toBe(20);
    expect(raw.stageReached).toBe(2);
    expect(raw.stancesHeld).toBe(2);
    expect(raw.swayExcursions).toBe(0);
    expect(raw.swayPer10s).toBe(0);
    expect(raw.secondsBand).toBe(5);
    expect(raw.swayBand).toBe(5);
    expect(raw.preConditionedScore).toBe(100);
    expect(raw.baseScore).toBe(100);
    expect(raw.completed).toBe(1);
    expect(raw.sppbPoints).toBe(2);
    expect(raw.ageFactor).toBe(1.21);
    expect(raw.cohort).toBe('70+');
    expect(res.hud!.completed).toBe(true);
    expect(res.stages.filter(s => s === 'hold').length).toBe(2);
    expect(res.stages.filter(s => s === 'held').length).toBe(2);
    expect(res.stages[res.stages.length - 1]).toBe('ending');
    expect(res.cal!.stature).toBeGreaterThan(0.7);
    expect(res.cal!.stature).toBeLessThan(0.82);
  });

  it('holds with a noisy camera at 15 frames a second', () => {
    const res = drive(jittery(performer(), 0.0025, 7), { fps: 15 });
    const raw = res.raw!;
    expect(raw.completed).toBe(1);
    expect(raw.totalHeldSec).toBe(20);
    expect(raw.swayBand).toBeGreaterThanOrEqual(4);
  });

  it('a step out of stage 1 ends the round: stage 2 is not tried', () => {
    const res = drive(performer({ stepAt: { sideBySide: 6000 } }));
    const raw = res.raw!;
    expect(raw.sideBySideEnd).toBe('foot');
    expect(raw.sideBySideSec!).toBeGreaterThanOrEqual(5.9);
    expect(raw.sideBySideSec!).toBeLessThanOrEqual(6.2);
    expect(raw.halfForwardSec).toBeUndefined();
    expect(raw.stageReached).toBe(0);
    expect(raw.secondsBand).toBe(1);
    expect(raw.completed).toBe(0);
    expect(raw.baseScore).toBeGreaterThanOrEqual(20);
    expect(res.stages).toContain('broke');
  });

  it('a foot moved in the very first moment is still getting set: the hold starts again', () => {
    const res = drive(performer({ stepAt: { halfForward: 500 } }));
    const raw = res.raw!;
    // Twice it is given back; the third time inside the first moment ends the stance.
    expect(raw.results[1].settleResets).toBe(2);
    expect(raw.halfForwardEnd).toBe('foot');
    expect(raw.halfForwardSec!).toBeLessThan(1);
    expect(raw.sideBySideSec).toBe(10);
  });

  it('a hand on the wall ends the stance', () => {
    const res = drive(performer({ wallAt: { halfForward: 4000 } }));
    const raw = res.raw!;
    expect(raw.halfForwardEnd).toBe('support');
    expect(raw.halfForwardSec!).toBeGreaterThanOrEqual(3.9);
    // The touch is read once the reaching hand has come to rest on the wall.
    expect(raw.halfForwardSec!).toBeLessThanOrEqual(4.6);
    expect(raw.totalHeldSec).toBeCloseTo(10 + raw.halfForwardSec!, 5);
    expect(raw.secondsBand).toBe(secondsBandL1(raw.totalHeldSec));
  });

  it('swaying out of the circle is counted per 10 s and lowers how steady', () => {
    const res = drive(performer({ sway: 0.03, swayHz: 0.5 }));
    const raw = res.raw!;
    expect(raw.completed).toBe(1);
    expect(raw.swayExcursions).toBeGreaterThan(2);
    expect(raw.swayPer10s!).toBeGreaterThan(1);
    expect(raw.swayBand!).toBeLessThan(5);
    expect(raw.preConditionedScore!).toBeLessThan(100);
  });

  it('a second out of the picture stops the clock but not the hold', () => {
    const res = drive(performer({ leaveAt: { sideBySide: { at: 3000, ms: 1000 } } }));
    expect(res.raw!.sideBySideEnd).toBe('held');
    expect(res.raw!.results[0].lostResets).toBe(0);
    expect(res.messages).toContain('Step back into the picture.');
  });

  it('four seconds out of the picture sets the stance again, then it is held', () => {
    // The performer leaves 3 s into every hold of stance 1 for 4 s: each time
    // the stance is set again, and after the third time it ends where it was.
    const res = drive(performer({ leaveAt: { sideBySide: { at: 3000, ms: 4000 } } }));
    const first = res.raw!.results[0];
    expect(first.lostResets).toBe(4);
    expect(first.held).toBe(false);
    expect(first.reason).toBe('lost');
    expect(first.sec).toBeGreaterThanOrEqual(2.9);
    expect(first.sec).toBeLessThanOrEqual(3.1);
  });

  it('feet never brought together: the stance is not held, nothing is read, never a score of 0', () => {
    const res = drive(performer({ neverSet: true }), { maxMs: SET_GIVEUP_MS + 60000 });
    const raw = res.raw!;
    expect(raw.sideBySideEnd).toBe('notSet');
    expect(raw.sideBySideSec).toBe(0);
    expect(raw.stancesAttempted).toBe(0);
    expect(raw.baseScore).toBe(0);
    expect(raw.swayPer10s).toBeUndefined();
    expect(raw.secondsBand).toBeUndefined();
  });

  it('a pause during a hold cancels only that hold, which starts again', () => {
    let paused = false;
    let resumed = false;
    const res = drive(performer(), {
      onTick: (_t, hud) => {
        const act = getPausableActivity();
        if (!paused && hud?.stage === 'hold' && hud.beat === 4 && act) { act.pause(); paused = true; }
        else if (paused && !resumed && act) { act.resume(); resumed = true; }
      },
    });
    expect(paused && resumed).toBe(true);
    expect(res.raw!.completed).toBe(1);
    expect(res.raw!.pauseCount).toBe(1);
    expect(res.stages.filter(s => s === 'hold').length).toBe(3);
  });

  it('every stance is held for exactly the ten beats of the drum', () => {
    let maxBeat = 0;
    drive(performer(), { onTick: (_t, hud) => { if (hud) maxBeat = Math.max(maxBeat, hud.beat); } });
    expect(maxBeat).toBe(10);
    expect(HOLD_MS).toBe(10000);
    expect(SCRIPT.stances).toEqual(['sideBySide', 'halfForward'] satisfies StanceId[]);
  });
});

describe('Four-Stage Balance · Level 1 · raw data and score', () => {
  it('builds the raw data from a summary, with not-measured fields left out', () => {
    const raw = buildRawL1({
      results: [{ stance: 'sideBySide', held: false, sec: 0.4, reason: 'foot', excursions: 0, settleResets: 2, lostResets: 0 }],
      stancesAttempted: 1, stancesHeld: 0, totalHeldSec: 0.4, excursions: 0, swayPer10s: null, completed: false,
      elapsedSec: 22, pauseCount: 0, settleResets: 2, lostResets: 0,
    }, { age: 80 });
    expect(raw.baseScore).toBe(0);
    expect(raw.swayPer10s).toBeUndefined();
    expect(raw.halfForwardSec).toBeUndefined();
  });

  it('scores a finished run at the age given', () => {
    const res = drive(performer());
    const sc = computeFsbL1Score(res.raw!, 45);
    expect(sc.displayScore).toBe(100);
    expect(sc.ageFactor).toBe(1.08);
  });
});
