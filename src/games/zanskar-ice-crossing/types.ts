/**
 * TypeScript types for The Zanskar Ice Crossing (NG29 — Bridge March) game engine.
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

/** Personalised baseline captured once the supine-bridge calibration locks. */
export interface CalibrationData {
  /** Bridge-height line (normalised y) the hips must stay at or above — read
   *  from a side-on camera angle as the midpoint of the shoulder-ankle line,
   *  then raised to the calibrated hip height itself (see build spec §4.1). */
  targetHipY: number;
  /** Allowed slack around targetHipY before a hold counts as "hips raised". */
  lineTol: number;
  /** Resting knee y (feet planted, bridge held) at calibration time — the
   *  baseline each march's knee-lift is measured up from. */
  leftKneeBaseY: number;
  rightKneeBaseY: number;
  /** Vertical distance (normalised) a knee must rise above its baseline to
   *  count as "lifted toward the mark". */
  kneeLiftThreshold: number;
  shoulderMidX: number;
  shoulderW: number;
  torsoLen: number;
  timestamp: number;
}

/** Landmark role bundle used every frame — the full 4.1 calibration set. */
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

/** Why a march didn't score, for diagnostics only — never read by any
 *  decision (see activity.ts's per-rep log). */
export type RepFaultReason =
  | 'hip-sag'               // hips confirmed below the bridge line during the march
  | 'lift-timeout'          // never reached the lift target within the march window
  | 'no-landmarks-timeout'  // roles were unavailable when the march's own deadline passed
  | 'preempted';            // still active when the next mark force-ended it

/**
 * One completed march, base or Frozen Crossing — read-only diagnostics
 * recorded alongside the existing scoring bookkeeping (see activity.ts's
 * repLog). Feeds diagnostics/events; consumed by nothing that affects
 * scoring or detection. This game has no separate "lower" phase (a march
 * resolves the instant the lift holds for MARCH_HOLD_MS, and the engine never
 * observes the knee returning), so there is deliberately no "time returned"
 * field — it could not be filled without inventing data.
 */
export interface RepLogEntry {
  mode: 'base' | 'frozen';
  idx: number;
  side: 'left' | 'right';
  /** Elapsed round time (ms, from round start) the mark activated. */
  cueElapsedMs: number;
  /** Highest lift signal observed while this march was active (thigh-angle
   *  radians — see activity.ts's _marchOpenAngle). */
  peakSignal: number;
  /** Elapsed round time the lift first reached the target, or undefined if
   *  it never did. */
  reachedAtMs?: number;
  result: 'clean' | 'fault';
  faultReason?: RepFaultReason;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  cleanMarchesCompleted: number;          // out of 20
  hipSagFaults: number;                   // marches where hips dropped below the bridge line
  iceCrystalsCollected: number;           // 0..4
  frozenCrossingMarchesCompleted: number; // 0..8
  longestCleanStreak: number;
  consecutiveMissedCrystalWindows: number; // longest run this session
  baseScore: number;                      // cleanMarchesCompleted * 6, clamped [0,120]
  bonusScore: number;                     // iceCrystalsCollected*5 + frozenCrossingMarchesCompleted*8
  /** First 10 vs last 10 base-march outcomes — extra detail for the report's phases read. */
  earlyMarches: number;                   // out of 10, marches 1-10
  lateMarches: number;                    // out of 10, marches 11-20
  /** Read-only per-rep diagnostics — see RepLogEntry. Additive: nothing in
   *  scoring.ts reads this field. */
  repLog: RepLogEntry[];
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  marchesText: string;
  streakText: string;
  crystalsText: string;
  frozenCrossingActive: boolean;
  /** Numbers for the shared ActivityHud. Additive — the text fields above are unchanged. */
  remainingMs: number;
  countValue: number;
  countTotal: number;
  streakLit: number;
  streakSize: number;
  bonusCount: number;
  /** The Joint Focus range gauge's read-only source (Section 6): the SAME
   *  signal detection already reads (current open-angle / MARCH_ANGLE_
   *  THRESHOLD_RAD), clamped 0-1. `null` when there is no active mark or no
   *  usable landmarks this frame. Additive; never fed back into scoring. */
  liveLiftFrac: number | null;
  /** Which side the active march is currently reading, for the spotlight/
   *  LEFT-RIGHT indicator. `null` between marches. */
  activeSide: 'left' | 'right' | null;
  /** Display-only, hysteresis-smoothed "hips below the bridge line" signal
   *  for the always-on hip-line bar/Joint Focus body map (Section 6). Never
   *  read by any scoring decision — see activity.ts's own, separately
   *  debounced fault gate. */
  hipLineDown: boolean;
  /** Display-only: the engine is correcting a transient LEFT/RIGHT label swap right now.
   *  The overlay applies the SAME correction (lib/joint-focus/pair-identity's
   *  withPairSwapped) so it draws the knee the engine is actually reading. */
  kneesSwapped: boolean;
}

/** One joint's calibration visibility, for the Section 4 Joint Focus
 *  calibration checklist — display only, does not gate calibration. */
export interface JointCheckItem {
  jointLabel: string;
  pass: boolean;
}

/** Calibration UI state surfaced to the React overlay. */
export interface CalibrationUIState {
  message: string;
  checklist: CheckItem[];
  progress: number;
  timerText: string;
  showTimeout: boolean;
  /** Read-only, additive (Section 4's Joint Focus calibration checklist):
   *  per-joint visibility, alongside (not instead of) the existing
   *  aggregate `checklist`. Empty until the engine has seen a frame. */
  jointChecklist: JointCheckItem[];
}

/** Frame callback type used by the detection loop. */
export type FrameCallback = (
  lm: NormalizedLandmark[] | null,
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
) => void;
