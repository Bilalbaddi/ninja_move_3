/**
 * TypeScript types for The Kadai Stir of Chandni Chowk (Ten Games, Ten
 * Worlds — Game 31) engine.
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

/** Personalised baseline captured once the standing-or-seated calibration locks. */
export interface Baseline {
  shoulderW: number;
  armLength: number;
  targetRadius: number;
  targetOffsetX: number;
  targetOffsetY: number;
  timestamp: number;
}

/** Landmark role bundle used every frame. */
export interface LandmarkRoles {
  leftShoulder: NormalizedLandmark;
  rightShoulder: NormalizedLandmark;
  leftElbow: NormalizedLandmark;
  rightElbow: NormalizedLandmark;
  leftWrist: NormalizedLandmark;
  rightWrist: NormalizedLandmark;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  cleanStirsCompleted: number;          // out of 20, both arms combined
  stirsIncompleteOrPartialCurl: number;
  sugarSwirlsCollected: number;         // 0..4
  jalebiRushStirsCompleted: number;     // 0..8
  longestCleanStreak: number;
  consecutiveMissedSwirlWindows: number; // longest run this session
  baseScore: number;                    // cleanStirsCompleted * 6, clamped [0,120]
  bonusScore: number;                   // sugarSwirlsCollected*5 + jalebiRushStirsCompleted*8
  /** First 10 vs last 10 base-layer outcomes — extra detail for the report's phases read. */
  earlyStirs: number;                   // out of 10, stirs 1-10
  lateStirs: number;                    // out of 10, stirs 11-20
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  stirsText: string;
  streakText: string;
  swirlsText: string;
  armText: string;
  rushActive: boolean;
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
