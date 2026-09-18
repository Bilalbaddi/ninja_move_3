/**
 * TypeScript types for The Net-Haulers of Neil Island (NG13 — Anchor Pull) game engine.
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

/** Personalised baseline captured once the standing-or-seated calibration locks. */
export interface CalibrationData {
  shoulderMid: Vec2;
  shoulderW: number;
  /** Average shoulder-to-wrist distance, arms relaxed — used to derive the
   *  forward-extended reach threshold below. */
  armLen: number;
  /** Average |elbow.x - shoulderMid.x| at rest — the elbow's resting
   *  horizontal offset, used as the baseline the pull threshold is built from. */
  elbowRestOffsetX: number;
  /** Elbow horizontal offset from shoulderMid.x that must be exceeded —
   *  elbows flared back past the torso line — to count as "pulled". */
  pullElbowOffsetX: number;
  /** Wrist-to-shoulder 2D distance that must be exceeded — arm reaching back
   *  out to the rope — to count as "forward-extended" (the reset). */
  extendWristDist: number;
  /** Where the glowing rope-loop target is drawn — chest height, at arm's length. */
  targetPos: Vec2;
  markRadius: number;
  timestamp: number;
}

/** Landmark role bundle used every frame — wrists, elbows, shoulders only (see build prompt §4.1). */
export interface LandmarkRoles {
  leftWrist: NormalizedLandmark;
  rightWrist: NormalizedLandmark;
  leftElbow: NormalizedLandmark;
  rightElbow: NormalizedLandmark;
  leftShoulder: NormalizedLandmark;
  rightShoulder: NormalizedLandmark;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  cleanPullsCompleted: number;          // out of 20
  pullsMissedOrIncomplete: number;
  shellBeadsCollected: number;          // 0..4
  tideTurnHeavesCompleted: number;      // 0..8
  longestCleanStreak: number;
  consecutiveMissedBeadWindows: number; // longest run this session
  baseScore: number;                    // cleanPullsCompleted * 6, clamped [0,120]
  bonusScore: number;                   // shellBeadsCollected*5 + tideTurnHeavesCompleted*8
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  pullsText: string;
  streakText: string;
  beadsText: string;
  tideTurnActive: boolean;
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
