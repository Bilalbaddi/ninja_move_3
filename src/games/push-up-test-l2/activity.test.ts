import { describe, expect, it } from 'vitest';
import { buildRawL2, createActivityEngine } from './activity';
import { computePushUpL2Score } from './scoring';
import type { RawGameData } from './types';
import { createPuCalibrationEngine, type PuCalibration, type PuFrameCallback } from '@/lib/push-up/pu-calibration';
import {
  FLOOR_CHECK_LABELS, MSG_F_BODY, MSG_F_HANDS, MSG_F_KNEES, MSG_F_ROTATE, MSG_F_SIDE_ON, MSG_F_STRAIGHT, evaluateFloorGate,
} from '@/lib/push-up/pu-floor-calibration';
import { createMatPerformer, DEMO_FRAME, matLandmarks, type MatBody, type MatPerformerInput, type MatPerformerOptions } from '@/lib/push-up/pu-mat-body';
import { BREAK_DEG, FLOOR_REST_END_MS, type PuHud, type PuRoundSummary, type PuStage } from '@/lib/push-up/pu-round';
import { kneeBand, kneeRangeFor, scorePushUpL2 } from '@/lib/push-up/pu-scoring';
import { FULL_FRAME, bodyLineDeg, elbowAngleDeg, hipOffLine, type Lm } from '@/lib/push-up/pu-geometry';
import { getPausableActivity } from '@/lib/game/pause-contract';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { seededRandom } from '@/lib/testing/noise';

type Source = (cue: MatPerformerInput) => Lm[] | null;

interface DriveResult {
  raw: RawGameData | null;
  cal: PuCalibration | null;
  stages: PuStage[];
  hud: PuHud | null;
  messages: string[];
  setAt: number | null;
  endAt: number | null;
}

function drive(source: Source, opts: { fps?: number; maxMs?: number; age?: number; gender?: string; onTick?: (t: number, hud: PuHud | null) => void } = {}): DriveResult {
  const fps = opts.fps ?? 30;
  let t = 1000;
  const now = () => t;
  const ctx = createFakeCanvasContext();
  let loop: PuFrameCallback | null = null;
  let hud: PuHud | null = null;
  const res: DriveResult = { raw: null, cal: null, stages: [], hud: null, messages: [], setAt: null, endAt: null };
  const act = createActivityEngine({
    startDetectionLoop: cb => { loop = cb; },
    stopDetectionLoop: () => { loop = null; },
    onHUDUpdate: h => {
      hud = h;
      res.hud = h;
      if (res.stages[res.stages.length - 1] !== h.stage) {
        res.stages.push(h.stage);
        if (h.stage === 'set') res.setAt = t;
        if (h.stage === 'bas') res.endAt = t;
      }
      if (res.messages[res.messages.length - 1] !== h.message) res.messages.push(h.message);
    },
    onComplete: r => { res.raw = r; },
  }, { now, voice: false }, { age: opts.age ?? 45, gender: opts.gender ?? 'female' });
  const calib = createPuCalibrationEngine({
    startDetectionLoop: cb => { loop = cb; },
    stopDetectionLoop: () => { loop = null; },
    onChecklistUpdate: () => {},
    onProgressUpdate: () => {},
    onMessageUpdate: () => {},
    onTimeout: () => {},
    onLocked: () => {},
    onComplete: c => { res.cal = c; act.startGame(c); },
  }, { now, voice: false, posture: 'floor' });
  calib.start();
  const maxMs = opts.maxMs ?? 300000;
  const dt = 1000 / fps;
  while (t < maxMs && !res.raw) {
    t += dt;
    opts.onTick?.(t, hud);
    const h = hud as PuHud | null;
    const lm = source({ mode: res.cal ? 'play' : 'calib', stage: h ? h.stage : null, now: t });
    const cb = loop as PuFrameCallback | null;
    cb?.(lm, ctx, DEMO_FRAME.w, DEMO_FRAME.h);
  }
  return res;
}

function performer(opts: MatPerformerOptions = {}): Source {
  const p = createMatPerformer(opts);
  return cue => p.frame(cue);
}

function jittery(src: Source, sigma: number, seed: number): Source {
  const r = seededRandom(seed);
  const g = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
  return cue => {
    const lm = src(cue);
    return lm ? lm.map(l => ({ ...l, x: l.x + g() * sigma, y: l.y + g() * sigma })) : lm;
  };
}

const A = DEMO_FRAME.w / DEMO_FRAME.h;
const BODY: MatBody = { aspect: A, facing: -1, near: 'left', kneeX: 0.7, floorY: 0.8, TR: 0.24 };

describe('Push-up camera check on the mat (knee push-up)', () => {
  it('passes every check kneeling side-on, hands under the shoulders, arms and body straight', () => {
    const g = evaluateFloorGate(matLandmarks(BODY, { elbowDeg: 166 }), A, FULL_FRAME);
    expect(g.checks).toEqual(FLOOR_CHECK_LABELS.map(() => true));
    expect(g.side).toBe('left');
  });

  it('works with the head either way', () => {
    const g = evaluateFloorGate(matLandmarks({ ...BODY, facing: 1, near: 'right', kneeX: 0.3 }, { elbowDeg: 166 }), A, FULL_FRAME);
    expect(g.checks).toEqual(FLOOR_CHECK_LABELS.map(() => true));
    expect(g.side).toBe('right');
  });

  it('asks for the phone on its side when the picture is upright', () => {
    const g = evaluateFloorGate(matLandmarks(BODY, { elbowDeg: 166 }), 720 / 1280, FULL_FRAME);
    expect(g.checks[0]).toBe(false);
    expect(g.message).toBe(MSG_F_ROTATE);
  });

  it('asks the player to turn side-on when they face the phone', () => {
    const g = evaluateFloorGate(matLandmarks(BODY, { elbowDeg: 166, frontOn: true }), A, FULL_FRAME);
    expect(g.checks[2]).toBe(false);
    expect(g.message).toBe(MSG_F_SIDE_ON);
  });

  it('kneeling up is not the push-up position', () => {
    const g = evaluateFloorGate(matLandmarks(BODY, { elbowDeg: 170, kneelUp: true }), A, FULL_FRAME);
    expect(g.checks[4]).toBe(false);
    expect(g.message).toBe(MSG_F_HANDS);
  });

  it('on the toes, asks for the knees on the mat', () => {
    const g = evaluateFloorGate(matLandmarks(BODY, { elbowDeg: 166, onToes: true }), A, FULL_FRAME);
    expect(g.checks[5]).toBe(false);
    expect(g.message).toBe(MSG_F_KNEES);
  });

  it('asks for straight arms when the elbows are bent', () => {
    const g = evaluateFloorGate(matLandmarks(BODY, { elbowDeg: 120 }), A, FULL_FRAME);
    expect(g.checks[6]).toBe(false);
    expect(g.message).toBe(MSG_F_STRAIGHT);
  });

  it('asks for a straight line from head to knees when the hips sag or pike', () => {
    for (const hipDeg of [35, -35]) {
      const g = evaluateFloorGate(matLandmarks(BODY, { elbowDeg: 166, hipDeg }), A, FULL_FRAME);
      expect(g.checks[7]).toBe(false);
      expect(g.message).toBe(MSG_F_BODY);
    }
  });

  it('the performer reads back the elbow angle, the body line and which way the hips went', () => {
    for (const e of [160, 130, 100, 85]) {
      const lm = matLandmarks(BODY, { elbowDeg: e });
      expect(elbowAngleDeg(lm, A, 'left')).toBeCloseTo(e, 0);
      expect(bodyLineDeg(lm, A, 'left', 'knee')).toBeGreaterThan(178);
    }
    const sag = matLandmarks(BODY, { elbowDeg: 120, hipDeg: 30 });
    expect(bodyLineDeg(sag, A, 'left', 'knee')).toBeCloseTo(150, 0);
    expect(hipOffLine(sag, A, 'left', 'knee')).toBeGreaterThan(0);
    expect(hipOffLine(matLandmarks(BODY, { elbowDeg: 120, hipDeg: -30 }), A, 'left', 'knee')).toBeLessThan(0);
  });
});

describe('Push-up scoring, Level 2 (Code X p.160, CSEP women)', () => {
  it('bands the knee push-ups on the CSEP edges', () => {
    expect([30, 21, 20, 15, 14, 9, 8, 5, 4, 0].map(kneeBand)).toEqual([5, 5, 4, 4, 3, 3, 2, 2, 1, 1]);
  });

  it('scores on the 2D matrix and conditions by 1.00 / 1.21 / 1.54 / 1.54 / 1.88, capped at 100', () => {
    // 12 (band 3, 60) and depth 100% (band 5, 100): 0.7 × 60 + 0.3 × 100 = 72.
    expect(scorePushUpL2(12, 12, 12, 30)!.conditioned).toBe(72);
    expect(scorePushUpL2(12, 12, 12, 45)!.ageFactor).toBe(1.21);
    expect(scorePushUpL2(12, 12, 12, 45)!.conditioned).toBe(87);
    expect(scorePushUpL2(12, 12, 12, 55)!.ageFactor).toBe(1.54);
    expect(scorePushUpL2(12, 12, 12, 65)!.ageFactor).toBe(1.54);
    expect(scorePushUpL2(12, 12, 12, 72)!.ageFactor).toBe(1.88);
    expect(scorePushUpL2(12, 12, 12, 72)!.conditioned).toBe(100);
    expect(scorePushUpL2(0, 0, 0, 45)).toBeNull();
  });

  it('reads the published women\'s rows only (20–29, 40–49, 60–69)', () => {
    expect(kneeRangeFor(45)).toMatchObject({ lo: 5, hi: 14 });
    expect(kneeRangeFor(25)).toMatchObject({ lo: 10, hi: 20 });
    expect(kneeRangeFor(62)).toMatchObject({ lo: 2, hi: 11 });
    expect(kneeRangeFor(35)).toBeNull();
  });
});

describe('Push-up Test · Level 2 round (on the mat)', () => {
  it('runs intro → show → ready → count → set → bas → ending and counts the push-ups to a right angle', () => {
    const res = drive(performer({ reps: 10, shallowEvery: 4 }));
    expect(res.cal?.posture).toBe('floor');
    expect(res.cal?.via).toBe('knee');
    expect(res.stages).toEqual(['intro', 'show', 'ready', 'count', 'set', 'bas', 'ending']);
    const raw = res.raw!;
    expect(raw.setCompleted).toBe(1);
    expect(raw.endedBy).toBe('rest');
    // 10 push-ups: #4 and #8 shallow.
    expect(raw.shallowPushUps).toBe(2);
    expect(raw.kneePushUps).toBe(8);
    expect(raw.allPushUps).toBe(10);
    expect(raw.reached90).toBe(8);
    expect(raw.depthPct).toBe(80);
    expect(raw.armUsed).toBe('left');
    expect(raw.bodyReadTo).toBe('knee');
    expect(raw.elbowReadPct).toBeGreaterThan(95);
    expect(raw.countBand).toBe(2);
    expect(raw.depthBand).toBe(4);
    expect(raw.normSex).toBe('W');
    expect(raw.baseScore).toBe(raw.conditioned);
    expect(raw.enduranceOpen).toBe(0);
    expect(raw.tvtWeight).toBe(1);
  });

  it('a rest ends the set: no push-up moving for the rest time', () => {
    const res = drive(performer({ reps: 4, period: 2.4 }));
    const lastRepEnds = res.setAt! + 4 * 2400;
    expect(res.endAt! - lastRepEnds).toBeGreaterThanOrEqual(FLOOR_REST_END_MS - 400);
    expect(res.endAt! - lastRepEnds).toBeLessThan(FLOOR_REST_END_MS + 1500);
    expect(res.raw!.kneePushUps).toBe(4);
    expect(res.raw!.endedBy).toBe('rest');
  });

  it('a slow, steady player (3.5 s a push-up) is not cut off between push-ups', () => {
    const res = drive(performer({ reps: 6, period: 3.5 }));
    expect(res.raw!.kneePushUps).toBe(6);
    expect(res.raw!.endedBy).toBe('rest');
  });

  it('the hips sagging out of the line end the set at that push-up, which does not count', () => {
    const res = drive(performer({ reps: 5, end: 'sag' }));
    const raw = res.raw!;
    expect(raw.endedBy).toBe('bodyLine');
    expect(raw.breakKind).toBe('sag');
    expect(raw.kneePushUps).toBe(5);
    expect(raw.allPushUps).toBe(5);
    expect(raw.formBreaks).toBe(1);
    // It ended during the sixth push-up, not a rest later.
    expect(res.endAt! - res.setAt!).toBeLessThan(5 * 2400 + 2400);
    expect(res.messages.some(m => m.includes('hips dropped'))).toBe(true);
  });

  it('the hips piking up end the set too', () => {
    const res = drive(performer({ reps: 3, end: 'pike' }));
    expect(res.raw!.endedBy).toBe('bodyLine');
    expect(res.raw!.breakKind).toBe('pike');
    expect(res.raw!.kneePushUps).toBe(3);
  });

  it('sitting back on the heels is a rest', () => {
    const res = drive(performer({ reps: 4, end: 'sitBack' }));
    expect(res.raw!.endedBy).toBe('rest');
    expect(res.raw!.satBack).toBe(1);
    expect(res.raw!.kneePushUps).toBe(4);
    expect(res.endAt! - (res.setAt! + 4 * 2400)).toBeLessThan(2500);
  });

  it('kneeling up off the hands ends the set', () => {
    const res = drive(performer({ reps: 5, end: 'up' }));
    expect(res.raw!.endedBy).toBe('up');
    expect(res.raw!.kneePushUps).toBe(5);
  });

  it('a body that wobbles a little (under the warning) is never cut off', () => {
    const res = drive(performer({ reps: 10, wobbleDeg: 9 }));
    expect(res.raw!.endedBy).toBe('rest');
    expect(res.raw!.kneePushUps).toBe(10);
  });

  it(`a sag of ${BREAK_DEG - 6}° warns but does not end the set`, () => {
    const res = drive(performer({ reps: 8, wobbleDeg: BREAK_DEG - 6 }));
    expect(res.raw!.endedBy).toBe('rest');
    expect(res.raw!.kneePushUps).toBe(8);
    expect(res.messages.some(m => m.includes('straight line'))).toBe(true);
  });

  it('works with the head the other way', () => {
    const res = drive(performer({ reps: 6, facing: 1 }));
    expect(res.raw!.armUsed).toBe('right');
    expect(res.raw!.kneePushUps).toBe(6);
  });

  it('no push-up at all: the set ends, nothing is measured, no score', () => {
    const res = drive(performer({ reps: 0 }));
    const raw = res.raw!;
    expect(raw.setCompleted).toBe(1);
    expect(raw.allPushUps).toBe(0);
    expect(raw.depthPct).toBeUndefined();
    expect(raw.conditioned).toBeUndefined();
    expect(raw.baseScore).toBe(0);
    expect(computePushUpL2Score(raw, 45)).toBeNull();
  });

  it('never seen ready: the round ends as not ready', () => {
    const p = createMatPerformer();
    const res = drive(cue => (cue.mode === 'calib' ? p.frame(cue) : matLandmarks(p.body, { elbowDeg: 170, kneelUp: true })));
    expect(res.raw!.setCompleted).toBe(0);
    expect(res.raw!.endedBy).toBe('notReady');
    expect(res.raw!.baseScore).toBe(0);
  });

  it('the arm out of sight for a moment loses at most the push-up under way', () => {
    const res = drive(performer({ reps: 8, lostAt: { at: 7300, ms: 1200 } }));
    expect(res.raw!.kneePushUps).toBeGreaterThanOrEqual(6);
    expect(res.raw!.armLostSec).toBeGreaterThan(1);
  });

  it('a pause in the set stops every timer and the set goes on after it', () => {
    let pausedAt: number | null = null;
    let resumed = false;
    let offset = 0;
    const p = createMatPerformer({ reps: 8 });
    const src: Source = cue => (pausedAt !== null && !resumed ? p.frame({ ...cue, now: pausedAt - offset }) : p.frame({ ...cue, now: cue.now - offset }));
    const res = drive(src, {
      onTick: (t, h) => {
        if (pausedAt === null && h?.stage === 'set' && h.dands >= 3) {
          pausedAt = t;
          getPausableActivity()?.pause();
        }
        if (pausedAt !== null && !resumed && t >= pausedAt + FLOOR_REST_END_MS * 3) {
          resumed = true;
          offset = t - pausedAt;
          getPausableActivity()?.resume();
        }
      },
    });
    expect(res.raw!.pauseCount).toBe(1);
    expect(res.raw!.setCompleted).toBe(1);
    expect(res.raw!.endedBy).toBe('rest');
    expect(res.raw!.kneePushUps).toBeGreaterThanOrEqual(7);
  });

  it('holds up under camera jitter: counts within one of the truth, and never breaks the line by itself', () => {
    for (const seed of [1, 2, 3, 4]) {
      const res = drive(jittery(performer({ reps: 12 }), 0.003, seed));
      expect(Math.abs(res.raw!.kneePushUps - 12)).toBeLessThanOrEqual(1);
      expect(res.raw!.endedBy).toBe('rest');
    }
  });

  it('a man playing the women\'s standard is scored, with no women\'s range put on him', () => {
    const res = drive(performer({ reps: 6 }), { gender: 'male', age: 45 });
    expect(res.raw!.normSex).toBe('M');
    expect(res.raw!.kneePushUps).toBe(6);
  });

  it('buildRawL2 leaves the score out when the set did not run', () => {
    const s: PuRoundSummary = {
      side: 'left', facing: -1, completed: false, endedBy: 'notReady', elapsedSec: 52, setSec: null,
      tally: { dands: 0, shallow: 0, bent: 0, shortTops: 0, deepest: null, straightest: null }, all: 0, deep: 0,
      elbowReadShare: null, bodyReadShare: null, lostSec: 0, restAngle: 166, topDeg: 151, restBody: 179, via: 'knee', pauseCount: 0, events: [],
      posture: 'floor', support: 'knees', breakKind: null, satBack: false,
    };
    const raw = buildRawL2(s, { age: 45, gender: 'female' });
    expect(raw.setSec).toBeUndefined();
    expect(raw.depthPct).toBeUndefined();
    expect(raw.baseScore).toBe(0);
  });
});
