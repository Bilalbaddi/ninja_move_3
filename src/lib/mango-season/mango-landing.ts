/**
 * mango-landing.ts — the two seconds after a landing. Pure.
 *
 *   settling   how long the hips take to stop moving sideways after the
 *              feet come down. Quiet is the first moment after which, for
 *              QUIET_CONFIRM_MS without a break, the hip mid-point moves
 *              sideways slower than QUIET_SPEED_LL per second and stays within
 *              QUIET_DRIFT_LL of where it was. It is only known later, so it is
 *              back-dated. Up-and-down movement (the knees soaking up the
 *              landing, standing tall again) is never counted against it.
 *   hold       once quiet, the hips must stay within WOBBLE_LL of the settle
 *              point for HOLD_MS. A wobble restarts the search for quiet.
 *   step       after STEP_GRACE_MS, an ankle lifting STEP_LIFT_LL above where
 *              it landed for STEP_CONFIRM_MS, or sliding STEP_SLIDE_LL sideways,
 *              is a step on landing (a stumble).
 *   knee line  the furthest each knee came inside the hip-to-ankle line in
 *              the first KNEE_WINDOW_MS, minus that knee's own standing line.
 *
 * The outcome is decided by `decide`: steady (quiet within STEADY_BY_MS and
 * held), settled late (quiet by LATE_BY_MS and held), or not steady.
 */
import { IDX, hipMidX, kneeInwardLL, round1, type Lm } from './mango-geometry';

/** The hips must stay quiet this long for the start of the stretch to count as settled, ms. */
export const QUIET_CONFIRM_MS = 400;
/** Quiet: the hip mid-point moves sideways slower than this, LL per second ... */
export const QUIET_SPEED_LL = 0.18;
/** ... measured over this window, ms ... */
export const QUIET_SPEED_WINDOW_MS = 150;
/** ... and stays within this of where it was at the settle moment, LL. */
export const QUIET_DRIFT_LL = 0.045;
/** Once settled, a hip mid-point further than this from the settle point is a wobble, LL. */
export const WOBBLE_LL = 0.08;
/** The landing is held still this long, ms (the source: "I hold the landing still for 2 seconds"). */
export const HOLD_MS = 2000;
/** Settled within this of the landing: a steady landing, and the mango turns golden, ms. */
export const STEADY_BY_MS = 1500;
/** Settled by this: settled late. Later, or never: not steady, ms. */
export const LATE_BY_MS = 4000;
/** No step is judged this soon after landing (the feet settle into place), ms. */
export const STEP_GRACE_MS = 250;
/** An ankle lifting this far above where it landed is a step, LL ... */
export const STEP_LIFT_LL = 0.075;
/** ... for this long, ms. */
export const STEP_CONFIRM_MS = 100;
/** An ankle sliding this far sideways from where it landed is a step, LL. */
export const STEP_SLIDE_LL = 0.16;
/** The knee line is read over this window after landing, ms. */
export const KNEE_WINDOW_MS = 700;

export type LandingOutcome = 'steady' | 'late' | 'notSteady';

export interface LandingResult {
  outcome: LandingOutcome;
  /** Seconds from landing to quiet, one decimal; null when the hips never settled. */
  settleSec: number | null;
  stepped: boolean;
  /** Peak inward knee drift on landing, each side, LL (standing line removed). */
  kneeInL: number;
  kneeInR: number;
  wobbles: number;
}

export type LandingEvent =
  | { kind: 'settled'; at: number; sec: number }
  | { kind: 'wobble'; at: number }
  | { kind: 'step'; at: number }
  | { kind: 'done'; at: number; result: LandingResult };

interface Sample { t: number; x: number }

export interface LandingBaseline {
  LL: number;
  aspect: number;
  /** Each knee's inward offset while standing (calibration), LL. */
  kneeBaseL: number;
  kneeBaseR: number;
}

export class LandingTracker {
  settledAt: number | null = null;
  settleSec: number | null = null;
  stepped = false;
  wobbles = 0;
  kneeInL = 0;
  kneeInR = 0;
  done = false;

  private hist: Sample[] = [];
  private cand: Sample | null = null;
  private settleX = 0;
  private landLX: number | null = null;
  private landLY = 0;
  private landRX: number | null = null;
  private landRY = 0;
  private liftSinceL: number | null = null;
  private liftSinceR: number | null = null;

  constructor(readonly landedAt: number, private readonly base: LandingBaseline) {}

  /** 0..1 through the hold, for the ring at the feet. */
  holdFrac(t: number): number {
    if (this.settledAt === null) return 0;
    return Math.max(0, Math.min(1, (t - this.settledAt) / HOLD_MS));
  }

  step(t: number, lm: readonly Lm[]): LandingEvent[] {
    if (this.done) return [];
    const out: LandingEvent[] = [];
    const { LL, aspect } = this.base;
    const x = hipMidX(lm) * aspect;
    const since = t - this.landedAt;

    // The knee line, over the first part of the landing.
    if (since <= KNEE_WINDOW_MS) {
      this.kneeInL = Math.max(this.kneeInL, kneeInwardLL(lm, 'left', aspect, LL) - this.base.kneeBaseL);
      this.kneeInR = Math.max(this.kneeInR, kneeInwardLL(lm, 'right', aspect, LL) - this.base.kneeBaseR);
    }

    // Where each foot landed, taken once the grace has passed.
    const la = lm[IDX.L_ANKLE];
    const ra = lm[IDX.R_ANKLE];
    if (since >= STEP_GRACE_MS && this.landLX === null) {
      this.landLX = la.x; this.landLY = la.y;
      this.landRX = ra.x; this.landRY = ra.y;
    }
    if (!this.stepped && this.landLX !== null && this.landRX !== null) {
      const liftL = (this.landLY - la.y) / LL;
      const liftR = (this.landRY - ra.y) / LL;
      const slideL = (Math.abs(la.x - this.landLX) * aspect) / LL;
      const slideR = (Math.abs(ra.x - this.landRX) * aspect) / LL;
      this.liftSinceL = liftL >= STEP_LIFT_LL ? this.liftSinceL ?? t : null;
      this.liftSinceR = liftR >= STEP_LIFT_LL ? this.liftSinceR ?? t : null;
      const lifted = (this.liftSinceL !== null && t - this.liftSinceL >= STEP_CONFIRM_MS)
        || (this.liftSinceR !== null && t - this.liftSinceR >= STEP_CONFIRM_MS);
      if (lifted || slideL >= STEP_SLIDE_LL || slideR >= STEP_SLIDE_LL) {
        this.stepped = true;
        out.push({ kind: 'step', at: t });
      }
    }

    // Settling.
    this.hist.push({ t, x });
    while (this.hist.length > 0 && t - this.hist[0].t > 1000) this.hist.shift();
    if (this.settledAt === null) {
      const quietNow = this.speedLL(t) < QUIET_SPEED_LL;
      if (this.cand === null) {
        if (quietNow) this.cand = { t, x };
      } else if (Math.abs(x - this.cand.x) / LL > QUIET_DRIFT_LL) {
        this.cand = quietNow ? { t, x } : null;
      } else if (t - this.cand.t >= QUIET_CONFIRM_MS) {
        this.settledAt = this.cand.t;
        this.settleX = this.cand.x;
        if (this.settleSec === null) this.settleSec = round1(Math.max(0, this.cand.t - this.landedAt) / 1000);
        out.push({ kind: 'settled', at: this.settledAt, sec: this.settleSec });
      }
    } else if (Math.abs(x - this.settleX) / LL > WOBBLE_LL) {
      this.wobbles++;
      this.settledAt = null;
      this.cand = null;
      // The settling time is the first quiet onset that is then held; a wobble clears it.
      this.settleSec = null;
      out.push({ kind: 'wobble', at: t });
    }

    const decided = this.decide(t);
    if (decided) {
      this.done = true;
      out.push({ kind: 'done', at: t, result: decided });
    }
    return out;
  }

  /** The outcome once it is known, else null. */
  private decide(t: number): LandingResult | null {
    const res = (outcome: LandingOutcome): LandingResult => ({
      outcome,
      settleSec: outcome === 'notSteady' ? null : this.settleSec,
      stepped: this.stepped,
      kneeInL: Math.max(0, this.kneeInL),
      kneeInR: Math.max(0, this.kneeInR),
      wobbles: this.wobbles,
    });
    if (this.settledAt !== null && t - this.settledAt >= HOLD_MS) {
      const onset = this.settledAt - this.landedAt;
      return res(onset <= STEADY_BY_MS && this.wobbles === 0 ? 'steady' : onset <= LATE_BY_MS ? 'late' : 'notSteady');
    }
    // No quiet that can still be held in time: not steady.
    const latestOnset = this.settledAt ?? this.cand?.t ?? t;
    if (latestOnset - this.landedAt > LATE_BY_MS || t - this.landedAt > LATE_BY_MS + HOLD_MS) return res('notSteady');
    return null;
  }

  private speedLL(t: number): number {
    if (this.hist.length < 2) return 0;
    let i = this.hist.length - 1;
    while (i > 0 && t - this.hist[i - 1].t <= QUIET_SPEED_WINDOW_MS) i--;
    const a = this.hist[Math.max(0, i - 1)];
    const b = this.hist[this.hist.length - 1];
    const dt = (b.t - a.t) / 1000;
    if (dt <= 0) return 0;
    return Math.abs(b.x - a.x) / this.base.LL / dt;
  }
}
