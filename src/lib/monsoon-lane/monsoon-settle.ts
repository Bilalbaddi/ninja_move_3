/**
 * monsoon-settle.ts — the two seconds of stillness after a crossing. Pure.
 *
 *   settling  how long the hips take to stop moving sideways after the
 *             second foot comes down. Quiet is the first moment after which,
 *             for QUIET_CONFIRM_MS without a break, the hip mid-point moves
 *             sideways slower than QUIET_SPEED_LL per second and stays within
 *             QUIET_DRIFT_LL of where it was. It is only known later, so it is
 *             back-dated. Up-and-down movement is never counted against it.
 *   hold      once quiet, the hips must stay within WOBBLE_LL of the settle
 *             point for HOLD_MS ("I stand still for 2 seconds"). A wobble
 *             restarts the search for quiet.
 *   stumble   after STEP_GRACE_MS, one ankle rising STEP_LIFT_LL above the
 *             other for STEP_CONFIRM_MS (an extra step), or an ankle sliding
 *             STEP_SLIDE_LL sideways from where it settled (a shift), is a
 *             stumble on landing: a splash.
 *
 * Steady: quiet within STEADY_BY_MS and held with no wobble. Settled late:
 * quiet by LATE_BY_MS and held. Otherwise not steady.
 */
import { IDX, hipMidX, round1, type Lm } from './monsoon-geometry';

export const SETTLE = {
  QUIET_CONFIRM_MS: 400,
  QUIET_SPEED_LL: 0.18,
  QUIET_SPEED_WINDOW_MS: 150,
  QUIET_DRIFT_LL: 0.045,
  WOBBLE_LL: 0.08,
  HOLD_MS: 2000,
  STEADY_BY_MS: 1500,
  LATE_BY_MS: 4000,
  /** No stumble is judged this soon after the second foot lands (the feet find their place), ms. */
  STEP_GRACE_MS: 350,
  STEP_LIFT_LL: 0.08,
  STEP_CONFIRM_MS: 140,
  STEP_SLIDE_LL: 0.16,
  /** The ankles are averaged over this window before a step or a shift is judged, ms. */
  FOOT_AVG_MS: 150,
} as const;

export type SettleOutcome = 'steady' | 'late' | 'notSteady';

export interface SettleResult {
  outcome: SettleOutcome;
  /** Seconds from landing to quiet, one decimal; null when the hips never settled. */
  settleSec: number | null;
  stumbled: boolean;
  wobbles: number;
}

export type SettleEvent =
  | { kind: 'settled'; at: number; sec: number }
  | { kind: 'wobble'; at: number }
  | { kind: 'stumble'; at: number }
  | { kind: 'done'; at: number; result: SettleResult };

export interface SettleBaseline {
  LL: number;
  aspect: number;
}

interface Sample { t: number; x: number }

export class SettleTracker {
  settledAt: number | null = null;
  settleSec: number | null = null;
  stumbled = false;
  wobbles = 0;
  done = false;

  private hist: Sample[] = [];
  private cand: Sample | null = null;
  private settleX = 0;
  private footLX: number | null = null;
  private footRX: number | null = null;
  /** Right ankle y minus left ankle y once the feet have found their place (raw). */
  private rel0 = 0;
  private liftSince: number | null = null;
  private readonly feetHist: { t: number; lx: number; rx: number; rel: number }[] = [];

  constructor(readonly landedAt: number, private readonly base: SettleBaseline) {}

  /** 0..1 through the hold, for the ring at the feet. */
  holdFrac(t: number): number {
    if (this.settledAt === null) return 0;
    return Math.max(0, Math.min(1, (t - this.settledAt) / SETTLE.HOLD_MS));
  }

  step(t: number, lm: readonly Lm[]): SettleEvent[] {
    if (this.done) return [];
    const out: SettleEvent[] = [];
    const { LL, aspect } = this.base;
    const x = hipMidX(lm) * aspect;
    const since = t - this.landedAt;

    // An extra step, or a foot shifting, after the feet have found their place. The ankles are
    // averaged over FOOT_AVG_MS first, so the camera's own jitter is never taken for a step.
    const la = lm[IDX.L_ANKLE];
    const ra = lm[IDX.R_ANKLE];
    this.feetHist.push({ t, lx: la.x, rx: ra.x, rel: ra.y - la.y });
    while (this.feetHist.length > 0 && t - this.feetHist[0].t > SETTLE.FOOT_AVG_MS) this.feetHist.shift();
    let lx = 0;
    let rx = 0;
    let relY = 0;
    for (const q of this.feetHist) {
      lx += q.lx;
      rx += q.rx;
      relY += q.rel;
    }
    lx /= this.feetHist.length;
    rx /= this.feetHist.length;
    relY /= this.feetHist.length;
    if (since >= SETTLE.STEP_GRACE_MS && this.footLX === null) {
      this.footLX = lx;
      this.footRX = rx;
      this.rel0 = relY;
    }
    if (!this.stumbled && this.footLX !== null && this.footRX !== null) {
      const rel = Math.abs(relY - this.rel0) / LL;
      this.liftSince = rel >= SETTLE.STEP_LIFT_LL ? this.liftSince ?? t : null;
      const slideL = (Math.abs(lx - this.footLX) * aspect) / LL;
      const slideR = (Math.abs(rx - this.footRX) * aspect) / LL;
      const lifted = this.liftSince !== null && t - this.liftSince >= SETTLE.STEP_CONFIRM_MS;
      if (lifted || slideL >= SETTLE.STEP_SLIDE_LL || slideR >= SETTLE.STEP_SLIDE_LL) {
        this.stumbled = true;
        out.push({ kind: 'stumble', at: t });
      }
    }

    // Settling.
    this.hist.push({ t, x });
    while (this.hist.length > 0 && t - this.hist[0].t > 1000) this.hist.shift();
    if (this.settledAt === null) {
      const quietNow = this.speedLL(t) < SETTLE.QUIET_SPEED_LL;
      if (this.cand === null) {
        if (quietNow) this.cand = { t, x };
      } else if (Math.abs(x - this.cand.x) / LL > SETTLE.QUIET_DRIFT_LL) {
        this.cand = quietNow ? { t, x } : null;
      } else if (t - this.cand.t >= SETTLE.QUIET_CONFIRM_MS) {
        this.settledAt = this.cand.t;
        this.settleX = this.cand.x;
        if (this.settleSec === null) this.settleSec = round1(Math.max(0, this.cand.t - this.landedAt) / 1000);
        out.push({ kind: 'settled', at: this.settledAt, sec: this.settleSec });
      }
    } else if (Math.abs(x - this.settleX) / LL > SETTLE.WOBBLE_LL) {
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

  private decide(t: number): SettleResult | null {
    const res = (outcome: SettleOutcome): SettleResult => ({
      outcome,
      settleSec: outcome === 'notSteady' ? null : this.settleSec,
      stumbled: this.stumbled,
      wobbles: this.wobbles,
    });
    if (this.settledAt !== null && t - this.settledAt >= SETTLE.HOLD_MS) {
      const onset = this.settledAt - this.landedAt;
      return res(onset <= SETTLE.STEADY_BY_MS && this.wobbles === 0 ? 'steady' : onset <= SETTLE.LATE_BY_MS ? 'late' : 'notSteady');
    }
    const latestOnset = this.settledAt ?? this.cand?.t ?? t;
    if (latestOnset - this.landedAt > SETTLE.LATE_BY_MS || t - this.landedAt > SETTLE.LATE_BY_MS + SETTLE.HOLD_MS) return res('notSteady');
    return null;
  }

  private speedLL(t: number): number {
    if (this.hist.length < 2) return 0;
    let i = this.hist.length - 1;
    while (i > 0 && t - this.hist[i - 1].t <= SETTLE.QUIET_SPEED_WINDOW_MS) i--;
    const a = this.hist[Math.max(0, i - 1)];
    const b = this.hist[this.hist.length - 1];
    const dt = (b.t - a.t) / 1000;
    if (dt <= 0) return 0;
    return Math.abs(b.x - a.x) / this.base.LL / dt;
  }
}
