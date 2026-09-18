/**
 * TypeScript types for The Zanskar Ice Crossing (NG29 — Bridge March) game engine.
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

/** Personalised baseline captured once the supine-bridge calibration locks. */
export interface CalibrationData {
  /** Bridge-height line (normalised y) the hips must stay at or above — read
   *  from a side-on camera angle as the midpoint of the shoulder-ankle line,
   *  then raised to the calibrated hip height itself (see build spec §4.1). */
  targetHipY: number;
  /** Allowed slack around targetHipY before a hold counts as "hips raised". */
  lineTol: number;
  /** Resting knee y (feet planted, bridge held) at calibration time — the
   *  baseline each march's knee-lift is measured up from. */
  leftKneeBaseY: number;
  rightKneeBaseY: number;
  /** Vertical distance (normalised) a knee must rise above its baseline to
   *  count as "lifted toward the mark". */
  kneeLiftThreshold: number;
  shoulderMidX: number;
  shoulderW: number;
  torsoLen: number;
  timestamp: number;
}

/** Landmark role bundle used every frame — the full 4.1 calibration set. */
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
  cleanMarchesCompleted: number;          // out of 20
  hipSagFaults: number;                   // marches where hips dropped below the bridge line
  iceCrystalsCollected: number;           // 0..4
  frozenCrossingMarchesCompleted: number; // 0..8
  longestCleanStreak: number;
  consecutiveMissedCrystalWindows: number; // longest run this session
  baseScore: number;                      // cleanMarchesCompleted * 6, clamped [0,120]
  bonusScore: number;                     // iceCrystalsCollected*5 + frozenCrossingMarchesCompleted*8
  /** First 10 vs last 10 base-march outcomes — extra detail for the report's phases read. */
  earlyMarches: number;                   // out of 10, marches 1-10
  lateMarches: number;                    // out of 10, marches 11-20
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  marchesText: string;
  streakText: string;
  crystalsText: string;
  frozenCrossingActive: boolean;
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
