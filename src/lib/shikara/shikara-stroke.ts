/**
 * shikara-stroke.ts — reads the paddle strokes and the trunk, frame by frame.
 * Pure.
 *
 * A stroke, from the source: "both wrist points sweeping down past the hip on
 * one side and returning to the chest". In the body frame (see
 * shikara-geometry):
 *
 *   home   the paddle at the chest: the wrists' mid-point near the middle and
 *          no lower than HOME_V.
 *   armed  the hands have come back up (mid-point at or above ARM_V) since the
 *          last stroke: a stroke must start from up at the chest, so a hand
 *          resting low is never counted twice.
 *   down   both hands swept down past the hip on one side: the mid-point at
 *          least DOWN_U sideways and DOWN_V down, each wrist on that side and
 *          low. Seen on DOWN_CONFIRM frames running, so one jittery frame
 *          cannot make a stroke.
 *
 * The trunk: the tilt of the shoulder line against the hip line (the source's
 * "trunk tip") and the lean of the trunk's mid-line, each against the rest
 * position measured before the stretch, smoothed by a short running median.
 */
import {
  clamp, handsReading, median, sideSign, trunkLeanDeg, trunkTipDeg,
  type HandsFrame, type HandsReading, type Lm, type Side,
} from './shikara-geometry';

/** Home (the paddle at the chest): mid-point within this sideways, SW ... */
export const HOME_U = 0.5;
/** ... and no lower than this. */
export const HOME_V = 0.62;
/** Hands back up this high re-arm the next stroke. */
export const ARM_V = 0.6;
/** Down past the hip: mid-point at least this far sideways, SW ... */
export const DOWN_U = 0.42;
/** ... and at least this far down (0 shoulders, 1 hips). */
export const DOWN_V = 0.68;
/** Each wrist at least this far toward the stroke side, SW, and this low. */
export const EACH_U = 0.05;
export const EACH_V = 0.5;
/** Down must hold this many frames running. */
export const DOWN_CONFIRM = 2;
/** Frames in the trunk's running median. */
const TIP_WINDOW = 5;

/** Trunk tip at or under this through a stroke reads as steady, degrees; at or under SWAY_TIP_DEG as swayed. */
export const STEADY_TIP_DEG = 12;
export const SWAY_TIP_DEG = 20;

export type StrokeEvent =
  | { kind: 'down'; side: Side; armed: boolean }
  | { kind: 'armed' };

export interface TrunkNow {
  /** Smoothed, against the rest position, degrees (+ toward the player's left). */
  tip: number;
  lean: number;
}

export class StrokeReader {
  armed = true;
  /** The side the hands are down on now, or null. */
  downSide: Side | null = null;
  hands: HandsReading | null = null;
  trunk: TrunkNow = { tip: 0, lean: 0 };
  private pending: Side | null = null;
  private pendingN = 0;
  private tipBuf: number[] = [];
  private leanBuf: number[] = [];

  constructor(private readonly f: HandsFrame, private tip0: number, private lean0: number) {}

  /** A new rest position for the trunk (measured before each stretch). */
  rebase(tip0: number, lean0: number): void {
    this.tip0 = tip0;
    this.lean0 = lean0;
    this.tipBuf = [];
    this.leanBuf = [];
  }

  /** Forget the frames in flight (after a gap or a pause). The arming is kept. */
  resetFrames(): void {
    this.pending = null;
    this.pendingN = 0;
    this.tipBuf = [];
    this.leanBuf = [];
  }

  /** Is the paddle at the chest? */
  isHome(): boolean {
    const h = this.hands;
    return !!h && Math.abs(h.mu) <= HOME_U && h.mv <= HOME_V;
  }

  step(lm: readonly Lm[], aspect: number): StrokeEvent[] {
    const out: StrokeEvent[] = [];
    const h = handsReading(lm, this.f, aspect);
    this.hands = h;

    // The trunk.
    this.tipBuf.push(trunkTipDeg(lm, aspect, this.f.leftDir) - this.tip0);
    this.leanBuf.push(trunkLeanDeg(lm, aspect, this.f.leftDir) - this.lean0);
    if (this.tipBuf.length > TIP_WINDOW) this.tipBuf.shift();
    if (this.leanBuf.length > TIP_WINDOW) this.leanBuf.shift();
    this.trunk = { tip: median(this.tipBuf) ?? 0, lean: median(this.leanBuf) ?? 0 };

    // Back up at the chest: the next stroke may start.
    if (!this.armed && h.mv <= ARM_V) {
      this.armed = true;
      out.push({ kind: 'armed' });
    }

    // Down past the hip, on one side.
    const downOn = (s: Side, slack: number): boolean => {
      const k = sideSign(s);
      return h.mu * k >= DOWN_U - slack && h.mv >= DOWN_V - slack
        && h.lu * k >= EACH_U - slack && h.ru * k >= EACH_U - slack
        && h.lv >= EACH_V - slack && h.rv >= EACH_V - slack;
    };

    if (this.downSide !== null) {
      // Hysteresis: stays down until clearly out of the zone.
      if (!downOn(this.downSide, 0.14)) this.downSide = null;
      return out;
    }
    const side: Side | null = downOn('left', 0) ? 'left' : downOn('right', 0) ? 'right' : null;
    if (side === null) {
      this.pending = null;
      this.pendingN = 0;
      return out;
    }
    if (side !== this.pending) {
      this.pending = side;
      this.pendingN = 0;
    }
    this.pendingN++;
    if (this.pendingN >= DOWN_CONFIRM) {
      this.downSide = side;
      this.pending = null;
      this.pendingN = 0;
      out.push({ kind: 'down', side, armed: this.armed });
      this.armed = false;
    }
    return out;
  }
}

/** The steadiness of a stroke from its peak trunk tip. */
export function steadinessOf(peakTipDeg: number): 'steady' | 'sway' | 'tip' {
  const a = Math.abs(peakTipDeg);
  return a <= STEADY_TIP_DEG ? 'steady' : a <= SWAY_TIP_DEG ? 'sway' : 'tip';
}

/** The live trunk, as the boat shows it: calm, swaying or tipping, and to which side. */
export function tipLevelOf(tipDeg: number): { level: 'calm' | 'sway' | 'tip'; side: Side | null } {
  const level = steadinessOf(tipDeg);
  return {
    level: level === 'steady' ? 'calm' : level,
    side: level === 'steady' ? null : tipDeg >= 0 ? 'left' : 'right',
  };
}

/** Running peaks through one stroke's window. */
export class StrokeMeter {
  peakTip = 0;
  peakTipSigned = 0;
  peakLean = 0;
  peakReach = 0;
  samples = 0;

  constructor(readonly side: Side) {}

  add(trunk: TrunkNow, hands: HandsReading | null): void {
    this.samples++;
    if (Math.abs(trunk.tip) > this.peakTip) {
      this.peakTip = Math.abs(trunk.tip);
      this.peakTipSigned = trunk.tip;
    }
    this.peakLean = Math.max(this.peakLean, Math.abs(trunk.lean));
    if (hands) this.peakReach = Math.max(this.peakReach, clamp(hands.mu * sideSign(this.side), 0, 3));
  }
}
