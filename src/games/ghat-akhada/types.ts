/**
 * TypeScript types for The Ghat Akhada (NG1 — Diamond Push) game engine.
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

/** Personalised baseline captured once the diamond-hand plank calibration locks. */
export interface CalibrationData {
  chestNeutral: Vec2;
  depthY: number;
  decoyY: number;
  riseY: number;
  markRadius: number;
  timestamp: number;
}

/** Landmark role bundle used every frame — same 8 joints as calibration. */
export interface LandmarkRoles {
  leftShoulder: NormalizedLandmark;
  rightShoulder: NormalizedLandmark;
  leftElbow: NormalizedLandmark;
  rightElbow: NormalizedLandmark;
  leftWrist: NormalizedLandmark;
  rightWrist: NormalizedLandmark;
  leftHip: NormalizedLandmark;
  rightHip: NormalizedLandmark;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  realPrintsHit: number;             // out of 20
  realPrintsMissed: number;
  decoysCorrectlyIgnored: number;
  decoysIncorrectlyPressed: number;
  mittiTokensCollected: number;      // 0..4 practically reachable, see build prompt §4.3
  wasOnActiveStreakAt20s: boolean;   // gates the Guru's Challenge
  guruChallengeAttempted: boolean;   // true only if wasOnActiveStreakAt20s
  guruChallengeAllSixClean: boolean; // all-or-nothing claim
  longestCleanStreak: number;
  consecutiveMissedMittiWindows: number; // longest run this session
  baseScore: number;                 // realPrintsHit * 6, clamped [0,120]
  bonusScore: number;                // mittiTokensCollected*5 + (guruChallengeAllSixClean ? 6*12 : 0)
  /** First 10 vs last 10 real-print outcomes — extra detail for the report's phases read. */
  earlyHits: number;                 // out of 10, reps 1-10
  lateHits: number;                  // out of 10, reps 11-20
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  repsText: string;
  streakText: string;
  mittiText: string;
  guruActive: boolean;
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
