// calibration.ts — Push-up Test · Level 3 uses the shared Push-up camera check, on the mat (posture 'floor'), on the toes.
export {
  createPuCalibrationEngine as createCalibrationEngine,
  type PuCalibrationCallbacks as CalibrationCallbacks,
  type PuCalibrationEngine as CalibrationEngine,
} from '@/lib/push-up/pu-calibration';
export { evaluateFloorGate, TOES_CHECK_LABELS } from '@/lib/push-up/pu-floor-calibration';

/** Level 3 is played on the mat, in a plank on the toes. */
export const POSTURE = 'floor' as const;
export const SUPPORT = 'toes' as const;
