/**
 * pair-identity.ts — which physical limb is which, when the model's LEFT/RIGHT
 * labels can flip for a few frames.
 *
 * Side-on, the two knees overlap in the image and MediaPipe routinely swaps the
 * LEFT and RIGHT labels for a few frames. An engine that reads "the right knee"
 * straight off the label then credits the wrong leg, or sees the called leg drop
 * back to rest in the middle of a kick and loses the rep.
 *
 * This tracks the two limbs by CONTINUITY: each frame it asks whether the labels
 * fit the limbs' last resolved positions or look swapped. An apparent swap is
 * CORRECTED for as long as it lasts up to `minPersistFrames - 1` frames (the shared
 * SideMappingStabilizer does the counting, so this and the overlay use one rule);
 * one that persists longer is a REAL change (the person moved their legs) and the
 * labels are followed again.
 *
 * Only limbs that are visibly apart can be told from one another: while they
 * overlap, a swap changes nothing, so no swap is proposed. Nor is one proposed while
 * the pose stream is so jittery that the limbs' separation is lost in it (a decision
 * made on noise would only add noise). Pure: no DOM, no clock.
 */
import { SideMappingStabilizer, type SideMappingOptions } from './side-mapping';
import { SignalNoise } from '@/lib/game/signal-noise';

export interface Pt { x: number; y: number }

export interface PairResolution {
  /** The physical LEFT limb's position after correction. */
  left: Pt;
  /** The physical RIGHT limb's position after correction. */
  right: Pt;
  /** True while a transient swap is being corrected (labels are NOT following the limbs). */
  swapped: boolean;
}

/** The landmark array as the engine resolved it: the two limbs' entries exchanged while a
 *  transient swap is being corrected. The overlay reads the SAME correction the engine
 *  applied (one source of truth for which knee is which). */
export function withPairSwapped<T>(lm: readonly T[], a: number, b: number, swapped: boolean): readonly T[] {
  if (!swapped) return lm;
  const out = lm.slice();
  out[a] = lm[b];
  out[b] = lm[a];
  return out;
}

/** The same, for every left/right pair the engine reads (e.g. shoulders, hips, knees, ankles). */
export function withPairsSwapped<T>(lm: readonly T[], pairs: readonly (readonly [number, number])[], swapped: boolean): readonly T[] {
  return pairs.reduce<readonly T[]>((view, [a, b]) => withPairSwapped(view, a, b, swapped), lm);
}

export interface PairIdentityOptions extends SideMappingOptions {
  /** Below this separation (in `unit`s) the limbs overlap and no swap is proposed. */
  minSeparation: number;
  /** A swap is proposed only when it fits the previous positions this much better. */
  swapRatio?: number;
  /** ...and only when the limbs are at least this many jitter standard deviations apart. */
  noiseFactor?: number;
}

export class PairIdentity {
  private static readonly WARMUP_FRAMES = 8;
  private readonly stab: SideMappingStabilizer;
  private readonly minSeparation: number;
  private readonly swapRatio: number;
  private readonly noiseFactor: number;
  // One "frame" is one unit of time here; the window is the last 30 frames.
  private readonly noiseX = new SignalNoise(30, 8);
  private readonly noiseY = new SignalNoise(30, 8);
  private frame = 0;
  // The limbs' separation, smoothed: a swap does not change it, and a single jittery
  // frame does not decide whether the limbs are apart.
  private sepEma = 0;
  private prevLeft: Pt | null = null;
  private prevRight: Pt | null = null;

  constructor(opts: PairIdentityOptions) {
    this.stab = new SideMappingStabilizer({ minPersistFrames: opts.minPersistFrames });
    this.minSeparation = opts.minSeparation;
    this.swapRatio = opts.swapRatio ?? 0.6;
    this.noiseFactor = opts.noiseFactor ?? 4;
  }

  reset(): void {
    this.stab.reset();
    this.prevLeft = null;
    this.prevRight = null;
    this.noiseX.reset();
    this.noiseY.reset();
    this.frame = 0;
    this.sepEma = 0;
  }

  /** Feed this frame's LABELLED positions (already in one common unit, e.g. aspect-
   *  corrected). Returns the limbs' corrected positions. */
  resolve(left: Pt, right: Pt): PairResolution {
    const pl = this.prevLeft, pr = this.prevRight;
    // The stream's jitter, read from one limb's raw (labelled) track: a swap is a few
    // outliers, which the median-based estimate ignores.
    this.frame++;
    this.noiseX.push(left.x, this.frame);
    this.noiseY.push(left.y, this.frame);
    const sep = Math.hypot(left.x - right.x, left.y - right.y);
    this.sepEma = this.frame === 1 ? sep : 0.8 * this.sepEma + 0.2 * sep;
    let proposed: 'LEFT' | 'RIGHT' = 'LEFT'; // LEFT = the labels fit; RIGHT = they look swapped
    // (No proposal until the jitter estimate has enough frames to say anything.)
    if (this.frame > PairIdentity.WARMUP_FRAMES && pl && pr && this.sepEma >= this.minSeparation) {
      const keep = Math.hypot(left.x - pl.x, left.y - pl.y) + Math.hypot(right.x - pr.x, right.y - pr.y);
      const swap = Math.hypot(right.x - pl.x, right.y - pl.y) + Math.hypot(left.x - pr.x, left.y - pr.y);
      // The (dearer) jitter test only runs for the rare frame that looks like a swap.
      if (swap < this.swapRatio * keep
        && this.sepEma >= this.noiseFactor * Math.max(this.noiseX.sigma(), this.noiseY.sigma())) proposed = 'RIGHT';
    }
    const stable = this.stab.update(proposed);

    let out: PairResolution;
    if (proposed === 'RIGHT' && stable === 'LEFT') {
      // A flip that has not yet persisted: the labels are lying — correct them.
      out = { left: right, right: left, swapped: true };
    } else {
      // Either the labels fit, or a flip persisted (a real change): follow the labels.
      out = { left, right, swapped: false };
      if (stable === 'RIGHT') this.stab.reset(); // accepted — start counting afresh from the new configuration
    }
    this.prevLeft = out.left;
    this.prevRight = out.right;
    return out;
  }
}
