/**
 * TypeScript types for The Kabaddi Raiders of Haryana (NG7 — Reverse Crunch) game engine.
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

/** Personalised baseline captured once the supine, side-on calibration locks. */
export interface CalibrationData {
  shoulderMid: Vec2;
  hipMid: Vec2;
  /** Resting knee midpoint — legs relaxed, flat, before the first tuck. */
  kneeMid: Vec2;
  ankleMid: Vec2;
  /** Shoulder-hip distance — scales the shoulder-grounded tolerance. */
  torsoLen: number;
  /** Hip-knee distance — scales the tuck reach and lower tolerance. */
  thighLen: number;
  /** Resting knee height (normalised y) before any tuck. */
  restKneeY: number;
  /** Resting shoulder height (normalised y) — must stay near this, flat on the floor. */
  restShoulderY: number;
  /** Knee height (normalised y) a clean hip-curl must reach — restKneeY minus a reach fraction of thighLen. */
  targetKneeY: number;
  /** How close back to restKneeY the knee must return during LOWER to count as controlled. */
  lowerToleranceY: number;
  /** Max allowed rise in shoulder height (decrease in y) before a rep is flagged as momentum-assisted. */
  shoulderLiftTol: number;
  markRadius: number;
  /**
   * The FLOOR REFERENCE, frozen at calibration: a unit vector normal to the
   * shoulder-to-hip line and pointing "up" out of the mat, in aspect-corrected
   * space (x already multiplied by frameWidth/frameHeight).
   *
   * The shoulder-hip line is used rather than the image horizontal so a phone
   * resting at a slight tilt still reads a true floor. It is captured ONCE and
   * never recomputed from live shoulders — that is what makes the tuck signal
   * immune to the ab-crunch compensation, where lifting the head and shoulders
   * would otherwise rotate the reference and fake a tuck.
   */
  floorUp: Vec2;
  /** The other half of the frozen floor reference: the unit vector ALONG the
   *  floor from the shoulders toward the hips (head-to-foot), aspect-
   *  corrected. Together with floorUp it gives the thigh a signed angle. */
  floorFwd: Vec2;
  /** Raw (not aspect-corrected) knee-midpoint offset from the hip midpoint at
   *  rest — used only to draw the marker at a natural knee position. */
  restThighOffset: Vec2;
  /** The resting thigh's angle above the floor line, in radians, measured
   *  from floorFwd toward floorUp. The live tuck signal is the angle SWEPT
   *  above this — see activity.ts's _thighAngle for why a swept angle rather
   *  than a perpendicular height. */
  restThighAngle: number;
  timestamp: number;
}

/** Landmark role bundle used every frame — hips, knees, ankles, shoulders (see build prompt §4.1). */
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

/** Why a rep didn't score, for diagnostics only — never read by any
 *  decision (see activity.ts's per-rep log). */
export type RepFaultReason =
  | 'rise-timeout'          // never reached the marker within its RISE window
  | 'lower-timeout'         // reached the marker, but never lowered within its LOWER window
  | 'no-landmarks-timeout'  // roles were unavailable when its own deadline passed
  | 'preempted-rise'        // still in RISE phase when the next cue force-ended it
  | 'not-returned-to-rest'  // never got back to rest, so the rise could not start (guidance, not a failure)
  | 'shoulder-momentum'     // reached and lowered, but the shoulders came off the floor
  | 'round-ended';          // the 30 s round ended with this rep still open

/**
 * One completed rep, base or Final Raid — read-only diagnostics recorded
 * alongside the existing scoring bookkeeping (see activity.ts's repLog).
 * Feeds the diagnostics dump and the fun-layer events; consumed by nothing
 * that affects scoring or detection.
 */
export interface RepLogEntry {
  mode: 'base' | 'final-raid';
  idx: number;
  /** This activity is SYMMETRIC — both legs tuck together — so no side is
   *  ever called. Kept in the log shape for parity with the alternating-side
   *  games' per-rep logs, always null here. */
  calledSide: null;
  /** Elapsed round time (ms, from round start) the cue activated. */
  cueElapsedMs: number;
  /** Highest tuck signal observed while this rep was active, as a fraction of
   *  the marker's reach (1 = exactly at the marker). Same signal detection
   *  reads — see activity.ts's `_riseFrac`. */
  peakSignal: number;
  /** Elapsed round time the RISE phase reached the marker, or undefined if it
   *  never did. */
  reachedAtMs?: number;
  /** Elapsed round time the knees returned to rest, or undefined if they
   *  never did within the window. */
  loweredAtMs?: number;
  result: 'clean' | 'fault';
  faultReason?: RepFaultReason;
}

/** Full raw data returned after the 30-second round — feeds scoring.ts directly. */
export interface RawGameData {
  cleanTucksCompleted: number;                // out of GAME.BASE_TUCK_COUNT (activity.ts)
  tucksIncompleteOrMomentumAssisted: number;
  raidPointsCollected: number;                 // 0..REACHABLE_RAID_POINTS (activity.ts)
  finalRaidTucksCompleted: number;             // out of GAME.FINAL_RAID_TUCK_COUNT (activity.ts)
  /** The one displayed tally: base clean + Final Raid clean (activity.ts's creditedRepsTotal). */
  creditedRepsTotal: number;
  /** The one displayed denominator: base cues + Final Raid cues (activity.ts's REP_OPPORTUNITIES_TOTAL). */
  repOpportunitiesTotal: number;
  longestCleanStreak: number;
  consecutiveMissedRaidPointWindows: number;   // longest run this session
  baseScore: number;                           // cleanTucksCompleted * PTS_BASE, clamped [0,120]
  bonusScore: number;                          // raidPointsCollected*PTS_RAID_POINT + finalRaidTucksCompleted*PTS_FINAL_RAID
  /** Read-only per-rep diagnostics — see RepLogEntry. Additive: nothing in
   *  scoring.ts reads this field. */
  repLog: RepLogEntry[];
}

/** HUD state surfaced to the React overlay during the round. */
export interface HUDState {
  timerText: string;
  tucksText: string;
  streakText: string;
  raidPointsText: string;
  finalRaidActive: boolean;
  /** Numbers for the shared ActivityHud. Additive — the text fields above are unchanged. */
  remainingMs: number;
  countValue: number;
  countTotal: number;
  streakLit: number;
  streakSize: number;
  bonusCount: number;
  /** The Joint Focus range gauge's read-only source: the SAME signal
   *  detection already reads (current tuck travel / marker reach), clamped
   *  0-1. `null` when there is no active tuck or no usable landmarks this
   *  frame — never NaN. Additive; nothing in activity.ts's own scoring reads
   *  this field back. */
  liveRangeFrac: number | null;
  /** Which half of the tuck the active rep is in, for the body map's
   *  "Lowering phase" row. `null` between reps. */
  activePhase: 'RISE' | 'LOWER' | null;
  /** Display-only: the open rep has not been able to start because the knees
   *  have not come all the way back down. Drives an encouraging line, never a
   *  fault mark. */
  restHint: boolean;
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
