/**
 * TypeScript types for Walk Speed · Level 3 (Before the Bells Ring).
 *
 * MA3, 4-Metre Gait Speed, Level 3 (Code X p.100–101; Build Spec B1 L3): one
 * walk at the usual pace first (the reserve needs it), then the path walked
 * as fast as is safe, no running, twice; the better fast walk is scored. How
 * much: fast gait speed (Isotropy target 2.0 m/s). How steady: gait speed
 * reserve, fast minus usual. 2D matrix, weights 70 / 30. Age factor from the
 * Isotropy Age Standard, Timing table. Feeds Timing.
 *
 * A measure the run did not produce is an optional field left out, never 0.
 */
import type { WalkFailReason, WalkPace } from '@/lib/walk-speed/walk-round';
import type { Band, Cohort, NormSex } from '@/lib/walk-speed/walk-scoring';

export type { Lm as NormalizedLandmark } from '@/lib/walk-speed/walk-geometry';
export type { WalkCalibration as CalibrationData, CheckItem, WalkFrameCallback as FrameCallback } from '@/lib/walk-speed/walk-calibration';
export type { WalkHudState as HUDState } from '@/lib/walk-speed/walk-round';

/** One walk the camera read. */
export interface WalkL3Walk {
  /** 'usual' for the everyday walk, 'fast' for a fast walk. */
  pace: WalkPace;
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
  gameId: 'walk-speed-l3';
  level: 3;
  practice: false;
  /** Walks started (after the conch), the usual walk included. */
  attempts: number;
  /** Walks the camera read, 0–3 (the usual walk and up to two fast walks). */
  walksRead: number;
  /** Fast walks the camera read, 0–2. */
  fastWalksRead: number;
  /** 1 when at least one fast walk was read (the level has a result). */
  walkCompleted: 0 | 1;
  /** Each walk read, in order. */
  walks: WalkL3Walk[];
  /** The usual gait speed of the everyday walk, m/s, two decimals. */
  usualSpeedMps?: number;
  usualTimeSec?: number;
  /** Which fast walk is scored: the faster (1-based among the fast walks). */
  bestFastWalk?: 1 | 2;
  /** The scored fast gait speed, m/s, two decimals. */
  fastSpeedMps?: number;
  fastTimeSec?: number;
  /** Gait speed reserve: fast minus usual, m/s, two decimals. */
  reserveMps?: number;
  /** Stops in the scored fast walk (reported, not scored at this level). */
  stops?: number;
  /** 1 when the scored fast walk's camera check passed: both lines seen, followed throughout, feet in view. */
  cameraCheckPassed: 0 | 1;
  /** The bands and the score, as computed at the end of the run. */
  speedBand?: Band;
  reserveBand?: Band;
  preConditionedScore?: number;
  ageFactor?: number;
  conditionedScore?: number;
  /** The player as the run read them: the age, the cohort and the sex given (reported; Level 3's factor does not depend on it). */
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
   * The pre-conditioned score (20–100) when a fast walk and the usual walk
   * were read, else 0. A run with no result banks 0, which the score card
   * shows as "No reading taken", never as a score of 0.
   */
  baseScore: number;
  bonusScore: 0;
}
