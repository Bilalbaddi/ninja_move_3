/**
 * TypeScript types for The Mango Orchards of Andhra (Ten Games, Ten Worlds
 * Volume 2 — Game 5) engine.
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
  shoulderMidNeutral: Vec2;
  wristRestY: number;
  shoulderW: number;
  armLength: number;
  targetRadius: number;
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
  cleanPicksCompleted: number;         // out of 15
  picksMissedOrRushed: number;
  ripeMangoesCollected: number;        // 0..3
  monsoonRushCatchesCompleted: number; // 0..6
  longestCleanStreak: number;
  consecutiveMissedMangoWindows: number; // longest run this session
  baseScore: number;                   // cleanPicksCompleted * 8, clamped [0,120]
  bonusScore: number;                  // ripeMangoesCollected*5 + monsoonRushCatchesCompleted*10
  /** First ~half vs last ~half of the 15 base picks — extra detail for the report's phases read. */
  earlyPicks: number;                  // out of 8, picks 1-8
  latePicks: number;                   // out of 7, picks 9-15
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  picksText: string;
  streakText: string;
  basketText: string;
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
