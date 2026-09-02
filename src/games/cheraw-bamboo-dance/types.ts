/**
 * TypeScript types for The Cheraw Bamboo Dance (Volume 3, Game 9 —
 * Supported Seated-or-Kneeling Knee Hover) game engine.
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

/** Personalised baseline captured once the seated-or-kneeling posture locks. */
export interface CalibrationData {
  /** Rest (floor-hover) height of each knee at calibration lock-in. */
  leftKneeRestY: number;
  rightKneeRestY: number;
  leftKneeRestX: number;
  rightKneeRestX: number;
  /** avg(shoulder-hip distance) both sides — the stable body-length
   *  reference the hover thresholds below are scaled from. */
  torsoLen: number;
  /** How far a knee's y must decrease (rise) from rest to count as reaching
   *  the hover target band. */
  liftThreshold: number;
  /** How close back to rest y counts as a controlled, settled lower. */
  returnThreshold: number;
  /** Max allowed downward y-speed (fraction of torsoLen per second) during
   *  the lowering phase before it counts as a quick, uncontrolled drop. */
  maxLowerRate: number;
  /** Max allowed |leftLift - rightLift| (fraction of liftThreshold) before a
   *  lift reads as lopsided rather than even. */
  evennessTolerance: number;
  timestamp: number;
}

/** Landmark role bundle used every frame — both sides' shoulder/hip/knee/ankle. */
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
  cleanHoversCompleted: number;       // out of 15
  hoversLopsidedOrFastDrop: number;
  bambooBeadsCollected: number;       // 0..3
  bambooQuickstepHoversCompleted: number; // 0..6
  longestCleanStreak: number;
  consecutiveMissedBeadWindows: number; // longest run this session
  baseScore: number;                  // cleanHoversCompleted * 8, clamped [0,120]
  bonusScore: number;                 // bambooBeadsCollected*5 + bambooQuickstepHoversCompleted*10
  /** First 7 vs last 8 base-layer outcomes — extra detail for the report's phases read. */
  earlyCleanHovers: number;           // out of 7, hovers 1-7
  lateCleanHovers: number;            // out of 8, hovers 8-15
  /** Average lift fraction (of liftThreshold) reached on each side across
   *  clean hovers — extra detail for the report's evenness read. */
  leftLiftAvgFrac: number;
  rightLiftAvgFrac: number;
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  hoversText: string;
  streakText: string;
  beadsText: string;
  quickstepActive: boolean;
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
