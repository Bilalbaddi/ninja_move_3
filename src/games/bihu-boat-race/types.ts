/**
 * TypeScript types for The Bihu Boat Race (NG47 — Superman Pull) game engine.
 */

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export interface CheckItem {
  label: string;
  pass: boolean;
}

/** Captured once calibration locks in — used only to seed the activity engine. */
export interface CalibrationData {
  shoulderWidth: number;
  timestamp: number;
}

/** Arm-cycle phase read from the shoulder-elbow-wrist angle. */
export type StrokePosition = 'reach' | 'pull' | 'transition';

/** Why a stroke didn't score cleanly, for diagnostics only — never read by
 *  any decision (see activity.ts's per-rep log). */
export type RepFaultReason =
  | 'early'         // reached, but before the cue's own early-margin allowed
  | 'late'          // completed the pull inside the window's own late margin
  | 'missed-reach'  // never reached (straight arms) within the window
  | 'missed-pull';  // reached, but never pulled back (elbows bent) in time

/**
 * One completed stroke, base or Final Stretch — read-only diagnostics
 * recorded alongside the existing scoring bookkeeping (see activity.ts's
 * repLog). Feeds the diagnostics dump and the fun-layer events; consumed by
 * nothing that affects scoring or detection.
 */
export interface RepLogEntry {
  mode: 'base' | 'final-stretch';
  idx: number;
  /** This activity is SYMMETRIC — both arms stroke together — so no side is
   *  ever called. Kept in the log shape for parity with the alternating-side
   *  games' per-rep logs, always null here. */
  calledSide: null;
  /** Elapsed round time (ms, from round start) the cue activated. */
  cueElapsedMs: number;
  /** Highest reach signal observed while this stroke was active, as a
   *  fraction of the reach target (1 = fully reached). Same signal detection
   *  reads — see activity.ts's `_reachFrac`. */
  peakSignal: number;
  /** Elapsed round time the reach phase completed (straight arms), or
   *  undefined if it never did. */
  reachedAtMs?: number;
  /** Elapsed round time the pull completed (elbows back to the hips), or
   *  undefined if it never did within the window. */
  loweredAtMs?: number;
  result: 'clean' | 'fault';
  faultReason?: RepFaultReason;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  cleanStrokesCompleted: number;      // out of 15
  strokesEarlyOrLate: number;
  riverReedsCollected: number;        // 0..3
  finalStretchStrokesCompleted: number; // 0..6
  longestCleanStreak: number;
  consecutiveMissedReedWindows: number; // longest run this session
  baseScore: number;                  // cleanStrokesCompleted * 8, clamped [0,120]
  bonusScore: number;                 // riverReedsCollected*5 + finalStretchStrokesCompleted*10
  /** Read-only per-rep diagnostics — see RepLogEntry. Additive: nothing in
   *  scoring.ts reads this field. */
  repLog: RepLogEntry[];
}

/** HUD state surfaced to the React overlay during the live round. */
export interface HUDState {
  timerText: string;
  reedsText: string;
  streakText: string;
  finalStretchActive: boolean;
  /** Numbers for the shared ActivityHud. Additive — the text fields above are unchanged. */
  remainingMs: number;
  countValue: number;
  countTotal: number;
  streakLit: number;
  streakSize: number;
  bonusCount: number;
  /** The Joint Focus range gauge's read-only source: the SAME reach signal
   *  detection already reads (0 = fully pulled in, 1 = fully reached),
   *  clamped 0-1. `null` when there is no active stroke or no usable
   *  landmarks this frame — never NaN. Additive; nothing in activity.ts's
   *  own scoring reads this field back. */
  liveRangeFrac: number | null;
  /** Which half of the stroke the active cue is in, for the body map's
   *  "Reach" / "Pull" row. `null` between strokes. */
  activePhase: 'reach' | 'pull' | null;
}

/** One joint's calibration visibility, for the Joint Focus calibration
 *  checklist — display only, does not gate calibration. */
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
  /** Read-only, additive (the Joint Focus calibration checklist): per-joint
   *  visibility, alongside (not instead of) the existing aggregate
   *  `checklist`. Empty until the engine has seen a frame. */
  jointChecklist: JointCheckItem[];
}

/** Frame callback type used by the detection loop. */
export type FrameCallback = (
  lm: NormalizedLandmark[] | null,
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
) => void;
