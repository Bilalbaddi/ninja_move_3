/**
 * walk-tracker.ts — follows one walk along the path and times it. Pure.
 *
 * Fed one sample per camera frame: the walker's progress `s` along the timed
 * section (0 on line 1, 1 on line 2), or null when nobody is seen.
 * The walker is read at the hip mid-point, which moves steadily while the feet
 * step; the camera check measured each line at the same point while the
 * player stood on it, so the time between the two crossings is the time the
 * body took to cover the 4 m.
 *
 * Rules (Build Spec B1, Code X p.100–101):
 *   · the walk is timed from crossing line 1 to crossing line 2; a crossing
 *     falls between two frames and is interpolated to the moment the hip was
 *     on the line;
 *   · a crossing the camera did not see directly (the walker came into view
 *     just past line 1, or left the picture just before line 2) is estimated
 *     from the walker's own speed and flagged `seen: false`; further than
 *     `EXTRAP_MAX_S` from a line it is not estimated at all;
 *   · a stop inside the timed 4 m is a slowing below `STOP_SPEED_MPS` for
 *     `STOP_MIN_MS` (the "pauses" of the Level 2 how-steady measure);
 *   · turning back past line 1 before reaching line 2 abandons the walk.
 */

/** A crossing of a line: when, ms on the caller's clock, and whether the camera saw it. */
export interface Crossing {
  t: number;
  seen: boolean;
}

export type WalkEvent =
  | { type: 'cross1'; t: number; seen: boolean }
  | { type: 'cross2'; t: number; seen: boolean }
  | { type: 'stop'; t: number }
  | { type: 'turnedBack'; t: number };

/** Below this the walker counts as stopped, m/s. */
export const STOP_SPEED_MPS = 0.15;
/** …for at least this long, ms. */
export const STOP_MIN_MS = 500;
/** Speed is the slope of `s` over this window, ms. */
export const SPEED_WINDOW_MS = 500;
/** Two samples further apart than this are not interpolated between as if seen, ms. */
export const INTERP_MAX_GAP_MS = 500;
/** Across a gap up to this long a crossing is still interpolated (flagged not seen), ms. */
export const BRIDGE_MAX_GAP_MS = 1500;
/** A crossing is estimated only from a sample this close to its line, in shares of the 4 m. */
export const EXTRAP_MAX_S = 0.15;
/** A crossing of line 1 stands once the walker is this far past it… */
export const CONFIRM_S = 0.08;
/** …within this long, ms; otherwise it was a step on the line and back. */
export const CONFIRM_MS = 2000;
/** Back past line 1 by this much, before line 2, abandons the walk. */
export const TURN_BACK_S = 0.15;
/** Lost this long just short of line 2: the crossing is estimated, ms. */
export const LOST_FOR_EXTRAP_MS = 800;
/** Samples kept, ms. */
const HISTORY_MS = 3000;
/** Time from a walker's first sample past line 1 before their speed is trusted, ms. */
const FRESH_SETTLE_MS = 300;

interface Sample {
  t: number;
  s: number;
}

export class WalkTracker {
  private hist: Sample[] = [];
  private last: Sample | null = null;
  private pending1: (Crossing & { at: number }) | null = null;
  /** The first sample of a walker who came into view already past line 1. */
  private fresh: Sample | null = null;
  private stopSince: number | null = null;
  private inStop = false;

  cross1: Crossing | null = null;
  cross2: Crossing | null = null;
  /** Stops inside the timed section. */
  stops = 0;
  /** The longest run without a sample between the two crossings, ms. */
  maxGapMs = 0;
  /** True once the walker was seen beyond the reach of an estimate without line 1 being crossed. */
  missedLine1 = false;
  /** The latest speed, m/s, or null before there is a window of samples. */
  speedMps: number | null = null;

  constructor(private readonly timedMetres = 4) {}

  reset(): void {
    this.hist = [];
    this.last = null;
    this.pending1 = null;
    this.fresh = null;
    this.stopSince = null;
    this.inStop = false;
    this.cross1 = null;
    this.cross2 = null;
    this.stops = 0;
    this.maxGapMs = 0;
    this.missedLine1 = false;
    this.speedMps = null;
  }

  /** The latest seen sample, or null. */
  get lastSample(): Readonly<Sample> | null {
    return this.last;
  }

  /** The timed walk, seconds, once both lines are crossed. */
  get timeSec(): number | null {
    if (!this.cross1 || !this.cross2) return null;
    return (this.cross2.t - this.cross1.t) / 1000;
  }

  /** Between the two lines right now (line 1 crossed, line 2 not yet). */
  get between(): boolean {
    return this.cross1 !== null && this.cross2 === null;
  }

  /** Least-squares slope of `s` over the last `windowMs`, per ms; null without enough samples. */
  velocity(now: number, windowMs = SPEED_WINDOW_MS): number | null {
    const from = now - windowMs;
    let n = 0;
    let st = 0;
    let ss = 0;
    let stt = 0;
    let sts = 0;
    let tMin = Infinity;
    for (const p of this.hist) {
      if (p.t < from) continue;
      const t = p.t - now;
      n++;
      st += t;
      ss += p.s;
      stt += t * t;
      sts += t * p.s;
      tMin = Math.min(tMin, p.t);
    }
    if (n < 3 || now - tMin < windowMs * 0.5) return null;
    const den = n * stt - st * st;
    if (Math.abs(den) < 1e-9) return null;
    return (n * sts - st * ss) / den;
  }

  /** One frame. `s` null = nobody seen. Returns what happened on this frame. */
  push(t: number, s: number | null): WalkEvent[] {
    const out: WalkEvent[] = [];

    if (s === null || !Number.isFinite(s)) {
      if (this.pending1 && t - this.pending1.at > CONFIRM_MS) this.pending1 = null;
      // Lost just short of line 2 and not back: estimate the crossing from the speed before.
      if (this.between && this.last && t - this.last.t > LOST_FOR_EXTRAP_MS && this.last.s >= 1 - EXTRAP_MAX_S && this.last.s < 1) {
        const v = this.velocity(this.last.t);
        if (v !== null && v > 0) {
          const t2 = this.last.t + (1 - this.last.s) / v;
          this.cross2 = { t: t2, seen: false };
          out.push({ type: 'cross2', t: t2, seen: false });
        }
      }
      return out;
    }

    const prev = this.last;
    const gap = prev ? t - prev.t : 0;
    if (this.between) this.maxGapMs = Math.max(this.maxGapMs, gap);

    this.hist.push({ t, s });
    while (this.hist.length && this.hist[0].t < t - HISTORY_MS) this.hist.shift();

    // ── line 1 ──
    if (!this.cross1) {
      if (this.pending1) {
        if (s >= CONFIRM_S) {
          this.cross1 = { t: this.pending1.t, seen: this.pending1.seen };
          out.push({ type: 'cross1', t: this.cross1.t, seen: this.cross1.seen });
          this.pending1 = null;
          this.fresh = null;
        } else if (s < -0.05 || t - this.pending1.at > CONFIRM_MS) {
          this.pending1 = null;
        }
      } else if (prev && prev.s < 0 && s >= 0 && gap <= BRIDGE_MAX_GAP_MS) {
        // Across a short gap the line is still interpolated, but not as seen.
        const t1 = prev.t + ((0 - prev.s) / (s - prev.s)) * gap;
        const seen = gap <= INTERP_MAX_GAP_MS;
        if (s >= CONFIRM_S) {
          this.cross1 = { t: t1, seen };
          out.push({ type: 'cross1', t: t1, seen });
        } else {
          this.pending1 = { t: t1, seen, at: t };
        }
        this.fresh = null;
      } else if (s >= 0 && (!prev || gap > INTERP_MAX_GAP_MS || prev.s >= 0)) {
        // Came into view (or back into view) already past line 1.
        if (!this.fresh && (!prev || gap > INTERP_MAX_GAP_MS)) {
          if (s <= EXTRAP_MAX_S) this.fresh = { t, s };
          else if (s < 1) this.missedLine1 = true;
        }
        if (this.fresh && t - this.fresh.t >= FRESH_SETTLE_MS) {
          const v = this.velocity(t, Math.min(SPEED_WINDOW_MS, t - this.fresh.t));
          if (v !== null && v > 0) {
            const t1 = this.fresh.t - this.fresh.s / v;
            this.cross1 = { t: t1, seen: false };
            out.push({ type: 'cross1', t: t1, seen: false });
          } else if (s > EXTRAP_MAX_S * 2) {
            this.missedLine1 = true;
          }
          this.fresh = null;
        }
      }
    }

    // ── line 2 ──
    if (this.between && prev && prev.s < 1 && s >= 1) {
      const t2 = prev.t + ((1 - prev.s) / (s - prev.s)) * gap;
      const seen = gap <= INTERP_MAX_GAP_MS;
      this.cross2 = { t: t2, seen };
      out.push({ type: 'cross2', t: t2, seen });
    }

    // ── turned back ──
    if (this.between && s < -TURN_BACK_S) {
      out.push({ type: 'turnedBack', t });
      this.cross1 = null;
      this.pending1 = null;
      this.stops = 0;
      this.maxGapMs = 0;
      this.stopSince = null;
      this.inStop = false;
    }

    // ── speed and stops ──
    const v = this.velocity(t);
    this.speedMps = v === null ? null : Math.abs(v) * 1000 * this.timedMetres;
    if (this.between && s >= 0 && s <= 1 && this.speedMps !== null) {
      if (this.speedMps < STOP_SPEED_MPS) {
        if (this.stopSince === null) this.stopSince = t;
        if (!this.inStop && t - this.stopSince >= STOP_MIN_MS) {
          this.inStop = true;
          this.stops++;
          out.push({ type: 'stop', t });
        }
      } else {
        this.stopSince = null;
        this.inStop = false;
      }
    }

    this.last = { t, s };
    return out;
  }
}
