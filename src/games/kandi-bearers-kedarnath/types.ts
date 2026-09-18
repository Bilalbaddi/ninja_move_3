/**
 * TypeScript types for The Kandi Bearers of Kedarnath (NG21 — Shoulder Shrug) game engine.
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
  shoulderMidNeutral: Vec2;
  hipMidNeutral: Vec2;
  /** hipMidNeutral.y - shoulderMidNeutral.y — the resting shoulder-to-hip vertical span. */
  torsoLenNeutral: number;
  shoulderWidth: number;
  /** How much the shoulder-to-hip span must grow (shoulders rising toward the
   *  height bar) to count as a full shrug — see activity.ts for why this
   *  grows rather than shrinks, despite the build prompt's "shortening" wording. */
  elevationThreshold: number;
  /** How close back to torsoLenNeutral the span must settle to count the controlled lower. */
  returnThreshold: number;
  /** Max drift allowed in a wrist/elbow's shoulder-relative position before it counts as an arm swing. */
  armStillTolerance: number;
  timestamp: number;
}

/** Landmark role bundle used every frame — shoulders, hips (calibration), plus
 *  elbows/wrists (arm-stillness gate during play only, see build prompt §4.2). */
export interface LandmarkRoles {
  leftShoulder: NormalizedLandmark;
  rightShoulder: NormalizedLandmark;
  leftElbow: NormalizedLandmark;
  rightElbow: NormalizedLandmark;
  leftWrist: NormalizedLandmark;
  rightWrist: NormalizedLandmark;
  leftHip: NormalizedLandmark;
  rightHip: NormalizedLandmark;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  cleanShrugsCompleted: number;       // out of 24
  shrugsHalfEffortOrArmSwing: number;
  prayerFlagsCollected: number;       // 0..4
  finalAscentShrugsCompleted: number; // 0..10
  longestCleanStreak: number;
  consecutiveMissedFlagWindows: number; // longest run this session
  baseScore: number;                  // cleanShrugsCompleted * 5, clamped [0,120]
  bonusScore: number;                 // prayerFlagsCollected*5 + finalAscentShrugsCompleted*9
  /** First 12 vs last 12 base-layer outcomes — extra detail for the report's phases read. */
  earlyCleanShrugs: number;           // out of 12, reps 1-12
  lateCleanShrugs: number;            // out of 12, reps 13-24
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  shrugsText: string;
  streakText: string;
  flagsText: string;
  finalAscentActive: boolean;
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
