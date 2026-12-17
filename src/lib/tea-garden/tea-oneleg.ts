/**
 * tea-oneleg.ts — standing on one leg, for the Tea Garden levels that ask for
 * it (the Steep Terrace and the Ridge). Pure: frames in, readings and events
 * out.
 *
 * The source: "In Levels 2 and 3, I first lift the foot that is farther from
 * the bush, so that I stand on the leg nearest the leaves", and the camera
 * reads it as "one ankle point staying clearly above the other". A slip is
 * "the lifted foot touches down early".
 *
 *   the lift     the lifted ankle against the standing one, leg lengths: up
 *                once it is ONE_LEG.UP_LEG above it for ONE_LEG.UP_MS. Read
 *                against the other ankle, not the floor line, so a camera
 *                tilted a little, or the whole body bobbing, never reads as a
 *                lift.
 *   touch down   back within ONE_LEG.DOWN_LEG of the standing ankle for
 *                ONE_LEG.DOWN_MS: the foot is down. The gap between the two
 *                lines is the hysteresis, so a foot held low and wavering on
 *                the line never flickers between up and down.
 *   both down    the two ankles level again (ONE_LEG.LEVEL_LEG) for
 *                ONE_LEG.SETTLE_MS: where the feet now stand is where they
 *                should stay.
 *
 * An ankle the camera is unsure of is never read as down: the reading holds
 * until it is seen again (the Shikara lesson). Thresholds are lenient on
 * purpose: a real phone camera jitters, and a foot held a hand's height off
 * the floor is far clear of every line here.
 */
import { HoldTracker } from '@/lib/game/calibration-hold';
import { IDX, vis, type Lm, type Side } from './tea-geometry';

export const ONE_LEG = {
  /** Lifted: the lifted ankle this far above the standing one, leg lengths (about 6 cm on an adult) ... */
  UP_LEG: 0.07,
  /** ... for this long. */
  UP_MS: 260,
  /** Touched down: back within this of the standing ankle's height ... */
  DOWN_LEG: 0.035,
  /** ... for this long. */
  DOWN_MS: 300,
  /** Both feet down and level: within this, leg lengths ... */
  LEVEL_LEG: 0.05,
  /** ... for this long. */
  SETTLE_MS: 300,
  /** An ankle seen less surely than this is not read. */
  VIS_MIN: 0.3,
  /** The other foot (the one nearest the leaves) held up this long: the player lifted the wrong one. */
  WRONG_MS: 700,
} as const;

function ankle(lm: readonly Lm[], side: Side): Lm | null {
  const p = lm[side === 'left' ? IDX.L_ANKLE : IDX.R_ANKLE];
  if (!p || vis(p) < ONE_LEG.VIS_MIN || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
  return p;
}

/** How far the `foot` ankle stands above the other one, leg lengths (null when either is unseen). */
export function liftOf(lm: readonly Lm[], foot: Side, leg: number): number | null {
  const up = ankle(lm, foot);
  const stand = ankle(lm, foot === 'left' ? 'right' : 'left');
  if (!up || !stand) return null;
  return (stand.y - up.y) / Math.max(1e-6, leg);
}

/** Both ankles seen and level: both feet down. */
export function feetLevel(lm: readonly Lm[], leg: number): boolean {
  const l = ankle(lm, 'left');
  const r = ankle(lm, 'right');
  if (!l || !r) return false;
  return Math.abs(l.y - r.y) / Math.max(1e-6, leg) <= ONE_LEG.LEVEL_LEG;
}

export type OneLegEvent = 'up' | 'down';

export class OneLegReader {
  private readonly upHold = new HoldTracker(ONE_LEG.UP_MS, 120);
  private readonly wrongHold = new HoldTracker(ONE_LEG.WRONG_MS, 150);
  private readonly settleHold = new HoldTracker(ONE_LEG.SETTLE_MS, 120);
  private downSince: number | null = null;
  /** The lifted foot is confirmed up now. */
  up = false;
  /** The last reading, leg lengths above the standing ankle (0 until one is read). */
  lift = 0;
  /** The highest the foot was held this pluck, leg lengths. */
  peak = 0;

  constructor(private readonly leg: number) {}

  /** A new pluck: nothing lifted yet. */
  reset(): void {
    this.upHold.reset();
    this.wrongHold.reset();
    this.settleHold.reset();
    this.downSince = null;
    this.up = false;
    this.lift = 0;
    this.peak = 0;
  }

  /** Forget the frames in flight (a pause, a tracking hold); what is known stays. */
  resetFrames(): void {
    this.upHold.reset();
    this.wrongHold.reset();
    this.settleHold.reset();
    this.downSince = null;
  }

  /** 0..1: how far up the foot is toward a lift that counts (for the HUD). */
  get frac(): number {
    return Math.max(0, Math.min(1, this.lift / ONE_LEG.UP_LEG));
  }

  /**
   * One frame with `foot` meant to be lifted. 'up' on the frame the lift is
   * confirmed (or confirmed again after a touch down), 'down' on the frame a
   * touch down is confirmed.
   */
  step(lm: readonly Lm[], foot: Side, t: number): OneLegEvent | null {
    const v = liftOf(lm, foot, this.leg);
    // Unseen: the reading holds, and nothing in flight is evidence either way.
    if (v === null) return null;
    this.lift = v;
    if (this.up && v > this.peak) this.peak = v;
    if (!this.up) {
      this.downSince = null;
      if (this.upHold.update(t, v >= ONE_LEG.UP_LEG).done) {
        this.up = true;
        this.upHold.reset();
        if (v > this.peak) this.peak = v;
        return 'up';
      }
      return null;
    }
    if (v <= ONE_LEG.DOWN_LEG) {
      this.downSince ??= t;
      if (t - this.downSince >= ONE_LEG.DOWN_MS) {
        this.up = false;
        this.downSince = null;
        return 'down';
      }
    } else this.downSince = null;
    return null;
  }

  /**
   * While waiting for the lift: is the OTHER foot (the one meant to stand) held
   * up instead? True on the frame that has lasted ONE_LEG.WRONG_MS. In a
   * mirrored picture left and right are easily swapped.
   */
  stepWrongFoot(lm: readonly Lm[], foot: Side, t: number): boolean {
    const v = liftOf(lm, foot === 'left' ? 'right' : 'left', this.leg);
    if (v === null) return false;
    return this.wrongHold.update(t, v >= ONE_LEG.UP_LEG).done;
  }

  /** One frame of waiting for both feet down and level. True on the frame they have settled. */
  stepSettle(lm: readonly Lm[], t: number): boolean {
    return this.settleHold.update(t, feetLevel(lm, this.leg)).done;
  }
}
