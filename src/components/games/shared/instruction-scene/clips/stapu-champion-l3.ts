/**
 * Stapu Champion · Level 3, The Final (`stapu-champion-l3`): the real stapu.
 * Standing on one leg in the centre mark, hands on hips, the other foot held
 * up behind the standing calf, she hops sideways into the lit box, holds the
 * landing still for two seconds, and hops back to the centre. Each round is
 * the free-side box, then the standing-side box (`hopBoxFor`); right leg
 * first, then the left.
 *
 * Every pose comes from `stapu-shared.ts`, solved on the real rig: Level 1's
 * hands on the hips, weight shift and lift, and Level 3's tuck, gather,
 * push-off, flight and landing (`STAPU_HOP_ROWS`), where the flight is a true
 * free fall and the landing absorbs on a bending knee. See that file's
 * Level 3 header for the physics.
 *
 * ── ONE ATTEMPT (Section 2 of the brief) ──
 *
 *   LIT      the box lights; she reacts after 300 ms.
 *   GATHER   300 ms: knee 174 to 150, the pelvis 2.6 cm lower, level.
 *   PUSH-OFF 120 ms: heel up, toes last.
 *   FLIGHT   280 ms to the free side, 260 ms to the standing side.
 *   LANDING  toe pad, then heel; the knee bends to 141 and rises to soft;
 *            still 600 ms after touchdown.
 *   HOLD     still in the box until 2100 ms after touchdown.
 *   HOP BACK the same, back onto the centre mark.
 *   STOP     still in the centre 1400 ms from touchdown (600 of landing, then
 *            800 still) before the next box lights. The engine files the
 *            attempt 500 ms after the foot is flat in the centre and lights
 *            the next box 400 ms after that; this keeps her next take-off
 *            well after its light.
 *
 * ── CHAPTERS ──
 *
 * One per card (`ClipChapter`), each starting where the one before stopped:
 *   1 the two-foot start, onto the right leg, attempt 1 (free-side box);
 *   2 the free foot down, both feet still, back onto the right leg, held;
 *   3 attempt 2 (standing-side box) from LIT through the landing, at half speed;
 *   4 the rest of attempt 2: the hold, the hop back, the stop;
 *   5 attempt 3 (free-side box);
 *   6 attempt 4 (standing-side box) ends the round; both feet down, onto the
 *     left leg, one mirrored attempt to its free-side box, and both feet down.
 */

import type { ClipChapter, InstructionClip, Keyframe } from '../clip-types';
import {
  STAPU_HOP_D,
  STAPU_HOP_GATHER,
  STAPU_HOP_MS,
  STAPU_HOP_ROWS,
  STAPU_RUN_MS,
  stapuBodyKey,
  stapuHopBody,
  stapuHopStance,
  stapuHopTuck,
  stapuOneLeg,
  stapuStart,
  stapuSweep,
  stapuWeightShift,
  type StapuBody,
  type StapuHopDir,
  type StapuSide,
} from './stapu-shared';

/** The two boxes, as `stapu-hops.ts` names them. */
export type StapuHopBox = 'free' | 'stand';

/** One attempt's timing, ms (Section 9 of the brief). */
export const STAPU_L3_MS = Object.freeze({
  /** The box lights; she reacts after this. */
  LIT: 300,
  /** Still in the box, from touchdown, before the gather for the hop back. */
  HOLD: 2100,
  /** Still in the centre after the landing back, before the next box lights. */
  STOP: 800,
  /** The free foot tucks up behind the standing calf. */
  TUCK: 400,
  /** Still in the stance before the first box of a leg lights. */
  READY: 700,
});

/** One hop inside an attempt. Every time is clip time, ms. */
export interface StapuHopTimes {
  readonly dir: StapuHopDir;
  /** The take-off foot's spot, fraction of height toward the free side. */
  readonly fromX: number;
  readonly toX: number;
  /** The gather starts. */
  readonly gather: number;
  /** The crouch is deepest; the push-off starts. */
  readonly push: number;
  /** The toes leave the floor. */
  readonly takeoff: number;
  /** The toes touch down. */
  readonly touchdown: number;
  /** The knee is deepest. */
  readonly deepest: number;
  /** Back to the soft stance, still. */
  readonly settled: number;
}

/** One attempt in the clip. */
export interface StapuL3Attempt {
  /** The card (chapter index) it starts on. */
  readonly card: number;
  readonly standing: StapuSide;
  readonly box: StapuHopBox;
  /** 0-based within the leg. */
  readonly index: number;
  readonly lit: number;
  readonly hopIn: StapuHopTimes;
  readonly hopBack: StapuHopTimes;
  /** The next box may light. */
  readonly end: number;
}

/** What the body is doing between attempts. */
export type StapuL3SegmentKind = 'start' | 'shift' | 'lift' | 'tuck' | 'stance' | 'untuck' | 'unlift' | 'shiftBack' | 'twoFeet';

export interface StapuL3Segment {
  readonly kind: StapuL3SegmentKind;
  readonly standing: StapuSide;
  readonly t0: number;
  readonly t1: number;
}

const R = STAPU_RUN_MS;
const M = STAPU_L3_MS;
const H = STAPU_HOP_MS;

class Timeline {
  t = 0;
  readonly keys: Keyframe[] = [];
  readonly segments: StapuL3Segment[] = [];
  readonly attempts: StapuL3Attempt[] = [];
  private readonly count: Record<StapuSide, number> = { L: 0, R: 0 };

  private seg(kind: StapuL3SegmentKind, standing: StapuSide, ms: number, at: ((p: number) => StapuBody) | null, steps = 12): void {
    const t0 = this.t;
    if (at) this.keys.push(...stapuSweep(t0, t0 + ms, at, steps));
    this.segments.push({ kind, standing, t0, t1: t0 + ms });
    this.t = t0 + ms;
  }

  private still(kind: StapuL3SegmentKind, standing: StapuSide, ms: number, body: StapuBody): void {
    this.keys.push(stapuBodyKey(this.t + ms, body));
    this.segments.push({ kind, standing, t0: this.t, t1: this.t + ms });
    this.t += ms;
  }

  start(ms: number): void {
    if (this.keys.length === 0) this.keys.push(stapuBodyKey(0, stapuStart()));
    this.still('start', 'R', ms, stapuStart());
  }

  /** Onto `s`: weight over the standing foot, the free foot up and tucked, held `holdMs`. */
  onto(s: StapuSide, holdMs: number): void {
    this.seg('shift', s, R.SHIFT, (p) => stapuWeightShift(s, p));
    this.seg('lift', s, R.LIFT, (p) => stapuOneLeg(s, 'lift', p));
    this.seg('tuck', s, M.TUCK, (p) => stapuHopTuck(s, p));
    if (holdMs > 0) this.still('stance', s, holdMs, stapuHopStance(s, 0));
  }

  /** Off `s`: the free foot down, the weight back to the middle, held `holdMs`. */
  off(s: StapuSide, holdMs: number): void {
    this.seg('untuck', s, M.TUCK, (p) => stapuHopTuck(s, 1 - p));
    this.seg('unlift', s, R.LIFT, (p) => stapuOneLeg(s, 'lift', 1 - p));
    this.seg('shiftBack', s, R.SHIFT_BACK, (p) => stapuWeightShift(s, 1 - p));
    if (holdMs > 0) this.still('twoFeet', s, holdMs, stapuStart());
  }

  stance(s: StapuSide, ms: number): void {
    this.still('stance', s, ms, stapuHopStance(s, 0));
  }

  /** One hop from the spot `fromX` in direction `dir`, starting with the gather at `this.t`. */
  private hop(s: StapuSide, dir: StapuHopDir, fromX: number): StapuHopTimes {
    const gather = this.t;
    STAPU_HOP_GATHER.forEach((row, i) => {
      if (i > 0) this.keys.push({ ...stapuBodyKey(gather + i * H.GATHER_ROW, stapuHopBody(s, row, fromX)), ease: 'linear' });
    });
    const push = gather + H.GATHER;
    const rows = STAPU_HOP_ROWS[dir];
    rows.forEach((row, i) => {
      if (i > 0) this.keys.push({ ...stapuBodyKey(push + i * H.ROW, stapuHopBody(s, row, fromX)), ease: 'linear' });
    });
    const takeoff = push + H.PUSH;
    const touchdown = takeoff + H.FLIGHT[dir];
    const settled = touchdown + H.LAND;
    this.t = settled;
    const toX = fromX + (dir === 'free' ? STAPU_HOP_D : -STAPU_HOP_D);
    return { dir, fromX, toX, gather, push, takeoff, touchdown, deepest: touchdown + H.DEEP[dir], settled };
  }

  /**
   * One attempt from the centre mark: lit, hop in, hold, hop back, stop.
   * `stopAt` ends it early (a card boundary is placed by the caller).
   */
  attempt(card: number, s: StapuSide, box: StapuHopBox): StapuL3Attempt {
    const lit = this.t;
    const index = this.count[s];
    this.count[s] += 1;
    this.still('stance', s, M.LIT, stapuHopStance(s, 0));
    const hopIn = this.hop(s, box, 0);
    // HOLD: still in the box until HOLD after touchdown.
    const holdEnd = hopIn.touchdown + M.HOLD;
    this.still('stance', s, holdEnd - this.t, stapuHopStance(s, hopIn.toX));
    const hopBack = this.hop(s, box === 'free' ? 'stand' : 'free', hopIn.toX);
    this.still('stance', s, M.STOP, stapuHopStance(s, 0));
    const a: StapuL3Attempt = { card, standing: s, box, index, lit, hopIn, hopBack, end: this.t };
    this.attempts.push(a);
    return a;
  }
}

function build(): { keys: Keyframe[]; attempts: StapuL3Attempt[]; segments: StapuL3Segment[]; chapters: ClipChapter[]; duration: number } {
  const tl = new Timeline();
  const chapters: ClipChapter[] = [];
  let from = 0;
  const close = (to: number, rate?: number): void => {
    chapters.push(rate ? { fromMs: from, toMs: to, rate } : { fromMs: from, toMs: to });
    from = to;
  };

  // Card 1: the two-foot start, onto the right leg, attempt 1 (free-side box).
  tl.start(300);
  tl.onto('R', M.READY);
  tl.attempt(0, 'R', 'free');
  close(tl.t);
  // Card 2: the free foot down, both feet still with the court in view, back onto the right leg, held.
  tl.off('R', 1800);
  tl.onto('R', 1500);
  close(tl.t);
  // Cards 3 and 4: attempt 2 (standing-side box); card 3 is LIT to the end of the landing, at half speed.
  const a2 = tl.attempt(2, 'R', 'stand');
  close(a2.hopIn.settled, 0.5);
  close(tl.t);
  // Card 5: attempt 3 (free-side box).
  tl.attempt(4, 'R', 'free');
  close(tl.t);
  // Card 6: attempt 4 (standing-side box) ends the round; the swap; one attempt on the left leg.
  tl.attempt(5, 'R', 'stand');
  tl.off('R', 600);
  tl.onto('L', M.READY);
  tl.attempt(5, 'L', 'free');
  tl.off('L', 300);
  close(tl.t);
  const duration = tl.t + 300;
  tl.keys.push(stapuBodyKey(duration, stapuStart()));
  return { keys: tl.keys, attempts: tl.attempts, segments: tl.segments, chapters, duration };
}

const BUILT = build();

/** Every attempt in the clip, in order. The prop layer draws the same court. */
export const STAPU_L3_ATTEMPTS: readonly StapuL3Attempt[] = Object.freeze(BUILT.attempts);
/** What the body does between attempts. */
export const STAPU_L3_SEGMENTS: readonly StapuL3Segment[] = Object.freeze(BUILT.segments);
/** One chapter per card; each starts where the one before stopped. */
export const STAPU_L3_CHAPTERS: readonly ClipChapter[] = Object.freeze(BUILT.chapters);

const FIRST = STAPU_L3_ATTEMPTS[0];

export const STAPU_CHAMPION_L3_CLIP: InstructionClip = {
  id: 'stapu-champion-l3',
  activityName: 'Stapu Champion · Level 3',
  durationMs: BUILT.duration,
  // Mid the first hold: still on one leg in the box, the position that most needs teaching.
  stillAtMs: Math.round((FIRST.hopIn.touchdown + FIRST.hopBack.gather) / 2),
  chapters: STAPU_L3_CHAPTERS,
  scoredMovement:
    'src/games/stapu-champion-l3/activity.ts processPlay: each frame is a HopFrame for StapuHopMachine '
    + '(stapu-hops.ts): hopX = the hopping ankle x * aspect * own / LL, LL = hip-knee + knee-ankle averaged '
    + 'over both legs at calibration (stapu-geometry.ts bodySizes); hopLift = its height above the calibrated '
    + 'ankle floor line in LL; hopAtFloor / freeAtFloor = the shared footAtFloor test; hipX = the hip mid-point '
    + 'in the same units; handsOnHips = both wrists under HANDS_OFF_SW 0.45 beyond their calibrated distance '
    + 'from the hips. The court centre is placed where the hopping ankle stands; the boxes are centred '
    + 'HOP_BOX_LL 0.5 either side (landing zone ±HOP_ZONE_HALF_LL 0.18, centre zone ±HOP_CENTRE_HALF_LL '
    + '0.15), each round the free-side box then the standing-side box (hopBoxFor), GAME.ATTEMPTS_PER_LEG 10 '
    + 'per leg, right leg first (GAME.STANDING). A box lights after HOP_READY_MS 400 on one leg in the centre, '
    + 'hands on hips; take-off is the ankle leaving the centre zone; a landing is the ankle in the box within '
    + 'HOP_LAND_FLOOR_LL 0.05 of the floor line for HOP_LAND_MS 80; the hold is HOP_HOLD_MS 2000 from '
    + 'touchdown, with an extra hop (EXTRA_HOP_LIFT_LL 0.08 up or EXTRA_HOP_SHIFT_LL 0.1 across, after '
    + 'EXTRA_HOP_GRACE_MS 250) a slip; time to steady is SteadyDetector (hip speed under STEADY_SPEED_LL_S '
    + '0.2, within STEADY_DRIFT_LL 0.04, for STEADY_HOLD_MS 400); the attempt ends HOP_BACK_MS 500 back in '
    + 'the centre at floor level, clean when it landed, became steady and slipped nowhere (free foot down, '
    + 'extra hop, hands off). This clip hops 0.3986 m each way (0.5 LL in a phone 3 m in front at hip height), '
    + 'landing the ankle on each box centre and back on the centre mark; each hop is a 300 ms gather (knee '
    + '174 to 150), a 120 ms push-off (heel up 20 degrees, toes last), a free-fall flight of 260-280 ms '
    + '(pelvis up 8.9-9.0 cm at g 9.81, constant sideways speed) and a 600 ms landing (toe pad then heel, knee '
    + 'to 141, back to 174); she holds still 2100 ms from touchdown, the free foot 11+ cm up throughout and the '
    + 'wrists fixed on the hips. The pose check runs every attempt through the real machine and detector.',
  keys: BUILT.keys,
};
