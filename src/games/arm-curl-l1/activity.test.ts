import { describe, expect, it } from 'vitest';
import { buildRawL1, createActivityEngine, SCRIPT } from './activity';
import type { RawGameData } from './types';
import {
  CHECK_LABELS, MSG_HANG, MSG_ROTATE, MSG_SIDE_ON, createCurlCalibrationEngine, evaluateGate, type CurlCalibration, type CurlFrameCallback,
} from '@/lib/arm-curl/curl-calibration';
import { createCurlPerformer, DEMO_FRAME, seatedLandmarks, type CurlPerformerOptions, type PerformerInput } from '@/lib/arm-curl/curl-test-body';
import type { CurlHud, CurlStage } from '@/lib/arm-curl/curl-round';
import { FULL_FRAME, type Lm } from '@/lib/arm-curl/curl-geometry';
import { curlL1MeasuredRows, curlPracticeVerdict, NOT_MEASURED } from '@/lib/arm-curl/curl-report';
import { getPausableActivity } from '@/lib/game/pause-contract';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { seededRandom } from '@/lib/testing/noise';

type Source = (cue: PerformerInput) => Lm[] | null;

interface DriveResult {
  raw: RawGameData | null;
  cal: CurlCalibration | null;
  stages: CurlStage[];
  hud: CurlHud | null;
  messages: string[];
}

function drive(source: Source, opts: { fps?: number; maxMs?: number; onTick?: (t: number, hud: CurlHud | null) => void } = {}): DriveResult {
  const fps = opts.fps ?? 30;
  let t = 1000;
  const now = () => t;
  const ctx = createFakeCanvasContext();
  let loop: CurlFrameCallback | null = null;
  let hud: CurlHud | null = null;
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
  }, { now, voice: false });
  const calib = createCurlCalibrationEngine({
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
  const maxMs = opts.maxMs ?? 200000;
  const dt = 1000 / fps;
  while (t < maxMs && !res.raw) {
    t += dt;
    opts.onTick?.(t, hud);
    const h = hud as CurlHud | null;
    const lm = source({ mode: res.cal ? 'play' : 'calib', stage: h ? h.stage : null, now: t });
    const cb = loop as CurlFrameCallback | null;
    cb?.(lm, ctx, DEMO_FRAME.w, DEMO_FRAME.h);
  }
  return res;
}

function performer(opts: CurlPerformerOptions = {}): Source {
  const p = createCurlPerformer(opts);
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
const seated = (o: Partial<Parameters<typeof seatedLandmarks>[0]> = {}) =>
  seatedLandmarks({ hipX: 0.52, hipY: 0.76, TR: 0.32, aspect: A, facing: -1, near: 'left', elbowDeg: 168, upperArmDeg: 3, ...o });

describe('Arm Curl camera check', () => {
  it('passes every check for a player sitting tall, side-on, arm hanging', () => {
    const g = evaluateGate(seated(), A, FULL_FRAME);
    expect(g.checks).toEqual(CHECK_LABELS.map(() => true));
    expect(g.side).toBe('left');
  });

  it('asks for the phone on its side when the picture is upright', () => {
    const g = evaluateGate(seated({ aspect: 720 / 1280 }), 720 / 1280, FULL_FRAME);
    expect(g.checks[0]).toBe(false);
    expect(g.message).toBe(MSG_ROTATE);
  });

  it('asks the player to turn side-on when they face the phone', () => {
    const g = evaluateGate(seated({ frontOn: true }), A, FULL_FRAME);
    expect(g.checks[2]).toBe(false);
    expect(g.message).toBe(MSG_SIDE_ON);
  });

  it('asks for the arm hanging when it is bent', () => {
    const g = evaluateGate(seated({ elbowDeg: 100 }), A, FULL_FRAME);
    expect(g.checks[6]).toBe(false);
    expect(g.message).toBe(MSG_HANG);
  });

  it('asks the player to come closer when they are far away, and to move back when too close', () => {
    expect(evaluateGate(seated({ TR: 0.1, hipY: 0.6 }), A, FULL_FRAME).checks[3]).toBe(false);
    expect(evaluateGate(seated({ TR: 0.6, hipY: 0.98 }), A, FULL_FRAME).checks[3]).toBe(false);
  });
});

describe('Arm Curl · Level 1 round', () => {
  it('plays intro → show → ready → count → pour → time → ending and records a finished practice', () => {
    const res = drive(performer());
    expect(res.cal?.side).toBe('left');
    expect(res.cal?.facing).toBe(-1);
    expect(res.stages).toEqual(['intro', 'show', 'ready', 'count', 'pour', 'time', 'ending']);
    const raw = res.raw!;
    expect(raw.gameId).toBe('arm-curl-l1');
    expect(raw.practice).toBe(true);
    expect(raw.setCompleted).toBe(1);
    expect(raw.baseScore).toBe(0);
    expect(raw.armUsed).toBe('left');
    // 30 s at a curl every 2.1 s: 14 or 15 full curls, none partial.
    expect(raw.fullCurls).toBeGreaterThanOrEqual(13);
    expect(raw.fullCurls).toBeLessThanOrEqual(15);
    expect(raw.halfLifts).toBe(0);
    expect(raw.swungCurls).toBe(0);
    expect(raw.elbowReadPct).toBeGreaterThanOrEqual(95);
    expect(raw.deepestBendDeg).toBeLessThan(50);
    expect(raw.straightestDeg).toBeGreaterThan(160);
    expect(getPausableActivity()).toBeNull();
    expect(curlPracticeVerdict(raw as unknown as Record<string, unknown>).headline).toBe('Practice done.');
  });

  it('reads half lifts and swinging curls as such, not as pours', () => {
    const res = drive(performer({ halfEvery: 4, swingEvery: 5 }));
    const raw = res.raw!;
    expect(raw.halfLifts).toBeGreaterThanOrEqual(2);
    expect(raw.swungCurls).toBeGreaterThanOrEqual(2);
    expect((raw.fullCurls ?? 0) + (raw.halfLifts ?? 0) + (raw.swungCurls ?? 0)).toBeGreaterThanOrEqual(13);
    expect(res.messages.some(m => m.startsWith('Only a dribble'))).toBe(true);
    expect(res.messages.some(m => m.startsWith('Splash!'))).toBe(true);
  });

  it('keeps counting through camera noise', () => {
    const res = drive(jittery(performer(), 0.003, 7));
    expect(res.raw?.fullCurls).toBeGreaterThanOrEqual(12);
    expect(res.raw?.halfLifts ?? 0).toBeLessThanOrEqual(1);
  });

  it('an arm out of sight for a while is told, recorded, and lowers the share read', () => {
    const res = drive(performer({ lostAt: { at: 8000, ms: 6000 } }));
    const raw = res.raw!;
    expect(raw.setCompleted).toBe(1);
    expect(raw.armLostSec).toBeGreaterThan(5);
    expect(raw.elbowReadPct).toBeLessThan(85);
    expect(res.messages).toContain('Turn so the camera can see your arm.');
  });

  it('the thirty seconds stop during a pause and the curl under way is dropped', () => {
    let paused = false;
    let resumed = false;
    let pausedAt = 0;
    const res = drive(performer(), {
      onTick: (t, hud) => {
        const eng = getPausableActivity();
        if (!paused && hud?.stage === 'pour' && hud.secLeft <= 20) {
          eng?.pause();
          paused = true;
          pausedAt = t;
        } else if (paused && !resumed && t - pausedAt >= 10000) {
          eng?.resume();
          resumed = true;
        }
      },
    });
    const raw = res.raw!;
    expect(raw.pauseCount).toBe(1);
    expect(raw.setCompleted).toBe(1);
    expect(raw.fullCurls).toBeGreaterThanOrEqual(12);
  });

  it('nobody ready to start: the practice ends unfinished, and reads nothing', () => {
    const p = performer();
    const res = drive(cue => (cue.mode === 'calib' ? p(cue) : seated({ elbowDeg: 90 })));
    const raw = res.raw!;
    expect(raw.setCompleted).toBe(0);
    expect(raw.endedEarly).toBe('notReady');
    expect(raw.fullCurls).toBeUndefined();
    expect(raw.elbowReadPct).toBeUndefined();
    const verdict = curlPracticeVerdict(raw as unknown as Record<string, unknown>);
    expect(verdict.headline).toBe('Practice not finished.');
    const rows = curlL1MeasuredRows(raw as unknown as Record<string, unknown>);
    expect(rows.find(r => r.label === 'Full curls')?.value).toBe(NOT_MEASURED);
  });
});

describe('Arm Curl · Level 1 raw data and report', () => {
  it('is practice: 30 s, never scored', () => {
    expect(SCRIPT.pourSec).toBe(30);
    const raw = buildRawL1({
      side: 'right', facing: 1, pourSec: 30, completed: true, endedEarly: null, elapsedSec: 52.3, pours: 11, dribbles: 2,
      splashes: 1, late: 1, shortBottoms: 0, deepestDeg: 38, straightestDeg: 171, elbowReadShare: 0.93, lostSec: 0.4,
      restAngle: 167, downDeg: 150, pauseCount: 0, events: [], arms: 1, armResults: [],
    });
    expect(raw.baseScore).toBe(0);
    expect(raw.fullCurls).toBe(11);
    expect(raw.elbowReadPct).toBe(93);
    const rows = curlL1MeasuredRows(raw as unknown as Record<string, unknown>);
    expect(rows.find(r => r.label === 'Full curls')?.value).toContain('practice, not scored');
    expect(rows.find(r => r.label === 'Arm the camera read')?.value).toBe('Right arm · nearer the phone');
    expect(rows.find(r => r.label === 'Elbow read')?.value).toBe('93% of the 30 s');
  });

  it('the verdict names the one thing to change', () => {
    const base = { setCompleted: 1, elbowReadPct: 95, fullCurls: 12, halfLifts: 0, swungCurls: 0 };
    expect(curlPracticeVerdict({ ...base }).line).toContain('Level 2');
    expect(curlPracticeVerdict({ ...base, elbowReadPct: 60 }).line).toContain('60%');
    expect(curlPracticeVerdict({ ...base, fullCurls: 0 }).line).toContain('did not see a full curl');
    expect(curlPracticeVerdict({ ...base, swungCurls: 5 }).line).toContain('elbow pinned');
    expect(curlPracticeVerdict({ ...base, halfLifts: 6 }).line).toContain('part way');
  });
});
