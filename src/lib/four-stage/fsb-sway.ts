/**
 * fsb-sway.ts — the sway excursion counter (Build Spec A3, Constitution p.8).
 * Pure.
 *
 *   "Sway excursion: the hip midpoint leaves a circle of radius 2.5% of
 *    standing height, centred where it was in the first second of the hold,
 *    for 0.2 s or more. Counted per 10 s of holding."
 *
 * Each hold gets its own counter: the centre is the mean hip mid-point over
 * the hold's first second. An excursion is one stretch outside the circle that
 * lasts 0.2 s; it is counted once, however long it lasts, and the next one can
 * only begin after the hip has come back well inside (85% of the radius), so
 * a hip resting on the edge of the circle does not count again and again.
 */

/** Radius of the buffer circle, as a share of standing height. */
export const SWAY_RADIUS_SHARE = 0.025;
/** The circle is centred on the hip's mean position over this first stretch of the hold. */
export const SWAY_CENTRE_MS = 1000;
/** How long the hip must stay outside for an excursion to count. */
export const SWAY_EXCURSION_MS = 200;
/** Back inside this share of the radius before a new excursion can begin. */
export const SWAY_REARM_SHARE = 0.85;

export interface SwayReading {
  /** True once the centre is set (after the first second). */
  centred: boolean;
  /** Signed sideways offset from the centre, as a share of the radius (screen-agnostic, raw x). */
  dx: number;
  /** Distance from the centre as a share of the radius. */
  r: number;
  /** True on the frame an excursion is counted. */
  counted: boolean;
}

export class SwayCounter {
  private sumX = 0;
  private sumY = 0;
  private n = 0;
  private cx = 0;
  private cy = 0;
  private centred = false;
  private outsideSince: number | null = null;
  private countedThis = false;
  private excursions = 0;

  /** @param radius The circle's radius, frame-height units (2.5% of the player's standing height). */
  constructor(private readonly radius: number) {}

  /**
   * One frame of the hold.
   *
   * @param tMs Milliseconds since the hold began (hold time, not wall time).
   * @param x Hip mid-point, frame-height units.
   * @param y Hip mid-point, frame-height units.
   */
  update(tMs: number, x: number, y: number): SwayReading {
    if (!this.centred) {
      this.sumX += x;
      this.sumY += y;
      this.n++;
      if (tMs >= SWAY_CENTRE_MS && this.n > 0) {
        this.cx = this.sumX / this.n;
        this.cy = this.sumY / this.n;
        this.centred = true;
      }
      const cx = this.sumX / this.n;
      const cy = this.sumY / this.n;
      return { centred: false, dx: (x - cx) / this.radius, r: Math.hypot(x - cx, y - cy) / this.radius, counted: false };
    }
    const dx = (x - this.cx) / this.radius;
    const r = Math.hypot(x - this.cx, y - this.cy) / this.radius;
    let counted = false;
    if (r > 1) {
      this.outsideSince ??= tMs;
      if (!this.countedThis && tMs - this.outsideSince >= SWAY_EXCURSION_MS) {
        this.excursions++;
        this.countedThis = true;
        counted = true;
      }
    } else if (r <= SWAY_REARM_SHARE) {
      this.outsideSince = null;
      this.countedThis = false;
    } else if (!this.countedThis) {
      // Between the re-arm ring and the edge: an excursion that never lasted
      // 0.2 s outside is over.
      this.outsideSince = null;
    }
    return { centred: true, dx, r, counted };
  }

  get count(): number {
    return this.excursions;
  }
}

/**
 * Excursions per 10 s of holding, to one decimal (Build Spec A3), or null
 * when nothing was held long enough to set a centre.
 */
export function swayPer10s(excursions: number, heldSec: number): number | null {
  if (!(heldSec >= SWAY_CENTRE_MS / 1000)) return null;
  return Math.round((excursions / heldSec) * 10 * 10) / 10;
}
