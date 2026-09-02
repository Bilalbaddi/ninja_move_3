/**
 * TypeScript types for The Potter's Wheel of Auroville (Ten Games, More Ten
 * Worlds — Game 27; NG42 — Seated Knee Lift) engine.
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
 * Personalised baseline captured once the seated calibration locks. The
 * player's hip position is tracked live every frame afterwards (see
 * activity.ts) — these offsets/lengths describe the resting knee position
 * and required lift distance RELATIVE to the hip, so a small seated shift
 * doesn't throw off detection.
 */
export interface Baseline {
  leftHipKneeOffsetX: number;   // leftKnee.x - leftHip.x at rest
  leftHipKneeOffsetY: number;   // leftKnee.y - leftHip.y at rest (knee sits below hip in-frame)
  rightHipKneeOffsetX: number;
  rightHipKneeOffsetY: number;
  leftThighLength: number;      // dist(leftHip, leftKnee) at rest
  rightThighLength: number;
  leftLiftReachY: number;       // vertical distance the left knee must rise to score
  rightLiftReachY: number;
  timestamp: number;
}

/** Landmark role bundle used every frame. */
export interface LandmarkRoles {
  leftHip: NormalizedLandmark;
  rightHip: NormalizedLandmark;
  leftKnee: NormalizedLandmark;
  rightKnee: NormalizedLandmark;
  leftAnkle: NormalizedLandmark;
  rightAnkle: NormalizedLandmark;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  cleanKicksCompleted: number;          // out of 20, both legs combined
  kicksIncompleteOrFastDrop: number;
  clayCoilsCollected: number;           // 0..4
  firingDeadlineKicksCompleted: number; // 0..8
  longestCleanStreak: number;
  consecutiveMissedCoilWindows: number; // longest run this session
  baseScore: number;                    // cleanKicksCompleted * 6, clamped [0,120]
  bonusScore: number;                   // clayCoilsCollected*5 + firingDeadlineKicksCompleted*8
  /** First 10 vs last 10 base-layer outcomes — extra detail for the report's phases read. */
  earlyKicks: number;                   // out of 10, kicks 1-10
  lateKicks: number;                    // out of 10, kicks 11-20
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  kicksText: string;
  streakText: string;
  coilsText: string;
  legText: string;
  firingActive: boolean;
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
