// calibration.ts — Stapu Champion · Level 2 uses the shared Stapu calibration
// gate, unchanged, with its own line under the 3-2-1.
import {
  createStapuCalibrationEngine,
  type StapuCalibrationCallbacks,
  type StapuCalibrationEngine,
  type StapuCalibrationOptions,
} from '@/lib/stapu/stapu-calibration';

export type { StapuCalibrationCallbacks as CalibrationCallbacks, StapuCalibrationEngine as CalibrationEngine };

export const COUNTDOWN_LINE_L2 = 'Reach a little further each time.';

export function createCalibrationEngine(
  callbacks: StapuCalibrationCallbacks,
  options: StapuCalibrationOptions = {},
): StapuCalibrationEngine {
  return createStapuCalibrationEngine(callbacks, { countdownLine: COUNTDOWN_LINE_L2, ...options });
}
