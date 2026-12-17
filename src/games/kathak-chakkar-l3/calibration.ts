// calibration.ts — Kathak Chakkar · Level 3 uses the shared Kathak calibration gate.
export {
  createKathakCalibrationEngine as createCalibrationEngine,
  type KathakCalibrationCallbacks as CalibrationCallbacks,
  type KathakCalibrationEngine as CalibrationEngine,
  type KathakCalibration as CalibrationData,
  type CheckItem,
} from '@/lib/kathak/kathak-calibration';

/** The line under the 3, 2, 1. */
export const COUNTDOWN_LINE_L3 = 'The hall is full. Listen for the tabla.';
