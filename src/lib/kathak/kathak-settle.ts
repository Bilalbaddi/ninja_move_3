/**
 * kathak-settle.ts — how long the body takes to become still after the
 * tabla's closing stroke, and whether it stays still for the hold.
 *
 * Settled is the first moment after which, for SETTLE_CONFIRM_MS without a
 * break, the shoulder and hip mid-points move slowly and stay close to where
 * they were, no foot is lifted, and the feet are together. A settle moment is
 * only known SETTLE_CONFIRM_MS after it happens, so it is back-dated. Pure.
 */
import { IDX, feetTogether, hipMidX, round1, shoulderMidX, shoulderMidY, vis, type Lm } from './kathak-geometry';

/** The body must stay quiet this long for the start of the stretch to count as settled. */
export const SETTLE_CONFIRM_MS = 400;
/** Quiet: each mid-point moves sideways slower than this, LL per second ... */
export const SETTLE_MAX_SPEED_LL = 0.15; // a standing body's natural sway stays well under this
/** ... measured over this window. */
export const SETTLE_SPEED_WINDOW_MS = 150;
/** ... and stays within this of where it was at the settle moment, in LL. */
export const SETTLE_DRIFT_LL = 0.04;
/** During the hold, a mid-point further than this from where it settled is a wobble, in LL. */
export const WOBBLE_LL = 0.06;
/** How long the finishing pose is held once settled. */
export const HOLD_MS = 3000;
/** One step is allowed this long after the stroke, to bring the feet together. */
export const CLOSING_STEP_MS = 2000;

export type SettleEvent =
  | { kind: 'closing-step'; at: number }
  | { kind: 'extra-step'; at: number }
  | { kind: 'settled'; at: number; sec: number }
  | { kind: 'wobble'; at: number };

interface Sample { t: number; s: number; h: number }

export class SettleTracker {
  /** Back-dated settle moment, round-clock ms. */
  settledAt: number | null = null;
  /** Settling time, seconds with one decimal. */
  settleSec: number | null = null;
  wobbled = false;
  extraSteps = 0;
  closingStepUsed = false;

  private hist: Sample[] = [];
  private cand: Sample | null = null;

  constructor(
    readonly strokeAt: number,
    private readonly LL: number,
    private readonly aspect: number,
  ) {}

  /** When the hold ends (only once settled). */
  holdEndsAt(): number | null {
    return this.settledAt === null ? null : this.settledAt + HOLD_MS;
  }

  /** Step one frame. `stepped` is true when the step counter completed a step on this frame. */
  step(t: number, lm: readonly Lm[], stepped: boolean, lifted: boolean): SettleEvent[] {
    const out: SettleEvent[] = [];
    if (stepped) {
      if (!this.closingStepUsed && t - this.strokeAt <= CLOSING_STEP_MS) {
        this.closingStepUsed = true;
        out.push({ kind: 'closing-step', at: t });
      } else {
        this.extraSteps += 1;
        out.push({ kind: 'extra-step', at: t });
      }
    }

    const s = shoulderMidX(lm) * this.aspect;
    const h = hipMidX(lm) * this.aspect;
    this.hist.push({ t, s, h });
    while (this.hist.length > 1 && t - this.hist[0].t > SETTLE_SPEED_WINDOW_MS) this.hist.shift();

    if (this.settledAt !== null) {
      if (!this.wobbled && this.cand) {
        const lim = WOBBLE_LL * this.LL;
        if (Math.abs(s - this.cand.s) > lim || Math.abs(h - this.cand.h) > lim) {
          this.wobbled = true;
          out.push({ kind: 'wobble', at: t });
        }
      }
      return out;
    }

    const quiet = this.slow() && !lifted && feetTogether(lm, this.aspect, this.LL);
    if (!quiet) {
      this.cand = null;
      return out;
    }
    const drift = SETTLE_DRIFT_LL * this.LL;
    if (this.cand === null || Math.abs(s - this.cand.s) > drift || Math.abs(h - this.cand.h) > drift) {
      this.cand = { t, s, h };
      return out;
    }
    if (t - this.cand.t >= SETTLE_CONFIRM_MS) {
      this.settledAt = this.cand.t;
      this.settleSec = round1(Math.max(0, this.cand.t - this.strokeAt) / 1000);
      out.push({ kind: 'settled', at: this.settledAt, sec: this.settleSec });
    }
    return out;
  }

  private slow(): boolean {
    const a = this.hist[0];
    const b = this.hist[this.hist.length - 1];
    const dt = (b.t - a.t) / 1000;
    if (dt <= 0) return true;
    const lim = SETTLE_MAX_SPEED_LL * this.LL;
    return Math.abs(b.s - a.s) / dt < lim && Math.abs(b.h - a.h) / dt < lim;
  }
}

// ---------------------------------------------------------------------------
// The hands at the finish (recorded from Level 2 on; never changes a finish)
// ---------------------------------------------------------------------------

export type HandsRecord = 'joined' | 'not-joined' | 'not-checked';

/** Both wrists must be at least this visible for the hands to be checked. */
export const HANDS_MIN_VIS = 0.5;
/** Joined: the wrists within this share of SW0 of each other ... */
export const HANDS_APART_SW = 0.6; // palms together leave the wrists a hand's width apart at most
/** ... between the shoulder line and this share of TR below it ... */
export const HANDS_BELOW_TR = 0.6; // the chest, not the waist
/** ... and within this share of SW0 sideways of the shoulder mid-point. */
export const HANDS_SIDE_SW = 0.5;

/** Whether the hands are joined at the chest. Pure. */
export function handsAtChest(lm: readonly Lm[], aspect: number, SW0: number, TR: number): HandsRecord {
  const a = lm[IDX.L_WRIST];
  const b = lm[IDX.R_WRIST];
  if (vis(a) < HANDS_MIN_VIS || vis(b) < HANDS_MIN_VIS) return 'not-checked';
  const midX = shoulderMidX(lm) * aspect;
  const top = shoulderMidY(lm);
  const bottom = top + HANDS_BELOW_TR * TR;
  const apart = Math.hypot((a.x - b.x) * aspect, a.y - b.y);
  if (apart > HANDS_APART_SW * SW0) return 'not-joined';
  for (const w of [a, b]) {
    if (w.y < top || w.y > bottom) return 'not-joined';
    if (Math.abs(w.x * aspect - midX) > HANDS_SIDE_SW * SW0) return 'not-joined';
  }
  return 'joined';
}
