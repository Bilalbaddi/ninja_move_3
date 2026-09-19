/**
 * quality.ts — automatic step-down when the fun layer is dragging the frame rate.
 *
 * Feed it every frame's real delta. When the smoothed rate stays under
 * `STEP_DOWN_FPS` for `SUSTAIN_MS` it drops one level (3 = full, 0 = minimal);
 * it never steps back up mid-round, so quality cannot flap.
 */
export const STEP_DOWN_FPS = 40;
const SUSTAIN_MS = 1200;
const PARTICLE_SCALE = [0.25, 0.4, 0.7, 1] as const;

export class QualityGovernor {
  private ema = 16.7;
  private slowForMs = 0;
  level = 3;

  update(dtMs: number): number {
    const dt = Math.max(1, Math.min(250, dtMs));
    this.ema += (dt - this.ema) * 0.1;
    if (1000 / this.ema < STEP_DOWN_FPS) {
      this.slowForMs += dt;
      if (this.slowForMs >= SUSTAIN_MS && this.level > 0) {
        this.level--;
        this.slowForMs = 0;
        this.ema = 16.7; // re-measure at the new level
      }
    } else {
      this.slowForMs = 0;
    }
    return this.level;
  }

  /** Particle-count multiplier for the current level. */
  get particleScale(): number { return PARTICLE_SCALE[this.level]; }
  /** Whether ambient extras (crowd bob, drift, ambient field) still run. */
  get ambientOn(): boolean { return this.level >= 2; }
}
