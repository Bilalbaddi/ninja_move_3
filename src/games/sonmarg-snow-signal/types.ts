/**
 * TypeScript types for The Sonmarg Snow Signal (NG4 — Snow Angel) game engine.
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
  shoulderMid: Vec2;
  hipMid: Vec2;
  /** Average wrist height with arms relaxed at the sides — the sweep's "low" end. */
  wristRestY: number;
  /** Wrist height threshold for a full overhead reach — the sweep's "high" end. */
  overheadY: number;
  /** Wrist height threshold for the half-height decoy arc. */
  halfY: number;
  /** Wrists must return below (numerically greater than) this y to count as "back down". */
  lowReturnY: number;
  shoulderW: number;
  armLen: number;
  markRadius: number;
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
  leftHip: NormalizedLandmark;
  rightHip: NormalizedLandmark;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  realSweepsCompleted: number; // out of 15
  realSweepsMissedOrShortened: number;
  decoysCorrectlyUntraced: number;
  decoysIncorrectlyTraced: number;
  frostThreadsCollected: number; // 0..3 practically reachable, see build prompt §4.3
  rushSweepsCompleted: number; // 0..7
  longestCleanStreak: number;
  consecutiveMissedFrostWindows: number; // longest run this session
  baseScore: number; // realSweepsCompleted * 8, clamped [0,120]
  bonusScore: number; // frostThreadsCollected*5 + rushSweepsCompleted*10
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  sweepsText: string;
  streakText: string;
  frostText: string;
  stormActive: boolean;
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
