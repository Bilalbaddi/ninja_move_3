/**
 * TypeScript types for The Gaur Dance of Bastar (NG28 — Back Leg Lift) game engine.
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
  shoulderW: number;
  hipMid: Vec2;
  /** Average hip-to-ankle distance, standing straight — scales the kick target and tolerances. */
  legLength: number;
  leftHeelRest: Vec2;
  rightHeelRest: Vec2;
  /** How far above the resting heel the glowing mark sits — legLength * a fixed fraction. */
  kickReach: number;
  /** How close to the resting heel height the foot must return during LOWER to count as controlled. */
  lowerToleranceY: number;
  markRadius: number;
  timestamp: number;
}

/** Landmark role bundle used every frame — hips, knees, ankles, heels, shoulders (see build prompt §4.1). */
export interface LandmarkRoles {
  leftHip: NormalizedLandmark;
  rightHip: NormalizedLandmark;
  leftKnee: NormalizedLandmark;
  rightKnee: NormalizedLandmark;
  leftAnkle: NormalizedLandmark;
  rightAnkle: NormalizedLandmark;
  leftHeel: NormalizedLandmark;
  rightHeel: NormalizedLandmark;
  leftShoulder: NormalizedLandmark;
  rightShoulder: NormalizedLandmark;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  cleanKicksCompleted: number;          // out of 20
  kicksBentKneeOrLowHeight: number;
  featherBeadsCollected: number;        // 0..4
  festivalCircleKicksCompleted: number; // 0..8
  longestCleanStreak: number;
  consecutiveMissedBeadWindows: number; // longest run this session
  baseScore: number;                    // cleanKicksCompleted * 6, clamped [0,120]
  bonusScore: number;                   // featherBeadsCollected*5 + festivalCircleKicksCompleted*8
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  kicksText: string;
  streakText: string;
  beadsText: string;
  festivalCircleActive: boolean;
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
