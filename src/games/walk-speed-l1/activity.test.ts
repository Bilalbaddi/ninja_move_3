import { describe, expect, it } from 'vitest';
import { createActivityEngine } from './activity';
import type { RawGameData } from './types';
import { createWalkCalibrationEngine, evaluateStation, MSG_POST1_FIND, MSG_HOLD, MSG_ROOM, MSG_UPRIGHT, type WalkCalibration, type WalkFrameCallback, type Station } from '@/lib/walk-speed/walk-calibration';
import { DEMO_STATURE_CM, createWalkPerformer, walkerLandmarks, DEMO_GEOM, xAt, type WalkPerformerOptions } from '@/lib/walk-speed/walk-test-body';
import type { WalkHudState, WalkStage } from '@/lib/walk-speed/walk-round';
import { DepthRatio, FULL_FRAME, depthScaledX, effectiveDepthRatio, type Lm } from '@/lib/walk-speed/walk-geometry';
import { walkMeasuredRows, walkPracticeVerdict, NOT_MEASURED } from '@/lib/walk-speed/walk-report';
import { getPausableActivity } from '@/lib/game/pause-contract';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { seededRandom } from '@/lib/testing/noise';

type Source = (cue: { mode: 'calib' | 'play'; station: Station | null; stage: WalkStage | null; now: number }) => Lm[] | null;

interface DriveResult {
  raw: RawGameData | null;
  cal: WalkCalibration | null;
  stages: WalkStage[];
  messages: string[];
  planted: Station[];
}

/** Run the camera check and the round on a fake clock at `fps`. */
function drive(source: Source, opts: { fps?: number; maxMs?: number; onTick?: (t: number, hud: WalkHudState | null) => void } = {}): DriveResult {
  const fps = opts.fps ?? 30;
  let t = 1000;
  const now = () => t;
  const ctx = createFakeCanvasContext();
  let loop: WalkFrameCallback | null = null;
  let hud: WalkHudState | null = null;
  let station: Station | null = 1;
  const res: DriveResult = { raw: null, cal: null, stages: [], messages: [], planted: [] };

  const act = createActivityEngine({
    startDetectionLoop: cb => { loop = cb; },
    stopDetectionLoop: () => { loop = null; },
    onHUDUpdate: h => {
      hud = h;
      if (res.stages[res.stages.length - 1] !== h.stage) res.stages.push(h.stage);
    },
    onComplete: r => { res.raw = r; },
  }, { now });

  const calib = createWalkCalibrationEngine({
    startDetectionLoop: cb => { loop = cb; },
    stopDetectionLoop: () => { loop = null; },
    onChecklistUpdate: () => {},
    onProgressUpdate: () => {},
    onMessageUpdate: m => { res.messages.push(m); },
    onStationChange: s => { station = s; },
    onPostPlanted: s => { res.planted.push(s); },
    onTimeout: () => {},
    onComplete: c => { res.cal = c; station = null; act.startGame(c); },
  }, { now, statureCm: () => DEMO_STATURE_CM });
  calib.start();

  const maxMs = opts.maxMs ?? 120000;
  const dt = 1000 / fps;
  while (t < maxMs && !res.raw) {
    t += dt;
    opts.onTick?.(t, hud);
    const lm = source({ mode: res.cal ? 'play' : 'calib', station, stage: hud ? (hud as WalkHudState).stage : null, now: t });
    const cb = loop as WalkFrameCallback | null;
    cb?.(lm, ctx, 1280, 720);
  }
  return res;
}

function performer(opts: WalkPerformerOptions = {}): Source {
  const p = createWalkPerformer(opts);
  return cue => p.frame(cue);
}

function jittery(src: Source, sigma: number, seed: number): Source {
  const r = seededRandom(seed);
  const g = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
  return cue => {
    const f = src(cue);
    return f && f.map(l => ({ ...l, x: l.x + (g() * sigma) / (16 / 9), y: l.y + g() * sigma }));
  };
}

describe('Walk Speed · Level 1 · camera check (nothing set up in the room)', () => {
  it('asks the player to stand in the middle with nobody in view', () => {
    expect(evaluateStation(null, 16 / 9, FULL_FRAME, false, 170).message).toBe(MSG_POST1_FIND);
  });

  it('passes a still, standing walker in the middle of the picture, whole body in view', () => {
    const lm = walkerLandmarks(xAt(0.5), 0, 0, -1);
    const r = evaluateStation(lm, 16 / 9, FULL_FRAME, true, DEMO_STATURE_CM);
    expect(r.checks.every(Boolean)).toBe(true);
    expect(r.message).toBe(MSG_HOLD);
    expect(r.lines!.x1).toBeCloseTo(DEMO_GEOM.line1X, 2);
  });

  it('refuses someone sitting close to the camera: head and shoulders filling the picture', () => {
    // The shape MediaPipe gives a seated player half a metre away: big shoulders, short guessed legs.
    const lm = walkerLandmarks(0.5, 0, 0, -1).map(l => ({ ...l }));
    lm[0] = { x: 0.5, y: 0.45, visibility: 0.99 };
    lm[11] = { x: 0.74, y: 0.72, visibility: 0.99 };
    lm[12] = { x: 0.26, y: 0.72, visibility: 0.99 };
    for (const [i, y] of [[23, 0.8], [24, 0.8], [25, 0.86], [26, 0.86], [27, 0.9], [28, 0.9]] as const) lm[i] = { x: 0.5, y, visibility: 0.7 };
    const r = evaluateStation(lm, 16 / 9, FULL_FRAME, true, 170);
    expect(r.checks[1]).toBe(false);
    expect(r.message).toBe(MSG_UPRIGHT);
  });

  it('asks for room when the walk does not fit in the picture at this distance', () => {
    // A walker who looks too big for the picture: the start mark to the run-out is wider than the view.
    const g = { ...DEMO_GEOM, height: 0.82, floorY: 0.96 };
    const lm = walkerLandmarks(0.5, 0, 0, -1, g);
    const r = evaluateStation(lm, 16 / 9, FULL_FRAME, true, 170);
    expect(r.checks[2]).toBe(false);
    expect(r.message).toBe(MSG_ROOM);
  });

  it('plants both lamp posts 2 m apart from the player height: line 1 on the left of the screen', () => {
    const res = drive(performer());
    expect(res.planted).toEqual([1, 2]);
    expect(res.cal).not.toBeNull();
    expect(res.cal!.line1X).toBeCloseTo(DEMO_GEOM.line1X, 2);
    expect(res.cal!.line2X).toBeCloseTo(DEMO_GEOM.line2X, 2);
    expect(res.cal!.metresPerX).toBeCloseTo(4 / 0.6, 1);
    expect(res.cal!.statureCm).toBe(DEMO_STATURE_CM);
  });

  it('a taller player gives a smaller scale: the same picture, posts closer together', () => {
    const lm = walkerLandmarks(xAt(0.5), 0, 0, -1);
    const short = evaluateStation(lm, 16 / 9, FULL_FRAME, true, 150).lines!;
    const tall = evaluateStation(lm, 16 / 9, FULL_FRAME, true, 190).lines!;
    expect(Math.abs(tall.x1 - tall.x2)).toBeLessThan(Math.abs(short.x1 - short.x2));
  });
});

describe('Walk Speed · depth', () => {
  it('a walker nearer the camera than at the check is put back at the check distance', () => {
    const d = new DepthRatio();
    const near = walkerLandmarks(0.3, 0, 0, -1, { ...DEMO_GEOM, height: 0.42 * 1.15 });
    let r = 1;
    for (let i = 0; i < 60; i++) r = d.update(near, 0.42, 33);
    expect(r).toBeGreaterThan(1.08);
    // 0.2 to the side of the middle when 15 % nearer reads as about 0.2 / 1.11 at the check distance.
    expect(Math.abs(depthScaledX(0.3, 0.5, r) - 0.5)).toBeLessThan(0.19);
  });

  it('reads 1 for a walker at the check distance (the gait shortening of a few per cent is ignored)', () => {
    expect(effectiveDepthRatio(0.97)).toBe(1);
    expect(effectiveDepthRatio(1.03)).toBe(1);
  });
});

describe('Walk Speed · Level 1 · the practice walk', () => {
  it('reads one usual-pace walk: back to the start, the bell, the walk; practice, not scored', () => {
    const res = drive(performer({ paceMps: 1.15 }));
    const raw = res.raw!;
    expect(raw).not.toBeNull();
    expect(res.stages).toEqual(expect.arrayContaining(['toStart', 'ready', 'countdown', 'walking', 'finishing', 'ending']));
    expect(raw.practice).toBe(true);
    expect(raw.baseScore).toBe(0);
    expect(raw.walkCompleted).toBe(1);
    expect(raw.cameraCheckPassed).toBe(1);
    expect(raw.attempts).toBe(1);
    expect(raw.line1Seen).toBe(1);
    expect(raw.line2Seen).toBe(1);
    expect(raw.stops).toBe(0);
    expect(raw.practiceSpeedMps).toBeGreaterThan(1.05);
    expect(raw.practiceSpeedMps).toBeLessThan(1.25);
    expect(raw.failReasons).toEqual([]);
  });

  it('reads a slow walk (0.6 m/s) at 15 frames a second with a noisy camera', () => {
    const res = drive(jittery(performer({ paceMps: 0.6 }), 0.004, 7), { fps: 15, maxMs: 160000 });
    const raw = res.raw!;
    expect(raw.walkCompleted).toBe(1);
    expect(raw.practiceSpeedMps).toBeGreaterThan(0.5);
    expect(raw.practiceSpeedMps).toBeLessThan(0.7);
    expect(raw.stops).toBe(0);
  });

  it('counts a stop between the posts, and the diya does not float', () => {
    let diya: boolean | null = null;
    const res = drive(performer({ paceMps: 1.1, stopMs: 1800 }), {
      onTick: (_t, hud) => { if (hud?.stage === 'ending') diya = hud.diya; },
    });
    expect(res.raw!.stops).toBe(1);
    expect(diya).toBe(false);
  });

  it('a walker who never walks: three tries, then the round ends unread', () => {
    const base = createWalkPerformer();
    // Does the camera check, then stands still on line 2 for ever.
    const src: Source = cue => (cue.mode === 'calib' ? base.frame(cue) : null);
    const res = drive(src, { maxMs: 400000 });
    const raw = res.raw!;
    expect(raw).not.toBeNull();
    expect(raw.walkCompleted).toBe(0);
    expect(raw.cameraCheckPassed).toBe(0);
    expect(raw.practiceTimeSec).toBeUndefined();
    expect(raw.failReasons.length).toBe(3);
    expect(raw.attempts).toBe(3);
  });

  it('registers as pausable during the walk', () => {
    let seen = false;
    drive(performer(), { onTick: (_t, hud) => { if (hud?.stage === 'walking' && getPausableActivity()) seen = true; } });
    expect(seen).toBe(true);
  });

  it('a pause in the middle of a walk cancels that walk and sends the player back to the start', () => {
    let paused = false;
    let resumed = false;
    const res = drive(performer(), {
      onTick: (_t, hud) => {
        const act = getPausableActivity();
        if (!paused && hud?.stage === 'walking' && hud.lamp1Lit && act) { act.pause(); paused = true; }
        else if (paused && !resumed && act) { act.resume(); resumed = true; }
      },
    });
    expect(paused && resumed).toBe(true);
    expect(res.raw!.walkCompleted).toBe(1);
    expect(res.raw!.attempts).toBe(1);
  });
});

describe('Walk Speed · Level 1 · report', () => {
  it('reads "Practice done." and every row for a whole walk', () => {
    const raw = drive(performer()).raw!;
    const rows = walkMeasuredRows(raw as unknown as Record<string, unknown>);
    expect(rows.find(r => r.label === 'Practice walk')?.value).toBe('Done');
    expect(rows.find(r => r.label === 'Camera check')?.value).toBe('Passed');
    expect(rows.find(r => r.label === 'Walking speed')?.value).toMatch(/m\/s · practice, not scored$/);
    expect(walkPracticeVerdict(raw as unknown as Record<string, unknown>).headline).toBe('Practice done.');
  });

  it('a value never measured reads "Not measured this run", never 0', () => {
    const rows = walkMeasuredRows({ walkCompleted: 0, attempts: 3 });
    expect(rows.find(r => r.label === 'Time between the posts')?.value).toBe(NOT_MEASURED);
    expect(rows.find(r => r.label === 'Stops between the posts')?.value).toBe(NOT_MEASURED);
    expect(walkPracticeVerdict({ walkCompleted: 0, failReasons: ['lost'] }).headline).toBe('Practice not finished.');
  });
});
