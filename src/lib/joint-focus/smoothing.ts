/**
 * smoothing.ts — DISPLAY-ONLY position smoothing for the Joint Focus
 * overlay. This must never feed detection (Section 6): it only smooths
 * what's drawn, never what's measured. A critically-damped spring is used
 * rather than a heavier low-pass so it can still track a fast kickback
 * without excessive visual lag.
 */

export interface SpringSmootherOptions {
  /** Higher = snappier (less lag), lower = smoother (more lag). */
  stiffness?: number;
  damping?: number;
}

export class SpringSmoother2D {
  private x = 0; private y = 0;
  private vx = 0; private vy = 0;
  private primed = false;
  private readonly stiffness: number;
  private readonly damping: number;

  constructor(options: SpringSmootherOptions = {}) {
    this.stiffness = options.stiffness ?? 180;
    this.damping = options.damping ?? 22;
  }

  /** Advance the spring toward (targetX, targetY) by dtMs, returning the
   *  smoothed position. The very first call snaps immediately — there is
   *  no meaningful "previous position" to lag from yet. */
  update(targetX: number, targetY: number, dtMs: number): { x: number; y: number } {
    if (!this.primed) {
      this.x = targetX; this.y = targetY;
      this.vx = 0; this.vy = 0;
      this.primed = true;
      return { x: this.x, y: this.y };
    }
    const dt = Math.max(0, Math.min(0.05, dtMs / 1000)); // clamp so a stall/tab-hidden gap can't fling the spring
    const ax = this.stiffness * (targetX - this.x) - this.damping * this.vx;
    const ay = this.stiffness * (targetY - this.y) - this.damping * this.vy;
    this.vx += ax * dt;
    this.vy += ay * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    return { x: this.x, y: this.y };
  }

  /** Forget history — call on calibration/round restart so a new position
   *  doesn't visibly fly in from the old one. */
  reset(): void {
    this.primed = false;
  }
}
