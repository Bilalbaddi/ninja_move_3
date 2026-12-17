// calibration.ts — Tea Garden of Darjeeling · Level 3 uses the shared Tea Garden calibration gate.
// The camera check is taken standing with both feet together, as at Levels 1
// and 2: it measures the arm length the leaves are set from and the leg
// length the lifted foot is read against.
export {
  createTeaCalibrationEngine as createCalibrationEngine,
  type TeaCalibrationCallbacks as CalibrationCallbacks,
  type TeaCalibrationEngine as CalibrationEngine,
} from '@/lib/tea-garden/tea-calibration';
