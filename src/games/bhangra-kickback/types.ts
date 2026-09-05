/**
 * TypeScript types for The Bhangra Kickback (NG32 — Bent-Leg Kickback) game
 * engine (Ten Games Once More, Ten Worlds Once More — Volume 4, Game 6 /
 * overall Kriya game 36).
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
  hipMid: Vec2;
  hipWidth: number;
  /** Average hip-to-knee distance, standing straight — scales the kickback
   *  target and tolerances. */
  thighLen: number;
  leftKneeRest: Vec2;
  rightKneeRest: Vec2;
  /** How far upward (vertical, y-axis — image convention, so a smaller y is
   *  "up") from the resting knee the glowing mark sits — thighLen * a fixed
   *  fraction. Only hips and knees are tracked (see build prompt §1), so the
   *  bent-leg "backward and up" kickback is read as vertical knee lift
   *  relative to its standing rest position, the same single-axis
   *  simplification the sibling Kalbelia Knee Open game applies on the
   *  lateral axis for its outward knee-open (see activity.ts header). */
  kickReachY: number;
  /** How close to the resting knee's y-position the knee must return during
   *  LOWER to count as coming back down with control. */
  lowerToleranceY: number;
  markRadius: number;
  /** Hip midpoint at calibration — the "belly"/core reference point required
   *  by the build prompt's tracked-landmark list. Only hips and knees are
   *  raw MediaPipe landmarks here; belly is this derived midpoint, shown in
   *  the calibration checklist and drawn during play as a core indicator
   *  (see activity.ts header for why it is not used as a hard fault gate). */
  bellyNeutral: Vec2;
  timestamp: number;
}

/** Landmark role bundle used every frame — hips and knees only, per the
 *  build prompt's "standing with support, hips, knees and belly tracked"
 *  (belly is derived from the hip pair, not a separate raw landmark). */
export interface LandmarkRoles {
  leftHip: NormalizedLandmark;
  rightHip: NormalizedLandmark;
  leftKnee: NormalizedLandmark;
  rightKnee: NormalizedLandmark;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  cleanKicksCompleted: number;          // out of 20
  kicksIncomplete: number;
  dholBeatsCollected: number;           // 0..4
  baisakhiBeatKicksCompleted: number;   // 0..8
  longestCleanStreak: number;
  consecutiveMissedBeatWindows: number; // longest run this session
  baseScore: number;                    // cleanKicksCompleted * 6, clamped [0,120]
  bonusScore: number;                   // dholBeatsCollected*5 + baisakhiBeatKicksCompleted*8
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  kicksText: string;
  streakText: string;
  beatsText: string;
  baisakhiBeatActive: boolean;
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
