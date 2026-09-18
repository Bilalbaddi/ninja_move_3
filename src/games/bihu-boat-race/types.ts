/**
 * TypeScript types for The Bihu Boat Race (NG47 — Superman Pull) game engine.
 */

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export interface CheckItem {
  label: string;
  pass: boolean;
}

/** Captured once calibration locks in — used only to seed the activity engine. */
export interface CalibrationData {
  shoulderWidth: number;
  timestamp: number;
}

/** Arm-cycle phase read from the shoulder-elbow-wrist angle. */
export type StrokePosition = 'reach' | 'pull' | 'transition';

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  cleanStrokesCompleted: number;      // out of 15
  strokesEarlyOrLate: number;
  riverReedsCollected: number;        // 0..3
  finalStretchStrokesCompleted: number; // 0..6
  longestCleanStreak: number;
  consecutiveMissedReedWindows: number; // longest run this session
  baseScore: number;                  // cleanStrokesCompleted * 8, clamped [0,120]
  bonusScore: number;                 // riverReedsCollected*5 + finalStretchStrokesCompleted*10
}

/** HUD state surfaced to the React overlay during the live round. */
export interface HUDState {
  timerText: string;
  reedsText: string;
  streakText: string;
  finalStretchActive: boolean;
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
