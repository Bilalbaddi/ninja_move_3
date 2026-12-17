// calibration.ts — Kathak Chakkar · Level 2 uses the shared Kathak calibration gate.
export {
  createKathakCalibrationEngine as createCalibrationEngine,
  type KathakCalibrationCallbacks as CalibrationCallbacks,
  type KathakCalibrationEngine as CalibrationEngine,
  type KathakCalibration as CalibrationData,
  type CheckItem,
} from '@/lib/kathak/kathak-calibration';

/** The line under the 3, 2, 1. */
export const COUNTDOWN_LINE_L2 = 'Ankle bells on. Listen for the tabla.';
