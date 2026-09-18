/**
 * TypeScript types for The Kabaddi Raiders of Haryana (NG7 — Reverse Crunch) game engine.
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

/** Personalised baseline captured once the supine, side-on calibration locks. */
export interface CalibrationData {
  shoulderMid: Vec2;
  hipMid: Vec2;
  /** Resting knee midpoint — legs relaxed, flat, before the first tuck. */
  kneeMid: Vec2;
  ankleMid: Vec2;
  /** Shoulder-hip distance — scales the shoulder-grounded tolerance. */
  torsoLen: number;
  /** Hip-knee distance — scales the tuck reach and lower tolerance. */
  thighLen: number;
  /** Resting knee height (normalised y) before any tuck. */
  restKneeY: number;
  /** Resting shoulder height (normalised y) — must stay near this, flat on the floor. */
  restShoulderY: number;
  /** Knee height (normalised y) a clean hip-curl must reach — restKneeY minus a reach fraction of thighLen. */
  targetKneeY: number;
  /** How close back to restKneeY the knee must return during LOWER to count as controlled. */
  lowerToleranceY: number;
  /** Max allowed rise in shoulder height (decrease in y) before a rep is flagged as momentum-assisted. */
  shoulderLiftTol: number;
  markRadius: number;
  timestamp: number;
}

/** Landmark role bundle used every frame — hips, knees, ankles, shoulders (see build prompt §4.1). */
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
  cleanTucksCompleted: number;                // out of 8
  tucksIncompleteOrMomentumAssisted: number;
  raidPointsCollected: number;                 // 0..4
  finalRaidTucksCompleted: number;             // 0..5
  longestCleanStreak: number;
  consecutiveMissedRaidPointWindows: number;   // longest run this session
  baseScore: number;                           // cleanTucksCompleted * 15, clamped [0,120]
  bonusScore: number;                          // raidPointsCollected*5 + finalRaidTucksCompleted*8
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  tucksText: string;
  streakText: string;
  raidPointsText: string;
  finalRaidActive: boolean;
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
