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
  /** On-screen foot length (toe-to-heel), used to scale the toe-lift / heel-stay
   *  gates so they mean the same thing regardless of how far back the player stands. */
  footLen: number;
  timestamp: number;
}

/** Landmark role bundle used every frame — only the roles the engine actually
 *  reads at runtime: both ankles (support-shift decoy check) and both
 *  heel/foot-index pairs (toe-lift check). Hips, knees and shoulders are not
 *  read by anything downstream, so they are not gated on here — requiring
 *  them cost every frame where those landmarks (but not the feet) dipped
 *  below the visibility floor. */
export interface LandmarkRoles {
  leftAnkle: NormalizedLandmark;
  rightAnkle: NormalizedLandmark;
  leftHeel: NormalizedLandmark;
  rightHeel: NormalizedLandmark;
  leftFootIndex: NormalizedLandmark;
  rightFootIndex: NormalizedLandmark;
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
