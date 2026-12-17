/**
 * monsoon-cross.ts — one sideways step over the puddle, foot by foot. Pure.
 *
 * The camera faces the player, and the step runs side to side, so both the
 * height of each foot and where it is along the lane read cleanly.
 *
 *   lift      how high a foot is, LL: how far its ankle is above the OTHER
 *             ankle (the standing foot), less the gap measured standing.
 *             Taken against the other foot rather than the floor, a small
 *             drift toward or away from the phone (which moves both feet up
 *             or down the picture together) cannot fake a lift. When both
 *             feet are in the air at once (a hop over), the lower foot's
 *             height above its own resting line counts for both.
 *   up/down   a foot is up past UP_LL, and down again under DOWN_LL for
 *             DOWN_CONFIRM_MS.
 *   swing     the highest lift since the foot last rested on the near side.
 *             A foot that comes down past the middle of the lane (CROSSED_U)
 *             and rests there LAND_CONFIRM_MS has crossed; the first foot over
 *             is the leading foot, the second the following foot. A swing
 *             that never rose to CLEAR_FRAC of the bar clipped it.
 *   puddle    a foot put down and kept still inside the puddle (PUDDLE_ZONE)
 *             for PUDDLE_CONFIRM_MS: a foot in the water.
 *   crossed   both feet over and down.
 *
 * While a foot is up, the tracker also keeps the time on one leg (each leg
 * separately), and the borrowed movement the source names: the trunk leaning
 * and the hip hitching up to get the leg over.
 *
 * Level 3 (`peakHalf`): the foot is held up on one leg before it steps, so a
 * swing's peak is taken only while the ankle is over the bar (within
 * `peakHalf` of the middle of the lane). A foot held high and then dragged
 * low across still clips. A frame-to-frame jump right over that span (a quick
 * step seen at a low frame rate) counts the higher of its two ends, so a
 * fast, high step is never a false clip.
 */
import { IDX, LANE, hipTiltDeg, laneU, trunkLeanDeg, type Lm, type Side } from './monsoon-geometry';

export const CROSS = {
  /** A foot is up when its ankle is this far above the other ankle, LL ... */
  UP_LL: 0.05,
  /** ... and down again under this ... */
  DOWN_LL: 0.03,
  /** ... for this long, ms. */
  DOWN_CONFIRM_MS: 90,
  /** Down past the middle of the lane this long: that foot has crossed, ms. */
  LAND_CONFIRM_MS: 140,
  /** Down and still inside the puddle this long: a foot in the water, ms. */
  PUDDLE_CONFIRM_MS: 260,
  /** "Still" in the puddle: the ankle stays within this sideways over the window, LL. */
  PUDDLE_STILL_LL: 0.05,
  /** A swing whose peak lift reaches this share of the bar clears it. */
  CLEAR_FRAC: 0.8,
  /** Both ankles this far above their own resting lines: both feet are in the air, LL. */
  JUMP_LL: 0.06,
  /** The longest frame step the one-leg clock will count, ms. */
  MAX_DT_MS: 120,
  /** Trunk lean and hip hitch are averaged over this window before their peak is taken, ms. */
  BORROWED_WINDOW_MS: 250,
} as const;

export interface CrossBaseline {
  LL: number;
  aspect: number;
  /** The middle of the lane (raw x), where the puddle lies. */
  centerX: number;
  /** The crossing's direction along raw x: +1 or -1. */
  sign: 1 | -1;
  /** The crossing's direction for the player: toward their left or right. */
  dir: Side;
  leftDir: 1 | -1;
  /** Each ankle's resting y (raw), measured standing still just before. */
  floorL: number;
  floorR: number;
  /** Right ankle y minus left ankle y while standing (raw), removed from every lift. */
  relBase: number;
  /** The bar's height, LL above the resting ankle. */
  barLL: number;
  /** Hip-line tilt and trunk lean while standing, degrees. */
  hipTilt0: number;
  lean0: number;
  /** Level 3: a swing's peak counts only while the ankle is this close to the middle of the lane, LL (anywhere when left out). */
  peakHalf?: number;
}

export interface CrossSummary {
  leadFoot: Side;
  leadPeakLL: number;
  trailPeakLL: number;
  leadClipped: boolean;
  trailClipped: boolean;
  inPuddle: boolean;
  oneLegLeftMs: number;
  oneLegRightMs: number;
  trunkLeanDeg: number;
  hipHitchDeg: number;
  /** When the second foot touched down. */
  landedAt: number;
}

export type CrossEvent =
  | { kind: 'lift'; foot: Side; at: number }
  | { kind: 'over'; foot: Side; at: number }
  | { kind: 'across'; foot: Side; role: 'lead' | 'trail'; clipped: boolean; peakLL: number; at: number }
  | { kind: 'puddle'; foot: Side; at: number }
  | { kind: 'crossed'; at: number; summary: CrossSummary };

interface FootState {
  up: boolean;
  downSince: number | null;
  lift: number;
  u: number;
  swingPeak: number;
  /** "Over the bar" already announced for the current swing. */
  overSaid: boolean;
  landCand: number | null;
  acrossAt: number | null;
  peakAcross: number;
  clipped: boolean;
  puddleCand: number | null;
  puddleLo: number;
  puddleHi: number;
  inPuddle: boolean;
  /** The last frame's lane position and lift (for a step over the bar between two frames). */
  prevU: number | null;
  prevLift: number;
}

function freshFoot(): FootState {
  return {
    up: false, downSince: null, lift: 0, u: 0, swingPeak: 0, overSaid: false, landCand: null,
    acrossAt: null, peakAcross: 0, clipped: false, puddleCand: null, puddleLo: 0, puddleHi: 0, inPuddle: false,
    prevU: null, prevLift: 0,
  };
}

export class CrossingTracker {
  readonly feet: Record<Side, FootState> = { left: freshFoot(), right: freshFoot() };
  lead: Side | null = null;
  done = false;
  oneLegMs: Record<Side, number> = { left: 0, right: 0 };
  trunkLean = 0;
  hipHitch = 0;
  private lastT: number | null = null;
  private readonly borrowed: { t: number; lean: number; hitch: number }[] = [];

  constructor(readonly base: CrossBaseline) {}

  /** The bar's lift needed to count as cleared, LL. */
  get clearLL(): number {
    return this.base.barLL * CROSS.CLEAR_FRAC;
  }

  /** True once the leading foot is over and the following foot is not yet. */
  get waitingForTrail(): boolean {
    return this.lead !== null && !this.done;
  }

  step(t: number, lm: readonly Lm[]): CrossEvent[] {
    if (this.done) return [];
    const out: CrossEvent[] = [];
    const b = this.base;
    const dt = this.lastT === null ? 0 : Math.min(CROSS.MAX_DT_MS, Math.max(0, t - this.lastT));
    this.lastT = t;

    const la = lm[IDX.L_ANKLE];
    const ra = lm[IDX.R_ANKLE];
    const d = (ra.y - la.y - b.relBase) / b.LL;
    const absL = (b.floorL - la.y) / b.LL;
    const absR = (b.floorR - ra.y) / b.LL;
    const both = Math.min(absL, absR);
    const jump = both > CROSS.JUMP_LL ? both : 0;
    const lift: Record<Side, number> = { left: Math.max(d, jump), right: Math.max(-d, jump) };
    const u: Record<Side, number> = {
      left: laneU(la.x, b.centerX, b.sign, b.aspect, b.LL),
      right: laneU(ra.x, b.centerX, b.sign, b.aspect, b.LL),
    };

    for (const side of ['left', 'right'] as const) {
      const f = this.feet[side];
      f.lift = lift[side];
      f.u = u[side];
      // Up and down.
      if (!f.up) {
        if (f.lift > CROSS.UP_LL) {
          f.up = true;
          f.downSince = null;
          f.landCand = null;
          f.puddleCand = null;
          out.push({ kind: 'lift', foot: side, at: t });
        }
      } else if (f.lift < CROSS.DOWN_LL) {
        f.downSince ??= t;
        if (t - f.downSince >= CROSS.DOWN_CONFIRM_MS) f.up = false;
      } else {
        f.downSince = null;
      }
      f.swingPeak = Math.max(f.swingPeak, this.peakCandidate(f));
      f.prevU = f.u;
      f.prevLift = f.lift;
      if (f.up && !f.overSaid && f.lift >= this.clearLL && Math.abs(f.u) <= LANE.WET_HALF + 0.08) {
        f.overSaid = true;
        out.push({ kind: 'over', foot: side, at: t });
      }
    }

    // One leg at a time: the standing leg's clock, and the borrowed movement.
    const upL = this.feet.left.up;
    const upR = this.feet.right.up;
    if (upL !== upR) this.oneLegMs[upL ? 'right' : 'left'] += dt;
    if (upL || upR) {
      // Averaged over BORROWED_WINDOW_MS first, so a jittery frame cannot pass for a lean or a hitch.
      const lean = trunkLeanDeg(lm, b.aspect, b.leftDir) - b.lean0;
      const tilt = hipTiltDeg(lm, b.aspect) - b.hipTilt0;
      // The swing side's hip rising: the left hip up for a left swing, the right for a right.
      const hitch = upL && !upR ? tilt : upR && !upL ? -tilt : 0;
      this.borrowed.push({ t, lean, hitch });
      while (this.borrowed.length > 0 && t - this.borrowed[0].t > CROSS.BORROWED_WINDOW_MS) this.borrowed.shift();
      if (this.borrowed.length >= 3) {
        let sl = 0;
        let sh = 0;
        for (const q of this.borrowed) {
          sl += q.lean;
          sh += q.hitch;
        }
        this.trunkLean = Math.max(this.trunkLean, Math.abs(sl / this.borrowed.length));
        this.hipHitch = Math.max(this.hipHitch, sh / this.borrowed.length);
      }
    } else {
      this.borrowed.length = 0;
    }

    for (const side of ['left', 'right'] as const) {
      const f = this.feet[side];
      if (f.up) continue;
      const down = f.lift < CROSS.DOWN_LL;

      // A fresh attempt starts whenever the foot rests on the near side again.
      if (down && f.u < -LANE.PUDDLE_ZONE) {
        if (f.acrossAt !== null) {
          // It went back: it has to cross again.
          f.acrossAt = null;
          if (this.lead === side) this.lead = null;
        }
        f.swingPeak = 0;
        f.overSaid = false;
        f.landCand = null;
        f.puddleCand = null;
        continue;
      }

      // Over the middle and resting: this foot has crossed.
      if (down && f.u > LANE.CROSSED_U && f.acrossAt === null) {
        f.landCand ??= t;
        if (t - f.landCand >= CROSS.LAND_CONFIRM_MS) {
          f.acrossAt = f.landCand;
          f.peakAcross = f.swingPeak;
          f.clipped = f.swingPeak < this.clearLL;
          const role = this.lead === null ? 'lead' : 'trail';
          if (role === 'lead') this.lead = side;
          out.push({ kind: 'across', foot: side, role, clipped: f.clipped, peakLL: f.swingPeak, at: t });
        }
      } else if (!(down && f.u > LANE.CROSSED_U)) {
        f.landCand = null;
      }

      // Put down and kept still in the water.
      if (down && Math.abs(f.u) <= LANE.PUDDLE_ZONE && !f.inPuddle) {
        if (f.puddleCand === null) {
          f.puddleCand = t;
          f.puddleLo = f.u;
          f.puddleHi = f.u;
        } else {
          f.puddleLo = Math.min(f.puddleLo, f.u);
          f.puddleHi = Math.max(f.puddleHi, f.u);
          if (f.puddleHi - f.puddleLo > CROSS.PUDDLE_STILL_LL) {
            // Still moving through: start the window again here.
            f.puddleCand = t;
            f.puddleLo = f.u;
            f.puddleHi = f.u;
          } else if (t - f.puddleCand >= CROSS.PUDDLE_CONFIRM_MS) {
            f.inPuddle = true;
            // Out of the water is a fresh swing.
            f.swingPeak = 0;
            f.overSaid = false;
            out.push({ kind: 'puddle', foot: side, at: t });
          }
        }
      } else {
        f.puddleCand = null;
      }
    }

    // Both feet over and resting: the crossing is done.
    const L = this.feet.left;
    const R = this.feet.right;
    if (L.acrossAt !== null && R.acrossAt !== null && !L.up && !R.up) {
      const lead: Side = this.lead ?? b.dir;
      const trail: Side = lead === 'left' ? 'right' : 'left';
      this.done = true;
      out.push({
        kind: 'crossed',
        at: t,
        summary: {
          leadFoot: lead,
          leadPeakLL: this.feet[lead].peakAcross,
          trailPeakLL: this.feet[trail].peakAcross,
          leadClipped: this.feet[lead].clipped,
          trailClipped: this.feet[trail].clipped,
          inPuddle: L.inPuddle || R.inPuddle,
          oneLegLeftMs: this.oneLegMs.left,
          oneLegRightMs: this.oneLegMs.right,
          trunkLeanDeg: this.trunkLean,
          hipHitchDeg: Math.max(0, this.hipHitch),
          landedAt: Math.max(L.acrossAt, R.acrossAt),
        },
      });
    }
    return out;
  }

  /**
   * Level 3: the wait is over and the step begins now. A foot already up
   * (held through the wait) starts its swing again from where it is, so the
   * bar is judged by the step over it and not by the wait before it.
   */
  freshSwing(): void {
    for (const side of ['left', 'right'] as const) {
      const f = this.feet[side];
      if (!f.up) continue;
      const h = this.base.peakHalf;
      f.swingPeak = h === undefined || Math.abs(f.u) <= h ? f.lift : 0;
      f.overSaid = false;
    }
  }

  /** This frame's height for the swing's peak (Level 3: only over the bar). */
  private peakCandidate(f: FootState): number {
    const h = this.base.peakHalf;
    if (h === undefined) return f.lift;
    if (Math.abs(f.u) <= h) return f.lift;
    // Jumped right over the span since the last frame: the higher of the two ends.
    if (f.prevU !== null && Math.min(f.prevU, f.u) < -h && Math.max(f.prevU, f.u) > h) return Math.max(f.prevLift, f.lift);
    return 0;
  }

  /** Is this foot up and higher than the clearing height right now? */
  aboveBar(side: Side): boolean {
    const f = this.feet[side];
    return f.up && f.lift >= this.clearLL;
  }
}
