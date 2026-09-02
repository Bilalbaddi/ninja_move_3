/**
 * TypeScript types for The Hornbill Watch (NG49 — Look Up) game engine.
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
 * MediaPipe Pose has no dedicated "chin" landmark, so NOSE stands in for the
 * upward tilt — its vertical position relative to the shoulder line moves
 * with cervical extension, the same substitution used by The Ras Lila of
 * Manipur's chin-glide mechanic. LEFT_EAR/RIGHT_EAR give side-lean (height
 * asymmetry); LEFT_SHOULDER/RIGHT_SHOULDER give the fixed centre-line and
 * scale reference.
 */
export interface Baseline {
  noseGapNeutral: number;       // shoulderMidY - nose.y at neutral (nose above shoulders)
  earLevelBaseline: number;     // leftEar.y - rightEar.y at neutral
  shoulderMidXBaseline: number;
  shoulderW: number;
  upReach: number;              // shoulderW-scaled gap increase required for a scored upward tilt
  returnTolerance: number;      // shoulderW-scaled tolerance for "returned cleanly to centre"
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
  cleanTiltsCompleted: number;        // out of 20
  tiltsIncompleteOrSideLean: number;
  featherSightingsCollected: number;  // 0..4
  flockPassTiltsCompleted: number;    // 0..8
  longestCleanStreak: number;
  consecutiveMissedSightingWindows: number; // longest run this session
  baseScore: number;                  // cleanTiltsCompleted * 6, clamped [0,120]
  bonusScore: number;                 // featherSightingsCollected*5 + flockPassTiltsCompleted*8
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  tiltsText: string;
  streakText: string;
  feathersText: string;
  flockPassActive: boolean;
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
