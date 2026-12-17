import { describe, expect, it } from 'vitest';
import { createActivityEngine, buildRawL3, SCRIPT } from './activity';
import { computeFsbL3Score } from './scoring';
import type { RawGameData } from './types';
import { createFsbCalibrationEngine, type FsbCalibration, type FsbFrameCallback } from '@/lib/four-stage/fsb-calibration';
import { createFsbPerformer, DEMO_FRAME, standingLandmarks, type FsbCue, type FsbPerformerOptions } from '@/lib/four-stage/fsb-test-body';
import { LINE_BREAK, LINE_CROSS, SET_GIVEUP_MS, type FsbHud, type FsbStage, type StanceResult } from '@/lib/four-stage/fsb-round';
import { armsCrossedRead, type Lm } from '@/lib/four-stage/fsb-geometry';
import {
  fsbL3AgeFactor, holdBandL3, preConditioned3D, scoreFsbL3, symmetryBand, symmetryIndex,
} from '@/lib/four-stage/fsb-scoring';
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
  armsSeen: (boolean | null)[];
  eyebrows: string[];
}

function drive(source: Source, opts: { fps?: number; maxMs?: number; age?: number; onTick?: (t: number, hud: FsbHud | null) => void } = {}): DriveResult {
  const fps = opts.fps ?? 30;
  let t = 1000;
  const now = () => t;
  const ctx = createFakeCanvasContext();
  let loop: FsbFrameCallback | null = null;
  let hud: FsbHud | null = null;
  const res: DriveResult = { raw: null, cal: null, stages: [], hud: null, messages: [], armsSeen: [], eyebrows: [] };
  const act = createActivityEngine({
    startDetectionLoop: cb => { loop = cb; },
    stopDetectionLoop: () => { loop = null; },
    onHUDUpdate: h => {
      hud = h;
      res.hud = h;
      if (res.stages[res.stages.length - 1] !== h.stage) res.stages.push(h.stage);
      if (res.messages[res.messages.length - 1] !== h.message) res.messages.push(h.message);
      if (res.armsSeen[res.armsSeen.length - 1] !== h.armsOk) res.armsSeen.push(h.armsOk);
      if (!res.eyebrows.includes(h.eyebrow)) res.eyebrows.push(h.eyebrow);
    },
    onComplete: r => { res.raw = r; },
  }, { now, voice: false }, { age: opts.age ?? 66 });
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
  const maxMs = opts.maxMs ?? 600000;
  const dt = 1000 / fps;
  while (t < maxMs && !res.raw) {
    t += dt;
    opts.onTick?.(t, hud);
    const h = hud as FsbHud | null;
    const lm = source({
      mode: res.cal ? 'play' : 'calib',
      stage: h ? h.stage : null,
      stance: h ? h.stance : null,
      now: t,
      turn: h ? h.turn : 0,
      front: h ? h.front : null,
    });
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

const POSE = { cx: 0.5, floorY: 0.89, stature: 0.76, aspect: DEMO_FRAME.w / DEMO_FRAME.h, feetGap: 0.05 };

// ───────────────────────────────────────────────────────────────────────────

describe('Four-Stage Balance · Level 3 · scoring tables (Build Spec B2 L3)', () => {
  it('bands the mean heel-to-toe hold on the Isotropy target edges, most 30', () => {
    expect(holdBandL3(30)).toBe(5);
    expect(holdBandL3(29.9)).toBe(4);
    expect(holdBandL3(24)).toBe(4);
    expect(holdBandL3(23.9)).toBe(3);
    expect(holdBandL3(18)).toBe(3);
    expect(holdBandL3(17.9)).toBe(2);
    expect(holdBandL3(12)).toBe(2);
    expect(holdBandL3(11.9)).toBe(1);
  });

  it('bands the limb symmetry index: ≥90 / 80–89 / 70–79 / 60–69 / ≤59', () => {
    expect(symmetryBand(100)).toBe(5);
    expect(symmetryBand(90)).toBe(5);
    expect(symmetryBand(89)).toBe(4);
    expect(symmetryBand(80)).toBe(4);
    expect(symmetryBand(79)).toBe(3);
    expect(symmetryBand(70)).toBe(3);
    expect(symmetryBand(69)).toBe(2);
    expect(symmetryBand(60)).toBe(2);
    expect(symmetryBand(59)).toBe(1);
    expect(symmetryBand(0)).toBe(1);
  });

  it('symmetry is the shorter hold over the longer, whole percent; nothing held is not measured', () => {
    expect(symmetryIndex(30, 18)).toBe(60);
    expect(symmetryIndex(18, 30)).toBe(60);
    expect(symmetryIndex(30, 30)).toBe(100);
    expect(symmetryIndex(0, 12)).toBe(0);
    expect(symmetryIndex(0, 0)).toBeNull();
  });

  it('reads the 3D matrix 60 / 25 / 15 exactly as Figure 6.2', () => {
    // Grid of x and y (max 85) …
    expect(preConditioned3D(5, 5, 1) - 3).toBe(85);
    expect(preConditioned3D(4, 3, 5) - 15).toBe(63);
    expect(preConditioned3D(2, 1, 5) - 15).toBe(29);
    expect(preConditioned3D(1, 1, 1)).toBe(20);
    expect(preConditioned3D(5, 5, 5)).toBe(100);
    // … to which the z band adds 15 · 12 · 9 · 6 · 3.
    expect([5, 4, 3, 2, 1].map(z => preConditioned3D(3, 3, z as 1 | 2 | 3 | 4 | 5) - preConditioned3D(3, 3, 1) + 3)).toEqual([15, 12, 9, 6, 3]);
  });

  it('uses the Timing age factors with 70+ at 1.47 (Charter Table 3.1)', () => {
    expect(fsbL3AgeFactor(30)).toBe(1);
    expect(fsbL3AgeFactor(44)).toBe(1.08);
    expect(fsbL3AgeFactor(55)).toBe(1.11);
    expect(fsbL3AgeFactor(66)).toBe(1.21);
    expect(fsbL3AgeFactor(74)).toBe(1.47);
  });

  it('the labelled example: 30 s left, 18 s right', () => {
    // Mean 24.0 (band 4), symmetry 60% (band 2), sway 0.4 (band 5): 48 + 25 + 6 = 79.
    const sc = scoreFsbL3(24, 0.4, 60, 66);
    expect(sc.preConditioned).toBe(79);
    expect(sc.conditioned).toBe(Math.min(100, Math.round(79 * 1.21)));
    expect(scoreFsbL3(30, 0.2, 100, 30).conditioned).toBe(100);
  });
});

describe('Four-Stage Balance · Level 3 · the arms-crossed reading', () => {
  it('reads arms crossed, arms by the sides, one arm dropped, and a wrist hidden under the other forearm', () => {
    expect(armsCrossedRead(standingLandmarks({ ...POSE, arms: 'crossed' }), POSE.aspect)).toBe('crossed');
    expect(armsCrossedRead(standingLandmarks({ ...POSE }), POSE.aspect)).toBe('open');
    expect(armsCrossedRead(standingLandmarks({ ...POSE, arms: 'rightDown' }), POSE.aspect)).toBe('open');
    expect(armsCrossedRead(standingLandmarks({ ...POSE, arms: 'crossed', hideWrist: true }), POSE.aspect)).toBe('crossed');
    expect(armsCrossedRead(standingLandmarks({ ...POSE, arms: 'rightDown', wall: 'right' }), POSE.aspect)).toBe('open');
  });
});

describe('Four-Stage Balance · Level 3 · the night show', () => {
  it('holds thirty beats with each foot in front: no second try, both feet held, the lanterns', () => {
    const res = drive(performer());
    const raw = res.raw!;
    expect(raw).not.toBeNull();
    expect(raw.holdsPlayed).toBe(2);
    expect(raw.leftFrontSec).toBe(30);
    expect(raw.rightFrontSec).toBe(30);
    expect(raw.leftFrontEnd).toBe('held');
    expect(raw.rightFrontEnd).toBe('held');
    expect(raw.leftFrontTry2Sec).toBeUndefined();
    expect(raw.meanHoldSec).toBe(30);
    expect(raw.symmetryPct).toBe(100);
    expect(raw.shorterFront).toBeUndefined();
    expect(raw.holdBand).toBe(5);
    expect(raw.swayBand).toBe(5);
    expect(raw.symmetryBand).toBe(5);
    expect(raw.baseScore).toBe(100);
    expect(raw.completed).toBe(1);
    expect(raw.ageFactor).toBe(1.21);
    expect(raw.results.map(r => [r.slot, r.front, r.tryNo])).toEqual([[0, 'left', 1], [1, 'right', 1]]);
    expect(res.hud!.completed).toBe(true);
    expect(res.hud!.holdSec).toBe(30);
    expect(res.stages.filter(s => s === 'hold').length).toBe(2);
    expect(res.stages[res.stages.length - 1]).toBe('ending');
    expect(res.messages).toContain(SCRIPT.slotLines![0].teach);
    expect(res.messages).toContain(SCRIPT.slotLines![1].teach);
    expect(res.messages).toContain(SCRIPT.doneAll);
  });

  it('the drum counts thirty beats in a hold', () => {
    let maxBeat = 0;
    drive(performer(), { onTick: (_t, hud) => { if (hud?.stage === 'hold') maxBeat = Math.max(maxBeat, hud.beat); } });
    expect(maxBeat).toBe(29);
  });

  it('holds with a noisy camera at 15 frames a second', () => {
    const res = drive(jittery(performer(), 0.0025, 7), { fps: 15 });
    expect(res.raw!.completed).toBe(1);
    expect(res.raw!.meanHoldSec).toBe(30);
  });

  it('a step out with the right foot in front: the round goes on to a second try of the right foot only, the better counts', () => {
    // Turn 1 is the right foot's first try; turn 2 its second, held.
    const res = drive(performer({ stepAtTurn: { 1: 18000 } }));
    const raw = res.raw!;
    expect(raw.holdsPlayed).toBe(3);
    expect(raw.rightFrontTry1End).toBe('foot');
    expect(raw.rightFrontTry1Sec!).toBeGreaterThanOrEqual(17.9);
    expect(raw.rightFrontTry1Sec!).toBeLessThanOrEqual(18.3);
    expect(raw.rightFrontTry2End).toBe('held');
    expect(raw.rightFrontSec).toBe(30);
    expect(raw.leftFrontTry2Sec).toBeUndefined();
    expect(raw.completed).toBe(1);
    expect(raw.symmetryPct).toBe(100);
    expect(res.messages).toContain(SCRIPT.slotLines![1].retryTeach);
  });

  it('the labelled example: 30 s with the left in front, 18 s with the right on both tries', () => {
    const res = drive(performer({ stepAtTurn: { 1: 18000, 2: 16000 } }));
    const raw = res.raw!;
    expect(raw.holdsPlayed).toBe(3);
    expect(raw.leftFrontSec).toBe(30);
    expect(raw.rightFrontSec!).toBeGreaterThanOrEqual(17.9);
    expect(raw.rightFrontSec!).toBeLessThanOrEqual(18.3);
    expect(raw.rightFrontTry2Sec!).toBeLessThan(raw.rightFrontTry1Sec!);
    expect(raw.shorterFront).toBe('right');
    expect(raw.symmetryPct).toBe(Math.round((raw.rightFrontSec! / 30) * 100));
    expect(raw.symmetryBand).toBe(2);
    expect(raw.meanHoldSec).toBe(Math.round(((30 + raw.rightFrontSec!) / 2) * 10) / 10);
    expect(raw.holdBand).toBe(4);
    expect(raw.completed).toBe(0);
  });

  it('the arms uncrossing ends a hold, and a second try follows', () => {
    const res = drive(performer({ uncrossAt: { 0: 12000 } }));
    const raw = res.raw!;
    expect(raw.leftFrontTry1End).toBe('arms');
    expect(raw.leftFrontTry1Sec!).toBeGreaterThanOrEqual(11.9);
    expect(raw.leftFrontTry1Sec!).toBeLessThanOrEqual(12.3);
    expect(raw.leftFrontTry2End).toBe('held');
    expect(raw.results.map(r => [r.slot, r.tryNo])).toEqual([[0, 1], [1, 1], [0, 2]]);
    expect(res.messages).toContain(LINE_BREAK.arms);
  });

  it('a hand reaching out to the wall ends a hold as a hand on the wall', () => {
    const res = drive(performer({ wallAtTurn: { 0: 9000 }, uncrossAt: { 2: 5000 } }));
    const raw = res.raw!;
    expect(raw.leftFrontTry1End).toBe('support');
    expect(raw.leftFrontTry1Sec!).toBeGreaterThanOrEqual(8.9);
    expect(raw.leftFrontTry1Sec!).toBeLessThanOrEqual(9.3);
    // The better of 9 s and 5 s.
    expect(raw.leftFrontSec).toBe(raw.leftFrontTry1Sec);
  });

  it('crossed forearms that hide a wrist still count as crossed', () => {
    const res = drive(performer({ hideWrist: true }));
    expect(res.raw!.completed).toBe(1);
    expect(res.raw!.settleResets).toBe(0);
  });

  it('the drum never starts until the arms are crossed: never crossing places nothing, and the round stops waiting', () => {
    const res = drive(performer({ neverCross: true }), { maxMs: 4 * SET_GIVEUP_MS });
    const raw = res.raw!;
    expect(res.messages).toContain(LINE_CROSS);
    expect(res.stages).not.toContain('hold');
    expect(raw.leftFrontEnd).toBe('notSet');
    expect(raw.rightFrontEnd).toBe('notSet');
    // Two holds never placed in a row: the player has stepped away, so the second tries are not waited for.
    expect(raw.holdsPlayed).toBe(2);
    expect(raw.baseScore).toBe(0);
    expect(raw.meanHoldSec).toBeUndefined();
    expect(raw.symmetryPct).toBeUndefined();
  });

  it('the arms not crossed shows in the HUD while setting, crossed once they are', () => {
    const res = drive(performer());
    expect(res.armsSeen).toContain(false);
    expect(res.armsSeen).toContain(true);
  });

  it('the camera losing the player for good ends that hold, and the round goes on', () => {
    const res = drive(performer({ goneAtTurn: { 1: 7000 } }));
    const raw = res.raw!;
    expect(raw.rightFrontTry1End).toBe('lost');
    expect(raw.leftFrontEnd).toBe('held');
  });

  it('a pause during a hold cancels only that hold, which starts again', () => {
    let paused = false;
    let resumed = false;
    const res = drive(performer(), {
      onTick: (_t, hud) => {
        const act = getPausableActivity();
        if (!paused && hud?.stage === 'hold' && hud.turn === 1 && hud.beat === 12 && act) { act.pause(); paused = true; }
        else if (paused && !resumed && act) { act.resume(); resumed = true; }
      },
    });
    expect(paused && resumed).toBe(true);
    expect(res.raw!.completed).toBe(1);
    expect(res.stages.filter(s => s === 'hold').length).toBe(3);
  });

  it('the eyebrow names the foot and the try', () => {
    const res = drive(performer({ stepAtTurn: { 0: 5000 } }));
    expect(res.raw!.leftFrontTry2End).toBe('held');
    expect(res.eyebrows).toEqual(['The Night Show', 'Left foot in front · Try 1 of 2', 'Right foot in front · Try 1 of 2', 'Left foot in front · Try 2 of 2']);
    expect(SCRIPT.slotNames).toEqual(['Left foot in front', 'Right foot in front']);
    expect(SCRIPT.holdSec).toBe(30);
    expect(SCRIPT.armsCrossed).toBe(true);
  });
});

describe('Four-Stage Balance · Level 3 · raw data and score', () => {
  const r = (slot: 0 | 1, tryNo: 1 | 2, held: boolean, sec: number, reason?: StanceResult['reason']): StanceResult => ({
    stance: 'heelToToe', held, sec, ...(reason ? { reason } : {}), excursions: 1, settleResets: 0, lostResets: 0,
    slot, tryNo, front: slot === 0 ? 'left' : 'right',
  });

  it('the better try of each foot counts, from turns alone', () => {
    const raw = buildRawL3({
      results: [r(0, 1, false, 14.2, 'foot'), r(1, 1, true, 30), r(0, 2, false, 21.6, 'arms')],
      stancesAttempted: 3, stancesHeld: 1, totalHeldSec: 65.8, excursions: 3, swayPer10s: 0.5, completed: false,
      elapsedSec: 150, pauseCount: 0, settleResets: 0, lostResets: 0,
    }, { age: 72 });
    expect(raw.leftFrontSec).toBe(21.6);
    expect(raw.leftFrontEnd).toBe('arms');
    expect(raw.leftFrontTry1Sec).toBe(14.2);
    expect(raw.rightFrontSec).toBe(30);
    expect(raw.meanHoldSec).toBe(25.8);
    expect(raw.symmetryPct).toBe(72);
    expect(raw.shorterFront).toBe('left');
    expect(raw.holdBand).toBe(4);
    expect(raw.symmetryBand).toBe(3);
    expect(raw.swayBand).toBe(5);
    expect(raw.preConditionedScore).toBe(48 + 25 + 9);
    expect(raw.ageFactor).toBe(1.47);
    expect(computeFsbL3Score(raw, 72).displayScore).toBe(100);
  });

  it('nothing read is never a score of 0', () => {
    const raw = buildRawL3({
      results: [r(0, 1, false, 0, 'notSet'), r(1, 1, false, 0, 'notSet')],
      stancesAttempted: 0, stancesHeld: 0, totalHeldSec: 0, excursions: 0, swayPer10s: null, completed: false,
      elapsedSec: 100, pauseCount: 0, settleResets: 0, lostResets: 0,
    }, { age: 66 });
    expect(raw.baseScore).toBe(0);
    expect(raw.meanHoldSec).toBeUndefined();
    expect(raw.symmetryPct).toBeUndefined();
    expect(raw.swayPer10s).toBeUndefined();
  });

  it('scores a finished run at the age given', () => {
    const res = drive(performer());
    const sc = computeFsbL3Score(res.raw!, 45);
    expect(sc.displayScore).toBe(100);
    expect(sc.ageFactor).toBe(1.08);
  });
});
