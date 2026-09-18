/**
 * TypeScript types for The Ras Lila of Manipur (NG19 — Chin Glide) game engine.
 */

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface CheckItem {
  label: string;
  pass: boolean;
}

/**
 * Personalised baseline captured once the seated/standing neutral pose locks.
 * MediaPipe Pose has no dedicated "chin" landmark — NOSE is the tracked point
 * for the anteroposterior glide, since its z (depth from the camera, smaller
 * = closer) moves with the same forward/back displacement as the chin. Ears
 * give tilt (y asymmetry) and turn (x-separation shrink); shoulders give the
 * fixed centre-line reference.
 */
export interface Baseline {
  noseZNeutral: number;
  noseXOffsetNeutral: number;  // nose.x - shoulderMidX at neutral
  earLevelBaseline: number;    // leftEar.y - rightEar.y at neutral
  earSepXBaseline: number;     // |leftEar.x - rightEar.x| at neutral
  shoulderMidXBaseline: number;
  shoulderW: number;
  depthReach: number;          // scaled z-displacement threshold for a scored glide
  timestamp: number;
}

/** Landmark role bundle used every frame. */
export interface LandmarkRoles {
  nose: NormalizedLandmark;
  leftEar: NormalizedLandmark;
  rightEar: NormalizedLandmark;
  leftShoulder: NormalizedLandmark;
  rightShoulder: NormalizedLandmark;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  cleanGlidesCompleted: number;         // out of 20
  glidesMissedOrOffCentre: number;
  tiltOrTurnFaults: number;
  fireflyLampsCollected: number;        // 0..4
  finaleGlidesCompleted: number;        // 0..10
  longestCleanStreak: number;
  consecutiveMissedLampWindows: number; // longest run this session
  baseScore: number;                    // cleanGlidesCompleted * 6, clamped [0,120]
  bonusScore: number;                   // fireflyLampsCollected*5 + finaleGlidesCompleted*9
  /** First 10 vs last 10 base-layer outcomes — extra detail for the report's phases read. */
  earlyGlides: number;                  // out of 10, glides 1-10
  lateGlides: number;                   // out of 10, glides 11-20
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  glidesText: string;
  streakText: string;
  lampsText: string;
  finaleActive: boolean;
  /** Numbers for the shared ActivityHud. Additive — the text fields above are unchanged. */
  remainingMs: number;
  countValue: number;
  countTotal: number;
  streakLit: number;
  streakSize: number;
  bonusCount: number;
}

/** Calibration UI state surfaced to the React overlay. */
export interface CalibrationUIState {
  message: string;
  checklist: CheckItem[];
  progress: number;
  timerText: string;
  showTimeout: boolean;
}

/** Frame callback type used by the detection loop. */
export type FrameCallback = (
  lm: NormalizedLandmark[] | null,
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
) => void;
