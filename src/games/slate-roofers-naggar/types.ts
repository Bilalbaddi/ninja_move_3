/**
 * TypeScript types for The Slate Roofers of Naggar (NG11 — Scapular Push) game engine.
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

/** Personalised baseline captured once the straight-arm plank calibration locks. */
export interface CalibrationData {
  chestNeutral: Vec2;
  depthY: number;
  riseY: number;
  bandThickness: number;
  baselineElbowAngle: number;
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
  cleanPushesCompleted: number;       // out of 15
  pushesElbowBentOrTooShallow: number;
  slateChipsCollected: number;        // 0..3
  stormWindowPushesCompleted: number; // 0..6
  longestCleanStreak: number;
  consecutiveMissedChipWindows: number; // longest run this session
  baseScore: number;                  // cleanPushesCompleted * 8, clamped [0,120]
  bonusScore: number;                 // slateChipsCollected*5 + stormWindowPushesCompleted*10
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  pushesText: string;
  streakText: string;
  chipsText: string;
  stormActive: boolean;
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
