/**
 * TypeScript types for The Baisakhi Harvest (Ten Games, Ten Worlds — Game 10) engine.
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
export interface Baseline {
  hipMidNeutral: Vec2;
  standingKneeAngle: number;
  shoulderTiltBaseline: number;
  shoulderW: number;
  legLength: number;
  floorY: number;
  markRadius: number;
  markOffsetX: number;
  squatDropY: number;
  timestamp: number;
}

/** Landmark role bundle used every frame. */
export interface LandmarkRoles {
  leftShoulder: NormalizedLandmark;
  rightShoulder: NormalizedLandmark;
  leftHip: NormalizedLandmark;
  rightHip: NormalizedLandmark;
  leftKnee: NormalizedLandmark;
  rightKnee: NormalizedLandmark;
  leftAnkle: NormalizedLandmark;
  rightAnkle: NormalizedLandmark;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  fullDepthRepsCompleted: number;    // out of 20
  repsMissedOrShallow: number;
  decoysCorrectlyIgnored: number;
  decoysIncorrectlySlidTo: number;
  wheatSheavesCollected: number;     // 0..4
  rushDoubleRepsCompleted: number;   // 0..8
  longestCleanStreak: number;
  consecutiveMissedSheafWindows: number; // longest run this session
  baseScore: number;                 // fullDepthRepsCompleted * 6, clamped [0,120]
  bonusScore: number;                // wheatSheavesCollected*5 + rushDoubleRepsCompleted*8
  /** First 10 vs last 10 base-layer outcomes — extra detail for the report's phases read. */
  earlyReps: number;                 // out of 10, side-slides 1-10
  lateReps: number;                  // out of 10, side-slides 11-20
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  repsText: string;
  streakText: string;
  sheavesText: string;
  rushActive: boolean;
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
