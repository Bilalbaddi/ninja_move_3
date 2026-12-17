/**
 * stapu-slips.ts — the shared, pure slip detector for every Stapu level.
 *
 * Fed one smoothed frame at a time, on the play clock. Slips count only while
 * an attempt is open (reaching until the free foot is home); the timers keep
 * running outside an attempt so a hand already off the hip is caught on the
 * attempt's first frame. Every threshold is a starting value to tune on a phone.
 */

export type SlipType = 'footDown' | 'hop' | 'standMoved' | 'handsOff';

/** Raw-data key for each slip type. */
export const SLIP_RAW_KEY: Record<SlipType, 'slipFootDown' | 'slipHop' | 'slipStandMoved' | 'slipHandsOff'> = {
  footDown: 'slipFootDown',
  hop: 'slipHop',
  standMoved: 'slipStandMoved',
  handsOff: 'slipHandsOff',
};

/** Foot at floor level inside the box for longer than this = weight taken. */
export const FOOT_IN_BOX_MAX_MS = 900; // a light tap is a touch-and-go, well under a second
/** Hip mid-point drift toward the tapping foot, in LL, that means weight moved onto it. */
export const HIP_SHIFT_LL = 0.2; // past this the pelvis is no longer over the standing foot
/** ...held this long while that foot is at floor level. */
export const HIP_SHIFT_MS = 200; // short enough to catch a step, long enough to skip a wobble
/** A foot at floor level and still outside home and the box: it moved less than this, in LL... */
export const FOOT_STILL_LL = 0.05; // tracker noise sits well under this
/** ...for this long. */
export const FOOT_STILL_MS = 300; // a planted foot, not one passing over the floor
/** Not home this long after the touch = the foot stayed down. */
export const RETURN_MAX_MS = 3000; // the outcome rule for a clean tap uses the same limit
/** Standing ankle above the ankle floor line, in LL, that counts as a hop. */
export const HOP_LIFT_LL = 0.08; // a heel rise stays under this; a hop clears it
/** ...held this long. */
export const HOP_MS = 80; // two to three frames, so one noisy frame is not a hop
/** Standing ankle sideways from its plant, in LL, that counts as the foot moving. */
export const STAND_MOVE_LL = 0.1; // a foot pivot or shuffle, beyond ankle tracking noise
/** ...held this long. */
export const STAND_MOVE_MS = 250; // a settled new spot, not a flicker
/** The stand-moved rule is suspended while |g| is under this (the ankles overlap mid-cross). */
export const STAND_MOVE_SUSPEND_G = 0.15;
/** A wrist beyond its baseline by this much, in SW, has left the hip. */
export const HANDS_OFF_SW = 0.45; // a hand sliding on the hip stays inside this
/** ...held this long. */
export const HANDS_OFF_MS = 400; // a deliberate move, not a brush
/** The hands-off rule re-arms once the wrist is back inside baseline plus this. */
export const HANDS_REARM_SW = 0.25;
/** A wrist this far beyond baseline, in SW, has gone to the chair. */
export const SUPPORT_SW = 0.9; // an arm reaching out sideways or behind
/** ...held this long. */
export const SUPPORT_MS = 700; // a grab, not a balance flail

export interface SlipFrame {
  /** Play clock, ms. */
  t: number;
  /** An attempt is open: slips count. */
  inAttempt: boolean;
  /** The tapping foot is at floor level. */
  freeAtFloor: boolean;
  /** The tapping foot is in the home zone (at floor level). */
  freeHome: boolean;
  /** The tapping foot is at floor level inside the lit box (or past it). */
  freeInBox: boolean;
  /** Tapping ankle position, in LL units (X, Y). */
  freeXLL: number;
  freeYLL: number;
  /** Signed gap g, LL. */
  g: number;
  /** Hip mid-point offset from the standing ankle toward the tapping foot, LL. */
  hipTowardFreeLL: number;
  /** Standing ankle height above the ankle floor line, LL. */
  standLiftLL: number;
  /** Standing ankle sideways distance from its plant, LL (absolute). */
  standShiftLL: number;
  /** Each wrist's distance from its own hip, SW, minus that wrist's baseline. */
  wristExcessL: number;
  wristExcessR: number;
  /** Ms since the touch in this attempt, or null when not touched. */
  msSinceTouch: number | null;
}

export type SlipEvent =
  | { kind: 'slip'; slip: SlipType }
  | { kind: 'support' }
  /** A hands-off this episode turned out to be a reach for support. */
  | { kind: 'retractHandsOff' }
  /** The standing foot settled somewhere new: move the court there. */
  | { kind: 'replant' };

export interface AttemptSlips {
  footDown: boolean;
  hop: boolean;
  standMoved: boolean;
  handsOff: boolean;
  support: boolean;
}

interface WristState {
  offSince: number | null;
  farSince: number | null;
  armed: boolean;
  /** This episode already filed a hands-off. */
  firedHandsOff: boolean;
  /** This episode already filed a support touch. */
  firedSupport: boolean;
}

function newWrist(): WristState {
  return { offSince: null, farSince: null, armed: true, firedHandsOff: false, firedSupport: false };
}

export class StapuSlipDetector {
  readonly flags: AttemptSlips = { footDown: false, hop: false, standMoved: false, handsOff: false, support: false };
  private readonly events: SlipEvent[] = [];
  private boxSince: number | null = null;
  private hipSince: number | null = null;
  private stillSince: number | null = null;
  private stillX = 0;
  private stillY = 0;
  private hopSince: number | null = null;
  private moveSince: number | null = null;
  private readonly wl: WristState = newWrist();
  private readonly wr: WristState = newWrist();

  /** Clear the per-attempt flags. Call when an attempt opens. */
  beginAttempt(): void {
    this.flags.footDown = false;
    this.flags.hop = false;
    this.flags.standMoved = false;
    this.flags.handsOff = false;
    this.flags.support = false;
    this.boxSince = null;
    this.hipSince = null;
    this.stillSince = null;
  }

  /** Forget every running timer (a hold, a leg switch). */
  reset(): void {
    this.beginAttempt();
    this.hopSince = null;
    this.moveSince = null;
    Object.assign(this.wl, newWrist());
    Object.assign(this.wr, newWrist());
  }

  /** True when the open attempt has at least one slip. */
  get slipped(): boolean {
    const f = this.flags;
    return f.footDown || f.hop || f.standMoved || f.handsOff;
  }

  step(f: SlipFrame): readonly SlipEvent[] {
    this.events.length = 0;
    const t = f.t;

    // Foot put down.
    if (f.inAttempt && !this.flags.footDown) {
      let down = false;
      if (f.freeAtFloor && f.freeInBox) {
        this.boxSince ??= t;
        if (t - this.boxSince > FOOT_IN_BOX_MAX_MS) down = true;
      } else this.boxSince = null;

      if (f.freeAtFloor && f.hipTowardFreeLL > HIP_SHIFT_LL) {
        this.hipSince ??= t;
        if (t - this.hipSince >= HIP_SHIFT_MS) down = true;
      } else this.hipSince = null;

      if (f.freeAtFloor && !f.freeHome && !f.freeInBox) {
        const moved = Math.hypot(f.freeXLL - this.stillX, f.freeYLL - this.stillY);
        if (this.stillSince === null || moved >= FOOT_STILL_LL) {
          this.stillSince = t;
          this.stillX = f.freeXLL;
          this.stillY = f.freeYLL;
        } else if (t - this.stillSince >= FOOT_STILL_MS) down = true;
      } else this.stillSince = null;

      if (f.msSinceTouch !== null && f.msSinceTouch > RETURN_MAX_MS && !f.freeHome) down = true;

      if (down) this.fire('footDown');
    }

    // Hop.
    if (f.standLiftLL > HOP_LIFT_LL) {
      this.hopSince ??= t;
      if (t - this.hopSince >= HOP_MS && f.inAttempt && !this.flags.hop) this.fire('hop');
    } else this.hopSince = null;

    // Standing foot moved (also re-plants outside an attempt, uncounted).
    // Only a foot on the floor can be re-planted; one in the air is a hop.
    if (Math.abs(f.g) < STAND_MOVE_SUSPEND_G || f.standLiftLL > HOP_LIFT_LL) {
      this.moveSince = null;
    } else if (f.standShiftLL > STAND_MOVE_LL) {
      this.moveSince ??= t;
      if (t - this.moveSince >= STAND_MOVE_MS) {
        if (f.inAttempt && !this.flags.standMoved) this.fire('standMoved');
        this.events.push({ kind: 'replant' });
        this.moveSince = null;
      }
    } else this.moveSince = null;

    // Hands off hips / reached for support.
    this.wrist(this.wl, f.wristExcessL, t, f.inAttempt);
    this.wrist(this.wr, f.wristExcessR, t, f.inAttempt);

    return this.events;
  }

  private wrist(w: WristState, excess: number, t: number, inAttempt: boolean): void {
    if (excess < HANDS_REARM_SW) {
      w.offSince = null;
      w.farSince = null;
      w.armed = true;
      w.firedHandsOff = false;
      w.firedSupport = false;
      return;
    }
    if (excess > HANDS_OFF_SW) w.offSince ??= t;
    else w.offSince = null;
    if (excess > SUPPORT_SW) w.farSince ??= t;
    else w.farSince = null;
    if (!w.armed || !inAttempt) return;

    if (w.farSince !== null && t - w.farSince >= SUPPORT_MS && !w.firedSupport) {
      w.firedSupport = true;
      if (!this.flags.support) {
        this.flags.support = true;
        this.events.push({ kind: 'support' });
      }
      if (w.firedHandsOff && this.flags.handsOff) {
        this.flags.handsOff = false;
        this.events.push({ kind: 'retractHandsOff' });
      }
      w.armed = false;
      return;
    }
    if (
      w.offSince !== null && t - w.offSince >= HANDS_OFF_MS &&
      w.farSince === null && !w.firedHandsOff && !w.firedSupport
    ) {
      w.firedHandsOff = true;
      if (!this.flags.handsOff) this.fire('handsOff');
    }
  }

  private fire(slip: SlipType): void {
    this.flags[slip] = true;
    this.events.push({ kind: 'slip', slip });
  }
}
