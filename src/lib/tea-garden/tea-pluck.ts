/**
 * tea-pluck.ts — the readers behind one pluck, for every Tea Garden level.
 * Pure: frames in, readings and events out.
 *
 *   the reach   the farther wrist toward the glowing leaves, arm lengths from
 *               the body's mid-line; held out at the leaves (at waist height,
 *               a generous band) for PLUCK.HOLD_MS, the leaves are plucked
 *   the turn    the shoulders turning to look over a shoulder (`squareness`
 *               falling), or the head turned well round with the shoulders
 *               following a little; held for TURN.HOLD_MS. Back square to
 *               the camera is the front again. The turn is timed, never
 *               scored for how far it goes (the source: "We use it to time
 *               the turn, not to score flexibility").
 *   the feet    each ankle against where it stood when the leaves were
 *               called: sideways in hip widths, upward in leg lengths. A foot
 *               that slides or steps (FEET.SHIFT_HW), or lifts off the slope
 *               (FEET.LIFT_LEG), for FEET.SUSTAIN_MS is a slip, once a pluck;
 *               both feet up together is a hop. On one leg only the
 *               standing foot is watched (`watchOnly`): it sliding is a
 *               shift, it leaving the slope a hop.
 *   the sway    the hip mid-point over the feet (the ankles' mid-point when
 *               the leaves were called), hip widths: its travel side to side
 *               through the reach and through the turn, and how fast it is
 *               moving now (the leaves glow brighter when it is quiet).
 *
 * Thresholds are lenient on purpose: a real phone camera jitters, and a
 * reading on the line must not cost a player a clean pluck.
 */
import { HoldTracker } from '@/lib/game/calibration-hold';
import {
  IDX, ankleMidX, headTurn, hipMidX, reachToward, squareness, vis,
  type HandsReading, type Lm, type Side,
} from './tea-geometry';
import type { SlipType, Steadiness } from './tea-types';

export const PLUCK = {
  /** The wrist this far from the mid-line toward the leaves, arm lengths ... */
  REACH_NEED: 0.85,
  /** ... at waist height: between these, shoulder line 0 to hip line 1. */
  V_MIN: 0.2,
  V_MAX: 1.7,
  /** ... for this long. */
  HOLD_MS: 180,
  /** A reach this far is a full one (the sparkle). */
  REACH_FULL: 1.0,
  /** Back in: both wrists no farther than this from the mid-line, arm lengths. */
  HOME_R: 0.6,
} as const;

export const TURN = {
  /** Turned: the shoulders this narrow against standing square ... */
  Q_TURNED: 0.88,
  /** ... or the head round this far (shoulder widths) with the shoulders at least this narrow. */
  HEAD_SW: 0.25,
  Q_WITH_HEAD: 0.95,
  HOLD_MS: 160,
  /** Facing the front again: the shoulders back to this. */
  Q_FRONT: 0.93,
  FRONT_HEAD_SW: 0.2,
  FRONT_MS: 300,
} as const;

export const FEET = {
  /** A foot slid or stepped: this far sideways from where it stood, hip widths ... */
  SHIFT_HW: 0.5,
  /** ... or lifted off the slope this high, leg lengths ... */
  LIFT_LEG: 0.1,
  /** ... for this long. */
  SUSTAIN_MS: 220,
  /** An ankle seen less surely than this is not read. */
  VIS_MIN: 0.3,
} as const;

export const SWAY = {
  /** The hips' side-to-side travel through a pluck, hip widths: steady up to this ... */
  STEADY_HW: 0.45,
  /** ... swayed up to this, a wobble beyond. */
  SWAY_HW: 0.8,
  /** How fast the hips are moving now, hip widths a second: calm under this, swaying under the next. */
  CALM_HW_S: 0.35,
  SWAY_HW_S: 0.9,
} as const;

export function steadinessOf(swayHW: number): Steadiness {
  if (!Number.isFinite(swayHW)) return 'none';
  return swayHW <= SWAY.STEADY_HW ? 'steady' : swayHW <= SWAY.SWAY_HW ? 'sway' : 'wobble';
}

// ---------------------------------------------------------------------------
// The reach
// ---------------------------------------------------------------------------

export interface ReachReading {
  r: number;
  v: number;
  hand: Side;
  /** The wrist is out at the leaves now. */
  atLeaves: boolean;
}

export class ReachReader {
  private readonly hold = new HoldTracker(PLUCK.HOLD_MS, 90);
  peak = 0;
  last: ReachReading | null = null;

  reset(): void {
    this.hold.reset();
    this.peak = 0;
    this.last = null;
  }

  /** Forget the frames in flight (a pause, a tracking hold); the peak stays. */
  resetFrames(): void {
    this.hold.reset();
  }

  /** One frame. True on the frame the leaves are plucked. */
  step(hands: HandsReading, side: Side, t: number): boolean {
    const { r, v, hand } = reachToward(hands, side);
    const atLeaves = r >= PLUCK.REACH_NEED && v >= PLUCK.V_MIN && v <= PLUCK.V_MAX;
    this.last = { r, v, hand, atLeaves };
    if (v >= PLUCK.V_MIN - 0.3 && v <= PLUCK.V_MAX + 0.2 && r > this.peak) this.peak = r;
    return this.hold.update(t, atLeaves).done;
  }
}

/** Both hands back in near the body. */
export function handsIn(hands: HandsReading): boolean {
  return Math.abs(hands.left.u) <= PLUCK.HOME_R && Math.abs(hands.right.u) <= PLUCK.HOME_R;
}

// ---------------------------------------------------------------------------
// The turn
// ---------------------------------------------------------------------------

export interface TurnReading {
  /** 1 square to the camera, smaller turned. */
  q: number;
  /** Head round toward the player's own left (+) or right (-), shoulder widths. */
  head: number;
}

export class TurnReader {
  private readonly turnHold = new HoldTracker(TURN.HOLD_MS, 80);
  private readonly frontHold = new HoldTracker(TURN.FRONT_MS, 120);
  last: TurnReading = { q: 1, head: 0 };
  /** The narrowest the shoulders went this pluck. */
  minQ = 1;

  private ref: number;

  constructor(private readonly swOverTr0: number, private readonly SW: number, private readonly leftDir: 1 | -1) {
    this.ref = swOverTr0;
  }

  /**
   * Standing square again before the next leaves: the shoulders' own square
   * reading becomes the reference, so a player who stands a little angled to
   * the phone is read against themselves. Never more than a little narrower
   * than at the camera check (a body still turned is not "square").
   */
  rebase(swOverTr: number): void {
    if (!Number.isFinite(swOverTr) || swOverTr <= 0) return;
    this.ref = Math.max(swOverTr, this.swOverTr0 * 0.88);
  }

  get reference(): number {
    return this.ref;
  }

  reset(): void {
    this.turnHold.reset();
    this.frontHold.reset();
    this.minQ = 1;
  }

  resetFrames(): void {
    this.turnHold.reset();
    this.frontHold.reset();
  }

  read(lm: readonly Lm[], aspect: number): TurnReading {
    this.last = { q: squareness(lm, aspect, this.ref), head: headTurn(lm, aspect, this.SW, this.leftDir) };
    if (this.last.q < this.minQ) this.minQ = this.last.q;
    return this.last;
  }

  /** Is the body turned to look over a shoulder now? Either shoulder: the side is noted, never required. */
  static turned(r: TurnReading): boolean {
    return r.q <= TURN.Q_TURNED || (Math.abs(r.head) >= TURN.HEAD_SW && r.q <= TURN.Q_WITH_HEAD);
  }

  static front(r: TurnReading): boolean {
    return r.q >= TURN.Q_FRONT && Math.abs(r.head) <= TURN.FRONT_HEAD_SW + 0.15;
  }

  /** One frame of the turn stage. True on the frame the turn is seen. */
  stepTurn(r: TurnReading, t: number): boolean {
    return this.turnHold.update(t, TurnReader.turned(r)).done;
  }

  /** One frame of coming back. True on the frame the player faces the front again. */
  stepFront(r: TurnReading, t: number): boolean {
    return this.frontHold.update(t, TurnReader.front(r)).done;
  }

  /** 0..1: how far into a turn the shoulders (or the head) are now, for the HUD. */
  static frac(r: TurnReading): number {
    const byQ = (1 - r.q) / (1 - TURN.Q_TURNED);
    const byHead = Math.abs(r.head) / TURN.HEAD_SW * 0.8;
    return Math.max(0, Math.min(1, Math.max(byQ, byHead)));
  }
}

// ---------------------------------------------------------------------------
// The feet
// ---------------------------------------------------------------------------

export interface FeetEvent {
  type: SlipType;
  foot: Side | 'both';
}

interface Anchor { x: number; y: number }

export class FeetWatch {
  private anchorL: Anchor | null = null;
  private anchorR: Anchor | null = null;
  private movedSinceL: number | null = null;
  private movedSinceR: number | null = null;
  private latched = false;
  /** On one leg: the standing foot, the only one watched (null: both). */
  private only: Side | null = null;
  /** Each foot's reading now: sideways (hip widths) and up (leg lengths) from where it stood; null if unseen. */
  shiftL: number | null = null;
  shiftR: number | null = null;
  liftL: number | null = null;
  liftR: number | null = null;

  constructor(private readonly HW: number, private readonly leg: number) {}

  /** Where the feet stand now becomes where they should stay (the leaves were just called). Both are watched. */
  anchor(lx: number, ly: number, rx: number, ry: number): void {
    this.anchorL = { x: lx, y: ly };
    this.anchorR = { x: rx, y: ry };
    this.only = null;
    this.rearm();
  }

  /**
   * Standing on one leg: where the standing foot stands now is where it should
   * stay, and the lifted foot is not watched (its own rule is the touch down).
   */
  anchorStanding(side: Side, x: number, y: number): void {
    if (side === 'left') this.anchorL = { x, y };
    else this.anchorR = { x, y };
    this.only = side;
    this.movedSinceL = null;
    this.movedSinceR = null;
  }

  /** The foot watched alone, or null when both are. */
  get standing(): Side | null {
    return this.only;
  }

  get anchored(): boolean {
    return this.anchorL !== null && this.anchorR !== null;
  }

  anchorMidX(): number | null {
    return this.anchorL && this.anchorR ? (this.anchorL.x + this.anchorR.x) / 2 : null;
  }

  /** Clear the latch: the next slip counts again. */
  rearm(): void {
    this.latched = false;
    this.movedSinceL = null;
    this.movedSinceR = null;
  }

  resetFrames(): void {
    this.movedSinceL = null;
    this.movedSinceR = null;
  }

  /** A foot is off its mark right now (for the HUD). */
  get moving(): boolean {
    return this.isOff(this.shiftL, this.liftL) || this.isOff(this.shiftR, this.liftR);
  }

  private isOff(shift: number | null, lift: number | null): boolean {
    return (shift !== null && shift >= FEET.SHIFT_HW) || (lift !== null && lift >= FEET.LIFT_LEG);
  }

  /** One frame. At most one slip until `rearm`. */
  step(lm: readonly Lm[], aspect: number, t: number): FeetEvent | null {
    const HW = Math.max(1e-6, this.HW);
    const leg = Math.max(1e-6, this.leg);
    const read = (i: number, a: Anchor | null): { shift: number; lift: number } | null => {
      const p = lm[i];
      if (!a || !p || vis(p) < FEET.VIS_MIN || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
      return { shift: (Math.abs(p.x - a.x) * aspect) / HW, lift: (a.y - p.y) / leg };
    };
    const l = this.only === 'right' ? null : read(IDX.L_ANKLE, this.anchorL);
    const r = this.only === 'left' ? null : read(IDX.R_ANKLE, this.anchorR);
    this.shiftL = l ? l.shift : null;
    this.liftL = l ? l.lift : null;
    this.shiftR = r ? r.shift : null;
    this.liftR = r ? r.lift : null;
    const offL = l !== null && this.isOff(l.shift, l.lift);
    const offR = r !== null && this.isOff(r.shift, r.lift);
    if (offL) this.movedSinceL ??= t;
    else this.movedSinceL = null;
    if (offR) this.movedSinceR ??= t;
    else this.movedSinceR = null;
    if (this.latched) return null;
    const longL = this.movedSinceL !== null && t - this.movedSinceL >= FEET.SUSTAIN_MS;
    const longR = this.movedSinceR !== null && t - this.movedSinceR >= FEET.SUSTAIN_MS;
    if (!longL && !longR) return null;
    this.latched = true;
    const upL = l !== null && l.lift >= FEET.LIFT_LEG;
    const upR = r !== null && r.lift >= FEET.LIFT_LEG;
    // On one leg the other foot is already up: the standing foot leaving the slope is a hop.
    if (this.only !== null) return { type: (this.only === 'left' ? upL : upR) ? 'hop' : 'footShift', foot: this.only };
    if (upL && upR) return { type: 'hop', foot: 'both' };
    return { type: 'footShift', foot: longL && longR ? 'both' : longL ? 'left' : 'right' };
  }
}

// ---------------------------------------------------------------------------
// The sway
// ---------------------------------------------------------------------------

export class SwayMeter {
  private base: number | null = null;
  private lo = Infinity;
  private hi = -Infinity;
  private loPhase = Infinity;
  private hiPhase = -Infinity;
  private prev: number | null = null;
  private prevT = 0;
  /** How fast the hips are moving now, hip widths a second (smoothed). */
  speed = 0;
  /** The hips' offset over the feet now, hip widths (+ toward the player's own left). */
  offset = 0;

  constructor(private readonly HW: number, private readonly leftDir: 1 | -1) {}

  /** The feet's mid-point, raw x: the hips are read over it. */
  setBase(x: number | null): void {
    this.base = x;
    this.lo = Infinity;
    this.hi = -Infinity;
    this.newPhase();
  }

  /** Start a new phase's own range (the reach, then the turn). */
  newPhase(): void {
    this.loPhase = Infinity;
    this.hiPhase = -Infinity;
  }

  resetFrames(): void {
    this.prev = null;
  }

  step(lm: readonly Lm[], aspect: number, t: number): void {
    const base = this.base ?? ankleMidX(lm);
    const off = ((hipMidX(lm) - base) * aspect * this.leftDir) / Math.max(1e-6, this.HW);
    this.offset = off;
    if (off < this.lo) this.lo = off;
    if (off > this.hi) this.hi = off;
    if (off < this.loPhase) this.loPhase = off;
    if (off > this.hiPhase) this.hiPhase = off;
    if (this.prev !== null) {
      const dt = Math.max(1, t - this.prevT);
      const v = Math.min(5, Math.abs(off - this.prev) / (dt / 1000));
      const a = Math.min(1, dt / 250);
      this.speed = this.speed + (v - this.speed) * a;
    }
    this.prev = off;
    this.prevT = t;
  }

  /** Travel side to side since the base was set, hip widths; NaN when nothing was read. */
  range(): number {
    return this.hi >= this.lo ? this.hi - this.lo : NaN;
  }

  phaseRange(): number {
    return this.hiPhase >= this.loPhase ? this.hiPhase - this.loPhase : NaN;
  }

  level(): 'calm' | 'sway' | 'wobble' {
    return this.speed <= SWAY.CALM_HW_S ? 'calm' : this.speed <= SWAY.SWAY_HW_S ? 'sway' : 'wobble';
  }
}
