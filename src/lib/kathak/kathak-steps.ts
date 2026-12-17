/**
 * kathak-steps.ts — counts steps on the spot without trusting the left and
 * right labels, which MediaPipe can swap when the back faces the camera.
 *
 * Each frame the ankle higher on screen is the moving foot. A step is one lift
 * (more than LIFT_ON_LL above the other ankle for at least STEP_MIN_LIFT_MS)
 * followed by a landing (back within LIFT_OFF_LL). Pure.
 */
import { IDX, LIFT_OFF_LL, LIFT_ON_LL, ankleGapLL, higherAnkle, type Lm } from './kathak-geometry';

/** A lift must last at least this long to be a step. */
export const STEP_MIN_LIFT_MS = 80; // shorter is a tracking flicker, not a foot leaving the floor

export class StepCounter {
  steps = 0;
  /** True while a foot is off the floor (with hysteresis). */
  lifted = false;
  /** The landmark index of the ankle that is lifted, while lifted. */
  liftedAnkle: number = IDX.L_ANKLE;
  /** When the lift of the last completed step began. */
  lastLiftAt = 0;
  private liftedSince = 0;

  constructor(private readonly LL: number) {}

  /** Step one frame. Returns true when a step was completed on this frame. */
  step(t: number, lm: readonly Lm[]): boolean {
    const gap = ankleGapLL(lm, this.LL);
    if (!this.lifted) {
      if (gap > LIFT_ON_LL) {
        this.lifted = true;
        this.liftedSince = t;
        this.liftedAnkle = higherAnkle(lm);
      }
      return false;
    }
    this.liftedAnkle = higherAnkle(lm);
    if (gap > LIFT_OFF_LL) return false;
    this.lifted = false;
    if (t - this.liftedSince >= STEP_MIN_LIFT_MS) {
      this.steps += 1;
      this.lastLiftAt = this.liftedSince;
      return true;
    }
    return false;
  }
}
