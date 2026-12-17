/**
 * kathak-turn.ts — reads one turn on the spot from a front camera.
 *
 * The signal is the shoulder width against the calibrated `SW0`: near one
 * square on (facing or with the back to the camera), near zero side-on. A turn
 * is counted in quarters: wide to narrow is one quarter, narrow back to wide is
 * another. Pure; stepped once per frame with the round clock and the smoothed
 * landmarks.
 */
import {
  IDX, faceState, faceSurelySeen, hipMidX, round1, shoulderMidX, shoulderRatio, vis,
  type FaceState, type Lm, type TurnDir,
} from './kathak-geometry';

/** The body is wide (square on) at or above this shoulder ratio. */
export const WIDE_RATIO = 0.85; // about 32 degrees from square
/** The body is narrow (side-on) at or below this shoulder ratio. */
export const NARROW_RATIO = 0.4; // about 66 degrees from square; side-on reads near zero
/** Square: the ratio at about 18 degrees from square, where a turn starts and ends. */
export const SQUARE_RATIO = 0.95;
/** The ratio must stay under WIDE_RATIO this long after "go" for a turn to start. */
export const START_CONFIRM_MS = 150; // five frames: one noisy frame is not a turn
/** Arrival: square again for this long ... */
export const ARRIVE_SQUARE_MS = 150;
/** ... or above WIDE_RATIO and no longer rising for this long. */
export const ARRIVE_REST_MS = 300; // the body has come to rest a little short of square
/** The ratio must rise by more than this to count as still rising. */
export const RISE_EPS = 0.01;
/** The nose must sit this share of SW0 to one side of the shoulder mid-point to read a direction. */
export const NOSE_LEAD_SW = 0.15; // the head leads the turn
/** The nose is read this long before and after the turn start. */
export const NOSE_WINDOW_MS = 600;
/** The nose must be at least this visible to be read. */
export const NOSE_MIN_VIS = 0.5;
/** A stall: this long with no progress while turning. */
export const STALL_MS = 2500; // a pause long enough that the turn has truly stopped
/** No progress: the ratio moves less than this ... */
export const STALL_RATIO_BAND = 0.05;
/** ... and the hip mid-point less than this, in LL. */
export const STALL_HIP_LL = 0.05;

export type Facing = 'front' | 'back';

export interface TurnSpec {
  /** Round-clock time of the "go" stroke, ms. */
  goAt: number;
  /** The direction the voice called. */
  called: TurnDir;
  /** The turn's size in quarters (2 for a half turn, 4 for a full turn). */
  quarters: number;
  /** Which way the body faces when the turn begins. */
  startFacing: Facing;
  LL: number;
  SW0: number;
  aspect: number;
  /** +1 when anatomical left lies at larger raw x (calibration). */
  leftDir: 1 | -1;
}

export type TurnEvent =
  | { kind: 'start'; at: number }
  | { kind: 'quarter'; quarters: number }
  | { kind: 'stall'; quarters: number }
  | { kind: 'arrive'; at: number; face: FaceState };

interface NoseSample { t: number; off: number; ok: boolean }

const NOSE_KEEP_MS = 4000;

export class TurnTracker {
  readonly spec: TurnSpec;
  ratio = 1;
  started = false;
  startAt: number | null = null;
  arrived = false;
  arrivalAt: number | null = null;
  arrivalFace: FaceState = 'unknown';
  /** Quarters gained so far (0 .. spec.quarters). */
  quarters = 0;
  /** The direction read from the nose (or the called one when the nose never showed). */
  direction: TurnDir | null = null;
  /** True once a stall has been reported in this turn. */
  stalled = false;

  private lastSquareAt: number | null = null;
  private belowSince: number | null = null;
  private extreme: 'wide' | 'narrow' = 'wide';
  private expected: Facing;
  private nose: NoseSample[] = [];
  // arrival
  private squareSince: number | null = null;
  private peak = 0;
  private peakAt = 0;
  // stall
  private anchorAt = 0;
  private anchorMin = 0;
  private anchorMax = 0;
  private anchorHip = 0;
  private anchorQuarters = 0;
  private anchorSteps = 0;

  constructor(spec: TurnSpec) {
    this.spec = spec;
    this.expected = spec.startFacing;
  }

  /** Whole-turn progress as a share 0..1 (quarters plus the share of the current one). */
  progress(): number {
    if (!this.started) return 0;
    if (this.arrived) return 1;
    const r = Math.max(0, Math.min(1, this.ratio));
    const part = this.extreme === 'wide' ? (1 - r) : r; // heading narrow, or heading wide
    return Math.min(1, (this.quarters + Math.min(0.95, part)) / this.spec.quarters);
  }

  /** The facing the body is expected to show now. */
  facing(): Facing {
    return this.expected;
  }

  /** Turn time, seconds with one decimal, once arrived. */
  turnSec(): number | null {
    if (this.startAt === null || this.arrivalAt === null) return null;
    return round1(Math.max(0, this.arrivalAt - this.startAt) / 1000);
  }

  /** Step one frame. `steps` is the step counter's running total. Returns the events of this frame. */
  step(t: number, lm: readonly Lm[], steps: number): TurnEvent[] {
    const out: TurnEvent[] = [];
    if (this.arrived) return out;
    const s = this.spec;
    const ratio = shoulderRatio(lm, s.aspect, s.SW0);
    this.ratio = ratio;
    this.recordNose(t, lm);

    if (!this.started) {
      if (t < s.goAt) return out;
      if (ratio >= SQUARE_RATIO) this.lastSquareAt = t;
      if (ratio < WIDE_RATIO) {
        if (this.belowSince === null) this.belowSince = t;
        if (t - this.belowSince >= START_CONFIRM_MS) {
          this.started = true;
          this.startAt = this.lastSquareAt ?? s.goAt;
          this.resetAnchor(t, ratio, lm, steps);
          out.push({ kind: 'start', at: this.startAt });
        }
      } else {
        this.belowSince = null;
      }
      if (!this.started) return out;
    }

    this.resolveDirection(t);
    this.trackQuarters(t, lm, out);
    if (this.quarters >= s.quarters - 1) this.trackArrival(t, lm, ratio, out);
    if (!this.arrived) this.trackStall(t, ratio, lm, steps, out);
    return out;
  }

  private recordNose(t: number, lm: readonly Lm[]): void {
    const s = this.spec;
    const off = ((lm[IDX.NOSE].x - shoulderMidX(lm)) * s.aspect) / s.SW0;
    this.nose.push({ t, off, ok: vis(lm[IDX.NOSE]) >= NOSE_MIN_VIS });
    while (this.nose.length > 0 && t - this.nose[0].t > NOSE_KEEP_MS) this.nose.shift();
  }

  private resolveDirection(t: number): void {
    if (this.direction !== null || this.startAt === null) return;
    const from = this.startAt - NOSE_WINDOW_MS;
    const to = this.startAt + NOSE_WINDOW_MS;
    for (const n of this.nose) {
      if (n.t < from || n.t > to || !n.ok || Math.abs(n.off) < NOSE_LEAD_SW) continue;
      // With the back to the camera the nose points away, so its sideways lead is reversed.
      const toLeft = n.off * this.spec.leftDir > 0;
      const facingSign = this.spec.startFacing === 'front' ? toLeft : !toLeft;
      this.direction = facingSign ? 'left' : 'right';
      return;
    }
    if (t > to) this.direction = this.spec.called;
  }

  private trackQuarters(t: number, lm: readonly Lm[], out: TurnEvent[]): void {
    const r = this.ratio;
    if (this.extreme === 'wide' && r <= NARROW_RATIO) {
      this.extreme = 'narrow';
      this.quarters += 1;
      out.push({ kind: 'quarter', quarters: this.quarters });
    } else if (this.extreme === 'narrow' && r >= WIDE_RATIO) {
      this.extreme = 'wide';
      this.quarters += 1;
      this.expected = this.expected === 'front' ? 'back' : 'front';
      this.peak = r;
      this.peakAt = t;
      this.squareSince = null;
      out.push({ kind: 'quarter', quarters: this.quarters });
    }
    // A face clearly seen where the back was expected: the player turned back the way they came.
    if (this.extreme === 'wide' && this.expected === 'back' && this.quarters >= 2 && faceSurelySeen(lm)) {
      this.quarters -= 2;
      this.expected = 'front';
      this.squareSince = null;
    }
  }

  private trackArrival(t: number, lm: readonly Lm[], r: number, out: TurnEvent[]): void {
    if (this.quarters < this.spec.quarters || this.extreme !== 'wide') return;
    let at: number | null = null;
    if (r >= SQUARE_RATIO) {
      if (this.squareSince === null) this.squareSince = t;
      if (t - this.squareSince >= ARRIVE_SQUARE_MS) at = this.squareSince;
    } else {
      this.squareSince = null;
    }
    if (r > this.peak + RISE_EPS) {
      this.peak = r;
      this.peakAt = t;
    }
    if (at === null && r > WIDE_RATIO && t - this.peakAt >= ARRIVE_REST_MS) at = this.peakAt;
    if (at === null) return;
    this.arrived = true;
    this.arrivalAt = at;
    this.arrivalFace = faceState(lm);
    out.push({ kind: 'arrive', at, face: this.arrivalFace });
  }

  private resetAnchor(t: number, r: number, lm: readonly Lm[], steps: number): void {
    this.anchorAt = t;
    this.anchorMin = r;
    this.anchorMax = r;
    this.anchorHip = hipMidX(lm) * this.spec.aspect;
    this.anchorQuarters = this.quarters;
    this.anchorSteps = steps;
  }

  private trackStall(t: number, r: number, lm: readonly Lm[], steps: number, out: TurnEvent[]): void {
    const hip = hipMidX(lm) * this.spec.aspect;
    this.anchorMin = Math.min(this.anchorMin, r);
    this.anchorMax = Math.max(this.anchorMax, r);
    const moved =
      this.quarters !== this.anchorQuarters ||
      steps !== this.anchorSteps ||
      this.anchorMax - this.anchorMin >= STALL_RATIO_BAND ||
      Math.abs(hip - this.anchorHip) >= STALL_HIP_LL * this.spec.LL;
    if (moved) {
      this.resetAnchor(t, r, lm, steps);
      return;
    }
    if (t - this.anchorAt >= STALL_MS) {
      if (!this.stalled) {
        this.stalled = true;
        out.push({ kind: 'stall', quarters: this.quarters });
      }
      this.resetAnchor(t, r, lm, steps);
    }
  }
}
