import { describe, expect, it } from 'vitest';
import { buildRawL1, createActivityEngine } from './activity';
import { computePushUpL1Score } from './scoring';
import type { RawGameData } from './types';
import {
  CHECK_LABELS, MSG_BODY, MSG_HANDS, MSG_ROTATE, MSG_SIDE_ON, MSG_STRAIGHT, createPuCalibrationEngine, evaluateGate,
  type PuCalibration, type PuFrameCallback,
} from '@/lib/push-up/pu-calibration';
import { createPuPerformer, DEMO_FRAME, wallLandmarks, type PuPerformerInput, type PuPerformerOptions, type WallBody } from '@/lib/push-up/pu-test-body';
import { REST_END_MS, type PuHud, type PuStage, type PuRoundSummary } from '@/lib/push-up/pu-round';
import { DandCounter, DEPTH_DEG } from '@/lib/push-up/pu-counter';
import { depthPct, scorePushUpL1, wallBand, depthBand } from '@/lib/push-up/pu-scoring';
import { FULL_FRAME, elbowAngleDeg, bodyLineDeg, type Lm } from '@/lib/push-up/pu-geometry';
import { getPausableActivity } from '@/lib/game/pause-contract';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { seededRandom } from '@/lib/testing/noise';

type Source = (cue: PuPerformerInput) => Lm[] | null;

interface DriveResult {
  raw: RawGameData | null;
  cal: PuCalibration | null;
  stages: PuStage[];
  hud: PuHud | null;
  messages: string[];
  setAt: number | null;
  endAt: number | null;
}

function drive(source: Source, opts: { fps?: number; maxMs?: number; age?: number; onTick?: (t: number, hud: PuHud | null) => void } = {}): DriveResult {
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
  }, { now, voice: false }, { age: opts.age ?? 76 });
  const calib = createPuCalibrationEngine({
    startDetectionLoop: cb => { loop = cb; },
    stopDetectionLoop: () => { loop = null; },
    onChecklistUpdate: () => {},
    onProgressUpdate: () => {},
    onMessageUpdate: () => {},
    onTimeout: () => {},
    onLocked: () => {},
    onComplete: c => { res.cal = c; act.startGame(c); },
  }, { now, voice: false });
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

function performer(opts: PuPerformerOptions = {}): Source {
  const p = createPuPerformer(opts);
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
const BODY: WallBody = { aspect: A, facing: -1, near: 'left', ankleX: 0.57, ankleY: 0.9, TR: 0.2 };

describe('Push-up camera check (wall push-up)', () => {
  it('passes every check for a player side-on at the wall, hands on it, arms and body straight', () => {
    const g = evaluateGate(wallLandmarks(BODY, { elbowDeg: 166 }), A, FULL_FRAME);
    expect(g.checks).toEqual(CHECK_LABELS.map(() => true));
    expect(g.side).toBe('left');
  });

  it('works facing either way', () => {
    const g = evaluateGate(wallLandmarks({ ...BODY, facing: 1, near: 'right', ankleX: 0.43 }, { elbowDeg: 166 }), A, FULL_FRAME);
    expect(g.checks).toEqual(CHECK_LABELS.map(() => true));
    expect(g.side).toBe('right');
  });

  it('asks for the phone on its side when the picture is upright', () => {
    const g = evaluateGate(wallLandmarks({ ...BODY, aspect: 720 / 1280 }, { elbowDeg: 166 }), 720 / 1280, FULL_FRAME);
    expect(g.checks[0]).toBe(false);
    expect(g.message).toBe(MSG_ROTATE);
  });

  it('asks the player to turn side-on when they face the phone', () => {
    const g = evaluateGate(wallLandmarks(BODY, { elbowDeg: 166, frontOn: true }), A, FULL_FRAME);
    expect(g.checks[2]).toBe(false);
    expect(g.message).toBe(MSG_SIDE_ON);
  });

  it('asks for the hands on the wall when the arms hang', () => {
    const g = evaluateGate(wallLandmarks(BODY, { elbowDeg: 170, handsDown: true }), A, FULL_FRAME);
    expect(g.checks[4]).toBe(false);
    expect(g.message).toBe(MSG_HANDS);
  });

  it('asks for straight arms when the elbows are bent', () => {
    const g = evaluateGate(wallLandmarks(BODY, { elbowDeg: 120 }), A, FULL_FRAME);
    expect(g.checks[5]).toBe(false);
    expect(g.message).toBe(MSG_STRAIGHT);
  });

  it('asks for a straight body when bent at the hips', () => {
    const g = evaluateGate(wallLandmarks(BODY, { elbowDeg: 166, pikeDeg: 40 }), A, FULL_FRAME);
    expect(g.checks[6]).toBe(false);
    expect(g.message).toBe(MSG_BODY);
  });

  it('the performer reads back the elbow angle and the body line it was given', () => {
    for (const e of [160, 130, 100, 85]) {
      const lm = wallLandmarks(BODY, { elbowDeg: e });
      expect(elbowAngleDeg(lm, A, 'left')).toBeCloseTo(e, 0);
      expect(bodyLineDeg(lm, A, 'left', 'ankle')).toBeGreaterThan(176);
    }
    const piked = wallLandmarks(BODY, { elbowDeg: 100, pikeDeg: 40 });
    expect(bodyLineDeg(piked, A, 'left', 'ankle')).toBeCloseTo(140, 0);
  });
});

describe('DandCounter', () => {
  const seq = (c: DandCounter, angles: number[], body: number | null = 178, t0 = 0) => {
    const evs = [];
    let t = t0;
    for (const a of angles) {
      t += 33;
      const ev = c.update(t, { angle: a, body });
      if (ev) evs.push(ev);
    }
    return evs;
  };
  const rep = (min: number) => {
    const out: number[] = [];
    for (let a = 166; a >= min; a -= 4) out.push(a);
    for (let a = min; a <= 166; a += 4) out.push(a);
    out.push(166, 166);
    return out;
  };

  it('counts a push-up to a right angle when the arms come back straight', () => {
    const c = new DandCounter({ restAngle: 166, restBody: 178 });
    const evs = seq(c, [166, 166, ...rep(84)]);
    expect(evs.map(e => e.kind)).toEqual(['dand']);
    expect(c.counts().dands).toBe(1);
  });

  it('a push-up that stops short of a right angle is shallow, not counted', () => {
    const c = new DandCounter({ restAngle: 166, restBody: 178 });
    const evs = seq(c, [166, ...rep(116)]);
    expect(evs.map(e => e.kind)).toEqual(['shallow']);
    expect(c.counts().dands).toBe(0);
  });

  it(`counts at the camera's right angle (${DEPTH_DEG}°) and not one degree past it`, () => {
    const at = new DandCounter({ restAngle: 166, restBody: 178 });
    expect(seq(at, [166, 160, 140, 120, DEPTH_DEG, 120, 140, 160, 166]).map(e => e.kind)).toEqual(['dand']);
    const past = new DandCounter({ restAngle: 166, restBody: 178 });
    expect(seq(past, [166, 160, 140, 120, DEPTH_DEG + 1, 120, 140, 160, 166]).map(e => e.kind)).toEqual(['shallow']);
  });

  it('a small bob is not a push-up at all', () => {
    const c = new DandCounter({ restAngle: 166, restBody: 178 });
    expect(seq(c, [166, 150, 140, 136, 140, 150, 160, 166])).toEqual([]);
  });

  it('a push-up with the body bent through it is "bent", not counted', () => {
    const c = new DandCounter({ restAngle: 166, restBody: 178 });
    const evs = seq(c, [166, ...rep(84)], 140);
    expect(evs.map(e => e.kind)).toEqual(['bent']);
    expect(c.counts().bent).toBe(1);
  });

  it('going back down before straight is one push-up, said once', () => {
    const c = new DandCounter({ restAngle: 166, restBody: 178 });
    const evs = seq(c, [166, 150, 130, 110, 90, 105, 120, 130, 115, 100, 88, 110, 130, 150, 166]);
    expect(evs.map(e => e.kind)).toEqual(['shortTop', 'dand']);
  });

  it('the arm lost mid push-up drops it', () => {
    const c = new DandCounter({ restAngle: 166, restBody: 178 });
    seq(c, [166, 150, 120, 95]);
    let t = 1000;
    for (let i = 0; i < 30; i++) c.update((t += 33), null);
    const evs = seq(c, [120, 150, 166], 178, t);
    expect(evs).toEqual([]);
    expect(c.counts().dands).toBe(0);
  });
});

describe('Push-up scoring (Code X p.160)', () => {
  it('bands the count on the Isotropy target 20 and the depth on the quality ratio', () => {
    expect([20, 19, 16, 15, 12, 11, 8, 7, 0].map(wallBand)).toEqual([5, 4, 4, 3, 3, 2, 2, 1, 1]);
    expect([100, 90, 89, 80, 79, 70, 69, 60, 59].map(depthBand)).toEqual([5, 5, 4, 4, 3, 3, 2, 2, 1]);
    expect(depthPct(9, 10)).toBe(90);
    expect(depthPct(0, 0)).toBeNull();
  });

  it('scores on the 2D matrix and conditions by the Tissue factors, capped at 100', () => {
    // 18 push-ups (band 4), depth 90% (band 5): 0.7 × 80 + 0.3 × 100 = 86.
    const young = scorePushUpL1(18, 18, 20, 30)!;
    expect(young.preConditioned).toBe(86);
    expect(young.conditioned).toBe(86);
    const old = scorePushUpL1(10, 10, 15, 76)!;
    // band 2 (40) and depth 67% band 2 (40): 40 × 1.81 = 72.4 → 72.
    expect(old.preConditioned).toBe(40);
    expect(old.ageFactor).toBe(1.81);
    expect(old.conditioned).toBe(72);
    expect(scorePushUpL1(25, 25, 25, 76)!.conditioned).toBe(100);
    expect(scorePushUpL1(0, 0, 0, 76)).toBeNull();
  });
});

describe('Push-up Test · Level 1 round', () => {
  it('runs intro → show → ready → count → set → bas → ending and counts the clean push-ups', () => {
    const res = drive(performer({ reps: 10, shallowEvery: 5, bentEvery: 7 }));
    expect(res.stages).toEqual(['intro', 'show', 'ready', 'count', 'set', 'bas', 'ending']);
    const raw = res.raw!;
    expect(raw.setCompleted).toBe(1);
    expect(raw.endedBy).toBe('rest');
    // 10 push-ups: #5 and #10 shallow, #6 bent: 7 clean.
    expect(raw.shallowPushUps).toBe(2);
    expect(raw.bentPushUps).toBe(1);
    expect(raw.wallPushUps).toBe(7);
    expect(raw.allPushUps).toBe(10);
    expect(raw.reached90).toBe(8);
    expect(raw.depthPct).toBe(80);
    expect(raw.formBreaks).toBe(3);
    expect(raw.armUsed).toBe('left');
    expect(raw.bodyReadTo).toBe('ankle');
    expect(raw.elbowReadPct).toBeGreaterThan(95);
    expect(raw.countBand).toBe(1);
    expect(raw.depthBand).toBe(4);
    expect(raw.baseScore).toBe(raw.conditioned);
    expect(raw.enduranceOpen).toBe(0);
    expect(raw.tvtWeight).toBe(0.5);
  });

  it('ends the set a rest after the last push-up', () => {
    const res = drive(performer({ reps: 4, period: 2.4 }));
    const lastRepEnds = res.setAt! + 4 * 2400;
    expect(res.endAt! - lastRepEnds).toBeGreaterThanOrEqual(REST_END_MS - 400);
    expect(res.endAt! - lastRepEnds).toBeLessThan(REST_END_MS + 1500);
    expect(res.raw!.wallPushUps).toBe(4);
  });

  it('a slow player (5 s a push-up) is not cut off between push-ups', () => {
    const res = drive(performer({ reps: 6, period: 5 }));
    expect(res.raw!.wallPushUps).toBe(6);
  });

  it('stepping back from the wall ends the set', () => {
    const res = drive(performer({ reps: 5, stepBack: true }));
    expect(res.raw!.endedBy).toBe('stepBack');
    expect(res.raw!.wallPushUps).toBe(5);
  });

  it('works facing the other way', () => {
    const res = drive(performer({ reps: 6, facing: 1 }));
    expect(res.raw!.armUsed).toBe('right');
    expect(res.raw!.wallPushUps).toBe(6);
  });

  it('no push-up at all: the set ends, nothing is measured, no score', () => {
    const res = drive(performer({ reps: 0 }));
    const raw = res.raw!;
    expect(raw.setCompleted).toBe(1);
    expect(raw.allPushUps).toBe(0);
    expect(raw.depthPct).toBeUndefined();
    expect(raw.conditioned).toBeUndefined();
    expect(raw.baseScore).toBe(0);
    expect(computePushUpL1Score(raw, 76)).toBeNull();
  });

  it('never seen ready: the round ends as not ready', () => {
    const p = createPuPerformer();
    const res = drive(cue => (cue.mode === 'calib' ? p.frame(cue) : wallLandmarks(p.body, { elbowDeg: 170, handsDown: true })));
    expect(res.raw!.setCompleted).toBe(0);
    expect(res.raw!.endedBy).toBe('notReady');
    expect(res.raw!.baseScore).toBe(0);
  });

  it('the arm out of sight for a moment loses at most the push-up under way', () => {
    const res = drive(performer({ reps: 8, lostAt: { at: 7300, ms: 1500 } }));
    expect(res.raw!.wallPushUps).toBeGreaterThanOrEqual(6);
    expect(res.raw!.armLostSec).toBeGreaterThan(1);
  });

  it('a pause in the set stops every timer (longer than a rest) and the set goes on after it', () => {
    let pausedAt: number | null = null;
    let resumed = false;
    let offset = 0;
    const p = createPuPerformer({ reps: 8 });
    // The player stands still at the wall while paused; their push-ups go on from where they were.
    const src: Source = cue => (pausedAt !== null && !resumed ? p.frame({ ...cue, now: pausedAt - offset }) : p.frame({ ...cue, now: cue.now - offset }));
    const res = drive(src, {
      onTick: (t, h) => {
        if (pausedAt === null && h?.stage === 'set' && h.dands >= 3) {
          pausedAt = t;
          getPausableActivity()?.pause();
        }
        if (pausedAt !== null && !resumed && t >= pausedAt + REST_END_MS * 2) {
          resumed = true;
          offset = t - pausedAt;
          getPausableActivity()?.resume();
        }
      },
    });
    expect(res.raw!.pauseCount).toBe(1);
    expect(res.raw!.setCompleted).toBe(1);
    expect(res.raw!.endedBy).toBe('rest');
    expect(res.raw!.wallPushUps).toBeGreaterThanOrEqual(7);
  });

  it('holds up under camera jitter: counts within one of the truth', () => {
    for (const seed of [1, 2, 3]) {
      const res = drive(jittery(performer({ reps: 12 }), 0.003, seed));
      expect(Math.abs(res.raw!.wallPushUps - 12)).toBeLessThanOrEqual(1);
    }
  });

  it('buildRawL1 leaves the score out when the set did not run', () => {
    const s: PuRoundSummary = {
      side: 'left', facing: -1, completed: false, endedBy: 'notReady', elapsedSec: 52, setSec: null,
      tally: { dands: 0, shallow: 0, bent: 0, shortTops: 0, deepest: null, straightest: null }, all: 0, deep: 0,
      elbowReadShare: null, bodyReadShare: null, lostSec: 0, restAngle: 166, topDeg: 151, restBody: 179, via: 'ankle', pauseCount: 0, events: [],
      posture: 'wall', support: 'toes', breakKind: null, satBack: false,
    };
    const raw = buildRawL1(s, { age: 80 });
    expect(raw.setSec).toBeUndefined();
    expect(raw.depthPct).toBeUndefined();
    expect(raw.baseScore).toBe(0);
  });
});

