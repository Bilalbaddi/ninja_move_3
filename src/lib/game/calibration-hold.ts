/**
 * calibration-hold.ts — noise-tolerant building blocks for a "hold this pose
 * still" calibration gate.
 *
 * ── WHY ──
 * The gates judged EVERY frame on raw landmarks and reset the hold on ANY
 * failing frame. On a noisy camera a check that fails on a few percent of
 * frames (a threshold a millimetre from the noise) practically never sees 700 ms
 * of unbroken passes: heavy jitter left the progress bar resetting for the full
 * 30 s timeout, and the baselines were then taken from one noisy frame. These
 * three pieces fix the cause rather than the threshold:
 *
 *   PointSmoother  — the checks see time-smoothed landmarks (same rate-aware
 *                    weight the activities use), so noise is averaged out;
 *   HoldTracker    — a hold survives a brief failing stretch (`graceMs`) and
 *                    only a sustained failure resets it, so a single noisy
 *                    sample no longer costs the patient the whole hold;
 *   PointAverager  — the baselines are the MEAN over the hold window, not one
 *                    frame, so a noisy camera still yields a steady baseline.
 *
 * With a clean input all three are the identity: identical frames smooth to
 * themselves, never fail, and average to the same value.
 */
import { emaAlpha } from '@/lib/game/smoothing';

export interface Pt { x: number; y: number }

/** Time-smoothed named points. */
export class PointSmoother<K extends string> {
  private state: Partial<Record<K, Pt>> = {};
  private lastMs = -1;

  constructor(private readonly base = 0.5) {}

  update(nowMs: number, sample: Record<K, Pt>): Record<K, Pt> {
    const first = this.lastMs < 0;
    const a = first ? 1 : emaAlpha(this.base, nowMs - this.lastMs);
    this.lastMs = nowMs;
    const out = {} as Record<K, Pt>;
    for (const key of Object.keys(sample) as K[]) {
      const s = sample[key];
      const prev = this.state[key];
      const next: Pt = prev ? { x: a * s.x + (1 - a) * prev.x, y: a * s.y + (1 - a) * prev.y } : { x: s.x, y: s.y };
      this.state[key] = next;
      out[key] = next;
    }
    return out;
  }

  reset(): void { this.state = {}; this.lastMs = -1; }
}

/** Running mean of named points over a hold window. */
export class PointAverager<K extends string> {
  private sum: Partial<Record<K, Pt>> = {};
  private n = 0;

  add(sample: Record<K, Pt>): void {
    this.n++;
    for (const key of Object.keys(sample) as K[]) {
      const cur = this.sum[key] ?? { x: 0, y: 0 };
      this.sum[key] = { x: cur.x + sample[key].x, y: cur.y + sample[key].y };
    }
  }

  mean(fallback: Record<K, Pt>): Record<K, Pt> {
    if (this.n === 0) return fallback;
    const out = {} as Record<K, Pt>;
    for (const key of Object.keys(fallback) as K[]) {
      const s = this.sum[key];
      out[key] = s ? { x: s.x / this.n, y: s.y / this.n } : fallback[key];
    }
    return out;
  }

  get count(): number { return this.n; }
  reset(): void { this.sum = {}; this.n = 0; }
}

export interface HoldState {
  /** 0..1 progress through the confirm window (0 when not holding). */
  frac: number;
  /** True on the frame the hold has been satisfied. */
  done: boolean;
  /** True when this frame reset a hold that had been under way. */
  broke: boolean;
}

/** A hold that survives a brief failing stretch. */
export class HoldTracker {
  private startMs: number | null = null;
  private failSinceMs: number | null = null;

  constructor(private readonly confirmMs: number, private readonly graceMs: number) {}

  update(nowMs: number, pass: boolean): HoldState {
    if (pass) {
      this.failSinceMs = null;
      if (this.startMs === null) this.startMs = nowMs;
      const held = nowMs - this.startMs;
      return { frac: Math.min(1, held / this.confirmMs), done: held >= this.confirmMs, broke: false };
    }
    if (this.startMs === null) return { frac: 0, done: false, broke: false };
    if (this.failSinceMs === null) this.failSinceMs = nowMs;
    if (nowMs - this.failSinceMs > this.graceMs) {
      this.reset();
      return { frac: 0, done: false, broke: true };
    }
    // Inside the grace: the hold stands, but this frame is not evidence of it.
    return { frac: Math.min(1, (nowMs - this.startMs) / this.confirmMs), done: false, broke: false };
  }

  get holding(): boolean { return this.startMs !== null; }
  reset(): void { this.startMs = null; this.failSinceMs = null; }
}
