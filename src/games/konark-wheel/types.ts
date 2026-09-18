/**
 * TypeScript types for The Konark Wheel (NG16 — Hip Switch) game engine.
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

/** Personalised baseline captured once the grounded chauka-stance calibration locks. */
export interface Baseline {
  kneeMidNeutral: Vec2;
  shoulderTiltBaseline: number;
  shoulderW: number;
  legLength: number;
  floorY: number;
  markRadius: number;
  markOffsetX: number;
  timestamp: number;
}

/** Landmark role bundle used every frame. */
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
  cleanSwitchesCompleted: number;        // out of 20
  switchesMissedOrWobbled: number;
  ghungroBellsCollected: number;         // 0..4
  utsavDoubleSwitchesCompleted: number;  // 0..8
  longestCleanStreak: number;
  consecutiveMissedBellWindows: number;  // longest run this session
  baseScore: number;                     // cleanSwitchesCompleted * 6, clamped [0,120]
  bonusScore: number;                    // ghungroBellsCollected*5 + utsavDoubleSwitchesCompleted*8
  /** First 10 vs last 10 base-layer outcomes — extra detail for the report's phases read. */
  earlySwitches: number;                 // out of 10, switches 1-10
  lateSwitches: number;                  // out of 10, switches 11-20
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  switchesText: string;
  streakText: string;
  bellsText: string;
  utsavActive: boolean;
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
