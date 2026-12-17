import { describe, it, expect, vi } from 'vitest';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { IDX, type Lm } from '@/lib/stapu/stapu-geometry';
import { TEST_HW_LL, stapuBody, stapuDemoFrame, type StapuBodyPose } from '@/lib/stapu/stapu-test-body';
import type { StapuBest } from '@/lib/stapu/stapu-best';
import { createActivityEngine } from './activity';
import { computeStapuL2Score } from './scoring';
import type { CalibrationData, FrameCallback, HUDState, RawGameData } from './types';

const W = 720;
const H = 1280;
const STEP = 33;

const CAL: CalibrationData = {
  LL: 0.25,
  SW: 0.1,
  HW: TEST_HW_LL * 0.25,
  TR: 0.15,
  ankleFloorY: 0.85,
  toeFloorY: 0.85 + 0.05 * 0.25,
  leftDir: 1,
  wristBaseL: 0.12,
  wristBaseR: 0.12,
  hipDiffBase: 0,
  timestamp: 0,
};

function harness() {
  let now = 1000;
  let loop: FrameCallback | null = null;
  const huds: HUDState[] = [];
  const poseLost = vi.fn();
  let done: RawGameData | null = null;
  const engine = createActivityEngine(
    {
      startDetectionLoop: cb => { loop = cb; },
      stopDetectionLoop: () => { loop = null; },
      onHUDUpdate: h => huds.push(h),
      onPoseLost: poseLost,
      onComplete: r => { done = r; },
    },
    { now: () => now },
  );
  const ctx = createFakeCanvasContext();
  const feed = (ms: number, frame: Lm[] | null) => {
    const end = now + ms;
    while (now < end && loop) {
      now += STEP;
      loop(frame, ctx, W, H);
    }
  };
  return {
    engine, feed, huds, poseLost,
    advanceReal: (ms: number) => { now += ms; },
    last: () => huds[huds.length - 1],
    result: () => done as RawGameData | null,
  };
}
type Harness = ReturnType<typeof harness>;

/** A body standing on `standing`, the other foot at gap g (LL) and lift. */
function pose(standing: 'right' | 'left', g: number, lift: number, extra: StapuBodyPose = {}): Lm[] {
  const foot = { side: g - TEST_HW_LL, lift };
  return stapuBody(standing === 'right' ? { leftFoot: foot, ...extra } : { rightFoot: foot, ...extra });
}

interface Reach { side: number; cross: number }

/**
 * One attempt at whatever box is next: rest (the box lights), out, on the
 * floor at the target, back, rest. The target is the box distance, capped at
 * what this body can reach (`exact`), or always the body's farthest reach.
 */
function tap(
  h: Harness, standing: 'right' | 'left', reach: Reach,
  opts: { exact?: boolean; boxMs?: number; mid?: () => void; lit?: (d: number, box: string) => void } = {},
): void {
  h.feed(700, pose(standing, 0.22, 0));
  const c = h.engine.court();
  if (c.box === null) return;
  if (c.lit) opts.lit?.(c.distance, c.box);
  const max = reach[c.box];
  const mag = opts.exact ? Math.min(c.distance, max) : max;
  const target = c.box === 'side' ? mag : -mag;
  h.feed(250, pose(standing, (0.22 + target) / 2, 0.15));
  h.feed((opts.boxMs ?? 300) / 2, pose(standing, target, 0));
  opts.mid?.();
  h.feed((opts.boxMs ?? 300) / 2, pose(standing, target, 0));
  h.feed(250, pose(standing, (0.22 + target) / 2, 0.15));
  h.feed(400, pose(standing, 0.22, 0));
}

function runLeg(h: Harness, standing: 'right' | 'left', reach: Reach, opts: Parameters<typeof tap>[3] = {}): void {
  for (let i = 0; i < 40 && h.engine.court().box !== null; i++) tap(h, standing, reach, opts);
}

const BODY: Reach = { side: 0.85, cross: 0.65 };

function fullRun(h: Harness, reach: Reach = BODY, opts: Parameters<typeof tap>[3] = {}): RawGameData | null {
  h.feed(400, pose('right', 0.22, 0));
  runLeg(h, 'right', reach, opts);
  h.feed(6500, pose('left', 0.22, 0)); // switch card, then standing on the left
  runLeg(h, 'left', reach, opts);
  h.feed(500, pose('left', 0.22, 0));
  return h.result();
}

describe('Stapu Champion L2 engine', () => {
  it('finds a 0.85 side and 0.65 cross reach on both legs: 16 steps, a clean run', () => {
    const h = harness();
    h.engine.startGame(CAL);
    const r = fullRun(h);
    expect(r).not.toBeNull();
    if (!r) return;
    expect(r.standRightSideSteps).toBe(5);
    expect(r.standLeftSideSteps).toBe(5);
    expect(r.standRightCrossSteps).toBe(3);
    expect(r.standLeftCrossSteps).toBe(3);
    expect(r.reachSteps).toBe(16);
    expect(r.baseScore).toBe(96);
    expect(r.bonusScore).toBe(0);
    expect(r.standRightSideReachPct).toBeCloseTo(85, -1);
    expect(r.standLeftSideReachPct).toBeCloseTo(85, -1);
    expect(r.standRightCrossReachPct).toBeCloseTo(65, -1);
    expect(r.standLeftCrossReachPct).toBeCloseTo(65, -1);
    expect(r.slips).toBe(0);
    expect(r.legsCompleted).toBe(2);
    expect(r.cleanRun).toBe(1);
    expect(r.elapsedSec).toBeLessThan(270);
    expect(computeStapuL2Score(r, 35).displayScore).toBeGreaterThan(0);
    // The switch card showed, with no gems.
    expect(h.huds.some(x => x.stage === 'switch' && x.switchGemsTotal === 0)).toBe(true);
    expect(h.last().reachSteps).toBe(16);
  });

  it('leaves out the reach of a box that never had a clean tap', () => {
    const h = harness();
    h.engine.startGame(CAL);
    const r = fullRun(h, { side: 0.85, cross: 0.3 });
    expect(r).not.toBeNull();
    if (!r) return;
    expect(r.standRightCrossSteps).toBe(0);
    expect('standRightCrossReachPct' in r).toBe(false);
    expect('standLeftCrossReachPct' in r).toBe(false);
    expect(r.standRightSideReachPct).toBeTypeOf('number');
  });

  it('counts a slip, spoils the clean run, and offers the same distance again', () => {
    const h = harness();
    h.engine.startGame(CAL);
    h.feed(400, pose('right', 0.22, 0));
    tap(h, 'right', BODY, { boxMs: 1300 }); // foot left in the side box: a foot-down slip
    expect(h.engine.getRawData().slips).toBe(1);
    tap(h, 'right', BODY); // the cross box
    h.feed(700, pose('right', 0.22, 0));
    expect(h.engine.court()).toMatchObject({ box: 'side', distance: 0.5, lit: true });
    runLeg(h, 'right', BODY);
    h.feed(6500, pose('left', 0.22, 0));
    runLeg(h, 'left', BODY);
    h.feed(500, pose('left', 0.22, 0));
    const r = h.result();
    expect(r?.slips).toBe(1);
    expect(r?.cleanRun).toBe(0);
    expect(r?.standRightSideSteps).toBe(5);
  });

  it('lowers the tops to a narrow visible frame and never lights a box outside it', () => {
    const h = harness();
    h.engine.setVisibleFrame({ x0: 0.12, x1: 0.88, y0: 0, y1: 1 });
    h.engine.startGame(CAL);
    const lit: { d: number; box: string }[] = [];
    const r = fullRun(h, { side: 1.3, cross: 1.1 }, { exact: true, lit: (d, box) => lit.push({ d, box }) });
    expect(r).not.toBeNull();
    if (!r) return;
    expect(r.cappedByFrame).toBe(1);
    expect(r.reachCapSidePct).toBe(70);
    expect(r.reachCapCrossPct).toBe(50);
    expect(r.clearedFrameCap).toBe(1);
    expect(lit.length).toBeGreaterThan(0);
    for (const l of lit) expect(l.d).toBeLessThanOrEqual(l.box === 'side' ? 0.7 : 0.5);
  });

  it('gives the same outcome with a pause and a framing hold in the middle of an attempt', () => {
    const plain = harness();
    plain.engine.startGame(CAL);
    plain.feed(400, pose('right', 0.22, 0));
    tap(plain, 'right', BODY);

    const h = harness();
    h.engine.startGame(CAL);
    h.feed(400, pose('right', 0.22, 0));
    tap(h, 'right', BODY, {
      mid: () => {
        h.engine.pause();
        h.advanceReal(5000);
        h.engine.resume();
        h.feed(1000, stapuBody({ visibility: { [IDX.L_KNEE]: 0.1 } }));
      },
    });
    const a = plain.engine.getRawData();
    const b = h.engine.getRawData();
    expect(b.reachSteps).toBe(a.reachSteps);
    expect(b.reachSteps).toBe(1);
    expect(b.slips).toBe(0);
    expect(b.pauseCount).toBe(1);
    expect(b.heldMs).toBeGreaterThan(800);
    expect(b.elapsedSec).toBeCloseTo(a.elapsedSec, 0);
  });

  it('caps the round at 270 s on the play clock and files what was done', () => {
    const h = harness();
    h.engine.startGame(CAL);
    // The free foot never comes home, so no box lights.
    h.feed(280000, pose('right', 0.22, 0.2));
    const r = h.result();
    expect(r).not.toBeNull();
    if (!r) return;
    expect(r.elapsedSec).toBe(270);
    expect(r.legsCompleted).toBeLessThan(2);
    expect(r.reachSteps).toBe(0);
    expect(r.baseScore).toBe(0);
    expect('standRightSideReachPct' in r).toBe(false);
    expect('standRightKneeWobblePct' in r).toBe(false);
  });

  it('writes only finite numbers', () => {
    const h = harness();
    h.engine.startGame(CAL);
    const r = fullRun(h);
    expect(r).not.toBeNull();
    const walk = (v: unknown): void => {
      if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
      else if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    walk(r);
  });

  it('cheers once when a clean tap first passes the stored best', () => {
    const h = harness();
    const best: StapuBest = { right: { side: 60, cross: 99 }, left: { side: 99, cross: 99 } };
    h.engine.startGame(CAL, best);
    h.feed(400, pose('right', 0.22, 0));
    const cheerAt: number[] = [];
    const sideDs: number[] = [];
    for (let i = 0; i < 40 && h.engine.court().box !== null; i++) {
      tap(h, 'right', BODY, { exact: true, lit: (d, box) => { if (box === 'side') sideDs.push(d); } });
      cheerAt.push(h.last().cheerKey);
    }
    // Side taps land at 50, 60, 70...: the cheer comes with the 0.7 tap, once.
    expect(h.last().cheerKey).toBe(1);
    const firstCheer = cheerAt.findIndex(k => k === 1);
    expect(firstCheer).toBe(4); // side .5, cross .5, side .6, cross .6, side .7
    expect(sideDs.slice(0, 3)).toEqual([0.5, 0.6, 0.7]);
  });

  it('with no stored best, cheers once as each box closes with a reach', () => {
    const h = harness();
    h.engine.startGame(CAL, null);
    h.feed(400, pose('right', 0.22, 0));
    runLeg(h, 'right', BODY);
    expect(h.last().cheerKey).toBe(2);
    expect(h.last().nodKey).toBe(2);
  });

  it('holds with the court-room message and lights nothing when the first cross box does not fit', () => {
    const h = harness();
    h.engine.startGame(CAL);
    const wide = { hipX: 0.37, rightFoot: { side: 0.1 } };
    h.feed(3000, pose('right', 0.22, 0, wide));
    expect(h.last()).toMatchObject({ held: true, heldReason: 'courtRoom' });
    expect(h.engine.court().lit).toBe(false);
    expect(h.engine.court().box).toBeNull();
    // Back to the middle: the court is chalked and the first box lights.
    h.feed(1200, pose('right', 0.22, 0));
    expect(h.last().held).toBe(false);
    expect(h.engine.court()).toMatchObject({ box: 'side', lit: true, distance: 0.5 });
  });

  it('plays the preview script to five side and three cross steps a leg', () => {
    const h = harness();
    h.engine.startGame(CAL);
    for (let t = 0; t < 100000 && !h.result(); t += STEP) h.feed(STEP, stapuDemoFrame(2, t));
    const r = h.result();
    expect(r).not.toBeNull();
    if (!r) return;
    expect([r.standRightSideSteps, r.standRightCrossSteps, r.standLeftSideSteps, r.standLeftCrossSteps]).toEqual([5, 3, 5, 3]);
    expect(r.slips).toBe(0);
    expect(r.cleanRun).toBe(1);
  });
});

describe('Stapu Champion L2 real-camera tap robustness', () => {
  /** One tap at the first side box (0.5 LL): rest, out, on the floor at gap `g` with `lift`, back. */
  function sideTapAt(h: Harness, g: number, lift: number, extra: StapuBodyPose = {}) {
    h.feed(700, pose('right', 0.22, 0, extra));
    h.feed(250, pose('right', (0.22 + g) / 2, 0.18, extra));
    h.feed(300, pose('right', g, lift, extra));
    h.feed(250, pose('right', (0.22 + g) / 2, 0.18, extra));
    h.feed(400, pose('right', 0.22, 0, extra));
  }

  it('counts a tap while the wrists are hidden on the hips, and never holds for them', () => {
    const h = harness();
    h.engine.startGame(CAL);
    h.feed(400, pose('right', 0.22, 0));
    sideTapAt(h, 0.52, 0, { visibility: { [IDX.L_WRIST]: 0.1, [IDX.R_WRIST]: 0.1 } });
    const r = h.engine.getRawData();
    expect(r.reachSteps).toBe(1);
    expect(r.heldMs).toBe(0);
  });

  it('counts a tap while the moving foot is blurry', () => {
    const h = harness();
    h.engine.startGame(CAL);
    h.feed(400, pose('right', 0.22, 0));
    sideTapAt(h, 0.52, 0, { visibility: { [IDX.L_ANKLE]: 0.3, [IDX.L_KNEE]: 0.3 } });
    expect(h.engine.getRawData().reachSteps).toBe(1);
  });

  it('counts a tap just inside the bigger box', () => {
    const h = harness();
    h.engine.startGame(CAL);
    h.feed(400, pose('right', 0.22, 0));
    sideTapAt(h, 0.38, 0);
    expect(h.engine.getRawData().reachSteps).toBe(1);
  });

  it('counts a light toe tap with the heel lifted', () => {
    const h = harness();
    h.engine.startGame(CAL);
    h.feed(400, pose('right', 0.22, 0));
    sideTapAt(h, 0.52, 0.1);
    expect(h.engine.getRawData().reachSteps).toBe(1);
  });

  it('does not call a low hovering toe near the box a foot-down slip', () => {
    const h = harness();
    h.engine.startGame(CAL);
    h.feed(400, pose('right', 0.22, 0));
    h.feed(700, pose('right', 0.22, 0));
    h.feed(250, pose('right', 0.37, 0.18));
    h.feed(1300, pose('right', 0.52, 0.1));
    h.feed(250, pose('right', 0.37, 0.18));
    h.feed(400, pose('right', 0.22, 0));
    const r = h.engine.getRawData();
    expect(r.slipFootDown).toBe(0);
    expect(r.reachSteps).toBe(1);
  });

  it('still holds when the standing leg is lost', () => {
    const h = harness();
    h.engine.startGame(CAL);
    h.feed(1000, pose('right', 0.22, 0, { visibility: { [IDX.R_ANKLE]: 0.1 } }));
    expect(h.engine.getRawData().heldMs).toBeGreaterThan(800);
  });
});
