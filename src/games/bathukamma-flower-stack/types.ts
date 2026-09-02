/**
 * TypeScript types for The Bathukamma Flower Stack (Volume 3, Game 4 —
 * Standing Heel Lift) game engine.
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

/** Personalised baseline captured once standing calibration locks. */
export interface CalibrationData {
  /** avg heel position at rest — used only to anchor the on-screen height
   *  bar; detection itself runs on heelToeRestGap below, which is scale- and
   *  position-invariant. */
  heelRestPos: Vec2;
  /** avg(footIndex.y - heel.y) at rest — the floor-line reference. A rise
   *  grows this gap as the heel lifts while the toes stay planted. */
  heelToeRestGap: number;
  /** avg dist(ankle, footIndex) — foot-length scale for the lift threshold. */
  footLen: number;
  /** avg hip-knee-ankle angle at rest — baseline for the knee-bend-
   *  consistency gate (build prompt §4.2's "knees stay slightly bent"). */
  kneeRestAngle: number;
  /** How far the heel-toe gap must grow from rest to count as a full rise. */
  liftThreshold: number;
  /** How close back to heelToeRestGap counts as a controlled, settled lower. */
  returnThreshold: number;
  /** Max allowed knee-angle drift from kneeRestAngle during a rep before it
   *  reads as the knees straightening to assist the rise. */
  kneeAngleTolerance: number;
  timestamp: number;
}

/** Landmark role bundle used every frame — both sides' hip/knee/ankle/heel/toe. */
export interface LandmarkRoles {
  leftHip: NormalizedLandmark;
  rightHip: NormalizedLandmark;
  leftKnee: NormalizedLandmark;
  rightKnee: NormalizedLandmark;
  leftAnkle: NormalizedLandmark;
  rightAnkle: NormalizedLandmark;
  leftHeel: NormalizedLandmark;
  rightHeel: NormalizedLandmark;
  leftFootIndex: NormalizedLandmark;
  rightFootIndex: NormalizedLandmark;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  cleanRisesCompleted: number;          // out of 24
  risesShallowOrKneeLocked: number;
  flowerTiersCollected: number;         // 0..4
  processionRushRisesCompleted: number; // 0..11
  longestCleanStreak: number;
  consecutiveMissedTierWindows: number; // longest run this session
  baseScore: number;                    // cleanRisesCompleted * 5, clamped [0,120]
  bonusScore: number;                   // flowerTiersCollected*5 + processionRushRisesCompleted*8
  /** First 12 vs last 12 base-layer outcomes — extra detail for the report's phases read. */
  earlyCleanRises: number;              // out of 12, rises 1-12
  lateCleanRises: number;               // out of 12, rises 13-24
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  risesText: string;
  streakText: string;
  tiersText: string;
  processionRushActive: boolean;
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
