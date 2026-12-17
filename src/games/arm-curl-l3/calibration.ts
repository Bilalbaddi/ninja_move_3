// calibration.ts — Arm Curl · Level 3 uses the shared Arm Curl camera check
// (and the round runs it again between arms, for the other arm).
export {
  createCurlCalibrationEngine as createCalibrationEngine,
  type CurlCalibrationCallbacks as CalibrationCallbacks,
  type CurlCalibrationEngine as CalibrationEngine,
} from '@/lib/arm-curl/curl-calibration';
