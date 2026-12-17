/**
 * TypeScript types for Arm Curl · Level 3 (The Onam Rush).
 *
 * The 30-Second Arm Curl with the heavier load, 1.5 × the standard weight
 * (3.4 kg women, 5.4 kg men), each arm (Code X p.130). A measure the run did
 * not produce is an optional field left out, never 0 (Build Spec A1, A9).
 */
import type { ArmSide } from '@/lib/arm-curl/curl-geometry';
import type { CurlEventRecord } from '@/lib/arm-curl/curl-round';
import type { Band } from '@/lib/arm-curl/curl-scoring';
import type { CurlArmData } from '@/games/arm-curl-l2/types';

export type { CurlArmData };
export type { CurlCalibration as CalibrationData, CheckItem, CurlFrameCallback as FrameCallback } from '@/lib/arm-curl/curl-calibration';
export type { CurlHud as HUDState, CurlView as ViewState } from '@/lib/arm-curl/curl-round';

export interface RawGameData {
  gameId: 'arm-curl-l3';
  level: 3;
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
  /** The arm read first (the one in the dominant hand). */
  firstArm?: ArmSide;
  /** Each arm whose thirty seconds started, in order. */
  armData: CurlArmData[];
  /** The row the weight is read from: the sex given, or the men's row when none was. */
  normSex: 'M' | 'W';
  /** 1 when the player gave their sex, 0 when the men's row was assumed. */
  sexGiven: 0 | 1;
  /** The heavier load for that row, kg (declared, not seen). */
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
  /** Against the Isotropy target of 20 curls (T): ≥20 / 16–19 / 12–15 / 8–11 / ≤7. */
  curlBand?: Band;
  partialBand?: Band;
  symmetryBand?: Band;
  /** The 3D matrix score, 20–100 (A2). */
  preConditioned?: number;
  /** The Tissue table, 70+ = 1.81 (Charter Table 3.1). */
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
