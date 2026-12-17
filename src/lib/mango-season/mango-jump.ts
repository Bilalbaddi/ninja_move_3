/**
 * mango-jump.ts — one jump, from both feet leaving the floor to both feet
 * back down. Pure: frames in, events out.
 *
 * The floor is not a fixed line. Just before each jump the round measures,
 * for each ankle on its own, where it rests (`floorL`, `floorR`) and where the
 * hips stand (`hipBase`), so a player who drifts a little toward or away from
 * the phone between mangoes is read fairly.
 *
 *   take-off   both ankles at least AIR_LIFT_LL above their resting height
 *              and the hips risen at least AIR_HIP_LL, for AIR_CONFIRM_MS.
 *   landing    both ankles back within LAND_LIFT_LL of the floor (a foot that
 *              lands a little nearer the phone reads lower, which is fine), or
 *              both within LAND_NEAR_LL and no longer falling. The landing
 *              moment is when the SECOND ankle came down.
 *   one foot   the two ankles came down ONE_FOOT_GAP_MS or more apart.
 *   pluck      both wrists rose PLUCK_RISE_LL above the standing reach line
 *              while in the air (or just after landing).
 *
 * A flight that never lands within MAX_AIR_MS is a mis-read (the player
 * stepped back, or the tracker jumped): it is closed as a landing "now" and
 * flagged, so the round can never hang in the air.
 */
import { IDX, WRIST_MIN_VIS, vis, type Lm } from './mango-geometry';

/** Each ankle this far above its resting height counts as off the floor, LL. */
export const AIR_LIFT_LL = 0.06; // a heel raise lifts the ankle point ~0.04 LL; a real hop clears 0.08+
/** ... and the hips must have risen at least this far, LL. */
export const AIR_HIP_LL = 0.035;
/** Both feet must read off the floor this long, ms. */
export const AIR_CONFIRM_MS = 50;
/** An ankle back within this of its floor counts as down, LL. */
export const LAND_LIFT_LL = 0.045;
/** Near the floor and no longer falling also counts as down (a landing a little further back reads higher), LL. */
export const LAND_NEAR_LL = 0.1;
/** No longer falling: the ankle moves less than this per frame, LL. */
export const LAND_STILL_LL = 0.012;
/** The two feet landed this far apart in time: one foot first, ms. */
export const ONE_FOOT_GAP_MS = 170;
/** A flight longer than this is a mis-read, ms (a real jump is in the air well under a second). */
export const MAX_AIR_MS = 1200;
/** The wrists must rise this far above the standing reach line for the hands to reach the mango, LL. */
export const PLUCK_RISE_LL = 0.06;
/** The pluck still counts this long after landing, ms (the arms come down a beat late). */
export const PLUCK_GRACE_MS = 150;

export interface JumpBaseline {
  /** Each ankle's resting y, frame-height units. */
  floorL: number;
  floorR: number;
  /** The hip mid-point's standing y. */
  hipBase: number;
  /** The wrists' y at the standing reach (calibration). */
  reachY: number;
  LL: number;
}

export type JumpEvent =
  | { kind: 'takeoff'; at: number }
  | { kind: 'pluck'; at: number }
  | { kind: 'landed'; at: number; oneFootFirst: boolean; gapMs: number; forced: boolean };

export interface JumpSummary {
  takeoffAt: number;
  landedAt: number;
  /** Highest hip rise above standing, LL. */
  peakHipRiseLL: number;
  /** Highest rise of the LOWER wrist above the reach line, LL; null when the wrists were never seen. */
  peakWristRiseLL: number | null;
  plucked: boolean;
  oneFootFirst: boolean;
  forced: boolean;
}

export class JumpTracker {
  phase: 'ground' | 'air' | 'landed' = 'ground';
  takeoffAt: number | null = null;
  landedAt: number | null = null;
  peakHipRiseLL = 0;
  peakWristRiseLL: number | null = null;
  plucked = false;
  oneFootFirst = false;
  forced = false;

  private bothUpSince: number | null = null;
  private firstUpAt: number | null = null;
  private downL: number | null = null;
  private downR: number | null = null;
  private prevLY: number | null = null;
  private prevRY: number | null = null;

  constructor(private readonly base: JumpBaseline) {}

  /** Height of an ankle above its resting line, LL (positive = up). */
  liftL(lm: readonly Lm[]): number {
    return (this.base.floorL - lm[IDX.L_ANKLE].y) / this.base.LL;
  }

  liftR(lm: readonly Lm[]): number {
    return (this.base.floorR - lm[IDX.R_ANKLE].y) / this.base.LL;
  }

  hipRise(lm: readonly Lm[]): number {
    return (this.base.hipBase - (lm[IDX.L_HIP].y + lm[IDX.R_HIP].y) / 2) / this.base.LL;
  }

  /** The lower wrist's rise above the reach line, LL; null when a wrist cannot be seen. */
  wristRise(lm: readonly Lm[]): number | null {
    const l = lm[IDX.L_WRIST];
    const r = lm[IDX.R_WRIST];
    if (vis(l) < WRIST_MIN_VIS || vis(r) < WRIST_MIN_VIS) return null;
    return (this.base.reachY - Math.max(l.y, r.y)) / this.base.LL;
  }

  step(t: number, lm: readonly Lm[]): JumpEvent[] {
    const out: JumpEvent[] = [];
    const lL = this.liftL(lm);
    const lR = this.liftR(lm);
    const hip = this.hipRise(lm);
    const ly = lm[IDX.L_ANKLE].y;
    const ry = lm[IDX.R_ANKLE].y;

    if (this.phase === 'ground') {
      // The moment the feet started to leave, for a back-dated take-off.
      if (lL > AIR_LIFT_LL / 2 && lR > AIR_LIFT_LL / 2) this.firstUpAt ??= t;
      else this.firstUpAt = null;
      const up = lL >= AIR_LIFT_LL && lR >= AIR_LIFT_LL && hip >= AIR_HIP_LL;
      if (up) {
        this.bothUpSince ??= t;
        if (t - this.bothUpSince >= AIR_CONFIRM_MS) {
          this.phase = 'air';
          this.takeoffAt = this.firstUpAt ?? this.bothUpSince;
          out.push({ kind: 'takeoff', at: this.takeoffAt });
        }
      } else {
        this.bothUpSince = null;
      }
    }

    if (this.phase === 'air') {
      this.peakHipRiseLL = Math.max(this.peakHipRiseLL, hip);
      this.notePluck(t, lm, out);

      const stillL = this.prevLY !== null && Math.abs(ly - this.prevLY) / this.base.LL < LAND_STILL_LL;
      const stillR = this.prevRY !== null && Math.abs(ry - this.prevRY) / this.base.LL < LAND_STILL_LL;
      const sinceTakeoff = t - (this.takeoffAt as number);
      // Only after the peak can a foot be "down" (the first frames of a flight are still rising).
      if (sinceTakeoff >= 80) {
        if (this.downL === null && (lL <= LAND_LIFT_LL || (lL <= LAND_NEAR_LL && stillL && hip < this.peakHipRiseLL * 0.6))) this.downL = t;
        if (this.downR === null && (lR <= LAND_LIFT_LL || (lR <= LAND_NEAR_LL && stillR && hip < this.peakHipRiseLL * 0.6))) this.downR = t;
      }
      if (this.downL !== null && this.downR !== null) {
        const gap = Math.abs(this.downL - this.downR);
        this.land(Math.max(this.downL, this.downR), gap, false, out);
      } else if (sinceTakeoff > MAX_AIR_MS) {
        this.land(t, 0, true, out);
      }
    } else if (this.phase === 'landed' && this.landedAt !== null && t - this.landedAt <= PLUCK_GRACE_MS) {
      this.notePluck(t, lm, out);
    }

    this.prevLY = ly;
    this.prevRY = ry;
    return out;
  }

  private notePluck(t: number, lm: readonly Lm[], out: JumpEvent[]): void {
    const w = this.wristRise(lm);
    if (w === null) return;
    this.peakWristRiseLL = this.peakWristRiseLL === null ? w : Math.max(this.peakWristRiseLL, w);
    if (!this.plucked && w >= PLUCK_RISE_LL) {
      this.plucked = true;
      out.push({ kind: 'pluck', at: t });
    }
  }

  private land(at: number, gapMs: number, forced: boolean, out: JumpEvent[]): void {
    this.phase = 'landed';
    this.landedAt = at;
    this.forced = forced;
    this.oneFootFirst = !forced && gapMs >= ONE_FOOT_GAP_MS;
    out.push({ kind: 'landed', at, oneFootFirst: this.oneFootFirst, gapMs, forced });
  }

  summary(): JumpSummary | null {
    if (this.takeoffAt === null || this.landedAt === null) return null;
    return {
      takeoffAt: this.takeoffAt,
      landedAt: this.landedAt,
      peakHipRiseLL: this.peakHipRiseLL,
      peakWristRiseLL: this.peakWristRiseLL,
      plucked: this.plucked,
      oneFootFirst: this.oneFootFirst,
      forced: this.forced,
    };
  }
}
