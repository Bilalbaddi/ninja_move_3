/**
 * signal-noise.ts — how jittery is the pose signal RIGHT NOW?
 *
 * A rep is credited only after the signal has sat past the target for a short,
 * sustained time, so a single noisy sample cannot credit one. That short time is
 * right for a clean or lightly noisy stream; on a very jittery one (poor light, a
 * low-confidence model) the noise itself can stay past the target for a few
 * consecutive frames and credit a rep nobody performed. The remedy is to ask for a
 * longer hold ONLY while the stream is visibly that noisy — so ordinary streams,
 * and every genuine rep on them, are judged exactly as before.
 *
 * The estimate is the robust spread of the signal's SECOND differences: a steady
 * ramp (a real kick rising or lowering) has none, white jitter has a lot, and the
 * median absolute deviation ignores the odd real change of direction. Pure: no DOM,
 * no clock of its own.
 */

interface Sample { t: number; v: number; }

export class SignalNoise {
  private samples: Sample[] = [];
  // sigma() is read several times a frame, and the jitter level of a stream moves far
  // slower than a frame, so it is recomputed only every `recomputeEvery` samples.
  private cached = 0;
  private sinceCompute = Infinity;

  constructor(
    private readonly windowMs = 600,
    private readonly minSamples = 8,
    private readonly recomputeEvery = 3,
  ) {}

  reset(): void { this.samples = []; this.cached = 0; this.sinceCompute = Infinity; }

  push(value: number, nowMs: number): void {
    this.sinceCompute++;
    this.samples.push({ t: nowMs, v: value });
    while (this.samples.length > 0 && nowMs - this.samples[0].t > this.windowMs) this.samples.shift();
  }

  /** The jitter's standard deviation in the signal's own units, or 0 until there
   *  are enough samples to say. */
  sigma(): number {
    if (this.sinceCompute < this.recomputeEvery) return this.cached;
    const n = this.samples.length;
    if (n < this.minSamples) return 0;
    this.sinceCompute = 0;
    const d2: number[] = [];
    for (let i = 2; i < n; i++) {
      // Sample times are near-uniform; a second difference of white noise has
      // variance 6 sigma^2.
      d2.push(Math.abs(this.samples[i].v - 2 * this.samples[i - 1].v + this.samples[i - 2].v));
    }
    d2.sort((a, b) => a - b);
    const mad = d2[Math.floor(d2.length / 2)];
    // median |x| of a normal = 0.6745 sd; sd of a second difference = sigma * sqrt(6).
    return (this.cached = mad / 0.6745 / Math.sqrt(6));
  }
}

/** The sustained-crossing time to require: the normal one, or the longer one while
 *  the stream is noisier than `noisyAbove`. */
export function adaptiveConfirmMs(
  baseMs: number, noisyMs: number, sigma: number, noisyAbove: number,
): number {
  return sigma >= noisyAbove ? Math.max(baseMs, noisyMs) : baseMs;
}
