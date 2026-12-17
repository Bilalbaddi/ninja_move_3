/**
 * TypeScript types for Walk Speed · Level 2 (The Lamp Lighter's Walk).
 *
 * MA3, 4-Metre Gait Speed, Level 2 (Code X p.100–101; Build Spec B1 L2): the
 * usual-pace 4-metre walk of the SPPB, timed between the two lamp posts, twice;
 * the faster walk is scored. How much: usual gait speed (published norms).
 * How steady: pauses in the timed 2 m (shortened from the spec 4 m for a room at home). 2D matrix, weights 70 / 30. Age
 * factors by sex. Feeds Timing.
 *
 * A measure the run did not produce is an optional field left out, never 0.
 */
import type { WalkFailReason } from '@/lib/walk-speed/walk-round';
import type { Band, Cohort, NormSex } from '@/lib/walk-speed/walk-scoring';

export type { Lm as NormalizedLandmark } from '@/lib/walk-speed/walk-geometry';
export type { WalkCalibration as CalibrationData, CheckItem, WalkFrameCallback as FrameCallback } from '@/lib/walk-speed/walk-calibration';
export type { WalkHudState as HUDState } from '@/lib/walk-speed/walk-round';

/** One timed walk the camera read. */
export interface WalkL2Walk {
  /** Line 1 to line 2, seconds, two decimals. */
  timeSec: number;
  /** The timed distance (2 m, TIMED_METRES) ÷ the time, m/s, two decimals. */
  speedMps: number;
  /** Stops inside the timed 2 m. */
  stops: number;
  /** The camera saw each crossing (0: just out of view, estimated from the walker's speed). */
  line1Seen: 0 | 1;
  line2Seen: 0 | 1;
  trackedThrough: 0 | 1;
  feetInView: 0 | 1;
}

export interface RawGameData {
  gameId: 'walk-speed-l2';
  level: 2;
  practice: false;
  /** Walks started (after the conch). */
  attempts: number;
  /** Walks the camera read, 0–2. */
  walksRead: number;
  /** 1 when at least one walk was read (the level has a result). */
  walkCompleted: 0 | 1;
  /** Each walk read, in order. */
  walks: WalkL2Walk[];
  /** Which walk is scored: the faster (1-based). */
  bestWalk?: 1 | 2;
  /** The scored usual gait speed, m/s, two decimals. */
  usualSpeedMps?: number;
  /** Its time between the lines, seconds, two decimals. */
  usualTimeSec?: number;
  /** Stops in the scored walk (the how-steady count). */
  stops?: number;
  /** 1 when the scored walk's camera check passed: both lines seen, followed throughout, feet in view. */
  cameraCheckPassed: 0 | 1;
  /** The bands and the score, as computed at the end of the run. */
  speedBand?: Band;
  steadyBand?: Band;
  preConditionedScore?: number;
  ageFactor?: number;
  conditionedScore?: number;
  /** The player as the run read them: the age and the norm row (M, W, or not stated). */
  ageAtPlay: number;
  cohort: Cohort;
  sex: NormSex;
  /** The camera check: the player's height on line 2 over line 1 (phone facing the path). */
  heightRatio: number;
  floorTilt: number;
  /** Why each walk that was not read was not read, in order. */
  failReasons: WalkFailReason[];
  elapsedSec: number;
  pauseCount: number;
  pausedTotalMs: number;
  /**
   * The pre-conditioned score (20–100) when a walk was read, else 0. A run
   * with nothing read banks 0, which the score card shows as "No reading
   * taken", never as a score of 0.
   */
  baseScore: number;
  bonusScore: 0;
}
