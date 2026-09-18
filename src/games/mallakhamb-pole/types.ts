/**
 * TypeScript types for The Mallakhamb Pole (NG30 — Table Hold) game engine.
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

/** Personalised baseline captured once the seated-to-table calibration locks. */
export interface CalibrationData {
  /** Hip-height line (normalised y) a raised, no-sag table hold should meet — the
   *  midpoint of the shoulder-ankle line, read from a side-on camera angle. */
  targetHipY: number;
  /** Allowed slack around targetHipY before a hold counts as "at full height". */
  lineTol: number;
  shoulderMidX: number;
  shoulderW: number;
  torsoLen: number;
  timestamp: number;
}

/** Landmark role bundle used every frame — the full 4.1 calibration set. */
export interface LandmarkRoles {
  leftWrist: NormalizedLandmark;
  rightWrist: NormalizedLandmark;
  leftElbow: NormalizedLandmark;
  rightElbow: NormalizedLandmark;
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
  cleanHoldsCompleted: number;          // out of 15
  sagFaults: number;                    // attempts that consumed a pacing slot but scored nothing
  ropeKnotsCollected: number;           // 0..3
  exhibitionHoldsCompleted: number;     // 0..3
  longestCleanStreak: number;
  consecutiveMissedKnotWindows: number; // longest run this session
  baseScore: number;                    // cleanHoldsCompleted * 8, clamped [0,120]
  bonusScore: number;                   // ropeKnotsCollected*5 + exhibitionHoldsCompleted*15
  /** First 7 vs last 8 base-hold outcomes — extra detail for the report's phases read. */
  earlyHolds: number;                   // out of 7, holds 1-7
  lateHolds: number;                    // out of 8, holds 8-15
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  holdsText: string;
  streakText: string;
  knotsText: string;
  exhibitionActive: boolean;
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
