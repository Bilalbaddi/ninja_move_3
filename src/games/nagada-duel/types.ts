/**
 * TypeScript types for the Nagada Duel (NG6 — Plank-Up Reaction) game engine.
 */

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

/**
 * MediaPipe "world landmark" — metric 3D position (meters, hip-centred),
 * immune to the perspective foreshortening that distorts angles computed
 * from NormalizedLandmark's image-space x/y. Same 33-point indexing as
 * NormalizedLandmark. May be unavailable on a given frame (see game-layer.tsx).
 */
export interface WorldLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export interface CheckItem {
  label: string;
  pass: boolean;
}

/** One joint's calibration visibility, for the Joint Focus calibration
 *  checklist — display only, does not gate calibration. */
export interface JointCheckItem {
  jointLabel: string;
  pass: boolean;
}

/** Captured once calibration locks in — used only to seed the activity engine. */
export interface CalibrationData {
  shoulderWidth: number;
  hipY: number;
  timestamp: number;
}

/** The two answerable plank positions, plus 'transition' for neither held cleanly. */
export type PlankPosition = 'hands' | 'forearms' | 'transition';

/** Low DHA (forearms), High TA (hands), or a decoy (do nothing). */
export type CueType = 'low' | 'high' | 'decoy';

/** Why a rep didn't score cleanly, for diagnostics only — never read by any
 *  decision (see activity.ts's per-rep log). */
export type RepFaultReason =
  | 'missed'          // a live cue's window closed without reaching the target position
  | 'moved-on-decoy'; // a real, sustained transition happened during a decoy window

/**
 * One resolved cue, live or decoy — read-only diagnostics recorded alongside
 * the existing scoring bookkeeping (see activity.ts's repLog). Feeds the
 * diagnostics dump and the fun-layer events; consumed by nothing that
 * affects scoring or detection.
 */
export interface RepLogEntry {
  mode: 'live' | 'storm' | 'decoy';
  idx: number;
  cueType: CueType;
  /** This activity calls no left/right side — DHA/TA answer with both arms
   *  together. Kept in the log shape for parity with the alternating-side
   *  games' per-rep logs, always null here. */
  calledSide: null;
  /** Elapsed round time (ms, from round start) the cue activated. */
  cueElapsedMs: number;
  /** Highest continuous position signal observed toward the cue's own
   *  target while this cue was active (1 = target fully reached). Same
   *  signal detection reads — see activity.ts's `_positionFracToward`. */
  peakSignal: number;
  /** Elapsed round time the target position was reached, or undefined if it
   *  never was within the window (or, for a decoy, undefined unless the
   *  patient incorrectly moved). */
  reachedAtMs?: number;
  loweredAtMs?: number;
  result: 'clean' | 'fault';
  faultReason?: RepFaultReason;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  liveCuesAnswered: number;       // out of 30, non-storm
  liveCuesMissed: number;
  decoysCorrectlyIgnored: number;
  decoysIncorrectlyActedOn: number;
  embersCollected: number;        // 0..6
  stormCuesAnswered: number;      // 0..14
  longestCleanStreak: number;
  consecutiveMissedEmberWindows: number; // longest run this session
  baseScore: number;              // liveCuesAnswered * 4, clamped [0,120]
  bonusScore: number;             // embersCollected*5 + stormCuesAnswered*6
  /** Read-only per-rep diagnostics — see RepLogEntry. Additive: nothing in
   *  scoring.ts reads this field. */
  repLog: RepLogEntry[];
}

/** HUD state surfaced to the React overlay during the live round. */
export interface HUDState {
  timerText: string;
  embersText: string;
  streakText: string;
  stormActive: boolean;
  /** Numbers for the shared ActivityHud. Additive — the text fields above are unchanged. */
  remainingMs: number;
  countValue: number;
  countTotal: number;
  streakLit: number;
  streakSize: number;
  bonusCount: number;
  /** The Joint Focus range gauge's read-only source: the SAME position
   *  signal detection already reads, as a fraction toward the active cue's
   *  own target (1 = fully reached), clamped 0-1. `null` when there is no
   *  active live/storm cue or no usable landmarks this frame — never NaN,
   *  and always `null` during a decoy (no target to gauge toward).
   *  Additive; nothing in activity.ts's own scoring reads this field back. */
  liveRangeFrac: number | null;
  /** Which cue type is currently active, for the body map / spotlight.
   *  `null` between cues. */
  activeCueType: CueType | null;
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

/**
 * Frame callback type used by the detection loop. `worldLm` is appended as a
 * trailing parameter (not inserted earlier in the list) so that consumers
 * which don't need it — e.g. activity.ts's position classifier — remain
 * valid without any change: a callback declared with fewer parameters is
 * assignable to a type that declares more.
 */
export type FrameCallback = (
  lm: NormalizedLandmark[] | null,
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  worldLm: WorldLandmark[] | null,
) => void;
