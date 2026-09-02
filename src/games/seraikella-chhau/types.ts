/**
 * TypeScript types for The Seraikella Chhau (NG33 — Neck Nod) game engine.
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
 * downward flexion nod — its vertical position relative to the shoulder line
 * moves with cervical flexion, the same substitution used by The Ras Lila of
 * Manipur's chin-glide mechanic and The Hornbill Watch's upward-tilt
 * mechanic, just measuring a downward nod here instead. LEFT_EAR/RIGHT_EAR
 * give side-tilt (height asymmetry); LEFT_SHOULDER/RIGHT_SHOULDER give the
 * fixed centre-line and scale reference.
 */
export interface Baseline {
  noseGapNeutral: number;       // shoulderMidY - nose.y at neutral (nose above shoulders)
  earLevelBaseline: number;     // leftEar.y - rightEar.y at neutral
  shoulderMidXBaseline: number;
  shoulderW: number;
  downReach: number;            // shoulderW-scaled gap decrease required for a scored downward nod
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
  cleanNodsCompleted: number;         // out of 20
  nodsIncompleteOrSideTilt: number;
  maskNodsCollected: number;          // 0..4
  maskRevealNodsCompleted: number;    // 0..8
  longestCleanStreak: number;
  consecutiveMissedMaskNodWindows: number; // longest run this session
  baseScore: number;                  // cleanNodsCompleted * 6, clamped [0,120]
  bonusScore: number;                 // maskNodsCollected*5 + maskRevealNodsCompleted*8
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  nodsText: string;
  streakText: string;
  maskNodsText: string;
  maskRevealActive: boolean;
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
