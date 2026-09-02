/**
 * TypeScript types for The Yak Trail of Sikkim (NG46 — Foot Circle) game engine.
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

/** Which foot the player chose to circle this session — collected before
 *  calibration (build prompt §4.6), since this repo has no persistence layer
 *  to alternate feet session-to-session. */
export type FootSide = 'left' | 'right';

/** The current phase of one foot-circle rep's full-path trace (build prompt §4.2). */
export type CirclePhase = 'FORWARD' | 'UP' | 'BACK' | 'DOWN';

/** Personalised baseline captured once the seated-or-standing calibration locks. */
export interface CalibrationData {
  footTested: FootSide;
  /** Ankle-to-toe distance of the tested foot — the scale reference (no
   *  shoulder/hip landmarks are tracked in this game, only ankle and foot). */
  footSpan: number;
  floorY: number;
  testedAnkleRest: Vec2;
  testedHeelRest: Vec2;
  testedToeRest: Vec2;
  /** Centroid of ankle/heel/toe at rest — the tracked "foot point". */
  testedFootRest: Vec2;
  /** Centre of the glowing ring beside the tested foot. */
  ringCenter: Vec2;
  ringRadius: number;
  /** +1 if the tested ankle sits to the image-right of the other ankle at
   *  calibration, -1 otherwise — used to make "outward"/"forward" and
   *  "inward"/"back" direction checks work regardless of which foot is
   *  tested. */
  outwardSign: 1 | -1;
  timestamp: number;
}

/** Landmark role bundle used every frame. */
export interface LandmarkRoles {
  leftAnkle: NormalizedLandmark;
  rightAnkle: NormalizedLandmark;
  leftHeel: NormalizedLandmark;
  rightHeel: NormalizedLandmark;
  leftFootIndex: NormalizedLandmark;
  rightFootIndex: NormalizedLandmark;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  footTested: FootSide;
  cleanCirclesCompleted: number;         // out of 24
  circlesIncompletePath: number;
  trailBellsCollected: number;           // 0..4
  weatherWindowCirclesCompleted: number; // 0..11
  longestCleanStreak: number;
  consecutiveMissedBellWindows: number;  // longest run this session
  baseScore: number;                     // cleanCirclesCompleted * 5, clamped [0,120]
  bonusScore: number;                    // trailBellsCollected*5 + weatherWindowCirclesCompleted*8
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  circlesText: string;
  streakText: string;
  bellsText: string;
  weatherWindowActive: boolean;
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
