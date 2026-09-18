/**
 * TypeScript types for The Flamingo Watch of the Rann (NG8 — Single-Leg
 * Hamstring Reach) game engine.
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

/** Persists between the right-leg and left-leg calibration passes. */
export interface CalibrationBaseData {
  shoulderW: number;
  legLength: number;
  torso: number;
  floorY: number;
  captured: boolean;
}

/** Personalised baseline captured at the end of a leg's calibration lock. */
export interface Baseline {
  standingAnkle: NormalizedLandmark;
  standingHip: NormalizedLandmark;
  liftedAnkleRestY: number;
  shoulderW: number;
  legLength: number;
  torso: number;
  floorY: number;
  markRadius: number;
  markOriginX: number;
  hipY: number;
  standingSide: 'RIGHT' | 'LEFT';
  legIndex: 0 | 1;
}

/** Landmark role assignments for the currently standing side. */
export interface LandmarkRoles {
  standingAnkle: NormalizedLandmark;
  standingKnee: NormalizedLandmark;
  standingHip: NormalizedLandmark;
  liftedAnkle: NormalizedLandmark;
  liftedKnee: NormalizedLandmark;
  liftedHip: NormalizedLandmark;
  liftedHeel: NormalizedLandmark;
  reachWrist: NormalizedLandmark;
}

/** Per-leg watch result — one full 10-second window, four salt-marks. */
export interface LegResult {
  marksReached: number;
  markPoints: number;
  cleanLadder: boolean;
  footDownFaults: number;
  standingFootShiftFaults: number;
}

/** Full raw data returned after both leg watches — feeds scoring.ts directly. */
export interface RawGameData {
  rightLeg: LegResult;
  leftLeg: LegResult;
  bothLegsClean: boolean;
  baseScore: number;
  bonusScore: number;
  consecutiveMissedCollectibleWindows: number;
}

/** Frame callback type used by the detection loop. */
export type FrameCallback = (
  lm: NormalizedLandmark[] | null,
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
) => void;

/** HUD state surfaced to the React overlay during a leg watch. */
export interface HUDState {
  timerText: string;
  legLabel: string;
  marksText: string;
  feathersText: string;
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
