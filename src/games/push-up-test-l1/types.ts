/**
 * TypeScript types for the Push-up Test · Level 1 (Warm-Up at the Akhada
 * Wall).
 *
 * Wall push-ups, as many as you can (Code X p.159–160). A measure the run did
 * not produce is an optional field left out, never 0 (Build Spec A1, A9).
 */
import type { ArmSide } from '@/lib/push-up/pu-geometry';
import type { PuEventRecord, SetEnd } from '@/lib/push-up/pu-round';
import type { Band } from '@/lib/push-up/pu-scoring';

export type { PuCalibration as CalibrationData, CheckItem, PuFrameCallback as FrameCallback } from '@/lib/push-up/pu-calibration';
export type { PuHud as HUDState, PuView as ViewState } from '@/lib/push-up/pu-round';

export interface RawGameData {
  gameId: 'push-up-test-l1';
  level: 1;
  /** Seconds on the play clock (pauses excluded), one decimal. */
  elapsedSec: number;
  /** The camera check passed (the round only starts after it). */
  cameraCheckPassed: 1;
  /** The set ran: "Go!" was given and the set ended on its own. */
  setCompleted: 0 | 1;
  /** How the set ended. */
  endedBy?: SetEnd;
  /** Seconds the set ran, one decimal. */
  setSec?: number;
  /** The arm the camera read (nearer the phone). */
  armUsed?: ArmSide;
  /** Wall push-ups with the elbows reaching 90° and the body straight: the count (x). */
  wallPushUps: number;
  /** Every push-up made, to 90° or not. */
  allPushUps: number;
  /** Push-ups whose elbows reached 90° (with the body straight or not). */
  reached90: number;
  /** Push-ups that stopped short of 90°. */
  shallowPushUps: number;
  /** Push-ups that reached 90° with the body bent (not counted). */
  bentPushUps: number;
  /** Form breaks (Code X p.158): hip sag or pike, or a short bottom position. */
  formBreaks: number;
  /** Times the arms went back down before they were straight. */
  shortTops: number;
  /** Depth: push-ups reaching 90° ÷ all push-ups, whole percent (y). */
  depthPct?: number;
  /** The most bent and the straightest the elbow was read, whole degrees. */
  deepestBendDeg?: number;
  straightestDeg?: number;
  /** Share of the set in which the elbow angle was read, whole percent. */
  elbowReadPct?: number;
  /** Share of the set in which the line of the body was read, whole percent. */
  bodyReadPct?: number;
  /** The leg point the body line was read to. */
  bodyReadTo?: 'ankle' | 'knee';
  /** Seconds of the set with the arm out of sight, one decimal. */
  armLostSec: number;
  /** The elbow angle with the arms straight on the wall at the camera check, and "straight" for it, whole degrees. */
  restAngleDeg?: number;
  straightDeg?: number;
  /** The player's age at the test. */
  ageAtTest: number;
  // ── the score, only when push-ups were made ──
  countBand?: Band;
  depthBand?: Band;
  /** The 2D matrix score, 20–100 (A2). */
  preConditioned?: number;
  ageFactor?: number;
  /** Pre-conditioned × age factor, capped at 100 (A5). Recorded; not shown while Endurance is coming soon. */
  conditioned?: number;
  musculage?: number;
  /** Grade C: half weight in its TVT component (Tissue). */
  tvtWeight: number;
  /** 1 when the Endurance Isotropy was open at the time of the run (the score may be shown). */
  enduranceOpen: 0 | 1;
  pauseCount: number;
  /** The conditioned score when push-ups were made, else 0 ("no reading"). */
  baseScore: number;
  bonusScore: 0;
  events: PuEventRecord[];
}
