/**
 * mango-squat.ts — one squat to the basket and back up. Pure.
 *
 * Depth is how far the hips have dropped from standing toward the knees:
 * 0 standing, 1 hips level with the knees (both read from the standing pose
 * measured just before the jump). From the front, hips sinking toward knee
 * height is a large, clean up-and-down movement.
 *
 *   down       depth past BASKET_DEPTH: the mango goes into the basket.
 *   up         back above STOOD_DEPTH for STOOD_MS: standing tall again.
 *   shallow    a dip past SHALLOW_DEPTH that comes back up without reaching
 *              the basket earns a "a little lower" cue, and the squat may be
 *              tried again until the time runs out.
 *   thighs     while rising, a wrist resting on a thigh (within THIGH_NEAR_LL
 *              of the hip-to-knee line) for THIGH_MS: pushed on the thighs.
 *   evenness   at the deepest point, how far the hip mid-point sits to one
 *              side of where it stood, as a share of hip width.
 */
import { IDX, LEG_IDX, WRIST_MIN_VIS, hipMidX, hipMidY, round1, vis, type Lm, type Side } from './mango-geometry';

/** Hips this far to knee level: the basket is reached. */
export const BASKET_DEPTH = 0.6; // "hips about level with the knees", read leniently from the front
/** A dip this deep counts as a try. */
export const SHALLOW_DEPTH = 0.3;
/** Back above this: standing again. */
export const STOOD_DEPTH = 0.22;
/** Standing again for this long ends the squat, ms. */
export const STOOD_MS = 300;
/** A wrist this close to the hip-to-knee line rests on the thigh, LL. */
export const THIGH_NEAR_LL = 0.1;
/** ... for this long while rising, ms. */
export const THIGH_MS = 350;
/** Hip shift under this share of hip width reads as centred. */
export const CENTRED_SHIFT = 0.1;

export interface SquatBaseline {
  /** Standing hip mid-point y and x (raw). */
  hipY: number;
  hipX: number;
  /** Standing knee mid-point y. */
  kneeY: number;
  LL: number;
  HW: number;
  aspect: number;
  leftDir: 1 | -1;
}

export type SquatEvent =
  | { kind: 'basket'; at: number }
  | { kind: 'shallow'; at: number }
  | { kind: 'thighPush'; at: number }
  | { kind: 'stood'; at: number };

export interface SquatResult {
  reached: boolean;
  /** Deepest point, 0..1+ (1 = hips at knee level). */
  maxDepth: number;
  /** Hip shift at the deepest point, share of hip width, positive toward the player's left. */
  shiftHW: number;
  thighPush: boolean;
  /** From the cue to standing again, seconds, one decimal; null if never stood up. */
  durationSec: number | null;
}

/** Distance from a point to a segment, in frame-height units. */
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const len2 = vx * vx + vy * vy;
  const u = len2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / len2)) : 0;
  const dx = px - (ax + u * vx);
  const dy = py - (ay + u * vy);
  return Math.sqrt(dx * dx + dy * dy);
}

export class SquatTracker {
  depth = 0;
  maxDepth = 0;
  reached = false;
  thighPush = false;
  stood = false;
  shiftHW = 0;
  stoodAt: number | null = null;

  private dipped = false;
  private stoodSince: number | null = null;
  private thighSince: number | null = null;

  constructor(readonly cueAt: number, private readonly base: SquatBaseline) {}

  /** Depth of one frame. */
  depthOf(lm: readonly Lm[]): number {
    const span = this.base.kneeY - this.base.hipY;
    if (span <= 1e-6) return 0;
    return (hipMidY(lm) - this.base.hipY) / span;
  }

  /** True when a wrist rests on either thigh. */
  wristOnThigh(lm: readonly Lm[]): boolean {
    const a = this.base.aspect;
    const near = THIGH_NEAR_LL * this.base.LL;
    for (const w of [IDX.L_WRIST, IDX.R_WRIST]) {
      const wr = lm[w];
      if (vis(wr) < WRIST_MIN_VIS) continue;
      for (const s of ['left', 'right'] as Side[]) {
        const hip = lm[LEG_IDX[s].hip];
        const knee = lm[LEG_IDX[s].knee];
        if (segDist(wr.x * a, wr.y, hip.x * a, hip.y, knee.x * a, knee.y) <= near) return true;
      }
    }
    return false;
  }

  step(t: number, lm: readonly Lm[]): SquatEvent[] {
    if (this.stood) return [];
    const out: SquatEvent[] = [];
    const d = this.depthOf(lm);
    this.depth = d;
    if (d > this.maxDepth) {
      this.maxDepth = d;
      this.shiftHW = this.base.HW > 0
        ? ((hipMidX(lm) - this.base.hipX) * this.base.aspect * this.base.leftDir) / this.base.HW
        : 0;
    }
    if (d >= SHALLOW_DEPTH) this.dipped = true;
    if (!this.reached && d >= BASKET_DEPTH) {
      this.reached = true;
      out.push({ kind: 'basket', at: t });
    }

    // Rising: past the deepest point by a little, and on the way up.
    const rising = this.dipped && d < this.maxDepth - 0.08 && d > STOOD_DEPTH;
    if (!this.thighPush && rising && this.wristOnThigh(lm)) {
      this.thighSince ??= t;
      if (t - this.thighSince >= THIGH_MS) {
        this.thighPush = true;
        out.push({ kind: 'thighPush', at: t });
      }
    } else if (!rising || !this.wristOnThigh(lm)) {
      this.thighSince = null;
    }

    if (this.dipped && d <= STOOD_DEPTH) {
      this.stoodSince ??= t;
      if (t - this.stoodSince >= STOOD_MS) {
        if (this.reached) {
          this.stood = true;
          this.stoodAt = this.stoodSince;
          out.push({ kind: 'stood', at: this.stoodSince });
        } else {
          // A shallow dip, back up: try again.
          this.dipped = false;
          this.stoodSince = null;
          this.thighSince = null;
          out.push({ kind: 'shallow', at: t });
        }
      }
    } else {
      this.stoodSince = null;
    }
    return out;
  }

  result(): SquatResult {
    return {
      reached: this.reached,
      maxDepth: this.maxDepth,
      shiftHW: this.shiftHW,
      thighPush: this.thighPush,
      durationSec: this.stoodAt === null ? null : round1((this.stoodAt - this.cueAt) / 1000),
    };
  }
}
