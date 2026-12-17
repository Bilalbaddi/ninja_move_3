import { describe, it, expect, vi } from 'vitest';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { IDX, type Lm, type VisibleFrame } from '@/lib/stapu/stapu-geometry';
import { TEST_ASPECT, TEST_HW_LL, stapuBody, stapuDemoFrame, type StapuBodyPose } from '@/lib/stapu/stapu-test-body';
import { createActivityEngine } from './activity';
import { computeStapuL3Score } from './scoring';
import type { CalibrationData, FrameCallback, HUDState, RawGameData } from './types';
import { getGameConfig } from '@/config/games';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';

const W = 720;
const H = 1280;
const STEP = 33;
const LL = 0.25;

const CAL: CalibrationData = {
  LL,
  SW: 0.1,
  HW: TEST_HW_LL * LL,
  TR: 0.15,
  ankleFloorY: 0.85,
  toeFloorY: 0.85 + 0.05 * LL,
  leftDir: 1,
  wristBaseL: 0.12,
  wristBaseR: 0.12,
  hipDiffBase: 0,
  timestamp: 0,
};

function harness(vf?: VisibleFrame) {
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
  if (vf) engine.setVisibleFrame(vf);
  const ctx = createFakeCanvasContext();
  /** Feed `ms` of frames; a function frame gets the frame time since this call (a real-clock jump does not eat it). */
  const feed = (ms: number, frame: ((tl: number) => Lm[] | null) | Lm[] | null) => {
    let tl = 0;
    while (tl < ms && loop) {
      now += STEP;
      tl += STEP;
      loop(typeof frame === 'function' ? frame(tl) : frame, ctx, W, H);
    }
  };
  return {
    engine, feed, huds, poseLost,
    advanceReal: (ms: number) => { now += ms; },
    result: () => done as RawGameData | null,
    last: () => huds[huds.length - 1],
  };
}
type Harness = ReturnType<typeof harness>;
type Leg = 'right' | 'left';

interface PoseOpts {
  /** The whole body sideways, LL, positive toward the free leg's own side. */
  shift?: number;
  /** Hopping ankle lift, LL. */
  hopLift?: number;
  /** The free foot at floor level (it is in the air otherwise). */
  freeDown?: boolean;
  /** Hip sway, LL. */
  sway?: number;
  extra?: StapuBodyPose;
}

/** A body hopping on `stand`, the other foot in the air unless `freeDown`. */
function pose(stand: Leg, o: PoseOpts = {}): Lm[] {
  // Free = left: its own side is +x (leftDir 1); free = right: -x.
  const own = stand === 'right' ? 1 : -1;
  const hipX = 0.5 + (own * (o.shift ?? 0) * LL) / TEST_ASPECT;
  const freeFoot = o.freeDown ? { side: 0, lift: 0 } : { side: -0.05, lift: 0.35 };
  const hopFoot = { side: 0, lift: o.hopLift ?? 0 };
  return stapuBody({
    hipX,
    hipShift: o.sway ?? 0,
    ...(stand === 'right' ? { rightFoot: hopFoot, leftFoot: freeFoot } : { leftFoot: hopFoot, rightFoot: freeFoot }),
    ...o.extra,
  });
}

const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

interface HopOpts {
  /** Sway the hip this long after landing, ms (0.5 s by default; 2600 never settles). */
  swayMs?: number;
  /** Target LL; the box centre by default. */
  target?: number;
  /** A frame override during the hold, by local hold time. */
  inHold?: (tl: number) => PoseOpts | null;
  /** The free foot down while hopping out. */
  freeDownOut?: boolean;
  /** The free foot down while hopping back. */
  freeDownBack?: boolean;
  /** How long the body stays in the box, ms. */
  holdMs?: number;
  /** Wait at the centre before the hop, ms. */
  waitMs?: number;
  /** Override the wait frame. */
  wait?: PoseOpts;
}

/** One hop: wait at the centre, out (lifted), hold, back (lifted), stop at the centre. */
function hop(h: Harness, stand: Leg, box: 'free' | 'stand', o: HopOpts = {}) {
  const target = o.target ?? (box === 'free' ? 0.5 : -0.5);
  const swayMs = o.swayMs ?? 500;
  h.feed(o.waitMs ?? 700, pose(stand, o.wait ?? {}));
  h.feed(300, tl => {
    const k = ease(tl / 300);
    return pose(stand, { shift: target * k, hopLift: 0.12 * Math.sin(Math.PI * Math.min(1, tl / 300)), freeDown: o.freeDownOut });
  });
  h.feed(o.holdMs ?? 2300, tl => {
    const over = o.inHold?.(tl) ?? null;
    if (over) return pose(stand, { shift: target, ...over });
    const sway = tl < swayMs ? 0.06 * Math.sin((tl / 1000) * Math.PI * 2 * 2) : 0;
    return pose(stand, { shift: target, sway });
  });
  h.feed(300, tl => {
    const k = ease(tl / 300);
    return pose(stand, { shift: target * (1 - k), hopLift: 0.12 * Math.sin(Math.PI * Math.min(1, tl / 300)), freeDown: o.freeDownBack });
  });
  h.feed(700, pose(stand));
}

function cleanLeg(h: Harness, stand: Leg) {
  for (let i = 0; i < 10; i++) hop(h, stand, i % 2 === 0 ? 'free' : 'stand');
}

describe('Stapu Champion L3 engine', () => {
  it('scores twenty clean hops, each steady at about 0.5 s', () => {
    const h = harness();
    h.engine.startGame(CAL);
    cleanLeg(h, 'right');
    h.feed(6500, pose('left', { freeDown: true }));
    cleanLeg(h, 'left');
    h.feed(500, pose('left'));
    const r = h.result();
    expect(r).not.toBeNull();
    if (!r) return;
    expect(r.cleanLandings).toBe(20);
    expect(r.standRightClean).toBe(10);
    expect(r.standLeftClean).toBe(10);
    expect(r.landings).toBe(20);
    expect(r.attempts).toBe(20);
    expect(r.slips).toBe(0);
    expect(r.unsettledLandings).toBe(0);
    expect(r.missed).toBe(0);
    expect(r.cleanRun).toBe(1);
    expect(r.legsCompleted).toBe(2);
    expect(r.baseScore).toBe(120);
    expect(r.bonusScore).toBe(0);
    expect(r.standRightSettleSec).toBeGreaterThanOrEqual(0.4);
    expect(r.standRightSettleSec).toBeLessThanOrEqual(0.7);
    expect(r.standLeftSettleSec).toBeGreaterThanOrEqual(0.4);
    expect(r.standLeftSettleSec).toBeLessThanOrEqual(0.7);
    expect(r.standRightKneeWobblePct).toBeTypeOf('number');
    expect(r.standLeftTrunkLeanPct).toBeTypeOf('number');
    expect(computeStapuL3Score(r, 35).displayScore).toBeGreaterThan(0);
    // The switch card showed leg one's clean landings as gems; the lane cheered.
    expect(h.huds.some(x => x.stage === 'switch' && !x.resting && x.switchGemsLit === 10)).toBe(true);
    expect(h.last().cheerKey).toBe(10);
    expect(h.last().bigCheerKey).toBe(2);
  });

  it('counts the free foot down during the hold as a slip', () => {
    const h = harness();
    h.engine.startGame(CAL);
    hop(h, 'right', 'free', { inHold: tl => (tl > 900 && tl < 1300 ? { freeDown: true } : null) });
    const r = h.engine.getRawData();
    expect(r.slipFootDown).toBe(1);
    expect(r.slips).toBe(1);
    expect(r.cleanLandings).toBe(0);
    expect(r.slipLog[0]).toMatchObject({ type: 'footDown', leg: 'right', attempt: 1 });
  });

  it('counts a second small hop after landing as an extra hop', () => {
    const h = harness();
    h.engine.startGame(CAL);
    hop(h, 'right', 'free', { inHold: tl => (tl > 900 && tl < 1100 ? { hopLift: 0.14 } : null) });
    const r = h.engine.getRawData();
    expect(r.slipHop).toBe(1);
    expect(r.cleanLandings).toBe(0);
  });

  it('files a landing that sways past the hold as not steady in time, not a slip', () => {
    const h = harness();
    h.engine.startGame(CAL);
    hop(h, 'right', 'free', { swayMs: 2600 });
    const r = h.engine.getRawData();
    expect(r.unsettledLandings).toBe(1);
    expect(r.landings).toBe(1);
    expect(r.cleanLandings).toBe(0);
    expect(r.slips).toBe(0);
    expect('standRightSettleSec' in r).toBe(false);
  });

  it('counts stepping across with the free foot on the floor as a foot-down', () => {
    const h = harness();
    h.engine.startGame(CAL);
    hop(h, 'right', 'free', { freeDownOut: true });
    const r = h.engine.getRawData();
    expect(r.slipFootDown).toBe(1);
    expect(r.cleanLandings).toBe(0);
  });

  it('files a landing short of the box as a miss, not a slip', () => {
    const h = harness();
    h.engine.startGame(CAL);
    hop(h, 'right', 'free', { target: 0.28 });
    const r = h.engine.getRawData();
    expect(r.missed).toBe(1);
    expect(r.attempts).toBe(1);
    expect(r.landings).toBe(0);
    expect(r.slips).toBe(0);
    // A leg with no clean landing saves no time to steady.
    expect('standRightSettleSec' in r).toBe(false);
  });

  it('counts nothing for the free foot resting at the centre between hops', () => {
    const h = harness();
    h.engine.startGame(CAL);
    hop(h, 'right', 'free');
    h.feed(3000, pose('right', { freeDown: true }));
    hop(h, 'right', 'stand');
    const r = h.engine.getRawData();
    expect(r.slips).toBe(0);
    expect(r.attempts).toBe(2);
    expect(r.cleanLandings).toBe(2);
  });

  it('asks for the other leg and lights nothing when the wrong foot is up', () => {
    const h = harness();
    h.engine.startGame(CAL);
    // Leg one stands on the right; here the right foot is up and the left down.
    h.feed(3000, stapuBody({ rightFoot: { lift: 0.35 } }));
    expect(h.huds.some(x => x.cue === 'otherLeg')).toBe(true);
    expect(h.engine.court().lit).toBe(false);
    expect(h.engine.getRawData().attempts).toBe(0);
  });

  it('gives the same outcome through a pause and a framing hold in the middle of a hold', () => {
    const h = harness();
    h.engine.startGame(CAL);
    let paused = false;
    hop(h, 'right', 'free', {
      inHold: tl => {
        if (tl > 1000 && !paused) {
          paused = true;
          h.engine.pause();
          h.advanceReal(5000);
          h.engine.resume();
        }
        return null;
      },
    });
    hop(h, 'right', 'stand', {
      holdMs: 3200,
      inHold: tl => (tl > 900 && tl < 1700 ? { extra: { visibility: { [IDX.L_KNEE]: 0.1 } } } : null),
    });
    const r = h.engine.getRawData();
    expect(r.pauseCount).toBe(1);
    expect(r.heldMs).toBeGreaterThan(500);
    expect(r.cleanLandings).toBe(2);
    expect(r.slips).toBe(0);
    expect(r.unsettledLandings).toBe(0);
  });

  it('keeps every number finite and caps the round at 270 s on the play clock', () => {
    const h = harness();
    h.engine.startGame(CAL);
    h.feed(280000, stapuBody());
    const r = h.result();
    expect(r).not.toBeNull();
    if (!r) return;
    expect(r.elapsedSec).toBe(270);
    expect(r.cleanLandings).toBe(0);
    for (const [k, v] of Object.entries(r)) {
      if (typeof v === 'number') expect(Number.isFinite(v), k).toBe(true);
    }
    expect('standRightSettleSec' in r).toBe(false);
    expect('standRightKneeWobblePct' in r).toBe(false);
  });

  it('counts the free foot down during the hop back as a slip', () => {
    const h = harness();
    h.engine.startGame(CAL);
    hop(h, 'right', 'free', { freeDownBack: true });
    const r = h.engine.getRawData();
    expect(r.slipFootDown).toBe(1);
    expect(r.cleanLandings).toBe(0);
  });

  it('never holds for court room while the player stands still in a box', () => {
    // The court fits around the centre, but the old body-relative rule would fail in a box.
    const h = harness({ x0: 0.11, x1: 0.8, y0: 0, y1: 1 });
    h.engine.startGame(CAL);
    h.feed(700, pose('right'));
    h.feed(300, tl => pose('right', { shift: 0.5 * ease(tl / 300), hopLift: 0.12 * Math.sin(Math.PI * Math.min(1, tl / 300)) }));
    h.feed(12000, pose('right', { shift: 0.5 }));
    expect(h.huds.some(x => x.heldReason === 'courtRoom')).toBe(false);
    expect(h.huds.some(x => x.cue === 'hold')).toBe(true);
    expect(h.engine.getRawData().heldMs).toBe(0);
  });

  it('holds with "Step back to the middle." and lights nothing when the boxes do not fit', () => {
    const h = harness({ x0: 0.3, x1: 0.7, y0: 0, y1: 1 });
    h.engine.startGame(CAL);
    h.feed(3000, pose('right'));
    expect(h.last()).toMatchObject({ held: true, heldReason: 'courtRoom' });
    expect(h.engine.court()).toMatchObject({ lit: false, centre: null, phase: 'place' });
    expect(h.engine.getRawData().elapsedSec).toBeLessThan(0.2);
  });

  it('scores the hops all the way to the score card', () => {
    const h = harness();
    h.engine.startGame(CAL);
    h.feed(125000, tl => stapuDemoFrame(3, tl));
    const r = h.result();
    expect(r).not.toBeNull();
    if (!r) return;
    // The board's tally and the raw data agree, and the score card turns them into a score.
    expect(h.last().cleanLandings).toBe(r.cleanLandings);
    expect(r.baseScore).toBe(r.cleanLandings * 6);
    const config = getGameConfig('stapu-champion-l3');
    expect(config).toBeDefined();
    if (!config) return;
    const card = scoreCardInputsFor(config, r as unknown as Record<string, unknown>, 35);
    expect(card?.score).toBeGreaterThan(0);
    expect(card?.takeaway?.headline).toBe(`${r.cleanLandings} of 20 clean landings`);
  });

  it('still counts clean landings through camera-style landmark jitter', () => {
    // Deterministic noise on every landmark, about 4 px on a 720p frame.
    let seed = 7;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647 - 0.5;
    };
    const amp = 0.02 * LL;
    const noisy = (lm: Lm[]): Lm[] => lm.map(p => ({ ...p, x: p.x + (rnd() * amp) / TEST_ASPECT, y: p.y + rnd() * amp }));
    const h = harness();
    h.engine.startGame(CAL);
    h.feed(125000, tl => noisy(stapuDemoFrame(3, tl)));
    const r = h.result();
    expect(r).not.toBeNull();
    if (!r) return;
    expect(r.attempts).toBe(20);
    expect(r.cleanLandings).toBe(18);
    expect(r.slips).toBe(2);
  });

  it('plays the preview script as written: one slip per leg, in the fourth hop', () => {
    const h = harness();
    h.engine.startGame(CAL);
    h.feed(125000, tl => stapuDemoFrame(3, tl));
    const r = h.result();
    expect(r).not.toBeNull();
    if (!r) return;
    expect(r.attempts).toBe(20);
    expect(r.cleanLandings).toBe(18);
    expect(r.slipFootDown).toBe(2);
    expect(r.slipLog[0]).toMatchObject({ leg: 'right', attempt: 4 });
    expect(r.slipLog[1]).toMatchObject({ leg: 'left', attempt: 4 });
    expect(r.legsCompleted).toBe(2);
  });

  it('names the standing leg first on each leg, and rests once after three slips in a row', () => {
    const h = harness();
    h.engine.startGame(CAL);
    expect(h.huds.find(x => x.cue !== null)?.cue).toBe('standRight');
    const slip = (box: 'free' | 'stand') => hop(h, 'right', box, { inHold: tl => (tl > 900 && tl < 1300 ? { freeDown: true } : null) });
    slip('free');
    slip('stand');
    slip('free');
    expect(h.last().resting).toBe(true);
    h.feed(6500, pose('right', { freeDown: true }));
    expect(h.last().resting).toBe(false);
    for (let i = 3; i < 10; i++) hop(h, 'right', i % 2 === 0 ? 'free' : 'stand');
    h.feed(6500, pose('left', { freeDown: true }));
    const leg2 = h.huds.filter(x => x.leg === 2 && x.cue !== null);
    expect(leg2[0]?.cue).toBe('standLeft');
    const r = h.engine.getRawData();
    expect(r.restBreaks).toBe(1);
    expect(r.slips).toBe(3);
    expect(r.standRightClean).toBe(7);
    expect(r.cleanRun).toBe(0);
  });
});
