import { describe, expect, it } from 'vitest';
import { createActivityEngine, buildRawL2, SCRIPT } from './activity';
import { computeFsbL2Score } from './scoring';
import type { RawGameData } from './types';
import { createFsbCalibrationEngine, type FsbCalibration, type FsbFrameCallback } from '@/lib/four-stage/fsb-calibration';
import { createFsbPerformer, DEMO_FRAME, type FsbCue, type FsbPerformerOptions } from '@/lib/four-stage/fsb-test-body';
import { SET_GIVEUP_MS, type FsbHud, type FsbStage, type StanceResult } from '@/lib/four-stage/fsb-round';
import { trackingUnsureRelaxed, type Lm } from '@/lib/four-stage/fsb-geometry';
import { fsbL2AgeFactor, scoreFsbL2, secondsBandL2, sppbPoints } from '@/lib/four-stage/fsb-scoring';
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
  }, { now, voice: false }, { age: opts.age ?? 68 });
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
  const maxMs = opts.maxMs ?? 300000;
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

describe('Four-Stage Balance · Level 2 · scoring tables (Build Spec B2 L2)', () => {
  it('bands seconds held across all four stages on the published edges, most 40', () => {
    expect(secondsBandL2(40)).toBe(5);
    expect(secondsBandL2(39.9)).toBe(4);
    expect(secondsBandL2(35)).toBe(4);
    expect(secondsBandL2(34.9)).toBe(3);
    expect(secondsBandL2(30)).toBe(3);
    expect(secondsBandL2(29.9)).toBe(2);
    expect(secondsBandL2(20)).toBe(2);
    expect(secondsBandL2(19.9)).toBe(1);
  });

  it('uses the Timing age factors with 70+ held at 1.21 (Charter Table 3.3)', () => {
    expect(fsbL2AgeFactor(30)).toBe(1);
    expect(fsbL2AgeFactor(44)).toBe(1.08);
    expect(fsbL2AgeFactor(52)).toBe(1.11);
    expect(fsbL2AgeFactor(66)).toBe(1.21);
    expect(fsbL2AgeFactor(81)).toBe(1.21);
  });

  it('reads the 2D matrix 70 / 30 and caps at 100', () => {
    // 37.2 s (band 4) with 1.4 per 10 s (band 3): 0.7·80 + 0.3·60 = 74; × 1.21 = 89.5 → 90.
    expect(scoreFsbL2(37.2, 1.4, 68).preConditioned).toBe(74);
    expect(scoreFsbL2(37.2, 1.4, 68).conditioned).toBe(90);
    expect(scoreFsbL2(40, 0.3, 25).conditioned).toBe(100);
    expect(scoreFsbL2(8, 5, 25).preConditioned).toBe(20);
  });

  it('SPPB points from the first three positions: heel to toe 10 s is 2, 3–9.9 s is 1', () => {
    expect(sppbPoints(10, 10, 10)).toBe(4);
    expect(sppbPoints(10, 10, 6)).toBe(3);
    expect(sppbPoints(10, 10, 2)).toBe(2);
  });
});

describe('Four-Stage Balance · Level 2 · up on the low rope', () => {
  it('holds all four stances for ten beats: 40 s, stage 4, the garland', () => {
    const res = drive(performer());
    const raw = res.raw!;
    expect(raw).not.toBeNull();
    expect(raw.sideBySideEnd).toBe('held');
    expect(raw.halfForwardEnd).toBe('held');
    expect(raw.heelToToeEnd).toBe('held');
    expect(raw.oneLegEnd).toBe('held');
    expect(raw.totalHeldSec).toBe(40);
    expect(raw.stageReached).toBe(4);
    expect(raw.stancesHeld).toBe(4);
    expect(raw.sppbPoints).toBe(4);
    expect(raw.secondsBand).toBe(5);
    expect(raw.swayBand).toBe(5);
    expect(raw.baseScore).toBe(100);
    expect(raw.completed).toBe(1);
    expect(raw.ageFactor).toBe(1.21);
    expect(res.hud!.completed).toBe(true);
    expect(res.stages.filter(s => s === 'hold').length).toBe(4);
    expect(res.stages[res.stages.length - 1]).toBe('ending');
    expect(raw.results.map(r => r.settleResets + r.lostResets)).toEqual([0, 0, 0, 0]);
  });

  it('holds all four with a noisy camera at 15 frames a second', () => {
    const res = drive(jittery(performer(), 0.0025, 11), { fps: 15 });
    expect(res.raw!.completed).toBe(1);
    expect(res.raw!.totalHeldSec).toBe(40);
  });

  it('a step out of heel to toe ends the round: one leg is not tried', () => {
    const res = drive(performer({ stepAt: { heelToToe: 6000 } }));
    const raw = res.raw!;
    expect(raw.heelToToeEnd).toBe('foot');
    expect(raw.heelToToeSec!).toBeGreaterThanOrEqual(5.9);
    expect(raw.heelToToeSec!).toBeLessThanOrEqual(6.3);
    expect(raw.oneLegSec).toBeUndefined();
    expect(raw.stageReached).toBe(2);
    expect(raw.sppbPoints).toBe(3);
    expect(raw.secondsBand).toBe(secondsBandL2(raw.totalHeldSec));
    expect(raw.totalHeldSec).toBeLessThan(30);
    expect(raw.completed).toBe(0);
  });

  it('the raised foot coming down ends the one-leg stance', () => {
    const res = drive(performer({ stepAt: { oneLeg: 7000 } }));
    const raw = res.raw!;
    expect(raw.oneLegEnd).toBe('down');
    expect(raw.oneLegSec!).toBeGreaterThanOrEqual(6.9);
    expect(raw.oneLegSec!).toBeLessThanOrEqual(7.4);
    expect(raw.stageReached).toBe(3);
    expect(raw.sppbPoints).toBe(4);
    expect(raw.secondsBand).toBe(4);
    expect(res.messages).toContain('Your foot came down. That is alright, rest a moment.');
  });

  it('a hop on the standing foot ends the one-leg stance as a foot moved', () => {
    const res = drive(performer({ hopAt: 5000 }));
    expect(res.raw!.oneLegEnd).toBe('foot');
    expect(res.raw!.oneLegSec!).toBeGreaterThanOrEqual(4.9);
    expect(res.raw!.oneLegSec!).toBeLessThanOrEqual(5.4);
  });

  it('the foot down in the very first moment is still getting set: the hold starts again', () => {
    const res = drive(performer({ stepAt: { oneLeg: 500 } }));
    const last = res.raw!.results[3];
    expect(last.settleResets).toBe(2);
    expect(last.reason).toBe('down');
    expect(last.sec).toBeLessThan(1);
  });

  it('a leg hidden behind the other does not lose the player in heel to toe or one leg', () => {
    const res = drive(performer({ hideRight: ['heelToToe', 'oneLeg'] }));
    const raw = res.raw!;
    expect(raw.completed).toBe(1);
    expect(raw.lostResets).toBe(0);
    expect(res.messages).not.toContain('Step back into the picture.');
  });

  it('the relaxed reading still needs at least one knee and one ankle seen', () => {
    const lm = createFsbPerformer().frame({ mode: 'calib', stage: null, stance: null, now: 0 }) as Lm[];
    expect(trackingUnsureRelaxed(lm)).toBe(false);
    const oneHidden = lm.map((l, i) => (i === 26 || i === 28 ? { ...l, visibility: 0.2 } : l));
    expect(trackingUnsureRelaxed(oneHidden)).toBe(false);
    const bothAnkles = lm.map((l, i) => (i === 27 || i === 28 ? { ...l, visibility: 0.2 } : l));
    expect(trackingUnsureRelaxed(bothAnkles)).toBe(true);
  });

  it('staying heel to toe is never read as one leg: the front foot showing lower is not a lift', () => {
    const res = drive(performer({ stayHeelToToe: true }), { maxMs: 160000 + SET_GIVEUP_MS });
    const raw = res.raw!;
    expect(raw.heelToToeEnd).toBe('held');
    expect(raw.oneLegEnd).toBe('notSet');
    expect(raw.oneLegSec).toBe(0);
    expect(raw.stageReached).toBe(3);
    expect(raw.totalHeldSec).toBe(30);
    expect(raw.secondsBand).toBe(3);
  });

  it('a pause during the one-leg hold cancels only that hold, which starts again', () => {
    let paused = false;
    let resumed = false;
    const res = drive(performer(), {
      onTick: (_t, hud) => {
        const act = getPausableActivity();
        if (!paused && hud?.stage === 'hold' && hud.stance === 'oneLeg' && hud.beat === 3 && act) { act.pause(); paused = true; }
        else if (paused && !resumed && act) { act.resume(); resumed = true; }
      },
    });
    expect(paused && resumed).toBe(true);
    expect(res.raw!.completed).toBe(1);
    expect(res.stages.filter(s => s === 'hold').length).toBe(5);
  });

  it('teaches each stance in the low-rope words', () => {
    const res = drive(performer());
    expect(res.messages).toContain(SCRIPT.lines!.heelToToe!.teach);
    expect(res.messages).toContain(SCRIPT.lines!.oneLeg!.teach);
    expect(res.messages).toContain(SCRIPT.doneAll);
    expect(SCRIPT.stances).toEqual(['sideBySide', 'halfForward', 'heelToToe', 'oneLeg']);
  });
});

describe('Four-Stage Balance · Level 2 · raw data and score', () => {
  const r = (stance: StanceResult['stance'], held: boolean, sec: number, reason?: StanceResult['reason']): StanceResult => ({
    stance, held, sec, ...(reason ? { reason } : {}), excursions: 0, settleResets: 0, lostResets: 0,
  });

  it('stage reached counts the stances held from the first', () => {
    const raw = buildRawL2({
      results: [r('sideBySide', true, 10), r('halfForward', true, 10), r('heelToToe', false, 4.2, 'foot')],
      stancesAttempted: 3, stancesHeld: 2, totalHeldSec: 24.2, excursions: 2, swayPer10s: 0.8, completed: false,
      elapsedSec: 70, pauseCount: 0, settleResets: 0, lostResets: 0,
    }, { age: 70 });
    expect(raw.stageReached).toBe(2);
    expect(raw.heelToToeEnd).toBe('foot');
    expect(raw.oneLegSec).toBeUndefined();
    expect(raw.sppbPoints).toBe(3);
    expect(raw.secondsBand).toBe(2);
    expect(raw.swayBand).toBe(4);
    expect(raw.preConditionedScore).toBe(0.7 * 40 + 0.3 * 80);
  });

  it('nothing read is never a score of 0', () => {
    const raw = buildRawL2({
      results: [r('sideBySide', false, 0, 'notSet')],
      stancesAttempted: 0, stancesHeld: 0, totalHeldSec: 0, excursions: 0, swayPer10s: null, completed: false,
      elapsedSec: 50, pauseCount: 0, settleResets: 0, lostResets: 0,
    }, { age: 70 });
    expect(raw.baseScore).toBe(0);
    expect(raw.swayPer10s).toBeUndefined();
    expect(raw.secondsBand).toBeUndefined();
  });

  it('scores a finished run at the age given', () => {
    const res = drive(performer());
    const sc = computeFsbL2Score(res.raw!, 45);
    expect(sc.displayScore).toBe(100);
    expect(sc.ageFactor).toBe(1.08);
  });
});
