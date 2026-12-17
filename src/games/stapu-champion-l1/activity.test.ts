import { describe, it, expect, vi } from 'vitest';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { IDX, type Lm } from '@/lib/stapu/stapu-geometry';
import { TEST_HW_LL, stapuBody, type StapuBodyPose } from '@/lib/stapu/stapu-test-body';
import { createActivityEngine } from './activity';
import { computeStapuL1Score } from './scoring';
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
  const feed = (ms: number, frame: (() => Lm[] | null) | Lm[] | null) => {
    const end = now + ms;
    while (now < end && loop) {
      now += STEP;
      loop(typeof frame === 'function' ? frame() : frame, ctx, W, H);
    }
  };
  return {
    engine, feed, huds, poseLost,
    advanceReal: (ms: number) => { now += ms; },
    result: () => done as RawGameData | null,
  };
}

/** A body standing on `standing`, the other foot at gap g (LL) and lift. */
function pose(standing: 'right' | 'left', g: number, lift: number, extra: StapuBodyPose = {}): Lm[] {
  const foot = { side: g - TEST_HW_LL, lift };
  return stapuBody(standing === 'right' ? { leftFoot: foot, ...extra } : { rightFoot: foot, ...extra });
}

/** One full tap: rest, out (lifted), on the box, back (lifted), rest. */
function tap(
  h: ReturnType<typeof harness>, standing: 'right' | 'left', box: 'side' | 'cross',
  opts: { boxMs?: number; extra?: StapuBodyPose; extraOut?: StapuBodyPose } = {},
) {
  const target = box === 'side' ? 0.52 : -0.52;
  h.feed(700, pose(standing, 0.22, 0, opts.extra));
  h.feed(250, pose(standing, (0.22 + target) / 2, 0.15, { ...opts.extra, ...opts.extraOut }));
  h.feed(opts.boxMs ?? 300, pose(standing, target, 0, { ...opts.extra, ...opts.extraOut }));
  h.feed(250, pose(standing, (0.22 + target) / 2, 0.15, opts.extra));
  h.feed(400, pose(standing, 0.22, 0, opts.extra));
}

function cleanLeg(h: ReturnType<typeof harness>, standing: 'right' | 'left') {
  for (let i = 0; i < 10; i++) tap(h, standing, i % 2 === 0 ? 'side' : 'cross');
}

describe('Stapu Champion L1 engine', () => {
  it('scores a full clean round: 20 taps, both legs, reach and control measured', () => {
    const h = harness();
    h.engine.startGame(CAL);
    cleanLeg(h, 'right');
    h.feed(6500, pose('left', 0.22, 0)); // switch card, then standing on the left
    cleanLeg(h, 'left');
    h.feed(500, pose('left', 0.22, 0));
    const r = h.result();
    expect(r).not.toBeNull();
    if (!r) return;
    expect(r.cleanTaps).toBe(20);
    expect(r.standRightClean).toBe(10);
    expect(r.standLeftClean).toBe(10);
    expect(r.attempts).toBe(20);
    expect(r.slips).toBe(0);
    expect(r.missed).toBe(0);
    expect(r.legsCompleted).toBe(2);
    expect(r.cleanRun).toBe(1);
    expect(r.baseScore).toBe(120);
    expect(r.bonusScore).toBe(0);
    expect(r.standRightSideReachPct).toBeGreaterThanOrEqual(50);
    expect(r.standLeftCrossReachPct).toBeGreaterThanOrEqual(50);
    expect(r.standRightKneeWobblePct).toBeTypeOf('number');
    expect(r.standLeftTrunkLeanPct).toBeTypeOf('number');
    expect(r.elapsedSec).toBeLessThan(180);
    expect(computeStapuL1Score(r, 35).displayScore).toBeGreaterThan(0);
    // The switch card showed, with leg one's clean taps as gems.
    expect(h.huds.some(x => x.stage === 'switch' && x.switchGemsLit === 10)).toBe(true);
    // Lane friends cheered every clean round.
    expect(h.huds[h.huds.length - 1].cheerKey).toBe(10);
  });

  it('counts a foot left in the box as a foot-down slip, not a clean tap', () => {
    const h = harness();
    h.engine.startGame(CAL);
    tap(h, 'right', 'side', { boxMs: 1300 });
    const r = h.engine.getRawData();
    expect(r.cleanTaps).toBe(0);
    expect(r.slips).toBe(1);
    expect(r.slipFootDown).toBe(1);
    expect(r.standRightSlips).toBe(1);
    expect(r.slipLog[0]).toMatchObject({ type: 'footDown', leg: 'right', attempt: 1 });
  });

  it('counts hands off hips during a reach', () => {
    const h = harness();
    h.engine.startGame(CAL);
    tap(h, 'right', 'side', { extraOut: { leftWrist: { dx: 0.8 } }, boxMs: 600 });
    const r = h.engine.getRawData();
    expect(r.slipHandsOff).toBe(1);
    expect(r.supportTouches).toBe(0);
    expect(r.slips).toBe(1);
  });

  it('records a reach for the chair as support, never a slip', () => {
    const h = harness();
    h.engine.startGame(CAL);
    h.feed(700, pose('right', 0.22, 0));
    h.feed(250, pose('right', 0.37, 0.15, { rightWrist: { dx: 1.6 } }));
    h.feed(800, pose('right', 0.52, 0.12, { rightWrist: { dx: 1.6 } }));
    h.feed(150, pose('right', 0.52, 0));
    h.feed(250, pose('right', 0.37, 0.15));
    h.feed(400, pose('right', 0.22, 0));
    const r = h.engine.getRawData();
    expect(r.supportTouches).toBe(1);
    expect(r.slipHandsOff).toBe(0);
    expect(r.slips).toBe(0);
    expect(r.cleanTaps).toBe(1);
  });

  it('does not count a tap from the standing foot side on the other leg', () => {
    const h = harness();
    h.engine.startGame(CAL);
    // Standing on the right: a right-foot tap moves the wrong foot.
    h.feed(700, pose('right', 0.22, 0));
    h.feed(600, stapuBody({ rightFoot: { side: 0.3, lift: 0.12 } }));
    h.feed(400, pose('right', 0.22, 0));
    expect(h.engine.getRawData().cleanTaps).toBe(0);
  });

  it('leaves unmeasured values out and caps the round at 180 s on the play clock', () => {
    const h = harness();
    h.engine.startGame(CAL);
    h.feed(190000, pose('right', 0.22, 0));
    const r = h.result();
    expect(r).not.toBeNull();
    if (!r) return;
    expect(r.elapsedSec).toBe(180);
    expect(r.cleanTaps).toBe(0);
    expect(r.baseScore).toBe(0);
    expect(r.missed).toBeGreaterThan(10);
    expect(r.legsCompleted).toBe(1);
    expect('standRightSideReachPct' in r).toBe(false);
    expect('standRightKneeWobblePct' in r).toBe(false);
    expect('standLeftHipDropPct' in r).toBe(false);
  });

  it('holds the round while tracking is unsure, and reports pose lost after 3 s', () => {
    const h = harness();
    h.engine.startGame(CAL);
    h.feed(1000, pose('right', 0.22, 0));
    const before = h.engine.getRawData().elapsedSec;
    h.feed(4000, stapuBody({ visibility: { [IDX.L_KNEE]: 0.1 } }));
    expect(h.poseLost).toHaveBeenCalledWith(true);
    const r = h.engine.getRawData();
    expect(r.elapsedSec).toBeCloseTo(before, 0);
    expect(r.heldMs).toBeGreaterThan(3500);
    h.feed(200, pose('right', 0.22, 0));
    expect(h.poseLost).toHaveBeenLastCalledWith(false);
  });

  it('holds while off to one side, and excludes a pause from the play clock', () => {
    const h = harness();
    h.engine.startGame(CAL);
    h.feed(1000, pose('right', 0.22, 0, { hipX: 0.25 }));
    expect(h.huds[h.huds.length - 1]).toMatchObject({ held: true, heldReason: 'courtRoom' });
    h.engine.pause();
    h.advanceReal(10000);
    h.engine.resume();
    h.feed(1000, pose('right', 0.22, 0));
    const r = h.engine.getRawData();
    expect(r.pauseCount).toBe(1);
    expect(r.pausedTotalMs).toBe(10000);
    expect(r.elapsedSec).toBeLessThan(1.5);
  });
});

describe('Stapu Champion L1 HUD feedback', () => {
  it('records each attempt outcome for the progress pips and praises a clean tap', () => {
    const h = harness();
    h.engine.startGame(CAL);
    tap(h, 'right', 'side');
    expect(h.huds.some(x => x.cue === 'nice')).toBe(true);
    tap(h, 'right', 'cross', { boxMs: 1300 });
    const last = h.huds[h.huds.length - 1];
    expect(last.outcomesLeg1).toBe('cs');
    expect(last.outcomesLeg2).toBe('');
    expect(last.standing).toBe('right');
  });
});

describe('Stapu Champion L1 real-camera tap robustness', () => {
  /** One side tap at gap `g`, lift `lift` on the box, with extra pose options throughout. */
  function sideTapAt(h: ReturnType<typeof harness>, g: number, lift: number, extra: StapuBodyPose = {}) {
    h.feed(700, pose('right', 0.22, 0, extra));
    h.feed(250, pose('right', (0.22 + g) / 2, 0.18, extra));
    h.feed(300, pose('right', g, lift, extra));
    h.feed(250, pose('right', (0.22 + g) / 2, 0.18, extra));
    h.feed(400, pose('right', 0.22, 0, extra));
  }

  it('counts a tap while the wrists are hidden on the hips', () => {
    const h = harness();
    h.engine.startGame(CAL);
    sideTapAt(h, 0.52, 0, { visibility: { [IDX.L_WRIST]: 0.1, [IDX.R_WRIST]: 0.1 } });
    const r = h.engine.getRawData();
    expect(r.cleanTaps).toBe(1);
    expect(r.heldMs).toBe(0);
  });

  it('counts a tap while the moving foot is blurry', () => {
    const h = harness();
    h.engine.startGame(CAL);
    sideTapAt(h, 0.52, 0, { visibility: { [IDX.L_ANKLE]: 0.3, [IDX.L_KNEE]: 0.3 } });
    expect(h.engine.getRawData().cleanTaps).toBe(1);
  });

  it('counts a tap just inside the bigger box', () => {
    const h = harness();
    h.engine.startGame(CAL);
    sideTapAt(h, 0.38, 0);
    expect(h.engine.getRawData().cleanTaps).toBe(1);
  });

  it('counts a light toe tap with the heel lifted', () => {
    const h = harness();
    h.engine.startGame(CAL);
    sideTapAt(h, 0.52, 0.1);
    expect(h.engine.getRawData().cleanTaps).toBe(1);
  });

  it('does not call a low hovering toe near the box a foot-down slip', () => {
    const h = harness();
    h.engine.startGame(CAL);
    h.feed(700, pose('right', 0.22, 0));
    h.feed(250, pose('right', 0.37, 0.18));
    h.feed(1300, pose('right', 0.52, 0.1));
    h.feed(250, pose('right', 0.37, 0.18));
    h.feed(400, pose('right', 0.22, 0));
    const r = h.engine.getRawData();
    expect(r.slipFootDown).toBe(0);
    expect(r.cleanTaps).toBe(1);
  });

  it('still holds when the standing leg is lost', () => {
    const h = harness();
    h.engine.startGame(CAL);
    h.feed(1000, pose('right', 0.22, 0, { visibility: { [IDX.R_ANKLE]: 0.1 } }));
    expect(h.engine.getRawData().heldMs).toBeGreaterThan(800);
  });
});
