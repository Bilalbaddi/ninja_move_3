/**
 * TypeScript types for The Coral Divers of Lakshadweep (NG9 — Side-Lying
 * Inner Thigh Lift) game engine.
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
 *  RawGameData/report label. The leg actually tracked as "top leg" is
 *  determined independently, from real landmark position — see CalibrationData. */
export type BodySide = 'left' | 'right';

/** Personalised baseline captured once side-lying calibration locks. */
export interface CalibrationData {
  /** Which landmark set ('LEFT' or 'RIGHT') reads higher in the frame at
   *  calibration time — locked for the whole session (build prompt §4.1).
   *  This is independent of the player's self-reported BodySide. */
  topIsLeftLandmark: boolean;
  topHipRest: Vec2;
  topAnkleRest: Vec2;
  /** dist(topHip, topAnkle) at rest — the top leg's resting length. */
  topLegLength: number;
  /** How far topAnkle.y must decrease (rise) from rest to count as reaching the target mark. */
  liftThreshold: number;
  /** How close back to topAnkleRest.y counts as a controlled, settled lower. */
  returnThreshold: number;
  /** Max allowed downward y-speed (fraction of topLegLength per second) during
   *  the lowering phase before it counts as a quick, uncontrolled drop. */
  maxLowerRate: number;
  timestamp: number;
}

/** Landmark role bundle used every frame — both legs' hip/knee/ankle. */
export interface LandmarkRoles {
  leftHip: NormalizedLandmark;
  rightHip: NormalizedLandmark;
  leftKnee: NormalizedLandmark;
  rightKnee: NormalizedLandmark;
  leftAnkle: NormalizedLandmark;
  rightAnkle: NormalizedLandmark;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  sideTested: BodySide;               // chosen at calibration, see §4.6
  cleanLiftsCompleted: number;        // out of 12
  liftsDroppedQuickly: number;        // failed the lowering-control gate
  coralFragmentsCollected: number;    // 0..2
  reefCallLiftsCompleted: number;     // 0..6
  longestCleanStreak: number;
  consecutiveMissedFragmentWindows: number; // longest run this session
  baseScore: number;                  // cleanLiftsCompleted * 10, clamped [0,120]
  bonusScore: number;                 // coralFragmentsCollected*5 + reefCallLiftsCompleted*10
  /** First 6 vs last 6 base-layer outcomes — extra detail for the report's phases read. */
  earlyCleanLifts: number;            // out of 6, lifts 1-6
  lateCleanLifts: number;             // out of 6, lifts 7-12
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  liftsText: string;
  streakText: string;
  coralText: string;
  reefCallActive: boolean;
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
