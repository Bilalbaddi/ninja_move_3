// calibration.ts — Shikara on Dal Lake · Level 3 uses the shared Shikara calibration gate,
// taken standing tall (posture 'standing'): there is no chair at this level, and the
// gap from the hips down to the knees there is the standing thigh the held sit is
// read against.
export {
  createShikaraCalibrationEngine as createCalibrationEngine,
  type ShikaraCalibrationCallbacks as CalibrationCallbacks,
  type ShikaraCalibrationEngine as CalibrationEngine,
} from '@/lib/shikara/shikara-calibration';

/** The posture Level 3's camera check is taken in. */
export const CALIBRATION_POSTURE = 'standing' as const;
