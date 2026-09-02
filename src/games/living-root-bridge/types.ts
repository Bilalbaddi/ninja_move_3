/**
 * TypeScript types for The Living Root Bridge (NG3 — Heel Walk) game engine.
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

/** Personalised baseline captured once the standing calibration locks. */
export interface CalibrationData {
  leftHeelRestY: number;
  rightHeelRestY: number;
  leftToeRestY: number;
  rightToeRestY: number;
  leftAnkleRest: Vec2;
  rightAnkleRest: Vec2;
  markOriginX: number;
  shoulderW: number;
  legLength: number;
  floorY: number;
  markRadius: number;
  timestamp: number;
}

/** Landmark role bundle used every frame — both feet, always. */
export interface LandmarkRoles {
  leftHip: NormalizedLandmark;
  rightHip: NormalizedLandmark;
  leftKnee: NormalizedLandmark;
  rightKnee: NormalizedLandmark;
  leftAnkle: NormalizedLandmark;
  rightAnkle: NormalizedLandmark;
  leftHeel: NormalizedLandmark;
  rightHeel: NormalizedLandmark;
  leftFootIndex: NormalizedLandmark;
  rightFootIndex: NormalizedLandmark;
  leftShoulder: NormalizedLandmark;
  rightShoulder: NormalizedLandmark;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  cleanStepsCompleted: number;             // out of 24
  flatFootedStumbles: number;
  wetRootMarksAvoided: number;
  wetRootMarksSteppedOn: number;
  rainPearlsCollected: number;             // 0..4 practically reachable, see build prompt §4.3
  longestCleanStreak: number;
  consecutiveMissedPearlWindows: number;   // longest run this session
  baseScore: number;                       // cleanStepsCompleted * 5, clamped [0,120]
  bonusScore: number;                      // rainPearlsCollected * 5
  /** First 12 vs last 12 clean-step outcomes — extra detail for the report's phases read. */
  earlySteps: number;                      // out of 12, steps 1-12
  lateSteps: number;                       // out of 12, steps 13-24
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  stepsText: string;
  streakText: string;
  pearlsText: string;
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
