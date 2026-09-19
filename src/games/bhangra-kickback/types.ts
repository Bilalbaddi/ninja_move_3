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

/** Personalised baseline captured once the standing, side-on calibration
 *  locks (see calibration.ts header for why this is now side-on rather than
 *  front-facing — a front view cannot see hip extension, only vertical knee
 *  lift, which is a different exercise). */
export interface CalibrationData {
  hipMid: Vec2;
  hipWidth: number;
  /** Average hip-to-knee distance, standing straight, aspect-corrected (see
   *  calibration.ts _dist2d) — the unit the live extension measurement
   *  normalises against. */
  thighLen: number;
  /** +1 or -1 — the raw-landmark x-direction that counts as "backward" (away
   *  from the direction the player is facing). Fixed to the convention shown
   *  by the calibration ghost overlay and instruction copy ("stand side-on,
   *  facing the left edge of your screen") rather than measured live: at a
   *  relaxed standing rest the hip-knee-ankle column is nearly vertical by
   *  construction (the leg hangs under gravity regardless of which way the
   *  player faces), so its x-offset sign is noise, not a facing signal. See
   *  activity.ts's _extension for how this is applied. */
  facingSign: 1 | -1;
  /** Knee height below the hip at rest, per leg (knee.y - hip.y) — used only
   *  to draw the glowing target marker at a natural knee height. Not part of
   *  the gate: the gate is entirely hip-relative on the x-axis (see
   *  activity.ts), so it is immune to the player drifting toward/away from
   *  the camera over the round, unlike the old frozen-Y-coordinate gate. */
  leftKneeRestOffsetY: number;
  rightKneeRestOffsetY: number;
  markRadius: number;
  /** Hip midpoint at calibration — the "belly"/core reference point required
   *  by the build prompt's tracked-landmark list. Only hips, knees and
   *  ankles are raw MediaPipe landmarks here; belly is this derived
   *  midpoint, shown in the calibration checklist and drawn during play as a
   *  core indicator (see activity.ts header for why it is not used as a hard
   *  fault gate). */
  bellyNeutral: Vec2;
  timestamp: number;
}

/** Landmark role bundle used by calibration — hips, knees and ankles, per
 *  the build prompt's tracked-landmark list plus the ankle pair Option A's
 *  side-on hip-extension read requires (see activity.ts header). Belly is
 *  derived from the hip pair, not a separate raw landmark. Gameplay uses its
 *  own trimmed RuntimeRoles (see activity.ts) that drops ankles, since a
 *  real kickback's ankle can pass out of frame/behind the standing leg mid
 *  motion and ankles aren't part of the live gate. */
export interface LandmarkRoles {
  leftHip: NormalizedLandmark;
  rightHip: NormalizedLandmark;
  leftKnee: NormalizedLandmark;
  rightKnee: NormalizedLandmark;
  leftAnkle: NormalizedLandmark;
  rightAnkle: NormalizedLandmark;
}

/** Why a rep didn't score, for diagnostics only — never read by any
 *  decision (see activity.ts's per-rep log). */
export type RepFaultReason =
  | 'kick-timeout'          // never reached EXTENSION_TARGET_K within its KICK window
  | 'lower-timeout'         // reached, but never lowered within its LOWER window
  | 'no-landmarks-timeout'  // roles were unavailable when its own deadline passed
  | 'preempted-kick'        // still in KICK phase when the next cue force-ended it
  | 'not-returned-to-rest'  // the leg never got back to rest, so the kick could not start (guidance, not a failure)
  | 'round-ended';          // the 30 s round ended with this rep still open

/**
 * One completed rep, base or Baisakhi — read-only diagnostics recorded
 * alongside the existing scoring bookkeeping (see activity.ts's repLog).
 * Feeds the Section 8.7 diagnostics dump and, later, the Phase 3 fun-layer
 * events; consumed by nothing that affects scoring or detection.
 */
export interface RepLogEntry {
  mode: 'base' | 'baisakhi';
  idx: number;
  leg: 'LEFT' | 'RIGHT';
  /** Elapsed round time (ms, from round start) the cue activated. */
  cueElapsedMs: number;
  /** Highest `_extension` value observed while this rep was active. */
  peakExtension: number;
  /** Elapsed round time the KICK phase reached EXTENSION_TARGET_K, or
   *  undefined if it never did. */
  reachedAtMs?: number;
  /** Elapsed round time the rep resolved clean, or undefined if it faulted. */
  loweredAtMs?: number;
  result: 'clean' | 'fault';
  faultReason?: RepFaultReason;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  cleanKicksCompleted: number;          // out of BASE_KICK_COUNT (activity.ts)
  kicksIncomplete: number;
  dholBeatsCollected: number;           // 0..4
  baisakhiBeatKicksCompleted: number;   // out of BAISAKHI_KICK_COUNT (activity.ts)
  /** The one displayed tally: base clean + Baisakhi Beat clean (activity.ts's creditedRepsTotal). */
  creditedRepsTotal: number;
  /** The one displayed denominator: base cues + Baisakhi Beat cues (activity.ts's REP_OPPORTUNITIES_TOTAL). */
  repOpportunitiesTotal: number;
  longestCleanStreak: number;
  consecutiveMissedBeatWindows: number; // longest run this session
  baseScore: number;                    // cleanKicksCompleted * PTS_BASE, clamped [0,120]
  bonusScore: number;                   // dholBeatsCollected*PTS_BEAT + baisakhiBeatKicksCompleted*PTS_BAISAKHI
  /** Read-only per-rep diagnostics — see RepLogEntry. Additive: nothing in
   *  scoring.ts reads this field. */
  repLog: RepLogEntry[];
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  kicksText: string;
  streakText: string;
  beatsText: string;
  baisakhiBeatActive: boolean;
  /** Numbers for the shared ActivityHud. Additive — the text fields above are unchanged. */
  remainingMs: number;
  countValue: number;
  countTotal: number;
  streakLit: number;
  streakSize: number;
  bonusCount: number;
  /** The Joint Focus range gauge's read-only source (Section 6): the SAME
   *  signal detection already reads (current extension / EXTENSION_TARGET_K),
   *  clamped 0-1. `null` when there is no active kick or no usable
   *  landmarks this frame — never NaN. Additive; nothing in activity.ts's
   *  own scoring reads this field back. */
  liveRangeFrac: number | null;
  /** Which leg the active kick is currently reading, for the spotlight/
   *  LEFT-RIGHT indicator. `null` between reps. */
  activeLeg: 'LEFT' | 'RIGHT' | null;
  /** Display-only: the open rep has not been able to start because the leg has
   *  not come all the way back down. Drives an encouraging line, never a fault
   *  mark. */
  restHint: boolean;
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
