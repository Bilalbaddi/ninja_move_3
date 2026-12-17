// calibration.ts — Stapu Champion · Level 3 uses the shared Stapu calibration
// gate, unchanged (both feet down, hands on hips), with its own line under the
// 3-2-1. The one-leg stance is checked by the engine at the start of each hop.
import {
  createStapuCalibrationEngine,
  type StapuCalibrationCallbacks,
  type StapuCalibrationEngine,
  type StapuCalibrationOptions,
} from '@/lib/stapu/stapu-calibration';

export type { StapuCalibrationCallbacks as CalibrationCallbacks, StapuCalibrationEngine as CalibrationEngine };

export const COUNTDOWN_LINE_L3 = 'Hop in. Hold still.';

export function createCalibrationEngine(
  callbacks: StapuCalibrationCallbacks,
  options: StapuCalibrationOptions = {},
): StapuCalibrationEngine {
  return createStapuCalibrationEngine(callbacks, { countdownLine: COUNTDOWN_LINE_L3, ...options });
}
