// calibration.ts — Shikara on Dal Lake · Level 2 uses the shared Shikara calibration gate.
// The camera check is taken seated with both feet flat: each ankle's resting
// height there is the floor line the lifted feet are read against.
export {
  createShikaraCalibrationEngine as createCalibrationEngine,
  type ShikaraCalibrationCallbacks as CalibrationCallbacks,
  type ShikaraCalibrationEngine as CalibrationEngine,
} from '@/lib/shikara/shikara-calibration';
