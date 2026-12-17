/**
 * TypeScript types for Walk Speed · Level 1 (First Look at the Ghat).
 *
 * MA3, 4-Metre Gait Speed. Level 1 is practice (Code X p.100–101): one walk
 * along the whole path at the usual pace; the camera check is reported and
 * nothing is scored. A measure the run did not produce is an optional field
 * left out, never 0.
 */
import type { WalkFailReason } from '@/lib/walk-speed/walk-round';

export type { Lm as NormalizedLandmark } from '@/lib/walk-speed/walk-geometry';
export type { WalkCalibration as CalibrationData, CheckItem, WalkFrameCallback as FrameCallback } from '@/lib/walk-speed/walk-calibration';
export type { WalkHudState as HUDState } from '@/lib/walk-speed/walk-round';

export interface RawGameData {
  gameId: 'walk-speed-l1';
  level: 1;
  /** Practice: recorded, not scored, feeds nothing. */
  practice: true;
  /** Walks started (after the conch). */
  attempts: number;
  /** 1 when a whole walk between the two lines was read. */
  walkCompleted: 0 | 1;
  /** 1 when the walk was read and the camera saw both lines, the walker throughout and the feet. */
  cameraCheckPassed: 0 | 1;
  /** The camera saw the walker cross line 1 (0: just out of view, estimated). */
  line1Seen?: 0 | 1;
  line2Seen?: 0 | 1;
  /** The walker was followed between the lines with no gap over 0.7 s. */
  trackedThrough?: 0 | 1;
  /** The feet were in the picture for at least 80 % of the walk between the lines. */
  feetInView?: 0 | 1;
  /** The longest gap in tracking between the lines, ms. */
  maxGapMs?: number;
  /** What the camera read, one decimal: practice, not scored. */
  practiceTimeSec?: number;
  /** 4 m ÷ the practice time, two decimals: practice, not scored. */
  practiceSpeedMps?: number;
  /** Stops inside the timed 4 m. */
  stops?: number;
  /** The camera check: the player's height on line 2 over line 1 (phone facing the path). */
  heightRatio: number;
  /** The camera check: floor level on line 2 minus line 1, frame shares. */
  floorTilt: number;
  /** Why each walk that was not read was not read, in order. */
  failReasons: WalkFailReason[];
  /** Seconds on the play clock (pauses excluded), one decimal. */
  elapsedSec: number;
  pauseCount: number;
  pausedTotalMs: number;
  /** Practice: always 0. The score card shows no reading for a practice level. */
  baseScore: 0;
  bonusScore: 0;
}
