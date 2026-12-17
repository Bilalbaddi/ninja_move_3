/**
 * TypeScript types for Arm Curl · Level 2 (The Morning Train).
 *
 * The 30-Second Arm Curl with the standard weight, each arm (Code X p.130).
 * A measure the run did not produce is an optional field left out, never 0
 * (Build Spec A1, A9).
 */
import type { ArmSide } from '@/lib/arm-curl/curl-geometry';
import type { CurlEventRecord } from '@/lib/arm-curl/curl-round';
import type { Band } from '@/lib/arm-curl/curl-scoring';

export type { CurlCalibration as CalibrationData, CheckItem, CurlFrameCallback as FrameCallback } from '@/lib/arm-curl/curl-calibration';
export type { CurlHud as HUDState, CurlView as ViewState } from '@/lib/arm-curl/curl-round';

/** One arm's thirty seconds. */
export interface CurlArmData {
  side: ArmSide;
  /** 1 for the first arm read, 2 for the second. */
  order: 1 | 2;
  /** The thirty seconds ran to the end. */
  completed: 0 | 1;
  /** Full curls: straight to fully bent, upper arm still (a curl more than halfway up at 30 s included). */
  fullCurls: number;
  /** Partial curls (Code X p.131): half lifts plus swung curls. */
  partialCurls: number;
  /** Lifts that stopped part way (more than halfway up, not fully bent). */
  halfLifts: number;
  /** Curls that reached full bend with the upper arm swinging or the trunk rocking. */
  swungCurls: number;
  /** 1 when a curl more than halfway up at 30 s was counted. */
  lateCurlCounted: 0 | 1;
  /** Times the arm went back up without straightening. */
  shortBottoms: number;
  /** Share of the thirty seconds in which the elbow angle was read, whole percent. */
  elbowReadPct?: number;
  /** Seconds of the thirty with the arm out of sight, one decimal. */
  armLostSec: number;
  /** The most bent and the straightest the elbow was read, whole degrees. */
  deepestBendDeg?: number;
  straightestDeg?: number;
  /** The elbow angle with the arm hanging at this arm's camera check, and "straight" for it, whole degrees. */
  restAngleDeg: number;
  straightDeg: number;
}

export interface RawGameData {
  gameId: 'arm-curl-l2';
  level: 2;
  /** Seconds on the play clock (pauses excluded), one decimal. */
  elapsedSec: number;
  /** The camera check passed (the round only starts after it). */
  cameraCheckPassed: 1;
  /** Both arms' thirty seconds ran to the end. */
  setCompleted: 0 | 1;
  /** Arms whose thirty seconds started. */
  armsRead: 0 | 1 | 2;
  /** Why the round ended early, if it did. */
  endedEarly?: 'notReady' | 'noSecondArm';
  /** Seconds of curls asked for, each arm. */
  pourSec: number;
  /** The arm read first (the one in the dominant hand, as asked). */
  firstArm?: ArmSide;
  /** Each arm whose thirty seconds started, in order. */
  armData: CurlArmData[];
  /** The norm row the run is read on: the sex given, or the men's row when none was. */
  normSex: 'M' | 'W';
  /** 1 when the player gave their sex, 0 when the men's row was assumed. */
  sexGiven: 0 | 1;
  /** The standard weight for that row, kg (declared, not seen). */
  curlWeightKg: number;
  /** The player's age at the test. */
  ageAtTest: number;
  // ── the scored measures, only when both arms were read ──
  /** Full curls, the mean of both arms (to the half). */
  meanCurls?: number;
  /** Partial curls per set: the mean of both arms, rounded half up. */
  partialPerSet?: number;
  /** Limb symmetry index: weaker ÷ stronger × 100, whole percent. */
  symmetryPct?: number;
  curlBand?: Band;
  partialBand?: Band;
  symmetryBand?: Band;
  /** The 3D matrix score, 20–100 (A2). */
  preConditioned?: number;
  ageFactor?: number;
  /** Pre-conditioned × age factor, capped at 100 (A5). Recorded; not shown while Strength is coming soon. */
  conditioned?: number;
  musculage?: number;
  /** 1 when the Strength Isotropy was open at the time of the run (the score may be shown). */
  strengthOpen: 0 | 1;
  pauseCount: number;
  /** The conditioned score when both arms were read, else 0 ("no reading"). */
  baseScore: number;
  bonusScore: 0;
  events: CurlEventRecord[];
}
