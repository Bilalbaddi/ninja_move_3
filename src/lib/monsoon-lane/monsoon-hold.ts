/**
 * monsoon-hold.ts — Level 3's wait on one leg while a scooter's wave rolls
 * past ("a scooter passes and sends a wave, so I wait with my foot in the
 * air"). Pure.
 *
 *   up        a foot is up when its ankle is UP_LL above the OTHER ankle,
 *             less the gap measured standing (the same lift the crossing
 *             reads, so a drift toward the phone cannot fake it). Either foot
 *             may be the one lifted; the round asks for the near one.
 *   start     up for START_MS without a break: the wait has begun, and the
 *             wave starts rolling. The wait is timed from the moment the foot
 *             left the ground.
 *   down      the lifted foot under DOWN_LL for DOWN_CONFIRM_MS: it came down.
 *             After the wait has begun, before it is over, that is a foot put
 *             down before the wave passed. The hysteresis and the confirm time
 *             are wider than the crossing's, so a camera's jitter on a foot
 *             held up cannot read as a touchdown.
 *   done      held up, unbroken, for `holdMs` (three seconds).
 *
 * While the foot is up the hip mid-point's sideways position is sampled: its
 * spread (10th to 90th percentile) is the sway while standing on one leg.
 */
import { IDX, hipMidX, type Lm, type Side } from './monsoon-geometry';

export const HOLD = {
  /** A foot is up for the wait when its ankle is this far above the other ankle, LL ... */
  UP_LL: 0.07,
  /** ... and has come down when it is under this ... */
  DOWN_LL: 0.035,
  /** ... for this long, ms. */
  DOWN_CONFIRM_MS: 180,
  /** Up this long before the wait counts as begun (the wave starts rolling), ms. */
  START_MS: 250,
  /** Both ankles this far above their own resting lines: both feet are in the air, LL. */
  JUMP_LL: 0.06,
} as const;

export interface HoldBaseline {
  LL: number;
  aspect: number;
  /** Each ankle's resting y (raw), measured standing still just before. */
  floorL: number;
  floorR: number;
  /** Right ankle y minus left ankle y while standing (raw). */
  relBase: number;
  /** How long the foot must stay up, ms. */
  holdMs: number;
}

export type HoldEvent =
  | { kind: 'start'; foot: Side; at: number }
  | { kind: 'down'; foot: Side; heldMs: number; at: number }
  | { kind: 'done'; foot: Side; at: number; swayLL: number };

/** The spread between the 10th and 90th percentiles. */
function spread(values: readonly number[]): number {
  if (values.length < 2) return 0;
  const v = [...values].sort((a, b) => a - b);
  return v[Math.ceil((v.length - 1) * 0.9)] - v[Math.floor((v.length - 1) * 0.1)];
}

export class HoldTracker {
  /** The foot that is up now, or null. */
  foot: Side | null = null;
  /** The wait has begun (the foot has been up START_MS), and is not yet over or broken. */
  started = false;
  /** The wait has begun at least once in this crossing. */
  everStarted = false;
  done = false;
  /** The foot held up through the whole wait, once done. */
  heldFoot: Side | null = null;
  /** The longest unbroken time a foot was up, ms (capped at the hold asked for). */
  longestMs = 0;
  /** Hip sway while the wait was held, LL (set when done). */
  swayLL = 0;

  private upSince: number | null = null;
  private downSince: number | null = null;
  private hipXs: number[] = [];

  constructor(readonly base: HoldBaseline) {}

  /** Each foot's lift, LL (as the crossing reads it). */
  private lifts(lm: readonly Lm[]): Record<Side, number> {
    const b = this.base;
    const la = lm[IDX.L_ANKLE];
    const ra = lm[IDX.R_ANKLE];
    const d = (ra.y - la.y - b.relBase) / b.LL;
    const both = Math.min((b.floorL - la.y) / b.LL, (b.floorR - ra.y) / b.LL);
    const jump = both > HOLD.JUMP_LL ? both : 0;
    return { left: Math.max(d, jump), right: Math.max(-d, jump) };
  }

  step(t: number, lm: readonly Lm[]): HoldEvent[] {
    if (this.done) return [];
    const out: HoldEvent[] = [];
    const lift = this.lifts(lm);

    if (this.foot === null) {
      const upL = lift.left > HOLD.UP_LL;
      const upR = lift.right > HOLD.UP_LL;
      // One foot up, not a hop with both.
      if (upL !== upR) {
        this.foot = upL ? 'left' : 'right';
        this.upSince = t;
        this.downSince = null;
        this.hipXs = [];
      }
      return out;
    }

    const foot = this.foot;
    const since = this.upSince as number;
    if (lift[foot] < HOLD.DOWN_LL) {
      this.downSince ??= t;
      if (t - this.downSince >= HOLD.DOWN_CONFIRM_MS) {
        const heldMs = Math.max(0, this.downSince - since);
        this.longestMs = Math.max(this.longestMs, Math.min(heldMs, this.base.holdMs));
        if (this.started) out.push({ kind: 'down', foot, heldMs, at: t });
        this.foot = null;
        this.started = false;
        this.upSince = null;
        this.downSince = null;
        this.hipXs = [];
      }
      return out;
    }
    this.downSince = null;

    if (!this.started && t - since >= HOLD.START_MS) {
      this.started = true;
      this.everStarted = true;
      out.push({ kind: 'start', foot, at: t });
    }
    if (this.started) {
      this.hipXs.push((hipMidX(lm) * this.base.aspect) / this.base.LL);
      if (t - since >= this.base.holdMs) {
        this.done = true;
        this.started = false;
        this.heldFoot = foot;
        this.longestMs = this.base.holdMs;
        this.swayLL = spread(this.hipXs);
        out.push({ kind: 'done', foot, at: t, swayLL: this.swayLL });
      }
    }
    return out;
  }

  /** 0..1 through the wait while it runs; 1 once done; 0 otherwise. */
  holdFrac(t: number): number {
    if (this.done) return 1;
    if (!this.started || this.upSince === null) return 0;
    return Math.max(0, Math.min(1, (t - this.upSince) / this.base.holdMs));
  }
}
