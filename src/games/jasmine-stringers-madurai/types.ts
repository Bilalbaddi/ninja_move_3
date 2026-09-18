/**
 * TypeScript types for The Jasmine Stringers of Madurai (NG38 — Finger Bloom) game engine.
 *
 * This game tracks HANDS (MediaPipe HandLandmarker, 21 landmarks/hand), NOT
 * body pose — see the build prompt §0 ground rule 1. Do not reuse the
 * PoseLandmarker-shaped NormalizedLandmark/FrameCallback types from any other
 * game in this repo; hand landmarks carry no `visibility` field and the
 * detection result is an array of hands, not a single skeleton.
 */

/** One of the 21 MediaPipe hand landmarks — wrist + 4 joints per finger. */
export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface CheckItem {
  label: string;
  pass: boolean;
}

/** Captured once calibration locks in — used only to seed the activity engine. */
export interface CalibrationData {
  handsDetected: 1 | 2;
  timestamp: number;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  freshCatchesCompleted: number; // out of 20
  freshCatchesMissed: number;
  wiltedBudsCorrectlyIgnored: number;
  wiltedBudsIncorrectlyCaught: number;
  jasmineBudsCollected: number; // 0..4 practically reachable, see build prompt §4.4
  rushCatchesCompleted: number; // 0..11
  handsDetected: 1 | 2 | 0; // for a quick UI/report note on tracking quality
  longestCleanStreak: number;
  consecutiveMissedBudWindows: number; // longest run this session
  baseScore: number; // freshCatchesCompleted * 6, clamped [0,120]
  bonusScore: number; // jasmineBudsCollected*5 + rushCatchesCompleted*8
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  catchesText: string;
  streakText: string;
  malaiText: string;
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

/**
 * Frame callback type used by the detection loop. `hands` is null when no
 * hand is visible at all this frame, otherwise an array of 1 or 2 detected
 * hands, each 21 landmarks (index 0 = WRIST … index 20 = PINKY_TIP).
 */
export type HandFrameCallback = (
  hands: HandLandmark[][] | null,
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
) => void;
