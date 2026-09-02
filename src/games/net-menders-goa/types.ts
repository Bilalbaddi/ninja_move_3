/**
 * TypeScript types for The Net Menders of Goa (Volume 3, Game 3 — Side-Lying
 * Forearm-Propped Hip Lift) game engine.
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

/** Which side of the body the player told us they're lying on — a self-report
 *  collected before calibration (see build prompt §4.6), used only for the
 *  RawGameData/report label. The hip actually tracked as the "top hip" is
 *  determined independently, from real landmark position — see CalibrationData. */
export type BodySide = 'left' | 'right';

/** Personalised baseline captured once side-lying, forearm-propped calibration locks. */
export interface CalibrationData {
  /** Which landmark set ('LEFT' or 'RIGHT') reads higher in the frame at
   *  calibration time — locked for the whole session (build prompt §4.1).
   *  This is independent of the player's self-reported BodySide. */
  topIsLeftLandmark: boolean;
  /** The top hip's rest (floor-line) position at calibration lock-in. */
  topHipRest: Vec2;
  /** dist(topShoulder, topHip) at rest — the top side's torso length. Used as
   *  the stable body-length reference for the thresholds below (build prompt
   *  §4.1's "shoulder-elbow-knee support line" note): chosen over hip-to-knee
   *  because the torso stays rigid through a hip lift while the knee can
   *  flex, and over shoulder-to-ankle because only the top shoulder and top
   *  hip are guaranteed close to the camera in a forearm-propped pose. */
  topTorsoLen: number;
  /** How far the top hip's y must decrease (rise) from rest to count as reaching the target band. */
  liftThreshold: number;
  /** How close back to topHipRest.y counts as a controlled, settled lower. */
  returnThreshold: number;
  /** Max allowed downward y-speed (fraction of topTorsoLen per second) during
   *  the lowering phase before it counts as a quick, uncontrolled drop. */
  maxLowerRate: number;
  timestamp: number;
}

/** Landmark role bundle used every frame — both sides' shoulder/elbow/hip/knee/ankle. */
export interface LandmarkRoles {
  leftShoulder: NormalizedLandmark;
  rightShoulder: NormalizedLandmark;
  leftElbow: NormalizedLandmark;
  rightElbow: NormalizedLandmark;
  leftHip: NormalizedLandmark;
  rightHip: NormalizedLandmark;
  leftKnee: NormalizedLandmark;
  rightKnee: NormalizedLandmark;
  leftAnkle: NormalizedLandmark;
  rightAnkle: NormalizedLandmark;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  sideTested: BodySide;
  cleanLiftsCompleted: number;        // out of 12
  liftsShallowOrFastDrop: number;
  seaGlassCollected: number;          // 0..2
  eveningTideLiftsCompleted: number;  // 0..6
  longestCleanStreak: number;
  consecutiveMissedSeaGlassWindows: number;
  baseScore: number;                  // cleanLiftsCompleted * 10, clamped [0,120]
  bonusScore: number;                 // seaGlassCollected*5 + eveningTideLiftsCompleted*10
  /** First 6 vs last 6 base-layer outcomes — extra detail for the report's phases read. */
  earlyCleanLifts: number;            // out of 6, lifts 1-6
  lateCleanLifts: number;             // out of 6, lifts 7-12
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  liftsText: string;
  streakText: string;
  seaGlassText: string;
  eveningTideActive: boolean;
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
