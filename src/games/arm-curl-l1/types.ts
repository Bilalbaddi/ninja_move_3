/**
 * TypeScript types for Arm Curl · Level 1 (Learning the Pour).
 *
 * Practice: recorded, not scored (Code X p.131). A measure the run did not
 * produce is an optional field left out, never 0 (Build Spec A1, A9).
 */
import type { ArmSide } from '@/lib/arm-curl/curl-geometry';
import type { CurlEventRecord } from '@/lib/arm-curl/curl-round';

export type { CurlCalibration as CalibrationData, CheckItem, CurlFrameCallback as FrameCallback } from '@/lib/arm-curl/curl-calibration';
export type { CurlHud as HUDState, CurlView as ViewState } from '@/lib/arm-curl/curl-round';

export interface RawGameData {
  gameId: 'arm-curl-l1';
  level: 1;
  /** A practice level: recorded, not scored. */
  practice: true;
  /** Seconds on the play clock (pauses excluded), one decimal. */
  elapsedSec: number;
  /** The camera check passed (the round only starts after it). */
  cameraCheckPassed: 1;
  /** The thirty seconds of curls ran to the end. */
  setCompleted: 0 | 1;
  /** Why the round ended before the curls, if it did. */
  endedEarly?: 'notReady';
  /** Seconds of curls asked for. */
  pourSec: number;
  /** The arm the camera read: the one nearer the phone. */
  armUsed?: ArmSide;
  /** Full curls: straight to fully bent, upper arm still (practice, not scored). */
  fullCurls?: number;
  /** Lifts that stopped part way (more than halfway up, not fully bent). */
  halfLifts?: number;
  /** Curls that reached full bend with the upper arm swinging or the trunk rocking. */
  swungCurls?: number;
  /** 1 when a curl more than halfway up at 30 s was counted (Code X p.130). */
  lateCurlCounted?: 0 | 1;
  /** Times the arm went back up without straightening. */
  shortBottoms?: number;
  /** The most bent and the straightest the elbow was read, whole degrees. */
  deepestBendDeg?: number;
  straightestDeg?: number;
  /** Share of the thirty seconds in which the elbow angle was read, whole percent. */
  elbowReadPct?: number;
  /** Seconds of the thirty with the arm out of sight, one decimal. */
  armLostSec?: number;
  /** The elbow angle with the arm hanging at the camera check, and "straight" for this player, whole degrees. */
  restAngleDeg?: number;
  straightDeg?: number;
  pauseCount: number;
  /** Practice: 0. */
  baseScore: 0;
  bonusScore: 0;
  events: CurlEventRecord[];
}
