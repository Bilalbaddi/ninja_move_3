/**
 * TypeScript types for The Hojagiri Dance (NG24 — Side Leg Circle) game engine.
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

/** Which leg the player chose to circle this session — collected before
 *  calibration (build prompt §4.6), since this repo has no persistence layer
 *  to alternate legs session-to-session. */
export type LegSide = 'left' | 'right';

/** The current phase of one leg-circle rep's full-path trace (build prompt §4.2). */
export type CirclePhase = 'FORWARD' | 'UP' | 'BACK' | 'DOWN';

/** Personalised baseline captured once the standing calibration locks. */
export interface CalibrationData {
  legTested: LegSide;
  shoulderMid: Vec2;
  hipMid: Vec2;
  shoulderW: number;
  legLength: number;
  floorY: number;
  testedHipRest: Vec2;
  testedKneeRest: Vec2;
  testedAnkleRest: Vec2;
  standingHipRest: Vec2;
  standingKneeRest: Vec2;
  standingAnkleRest: Vec2;
  /** Centre of the glowing ring beside the tested leg. */
  ringCenter: Vec2;
  ringRadius: number;
  /** How far the standing-leg ankle/knee may drift from their rest position
   *  before the standing leg reads as unstable. */
  standingStabilityTol: number;
  /** +1 if the tested ankle sits to the image-right of the hip midline at
   *  calibration, -1 otherwise — used to make "outward"/"forward" and
   *  "inward"/"back" direction checks work regardless of which leg (or
   *  which way the player is angled) is tested. */
  outwardSign: 1 | -1;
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
  legTested: LegSide;
  cleanCirclesCompleted: number;        // out of 15
  circlesIncompleteOrStandingLegUnstable: number;
  pitcherRingsCollected: number;        // 0..3
  pitcherTurnCirclesCompleted: number;  // 0..6
  longestCleanStreak: number;
  consecutiveMissedRingWindows: number; // longest run this session
  baseScore: number;                    // cleanCirclesCompleted * 8, clamped [0,120]
  bonusScore: number;                   // pitcherRingsCollected*5 + pitcherTurnCirclesCompleted*10
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  circlesText: string;
  streakText: string;
  ringsText: string;
  pitcherTurnActive: boolean;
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
