/**
 * TypeScript types for The Pugmark Trail (NG25 — Bird Dog Reach) game engine.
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

/** Personalised baseline captured once the hands-and-knees calibration locks. */
export interface Baseline {
  leftWristRest: NormalizedLandmark;
  rightWristRest: NormalizedLandmark;
  leftAnkleRest: NormalizedLandmark;
  rightAnkleRest: NormalizedLandmark;
  hipMidNeutral: Vec2;
  shoulderMidNeutral: Vec2;
  shoulderW: number;
  armLen: number;
  legLength: number;
  markRadius: number;
  timestamp: number;
}

/** Landmark role bundle used every frame. */
export interface LandmarkRoles {
  leftWrist: NormalizedLandmark;
  rightWrist: NormalizedLandmark;
  leftShoulder: NormalizedLandmark;
  rightShoulder: NormalizedLandmark;
  leftHip: NormalizedLandmark;
  rightHip: NormalizedLandmark;
  leftKnee: NormalizedLandmark;
  rightKnee: NormalizedLandmark;
  leftAnkle: NormalizedLandmark;
  rightAnkle: NormalizedLandmark;
}

/** Per-side reach result (see build prompt §4.3 for the per-side cast cap). */
export interface SideResult {
  cleanHolds: number;            // out of ~7-8 attempted on this side
  longestStreak: number;         // longest run of consecutive clean holds
  castEarned: boolean;           // true once this side's single capped cast (4.3) is banked
  wobbleFaults: number;
  hipRotationOrSagFaults: number;
  startleReactionFaults: number;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  leftSide: SideResult;
  rightSide: SideResult;
  bothSidesClean: boolean;       // leftSide.castEarned && rightSide.castEarned
  baseScore: number;             // (leftSide.cleanHolds + rightSide.cleanHolds) * 8, clamped [0,120]
  bonusScore: number;            // (castEarned ? 5 : 0) per side + (bothSidesClean ? 20 : 0)
  consecutiveMissedCollectibleWindows: number; // 0..2, see build prompt §5
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  repText: string;
  streakText: string;
  pugmarkText: string;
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
