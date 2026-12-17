// calibration.ts — Push-up Test · Level 2 uses the shared Push-up camera check, on the mat (posture 'floor').
export {
  createPuCalibrationEngine as createCalibrationEngine,
  type PuCalibrationCallbacks as CalibrationCallbacks,
  type PuCalibrationEngine as CalibrationEngine,
} from '@/lib/push-up/pu-calibration';
export { evaluateFloorGate, FLOOR_CHECK_LABELS } from '@/lib/push-up/pu-floor-calibration';

/** Level 2 is played on the mat. */
export const POSTURE = 'floor' as const;
